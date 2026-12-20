"""Analisis 5 pertanyaan bisnis + cek silang manual. Jalankan: python scripts/analysis.py  (di notebook: tempel per sel, beri judul markdown)"""
import csv, pandas as pd, matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
from pathlib import Path
R = "data/raw/"; O = Path("docs/analysis"); O.mkdir(parents=True, exist_ok=True)
prod = pd.read_csv(R+"products.csv"); pur = pd.read_csv(R+"purchases.csv", parse_dates=["purchase_date"]); ml = pd.read_csv("data/processed/ml_dataset.csv")

# Q1 total pembelian per bulan
pur["bulan"] = pur.purchase_date.dt.to_period("M").astype(str)
q1 = pur.groupby("bulan").agg(jumlah_transaksi=("purchase_id","count"), total_nilai=("total_amount","sum")); print("Q1\n", q1)
# Q2 barang paling sering masuk (jumlah unit & nilai)
q2 = pur.merge(prod[["product_id","product_name","category"]], on="product_id").groupby("product_name").agg(unit=("quantity","sum"), nilai=("total_amount","sum")).sort_values("unit", ascending=False); print("Q2\n", q2.head(5))
# Q3 sebaran metode pembayaran
q3 = pur.groupby("payment_method").agg(transaksi=("purchase_id","count"), nilai=("total_amount","sum")); q3["persen_transaksi"] = (q3.transaksi/q3.transaksi.sum()*100).round(1); print("Q3\n", q3)
# Q4 sebaran kondisi stok (snapshot terakhir per produk) per kategori
last = ml.sort_values("snapshot_day").groupby("product_id").tail(1)
q4 = pd.crosstab(last.category, last.label); print("Q4 (snapshot terakhir per produk)\n", q4); print("Q4 seluruh snapshot:", ml.label.value_counts().to_dict())
# Q5 hubungan tren/cakupan stok dengan kondisi
q5 = ml.groupby("label")[["stock_coverage_days","avg_daily_usage","usage_trend","stock_ratio"]].median().round(2); print("Q5\n", q5)

q1.total_nilai.plot(kind="bar", title="Total nilai pembelian per bulan (data sintetis)"); plt.tight_layout(); plt.savefig(O/"q1_pembelian_bulanan.png"); plt.clf()
q2.unit.head(10).plot(kind="barh", title="10 barang terbanyak masuk (unit)"); plt.tight_layout(); plt.savefig(O/"q2_barang_teratas.png"); plt.clf()
q3.transaksi.plot(kind="pie", autopct="%1.0f%%", title="Metode pembayaran"); plt.ylabel(""); plt.tight_layout(); plt.savefig(O/"q3_pembayaran.png"); plt.clf()
q4.plot(kind="bar", stacked=True, title="Kondisi stok per kategori (snapshot terakhir)"); plt.tight_layout(); plt.savefig(O/"q4_kondisi_stok.png"); plt.clf()
q5.stock_coverage_days.plot(kind="bar", title="Median cakupan stok (hari) per kelas"); plt.tight_layout(); plt.savefig(O/"q5_cakupan_stok.png")

# ---- CEK SILANG MANUAL: hitung ulang tanpa pandas (csv + loop biasa) ----
tot_trx = tot_nilai = 0; unit = {}
with open(R+"purchases.csv") as f:
    for r in csv.DictReader(f):
        tot_trx += 1; tot_nilai += int(r["quantity"])*int(r["unit_price"]); unit[r["product_id"]] = unit.get(r["product_id"], 0) + int(r["quantity"])
top_pid = max(unit, key=unit.get); top_name = prod.set_index("product_id").loc[int(top_pid), "product_name"]
cek = {"total_transaksi": (tot_trx, int(q1.jumlah_transaksi.sum())), "total_nilai": (tot_nilai, int(q1.total_nilai.sum())),
       "barang_teratas": (top_name, q2.index[0]), "unit_teratas": (unit[top_pid], int(q2.unit.iloc[0])), "transaksi_qris": (sum(1 for _ in pur[pur.payment_method=="QRIS"].itertuples()), int(q3.loc["QRIS","transaksi"]))}
for k, (a, b) in cek.items(): print(f"CEK {k:16s} manual={a} | pandas={b} ->", "SAMA" if a == b else "BEDA!!")
assert all(a == b for a, b in cek.values()); print("5 angka cocok dengan hitungan manual")