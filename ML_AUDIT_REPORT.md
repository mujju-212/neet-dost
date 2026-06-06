# NEET Dost ML Audit Report

Generated from the current repository state on 2026-05-19.

## Executive Summary

This audit reviews the implemented machine learning components in the NEET Dost codebase and the saved training outputs currently present in the repository.

Current overall conclusion:

- The `DifficultyClassifier` is now a credible and usable baseline model.
- The `RepetitionFinder` is materially stronger than a plain word-only TF-IDF matcher and now includes an explicit benchmark artifact.
- The `IntentClassifier` remains lightweight and useful for routing, but it is still the weakest validated ML component in the stack.
- The broader analytics modules such as weightage, trend, gap, and prediction are important to the product, but they are not trained ML models and are therefore not treated as core ML artifacts in this audit.

## Audit Scope

This report covers the following implemented model components:

1. `backend/ml/difficulty_classifier.py`
2. `backend/ml/repetition_finder.py`
3. `backend/chat/intent_classifier.py`
4. `backend/ml/train.py`
5. Saved outputs in `backend/output/`
6. Dataset assembly logic in `backend/data/loader.py`

Excluded from trained-model audit scope:

- `backend/analytics/weightage.py`
- `backend/analytics/trends.py`
- `backend/analytics/gaps.py`
- `backend/analytics/prediction.py`

These modules are analytics or scoring logic, not learned models.

## Evidence Reviewed

### Source Files

- `backend/ml/difficulty_classifier.py`
- `backend/ml/repetition_finder.py`
- `backend/ml/train.py`
- `backend/chat/intent_classifier.py`
- `backend/chat/training_data.py`
- `backend/data/loader.py`
- `backend/api/bootstrap.py`

### Output Artifacts

- `backend/output/difficulty_metrics.json`
- `backend/output/repetition_benchmark.json`
- `backend/output/ml_training_summary.json`

### Dataset Sources

- `datasets/biology/*.json`
- `datasets/chem/*.json`
- `datasets/phys/*.json`

## Dataset Foundation

The repository currently builds a unified master dataset from the subject JSON files through `backend/data/loader.py`.

Observed dataset facts from the current saved training summary:

- Total questions: `2240`
- Subjects: `Biology`, `Chemistry`, `Physics`
- Year range: `2014` to `2025`

The loader enforces a common schema containing question text, options, difficulty labels, subject metadata, chapter/topic fields, question type, cognitive level, and answer type. That gives the current ML pipeline a stronger base than a text-only setup.

## High-Level ML Status

| Model | Type | Status | Current Audit View |
|---|---|---|---|
| Difficulty Classifier | Supervised multiclass classification | Implemented, trained, evaluated | Solid baseline, now reasonably trustworthy |
| Repetition Finder | Similarity retrieval plus threshold clustering | Implemented, fitted, benchmarked | Improved and useful, but evaluation is still narrow |
| Intent Classifier | Lightweight intent routing classifier | Implemented, auto-trained in memory | Functional, but under-evaluated and data-limited |

## ML Audit Table

Scope note:

- This table covers the implemented ML components found in code.
- `WeightageAnalyzer`, `TrendDetector`, `GapAnalyzer`, and `PredictionEngine` are excluded because they are analytics or rules engines, not trained ML models.

Confidence note:

- "Current confidence level" below means audit confidence in each model's current readiness, based on the validation evidence that actually exists in the repository today.

