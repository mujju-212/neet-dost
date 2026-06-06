# NEET Dost — Development Plan (Phases 3–8)

> Phases 1-2 (Data Audit + Analytics Pipeline) are **COMPLETE** ✅

> Update (2026-05-19): The codebase has moved ahead of this original plan. Phase 3 is complete, Phase 4 backend API is functionally complete for analytics/questions/ML/chat, a unified CSV export now exists at `backend/data/master_dataset.csv`, and the main unfinished work is the React frontend plus broader integration/deployment polish.

---

## Current Project State

```
neet dost/
├── datasets/                          ✅ 36 JSON files, 2240 Qs, clean
├── backend/
│   ├── data/
│   │   ├── loader.py                  ✅ Master dataset builder + parquet cache
│   │   └── master_dataset.parquet     ✅ Cached dataset
│   │   └── master_dataset.csv         ✅ Unified single-file CSV export
│   ├── analytics/
│   │   ├── weightage.py               ✅ Chapter/topic weightage
│   │   ├── trends.py                  ✅ Rising/falling trend detection
│   │   ├── gaps.py                    ✅ Overdue chapter detection
│   │   └── prediction.py             ✅ Prediction engine (freq+trend+gap)
│   ├── ml/                            ✅ Phase 3 — ML Models
│   │   ├── __init__.py
│   │   ├── difficulty_classifier.py   ✅ Random Forest classifier
│   │   ├── repetition_finder.py       ✅ TF-IDF + Cosine Similarity
│   │   └── train.py                   ✅ Training orchestrator
│   ├── api/                           ✅ Phase 4 — FastAPI Backend
│   │   ├── __init__.py
│   │   ├── main.py                    ✅ FastAPI app + CORS
│   │   ├── routes_analytics.py        ✅ Analytics endpoints
│   │   ├── routes_predictions.py      ✅ Prediction endpoints
│   │   ├── routes_questions.py        ✅ Question browsing + CSV export
│   │   └── routes_chat.py             ✅ Data-backed chat endpoint
│   ├── chat/                          ✅ Phase 6 — Chat Assistant (backend)
│   │   ├── __init__.py
│   │   ├── intent_classifier.py       ✅ Intent detection (LogisticRegression)
│   │   ├── entity_extractor.py        ✅ Subject/chapter/topic extraction
│   │   ├── query_executor.py          ✅ Maps intents → data queries
│   │   └── training_data.py           ✅ Intent training examples
│   ├── models/                        ✅ Saved .pkl model files
│   └── output/                        ✅ Analytics + ML JSON outputs
├── frontend/                          🔲 Phase 5 — React Dashboard still pending
├── run_pipeline.py                    ✅ Pipeline runner
└── data_audit.py                      ✅ Audit script (can archive)
```

---

## Reality Check — What Is Actually Left

| Area | Status | Notes |
|---|---|---|
| Phase 3 — ML Models | ✅ Complete | Difficulty model, repetition finder, training orchestrator, saved model artifacts all exist |
| Phase 4 — FastAPI Backend | ✅ Complete | Analytics, predictions, questions, ML, chat routes are available |
| Unified Dataset CSV | ✅ Complete | Single CSV now available at `backend/data/master_dataset.csv` |
| Phase 5 — React Frontend | 🔲 Pending | No actual frontend app folder/code exists yet |
| Phase 6 — Chat Assistant UI | 🔲 Partial | Backend chat logic exists, but no frontend chat page yet |
| Phase 7 — Integration & Testing | 🔲 Pending | Needs broader test coverage and end-to-end validation |
| Phase 8 — Deployment | 🔲 Pending | Deployment configuration still not created |

## Recommended Next Build Order From Here

1. Build the React/Vite frontend shell and dashboard pages
2. Connect frontend pages to existing FastAPI endpoints
3. Add integration tests for `/api/chat`, `/api/questions`, and `/api/ml`
4. Add deployment config for backend + frontend

---

## Phase 3 — ML Models

