import re
from pathlib import Path

import pandas as pd
from fastapi import APIRouter, File, HTTPException, Request, UploadFile

from ml.evaluation import evaluate_kmeans, evaluate_popularity, evaluate_rfm, evaluate_svd
from ml.inventory import get_restock_alerts, get_smart_restock_tips, load_inventory
from ml.istanbul_loader import load_istanbul
from ml.popular_products import compute_popular_products
from ml.recommender import recommender
from ml.segmentation import build_rfm_segments, run_kmeans_segmentation

router = APIRouter()

# Above this, training + evaluation often hit proxy/browser timeouts on typical laptops.
_MAX_ROWS_PER_UPLOAD = 150_000
_EVAL_SAMPLE = 25_000


def _norm_header(c: str) -> str:
    s = re.sub(r"\s+", "_", str(c).strip().lower())
    return s.rstrip("_")


# Map normalized header -> internal column name (handles Excel/CSV spacing & casing)
_HEADER_TO_INTERNAL = {
    "invoice": "invoice_no",
    "invoice_no": "invoice_no",
    "invoiceno": "invoice_no",
    "stockcode": "product_id",
    "stock_code": "product_id",
    "product_id": "product_id",
    "sku": "product_id",
    "description": "product_name",
    "product_name": "product_name",
    "product": "product_name",
    "quantity": "quantity",
    "qty": "quantity",
    "invoicedate": "invoice_date",
    "invoice_date": "invoice_date",
    "date": "invoice_date",
    "price": "unit_price",
    "unit_price": "unit_price",
    "customer_id": "customer_id",
    "customerid": "customer_id",
    "customer_no": "customer_id",
}


def _normalize_uci_columns(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    out.columns = [str(c).strip() for c in out.columns]
    rename = {}
    for c in out.columns:
        internal = _HEADER_TO_INTERNAL.get(_norm_header(c))
        if internal is not None:
            rename[c] = internal
    out = out.rename(columns=rename)
    if out.columns.duplicated().any():
        out = out.loc[:, ~out.columns.duplicated(keep="first")].copy()
    required = ["invoice_no", "product_id", "product_name", "quantity", "invoice_date", "customer_id"]
    missing = [c for c in required if c not in out.columns]
    if missing:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Missing required columns: {missing}. "
                "Expected (any casing/spacing): Invoice, StockCode, Description, Quantity, "
                "InvoiceDate, Customer ID, and optional Price — or the snake_case equivalents."
            ),
        )
    out["customer_id"] = out["customer_id"].astype(str).str.strip()
    out["customer_id"] = out["customer_id"].str.replace(r"\.0$", "", regex=True)
    out = out[out["customer_id"].ne("") & ~out["customer_id"].str.lower().isin(["nan", "none", "nat"])]
    out["product_id"] = out["product_id"].astype(str)
    out["product_name"] = out["product_name"].astype(str)
    out["invoice_date"] = pd.to_datetime(out["invoice_date"], errors="coerce", dayfirst=True)
    out["quantity"] = pd.to_numeric(out["quantity"], errors="coerce").fillna(0)
    # DataFrame.get("unit_price", 0) returns int 0 when column missing — cannot call .fillna on that
    if "unit_price" in out.columns:
        out["unit_price"] = pd.to_numeric(out["unit_price"], errors="coerce").fillna(0)
    else:
        out["unit_price"] = 0.0
    out["total_spend"] = out["quantity"] * out["unit_price"]
    out = out[out["quantity"] > 0].copy()
    out = out.dropna(subset=["invoice_date", "customer_id"])
    if len(out) == 0:
        raise HTTPException(
            status_code=400,
            detail="No valid rows after cleaning. Check dates, customer IDs, and positive quantities.",
        )
    return out.reset_index(drop=True)


