# NEET Dost — MongoDB Database Design

## Why MongoDB Is Right Here

| Factor | MongoDB Fit |
|---|---|
| Data is already JSON | ✅ Native match — no ORM translation |
| Nested analytics per chapter | ✅ Embedded docs beat JOINs |
| Schema evolves as we add fields | ✅ Flexible schema |
| Read-heavy, write-rare | ✅ Precomputed + indexed reads |
| 2,240 questions (small dataset) | ✅ Everything fits in RAM |

## Architecture: "Precompute & Store" Pattern

```
JSON Datasets (36 files)
    ↓
run_pipeline.py (analytics + ML)
    ↓
seed_db.py (one-time load + computed fields)
    ↓
MongoDB (7 collections, all precomputed)
    ↓
FastAPI (reads from DB, zero computation)
    ↓
Frontend (fast JSON responses)
```

> [!IMPORTANT]
> **Core principle:** Every computed value (weightage %, trend slope, prediction score, difficulty prediction, similar questions) gets stored IN the document at seed time. The API layer does pure reads — no computation at request time.

---

## Collection 1: `questions`

**2,240 documents** — one per question, with ML predictions embedded.

```json
{
  "_id": "Q_2025_PHY_001",

  // ── Raw Data (from JSON) ──
  "year": 2025,
  "subject": "Physics",
  "sub_subject": "Physics",
  "class": "Class 12",
  "question_number": 1,
  "set_code": "Code 45",
  "question_text": "A wire of resistance R is bent...",
  "option_a": "4Ω",
  "option_b": "2Ω",
  "option_c": "1Ω",
  "option_d": "8Ω",
  "correct_answer": "B",
  "correct_answer_text": "2Ω",
  "chapter_number": 5,
  "chapter_name": "Current Electricity",
  "chapter_category": "Electrodynamics",
  "topic_name": "Ohm's Law",
  "sub_topic": "Resistance calculation for bent wire",
  "class_level": "Class 12",
  "difficulty_level": "Medium",
  "difficulty_score": 2,
  "question_type": "Numerical",
  "cognitive_level": "Apply",
  "answer_type": "Direct",

  // ── ML-Computed Fields (embedded at seed time) ──
  "ml": {
    "predicted_difficulty": "Medium",
    "difficulty_confidence": 0.72,
    "difficulty_probabilities": {
      "Easy": 0.15,
      "Medium": 0.72,
      "Hard": 0.13
    },
    "similar_questions": [
      {
        "question_id": "Q_2020_PHY_008",
        "similarity": 0.87,
        "year": 2020
      },
      {
        "question_id": "Q_2018_PHY_012",
        "similarity": 0.74,
        "year": 2018
      }
    ],
    "cluster_id": "cluster_0012"
  },

  // ── Derived Features (for search/filter) ──
  "features": {
    "question_length": 142,
    "word_count": 28,
    "has_numbers": true,
    "is_assertion_reason": false,
    "is_match_type": false
  }
}
```

### Indexes:
```javascript
db.questions.createIndex({ "subject": 1, "year": 1 })
db.questions.createIndex({ "subject": 1, "chapter_name": 1 })
db.questions.createIndex({ "difficulty_level": 1 })
db.questions.createIndex({ "topic_name": 1 })
db.questions.createIndex({ "question_text": "text" })  // text search
```

---

## Collection 2: `chapters`

**93 documents** — one per (subject, chapter) with ALL precomputed analytics.

```json
{
  "_id": "Physics__Current Electricity",
  "subject": "Physics",
  "chapter_name": "Current Electricity",

  // ── Weightage ──
  "weightage": {
    "total_questions": 39,
    "percentage": 6.96,
    "avg_per_year": 3.25,
    "years_appeared": 12,
    "priority_rank": 1,
    "avg_difficulty": 2.1
  },

  // ── Trend ──
  "trend": {
    "slope": 0.18,
    "direction": "Rising",
    "p_value": 0.02,
    "r_squared": 0.45,
    "recent_momentum": "Accelerating",
    "year_counts": {
      "2014": 3, "2015": 3, "2016": 3, "2017": 3,
      "2018": 4, "2019": 3, "2020": 3, "2021": 4,
      "2022": 4, "2023": 4, "2024": 4, "2025": 4
    }
  },

  // ── Gap ──
  "gap": {
    "first_appearance": 2014,
    "last_appearance": 2025,
    "n_appearances": 12,
    "avg_gap": 1.0,
    "max_gap": 1,
    "years_since_last": 0,
    "is_overdue": false,
    "overdue_score": 0.0
  },

  // ── Prediction ──
  "prediction": {
    "prediction_score": 0.854,
    "freq_score": 1.0,
    "trend_score": 0.73,
    "gap_score": 0.42,
    "rank": 1,
    "confidence": "High"
  },

  // ── Difficulty Distribution ──
  "difficulty_dist": {
    "Easy": 12,
    "Medium": 18,
    "Hard": 9
  },

  // ── Question Type Distribution ──
  "type_dist": {
    "Numerical": 20,
    "Conceptual": 10,
    "Factual": 5,
    "Application": 4
  },

  // ── Top Topics Inside This Chapter ──
  "top_topics": [
    {
      "topic_name": "Ohm's Law",
      "count": 10,
      "years_appeared": 10,
      "trend_direction": "Stable"
    },
    {
      "topic_name": "Kirchhoff's Laws",
      "count": 6,
      "years_appeared": 6,
      "trend_direction": "Rising"
    }
  ]
}
```