### 3A. Difficulty Classifier

| Item | Detail |
|---|---|
| **Goal** | Predict difficulty (Easy/Medium/Hard) from question features |
| **Algorithm** | Random Forest Classifier (scikit-learn) |
| **File** | `backend/ml/difficulty_classifier.py` |
| **Training Data** | All 2,240 questions (labeled with `Difficulty_Level`) |
| **Train/Test Split** | 80/20 stratified split |

**Features to extract from each question:**

| Feature | Type | Source |
|---|---|---|
| `Question_Length` | int | `len(Question_Text)` — already in DataFrame |
| `Word_Count` | int | word count — already in DataFrame |
| `Has_Numbers` | bool | contains digits — already in DataFrame |
| `Is_Assertion_Reason` | bool | AR-type question — already in DataFrame |
| `Is_Match_Type` | bool | match-the-following — already in DataFrame |
| `Option_Avg_Length` | float | avg character length of 4 options |
| `Cognitive_Level_Encoded` | int | Remember=1, Understand=2, Apply=3, Analyze=4 |
| `Question_Type_Encoded` | int | Factual=1, Conceptual=2, Numerical=3, Application=4 |
| `Subject_Encoded` | int | One-hot or label encode |
| `Class_Encoded` | int | Class 11=0, Class 12=1 |
| `Chapter_Frequency` | float | How often this chapter appears (from weightage) |

**Implementation steps:**
1. Build feature extraction function → `extract_features(df) → feature_matrix`
2. Encode target → `Difficulty_Level` → {Easy:0, Medium:1, Hard:2}
3. Train/test split (80/20, stratified by difficulty + subject)
4. Train RandomForestClassifier(n_estimators=200, max_depth=15)
5. Evaluate: accuracy, confusion matrix, classification report
6. Save model → `backend/models/difficulty_model.pkl`
7. Build `predict(question_text, metadata)` function for API

**Expected accuracy:** ~70-78% (3-class problem with subjective labels)

---

### 3B. Repetition Finder

| Item | Detail |
|---|---|
| **Goal** | Find similar/repeated questions across years |
| **Algorithm** | TF-IDF Vectorization + Cosine Similarity |
| **File** | `backend/ml/repetition_finder.py` |
| **Input** | All 2,240 question texts |
| **Output** | Similarity clusters with scores |

**Implementation steps:**
1. Preprocess question text:
   - Lowercase, remove punctuation
   - Remove stop words (NLTK)
   - Optional: lemmatize with NLTK WordNetLemmatizer
2. Build TF-IDF matrix → `TfidfVectorizer(max_features=5000, ngram_range=(1,2))`
3. Compute pairwise cosine similarity (only within same subject)
4. Filter pairs with similarity > 0.65 (threshold)
5. Group into clusters using connected components or DBSCAN
6. For each cluster, store:
   - `cluster_id`, `question_ids[]`, `years[]`, `similarity_score`
   - `representative_question` (highest avg similarity)
7. Save results → `backend/output/repetition_clusters.json`
8. Save TF-IDF model → `backend/models/tfidf_model.pkl`

**Similarity thresholds:**
| Score | Meaning |
|---|---|
| > 0.85 | Near-identical (likely direct repeat) |
| 0.70–0.85 | Very similar (concept repeat, numbers changed) |
| 0.55–0.70 | Related (same topic, different angle) |
| < 0.55 | Different questions |

---

### 3C. Training Orchestrator

| Item | Detail |
|---|---|
| **File** | `backend/ml/train.py` |
| **Purpose** | Single script to train all ML models |

```
python -m backend.ml.train
  → Loads master dataset
  → Trains Difficulty Classifier → saves .pkl
  → Runs Repetition Finder → saves clusters + .pkl
  → Prints evaluation metrics
  → Total time: ~10-20 seconds
```

---

## Phase 4 — FastAPI Backend

### Architecture

