from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from ml.evaluation import evaluate_kmeans, evaluate_popularity, evaluate_rfm, evaluate_svd
from ml.inventory import get_restock_alerts, get_smart_restock_tips, load_inventory
from ml.istanbul_loader import load_istanbul
from ml.popular_products import compute_popular_products
from ml.recommender import recommender
from ml.segmentation import build_rfm_segments, run_kmeans_segmentation
from ml.uci_loader import load_uci
from routers import analytics, evaluation_router, insights, inventory as inventory_router, recommend, segment, upload

app = FastAPI(title="Retailer Recommendation System")
app.state.cache = {}
cache = app.state.cache

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def run_full_pipeline(uci_df=None):
    global cache
    if uci_df is None:
        uci_df = load_uci()

    ist_df = load_istanbul()
    uci_segments = build_rfm_segments(uci_df)
    km_df, km_model, km_X, km_labels = run_kmeans_segmentation(ist_df)

    recommender.train(uci_df)
    popular = compute_popular_products(uci_df, ist_df)

    eval_svd = evaluate_svd(uci_df, recommender)
    eval_rfm = evaluate_rfm(uci_segments)
    eval_kmeans = evaluate_kmeans(ist_df, km_model, km_X, km_labels)
    eval_popular = evaluate_popularity(uci_df, popular)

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

    cache = {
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
    app.state.cache = cache


@app.on_event("startup")
def on_startup():
    run_full_pipeline()


@app.get("/")
def root():
    return {
        "status": "ok",
        "service": "Retailer Recommendation System backend",
        "docs": "/docs",
        "api_base": "/api",
    }


app.include_router(analytics.router, prefix="/api")
app.include_router(recommend.router, prefix="/api")
app.include_router(segment.router, prefix="/api")
app.include_router(insights.router, prefix="/api")
app.include_router(evaluation_router.router, prefix="/api")
app.include_router(upload.router, prefix="/api")
app.include_router(inventory_router.router, prefix="/api")
