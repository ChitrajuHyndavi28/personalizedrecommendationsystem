import pandas as pd
from fastapi import APIRouter, Request

router = APIRouter()


@router.get("/popular")
def get_popular(request: Request):
    return request.app.state.cache["popular"]


@router.get("/insights")
def get_insights(request: Request):
    cache = request.app.state.cache
    uci = cache["uci_df"].copy()
    segments = cache["uci_segments"].copy()
    popular = cache["popular"]

    uci["invoice_date"] = pd.to_datetime(uci["invoice_date"], errors="coerce")
    uci["quantity"] = pd.to_numeric(uci["quantity"], errors="coerce").fillna(0)
    uci["unit_price"] = pd.to_numeric(uci.get("unit_price", 0), errors="coerce").fillna(0)
    uci["total_spend"] = pd.to_numeric(
        uci.get("total_spend", uci["quantity"] * uci["unit_price"]), errors="coerce"
    ).fillna(0)

    merged = uci.merge(segments, on="customer_id", how="left").fillna({"segment": "New"})
    seg_spend = merged.groupby("segment")["total_spend"].mean().sort_values(ascending=False)
    top_segment = seg_spend.index[0] if len(seg_spend) else "Regular"
    top_category = (
        popular["categories_revenue"][0]["name"] if popular.get("categories_revenue") else "General"
    )

    ref_date = uci["invoice_date"].max()
    customer_last = (
        uci.groupby("customer_id", as_index=False)
        .agg(last_purchase=("invoice_date", "max"), total_spend=("total_spend", "sum"))
    )
    customer_last["days_since_purchase"] = (ref_date - customer_last["last_purchase"]).dt.days
    churn = customer_last[customer_last["days_since_purchase"] > 90].copy()
    churn = churn.sort_values("days_since_purchase", ascending=False)
    churn_list = [
        {
            "customer_id": str(r["customer_id"]),
            "days_since_purchase": int(r["days_since_purchase"]),
            "total_spend": float(round(r["total_spend"], 2)),
        }
        for _, r in churn.head(50).iterrows()
    ]

    monthly = (
        uci.set_index("invoice_date")
        .resample("MS")["total_spend"]
        .sum()
        .reset_index()
        .tail(12)
    )
    monthly["month"] = monthly["invoice_date"].dt.strftime("%b %Y")
    revenue_trend = [
        {"month": row["month"], "revenue": float(round(row["total_spend"], 2))}
        for _, row in monthly.iterrows()
    ]

    insight_cards = [
        {
            "title": "Top Customer Group",
            "message": f"Your strongest customers are in the {top_segment} segment.",
            "type": "success",
        },
        {
            "title": "Churn Risk Alert",
            "message": f"{len(churn_list)} customers have not purchased in over 90 days.",
            "type": "warning",
        },
        {
            "title": "Category Opportunity",
            "message": f"{top_category} is your top category by revenue.",
            "type": "info",
        },
    ]

    return {
        "top_category": top_category,
        "top_segment": top_segment,
        "churn_risk_count": int(len(churn_list)),
        "churn_risk_customers": churn_list,
        "insight_cards": insight_cards,
        "revenue_trend": revenue_trend,
    }

