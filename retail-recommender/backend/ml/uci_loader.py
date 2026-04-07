from pathlib import Path

import pandas as pd


def load_uci():
    data_dir = Path(__file__).resolve().parents[1] / "data"
    xlsx_path = data_dir / "online_retail_II.xlsx"
    csv_path = data_dir / "online_retail_II.csv"

    if xlsx_path.exists():
        df = pd.read_excel(xlsx_path, sheet_name="Year 2010-2011")
    elif csv_path.exists():
        df = pd.read_csv(csv_path)
    else:
        raise FileNotFoundError("online_retail_II dataset not found in backend/data/")

    df = df.dropna(subset=["Customer ID"])
    df = df[~df["Invoice"].astype(str).str.startswith("C")]
    df = df.rename(
        columns={
            "Invoice": "invoice_no",
            "StockCode": "product_id",
            "Description": "product_name",
            "Quantity": "quantity",
            "InvoiceDate": "invoice_date",
            "Price": "unit_price",
            "Customer ID": "customer_id",
        }
    )
    df["customer_id"] = df["customer_id"].astype(int).astype(str)
    df["product_id"] = df["product_id"].astype(str)
    df["product_name"] = df["product_name"].fillna("Unknown Product")
    df["quantity"] = pd.to_numeric(df["quantity"], errors="coerce").fillna(0)
    df = df[df["quantity"] > 0]
    return df.reset_index(drop=True)

