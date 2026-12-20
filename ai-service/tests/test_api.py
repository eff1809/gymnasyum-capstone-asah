from fastapi.testclient import TestClient
from app.main import app
c = TestClient(app)
ok = {"product_id":"1","current_stock":5,"minimum_stock":10,"avg_daily_usage":3.0,"usage_trend":1.4,"days_since_last_movement":1}
print("health        :", c.get("/health").json())
print("valid         :", c.post("/api/v1/predict/stock-condition", json=ok).json())
print("kolom hilang  :", c.post("/api/v1/predict/stock-condition", json={k:v for k,v in ok.items() if k!="minimum_stock"}).status_code, c.post("/api/v1/predict/stock-condition", json={k:v for k,v in ok.items() if k!="minimum_stock"}).json())
print("tipe salah    :", c.post("/api/v1/predict/stock-condition", json={**ok,"current_stock":"abc"}).status_code)
print("nilai negatif :", c.post("/api/v1/predict/stock-condition", json={**ok,"current_stock":-5}).status_code)
print("batch         :", c.post("/api/v1/predict/stock-condition/batch", json={"items":[ok,{**ok,"product_id":"2","current_stock":80,"avg_daily_usage":0.5}]}).json()["predictions"][1]["prediction"])