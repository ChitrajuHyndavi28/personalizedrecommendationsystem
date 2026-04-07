import numpy as np
import pandas as pd
import time
from sklearn.metrics import silhouette_score, davies_bouldin_score
from sklearn.preprocessing import StandardScaler

from ml.recommender import RetailRecommender


def evaluate_svd(uci_df: pd.DataFrame, recommender) -> dict:
    """
    Hold-out evaluation: for each test customer, hide the last 20% of their
    line items (by time), train a *separate* recommender on the remaining data,
    then ask for top-5. Using the live production model trained on all data
    always gave 0 hits because held-out products were masked as already bought.
    """
    print("Evaluating SVD model...")
    t0 = time.time()

    df = uci_df.copy()
    df["customer_id"] = df["customer_id"].astype(str)
    df["product_id"] = df["product_id"].astype(str)
    df["invoice_date"] = pd.to_datetime(df["invoice_date"], errors="coerce")

    counts = df.groupby("customer_id")["invoice_no"].nunique()
    eligible = counts[counts >= 5].index.tolist()
    test_customers = set(eligible[:300])
    if not test_customers:
        return _svd_empty()

    df_sorted = df.sort_values("invoice_date").reset_index(drop=True)
    df_sorted["_eval_keep"] = True
    for cid in test_customers:
        m = df_sorted["customer_id"] == cid
        idx = df_sorted.index[m].tolist()
        if len(idx) < 2:
            continue
        split = max(1, int(len(idx) * 0.8))
        holdout = idx[split:]
        df_sorted.loc[holdout, "_eval_keep"] = False

    uci_train_eval = df_sorted[df_sorted["_eval_keep"]].drop(columns=["_eval_keep"])

    t_train = time.time()
    eval_model = RetailRecommender(n_factors=getattr(recommender, "n_factors", 50))
    eval_model.train(uci_train_eval)
    training_time_sec = round(time.time() - t_train, 2)

    precision_list, recall_list = [], []
    all_recommended = set()

    for cid in sorted(test_customers):
        cdf = df_sorted[df_sorted["customer_id"] == cid]
        products = cdf["product_id"].tolist()
        if len(products) < 2:
            continue

        split = max(1, int(len(products) * 0.8))
        test_products = {str(p) for p in products[split:]}

        recs = eval_model.get_recommendations(cid, n=5)
        rec_ids = {str(r["product_id"]) for r in recs}
        all_recommended.update(rec_ids)
        hits = len(rec_ids & test_products) if rec_ids else 0
        precision_list.append(hits / 5.0)
        if test_products:
            recall_list.append(hits / float(len(test_products)))

    total_products = df["product_id"].nunique()
    coverage = round(len(all_recommended) / total_products * 100, 1) if total_products > 0 else 0
    p5 = round(float(np.mean(precision_list)) * 100, 1) if precision_list else 0
    r5 = round(float(np.mean(recall_list)) * 100, 1) if recall_list else 0
    elapsed = round(time.time() - t0, 2)

    avg_hits = round(p5 / 20.0, 2) if precision_list else 0

    return {
        "model_name": "SVD Collaborative Filtering",
        "model_type": "Recommendation",
        "description": "Finds hidden patterns in purchase history.",
        "how_evaluated": (
            "For each test customer, the last 20% of their purchases were removed from training. "
            "Top-5 recommendations are then checked against those held-out items (fair leave-one-period-out test)."
        ),
        "metrics": {
            "Precision@5": {
                "value": p5,
                "unit": "%",
                "meaning": (
                    f"On average, {avg_hits} of every 5 suggested products matched a held-out purchase"
                ),
                "good_threshold": 40,
            },
            "Recall@5": {
                "value": r5,
                "unit": "%",
                "meaning": "Share of held-out purchases that appeared in the top-5 suggestions",
                "good_threshold": 30,
            },
            "Coverage": {
                "value": coverage,
                "unit": "%",
                "meaning": "Share of the catalogue covered by recommendations during evaluation",
                "good_threshold": 50,
            },
        },
        "overall_score": round((p5 + r5) / 2, 1),
        "training_time_sec": training_time_sec,
        "evaluation_wall_sec": elapsed,
        "customers_evaluated": len(precision_list),
    }