### Indexes:
```javascript
db.chapters.createIndex({ "subject": 1 })
db.chapters.createIndex({ "prediction.rank": 1 })
db.chapters.createIndex({ "trend.direction": 1 })
db.chapters.createIndex({ "gap.is_overdue": 1 })
```

---

## Collection 3: `topics`

**~757 documents** — one per (subject, chapter, topic).

```json
{
  "_id": "Physics__Current Electricity__Ohm's Law",
  "subject": "Physics",
  "chapter_name": "Current Electricity",
  "topic_name": "Ohm's Law",

  "total_questions": 10,
  "years_appeared": [2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2025],
  "last_appeared": 2025,
  "years_since_last": 0,
  "avg_gap": 1.1,
  "is_overdue": false,

  "trend_slope": 0.02,
  "trend_direction": "Stable",

  "prediction_score": 0.91,

  "difficulty_dist": { "Easy": 3, "Medium": 5, "Hard": 2 },

  "question_ids": [
    "Q_2014_PHY_005", "Q_2015_PHY_003", "Q_2016_PHY_008",
    "Q_2017_PHY_012", "Q_2018_PHY_001", "Q_2019_PHY_006",
    "Q_2020_PHY_009", "Q_2021_PHY_015", "Q_2022_PHY_004",
    "Q_2025_PHY_001"
  ]
}
```

### Indexes:
```javascript
db.topics.createIndex({ "subject": 1, "chapter_name": 1 })
db.topics.createIndex({ "prediction_score": -1 })
db.topics.createIndex({ "is_overdue": 1 })
```

---

## Collection 4: `repetition_clusters`

**52 documents** — one per similarity cluster.

```json
{
  "_id": "cluster_0012",
  "subject": "Physics",
  "chapter_names": ["Current Electricity"],
  "topic_names": ["Ohm's Law"],
  "size": 3,
  "avg_similarity": 0.87,
  "max_similarity": 0.92,
  "representative_question_id": "Q_2020_PHY_008",
  "representative_question": "A wire of resistance R...",
  "years": [2016, 2020, 2025],

  "question_ids": [
    "Q_2016_PHY_003",
    "Q_2020_PHY_008",
    "Q_2025_PHY_001"
  ],

  "pairs": [
    {
      "q1": "Q_2016_PHY_003",
      "q2": "Q_2020_PHY_008",
      "similarity": 0.92
    },
    {
      "q1": "Q_2020_PHY_008",
      "q2": "Q_2025_PHY_001",
      "similarity": 0.87
    }
  ]
}
```

### Indexes:
```javascript
db.repetition_clusters.createIndex({ "subject": 1 })
db.repetition_clusters.createIndex({ "question_ids": 1 })
```

---

## Collection 5: `predictions_meta`

**1 document per pipeline run** — tracks when analytics were last computed.

```json
{
  "_id": "run_2025_05_19",
  "computed_at": "2025-05-19T16:00:00Z",
  "dataset_stats": {
    "total_questions": 2240,
    "subjects": ["Biology", "Chemistry", "Physics"],
    "year_range": [2014, 2025]
  },
  "model_versions": {
    "difficulty_accuracy": 0.7254,
    "repetition_clusters": 52,
    "repetition_threshold": 0.65
  },
  "prediction_weights": {
    "frequency": 0.40,
    "trend": 0.35,
    "gap": 0.25
  },
  "runtime_seconds": 23.46
}
```

---

## Collection 6: `analytics_cache`

**~10 documents** — precomputed aggregations for dashboard widgets.

