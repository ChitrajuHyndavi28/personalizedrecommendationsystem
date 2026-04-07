import numpy as np
import pandas as pd
from scipy.sparse import csr_matrix
from scipy.sparse.linalg import svds

try:
    import implicit  # optional on this environment
except Exception:  # pragma: no cover
    implicit = None


class RetailRecommender:

    def __init__(self, n_factors=50):
        self.n_factors = n_factors
        self.is_trained = False

        # Encoders: map string IDs to integer indices
        self.customer_to_idx = {}
        self.idx_to_customer = {}
        self.product_to_idx = {}
        self.idx_to_product = {}

        # Product name lookup
        self.product_names = {}
        self.product_categories = {}

        # Factorization storage
        self.U = None   # customer latent factors
        self.sigma = None
        self.Vt = None  # product latent factors
        self.model = None

        # Full predicted matrix (customers x products)
        self.predicted_matrix = None

        # Raw interaction matrix for fallback
        self.interaction_matrix = None

    def train(self, df: pd.DataFrame):
        """
        Train the SVD model on purchase history.
        df must have: customer_id, product_id, product_name, quantity
        """
        print("Training recommendation model...")

        # Store product name lookup
        self.product_names = (
            df.groupby("product_id")["product_name"]
            .first()
            .to_dict()
        )

        # Store category lookup if column exists
        if "category" in df.columns:
            self.product_categories = (
                df.groupby("product_id")["category"]
                .first()
                .to_dict()
            )

        # Build encoders
        customers = df["customer_id"].unique()
        products = df["product_id"].unique()

        self.customer_to_idx = {c: i for i, c in enumerate(customers)}
        self.idx_to_customer = {i: c for c, i in self.customer_to_idx.items()}
        self.product_to_idx = {p: i for i, p in enumerate(products)}
        self.idx_to_product = {i: p for p, i in self.product_to_idx.items()}

        n_customers = len(customers)
        n_products = len(products)

        # Build sparse interaction matrix
        # Cap quantity at 10 to prevent outliers dominating
        df_agg = (
            df.groupby(["customer_id", "product_id"])["quantity"]
            .sum()
            .clip(upper=10)
            .reset_index()
        )

        rows = df_agg["customer_id"].map(self.customer_to_idx).values
        cols = df_agg["product_id"].map(self.product_to_idx).values
        vals = df_agg["quantity"].astype(float).values

        self.interaction_matrix = csr_matrix(
            (vals, (rows, cols)),
            shape=(n_customers, n_products)
        )

        # Prefer requested ALS model when available; otherwise fallback.
        if implicit is not None:
            self.model = implicit.als.AlternatingLeastSquares(
                factors=50, iterations=20, regularization=0.1, random_state=42
            )
            self.model.fit(self.interaction_matrix.T.tocsr())
            self.U = self.model.user_factors
            self.Vt = self.model.item_factors.T
            self.sigma = np.ones(self.U.shape[1])
            self.predicted_matrix = np.dot(self.U, self.Vt)
            model_name = "ALS"
        else:
            # SVD decomposition fallback
            min_dim = min(n_customers, n_products)
            k = min(self.n_factors, min_dim - 1)
            if k >= 1:
                self.U, self.sigma, self.Vt = svds(self.interaction_matrix.astype(float), k=k)
                sigma_diag = np.diag(self.sigma)
                self.predicted_matrix = np.dot(np.dot(self.U, sigma_diag), self.Vt)
                model_name = "SVD fallback"
            else:
                # Tiny datasets cannot be factorized with svds; use direct matrix.
                self.U = self.interaction_matrix.toarray().astype(float)
                self.sigma = np.array([1.0])
                self.Vt = np.ones((1, n_products), dtype=float)
                self.predicted_matrix = self.U.copy()
                model_name = "matrix fallback"

        self.is_trained = True
        print(f"Model trained: {n_customers} customers, "
              f"{n_products} products, method={model_name}")

    def get_recommendations(self, customer_id: str, n: int = 5) -> list:
        """
        Return top-N product recommendations for a customer.
        Returns list of {product_id, product_name, score, category}
        score is normalized to 0-100 range.
        """
        if not self.is_trained:
            return []

        customer_id = str(customer_id)

        if customer_id not in self.customer_to_idx:
            return []

        idx = self.customer_to_idx[customer_id]

        # Get predicted scores for all products
        scores = self.predicted_matrix[idx]

        # Zero out products this customer already bought
        already_bought = self.interaction_matrix[idx].nonzero()[1]
        scores[already_bought] = -np.inf

        # Get top-N product indices
        top_indices = np.argsort(scores)[::-1][:n]

        # Normalize scores to 0-100
        valid_scores = scores[top_indices]
        valid_scores = np.where(
            valid_scores == -np.inf, 0, valid_scores
        )
        min_s = valid_scores.min()
        max_s = valid_scores.max()
        score_range = max_s - min_s if max_s != min_s else 1

        recommendations = []
        for i, prod_idx in enumerate(top_indices):
            product_id = self.idx_to_product[prod_idx]
            raw_score = valid_scores[i]
            normalized = round(((raw_score - min_s) / score_range) * 100)
            normalized = int(np.clip(normalized, 0, 100))

            recommendations.append({
                "product_id": str(product_id),
                "product_name": self.product_names.get(
                    product_id, "Unknown Product"
                ),
                "score": normalized,
            })

        return recommendations

    def get_similar_customers(self, customer_id: str, n: int = 5) -> list:
        """
        Find customers with similar purchase patterns
        using cosine similarity on customer latent vectors.
        """
        if not self.is_trained:
            return []

        customer_id = str(customer_id)

        if customer_id not in self.customer_to_idx:
            return []

        idx = self.customer_to_idx[customer_id]
        customer_vector = self.U[idx]

        # Cosine similarity against all customers
        norms = np.linalg.norm(self.U, axis=1)
        norms[norms == 0] = 1  # avoid division by zero
        own_norm = np.linalg.norm(customer_vector)
        if own_norm == 0:
            return []

        similarities = np.dot(self.U, customer_vector) / (norms * own_norm)
        similarities[idx] = -1

        top_indices = np.argsort(similarities)[::-1][:n]

        return [
            str(self.idx_to_customer[i])
            for i in top_indices
        ]

# Singleton instance used by the FastAPI app
recommender = RetailRecommender(n_factors=50)