| Model name | Goal | Dataset used | Training method | Validation method | Current confidence level | What still needs improvement |
|---|---|---|---|---|---|---|
| `DifficultyClassifier` | Predict `Easy` / `Medium` / `Hard` for NEET questions | Unified master dataset: `2240` questions across Biology, Chemistry, Physics, years `2014-2025` from `loader.py` and `ml_training_summary.json` | TF-IDF on combined question plus options, one-hot categorical metadata, scaled numeric features, then Logistic Regression | Stratified `80/20` train-test split by difficulty plus subject, plus `5`-fold stratified cross-validation; metrics saved in `difficulty_metrics.json` | Moderate-High: `72.5%` test accuracy, `72.3%` CV accuracy, weighted F1 about `72.3%` | Add calibration, per-subject evaluation, deeper error analysis for `Hard` recall, and a true temporal holdout to test future-year generalization |
| `RepetitionFinder` | Detect repeated or near-duplicate questions and cluster them | Same master dataset, using question text grouped within each subject; training run recorded in `train.py` and `ml_training_summary.json` | Hybrid word TF-IDF plus character TF-IDF similarity with weighted cosine similarity and threshold-based graph clustering | Proxy retrieval benchmark on exact normalized duplicates across years; results in `repetition_benchmark.json` | Moderate: benchmark is `100%` hit@1, hit@3, and MRR, but only on `18` queries from `8` duplicate groups | Build a larger human-labeled near-duplicate set, test paraphrases not only exact duplicates, tune threshold by subject, and report precision and recall not only hit@k |
| `IntentClassifier` | Route user chat queries to the right analysis intent | `50` hand-written examples across `10` intents from `training_data.py` | TF-IDF plus Logistic Regression, trained immediately in memory on startup | No built-in shipped validation; audit spot-check showed about `30.0%` 5-fold CV accuracy with `+/- 6.3%` variation on the tiny sample set | Low: it works as a lightweight router, but validation evidence is weak and the training set is very small | Expand labeled examples substantially, add held-out test data, add confusion-matrix review, support out-of-scope fallback, and consider intent hierarchies or embedding-based routing |

### Quick Read

- Strongest current ML artifact: `DifficultyClassifier`
- Most promising but under-validated: `RepetitionFinder`
- Weakest current ML artifact: `IntentClassifier`

## Detailed Audit

## 1. Difficulty Classifier

### Purpose

The difficulty model predicts whether a question is `Easy`, `Medium`, or `Hard`.

### Current Implementation

The current implementation in `backend/ml/difficulty_classifier.py` uses:

- TF-IDF features over combined question text plus options
- One-hot encoded metadata fields:
  - `Subject`
  - `Question_Type`
  - `Cognitive_Level`
  - `Sub_Subject`
  - `Answer_Type`
- Numeric structural features:
  - `Question_Length`
  - `Word_Count`
  - `Option_Avg_Length`
  - `Chapter_Frequency`
  - `Class_Encoded`
  - `Has_Numbers`
  - `Is_Assertion_Reason`
  - `Is_Match_Type`
- Final classifier:
  - `LogisticRegression`

This is materially stronger than a compact feature-only approach because it combines language signal and metadata signal inside one pipeline.

### Training Method

The current training pipeline:

- maps labels `Easy`, `Medium`, `Hard` to integers
- filters to rows with valid labels
- creates a combined text field using question text and all four options
- performs a stratified train-test split using `difficulty + subject`
- fits a preprocessing plus logistic regression pipeline
- computes holdout metrics
- computes 5-fold stratified cross-validation

### Validation Method

The current repository now includes two validation layers:

1. Held-out test split
2. 5-fold cross-validation

This is a clear improvement over a single split-only story because it gives both a direct holdout result and a stability estimate.

### Current Metrics

From `backend/output/difficulty_metrics.json`:

- Accuracy: `0.7254`
- Weighted F1: `0.7255`
- Macro F1: `0.7257`
- Train size: `1792`
- Test size: `448`

Class-wise F1:

- Easy: `0.7259`
- Medium: `0.7248`
- Hard: `0.7264`

Cross-validation:

- Folds: `5`
- Mean accuracy: `0.7232`
- Std accuracy: `0.0119`
- Mean weighted F1: `0.7229`
- Std weighted F1: `0.0118`

### Confusion Review

The confusion matrix in the saved metrics shows:

- Easy and Medium still get confused in both directions
- Hard is not collapsing badly into Easy
- The class balance in predictive performance is relatively even

That balance matters. A 72.5 percent model with similar class-level F1 scores is much healthier than a model whose top-line accuracy is driven by one dominant class.

### Feature Signal Review

Top saved features include:

- `Cognitive_Level_Analyze`
- `Question_Type_Numerical`
- `Answer_Type_Direct`
- `Cognitive_Level_Remember`
- `Answer_Type_Tricky`
- `Question_Type_Statement`
- multiple text tokens extracted from the combined text stream

