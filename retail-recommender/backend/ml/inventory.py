# Inventory & Restock Analysis Module
# Tells the retailer exactly when to reorder each product
# so the store never runs out of stock.

import os
from datetime import datetime, timedelta

import numpy as np
import pandas as pd


def load_inventory(path=None) -> pd.DataFrame:
    if path is None:
        base = os.path.dirname(__file__)
        path = os.path.join(base, "..", "data", "inventory_data.csv")
    df = pd.read_csv(path)
    df["restock_by_date"] = pd.to_datetime(df["restock_by_date"])
    return df


def get_restock_alerts(inv_df: pd.DataFrame) -> dict:
    """
    Analyze inventory and return:
    - Critical items (order TODAY)
    - Low items (order within lead time)
    - Upcoming restock schedule for next 30 days
    - Summary stats for dashboard cards
    """
    today = pd.Timestamp(datetime.today().date())

    # Classify alerts
    critical = inv_df[inv_df["stock_status"] == "Critical"].copy()
    low = inv_df[inv_df["stock_status"] == "Low"].copy()
    medium = inv_df[inv_df["stock_status"] == "Medium"].copy()
    good = inv_df[inv_df["stock_status"] == "Good"].copy()

    # Items that need ordering in next 30 days
    upcoming = inv_df[
        inv_df["restock_by_date"] <= today + timedelta(days=30)
    ].copy().sort_values("restock_by_date")

    def fmt_row(row):
        days = (row["restock_by_date"] - today).days
        return {
            "product_id": str(row["product_id"]),
            "product_name": str(row["product_name"]),
            "category": str(row["category"]),
            "current_stock": int(row["current_stock"]),
            "reorder_point": int(row["reorder_point"]),
            "avg_daily_sales": float(row["avg_daily_sales"]),
            "days_of_stock_left": int(row["days_of_stock_left"]),
            "lead_time_days": int(row["lead_time_days"]),
            "restock_by_date": row["restock_by_date"].strftime("%d %b %Y"),
            "days_until_restock": int(days),
            "stock_status": str(row["stock_status"]),
            "suggested_order_qty": int(row["suggested_order_qty"]),
            "max_stock": int(row["max_stock"]) if "max_stock" in row else None,
            "urgency_label": (
                "Order Today!"
                if days <= 0
                else f"Order in {days} days"
                if days <= 7
                else f"Order by {row['restock_by_date'].strftime('%d %b')}"
            ),
        }

    # Full product list sorted by urgency
    all_products = inv_df.sort_values("days_of_stock_left").copy()

    # Category-level restock summary
    cat_summary = (
        inv_df.groupby("category")
        .agg(
            products_total=("product_id", "count"),
            critical_count=("stock_status", lambda x: (x == "Critical").sum()),
            low_count=("stock_status", lambda x: (x == "Low").sum()),
            avg_days_left=("days_of_stock_left", "mean"),
        )
        .reset_index()
        .sort_values("critical_count", ascending=False)
        .to_dict("records")
    )

    return {
        "summary": {
            "critical_count": int(len(critical)),
            "low_count": int(len(low)),
            "medium_count": int(len(medium)),
            "good_count": int(len(good)),
            "total_products": int(len(inv_df)),
            "needs_attention": int(len(critical) + len(low)),
        },
        "critical_items": [fmt_row(r) for _, r in critical.iterrows()],
        "low_items": [fmt_row(r) for _, r in low.iterrows()],
        "upcoming_30days": [fmt_row(r) for _, r in upcoming.iterrows()],
        "all_products": [fmt_row(r) for _, r in all_products.iterrows()],
        "category_summary": cat_summary,
    }


def get_smart_restock_tips(inv_df: pd.DataFrame, popular: dict) -> list:
    """
    Cross-reference inventory with popular products
    to generate smart restocking tips.
    E.g. "Your top selling product is running low!"
    """
    tips = []
    top_products = {
        item["name"]: item["value"]
        for item in popular.get("by_frequency", [])[:5]
    }

    for _, row in inv_df.iterrows():
        name = row["product_name"]
        status = row["stock_status"]

        if name in top_products and status in ("Critical", "Low"):
            tips.append(
                {
                    "type": "warning",
                    "title": f"{name} is running low!",
                    "message": (
                        f"This is one of your top selling products "
                        f"but only {int(row['current_stock'])} units "
                        f"remain. Order {int(row['suggested_order_qty'])} "
                        f"units before {row['restock_by_date'].strftime('%d %b %Y')}."
                    ),
                    "urgency": "high",
                }
            )
        elif status == "Critical":
            tips.append(
                {
                    "type": "danger",
                    "title": f"Critical: {name} almost out of stock!",
                    "message": (
                        f"Only {int(row['current_stock'])} units left. "
                        f"Order {int(row['suggested_order_qty'])} units "
                        f"immediately — lead time is "
                        f"{int(row['lead_time_days'])} days."
                    ),
                    "urgency": "critical",
                }
            )

    if not tips:
        tips.append(
            {
                "type": "success",
                "title": "Stock levels are healthy!",
                "message": "All products are well stocked. Check back in a few days.",
                "urgency": "low",
            }
        )

    return tips
