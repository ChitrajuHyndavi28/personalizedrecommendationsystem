import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler


# OBJ 2 — Customer segmentation → segmentation.py + Segments page
def build_rfm_segments(uci_df: pd.DataFrame) -> pd.DataFrame:
    """Return columns: customer_id, segment (RFM-based) plus Recency/Frequency/Monetary
    so evaluation.py can compute proper silhouette metrics on the RFM features."""
    df = uci_df.copy()
    df["customer_id"] = df["customer_id"].astype(str)
    df["invoice_date"] = pd.to_datetime(df["invoice_date"], errors="coerce")
    df["quantity"] = pd.to_numeric(df["quantity"], errors="coerce").fillna(0)
    df["unit_price"] = pd.to_numeric(df.get("unit_price", 0), errors="coerce").fillna(0)
    df["total_spend"] = pd.to_numeric(
        df.get("total_spend", df["quantity"] * df["unit_price"]), errors="coerce"
    ).fillna(0)

    ref_date = df["invoice_date"].max() + pd.Timedelta(days=1)
    rfm = (
        df.groupby("customer_id")
        .agg(
            Recency=("invoice_date", lambda x: (ref_date - x.max()).days),
            Frequency=("invoice_no", "nunique"),
            Monetary=("total_spend", "sum"),
            LastPurchase=("invoice_date", "max"),
        )
        .reset_index()
    )
    rfm["R"] = pd.qcut(rfm["Recency"], 4, labels=[4, 3, 2, 1], duplicates="drop").astype(int)
    rfm["F"] = pd.qcut(rfm["Frequency"].rank(method="first"), 4, labels=[1, 2, 3, 4], duplicates="drop").astype(int)
    rfm["M"] = pd.qcut(rfm["Monetary"], 4, labels=[1, 2, 3, 4], duplicates="drop").astype(int)
    rfm["RFM_Score"] = rfm["R"] + rfm["F"] + rfm["M"]

    rfm["segment"] = np.select(
        [
            rfm["RFM_Score"].between(10, 12),
            rfm["RFM_Score"].between(7, 9),
            rfm["RFM_Score"].between(4, 6),
            rfm["RFM_Score"] == 3,
        ],
        ["High Value", "Regular", "Occasional", "New"],
        default="Occasional",
    )
    # Return full RFM table including numeric features (needed by evaluate_rfm)
    return rfm[["customer_id", "segment", "RFM_Score", "Recency", "Frequency", "Monetary"]].copy()


def run_kmeans_segmentation(istanbul_df: pd.DataFrame):
    """Return (customer_features_df, kmeans_model, X_scaled, labels).
    Unpacked as: km_df, km_model, km_X, km_labels = run_kmeans_segmentation(ist_df)
    """
    df = istanbul_df.copy()
    df["customer_id"] = df["customer_id"].astype(str)
    df["age"] = pd.to_numeric(df.get("age", 0), errors="coerce").fillna(0)
    df["quantity"] = pd.to_numeric(df.get("quantity", 0), errors="coerce").fillna(0)
    df["total_spend"] = pd.to_numeric(
        df.get(
            "total_spend",
            df["quantity"] * pd.to_numeric(df.get("price", 0), errors="coerce").fillna(0),
        ),
        errors="coerce",
    ).fillna(0)
    df["gender_encoded"] = (
        df.get("gender", "").astype(str).str.lower().str[0] == "m"
    ).astype(int)

    customer_features = (
        df.groupby("customer_id", as_index=False)
        .agg(
            age=("age", "mean"),
            total_spend=("total_spend", "sum"),
            quantity=("quantity", "sum"),
            gender_encoded=("gender_encoded", "mean"),
        )
        .copy()
    )

    features = customer_features[["age", "total_spend", "quantity", "gender_encoded"]].fillna(0)
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(features)

    kmeans = KMeans(n_clusters=4, random_state=42, n_init=10)
    labels = kmeans.fit_predict(X_scaled)
    customer_features["cluster"] = labels

    cluster_stats = customer_features.groupby("cluster").agg(
        avg_spend=("total_spend", "mean"),
        avg_age=("age", "mean"),
        freq=("quantity", "mean"),
    )
    high_value_cluster = cluster_stats["avg_spend"].idxmax()
    second_highest_cluster = cluster_stats["avg_spend"].sort_values(ascending=False).index[1]
    lowest_freq_cluster = cluster_stats["freq"].idxmin()
    youngest_cluster = cluster_stats["avg_age"].idxmin()
    mapping = {
        high_value_cluster: "High Value",
        second_highest_cluster: "Regular",
        lowest_freq_cluster: "Occasional",
        youngest_cluster: "New",
    }
    for cl in cluster_stats.index:
        if cl not in mapping:
            mapping[cl] = "Regular"

    customer_features["segment"] = customer_features["cluster"].map(mapping)
    return (
        customer_features[["customer_id", "segment", "age", "total_spend", "quantity"]].copy(),
        kmeans,
        X_scaled,
        labels,
    )


def build_kmeans_segments(istanbul_df: pd.DataFrame) -> pd.DataFrame:
    """Backward-compatible helper returning only the customer_id + segment dataframe."""
    return run_kmeans_segmentation(istanbul_df)[0][["customer_id", "segment"]].copy()


def build_segments(uci_df: pd.DataFrame, istanbul_df: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Return (rfm_segments_df, kmeans_segments_df), each with customer_id + segment."""
    rfm_df = build_rfm_segments(uci_df)
    kmeans_df = run_kmeans_segmentation(istanbul_df)[0][["customer_id", "segment"]].copy()
    return rfm_df, kmeans_df
