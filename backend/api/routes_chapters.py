"""Chapter detail endpoints backed by analytics and question data."""

from __future__ import annotations

from typing import Any
import re

from fastapi import APIRouter, HTTPException, Request

from backend.api.dependencies import get_app_state, get_seeded_db, get_subjects, normalize_subject


router = APIRouter(prefix="/api/chapters", tags=["chapters"])


def _resolve_chapter_name(value: str, available: list[str]) -> str:
    normalized = value.strip().lower()
    for chapter in available:
        if str(chapter).lower() == normalized:
            return str(chapter)
    raise HTTPException(
        status_code=404,
        detail=f"Chapter '{value}' not found. Available chapters: {', '.join(available[:20])}",
    )


def _map_chapter_doc(doc: dict[str, Any], class_levels: list[str]) -> dict[str, Any]:
    weightage = doc.get("weightage", {})
    trend = doc.get("trend", {})
    gap = doc.get("gap", {})
    prediction = doc.get("prediction", {})
    difficulty_dist = doc.get("difficulty_dist", {})
    type_dist = doc.get("type_dist", {})

    return {
        "subject": doc.get("subject"),
        "chapter_name": doc.get("chapter_name"),
        "class_levels": class_levels,
        "weightage": weightage,
        "trend": trend,
        "gap": gap,
        "prediction": prediction,
        "difficulty_dist": difficulty_dist,
        "type_dist": type_dist,
        "top_topics": doc.get("top_topics", []),
        "year_counts": trend.get("year_counts", {}),
        "total_questions": weightage.get("total_questions", 0),
    }


def _map_topic_doc(doc: dict[str, Any]) -> dict[str, Any]:
    years_appeared = doc.get("years_appeared", [])
    return {
        "topic_name": doc.get("topic_name"),
        "total_questions": doc.get("total_questions", 0),
        "years_appeared": len(years_appeared) if isinstance(years_appeared, list) else 0,
        "last_appeared": doc.get("last_appeared"),
        "prediction_score": doc.get("prediction_score", 0.0),
        "trend_direction": doc.get("trend_direction", "Stable"),
        "difficulty_dist": doc.get("difficulty_dist", {}),
    }


