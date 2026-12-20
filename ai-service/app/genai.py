"""Ringkasan Generative AI yang 'grounded': angka dihitung sistem, LLM hanya menjelaskan, keluaran divalidasi, ada fallback template."""
import json, os, re, requests

MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")   # cek nama model yang tersedia di Google AI Studio, isi lewat env
URL = "https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent"
SYSTEM = """Kamu adalah asisten pemantau inventori untuk admin Gymnasyum (data SINTETIS untuk prototype).
ATURAN KETAT:
1. Gunakan HANYA data pada bagian DATA. Jangan mengarang produk, angka, atau fakta.
2. Jangan menghitung ulang angka. Kutip angka persis seperti pada DATA.
3. Jelaskan status stok memakai stock_status dari hasil model; jangan menilai sendiri.
4. Jangan membuat atau mengklaim keputusan pembelian/restock otomatis. Boleh menyarankan admin MENINJAU barang.
5. Jika data kurang, tulis pada 'limitations'.
Balas HANYA JSON dengan kunci: purchase_summary (string), inventory_insight (string),
attention_products (list of {product_id, reason}), recommendations (list of string), limitations (list of string).
Bahasa Indonesia, singkat."""

def compute_facts(p):
    counts = {"Safe": 0, "Need Attention": 0, "Restock Priority": 0}
    for x in p["products"]: counts[x["stock_status"]] += 1
    return {"period": p["period"], "total_purchases": p["total_purchases"], "total_purchase_value": p["total_purchase_value"],
            "jumlah_produk": len(p["products"]), "jumlah_per_status": counts}

def _nums(text):
    out = set()
    for m in re.findall(r"\d+(?:[.,]\d+)*", text):
        if re.fullmatch(r"\d{1,3}(\.\d{3})+", m): out.add(float(m.replace(".", "")))      # 2.500.000
        else: out.add(float(m.replace(",", ".")))
    return out

def allowed_numbers(p, facts):
    s = {0.0, 1.0, 2.0, 3.0}
    s |= {float(facts["total_purchases"]), float(facts["total_purchase_value"]), float(facts["jumlah_produk"])}
    s |= {float(v) for v in facts["jumlah_per_status"].values()}
    for x in p["products"]:
        s |= {float(x["current_stock"]), float(x["avg_daily_usage"])}
        s |= _nums(x["name"]) | _nums(x["product_id"])      # angka pada nama/ID produk (mis. 600ml, ID 12) bukan 'angka baru'
    s |= _nums(p["period"])
    return s

def validate(out, p, facts):
    problems = []
    ids = {x["product_id"] for x in p["products"]}
    text = json.dumps(out, ensure_ascii=False)
    bad = [n for n in _nums(text) if not any(abs(n - a) < 1e-6 or abs(n - round(a, 1)) < 1e-6 for a in allowed_numbers(p, facts))]
    if bad: problems.append(f"angka tidak ada di data sumber: {sorted(bad)}")
    for a in out.get("attention_products", []):
        if a.get("product_id") not in ids: problems.append(f"product_id tidak dikenal: {a.get('product_id')}")
    for k in ["purchase_summary", "inventory_insight", "attention_products", "recommendations", "limitations"]:
        if k not in out: problems.append(f"kunci hilang: {k}")
    return problems

def fallback(p, facts, reason):
    att = [x for x in p["products"] if x["stock_status"] != "Safe"]
    c = facts["jumlah_per_status"]
    return {"purchase_summary": f"Periode {p['period']}: {facts['total_purchases']} pembelian dengan total Rp{facts['total_purchase_value']:,.0f}.".replace(",", "."),
            "inventory_insight": f"Dari {facts['jumlah_produk']} produk: Safe {c['Safe']}, Need Attention {c['Need Attention']}, Restock Priority {c['Restock Priority']}.",
            "attention_products": [{"product_id": x["product_id"], "reason": f"Status model: {x['stock_status']} (stok {x['current_stock']})."} for x in att[:10]],
            "recommendations": ["Admin disarankan meninjau produk berstatus Need Attention dan Restock Priority. Sistem tidak melakukan pembelian otomatis."],
            "limitations": ["Ringkasan cadangan berbasis template (bukan hasil AI).", reason]}

def call_gemini(p, facts, key, timeout=15, retries=1):
    prompt = SYSTEM + "\n\nDATA:\n" + json.dumps({"facts": facts, "products": p["products"]}, ensure_ascii=False)
    body = {"contents": [{"parts": [{"text": prompt}]}], "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"}}
    last = None
    for _ in range(retries + 1):
        try:
            r = requests.post(URL.format(m=MODEL), headers={"x-goog-api-key": key}, json=body, timeout=timeout)
            r.raise_for_status()
            return json.loads(r.json()["candidates"][0]["content"]["parts"][0]["text"])
        except Exception as e:  # timeout, kuota (429), key salah (400/403), JSON rusak
            last = e
    raise RuntimeError(f"{type(last).__name__}: {last}")

def generate_summary(p, key=None):
    facts = compute_facts(p); key = key if key is not None else os.getenv("GEMINI_API_KEY", "")
    if not key: return {"source": "fallback", "summary": fallback(p, facts, "API key tidak tersedia."), "facts": facts, "validation": []}
    try:
        out = call_gemini(p, facts, key); probs = validate(out, p, facts)
        if probs: return {"source": "fallback", "summary": fallback(p, facts, "Keluaran AI ditolak validasi."), "facts": facts, "validation": probs}
        return {"source": "ai", "summary": out, "facts": facts, "model": MODEL, "validation": []}
    except Exception as e:
        return {"source": "fallback", "summary": fallback(p, facts, f"Layanan AI gagal ({type(e).__name__})."), "facts": facts, "validation": [str(e)[:200]]}