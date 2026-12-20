"""10 kasus uji ringkasan GenAI + 2 simulasi kegagalan. Bukti -> artifacts/genai_test_results.csv
Jalankan (key di env): GEMINI_API_KEY=xxx python scripts/run_genai_cases.py   (Windows PowerShell: $env:GEMINI_API_KEY="xxx")"""
import sys, os, json, joblib, pandas as pd
sys.path.insert(0, ".")
from app.genai import generate_summary, compute_facts
from app.features import add_derived

R = "data/raw/"; START = pd.Timestamp("2026-08-01")
prod = pd.read_csv(R+"products.csv"); pur = pd.read_csv(R+"purchases.csv", parse_dates=["purchase_date"]); ml = pd.read_csv("data/processed/ml_dataset.csv")
b = joblib.load("artifacts/model.joblib"); m = b["model"]

def payload(case):
    end = 40 + case*7                                   # akhir periode (hari ke-)
    lo, hi = START + pd.Timedelta(days=end-13), START + pd.Timedelta(days=end)
    w = pur[(pur.purchase_date >= lo) & (pur.purchase_date <= hi)]
    snap = ml[ml.snapshot_day <= end].sort_values("snapshot_day").groupby("product_id").tail(1)
    snap = snap.sample(n=8, random_state=case).copy()
    snap["stock_status"] = m.predict(add_derived(snap)[b["features"]])
    names = prod.set_index("product_id")["product_name"]
    products = [dict(product_id=str(r.product_id), name=names[r.product_id], current_stock=float(r.current_stock),
                     avg_daily_usage=round(float(r.avg_daily_usage), 2), stock_status=r.stock_status) for r in snap.itertuples()]
    return dict(period=f"{lo.date()} s/d {hi.date()}", total_purchases=int(len(w)), total_purchase_value=float(w.total_amount.sum()), products=products)

rows = []
for i in range(1, 11):
    p = payload(i); res = generate_summary(p)
    truth = (int(len(pur[(pur.purchase_date >= pd.Timestamp(p['period'][:10])) & (pur.purchase_date <= pd.Timestamp(p['period'][-10:]))])), )
    rows.append(dict(case=i, period=p["period"], source=res["source"], total_purchases_sumber=p["total_purchases"],
                     total_purchases_cocok_data=(res["facts"]["total_purchases"] == truth[0]), validasi_lolos=(len(res["validation"]) == 0),
                     catatan_validasi="; ".join(res["validation"])[:150], contoh_ringkasan=res["summary"]["purchase_summary"][:140]))
p = payload(1)
for label, key in [("simulasi_key_tidak_valid", "KEY-SALAH"), ("simulasi_tanpa_key", "")]:
    r = generate_summary(p, key=key)
    rows.append(dict(case=label, period=p["period"], source=r["source"], total_purchases_sumber=p["total_purchases"], total_purchases_cocok_data=True,
                     validasi_lolos=False, catatan_validasi=r["summary"]["limitations"][-1], contoh_ringkasan=r["summary"]["purchase_summary"][:140]))
out = pd.DataFrame(rows); out.to_csv("artifacts/genai_test_results.csv", index=False); print(out[["case","source","total_purchases_cocok_data","validasi_lolos","catatan_validasi"]].to_string())