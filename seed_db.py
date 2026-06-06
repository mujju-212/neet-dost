"""
NEET Dost — MongoDB Seed Script
===============================
Seeds MongoDB from the real NEET Dost dataset, analytics pipeline, and trained ML
artifacts. No fabricated sample data is used.
"""

from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from pymongo import ASCENDING, DESCENDING, TEXT

from backend.analytics.prediction import PredictionEngine
from backend.data.loader import load_master_dataset, refresh_master_dataset
from backend.db.client import SEED_REQUIRED_COLLECTIONS, create_client
from backend.db.config import DB_NAME
from backend.ml.difficulty_classifier import DEFAULT_MODEL_PATH as DIFFICULTY_MODEL_PATH
from backend.ml.difficulty_classifier import DifficultyClassifier
from backend.ml.repetition_finder import DEFAULT_MODEL_PATH as REPETITION_MODEL_PATH
from backend.ml.repetition_finder import RepetitionFinder
from backend.ml.train import train_all


ROOT_DIR = Path(__file__).resolve().parent
TRAINING_SUMMARY_PATH = ROOT_DIR / "backend" / "output" / "ml_training_summary.json"


def _safe_scalar(value: Any) -> Any:
    if value is None:
        return None
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating,)):
        return float(value)
    if isinstance(value, (np.bool_,)):
        return bool(value)
    if pd.isna(value):
        return None
    return value


