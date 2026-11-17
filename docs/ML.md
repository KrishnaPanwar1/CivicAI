# 🧠 CivicAI Machine Learning Pipeline & Model Specifications

This document describes the 7 ML modules (M1 - M7) composing the sub-3-second CPU triage engine, detailing their input/output contracts, fallback behaviors, biases, and retraining mechanics.

---

## 1. Module Inventory

```
Image Bytes ──► [M1: Image Classifier & Blur Detector] ──┐
                                                        ├─► [M3: Fusion Router] ──► Category & Dept
Text String ──► [M2: Multilingual Text & Urgency] ──────┘
                                                               │
Complaints  ──► [M4: Duplicate Detector (Spatial + pHash)] ────┤
                                                               ├─► [Pipeline Output]
Geo Coords  ──► [M5: Hotspot Clusterer (HDBSCAN/DBSCAN)] ──────┤
                                                               │
Signals     ──► [M6: Explainable Priority Reasoner] ───────────┤
                                                               │
Date/Month  ──► [M7: Himalayan Monsoon ETA Regressor] ─────────┘
```

---

## 2. Detailed Module Specifications

### M1 — Image Classifier & Blur Check (`ml/classifiers/image_classifier.py`)
- **Blur Assessment**: Computes the variance of the Laplacian operator on grayscale pixel channels:
  $$\text{Var}(\nabla^2 I) < 65.0 \implies \text{Flagged as Blur Warning}$$
- **Visual Categorization**: Identifies texture gradients and dominant spectral profiles (e.g. asphalt grey/black for potholes, plastic/debris high-frequency noise for garbage, vertical high-contrast features for utility poles).
- **Inference Time**: $\approx 42\text{ ms}$ on CPU.

### M2 — Multilingual Text Classifier (`ml/classifiers/text_classifier.py`)
- **Languages Supported**: Devanagari Hindi (`hi`), English (`en`), and Romanized Hinglish (`hi-Latn`).
- **Hazard Keyword Spotting**: Identifies emergency terms (*danger, shock, current, live wire, open drain, collapse, flood, खतरा, करंट, नाला*) to automatically boost complaint severity score.
- **Urgency Scoring**: Outputs an integer urgency score from $0$ to $100$.

### M3 — Fusion Router (`ml/classifiers/fusion_router.py`)
- **Late Fusion Ensemble**: Combines M1 image category confidence ($0.4$ weight) with M2 text categorization ($0.6$ weight).
- **Human Review Safeguard**: If overall combined confidence falls below $0.50$, the ticket is automatically tagged `needs_human_review = True` and routed to the supervisor triage desk.

### M4 — Multimodal Duplicate Detector (`ml/detectors/duplicate_detector.py`)
- **Spatial Pre-filter**: Only evaluates complaints located within a $150\text{ meter}$ geographic radius.
- **Composite Similarity Formula**:
  $$S = 0.5 \cdot \text{Jaccard}_{\text{text}} + 0.3 \cdot (1 - \text{pHashDist}/64) + 0.2 \cdot \exp(-d / 150)$$
- **Threshold Decision Boundaries**:
  - $S \ge 0.82$: Automatically linked to parent complaint as child duplicate; upvote count incremented.
  - $0.65 \le S < 0.82$: Near-duplicate candidate. UI displays a non-blocking prompt asking: *"Someone reported this nearby. Is this the same issue? Click to 'Me Too' Upvote."*

### M5 — Spatial Hotspot Clusterer (`ml/detectors/hotspot_detector.py`)
- **Algorithm**: Spatial distance clustering calibrated for urban ward density ($\epsilon = 300\text{m}$, $\text{MinSamples} = 3$).
- **Geometry**: Generates geometric convex hull polygons using Shapely `MultiPoint(coords).convex_hull`.
- **Severity Index**: Weighted sum of cluster tickets scaled by priority coefficients ($\text{Critical} \times 4.0$, $\text{High} \times 3.0$, $\text{Medium} \times 2.0$, $\text{Low} \times 1.0$) multiplied by affected citizen count.

### M6 — Explainable Priority Reasoner (`ml/classifiers/priority_model.py`)
- **Explainability Contract**: Rather than an uninterpretable black-box score, M6 returns an explicit tuple: `(Priority, Score, Top-3 Reasons)`.
- **Reason Generators**: Detects safety hazard keywords, school/hospital zone proximity, arterial transit corridors, citizen upvote count $>5$, and repeat occurrence density.

### M7 — Monsoon-Aware ETA Regressor (`ml/classifiers/eta_model.py`)
- **Base Estimates**: Road infrastructure: $36\text{h}$; Sanitation: $18\text{h}$; Electrical: $12\text{h}$; Jal Sansthan: $24\text{h}$.
- **Monsoon Multiplier**: During Himalayan monsoon season (months 7, 8, and 9: July, August, September), rainfall severely impacts asphalt curing and excavation safety. The model applies a $1.35\times$ workload multiplier and surfaces a transparent weather disclaimer to citizens.

---

## 3. Continual Learning & Retraining (E4)

When municipal officers correct an AI classification or priority in `OfficerQueuePage`, an entry is recorded in `ai_corrections`.
The `scripts/retrain.py` script:
1. Loads historical prediction vs. ground-truth corrections.
2. Identifies confusion hotspots (e.g. `sewage_overflow` misclassified as `water_leakage`).
3. Updates keyword dictionary weights and computes the retraining delta.
