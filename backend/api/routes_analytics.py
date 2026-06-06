"""Analytics endpoints for weightage, trends, and gap analysis."""

from __future__ import annotations

import pandas as pd
from fastapi import APIRouter, Request

from backend.api.dependencies import (
    dataframe_from_records,
    get_app_state,
    get_db,
    get_seeded_db,
    get_subjects,
    normalize_subject,
    records,
)


router = APIRouter(prefix="/api/analytics", tags=["analytics"])


def _map_chapter_weightage(doc: dict) -> dict:
    weightage = doc.get("weightage", {})
    return {
        "Subject": doc.get("subject"),
        "Chapter_Name": doc.get("chapter_name"),
        "Count": weightage.get("total_questions", 0),
        "Percentage": weightage.get("percentage", 0.0),
        "Avg_Per_Year": weightage.get("avg_per_year", 0.0),
        "Years_Appeared": weightage.get("years_appeared", 0),
        "Priority_Rank": weightage.get("priority_rank", 0),
        "Avg_Difficulty": weightage.get("avg_difficulty", 0.0),
    }


def _map_topic_weightage(doc: dict, chapter_totals: dict[str, int]) -> dict:
    chapter_total = chapter_totals.get(doc.get("chapter_name"), 1)
    count = doc.get("total_questions", 0)
    pct_in_chapter = round((count / chapter_total) * 100, 1) if chapter_total else 0.0
    years_appeared = doc.get("years_appeared", [])
    return {
        "Subject": doc.get("subject"),
        "Chapter_Name": doc.get("chapter_name"),
        "Topic_Name": doc.get("topic_name"),
        "Count": count,
        "Years_Appeared": len(years_appeared) if isinstance(years_appeared, list) else 0,
        "Pct_In_Chapter": pct_in_chapter,
    }


def _map_chapter_trend(doc: dict) -> dict:
    weightage = doc.get("weightage", {})
    trend = doc.get("trend", {})
    return {
        "Subject": doc.get("subject"),
        "Chapter_Name": doc.get("chapter_name"),
        "Total_Questions": weightage.get("total_questions", 0),
        "Avg_Per_Year": weightage.get("avg_per_year", 0.0),
        "Years_Appeared": weightage.get("years_appeared", 0),
        "Slope": trend.get("slope", 0.0),
        "Direction": trend.get("direction", "Stable"),
        "P_Value": trend.get("p_value", 1.0),
        "R_Squared": trend.get("r_squared", 0.0),
        "Recent_Momentum": trend.get("recent_momentum", "N/A"),
        "Year_Counts": trend.get("year_counts", {}),
    }


def _map_topic_trend(doc: dict) -> dict:
    return {
        "Subject": doc.get("subject"),
        "Chapter_Name": doc.get("chapter_name"),
        "Topic_Name": doc.get("topic_name"),
        "Total_Questions": doc.get("total_questions", 0),
        "Slope": doc.get("trend_slope", 0.0),
        "Direction": doc.get("trend_direction", "Stable"),
        "Recent_Momentum": doc.get("recent_momentum", "N/A"),
    }


def _map_chapter_gap(doc: dict) -> dict:
    gap = doc.get("gap", {})
    weightage = doc.get("weightage", {})
    return {
        "Subject": doc.get("subject"),
        "Chapter_Name": doc.get("chapter_name"),
        "Total_Questions": weightage.get("total_questions", 0),
        "first_appearance": gap.get("first_appearance"),
        "last_appearance": gap.get("last_appearance"),
        "n_appearances": gap.get("n_appearances", 0),
        "avg_gap": gap.get("avg_gap"),
        "max_gap": gap.get("max_gap"),
        "years_since_last": gap.get("years_since_last"),
        "is_overdue": gap.get("is_overdue", False),
        "overdue_score": gap.get("overdue_score", 0.0),
    }


def _map_topic_gap(doc: dict) -> dict:
    return {
        "Subject": doc.get("subject"),
        "Chapter_Name": doc.get("chapter_name"),
        "Topic_Name": doc.get("topic_name"),
        "Total_Questions": doc.get("total_questions", 0),
        "first_appearance": doc.get("first_appearance"),
        "last_appearance": doc.get("last_appeared"),
        "n_appearances": len(doc.get("years_appeared", [])) if isinstance(doc.get("years_appeared"), list) else 0,
        "avg_gap": doc.get("avg_gap"),
        "max_gap": doc.get("max_gap"),
        "years_since_last": doc.get("years_since_last"),
        "is_overdue": doc.get("is_overdue", False),
        "overdue_score": doc.get("overdue_score", 0.0),
    }


