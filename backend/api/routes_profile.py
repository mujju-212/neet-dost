"""Profile summary endpoint."""

from __future__ import annotations

from fastapi import APIRouter, Request

from backend.api.dependencies import get_app_state, get_seeded_db


router = APIRouter(prefix="/api/profile", tags=["profile"])


def _format_number(value: int | float | None) -> str:
    if value is None:
        return "—"
    return f"{value:,}" if isinstance(value, int) else f"{value:.1f}"


@router.get("")
def get_profile(request: Request) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        total_questions = db.questions.count_documents({})
        unique_chapters = db.chapters.count_documents({})
        unique_topics = db.topics.count_documents({})
        difficulty_values = [
            doc.get("weightage", {}).get("avg_difficulty")
            for doc in db.chapters.find({}, {"weightage.avg_difficulty": 1})
        ]
        difficulty_values = [value for value in difficulty_values if value is not None]
        avg_difficulty = (
            sum(difficulty_values) / len(difficulty_values)
            if difficulty_values
            else None
        )
        years = db.questions.distinct("year")
        years_covered = len([year for year in years if year is not None])

        return {
            "profile": {
                "name": "Mahesh Kumar",
                "exam_year": 2026,
                "class_level": "Class 12",
                "goal": "650+",
            },
            "stats": [
                {"label": "Total Questions", "value": _format_number(total_questions), "icon": "help-circle-outline"},
                {"label": "Unique Chapters", "value": _format_number(unique_chapters), "icon": "book-open-page-variant-outline"},
                {"label": "Unique Topics", "value": _format_number(unique_topics), "icon": "tag-multiple-outline"},
                {"label": "Years Covered", "value": _format_number(years_covered), "icon": "calendar-blank-outline"},
            ],
            "metrics": {
                "avg_difficulty": avg_difficulty,
            },
        }

    state = get_app_state(request)
    df = state.df
    total_questions = len(df)
    unique_chapters = int(df["Chapter_Name"].nunique())
    unique_topics = int(df["Topic_Name"].nunique())
    years_covered = int(df["Year"].nunique())
    avg_difficulty = float(df["Difficulty_Score"].mean()) if len(df) else None

    return {
        "profile": {
            "name": "Mahesh Kumar",
            "exam_year": 2026,
            "class_level": "Class 12",
            "goal": "650+",
        },
        "stats": [
            {"label": "Total Questions", "value": _format_number(total_questions), "icon": "help-circle-outline"},
            {"label": "Unique Chapters", "value": _format_number(unique_chapters), "icon": "book-open-page-variant-outline"},
            {"label": "Unique Topics", "value": _format_number(unique_topics), "icon": "tag-multiple-outline"},
            {"label": "Years Covered", "value": _format_number(years_covered), "icon": "calendar-blank-outline"},
        ],
        "metrics": {
            "avg_difficulty": avg_difficulty,
        },
    }
