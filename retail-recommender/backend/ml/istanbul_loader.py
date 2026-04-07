from pathlib import Path

import pandas as pd


def load_istanbul_data() -> pd.DataFrame:
    """
    Load customer shopping data from backend/data/customer_shopping_data.csv.
    Parse invoice_date and compute total_spend.
    """
    data_dir = Path(__file__).resolve().parents[1] / "data"
    file_path = data_dir / "customer_shopping_data.csv"
    if not file_path.exists():
        raise FileNotFoundError("customer_shopping_data.csv not found in backend/data/")

    df = pd.read_csv(file_path)

    # Normalize column types
    df["customer_id"] = df["customer_id"].astype(str)
    if "gender" in df.columns:
        df["gender"] = df["gender"].astype(str)
    df["age"] = pd.to_numeric(df.get("age", 0), errors="coerce").fillna(0)
    df["quantity"] = pd.to_numeric(df.get("quantity", 0), errors="coerce").fillna(0)
    df["price"] = pd.to_numeric(df.get("price", 0), errors="coerce").fillna(0)

    # Parse invoice_date (dataset may be M/D/YYYY or DD/MM/YYYY)
    if "invoice_date" in df.columns:
        df["invoice_date"] = pd.to_datetime(df["invoice_date"], errors="coerce", dayfirst=True)
    else:
        df["invoice_date"] = pd.NaT

    # Ensure invoice_no exists for counting frequency
    if "invoice_no" not in df.columns:
        df["invoice_no"] = range(len(df))

    df["total_spend"] = df["quantity"] * df["price"]

    # Provide a default category if missing
    if "category" not in df.columns:
        df["category"] = "Unknown"
    df["category"] = df["category"].astype(str)

    return df.reset_index(drop=True)


def load_istanbul() -> pd.DataFrame:
    return load_istanbul_data()
