"""RENCANA B: ekspor prediksi batch (produk di dataset sintetis) ke JSON untuk ditampilkan tim Full-stack. Label hasilnya jujur: 'prediksi model pada data sintetis'."""
import sys, json, joblib, pandas as pd
sys.path.insert(0, ".")
from app.features import add_derived
b = joblib.load("artifacts/model.joblib"); ml = pd.read_csv("data/processed/ml_dataset.csv"); prod = pd.read_csv("data/raw/products.csv").set_index("product_id")
last = ml.sort_values("snapshot_day").groupby("product_id").tail(1).copy()
pr = b["model"].predict_proba(add_derived(last)[b["features"]])
out = [dict(product_id=int(r.product_id), name=prod.loc[r.product_id, "product_name"], current_stock=int(r.current_stock), prediction=b["model"].classes_[p.argmax()], confidence=round(float(p.max()), 3))
       for r, p in zip(last.itertuples(), pr)]
json.dump(dict(note="Prediksi model pada data SINTETIS (batch)", model_version=b["version"], items=out), open("artifacts/predictions_seed.json", "w"), indent=2, ensure_ascii=False); print(len(out), "produk diekspor")