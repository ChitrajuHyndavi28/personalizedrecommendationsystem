import pandas as pd
from fastapi import APIRouter, Request

router = APIRouter()


@router.get("/stats")
def get_stats(request: Request):
    cache = request.app.state.cache
    uci = cache["uci_df"].copy()
    uci["invoice_date"] = pd.to_datetime(uci["invoice_date"], errors="coerce")
    uci["quantity"] = pd.to_numeric(uci["quantity"], errors="coerce").fillna(0)
    uci["unit_price"] = pd.to_numeric(uci.get("unit_price", 0), errors="coerce").fillna(0)
    uci["total_spend"] = pd.to_numeric(
        uci.get("total_spend", uci["quantity"] * uci["unit_price"]), errors="coerce"
    ).fillna(0)

    invoice_totals = uci.groupby("invoice_no")["total_spend"].sum()
    monthly = (
        uci.set_index("invoice_date")
        .resample("MS")["total_spend"]
        .sum()
        .reset_index()
        .tail(12)
    )
    monthly["month"] = monthly["invoice_date"].dt.strftime("%b %Y")
    monthly_revenue = [
        {"month": row["month"], "revenue": float(round(row["total_spend"], 2))}
        for _, row in monthly.iterrows()
    ]

    return {
        "total_customers": int(uci["customer_id"].nunique()),
        "total_products": int(uci["product_id"].nunique()),
        "total_transactions": int(uci["invoice_no"].nunique()),
        "avg_basket_size": float(round(invoice_totals.mean(), 2)),
        "monthly_revenue": monthly_revenue,
    }

