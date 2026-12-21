// apps/api/src/services/aiService.js
const AI_SERVICE_URL = (process.env.AI_SERVICE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const AI_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || 15000);

async function postJson(path, payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const res = await fetch(`${AI_SERVICE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`AI Service HTTP ${res.status}: ${errBody.slice(0, 200)}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Prediksi batch kondisi stok produk.
 * items: [{ product_id, current_stock, minimum_stock, avg_daily_usage, usage_trend, days_since_last_movement }]
 */
async function predictStockBatch(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { model_version: null, predictions: [] };
  }
  try {
    return await postJson("/api/v1/predict/stock-condition/batch", { items });
  } catch (err) {
    console.error("[aiService] predictStockBatch fallback:", err.message);
    return {
      model_version: "fallback",
      error: "Layanan AI tidak terjangkau sementara.",
      predictions: items.map((it) => ({
        product_id: String(it.product_id),
        prediction: null,
        confidence: null,
        probabilities: null,
      })),
    };
  }
}

/**
 * Ringkasan Generative AI (Gemini + validasi angka + template fallback di sisi FastAPI).
 * payload: { period, total_purchases, total_purchase_value, products: [{ product_id, name, current_stock, avg_daily_usage, stock_status }] }
 */
async function generateSummary(payload) {
  try {
    return await postJson("/api/v1/generate/summary", payload);
  } catch (err) {
    console.error("[aiService] generateSummary fallback:", err.message);
    const counts = { Safe: 0, "Need Attention": 0, "Restock Priority": 0 };
    for (const p of payload.products || []) {
      if (counts[p.stock_status] !== undefined) counts[p.stock_status] += 1;
    }
    return {
      source: "fallback",
      summary: {
        purchase_summary: `Periode ${payload.period}: ${payload.total_purchases} pembelian dengan total Rp${Number(payload.total_purchase_value || 0).toLocaleString("id-ID")}.`,
        inventory_insight: `Dari ${(payload.products || []).length} produk: Safe ${counts.Safe}, Need Attention ${counts["Need Attention"]}, Restock Priority ${counts["Restock Priority"]}.`,
        attention_products: (payload.products || [])
          .filter((p) => p.stock_status !== "Safe")
          .slice(0, 10)
          .map((p) => ({
            product_id: String(p.product_id),
            reason: `Status model: ${p.stock_status} (stok ${p.current_stock}).`,
          })),
        recommendations: [
          "Admin disarankan meninjau produk berstatus Need Attention dan Restock Priority. Sistem tidak melakukan pembelian otomatis.",
        ],
        limitations: [
          "Ringkasan cadangan berbasis template karena layanan AI sedang tidak terjangkau.",
        ],
      },
      facts: {
        period: payload.period,
        total_purchases: payload.total_purchases,
        total_purchase_value: payload.total_purchase_value,
        jumlah_produk: (payload.products || []).length,
        jumlah_per_status: counts,
      },
      validation: [err.message.slice(0, 150)],
    };
  }
}

module.exports = { predictStockBatch, generateSummary };