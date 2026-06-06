"""Question browsing, filtering, and search endpoints."""

from __future__ import annotations

from typing import Any
import re

import pandas as pd
from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from backend.api.dependencies import get_app_state, get_seeded_db, get_subjects, normalize_subject, records
from backend.data.loader import export_master_dataset_csv


router = APIRouter(prefix="/api/questions", tags=["questions"])

QUESTION_COLUMNS = [
    "Question_ID",
    "Year",
    "Subject",
    "Sub_Subject",
    "Class",
    "Class_Level",
    "Question_Number",
    "Set_Code",
    "Chapter_Name",
    "Chapter_Category",
    "Topic_Name",
    "Sub_Topic",
    "Question_Text",
    "Option_A",
    "Option_B",
    "Option_C",
    "Option_D",
    "Correct_Answer",
    "Correct_Answer_Text",
    "Difficulty_Level",
    "Difficulty_Score",
    "Question_Type",
    "Cognitive_Level",
    "Answer_Type",
]

QUESTION_PROJECTION = {
    "_id": 1,
    "question_id": 1,
    "year": 1,
    "subject": 1,
    "sub_subject": 1,
    "class": 1,
    "class_level": 1,
    "question_number": 1,
    "set_code": 1,
    "chapter_name": 1,
    "chapter_category": 1,
    "topic_name": 1,
    "sub_topic": 1,
    "question_text": 1,
    "option_a": 1,
    "option_b": 1,
    "option_c": 1,
    "option_d": 1,
    "correct_answer": 1,
    "correct_answer_text": 1,
    "difficulty_level": 1,
    "difficulty_score": 1,
    "question_type": 1,
    "cognitive_level": 1,
    "answer_type": 1,
    "ml": 1,
    "features": 1,
}


class QuestionFilterRequest(BaseModel):
    subject: str | None = None
    year: int | None = None
    class_level: str | None = Field(default=None, alias="classLevel")
    chapter: str | None = None
    topic: str | None = None
    difficulty: str | None = None
    question_type: str | None = Field(default=None, alias="questionType")
    page: int = 1
    limit: int = 20

    class Config:
        populate_by_name = True


def _question_records(df: pd.DataFrame) -> list[dict[str, Any]]:
    available_columns = [column for column in QUESTION_COLUMNS if column in df.columns]
    return records(df[available_columns].copy())


def _map_question_doc(doc: dict) -> dict[str, Any]:
    return {
        "Question_ID": doc.get("_id") or doc.get("question_id"),
        "Year": doc.get("year"),
        "Subject": doc.get("subject"),
        "Sub_Subject": doc.get("sub_subject"),
        "Class": doc.get("class"),
        "Class_Level": doc.get("class_level"),
        "Question_Number": doc.get("question_number"),
        "Set_Code": doc.get("set_code"),
        "Chapter_Name": doc.get("chapter_name"),
        "Chapter_Category": doc.get("chapter_category"),
        "Topic_Name": doc.get("topic_name"),
        "Sub_Topic": doc.get("sub_topic"),
        "Question_Text": doc.get("question_text"),
        "Option_A": doc.get("option_a"),
        "Option_B": doc.get("option_b"),
        "Option_C": doc.get("option_c"),
        "Option_D": doc.get("option_d"),
        "Correct_Answer": doc.get("correct_answer"),
        "Correct_Answer_Text": doc.get("correct_answer_text"),
        "Difficulty_Level": doc.get("difficulty_level"),
        "Difficulty_Score": doc.get("difficulty_score"),
        "Question_Type": doc.get("question_type"),
        "Cognitive_Level": doc.get("cognitive_level"),
        "Answer_Type": doc.get("answer_type"),
        "ml": doc.get("ml"),
        "features": doc.get("features"),
    }


def _map_chapter_summary(doc: dict) -> dict[str, Any]:
    weightage = doc.get("weightage", {})
    trend = doc.get("trend", {})
    gap = doc.get("gap", {})
    prediction = doc.get("prediction", {})
    return {
        "subject": doc.get("subject"),
        "chapter_name": doc.get("chapter_name"),
        "weightage": weightage,
        "trend": trend,
        "gap": gap,
        "prediction": prediction,
        "difficulty_dist": doc.get("difficulty_dist", {}),
        "year_counts": trend.get("year_counts", {}),
    }


def _case_insensitive_filter(field: str, value: str) -> dict[str, Any]:
    return {field: {"$regex": f"^{re.escape(value)}$", "$options": "i"}}


