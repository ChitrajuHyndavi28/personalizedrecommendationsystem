import pandas as pd
from fastapi import APIRouter, Query, Request

router = APIRouter()

SEGMENT_INFO = {
    "High Value": {
        "description": "These customers buy often and spend the most.",
        "action": "Reward with loyalty offers and early access.",
        "color": "#10B981",
    },
    "Regular": {
        "description": "These customers shop steadily and are reliable.",
        "action": "Promote bundles and seasonal add-ons.",
        "color": "#3B82F6",
    },
    "Occasional": {
        "description": "These customers purchase less frequently.",
        "action": "Send a reminder message or small discount.",
        "color": "#F59E0B",
    },
    "New": {
        "description": "These are new or low-history customers.",
        "action": "Share a welcome offer to drive repeat purchase.",
        "color": "#8B5CF6",
    },
}


@router.get("/segments")
def get_segments(request: Request):
    cache = request.app.state.cache
    uci = cache["uci_df"].copy()
    seg = cache["uci_segments"].copy()
    merged = uci.merge(seg, on="customer_id", how="left")
    merged["segment"] = merged["segment"].fillna("New")
    merged["quantity"] = pd.to_numeric(merged["quantity"], errors="coerce").fillna(0)
    merged["unit_price"] = pd.to_numeric(merged.get("unit_price", 0), errors="coerce").fillna(0)
    merged["total_spend"] = pd.to_numeric(
        merged.get("total_spend", merged["quantity"] * merged["unit_price"]), errors="coerce"
    ).fillna(0)

    grouped = (
        merged.groupby("segment", as_index=False)
        .agg(customer_count=("customer_id", "nunique"), avg_spend=("total_spend", "mean"))
    )

    response = []
    for _, row in grouped.iterrows():
        name = row["segment"]
        info = SEGMENT_INFO.get(name, SEGMENT_INFO["Regular"])
        response.append(
            {
                "name": name,
                "customer_count": int(row["customer_count"]),
                "avg_spend": float(round(row["avg_spend"], 2)),
                "description": info["description"],
                "action": info["action"],
                "color": info["color"],
            }
        )
    return response


@router.get("/customers")
def get_customers(request: Request, page: int = 1, limit: int = 20):
    cache = request.app.state.cache
    uci = cache["uci_df"].copy()
    seg = cache["uci_segments"].copy()
    uci["invoice_date"] = pd.to_datetime(uci["invoice_date"], errors="coerce")
    uci["quantity"] = pd.to_numeric(uci["quantity"], errors="coerce").fillna(0)
    uci["unit_price"] = pd.to_numeric(uci.get("unit_price", 0), errors="coerce").fillna(0)
    uci["total_spend"] = pd.to_numeric(
        uci.get("total_spend", uci["quantity"] * uci["unit_price"]), errors="coerce"
    ).fillna(0)

    customers = (
        uci.groupby("customer_id", as_index=False)
        .agg(last_purchase=("invoice_date", "max"), total_spend=("total_spend", "sum"))
        .merge(seg, on="customer_id", how="left")
        .fillna({"segment": "New"})
        .sort_values("customer_id")
    )
    start = max((page - 1) * limit, 0)
    end = start + limit
    page_df = customers.iloc[start:end].copy()
    page_df["last_purchase"] = page_df["last_purchase"].dt.strftime("%Y-%m-%d")
    return {
        "page": page,
        "limit": limit,
        "total": int(len(customers)),
        "data": page_df.to_dict("records"),
    }


@router.get("/search")
def search_customers(request: Request, q: str = Query(..., min_length=1)):
    cache = request.app.state.cache
    uci = cache["uci_df"].copy()
    seg = cache["uci_segments"].copy()
    uci["invoice_date"] = pd.to_datetime(uci["invoice_date"], errors="coerce")
    uci["quantity"] = pd.to_numeric(uci["quantity"], errors="coerce").fillna(0)
    uci["unit_price"] = pd.to_numeric(uci.get("unit_price", 0), errors="coerce").fillna(0)
    uci["total_spend"] = pd.to_numeric(
        uci.get("total_spend", uci["quantity"] * uci["unit_price"]), errors="coerce"
    ).fillna(0)

    customers = (
        uci.groupby("customer_id", as_index=False)
        .agg(last_purchase=("invoice_date", "max"), total_spend=("total_spend", "sum"))
        .merge(seg, on="customer_id", how="left")
        .fillna({"segment": "New"})
    )
    q_lower = q.strip().lower()
    out = customers[customers["customer_id"].astype(str).str.lower().str.contains(q_lower)].copy()
    out["last_purchase"] = out["last_purchase"].dt.strftime("%Y-%m-%d")
    return out.head(50).to_dict("records")