def _subject_frame(items: list[dict], subject: str) -> pd.DataFrame:
    frame = dataframe_from_records(items)
    if frame.empty:
        return frame
    return frame[frame["Subject"] == subject].reset_index(drop=True)


@router.get("/weightage")
def get_weightage(request: Request) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        items = [
            _map_chapter_weightage(doc)
            for doc in db.chapters.find({}, {"_id": 0}).sort("weightage.priority_rank", 1)
        ]
        return {"items": items, "count": len(items)}

    state = get_app_state(request)
    chapter_weightage = state.analytics["weightage"]["chapter_weightage"]
    return {"items": chapter_weightage, "count": len(chapter_weightage)}


@router.get("/weightage/{subject}")
def get_weightage_by_subject(subject: str, request: Request) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        subjects = db.chapters.distinct("subject")
        resolved_subject = normalize_subject(subject, subjects)
        chapter_docs = list(db.chapters.find({"subject": resolved_subject}, {"_id": 0}))
        chapter_totals = {
            doc.get("chapter_name"): doc.get("weightage", {}).get("total_questions", 1)
            for doc in chapter_docs
        }
        chapter_items = [_map_chapter_weightage(doc) for doc in chapter_docs]
        topic_docs = db.topics.find({"subject": resolved_subject}, {"_id": 0})
        topic_items = [_map_topic_weightage(doc, chapter_totals) for doc in topic_docs]
        return {
            "subject": resolved_subject,
            "chapter_weightage": chapter_items,
            "topic_weightage": topic_items,
        }

    state = get_app_state(request)
    resolved_subject = normalize_subject(subject, get_subjects(state.df))
    items = [item for item in state.analytics["weightage"]["chapter_weightage"] if item["Subject"] == resolved_subject]
    topics = [item for item in state.analytics["weightage"]["topic_weightage"] if item["Subject"] == resolved_subject]
    return {
        "subject": resolved_subject,
        "chapter_weightage": items,
        "topic_weightage": topics,
    }


@router.get("/trends")
def get_trends(request: Request) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        chapter_items = [
            _map_chapter_trend(doc)
            for doc in db.chapters.find({}, {"_id": 0}).sort("trend.slope", -1)
        ]
        topic_items = [
            _map_topic_trend(doc)
            for doc in db.topics.find({}, {"_id": 0}).sort("trend_slope", -1)
        ]
        return {
            "chapter_trends": chapter_items,
            "topic_trends": topic_items,
            "difficulty_trends": [],
        }

    state = get_app_state(request)
    return {
        "chapter_trends": state.analytics["trends"]["chapter_trends"],
        "topic_trends": state.analytics["trends"]["topic_trends"],
        "difficulty_trends": state.analytics["trends"]["difficulty_trends"],
    }


@router.get("/trends/hot")
def get_hot_trends(request: Request, top_n: int = 10) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        items = [
            {
                "Subject": doc.get("subject"),
                "Chapter_Name": doc.get("chapter_name"),
                "Slope": doc.get("trend", {}).get("slope", 0.0),
                "Avg_Per_Year": doc.get("weightage", {}).get("avg_per_year", 0.0),
                "Recent_Momentum": doc.get("trend", {}).get("recent_momentum", "N/A"),
            }
            for doc in db.chapters.find(
                {"trend.direction": "Rising"},
                {"_id": 0},
            ).sort("trend.slope", -1).limit(top_n)
        ]
        return {"items": items, "count": len(items)}

    state = get_app_state(request)
    items = state.analytics["trends"]["hot_topics"][:top_n]
    return {"items": items, "count": len(items)}


@router.get("/trends/cold")
def get_cold_trends(request: Request, top_n: int = 10) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        items = [
            {
                "Subject": doc.get("subject"),
                "Chapter_Name": doc.get("chapter_name"),
                "Slope": doc.get("trend", {}).get("slope", 0.0),
                "Avg_Per_Year": doc.get("weightage", {}).get("avg_per_year", 0.0),
                "Recent_Momentum": doc.get("trend", {}).get("recent_momentum", "N/A"),
            }
            for doc in db.chapters.find(
                {"trend.direction": "Falling"},
                {"_id": 0},
            ).sort("trend.slope", 1).limit(top_n)
        ]
        return {"items": items, "count": len(items)}

    state = get_app_state(request)
    items = state.analytics["trends"]["cold_topics"][:top_n]
    return {"items": items, "count": len(items)}


@router.get("/gaps")
def get_gaps(request: Request) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        chapter_items = [
            _map_chapter_gap(doc)
            for doc in db.chapters.find({}, {"_id": 0}).sort("gap.overdue_score", -1)
        ]
        topic_items = [
            _map_topic_gap(doc)
            for doc in db.topics.find({}, {"_id": 0}).sort("overdue_score", -1)
        ]
        return {
            "chapter_gaps": chapter_items,
            "topic_gaps": topic_items,
        }

    state = get_app_state(request)
    return {
        "chapter_gaps": state.analytics["gaps"]["chapter_gaps"],
        "topic_gaps": state.analytics["gaps"]["topic_gaps"],
    }