def _normalize_class_level(value: Any) -> str:
    text = str(value or "").strip()
    digits = "".join(ch for ch in text if ch.isdigit())
    return digits or text.lower()


def _class_level_filter(value: str) -> dict[str, Any]:
    normalized = value.strip()
    digits = "".join(ch for ch in normalized if ch.isdigit())
    options = [
        _case_insensitive_filter("class_level", normalized),
        _case_insensitive_filter("class", normalized),
    ]
    if digits:
        options.append(_case_insensitive_filter("class_level", f"Class {digits}"))
        options.append(_case_insensitive_filter("class", digits))
    return {"$or": options}


def _mongo_query_filters(
    subject: str | None = None,
    year: int | None = None,
    class_level: str | None = None,
    chapter: str | None = None,
    topic: str | None = None,
    difficulty: str | None = None,
    question_type: str | None = None,
) -> dict[str, Any]:
    filters: dict[str, Any] = {}
    if subject:
        filters["subject"] = subject
    if year is not None:
        filters["year"] = year
    if class_level:
        filters.update(_class_level_filter(class_level))
    if chapter:
        filters.update(_case_insensitive_filter("chapter_name", chapter))
    if topic:
        filters.update(_case_insensitive_filter("topic_name", topic))
    if difficulty:
        filters.update(_case_insensitive_filter("difficulty_level", difficulty))
    if question_type:
        filters.update(_case_insensitive_filter("question_type", question_type))
    return filters


def _apply_filters(
    df: pd.DataFrame,
    subject: str | None = None,
    year: int | None = None,
    class_level: str | None = None,
    chapter: str | None = None,
    topic: str | None = None,
    difficulty: str | None = None,
    question_type: str | None = None,
) -> pd.DataFrame:
    filtered = df.copy()

    if subject:
        filtered = filtered[filtered["Subject"].str.lower() == subject.lower()]
    if year is not None:
        filtered = filtered[filtered["Year"] == year]
    if class_level:
        normalized_class = _normalize_class_level(class_level)
        class_series = filtered["Class_Level"].fillna("").map(_normalize_class_level)
        fallback_series = filtered["Class"].fillna("").map(_normalize_class_level)
        filtered = filtered[
            (class_series == normalized_class)
            | (fallback_series == normalized_class)
        ]
    if chapter:
        filtered = filtered[filtered["Chapter_Name"].str.lower() == chapter.lower()]
    if topic:
        filtered = filtered[filtered["Topic_Name"].str.lower() == topic.lower()]
    if difficulty:
        filtered = filtered[filtered["Difficulty_Level"].str.lower() == difficulty.lower()]
    if question_type:
        filtered = filtered[filtered["Question_Type"].str.lower() == question_type.lower()]

    return filtered.reset_index(drop=True)


def _paginate(df: pd.DataFrame, page: int, limit: int) -> tuple[pd.DataFrame, int]:
    total = len(df)
    start = max(page - 1, 0) * limit
    end = start + limit
    return df.iloc[start:end].reset_index(drop=True), total


@router.get("")
def list_questions(
    request: Request,
    subject: str | None = None,
    year: int | None = None,
    class_level: str | None = Query(default=None, alias="classLevel"),
    chapter: str | None = None,
    topic: str | None = None,
    difficulty: str | None = None,
    page: int = 1,
    limit: int = 20,
) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        resolved_subject = None
        if subject:
            resolved_subject = normalize_subject(subject, db.questions.distinct("subject"))
        filters = _mongo_query_filters(
            subject=resolved_subject,
            year=year,
            class_level=class_level,
            chapter=chapter,
            topic=topic,
            difficulty=difficulty,
        )
        total = db.questions.count_documents(filters)
        skip = max(page - 1, 0) * limit
        items = [
            _map_question_doc(doc)
            for doc in db.questions.find(filters, QUESTION_PROJECTION)
            .skip(skip)
            .limit(limit)
        ]
        return {
            "items": items,
            "pagination": {
                "page": page,
                "limit": limit,
                "total": total,
                "pages": (total + limit - 1) // limit if limit else 1,
            },
        }

    state = get_app_state(request)
    resolved_subject = None
    if subject:
        resolved_subject = normalize_subject(subject, get_subjects(state.df))

    filtered = _apply_filters(
        state.df,
        subject=resolved_subject,
        year=year,
        class_level=class_level,
        chapter=chapter,
        topic=topic,
        difficulty=difficulty,
    )
    page_df, total = _paginate(filtered, page, limit)

    return {
        "items": _question_records(page_df),
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "pages": (total + limit - 1) // limit if limit else 1,
        },
    }


