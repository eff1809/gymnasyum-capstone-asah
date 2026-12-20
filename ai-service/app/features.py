import numpy as np
FEATURES = ["current_stock","minimum_stock","avg_daily_usage","usage_trend","days_since_last_movement","stock_ratio","stock_coverage_days"]
LABELS = ["Safe","Need Attention","Restock Priority"]

def add_derived(df):
    """Fitur turunan dihitung dari fitur mentah saja (sama persis saat training dan inference)."""
    df = df.copy()
    df["stock_ratio"] = df["current_stock"] / df["minimum_stock"].clip(lower=1)
    cov = np.where(df["avg_daily_usage"] > 0, df["current_stock"] / df["avg_daily_usage"].replace(0, np.nan), 999.0)
    df["stock_coverage_days"] = np.minimum(cov, 999.0)
    return df