def _bson_safe(value: Any) -> Any:
    if isinstance(value, dict):
        return {str(_safe_scalar(key)): _bson_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [_bson_safe(item) for item in value]
    if isinstance(value, pd.Timestamp):
        return value.to_pydatetime()
    return _safe_scalar(value)


def _metadata_from_row(row: pd.Series) -> dict[str, Any]:
    return {
        "Subject": row.get("Subject"),
        "Sub_Subject": row.get("Sub_Subject"),
        "Class": row.get("Class"),
        "Class_Level": row.get("Class_Level"),
        "Chapter_Name": row.get("Chapter_Name"),
        "Question_Type": row.get("Question_Type"),
        "Cognitive_Level": row.get("Cognitive_Level"),
        "Answer_Type": row.get("Answer_Type"),
        "Option_A": row.get("Option_A"),
        "Option_B": row.get("Option_B"),
        "Option_C": row.get("Option_C"),
        "Option_D": row.get("Option_D"),
    }


def _load_training_summary() -> dict[str, Any]:
    if not TRAINING_SUMMARY_PATH.exists():
        return {}
    with TRAINING_SUMMARY_PATH.open("r", encoding="utf-8") as file:
        return json.load(file)


def _ensure_models(force_refresh: bool, similarity_threshold: float, train_if_missing: bool) -> tuple[DifficultyClassifier, RepetitionFinder, dict[str, Any]]:
    missing = [
        str(path.name)
        for path in (DIFFICULTY_MODEL_PATH, REPETITION_MODEL_PATH)
        if not path.exists()
    ]
    if missing:
        if not train_if_missing:
            raise FileNotFoundError(
                f"Missing trained model artifacts: {', '.join(missing)}. "
                "Run `python -m backend.ml.train --refresh` first or enable training during seed."
            )
        print(f"Missing model artifacts detected ({', '.join(missing)}). Training on the real dataset...")
        train_all(force_refresh=force_refresh, similarity_threshold=similarity_threshold)

    difficulty_model = DifficultyClassifier.load(DIFFICULTY_MODEL_PATH)
    repetition_model = RepetitionFinder.load(REPETITION_MODEL_PATH)
    return difficulty_model, repetition_model, _load_training_summary()


def _cluster_lookup(clusters: list[dict[str, Any]]) -> dict[str, str]:
    lookup: dict[str, str] = {}
    for cluster in clusters:
        cluster_id = str(cluster.get("cluster_id", ""))
        for question_id in cluster.get("question_ids", []):
            lookup[str(question_id)] = cluster_id
    return lookup


def build_question_docs(
    df: pd.DataFrame,
    difficulty_model: DifficultyClassifier,
    repetition_model: RepetitionFinder,
    top_k: int,
) -> list[dict[str, Any]]:
    cluster_lookup = _cluster_lookup(repetition_model.clusters)
    docs: list[dict[str, Any]] = []

    for _, row in df.iterrows():
        question_id = str(row["Question_ID"])
        prediction = difficulty_model.predict(str(row["Question_Text"]), metadata=_metadata_from_row(row))
        similar_questions = repetition_model.find_similar_questions(question_id, top_k=top_k)

        doc = {
            "_id": question_id,
            "question_id": question_id,
            "year": int(row["Year"]),
            "subject": str(row["Subject"]),
            "sub_subject": str(row["Sub_Subject"]),
            "class": str(row["Class"]),
            "question_number": int(row["Question_Number"]),
            "set_code": str(row["Set_Code"]),
            "question_text": str(row["Question_Text"]),
            "option_a": str(row["Option_A"]),
            "option_b": str(row["Option_B"]),
            "option_c": str(row["Option_C"]),
            "option_d": str(row["Option_D"]),
            "correct_answer": str(row["Correct_Answer"]),
            "correct_answer_text": str(row["Correct_Answer_Text"]),
            "chapter_number": int(row["Chapter_Number"]),
            "chapter_name": str(row["Chapter_Name"]),
            "chapter_category": str(row["Chapter_Category"]),
            "topic_name": str(row["Topic_Name"]),
            "sub_topic": str(row["Sub_Topic"]),
            "class_level": str(row["Class_Level"]),
            "difficulty_level": str(row["Difficulty_Level"]),
            "difficulty_score": int(row["Difficulty_Score"]),
            "question_type": str(row["Question_Type"]),
            "cognitive_level": str(row["Cognitive_Level"]),
            "answer_type": str(row["Answer_Type"]),
            "ml": {
                "predicted_difficulty": prediction["predicted_label"],
                "difficulty_confidence": prediction["confidence"],
                "difficulty_probabilities": prediction["probabilities"],
                "similar_questions": similar_questions,
                "cluster_id": cluster_lookup.get(question_id),
            },
            "features": {
                "question_length": int(row["Question_Length"]),
                "word_count": int(row["Word_Count"]),
                "has_numbers": bool(row["Has_Numbers"]),
                "is_assertion_reason": bool(row["Is_Assertion_Reason"]),
                "is_match_type": bool(row["Is_Match_Type"]),
            },
        }
        docs.append(_bson_safe(doc))

    return docs


def build_chapter_docs(
    df: pd.DataFrame,
    weightage_results: dict[str, Any],
    trend_results: dict[str, Any],
    gap_results: dict[str, Any],
    chapter_predictions: pd.DataFrame,
    top_topics_limit: int = 5,
) -> list[dict[str, Any]]:
    chapter_weightage = weightage_results["chapter_weightage"].copy()
    chapter_trends = trend_results["chapter_trends"].copy()
    chapter_gaps = gap_results["chapter_gaps"].copy()

    weightage_map = {
        (row["Subject"], row["Chapter_Name"]): row
        for _, row in chapter_weightage.iterrows()
    }
    trend_map = {
        (row["Subject"], row["Chapter_Name"]): row
        for _, row in chapter_trends.iterrows()
    }
    gap_map = {
        (row["Subject"], row["Chapter_Name"]): row
        for _, row in chapter_gaps.iterrows()
    }
    prediction_map = {
        (row["Subject"], row["Chapter_Name"]): row
        for _, row in chapter_predictions.iterrows()
    }

    difficulty_dist = (
        df.groupby(["Subject", "Chapter_Name", "Difficulty_Level"])["Question_ID"]
        .count()
        .unstack(fill_value=0)
    )
    question_type_dist = (
        df.groupby(["Subject", "Chapter_Name", "Question_Type"])["Question_ID"]
        .count()
        .unstack(fill_value=0)
    )

    topic_weightage = (
        df.groupby(["Subject", "Chapter_Name", "Topic_Name"])
        .agg(Count=("Question_ID", "count"), Years_Appeared=("Year", "nunique"))
        .reset_index()
    )
    topic_trends = trend_results["topic_trends"][
        ["Subject", "Chapter_Name", "Topic_Name", "Direction"]
    ].rename(columns={"Direction": "Trend_Direction"})
    top_topics = topic_weightage.merge(
        topic_trends,
        on=["Subject", "Chapter_Name", "Topic_Name"],
        how="left",
    ).sort_values(["Subject", "Chapter_Name", "Count"], ascending=[True, True, False])

    docs: list[dict[str, Any]] = []
    for key, weight_row in weightage_map.items():
        subject, chapter = key
        trend_row = trend_map[key]
        gap_row = gap_map[key]
        prediction_row = prediction_map[key]

        top_topic_rows = top_topics[
            (top_topics["Subject"] == subject) & (top_topics["Chapter_Name"] == chapter)
        ].head(top_topics_limit)

        doc = {
            "_id": f"{subject}__{chapter}",
            "subject": subject,
            "chapter_name": chapter,
            "weightage": {
                "total_questions": int(weight_row["Count"]),
                "percentage": float(weight_row["Percentage"]),
                "avg_per_year": float(weight_row["Avg_Per_Year"]),
                "years_appeared": int(weight_row["Years_Appeared"]),
                "priority_rank": int(weight_row["Priority_Rank"]),
                "avg_difficulty": float(weight_row["Avg_Difficulty"]),
            },
            "trend": {
                "slope": float(trend_row["Slope"]),
                "direction": str(trend_row["Direction"]),
                "p_value": float(trend_row["P_Value"]),
                "r_squared": float(trend_row["R_Squared"]),
                "recent_momentum": str(trend_row["Recent_Momentum"]),
                "year_counts": {str(year): int(count) for year, count in trend_row["Year_Counts"].items()},
            },
            "gap": {
                "first_appearance": _safe_scalar(gap_row["first_appearance"]),
                "last_appearance": _safe_scalar(gap_row["last_appearance"]),
                "n_appearances": int(gap_row["n_appearances"]),
                "avg_gap": _safe_scalar(gap_row["avg_gap"]),
                "max_gap": _safe_scalar(gap_row["max_gap"]),
                "years_since_last": _safe_scalar(gap_row["years_since_last"]),
                "is_overdue": bool(gap_row["is_overdue"]),
                "overdue_score": float(gap_row["overdue_score"]),
            },
            "prediction": {
                "prediction_score": float(prediction_row["Prediction_Score"]),
                "freq_score": float(prediction_row["Freq_Score"]),
                "trend_score": float(prediction_row["Trend_Score"]),
                "gap_score": float(prediction_row["Gap_Score"]),
                "rank": int(prediction_row["Rank"]),
                "confidence": str(prediction_row["Confidence"]),
            },
            "difficulty_dist": {
                level: int(count)
                for level, count in difficulty_dist.loc[key].to_dict().items()
            } if key in difficulty_dist.index else {},
            "type_dist": {
                question_type: int(count)
                for question_type, count in question_type_dist.loc[key].to_dict().items()
            } if key in question_type_dist.index else {},
            "top_topics": [
                {
                    "topic_name": str(row["Topic_Name"]),
                    "count": int(row["Count"]),
                    "years_appeared": int(row["Years_Appeared"]),
                    "trend_direction": str(row.get("Trend_Direction") or "Stable"),
                }
                for _, row in top_topic_rows.iterrows()
            ],
        }
        docs.append(_bson_safe(doc))

    return docs


def build_topic_docs(
    df: pd.DataFrame,
    trend_results: dict[str, Any],
    gap_results: dict[str, Any],
    topic_predictions: pd.DataFrame,
) -> list[dict[str, Any]]:
    grouped = (
        df.groupby(["Subject", "Chapter_Name", "Topic_Name"], sort=False)
        .agg(
            Total_Questions=("Question_ID", "count"),
            Years_Appeared=("Year", lambda values: sorted({int(value) for value in values})),
            Question_IDs=("Question_ID", lambda values: [str(value) for value in values]),
        )
    )

    trend_map = {
        (row["Subject"], row["Chapter_Name"], row["Topic_Name"]): row
        for _, row in trend_results["topic_trends"].iterrows()
    }
    gap_map = {
        (row["Subject"], row["Chapter_Name"], row["Topic_Name"]): row
        for _, row in gap_results["topic_gaps"].iterrows()
    }
    prediction_map = {
        (row["Subject"], row["Chapter_Name"], row["Topic_Name"]): row
        for _, row in topic_predictions.iterrows()
    }

    difficulty_dist = (
        df.groupby(["Subject", "Chapter_Name", "Topic_Name", "Difficulty_Level"])["Question_ID"]
        .count()
        .unstack(fill_value=0)
    )

    docs: list[dict[str, Any]] = []
    for key, row in grouped.iterrows():
        subject, chapter, topic = key
        trend_row = trend_map.get(key, {})
        gap_row = gap_map.get(key, {})
        prediction_row = prediction_map.get(key, {})
        years_appeared = list(row["Years_Appeared"])

        doc = {
            "_id": f"{subject}__{chapter}__{topic}",
            "subject": subject,
            "chapter_name": chapter,
            "topic_name": topic,
            "total_questions": int(row["Total_Questions"]),
            "years_appeared": years_appeared,
            "first_appearance": years_appeared[0] if years_appeared else None,
            "last_appeared": years_appeared[-1] if years_appeared else None,
            "years_since_last": _safe_scalar(gap_row.get("years_since_last")),
            "avg_gap": _safe_scalar(gap_row.get("avg_gap")),
            "max_gap": _safe_scalar(gap_row.get("max_gap")),
            "is_overdue": bool(gap_row.get("is_overdue", False)),
            "overdue_score": float(gap_row.get("overdue_score", 0.0)),
            "trend_slope": float(trend_row.get("Slope", 0.0)),
            "trend_direction": str(trend_row.get("Direction", "Stable")),
            "recent_momentum": str(trend_row.get("Recent_Momentum", "N/A")),
            "prediction_score": float(prediction_row.get("Prediction_Score", 0.0)),
            "difficulty_dist": {
                level: int(count)
                for level, count in difficulty_dist.loc[key].to_dict().items()
            } if key in difficulty_dist.index else {},
            "question_ids": row["Question_IDs"],
        }
        docs.append(_bson_safe(doc))

    return docs


def build_repetition_cluster_docs(clusters: list[dict[str, Any]]) -> list[dict[str, Any]]:
    docs: list[dict[str, Any]] = []
    for cluster in clusters:
        pairs = [
            {
                "q1": pair["question_id_1"],
                "q2": pair["question_id_2"],
                "similarity": float(pair["similarity"]),
            }
            for pair in cluster.get("similarity_pairs", [])
        ]
        doc = {
            "_id": str(cluster["cluster_id"]),
            "cluster_id": str(cluster["cluster_id"]),
            "subject": str(cluster["subject"]),
            "chapter_names": [str(item) for item in cluster.get("chapter_names", [])],
            "topic_names": [str(item) for item in cluster.get("topic_names", [])],
            "size": int(cluster.get("size", 0)),
            "pair_count": int(cluster.get("pair_count", 0)),
            "avg_similarity": float(cluster.get("avg_similarity", 0.0)),
            "max_similarity": float(cluster.get("max_similarity", 0.0)),
            "representative_question_id": str(cluster.get("representative_question_id", "")),
            "representative_question": str(cluster.get("representative_question", "")),
            "years": [int(year) for year in cluster.get("years", [])],
            "question_ids": [str(question_id) for question_id in cluster.get("question_ids", [])],
            "pairs": pairs,
        }
        docs.append(_bson_safe(doc))
    return docs


def build_dashboard_summary(
    df: pd.DataFrame,
    trend_results: dict[str, Any],
    gap_results: dict[str, Any],
) -> dict[str, Any]:
    subject_summary = (
        df.groupby("Subject")
        .agg(count=("Question_ID", "count"), chapters=("Chapter_Name", "nunique"))
        .to_dict(orient="index")
    )
    difficulty_overview = df["Difficulty_Level"].value_counts().to_dict()
    questions_per_year = df.groupby("Year")["Question_ID"].count().to_dict()

    hot_chapters = [
        {
            "subject": str(row["Subject"]),
            "chapter": str(row["Chapter_Name"]),
            "slope": float(row["Slope"]),
        }
        for _, row in trend_results["hot_topics"].head(10).iterrows()
    ]
    overdue_chapters = [
        {
            "subject": str(row["Subject"]),
            "chapter": str(row["Chapter_Name"]),
            "gap": int(row["years_since_last"]),
            "score": float(row["overdue_score"]),
        }
        for _, row in gap_results["overdue_chapters"].head(10).iterrows()
    ]

    return _bson_safe(
        {
            "_id": "dashboard_summary",
            "computed_at": datetime.now(timezone.utc).isoformat(),
            "total_questions": int(len(df)),
            "subjects": subject_summary,
            "hot_chapters": hot_chapters,
            "overdue_chapters": overdue_chapters,
            "difficulty_overview": difficulty_overview,
            "questions_per_year": {str(year): int(count) for year, count in questions_per_year.items()},
        }
    )


def build_predictions_meta(
    df: pd.DataFrame,
    difficulty_model: DifficultyClassifier,
    repetition_model: RepetitionFinder,
    training_summary: dict[str, Any],
    engine: PredictionEngine,
) -> dict[str, Any]:
    now = datetime.now(timezone.utc)
    difficulty_summary = training_summary.get("difficulty_classifier", {})
    repetition_summary = training_summary.get("repetition_finder", {})

    return _bson_safe(
        {
            "_id": f"run_{now.strftime('%Y_%m_%dT%H_%M_%SZ')}",
            "computed_at": now.isoformat(),
            "dataset_stats": {
                "total_questions": int(len(df)),
                "subjects": sorted(df["Subject"].dropna().astype(str).unique().tolist()),
                "year_range": [int(df["Year"].min()), int(df["Year"].max())],
            },
            "model_versions": {
                "difficulty_model_path": str(DIFFICULTY_MODEL_PATH),
                "difficulty_accuracy": difficulty_summary.get("accuracy"),
                "difficulty_top_features": difficulty_summary.get("top_features", []),
                "repetition_model_path": str(REPETITION_MODEL_PATH),
                "repetition_clusters": len(repetition_model.clusters),
                "repetition_threshold": repetition_summary.get("similarity_threshold", repetition_model.similarity_threshold),
            },
            "prediction_weights": {
                "frequency": engine.WEIGHT_FREQUENCY,
                "trend": engine.WEIGHT_TREND,
                "gap": engine.WEIGHT_GAP,
            },
            "runtime_seconds": training_summary.get("runtime_seconds"),
        }
    )


def create_indexes(db) -> None:
    db.questions.create_index([("subject", ASCENDING), ("year", ASCENDING)])
    db.questions.create_index([("subject", ASCENDING), ("chapter_name", ASCENDING)])
    db.questions.create_index([("difficulty_level", ASCENDING)])
    db.questions.create_index([("topic_name", ASCENDING)])
    db.questions.create_index([("question_text", TEXT)])

    db.chapters.create_index([("subject", ASCENDING)])
    db.chapters.create_index([("prediction.rank", ASCENDING)])
    db.chapters.create_index([("trend.direction", ASCENDING)])
    db.chapters.create_index([("gap.is_overdue", ASCENDING)])

    db.topics.create_index([("subject", ASCENDING), ("chapter_name", ASCENDING)])
    db.topics.create_index([("prediction_score", DESCENDING)])
    db.topics.create_index([("is_overdue", ASCENDING)])

    db.repetition_clusters.create_index([("subject", ASCENDING)])
    db.repetition_clusters.create_index([("question_ids", ASCENDING)])

    db.analytics_cache.create_index([("computed_at", DESCENDING)])
    db.predictions_meta.create_index([("computed_at", DESCENDING)])

    db.chat_logs.create_index([("timestamp", DESCENDING)])
    db.chat_logs.create_index([("detected_intent", ASCENDING)])


def seed_database(
    *,
    force_refresh: bool = False,
    similarity_threshold: float = 0.65,
    top_k: int = 5,
    dry_run: bool = False,
    train_if_missing: bool = True,
    drop_existing: bool = True,
) -> dict[str, Any]:
    print("=" * 70)
    print("NEET DOST - MONGODB SEED")
    print("=" * 70)

    df = refresh_master_dataset() if force_refresh else load_master_dataset()
    difficulty_model, repetition_model, training_summary = _ensure_models(
        force_refresh=force_refresh,
        similarity_threshold=similarity_threshold,
        train_if_missing=train_if_missing,
    )

    print("Computing analytics and prediction documents from the real dataset...")
    engine = PredictionEngine(df)
    chapter_predictions = engine.predict_chapters()
    topic_group_count = int(df.groupby(["Subject", "Chapter_Name", "Topic_Name"]).ngroups)
    topic_predictions = engine.predict_topics(top_n=topic_group_count)

    question_docs = build_question_docs(df, difficulty_model, repetition_model, top_k=top_k)
    chapter_docs = build_chapter_docs(
        df,
        engine.weightage_results,
        engine.trend_results,
        engine.gap_results,
        chapter_predictions,
    )
    topic_docs = build_topic_docs(
        df,
        engine.trend_results,
        engine.gap_results,
        topic_predictions,
    )
    repetition_docs = build_repetition_cluster_docs(repetition_model.clusters)
    dashboard_summary = build_dashboard_summary(df, engine.trend_results, engine.gap_results)
    predictions_meta = build_predictions_meta(
        df,
        difficulty_model,
        repetition_model,
        training_summary,
        engine,
    )

    summary = {
        "database": DB_NAME,
        "questions": len(question_docs),
        "chapters": len(chapter_docs),
        "topics": len(topic_docs),
        "repetition_clusters": len(repetition_docs),
        "analytics_cache": 1,
        "predictions_meta": 1,
        "dry_run": dry_run,
    }

    if dry_run:
        print("Dry run complete. No MongoDB writes were performed.")
        print(json.dumps(summary, indent=2))
        return summary

    client = create_client()
    db = client[DB_NAME]
    try:
        if drop_existing:
            for collection_name in SEED_REQUIRED_COLLECTIONS:
                db.drop_collection(collection_name)

        if question_docs:
            db.questions.insert_many(question_docs, ordered=False)
        if chapter_docs:
            db.chapters.insert_many(chapter_docs, ordered=False)
        if topic_docs:
            db.topics.insert_many(topic_docs, ordered=False)
        if repetition_docs:
            db.repetition_clusters.insert_many(repetition_docs, ordered=False)

        db.analytics_cache.insert_one(dashboard_summary)
        db.predictions_meta.insert_one(predictions_meta)
        create_indexes(db)
    finally:
        client.close()

    print("MongoDB seed complete.")
    print(json.dumps(summary, indent=2))
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed MongoDB from the real NEET Dost dataset and ML artifacts.")
    parser.add_argument("--refresh", action="store_true", help="Rebuild the master dataset before seeding.")
    parser.add_argument("--dry-run", action="store_true", help="Build all Mongo documents without writing to MongoDB.")
    parser.add_argument(
        "--similarity-threshold",
        type=float,
        default=0.65,
        help="Threshold used only if model training needs to run during seed.",
    )
    parser.add_argument(
        "--top-k",
        type=int,
        default=5,
        help="Number of similar questions stored per question document.",
    )
    parser.add_argument(
        "--no-train-if-missing",
        action="store_true",
        help="Fail instead of training models when artifacts are missing.",
    )
    parser.add_argument(
        "--keep-existing",
        action="store_true",
        help="Keep existing seeded collections instead of dropping them first.",
    )
    args = parser.parse_args()

    seed_database(
        force_refresh=args.refresh,
        similarity_threshold=args.similarity_threshold,
        top_k=args.top_k,
        dry_run=args.dry_run,
        train_if_missing=not args.no_train_if_missing,
        drop_existing=not args.keep_existing,
    )


if __name__ == "__main__":
    main()