```json
{
  "_id": "dashboard_summary",
  "computed_at": "2025-05-19T16:00:00Z",

  "total_questions": 2240,
  "subjects": {
    "Biology": { "count": 1120, "chapters": 37 },
    "Chemistry": { "count": 560, "chapters": 28 },
    "Physics": { "count": 560, "chapters": 29 }
  },

  "hot_chapters": [
    { "subject": "Physics", "chapter": "Current Electricity", "slope": 0.18 },
    { "subject": "Biology", "chapter": "Molecular Basis of Inheritance", "slope": 0.15 },
    { "subject": "Chemistry", "chapter": "Chemical Kinetics", "slope": 0.12 }
  ],

  "overdue_chapters": [
    { "subject": "Chemistry", "chapter": "Solid State", "gap": 2, "score": 2.0 },
    { "subject": "Chemistry", "chapter": "p-Block (Class 11)", "gap": 2, "score": 2.0 }
  ],

  "difficulty_overview": {
    "Easy": 587, "Medium": 1057, "Hard": 596
  },

  "questions_per_year": {
    "2014": 180, "2015": 180, "2016": 180, "2017": 180,
    "2018": 180, "2019": 180, "2020": 180, "2021": 200,
    "2022": 200, "2023": 200, "2024": 200, "2025": 180
  }
}
```

---

## Collection 7: `chat_logs`

**Grows over time** — stores user chat interactions for intent model improvement.

```json
{
  "_id": ObjectId(),
  "timestamp": "2025-05-19T16:30:00Z",
  "user_message": "How many questions from Genetics?",
  "detected_intent": "weightage_chapter",
  "confidence": 0.82,
  "entities": {
    "subject": "Biology",
    "chapter": "Principles of Inheritance & Variation"
  },
  "response_summary": "48 questions across 10 years",
  "session_id": "abc123"
}
```

### Indexes:
```javascript
db.chat_logs.createIndex({ "timestamp": -1 })
db.chat_logs.createIndex({ "detected_intent": 1 })
```

---

## Seed Script Workflow

```
seed_db.py
│
├── 1. Connect to MongoDB (local or Atlas)
├── 2. Drop existing collections
├── 3. Load master dataset (from loader.py)
├── 4. Load trained ML models (.pkl files)
├── 5. For each question:
│      ├── Run difficulty prediction → embed in doc
│      ├── Find similar questions → embed top 5
│      └── Insert into `questions` collection
├── 6. Run analytics pipeline
│      ├── Weightage → per-chapter stats
│      ├── Trends → per-chapter slopes
│      ├── Gaps → per-chapter overdue scores
│      └── Predictions → per-chapter ranks
├── 7. Build `chapters` docs (merge all analytics)
├── 8. Build `topics` docs
├── 9. Insert `repetition_clusters` from ML output
├── 10. Insert `analytics_cache` dashboard summary
├── 11. Insert `predictions_meta`
└── 12. Create all indexes
```

**Estimated seed time:** ~30-45 seconds (2,240 predictions + analytics)

---

## API Query Mapping

| API Endpoint | MongoDB Query |
|---|---|
| `GET /api/analytics/weightage?subject=Physics` | `db.chapters.find({subject: "Physics"}).sort({"weightage.priority_rank": 1})` |
| `GET /api/analytics/trends/hot` | `db.chapters.find({"trend.direction": "Rising"}).sort({"trend.slope": -1})` |
| `GET /api/analytics/gaps/overdue` | `db.chapters.find({"gap.is_overdue": true}).sort({"gap.overdue_score": -1})` |
| `GET /api/predictions/chapters?subject=Bio` | `db.chapters.find({subject: "Biology"}).sort({"prediction.rank": 1})` |
| `GET /api/questions?subject=Chem&year=2023` | `db.questions.find({subject: "Chemistry", year: 2023})` |
| `GET /api/questions/search?q=ohm` | `db.questions.find({$text: {$search: "ohm"}})` |
| `GET /api/ml/similar/Q_2025_PHY_001` | `db.questions.findOne({_id: "Q_2025_PHY_001"}, {"ml.similar_questions": 1})` |
| `GET /api/ml/repetitions?subject=Physics` | `db.repetition_clusters.find({subject: "Physics"})` |
| `GET /api/dashboard` | `db.analytics_cache.findOne({_id: "dashboard_summary"})` |

> [!TIP]
> **Every API call is a simple `find()` — no aggregation pipelines, no joins, no computation.** That's the whole point of precomputing at seed time.

---

## Update Workflow (When New Year Data Arrives)

```
1. Add new JSON file (e.g., b2026.json, c2026.json, p2026.json)
2. Run: python run_pipeline.py --refresh
3. Run: python seed_db.py --refresh
   → Re-seeds all 7 collections with updated analytics
4. API automatically serves new data (no code changes)
```

---

## Connection Config

```python
# backend/db/config.py
MONGO_URI = "mongodb://localhost:27017"  # or MongoDB Atlas URI
DB_NAME = "neet_dost"
```
