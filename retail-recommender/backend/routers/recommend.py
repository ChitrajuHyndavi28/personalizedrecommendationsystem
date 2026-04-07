import pandas as pd
from fastapi import APIRouter, Request

router = APIRouter()


@router.get("/recommend/{customer_id}")
def get_recommend(customer_id: str, request: Request):
    cache = request.app.state.cache
    uci = cache["uci_df"].copy()
    seg = cache["uci_segments"].copy()
    rec = cache["recommender"]

    customer_id = str(customer_id)
    cdf = uci[uci["customer_id"].astype(str) == customer_id].copy()
    if cdf.empty:
        return {
            "customer_id": customer_id,
            "segment": "New",
            "total_spend": 0.0,
            "last_purchase": "",
            "recommendations": [],
            "similar_customers": [],
        }

    cdf["invoice_date"] = pd.to_datetime(cdf["invoice_date"], errors="coerce")
    cdf["quantity"] = pd.to_numeric(cdf["quantity"], errors="coerce").fillna(0)
    cdf["unit_price"] = pd.to_numeric(cdf.get("unit_price", 0), errors="coerce").fillna(0)
    cdf["total_spend"] = pd.to_numeric(
        cdf.get("total_spend", cdf["quantity"] * cdf["unit_price"]), errors="coerce"
    ).fillna(0)

    segment_row = seg[seg["customer_id"].astype(str) == customer_id]
    segment = segment_row["segment"].iloc[0] if not segment_row.empty else "New"
    total_spend = float(round(cdf["total_spend"].sum(), 2))
    last_purchase = cdf["invoice_date"].max()
    formatted_date = last_purchase.strftime("%Y-%m-%d") if pd.notna(last_purchase) else ""

    recommendations = rec.get_recommendations(customer_id, n=5)
    similar_customers = rec.get_similar_customers(customer_id, n=5)
    inv = cache.get("inventory_alerts", {})
    all_inv = {item["product_id"]: item for item in inv.get("all_products", [])}
    for rec_item in recommendations:
        inv_info = all_inv.get(rec_item["product_id"], {})
        rec_item["stock_status"] = inv_info.get("stock_status", "Unknown")
        rec_item["current_stock"] = inv_info.get("current_stock", None)
        rec_item["restock_alert"] = inv_info.get("stock_status") in ("Critical", "Low")

    return {
        "customer_id": customer_id,
        "segment": segment,
        "total_spend": total_spend,
        "last_purchase": formatted_date,
        "recommendations": recommendations,
        "similar_customers": similar_customers,
    }

