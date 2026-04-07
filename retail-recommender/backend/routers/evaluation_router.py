from fastapi import APIRouter, HTTPException, Request

router = APIRouter()


@router.get("/evaluation")
def get_evaluation(request: Request):
    data = request.app.state.cache.get("evaluation")
    if data is None:
        raise HTTPException(status_code=503, detail="Evaluation not ready yet")
    return data


@router.get("/evaluation/svd")
def get_eval_svd(request: Request):
    return request.app.state.cache.get("eval_svd", {})


@router.get("/evaluation/rfm")
def get_eval_rfm(request: Request):
    return request.app.state.cache.get("eval_rfm", {})


@router.get("/evaluation/kmeans")
def get_eval_kmeans(request: Request):
    return request.app.state.cache.get("eval_kmeans", {})


@router.get("/evaluation/popularity")
def get_eval_popularity(request: Request):
    return request.app.state.cache.get("eval_popular", {})
