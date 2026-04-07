from __future__ import annotations

import os
import subprocess
from pathlib import Path


def run_download(dataset: str, output_dir: Path) -> None:
    cmd = [
        "kaggle",
        "datasets",
        "download",
        "-d",
        dataset,
        "--path",
        str(output_dir),
        "--unzip",
    ]
    print(f"Downloading {dataset} ...")
    subprocess.run(cmd, check=True)


def main() -> None:
    backend_dir = Path(__file__).resolve().parent
    data_dir = backend_dir / "data"
    data_dir.mkdir(parents=True, exist_ok=True)

    kaggle_key_path = Path.home() / ".kaggle" / "kaggle.json"
    if not kaggle_key_path.exists():
        raise FileNotFoundError(
            f"Kaggle API key not found at {kaggle_key_path}. "
            "Place kaggle.json there and run this script again."
        )

    os.environ["KAGGLE_CONFIG_DIR"] = str(kaggle_key_path.parent)

    run_download("mashlyn/online-retail-ii-uci", data_dir)
    run_download("mehmettahiraslan/customer-shopping-dataset", data_dir)
    print("Done. Datasets downloaded to backend/data/")


if __name__ == "__main__":
    main()