def evaluate_rfm(rfm_df: pd.DataFrame) -> dict:
    print("Evaluating RFM segmentation...")
    required = {"Recency", "Frequency", "Monetary", "segment"}
    if not required.issubset(rfm_df.columns):
        return _rfm_empty()

    X = StandardScaler().fit_transform(rfm_df[["Recency", "Frequency", "Monetary"]].fillna(0))
    labels_str = rfm_df["segment"].astype(str).tolist()
    unique_segs = list(set(labels_str))
    labels = np.array([{s: i for i, s in enumerate(unique_segs)}[s] for s in labels_str])

    if len(set(labels.tolist())) < 2 or len(X) < 4:
        return _rfm_empty()

    try:
        sil = round(float(silhouette_score(X, labels)), 3)
        db = round(float(davies_bouldin_score(X, labels)), 3)
    except Exception:
        sil, db = 0.0, 0.0

    sil_pct = round((sil + 1) / 2 * 100, 1)
    seg_counts = rfm_df["segment"].value_counts().to_dict()
    total = len(rfm_df)
    seg_pct = {k: round(v / total * 100, 1) for k, v in seg_counts.items()}

    return {
        "model_name": "RFM Segmentation",
        "model_type": "Customer Segmentation",
        "description": "Scores customers by recency, frequency, and monetary value.",
        "how_evaluated": "Silhouette and Davies-Bouldin metrics on RFM features.",
        "metrics": {
            "Silhouette Score": {"value": sil, "unit": "", "display": f"{sil} / 1.0", "meaning": "How clearly groups are separated", "good_threshold": 0.3},
            "Cluster Quality": {"value": sil_pct, "unit": "%", "meaning": "Silhouette converted to percentage", "good_threshold": 60},
            "Davies-Bouldin Score": {"value": db, "unit": "", "display": f"{db} (lower = better)", "meaning": "Compactness/separation measure", "good_threshold": 1.0},
        },
        "segment_distribution": seg_counts,
        "segment_percentages": seg_pct,
        "overall_score": sil_pct,
    }


def evaluate_kmeans(ist_df: pd.DataFrame, kmeans_model, X_scaled: np.ndarray, labels: np.ndarray) -> dict:
    print("Evaluating KMeans clustering...")
    if X_scaled is None or len(X_scaled) < 4:
        return _kmeans_empty()

    try:
        sil = round(float(silhouette_score(X_scaled, labels)), 3)
        db = round(float(davies_bouldin_score(X_scaled, labels)), 3)
    except Exception:
        sil, db = 0.0, 0.0

    sil_pct = round((sil + 1) / 2 * 100, 1)
    inertia = round(float(kmeans_model.inertia_), 1)
    cluster_counts = pd.Series(labels).value_counts().to_dict()

    return {
        "model_name": "KMeans Clustering",
        "model_type": "Customer Segmentation",
        "description": "Clusters Istanbul customers by behavior and profile.",
        "how_evaluated": "Silhouette, inertia, and Davies-Bouldin metrics.",
        "metrics": {
            "Silhouette Score": {"value": sil, "unit": "", "display": f"{sil} / 1.0", "meaning": "How clearly clusters are separated", "good_threshold": 0.3},
            "Cluster Quality": {"value": sil_pct, "unit": "%", "meaning": "Silhouette converted to percentage", "good_threshold": 60},
            "Inertia": {"value": inertia, "unit": "", "display": f"{inertia:,.0f}", "meaning": "Lower means tighter clusters", "good_threshold": None},
            "Davies-Bouldin Score": {"value": db, "unit": "", "display": f"{db} (lower = better)", "meaning": "Compactness/separation measure", "good_threshold": 1.0},
        },
        "cluster_distribution": cluster_counts,
        "overall_score": sil_pct,
    }


def evaluate_popularity(uci_df: pd.DataFrame, popular: dict) -> dict:
    print("Evaluating popularity baseline...")
    df = uci_df.copy()
    df["customer_id"] = df["customer_id"].astype(str)
    df["product_id"] = df["product_id"].astype(str)
    df["invoice_date"] = pd.to_datetime(df["invoice_date"], errors="coerce")

    top5_names = {item["name"] for item in popular.get("by_frequency", [])[:5]}
    top5_ids = set(df[df["product_name"].isin(top5_names)]["product_id"])

    counts = df.groupby("customer_id")["invoice_no"].nunique()
    eligible = counts[counts >= 5].index.tolist()
    test_customers = eligible[:300]

    hits_list = []
    df_sorted = df.sort_values("invoice_date")
    for cid in test_customers:
        cdf = df_sorted[df_sorted["customer_id"] == cid]
        products = cdf["product_id"].tolist()
        if len(products) < 2:
            continue
        split = max(1, int(len(products) * 0.8))
        test_products = set(products[split:])
        hits_list.append(len(top5_ids & test_products) / 5)

    p5 = round(float(np.mean(hits_list)) * 100, 1) if hits_list else 0
    return {
        "model_name": "Popularity-Based Model",
        "model_type": "Baseline",
        "description": "Recommends the same top 5 products to all users.",
        "how_evaluated": "Same holdout logic as SVD for fair comparison.",
        "metrics": {
            "Precision@5": {
                "value": p5,
                "unit": "%",
                "meaning": "How often baseline suggestions matched held-out purchases",
                "good_threshold": None,
            }
        },
        "overall_score": p5,
        "note": "Baseline for recommendation performance.",
    }


def _svd_empty():
    return {"model_name": "SVD Collaborative Filtering", "model_type": "Recommendation", "metrics": {}, "overall_score": 0, "error": "Not enough data to evaluate"}


def _rfm_empty():
    return {"model_name": "RFM Segmentation", "model_type": "Customer Segmentation", "metrics": {}, "overall_score": 0, "error": "Not enough data to evaluate"}


def _kmeans_empty():
    return {"model_name": "KMeans Clustering", "model_type": "Customer Segmentation", "metrics": {}, "overall_score": 0, "error": "Not enough data to evaluate"}
