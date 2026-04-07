# Retailer Recommendation System

Retailer Recommendation System helps small retailers understand customers, discover top products, and get actionable recommendation insights through a simple dashboard.

## Screenshot Placeholder

![Dashboard Screenshot Placeholder](./docs/screenshot-placeholder.png)

## How To Run

### Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open: [http://localhost:5173](http://localhost:5173)

## Dataset Setup

1. Place datasets in `backend/data/`:
   - `online_retail_II.xlsx` (or `online_retail_II.csv`)
   - `customer_shopping_data.csv`
2. Start backend and frontend.
3. Use the Upload page to refresh model data from a new CSV/XLSX file.

## Objectives Mapping

- **OBJ 1 — Purchase behavior analysis**
  - `backend/ml/uci_loader.py`
  - `backend/routers/analytics.py`
- **OBJ 2 — Customer segmentation**
  - `backend/ml/segmentation.py`
  - `frontend/src/pages/Segments.jsx`
- **OBJ 3 — Recommendation engine**
  - `backend/ml/recommender.py`
  - `frontend/src/pages/Recommendations.jsx`
- **OBJ 4 — Popular products**
  - `backend/ml/popular_products.py`
  - `frontend/src/pages/PopularProducts.jsx`
- **OBJ 5 — Evaluation metrics**
  - `backend/ml/evaluation.py`
  - `frontend/src/pages/Evaluation.jsx`
- **OBJ 6 — Business insights**
  - `backend/routers/insights.py`
  - `frontend/src/pages/Insights.jsx`

## Tech Stack

- **Backend:** FastAPI, pandas, numpy, scipy, scikit-learn
- **Frontend:** React (Vite), Tailwind CSS, Recharts, React Router, Axios
- **Data:** UCI Online Retail dataset, Istanbul customer shopping dataset
