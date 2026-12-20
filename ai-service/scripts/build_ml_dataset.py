"""Snapshot fitur (HANYA data <= hari t) + label dari 14 hari KE DEPAN. Jalankan: python scripts/build_ml_dataset.py"""
import numpy as np, pandas as pd, sys
sys.path.insert(0, ".")
from app.features import add_derived
R = "data/raw/"
prod = pd.read_csv(R+"products.csv"); daily = pd.read_csv(R+"daily_stock.csv"); mv = pd.read_csv(R+"stock_movements.csv", parse_dates=["date"])
START = pd.Timestamp("2026-08-01"); mv["day"] = (mv["date"] - START).dt.days
H_RP, H_NA = 7, 14          # horizon label (hari)
rows = []
for _, p in prod.iterrows():
    d = daily[daily.product_id == p.product_id].sort_values("day"); used = d["used"].to_numpy(); dem = d["demand"].to_numpy(); stock = d["stock_end"].to_numpy()
    last_mv = mv[mv.product_id == p.product_id]["day"].to_numpy()
    for t in range(30, 120 - H_NA, 3):
        cur = int(stock[t]); u14 = used[t-13:t+1].sum(); u7 = used[t-6:t+1].sum(); u7p = used[t-13:t-6].sum()
        past = last_mv[last_mv <= t]
        feat = dict(product_id=p.product_id, snapshot_day=t, category=p.category, current_stock=cur, minimum_stock=p.minimum_stock,
                    avg_daily_usage=u14/14, usage_trend=(u7+1)/(u7p+1), days_since_last_movement=int(min(t-past.max(), 60)) if len(past) else 60)
        # label dari permintaan masa depan, tanpa restock (skenario "jika tidak ada pembelian")
        cum = np.cumsum(dem[t+1:t+1+H_NA]); remaining = cur - cum
        stockout_7 = bool((remaining[:H_RP] <= 0).any()); below_min_14 = bool((remaining <= p.minimum_stock).any()) or cur <= p.minimum_stock
        feat["label"] = "Restock Priority" if stockout_7 else ("Need Attention" if below_min_14 else "Safe")
        rows.append(feat)
df = add_derived(pd.DataFrame(rows)); df.to_csv("data/processed/ml_dataset.csv", index=False)
print(df.shape); print(df.label.value_counts()); print(df.groupby("label")[["current_stock","avg_daily_usage","stock_coverage_days"]].median().round(2))