This is consistent with the domain expectation that difficulty is shaped by both wording pattern and structural metadata.

### Confidence Assessment

Current confidence level: `Moderate to Moderately High`

Reasoning:

- The model now has a credible holdout result.
- Cross-validation is stable and close to the holdout result.
- Class-wise F1 is balanced rather than skewed.
- The feature design is domain-aligned.

### Before vs After Note

The repository clearly stores the new metrics. The earlier `65.4%` baseline mentioned in project discussion is not preserved as a separate artifact in the current repo snapshot, so it should be treated as historical context rather than directly reproducible evidence inside this audit.

If we accept the prior number as the historical baseline supplied by the project owner, the improvement is:

- Old accuracy: `65.4%`
- New accuracy: `72.54%`
- Gain: `+7.14` percentage points

That is a meaningful jump for this type of multiclass educational NLP task.

### Remaining Risks

- No subject-wise breakdown is saved yet.
- No chapter-wise or topic-wise error slices are saved yet.
- No temporal holdout experiment is present to prove future-year robustness.
- No calibration report is present, even though the model returns probabilities.
- No external human-verified benchmark set is stored for label quality auditing.

### Difficulty Audit Verdict

Verdict: `Pass as a strong baseline`

The difficulty model is no longer "too average." It is now a respectable baseline system with honest evidence behind it. It is usable, but not yet final-production-grade in the strictest ML evaluation sense.

## 2. Repetition Finder

### Purpose

The repetition model finds similar or repeated questions and groups them into clusters.

### Current Implementation

The current implementation in `backend/ml/repetition_finder.py` uses a hybrid similarity approach:

- word-level TF-IDF
- character n-gram TF-IDF
- weighted cosine similarity combination
- per-subject fitting
- threshold-based graph clustering over similarity links

The current default weights are:

- word weight: `0.65`
- char weight: `0.35`
- similarity threshold: `0.65`

This design is better than word-only matching because it can recover near duplicates with:

- light rewording
- formatting differences
- tokenization variation
- small typo or spelling noise
- number and symbol variations

### Training or Fitting Method

This is not a supervised classifier in the same sense as the difficulty model. It is a retrieval and clustering system that:

- groups rows by subject
- vectorizes question text twice
- computes pairwise similarity matrices
- builds connected components over above-threshold matches
- stores cluster summaries and pair lookups

### Validation Method

The current repository now contains an explicit benchmark file:

- `backend/output/repetition_benchmark.json`

The benchmark is based on exact normalized duplicates across years and measures retrieval quality using:

- `hit@1`
- `hit@3`
- `MRR`

### Current Metrics

From the saved benchmark and training summary:

- Duplicate groups: `8`
- Duplicate questions: `18`
- Queries: `18`
- hit@1: `1.0`
- hit@3: `1.0`
- MRR: `1.0`
- Total discovered clusters in training summary: `52`

### Confidence Assessment

Current confidence level: `Moderate`

Reasoning:

- The algorithm is meaningfully improved.
- The evaluation artifact now exists and is saved.
- The benchmark result is perfect on the benchmark that exists.

However, the benchmark is still narrow because it mostly measures exact repeated-question retrieval rather than genuinely hard semantic near-duplicate detection.

### Honesty Note

This benchmark should not be oversold.

It is a good first benchmark because it proves the pipeline can retrieve known duplicates. But it is not yet a gold-standard evaluation of same-concept questions with different wording.

### Remaining Risks

- Benchmark set is small.
- Benchmark is based on exact normalized duplicate groups, not broad semantic repeats.
- No manually labeled near-duplicate set exists yet.
- No hard negative benchmark exists.
- Threshold is global, not tuned per subject.
- No precision-recall tradeoff study is saved.

### Repetition Audit Verdict

Verdict: `Pass with caution`

The repetition system is stronger than before and is now backed by a real saved benchmark. But the evaluation is still early-stage, so confidence should remain moderate rather than high.

## 3. Intent Classifier

### Purpose

