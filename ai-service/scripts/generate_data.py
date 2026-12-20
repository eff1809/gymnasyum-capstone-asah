"""Generator data SINTETIS Gymnasyum (label: synthetic). Jalankan: python scripts/generate_data.py"""
import numpy as np, pandas as pd
from pathlib import Path

SEED, DAYS = 42, 120
START = pd.Timestamp("2026-08-01")
OUT = Path("data/raw"); OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(SEED)

NAMES = {
 "Minuman":      ["Air Mineral 600ml","Isotonik 500ml","Teh Botol","Kopi Kaleng","Air Kelapa","Jus Kemasan"],
 "Suplemen":     ["Protein Shake","Whey Sachet","BCAA Sachet","Kreatin Sachet","Pre-workout Sachet","Vitamin C"],
 "Perlengkapan": ["Handuk Gym","Sarung Tangan","Strap Angkat","Matras Yoga","Botol Shaker","Resistance Band"],
 "Kebersihan":   ["Hand Sanitizer","Tisu Basah","Sabun Cair","Disinfektan","Tisu Gulung","Pengharum Ruangan"],
 "Makanan":      ["Protein Bar","Oat Bar","Kacang Panggang","Pisang Kemasan","Granola Cup","Roti Gandum"],
}
PRICE = {"Minuman":(4000,12000),"Suplemen":(8000,45000),"Perlengkapan":(25000,120000),"Kebersihan":(8000,35000),"Makanan":(7000,25000)}
# scenario: (lambda harian, kemungkinan reorder per hari, faktor stok awal vs minimum)
SCEN = {"stabil":(1.5,0.45,4.0),"tinggi":(5.0,0.30,3.0),"dekat_min":(2.0,0.10,1.3),"lonjakan":(2.5,0.30,3.0),"jarang":(0.4,0.05,2.5)}
PAY = ["Tunai","QRIS","Transfer Bank","Debit"]; PAYW = [0.35,0.40,0.15,0.10]

products, moves, purchases, daily = [], [], [], []
pid, pur_id = 0, 0
for cat, names in NAMES.items():
    for nm in names:
        pid += 1
        sc = rng.choice(list(SCEN)); lam, p_re, f0 = SCEN[sc]
        minimum = int(rng.integers(8, 26)); price = int(round(rng.uniform(*PRICE[cat]), -2))
        stock = int(minimum * f0 + rng.integers(0, 10)); spike_start = int(rng.integers(40, 100))
        products.append(dict(product_id=pid, product_name=nm, category=cat, unit="pcs", unit_price=price,
                             minimum_stock=minimum, initial_stock=stock, scenario=sc))
        pending = None
        for d in range(DAYS):
            date = START + pd.Timedelta(days=d)
            if pending and pending[0] == d:                      # barang diterima (pembelian staff)
                q = pending[1]; pur_id += 1
                purchases.append(dict(purchase_id=pur_id, purchase_date=date.date(), product_id=pid, quantity=q,
                                      unit_price=price, total_amount=q*price, payment_method=rng.choice(PAY, p=PAYW), created_by="staff"))
                moves.append(dict(date=date.date(), product_id=pid, movement_type="IN", quantity=q, stock_before=stock, stock_after=stock+q, reference=f"PUR-{pur_id}"))
                stock += q; pending = None
            mult = 3.0 if (sc == "lonjakan" and spike_start <= d < spike_start + 8) else 1.0
            demand = int(rng.poisson(lam * mult)); used = min(demand, stock)
            if used > 0:
                moves.append(dict(date=date.date(), product_id=pid, movement_type="OUT", quantity=used, stock_before=stock, stock_after=stock-used, reference="USAGE"))
            stock -= used
            daily.append(dict(product_id=pid, day=d, date=date.date(), demand=demand, used=used, stock_end=stock))
            if pending is None and stock <= minimum * 1.2 and rng.random() < p_re:
                pending = (d + int(rng.integers(2, 6)), int(round(lam * rng.uniform(10, 20) + minimum)))

pd.DataFrame(products).to_csv(OUT/"products.csv", index=False)
pd.DataFrame(purchases).to_csv(OUT/"purchases.csv", index=False)
pd.DataFrame(moves).to_csv(OUT/"stock_movements.csv", index=False)
pd.DataFrame(daily).to_csv(OUT/"daily_stock.csv", index=False)
print("products", len(products), "| purchases", len(purchases), "| movements", len(moves), "| daily", len(daily))