@router.get("/{subject}/{chapter_name}")
def get_chapter_detail(subject: str, chapter_name: str, request: Request) -> dict[str, Any]:
    db = get_seeded_db(request)
    if db is not None:
        resolved_subject = normalize_subject(subject, db.chapters.distinct("subject"))
        chapter_doc = db.chapters.find_one(
            {
                "subject": resolved_subject,
                "chapter_name": {
                    "$regex": f"^{re.escape(chapter_name)}$",
                    "$options": "i",
                },
            },
            {"_id": 0},
        )
        if not chapter_doc:
            raise HTTPException(status_code=404, detail=f"Chapter '{chapter_name}' not found.")

        actual_chapter = chapter_doc.get("chapter_name")
        topics = list(
            db.topics.find(
                {"subject": resolved_subject, "chapter_name": actual_chapter},
                {"_id": 0},
            )
        )
        class_levels = sorted(
            {
                str(level)
                for level in db.questions.distinct(
                    "class_level",
                    {"subject": resolved_subject, "chapter_name": actual_chapter},
                )
                if level is not None
            }
        )
        if not class_levels:
            class_levels = sorted(
                {
                    str(level)
                    for level in db.questions.distinct(
                        "class",
                        {"subject": resolved_subject, "chapter_name": actual_chapter},
                    )
                    if level is not None
                }
            )

        return {
            "chapter": _map_chapter_doc(chapter_doc, class_levels),
            "topics": [_map_topic_doc(doc) for doc in topics],
            "count": len(topics),
        }

    state = get_app_state(request)
    resolved_subject = normalize_subject(subject, get_subjects(state.df))

    chapter_items = state.analytics["weightage"]["chapter_weightage"]
    chapter_row = next(
        (
            item
            for item in chapter_items
            if item["Subject"] == resolved_subject
            and str(item["Chapter_Name"]).lower() == chapter_name.lower()
        ),
        None,
    )
    if chapter_row is None:
        raise HTTPException(status_code=404, detail=f"Chapter '{chapter_name}' not found.")

    trend_row = next(
        (
            item
            for item in state.analytics["trends"]["chapter_trends"]
            if item["Subject"] == resolved_subject
            and str(item["Chapter_Name"]).lower() == chapter_row["Chapter_Name"].lower()
        ),
        {},
    )
    gap_row = next(
        (
            item
            for item in state.analytics["gaps"]["chapter_gaps"]
            if item["Subject"] == resolved_subject
            and str(item["Chapter_Name"]).lower() == chapter_row["Chapter_Name"].lower()
        ),
        {},
    )
    prediction_row = next(
        (
            item
            for item in state.predictions["chapter_predictions"]
            if item["Subject"] == resolved_subject
            and str(item["Chapter_Name"]).lower() == chapter_row["Chapter_Name"].lower()
        ),
        {},
    )

    diff_rows = [
        item
        for item in state.analytics["weightage"]["difficulty_distribution"]
        if item["Subject"] == resolved_subject
        and str(item["Chapter_Name"]).lower() == chapter_row["Chapter_Name"].lower()
    ]
    difficulty_dist = diff_rows[0] if diff_rows else {}

    topic_weightage = [
        item
        for item in state.analytics["weightage"]["topic_weightage"]
        if item["Subject"] == resolved_subject
        and str(item["Chapter_Name"]).lower() == chapter_row["Chapter_Name"].lower()
    ]
    topic_trends = state.analytics["trends"]["topic_trends"]
    topic_predictions = state.predictions["topic_predictions"]

    topics = []
    for item in topic_weightage:
        topic_name = item["Topic_Name"]
        trend = next(
            (
                t
                for t in topic_trends
                if t["Subject"] == resolved_subject
                and str(t["Chapter_Name"]).lower() == chapter_row["Chapter_Name"].lower()
                and t["Topic_Name"] == topic_name
            ),
            {},
        )
        prediction = next(
            (
                p
                for p in topic_predictions
                if p["Subject"] == resolved_subject
                and str(p["Chapter_Name"]).lower() == chapter_row["Chapter_Name"].lower()
                and p["Topic_Name"] == topic_name
            ),
            {},
        )
        topics.append(
            {
                "topic_name": topic_name,
                "total_questions": item.get("Count", 0),
                "years_appeared": item.get("Years_Appeared", 0),
                "last_appeared": None,
                "prediction_score": prediction.get("Prediction_Score", 0.0),
                "trend_direction": trend.get("Direction", "Stable"),
                "difficulty_dist": {},
            }
        )

    class_levels = sorted(
        {
            str(level)
            for level in state.df.loc[
                (state.df["Subject"].str.lower() == resolved_subject.lower())
                & (state.df["Chapter_Name"].str.lower() == chapter_row["Chapter_Name"].lower()),
                "Class",
            ].dropna().unique().tolist()
        }
    )

    return {
        "chapter": {
            "subject": resolved_subject,
            "chapter_name": chapter_row["Chapter_Name"],
            "class_levels": class_levels,
            "weightage": {
                "total_questions": chapter_row.get("Count", 0),
                "percentage": chapter_row.get("Percentage", 0.0),
                "avg_per_year": chapter_row.get("Avg_Per_Year", 0.0),
                "years_appeared": chapter_row.get("Years_Appeared", 0),
                "priority_rank": chapter_row.get("Priority_Rank", 0),
                "avg_difficulty": chapter_row.get("Avg_Difficulty", 0.0),
            },
            "trend": {
                "slope": trend_row.get("Slope", 0.0),
                "direction": trend_row.get("Direction", "Stable"),
                "p_value": trend_row.get("P_Value", 1.0),
                "r_squared": trend_row.get("R_Squared", 0.0),
                "recent_momentum": trend_row.get("Recent_Momentum", "N/A"),
                "year_counts": trend_row.get("Year_Counts", {}),
            },
            "gap": {
                "first_appearance": gap_row.get("first_appearance"),
                "last_appearance": gap_row.get("last_appearance"),
                "n_appearances": gap_row.get("n_appearances", 0),
                "avg_gap": gap_row.get("avg_gap"),
                "max_gap": gap_row.get("max_gap"),
                "years_since_last": gap_row.get("years_since_last"),
                "is_overdue": gap_row.get("is_overdue", False),
                "overdue_score": gap_row.get("overdue_score", 0.0),
            },
            "prediction": {
                "prediction_score": prediction_row.get("Prediction_Score", 0.0),
                "freq_score": prediction_row.get("Freq_Score", 0.0),
                "trend_score": prediction_row.get("Trend_Score", 0.0),
                "gap_score": prediction_row.get("Gap_Score", 0.0),
                "rank": prediction_row.get("Rank", 0),
                "confidence": prediction_row.get("Confidence", "Medium"),
            },
            "difficulty_dist": {
                "Easy": difficulty_dist.get("Easy", 0),
                "Medium": difficulty_dist.get("Medium", 0),
                "Hard": difficulty_dist.get("Hard", 0),
            },
            "type_dist": {},
            "top_topics": topics[:5],
            "year_counts": trend_row.get("Year_Counts", {}),
            "total_questions": chapter_row.get("Count", 0),
        },
        "topics": topics,
        "count": len(topics),
    }
