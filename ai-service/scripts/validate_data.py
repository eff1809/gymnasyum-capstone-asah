"""Assessing + validasi data. Semua assert harus lolos."""
import pandas as pd
R = "data/raw/"
p, pu, mv, dl = (pd.read_csv(R+f) for f in ["products.csv","purchases.csv","stock_movements.csv","daily_stock.csv"])
print("Duplikat:", p.duplicated().sum(), pu.duplicated().sum(), mv.duplicated().sum(), dl.duplicated().sum())
print("Nilai kosong:", p.isna().sum().sum(), pu.isna().sum().sum(), mv.isna().sum().sum(), dl.isna().sum().sum())
assert not pu.duplicated("purchase_id").any()
assert (dl.stock_end >= 0).all(), "stok negatif!"
assert (mv.quantity > 0).all() and (pu.quantity > 0).all() and (pu.unit_price >= 0).all()
sign = mv.movement_type.map({"IN": 1, "OUT": -1})
assert ((mv.stock_before + sign*mv.quantity) == mv.stock_after).all(), "stok before/after tidak konsisten"
assert (pu.quantity*pu.unit_price == pu.total_amount).all(), "total_amount salah"
assert set(pu.payment_method) <= {"Tunai","QRIS","Transfer Bank","Debit"}
print("OUTLIER quantity (IQR) :", int(((pu.quantity > pu.quantity.quantile(.75)+1.5*(pu.quantity.quantile(.75)-pu.quantity.quantile(.25)))).sum()), "baris (dibiarkan; wajar utk pembelian besar)")
print("VALIDASI LOLOS")