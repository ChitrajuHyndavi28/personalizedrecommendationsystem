import pandas as pd


# OBJ 4 — Popular products → popular_products.py + PopularProducts page
def compute_popular_products(uci_df: pd.DataFrame, istanbul_df: pd.DataFrame) -> dict:
    """Return chart-ready dict with keys required by frontend."""
    uci = uci_df.copy()
    uci["total_spend"] = pd.to_numeric(uci.get("total_spend", pd.to_numeric(uci.get("quantity", 0), errors="coerce").fillna(0) * pd.to_numeric(uci.get("unit_price", 0), errors="coerce").fillna(0)), errors="coerce").fillna(0)
    by_frequency = (
        uci.groupby(["product_id", "product_name"], as_index=False)
        .size()
        .rename(columns={"size": "value"})
        .sort_values("value", ascending=False)
        .head(10)
        .assign(name=lambda d: d["product_name"].astype(str))
        [["name", "value"]]
        .to_dict("records")
    )
    by_revenue = (
        uci.groupby(["product_id", "product_name"], as_index=False)
        .agg(value=("total_spend", "sum"))
        .sort_values("value", ascending=False)
        .head(10)
        .assign(name=lambda d: d["product_name"].astype(str))
        [["name", "value"]]
        .to_dict("records")
    )

    ist = istanbul_df.copy()
    ist["category"] = ist.get("category", "Unknown").astype(str)
    ist["total_spend"] = pd.to_numeric(ist.get("total_spend", pd.to_numeric(ist.get("quantity", 0), errors="coerce").fillna(0) * pd.to_numeric(ist.get("price", 0), errors="coerce").fillna(0)), errors="coerce").fillna(0)
    categories_frequency = (
        ist.groupby("category", as_index=False)
        .size()
        .rename(columns={"size": "value"})
        .sort_values("value", ascending=False)
        .head(10)
        .rename(columns={"category": "name"})
        [["name", "value"]]
        .to_dict("records")
    )
    categories_revenue = (
        ist.groupby("category", as_index=False)
        .agg(value=("total_spend", "sum"))
        .sort_values("value", ascending=False)
        .head(10)
        .rename(columns={"category": "name"})
        [["name", "value"]]
        .to_dict("records")
    )

    return {
        "by_frequency": by_frequency,
        "by_revenue": by_revenue,
        "categories_frequency": categories_frequency,
        "categories_revenue": categories_revenue,
    }
