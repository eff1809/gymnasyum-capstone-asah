import joblib
from typing import List, Literal
import pandas as pd
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from app.features import add_derived
from app.genai import generate_summary

bundle = joblib.load("artifacts/model.joblib")          # dimuat sekali saat start
app = FastAPI(title="Gymnasyum AI Service", version=bundle["version"],
              description="Klasifikasi kondisi stok + ringkasan Generative AI. Data SINTETIS; hanya pendukung monitoring, tanpa restock otomatis.")

import os
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()  # otomatis membaca ai-service/.env saat dijalankan lokal

ALLOWED_ORIGINS = [
    o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.exception_handler(RequestValidationError)
async def on_invalid(_: Request, exc: RequestValidationError):
    det = [{"field": ".".join(str(x) for x in e["loc"][1:]), "message": e["msg"]} for e in exc.errors()]
    return JSONResponse(status_code=422, content={"code": "VALIDATION_ERROR", "message": "Input tidak valid.", "details": det})

class StockIn(BaseModel):
    product_id: str = Field(min_length=1)
    current_stock: float = Field(ge=0)
    minimum_stock: float = Field(ge=0)
    avg_daily_usage: float = Field(ge=0)
    usage_trend: float = Field(ge=0)
    days_since_last_movement: int = Field(ge=0)
class BatchIn(BaseModel):
    items: List[StockIn] = Field(min_length=1, max_length=500)

def predict(items: List[StockIn]):
    df = add_derived(pd.DataFrame([i.model_dump() for i in items]))
    m = bundle["model"]; proba = m.predict_proba(df[bundle["features"]]); out = []
    for it, pr in zip(items, proba):
        probs = {c: round(float(v), 4) for c, v in zip(m.classes_, pr)}
        top = max(probs, key=probs.get); out.append({"product_id": it.product_id, "prediction": top, "confidence": probs[top], "probabilities": probs})
    return out

@app.get("/health")
def health(): return {"status": "ok", "model": bundle["name"], "model_version": bundle["version"]}

@app.post("/api/v1/predict/stock-condition")
def predict_one(item: StockIn):
    return {"model_version": bundle["version"], **predict([item])[0]}

@app.post("/api/v1/predict/stock-condition/batch")
def predict_batch(body: BatchIn):
    return {"model_version": bundle["version"], "predictions": predict(body.items)}

class ProductStatus(BaseModel):
    product_id: str; name: str
    current_stock: float = Field(ge=0); avg_daily_usage: float = Field(ge=0)
    stock_status: Literal["Safe", "Need Attention", "Restock Priority"]
class SummaryIn(BaseModel):
    period: str = Field(min_length=4)
    total_purchases: int = Field(ge=0); total_purchase_value: float = Field(ge=0)
    products: List[ProductStatus] = Field(min_length=1, max_length=100)

@app.post("/api/v1/generate/summary")
def summary(body: SummaryIn):
    return generate_summary(body.model_dump())