"""Prediction endpoints backed by the analytics prediction engine."""

from __future__ import annotations

from fastapi import APIRouter, Request

from backend.api.dependencies import get_app_state, get_seeded_db, get_subjects, normalize_subject


router = APIRouter(prefix="/api/predictions", tags=["predictions"])


def _map_chapter_prediction(doc: dict) -> dict:
    prediction = doc.get("prediction", {})
    weightage = doc.get("weightage", {})
    trend = doc.get("trend", {})
    gap = doc.get("gap", {})
    return {
        "Rank": prediction.get("rank", 0),
        "Subject": doc.get("subject"),
        "Chapter_Name": doc.get("chapter_name"),
        "Prediction_Score": prediction.get("prediction_score", 0.0),
        "Freq_Score": prediction.get("freq_score", 0.0),
        "Trend_Score": prediction.get("trend_score", 0.0),
        "Gap_Score": prediction.get("gap_score", 0.0),
        "Count": weightage.get("total_questions", 0),
        "Avg_Per_Year": weightage.get("avg_per_year", 0.0),
        "Direction": trend.get("direction", "Stable"),
        "Recent_Momentum": trend.get("recent_momentum", "N/A"),
        "years_since_last": gap.get("years_since_last"),
        "is_overdue": gap.get("is_overdue", False),
        "Confidence": prediction.get("confidence", "Medium"),
    }


def _map_topic_prediction(doc: dict) -> dict:
    years_appeared = doc.get("years_appeared", [])
    return {
        "Subject": doc.get("subject"),
        "Chapter_Name": doc.get("chapter_name"),
        "Topic_Name": doc.get("topic_name"),
        "Total_Questions": doc.get("total_questions", 0),
        "Last_Appeared": doc.get("last_appeared"),
        "Years_Since_Last": doc.get("years_since_last"),
        "Trend_Signal": doc.get("trend_slope", 0.0),
        "Gap_Signal": doc.get("years_since_last", 0),
        "Prediction_Score": doc.get("prediction_score", 0.0),
        "Years_Appeared": len(years_appeared) if isinstance(years_appeared, list) else 0,
    }


@router.get("/chapters")
def get_chapter_predictions(request: Request, top_n: int = 20) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        items = [
            _map_chapter_prediction(doc)
            for doc in db.chapters.find({}, {"_id": 0}).sort("prediction.rank", 1).limit(top_n)
        ]
        return {"items": items, "count": len(items)}

    state = get_app_state(request)
    items = state.predictions["chapter_predictions"][:top_n]
    return {"items": items, "count": len(items)}


@router.get("/chapters/{subject}")
def get_subject_chapter_predictions(subject: str, request: Request, top_n: int = 20) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        subjects = db.chapters.distinct("subject")
        resolved_subject = normalize_subject(subject, subjects)
        items = [
            _map_chapter_prediction(doc)
            for doc in db.chapters.find({"subject": resolved_subject}, {"_id": 0})
            .sort("prediction.rank", 1)
            .limit(top_n)
        ]
        return {"subject": resolved_subject, "items": items, "count": len(items)}

    state = get_app_state(request)
    resolved_subject = normalize_subject(subject, get_subjects(state.df))
    items = [
        item for item in state.predictions["chapter_predictions"]
        if item["Subject"] == resolved_subject
    ][:top_n]
    return {"subject": resolved_subject, "items": items, "count": len(items)}


@router.get("/topics")
def get_topic_predictions(request: Request, top_n: int = 20) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        items = [
            _map_topic_prediction(doc)
            for doc in db.topics.find({}, {"_id": 0}).sort("prediction_score", -1).limit(top_n)
        ]
        return {"items": items, "count": len(items)}

    state = get_app_state(request)
    items = state.predictions["topic_predictions"][:top_n]
    return {"items": items, "count": len(items)}


@router.get("/topics/{subject}")
def get_subject_topic_predictions(subject: str, request: Request, top_n: int = 20) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        subjects = db.topics.distinct("subject")
        resolved_subject = normalize_subject(subject, subjects)
        items = [
            _map_topic_prediction(doc)
            for doc in db.topics.find({"subject": resolved_subject}, {"_id": 0})
            .sort("prediction_score", -1)
            .limit(top_n)
        ]
        return {"subject": resolved_subject, "items": items, "count": len(items)}

    state = get_app_state(request)
    resolved_subject = normalize_subject(subject, get_subjects(state.df))
    items = [
        item for item in state.predictions["topic_predictions"]
        if item["Subject"] == resolved_subject
    ][:top_n]
    return {"subject": resolved_subject, "items": items, "count": len(items)}
