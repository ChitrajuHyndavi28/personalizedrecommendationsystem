from fastapi import APIRouter, Request


router = APIRouter(prefix="/api", tags=["evaluation"])


@router.get("/evaluation")
def get_evaluation(request: Request):
    return request.app.state.cache["evaluation"]