@router.post("/upload")
async def upload_data(request: Request, file: UploadFile = File(...)):
    suffix = Path(file.filename).suffix.lower()
    if suffix not in [".csv", ".xlsx"]:
        raise HTTPException(status_code=400, detail="Only CSV or XLSX files are accepted")

    data_dir = Path(__file__).resolve().parents[1] / "data"
    data_dir.mkdir(parents=True, exist_ok=True)
    saved_path = data_dir / "uploaded_data.csv"

    raw = await file.read()
    if len(raw) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        if suffix == ".csv":
            try:
                df_raw = pd.read_csv(pd.io.common.BytesIO(raw), encoding="utf-8-sig")
            except UnicodeDecodeError:
                df_raw = pd.read_csv(pd.io.common.BytesIO(raw), encoding="latin-1")
        else:
            df_raw = pd.read_excel(pd.io.common.BytesIO(raw))
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Could not read the file. For Excel use .xlsx; for CSV use UTF-8. Details: {e!s}",
        ) from e

    if df_raw is None or len(df_raw) == 0:
        raise HTTPException(status_code=400, detail="The file has no data rows.")

    try:
        uci_df = _normalize_uci_columns(df_raw)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid data in file: {e!s}") from e

    raw_rows = int(len(df_raw))
    note = None
    if len(uci_df) > _MAX_ROWS_PER_UPLOAD:
        uci_df = uci_df.sample(n=_MAX_ROWS_PER_UPLOAD, random_state=42).reset_index(drop=True)
        note = (
            f"Your file had many rows after cleaning; we used a random sample of {_MAX_ROWS_PER_UPLOAD} "
            "rows so training finishes before the browser or proxy times out."
        )

    try:
        uci_df.to_csv(saved_path, index=False)

        ist_df = load_istanbul()
        uci_segments = build_rfm_segments(uci_df)
        km_df, km_model, km_X, km_labels = run_kmeans_segmentation(ist_df)
        recommender.train(uci_df)
        popular = compute_popular_products(uci_df, ist_df)

        uci_eval = uci_df if len(uci_df) <= _EVAL_SAMPLE else uci_df.sample(_EVAL_SAMPLE, random_state=42)
        eval_svd = evaluate_svd(uci_eval, recommender)
        eval_rfm = evaluate_rfm(uci_segments)
        eval_kmeans = evaluate_kmeans(ist_df, km_model, km_X, km_labels)
        eval_popular = evaluate_popularity(uci_eval, popular)

        svd_score = float(eval_svd.get("overall_score", 0) or 0)
        pop_score = float(eval_popular.get("overall_score", 0) or 0)
        rfm_score = float(eval_rfm.get("overall_score", 0) or 0)
        km_score = float(eval_kmeans.get("overall_score", 0) or 0)
        evaluation = {
            "svd": eval_svd,
            "rfm": eval_rfm,
            "kmeans": eval_kmeans,
            "popularity": eval_popular,
            "comparison": {
                "svd_vs_baseline": round(svd_score - pop_score, 1),
                "best_recommendation_model": (
                    "SVD Collaborative Filtering"
                    if svd_score >= pop_score
                    else "Popularity-Based Model"
                ),
                "best_segmentation_model": (
                    "RFM Segmentation" if rfm_score >= km_score else "KMeans Clustering"
                ),
                "total_models": 4,
            },
        }
        inv_df = load_inventory()
        inventory_alerts = get_restock_alerts(inv_df)
        restock_tips = get_smart_restock_tips(inv_df, popular)
        new_cache = {
            "uci_df": uci_df,
            "ist_df": ist_df,
            "uci_segments": uci_segments,
            "ist_segments": km_df,
            "recommender": recommender,
            "popular": popular,
            "eval_svd": eval_svd,
            "eval_rfm": eval_rfm,
            "eval_kmeans": eval_kmeans,
            "eval_popular": eval_popular,
            "evaluation": evaluation,
            "inventory": inv_df,
            "inventory_alerts": inventory_alerts,
            "restock_tips": restock_tips,
        }
        request.app.state.cache = new_cache
        import main as main_module

        main_module.cache = new_cache
    except HTTPException:
        raise
    except MemoryError:
        raise HTTPException(
            status_code=400,
            detail="Not enough memory for this file. Try a smaller CSV (for example under 50,000 rows).",
        ) from None
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Processing failed after upload: {e!s}",
        ) from e

    return {
        "status": "success",
        "message": "Upload complete. Retailer Recommendation System model refreshed.",
        "rows_processed": int(len(uci_df)),
        "raw_rows_in_file": raw_rows,
        "note": note,
    }