@router.get("/search")
def search_questions(request: Request, query: str, page: int = 1, limit: int = 20) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        if not query.strip():
            raise HTTPException(status_code=400, detail="Query must not be empty.")
        filters = {"$text": {"$search": query}}
        total = db.questions.count_documents(filters)
        skip = max(page - 1, 0) * limit
        items = [
            _map_question_doc(doc)
            for doc in db.questions.find(filters, QUESTION_PROJECTION)
            .skip(skip)
            .limit(limit)
        ]
        return {
            "query": query,
            "items": items,
            "pagination": {
                "page": page,
                "limit": limit,
                "total": total,
                "pages": (total + limit - 1) // limit if limit else 1,
            },
        }

    state = get_app_state(request)
    if not query.strip():
        raise HTTPException(status_code=400, detail="Query must not be empty.")

    mask = state.df["Question_Text"].str.contains(query, case=False, na=False, regex=False)
    filtered = state.df[mask].reset_index(drop=True)
    page_df, total = _paginate(filtered, page, limit)

    return {
        "query": query,
        "items": _question_records(page_df),
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "pages": (total + limit - 1) // limit if limit else 1,
        },
    }


@router.post("/filter")
def filter_questions(payload: QuestionFilterRequest, request: Request) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        resolved_subject = None
        if payload.subject:
            resolved_subject = normalize_subject(payload.subject, db.questions.distinct("subject"))
        filters = _mongo_query_filters(
            subject=resolved_subject,
            year=payload.year,
            class_level=payload.class_level,
            chapter=payload.chapter,
            topic=payload.topic,
            difficulty=payload.difficulty,
            question_type=payload.question_type,
        )
        total = db.questions.count_documents(filters)
        skip = max(payload.page - 1, 0) * payload.limit
        items = [
            _map_question_doc(doc)
            for doc in db.questions.find(filters, QUESTION_PROJECTION)
            .skip(skip)
            .limit(payload.limit)
        ]
        return {
            "filters": payload.model_dump(by_alias=True),
            "items": items,
            "pagination": {
                "page": payload.page,
                "limit": payload.limit,
                "total": total,
                "pages": (total + payload.limit - 1) // payload.limit if payload.limit else 1,
            },
        }

    state = get_app_state(request)
    resolved_subject = None
    if payload.subject:
        resolved_subject = normalize_subject(payload.subject, get_subjects(state.df))

    filtered = _apply_filters(
        state.df,
        subject=resolved_subject,
        year=payload.year,
        class_level=payload.class_level,
        chapter=payload.chapter,
        topic=payload.topic,
        difficulty=payload.difficulty,
        question_type=payload.question_type,
    )
    page_df, total = _paginate(filtered, payload.page, payload.limit)

    return {
        "filters": payload.model_dump(by_alias=True),
        "items": _question_records(page_df),
        "pagination": {
            "page": payload.page,
            "limit": payload.limit,
            "total": total,
            "pages": (total + payload.limit - 1) // payload.limit if payload.limit else 1,
        },
    }


@router.get("/export/csv")
def export_questions_csv(request: Request) -> FileResponse:
    db = get_seeded_db(request)
    if db is not None:
        docs = list(db.questions.find({}, QUESTION_PROJECTION))
        records_list = [_map_question_doc(doc) for doc in docs]
        df = pd.DataFrame(records_list)
        csv_path = export_master_dataset_csv(df)
        return FileResponse(
            path=csv_path,
            media_type="text/csv",
            filename=csv_path.name,
        )

    state = get_app_state(request)
    csv_path = export_master_dataset_csv(state.df)
    return FileResponse(
        path=csv_path,
        media_type="text/csv",
        filename=csv_path.name,
    )