```
FastAPI App (main.py)
├── /api/analytics/        → Weightage, Trends, Gaps data
├── /api/predictions/      → Chapter & topic predictions
├── /api/questions/        → Browse/filter/search questions
├── /api/ml/               → Difficulty prediction, repetition clusters
├── /api/chat/             → Chat assistant endpoint
└── /api/dashboard/        → Aggregated dashboard data
```

### File: `backend/api/main.py`

| Item | Detail |
|---|---|
| **Framework** | FastAPI with Uvicorn |
| **CORS** | Allow all origins (dev), restrict in production |
| **Startup** | Load master dataset + ML models into memory on boot |
| **Response** | All JSON responses, Pydantic models for validation |

**Startup flow:**
```python
@app.on_event("startup")
async def startup():
    app.state.df = load_master_dataset()          # ~0.1s from cache
    app.state.models = load_trained_models()       # ~0.5s
    app.state.analytics = precompute_analytics()   # ~1s
```

### File: `backend/api/routes_analytics.py`

| Endpoint | Method | Returns |
|---|---|---|
| `/api/analytics/weightage` | GET | Chapter weightage by subject |
| `/api/analytics/weightage/{subject}` | GET | Weightage for specific subject |
| `/api/analytics/trends` | GET | All trend data |
| `/api/analytics/trends/hot` | GET | Top rising chapters |
| `/api/analytics/trends/cold` | GET | Top falling chapters |
| `/api/analytics/gaps` | GET | All gap data |
| `/api/analytics/gaps/overdue` | GET | Overdue chapters only |
| `/api/analytics/difficulty` | GET | Difficulty distribution |
| `/api/analytics/summary` | GET | High-level stats |

### File: `backend/api/routes_predictions.py`

| Endpoint | Method | Returns |
|---|---|---|
| `/api/predictions/chapters` | GET | Ranked chapter predictions |
| `/api/predictions/chapters/{subject}` | GET | Per-subject predictions |
| `/api/predictions/topics` | GET | Ranked topic predictions |
| `/api/predictions/topics/{subject}` | GET | Per-subject topic predictions |

### File: `backend/api/routes_questions.py`

| Endpoint | Method | Returns |
|---|---|---|
| `/api/questions` | GET | Paginated question list with filters |
| `/api/questions/{id}` | GET | Single question detail |
| `/api/questions/search` | GET | Text search across questions |
| `/api/questions/filter` | POST | Multi-filter (subject, year, chapter, difficulty) |

**Query params for `/api/questions`:**
```
?subject=Chemistry&year=2023&chapter=Equilibrium&difficulty=Hard&page=1&limit=20
```

### File: `backend/api/routes_ml.py`

| Endpoint | Method | Returns |
|---|---|---|
| `/api/ml/difficulty/predict` | POST | Predict difficulty for new question |
| `/api/ml/repetitions` | GET | All repetition clusters |
| `/api/ml/repetitions/{subject}` | GET | Clusters for a subject |
| `/api/ml/similar/{question_id}` | GET | Find questions similar to a given one |

### File: `backend/api/routes_chat.py`

| Endpoint | Method | Returns |
|---|---|---|
| `/api/chat` | POST | `{message: "..."}` → `{response: "...", data: {...}}` |

---

## Phase 5 — React Frontend Dashboard

### Pages & Components

| Page | Route | Key Components |
|---|---|---|
| **Dashboard Home** | `/` | KPI cards, subject overview, quick stats |
| **Weightage Analysis** | `/weightage` | Bar charts per subject, chapter heatmap |
| **Trend Analysis** | `/trends` | Line charts over years, hot/cold indicators |
| **Gap Analysis** | `/gaps` | Overdue alerts, gap timeline |
| **Predictions** | `/predictions` | Ranked prediction table, confidence badges |
| **Question Browser** | `/questions` | Filterable table, search, detail modal |
| **Repetitions** | `/repetitions` | Cluster viewer, similarity scores |
| **Chat Assistant** | `/chat` | Chat UI with data-backed responses |

### Tech Stack

