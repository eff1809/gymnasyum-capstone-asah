"""Train + evaluasi 3 model (baseline + 2 pembanding) pada split terpisah per produk. Jalankan: python scripts/train.py"""
import json, sys, joblib, numpy as np, pandas as pd
sys.path.insert(0, ".")
from sklearn.model_selection import GroupShuffleSplit
from sklearn.dummy import DummyClassifier
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import f1_score, recall_score, accuracy_score, classification_report, confusion_matrix
from app.features import FEATURES, LABELS

SEED = 42
df = pd.read_csv("data/processed/ml_dataset.csv")
X, y, g = df[FEATURES], df["label"], df["product_id"]
# split per PRODUK (produk yang sama tidak muncul di train & test) -> mencegah kebocoran antar snapshot
tr, te = next(GroupShuffleSplit(n_splits=1, test_size=0.3, random_state=SEED).split(X, y, g))
Xtr, Xte, ytr, yte = X.iloc[tr], X.iloc[te], y.iloc[tr], y.iloc[te]
print("train", len(Xtr), "test", len(Xte)); print(yte.value_counts().to_dict())

models = {
 "Baseline (kelas mayoritas)": DummyClassifier(strategy="most_frequent"),
 "Decision Tree (depth=5)":    DecisionTreeClassifier(max_depth=5, class_weight="balanced", random_state=SEED),
 "Random Forest (200 pohon)":  RandomForestClassifier(n_estimators=200, max_depth=8, class_weight="balanced", random_state=SEED, n_jobs=-1),
}
res = {}
for name, m in models.items():
    m.fit(Xtr, ytr); p = m.predict(Xte)
    res[name] = dict(accuracy=accuracy_score(yte, p), macro_f1=f1_score(yte, p, average="macro"),
                     recall_restock=recall_score(yte, p, labels=["Restock Priority"], average="macro"))
tab = pd.DataFrame(res).T.round(3); print(tab)

cand = {k: v for k, v in res.items() if not k.startswith("Baseline")}
best = max(cand, key=lambda k: (cand[k]["macro_f1"], cand[k]["recall_restock"]))   # pilih berdasarkan macro-F1, seri -> recall kelas kritis
pb = models[best].predict(Xte)
print("\nMODEL TERPILIH:", best); print(classification_report(yte, pb, labels=LABELS, digits=3))
cm = pd.DataFrame(confusion_matrix(yte, pb, labels=LABELS), index=[f"asli:{l}" for l in LABELS], columns=[f"pred:{l}" for l in LABELS]); print(cm)
if hasattr(models[best], "feature_importances_"):
    print(pd.Series(models[best].feature_importances_, index=FEATURES).sort_values(ascending=False).round(3))
joblib.dump(dict(model=models[best], features=FEATURES, labels=LABELS, version="1.0.0", name=best), "artifacts/model.joblib")
json.dump(dict(chosen=best, results=res, test_size=len(Xte), seed=SEED, confusion_matrix=cm.values.tolist()), open("artifacts/metrics.json","w"), indent=2)
tab.to_csv("artifacts/model_comparison.csv"); print("tersimpan: artifacts/model.joblib, metrics.json, model_comparison.csv")