@router.get("/gaps/overdue")
def get_overdue_items(request: Request) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        overdue_chapters = [
            _map_chapter_gap(doc)
            for doc in db.chapters.find({"gap.is_overdue": True}, {"_id": 0}).sort("gap.overdue_score", -1)
        ]
        overdue_topics = [
            _map_topic_gap(doc)
            for doc in db.topics.find({"is_overdue": True}, {"_id": 0}).sort("overdue_score", -1)
        ]
        return {
            "overdue_chapters": overdue_chapters,
            "overdue_topics": overdue_topics,
        }

    state = get_app_state(request)
    return {
        "overdue_chapters": state.analytics["gaps"]["overdue_chapters"],
        "overdue_topics": state.analytics["gaps"]["overdue_topics"],
    }


@router.get("/difficulty")
def get_difficulty_distribution(request: Request) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        items = []
        for doc in db.chapters.find({}, {"_id": 0, "subject": 1, "chapter_name": 1, "difficulty_dist": 1}):
            dist = doc.get("difficulty_dist", {})
            items.append({
                "Subject": doc.get("subject"),
                "Chapter_Name": doc.get("chapter_name"),
                "Easy": dist.get("Easy", 0),
                "Medium": dist.get("Medium", 0),
                "Hard": dist.get("Hard", 0),
            })
        return {"items": items, "count": len(items)}

    state = get_app_state(request)
    items = state.analytics["weightage"]["difficulty_distribution"]
    return {"items": items, "count": len(items)}


@router.get("/summary")
def get_summary(request: Request) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        cache = db.analytics_cache.find_one({"_id": "dashboard_summary"}) or {}
        subjects_map = cache.get("subjects", {})
        subject_summary = []
        for subject, data in subjects_map.items():
            topics_count = db.topics.count_documents({"subject": subject})
            chapter_docs = list(db.chapters.find({"subject": subject}, {"weightage.avg_difficulty": 1}))
            avg_difficulty_values = [
                doc.get("weightage", {}).get("avg_difficulty")
                for doc in chapter_docs
                if doc.get("weightage", {}).get("avg_difficulty") is not None
            ]
            avg_difficulty = (
                sum(avg_difficulty_values) / len(avg_difficulty_values)
                if avg_difficulty_values
                else None
            )
            years_covered = len(db.questions.distinct("year", {"subject": subject}))
            subject_summary.append({
                "Subject": subject,
                "Total_Questions": data.get("count", 0),
                "Unique_Chapters": data.get("chapters", 0),
                "Unique_Topics": topics_count,
                "Avg_Difficulty": round(avg_difficulty, 2) if avg_difficulty is not None else None,
                "Years_Covered": years_covered,
            })

        total_questions = cache.get("total_questions") or db.questions.count_documents({})
        subjects_list = list(subjects_map.keys()) or db.chapters.distinct("subject")
        years = db.questions.distinct("year")
        years_sorted = sorted([year for year in years if year is not None])

        return {
            "subjects": subject_summary,
            "class_distribution": [],
            "question_type_distribution": [],
            "cognitive_level_distribution": [],
            "dataset_summary": {
                "total_questions": int(total_questions),
                "subjects": subjects_list,
                "years": {
                    "min": int(years_sorted[0]) if years_sorted else None,
                    "max": int(years_sorted[-1]) if years_sorted else None,
                },
                "unique_chapters": int(db.chapters.count_documents({})),
                "unique_topics": int(db.topics.count_documents({})),
            },
        }

    state = get_app_state(request)
    subject_summary = state.analytics["weightage"]["subject_summary"]
    class_distribution = state.analytics["weightage"]["class_distribution"]
    question_type_distribution = state.analytics["weightage"]["question_type_distribution"]
    cognitive_level_distribution = state.analytics["weightage"]["cognitive_level_distribution"]

    return {
        "subjects": subject_summary,
        "class_distribution": class_distribution,
        "question_type_distribution": question_type_distribution,
        "cognitive_level_distribution": cognitive_level_distribution,
        "dataset_summary": {
            "total_questions": int(len(state.df)),
            "subjects": get_subjects(state.df),
            "years": {
                "min": int(state.df["Year"].min()),
                "max": int(state.df["Year"].max()),
            },
            "unique_chapters": int(state.df["Chapter_Name"].nunique()),
            "unique_topics": int(state.df["Topic_Name"].nunique()),
        },
    }
