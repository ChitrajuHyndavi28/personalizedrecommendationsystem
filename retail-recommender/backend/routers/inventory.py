from fastapi import APIRouter, Request

router = APIRouter()


@router.get("/inventory")
def get_inventory(request: Request):
    alerts = request.app.state.cache.get("inventory_alerts")
    if alerts is None:
        return {"error": "Inventory data not loaded"}
    return alerts


@router.get("/inventory/restock-tips")
def get_restock_tips(request: Request):
    tips = request.app.state.cache.get("restock_tips", [])
    return {"tips": tips}


@router.get("/inventory/category-summary")
def get_category_summary(request: Request):
    alerts = request.app.state.cache.get("inventory_alerts", {})
    return {"category_summary": alerts.get("category_summary", [])}