| Layer | Choice |
|---|---|
| Framework | React 18 (Vite) |
| Styling | Tailwind CSS (user's preference from plan) |
| Charts | Recharts (lightweight, React-native) |
| HTTP | Axios |
| State | React Context + useReducer (no Redux needed) |
| Routing | React Router v6 |

### Key Visualizations

| Chart | Library | Data Source |
|---|---|---|
| Chapter weightage bars | Recharts `BarChart` | `/api/analytics/weightage` |
| Year-over-year line chart | Recharts `LineChart` | `/api/analytics/trends` |
| Difficulty pie chart | Recharts `PieChart` | `/api/analytics/difficulty` |
| Prediction score radar | Recharts `RadarChart` | `/api/predictions/chapters` |
| Question distribution heatmap | Custom CSS Grid | `/api/analytics/weightage` |
| Hot/Cold trend indicators | Custom component | `/api/analytics/trends/hot` |

---

## Phase 6 — Chat Assistant

### Intent System

| Intent ID | Example User Query | DB Query Mapped |
|---|---|---|
| `weightage_chapter` | "How many questions from Equilibrium?" | Weightage by chapter |
| `weightage_subject` | "Physics weightage breakdown" | Weightage by subject |
| `trend_chapter` | "Is Optics increasing?" | Trend for chapter |
| `trend_hot` | "What are the hot topics?" | Hot topics list |
| `prediction_next` | "What will come in NEET 2026?" | Top predictions |
| `difficulty_chapter` | "How hard is Organic Chemistry?" | Difficulty distribution |
| `gap_overdue` | "Which topics are overdue?" | Overdue list |
| `repetition_check` | "Is this question repeated?" | Similarity search |
| `question_count` | "How many questions in 2023?" | Count by year |
| `compare` | "Compare Physics vs Chemistry" | Cross-subject stats |

### Architecture

```
User Message
    ↓
Intent Classifier (LogisticRegression, TF-IDF features)
    ↓
Entity Extractor (fuzzy keyword match → subject, chapter, topic, year)
    ↓
Query Executor (maps intent+entities → analytics function call)
    ↓
Response Formatter (structured text + data payload)
```

**Training data needed:** ~100-150 example queries per intent (10 intents × 15 variations = 150 total minimum)

---

## Phase 7 — Integration & Testing

| Task | Detail |
|---|---|
| End-to-end test | Pipeline → API → Frontend flow |
| Data refresh test | Add a new year's data, re-run pipeline |
| Chat accuracy test | 50 sample queries, measure intent accuracy |
| Performance test | API response times < 200ms |
| Error handling | Graceful fallbacks for missing data |

---

## Phase 8 — Deployment

| Component | Option |
|---|---|
| Backend | Docker container → Railway / Render / VPS |
| Frontend | Vercel / Netlify (static) |
| Database | Keep as JSON/Parquet (no PostgreSQL needed for this scale) |
| CI/CD | GitHub Actions → auto-deploy on push |

---

## Build Order (Recommended Sequence)

```
Week 1:  Phase 3A → Difficulty Classifier (1-2 days)
         Phase 3B → Repetition Finder (1-2 days)
         Phase 3C → Training orchestrator (0.5 day)

Week 2:  Phase 4  → FastAPI backend, all endpoints (2-3 days)
         Test all endpoints with curl/Postman

Week 3:  Phase 5  → React dashboard (3-4 days)
         Connect to API, build all chart pages

Week 4:  Phase 6  → Chat assistant (2-3 days)
         Phase 7  → Testing & polish (1-2 days)
         Phase 8  → Deployment (1 day)
```

> [!IMPORTANT]
> **No PostgreSQL needed!** At 2,240 questions and ~1MB of analytics JSON, everything fits comfortably in memory. The parquet cache loads in <0.1s. Adding PostgreSQL would only add complexity without benefit at this scale. Keep it simple.

> [!TIP]
> **Start with Phase 3A (Difficulty Classifier)** — it's the most self-contained ML task, gives you a trained model fast, and directly feeds into the API layer.