The intent classifier routes user chat requests to the right analysis behavior.

### Current Implementation

The current implementation in `backend/chat/intent_classifier.py` uses:

- TF-IDF with 1-2 grams
- Logistic Regression
- in-memory auto-training at initialization

Training examples come from `backend/chat/training_data.py`.

Observed training data size:

- `50` example utterances
- `10` intent labels

That means the system currently has only about five examples per intent on average.

### Validation Status

There is no saved official evaluation artifact for the intent model in the repository.

In the earlier audit pass, a quick 5-fold cross-validation check on the bundled examples produced only about `30%` mean accuracy with small-sample instability. Because that result is not stored as a formal project artifact, it should be treated as an audit observation rather than an official benchmark.

### Confidence Assessment

Current confidence level: `Low`

Reasoning:

- Very small training set
- No official saved benchmark
- High likelihood of overlap, ambiguity, and phrasing brittleness

### Remaining Risks

- Too few examples per intent
- No held-out test set
- No confusion matrix artifact
- No "out of scope" or fallback intent
- No monitoring for drift in real user phrasing

### Intent Audit Verdict

Verdict: `Needs stronger evaluation before trust`

It can still be useful as a lightweight router, but it should not be treated as a strongly validated ML component yet.

## Operational Readiness Review

### Training Pipeline

The orchestrator in `backend/ml/train.py` now:

1. loads or refreshes the master dataset
2. trains the difficulty classifier
3. fits the repetition finder
4. saves metrics, model artifacts, cluster output, and summary JSON

This is a good operational step because reproducibility is much better when training outputs are persisted in predictable locations.

### Runtime Integration

The API bootstrap in `backend/api/bootstrap.py` loads:

- `backend/models/difficulty_model.pkl`
- `backend/models/tfidf_model.pkl`

if those files exist.

That means the backend is wired to use the trained artifacts that are currently present in the repository.

## Core Findings

### What Improved Clearly

- Difficulty modeling moved from an underpowered baseline to a stronger text-plus-metadata pipeline.
- Validation for difficulty is now much more credible because it includes both holdout and 5-fold CV.
- Repetition matching moved beyond simple word-level similarity.
- Repetition now has a saved benchmark artifact, which is a meaningful maturity improvement.
- Training artifacts are now persisted cleanly and summarized in one training summary file.

### What Is Still Weak

- Repetition evaluation is still too narrow to claim strong real-world semantic repeat performance.
- Intent routing remains undertrained and under-evaluated.
- There is still limited slicing by subject, chapter, and year.
- No gold benchmark exists for manually verified difficulty labels or semantic near duplicates.

## Recommended Next Phase

Priority order for the next round of work:

1. Add subject-wise difficulty evaluation.
2. Add chapter-wise and topic-wise error analysis for difficulty.
3. Build a manual validation set for difficulty labels.
4. Build a manually labeled near-duplicate benchmark for repetition.
5. Tune repetition thresholds separately for Biology, Chemistry, and Physics.
6. Add probability calibration analysis for the difficulty classifier.
7. Evaluate stronger alternatives honestly:
   - linear SVM for difficulty
   - calibrated ensemble for difficulty
   - embedding-based retrieval for repetition
8. Create a formal benchmark artifact for the intent classifier.

## Final Audit Verdict

### Difficulty Model

- Status: `Improved materially`
- Trust level: `Decent and usable`
- Audit verdict: `Pass as a baseline`

### Repetition Model

- Status: `Algorithm improved and benchmarked`
- Trust level: `Promising but not fully proven`
- Audit verdict: `Pass with caution`

### Intent Model

- Status: `Functional but weakly validated`
- Trust level: `Low`
- Audit verdict: `Needs improvement`

## Bottom Line

The ML side of NEET Dost is now noticeably stronger than an earlier low-confidence baseline state.

Most important honest conclusion:

- The difficulty model has crossed the line from "too average to trust" into "good enough to use as a baseline with confidence."
- The repetition model has improved technically and operationally, but its benchmark still needs expansion before high-confidence claims are justified.
- The next serious gains will come from better evaluation design, not only from swapping algorithms.