@router.get("/{question_id}")
def get_question(question_id: str, request: Request) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        matched = db.questions.find_one({"$or": [{"_id": question_id}, {"question_id": question_id}]})
        if not matched:
            raise HTTPException(status_code=404, detail=f"Question '{question_id}' not found.")
        chapter_name = matched.get("chapter_name")
        chapter_summary = None
        if chapter_name:
            chapter_doc = db.chapters.find_one(
                {
                    "subject": matched.get("subject"),
                    "chapter_name": chapter_name,
                },
                {"_id": 0},
            )
            if chapter_doc:
                chapter_summary = _map_chapter_summary(chapter_doc)
        related_docs = []
        if chapter_name:
            related_docs = list(
                db.questions.find(
                    {
                        "chapter_name": chapter_name,
                        "_id": {"$ne": matched.get("_id")},
                    },
                    QUESTION_PROJECTION,
                ).limit(5)
            )
        return {
            "item": _map_question_doc(matched),
            "chapter_summary": chapter_summary,
            "related_questions": [_map_question_doc(doc) for doc in related_docs],
        }

    state = get_app_state(request)
    matched = state.df[state.df["Question_ID"].astype(str) == question_id].reset_index(drop=True)
    if matched.empty:
        raise HTTPException(status_code=404, detail=f"Question '{question_id}' not found.")

    question = matched.iloc[0]
    related = state.df[
        (state.df["Chapter_Name"] == question["Chapter_Name"]) &
        (state.df["Question_ID"].astype(str) != question_id)
    ].head(5)

    chapter_weightage = next(
        (
            item
            for item in state.analytics["weightage"]["chapter_weightage"]
            if item["Subject"] == question["Subject"]
            and item["Chapter_Name"] == question["Chapter_Name"]
        ),
        None,
    )
    chapter_trend = next(
        (
            item
            for item in state.analytics["trends"]["chapter_trends"]
            if item["Subject"] == question["Subject"]
            and item["Chapter_Name"] == question["Chapter_Name"]
        ),
        {},
    )
    chapter_gap = next(
        (
            item
            for item in state.analytics["gaps"]["chapter_gaps"]
            if item["Subject"] == question["Subject"]
            and item["Chapter_Name"] == question["Chapter_Name"]
        ),
        {},
    )
    chapter_prediction = next(
        (
            item
            for item in state.predictions["chapter_predictions"]
            if item["Subject"] == question["Subject"]
            and item["Chapter_Name"] == question["Chapter_Name"]
        ),
        {},
    )
    difficulty_row = next(
        (
            item
            for item in state.analytics["weightage"]["difficulty_distribution"]
            if item["Subject"] == question["Subject"]
            and item["Chapter_Name"] == question["Chapter_Name"]
        ),
        {},
    )
    chapter_summary = None
    if chapter_weightage:
        chapter_summary = {
            "subject": question["Subject"],
            "chapter_name": question["Chapter_Name"],
            "weightage": {
                "total_questions": chapter_weightage.get("Count", 0),
                "percentage": chapter_weightage.get("Percentage", 0.0),
                "avg_per_year": chapter_weightage.get("Avg_Per_Year", 0.0),
                "years_appeared": chapter_weightage.get("Years_Appeared", 0),
                "priority_rank": chapter_weightage.get("Priority_Rank", 0),
                "avg_difficulty": chapter_weightage.get("Avg_Difficulty", 0.0),
            },
            "trend": {
                "slope": chapter_trend.get("Slope", 0.0),
                "direction": chapter_trend.get("Direction", "Stable"),
                "p_value": chapter_trend.get("P_Value", 1.0),
                "r_squared": chapter_trend.get("R_Squared", 0.0),
                "recent_momentum": chapter_trend.get("Recent_Momentum", "N/A"),
                "year_counts": chapter_trend.get("Year_Counts", {}),
            },
            "gap": {
                "first_appearance": chapter_gap.get("first_appearance"),
                "last_appearance": chapter_gap.get("last_appearance"),
                "n_appearances": chapter_gap.get("n_appearances", 0),
                "avg_gap": chapter_gap.get("avg_gap"),
                "max_gap": chapter_gap.get("max_gap"),
                "years_since_last": chapter_gap.get("years_since_last"),
                "is_overdue": chapter_gap.get("is_overdue", False),
                "overdue_score": chapter_gap.get("overdue_score", 0.0),
            },
            "prediction": {
                "prediction_score": chapter_prediction.get("Prediction_Score", 0.0),
                "freq_score": chapter_prediction.get("Freq_Score", 0.0),
                "trend_score": chapter_prediction.get("Trend_Score", 0.0),
                "gap_score": chapter_prediction.get("Gap_Score", 0.0),
                "rank": chapter_prediction.get("Rank", 0),
                "confidence": chapter_prediction.get("Confidence", "Medium"),
            },
            "difficulty_dist": {
                "Easy": difficulty_row.get("Easy", 0),
                "Medium": difficulty_row.get("Medium", 0),
                "Hard": difficulty_row.get("Hard", 0),
            },
            "year_counts": chapter_trend.get("Year_Counts", {}),
        }

    return {
        "item": _question_records(matched)[0],
        "chapter_summary": chapter_summary,
        "related_questions": _question_records(related),
    }
