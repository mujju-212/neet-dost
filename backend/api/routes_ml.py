"""ML-backed endpoints for difficulty prediction and repetition lookup."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from backend.api.dependencies import get_app_state, get_seeded_db, get_subjects, normalize_subject


router = APIRouter(prefix="/api/ml", tags=["ml"])


class DifficultyPredictionRequest(BaseModel):
    question_text: str = Field(..., alias="questionText")
    subject: str | None = None
    class_name: str | None = Field(default=None, alias="class")
    chapter_name: str | None = Field(default=None, alias="chapterName")
    question_type: str | None = Field(default=None, alias="questionType")
    cognitive_level: str | None = Field(default=None, alias="cognitiveLevel")
    option_a: str | None = Field(default="", alias="optionA")
    option_b: str | None = Field(default="", alias="optionB")
    option_c: str | None = Field(default="", alias="optionC")
    option_d: str | None = Field(default="", alias="optionD")

    class Config:
        populate_by_name = True


def _map_repetition_cluster(doc: dict[str, Any]) -> dict[str, Any]:
    item = dict(doc)
    item["cluster_id"] = item.get("cluster_id") or item.get("_id")
    item.pop("_id", None)
    return item


@router.post("/difficulty/predict")
def predict_difficulty(payload: DifficultyPredictionRequest, request: Request) -> dict:
    state = get_app_state(request)
    if state.models["difficulty"] is None:
        raise HTTPException(status_code=503, detail="Difficulty model is not available.")

    subject = payload.subject
    if subject:
        subject = normalize_subject(subject, get_subjects(state.df))

    result = state.models["difficulty"].predict(
        payload.question_text,
        metadata={
            "Subject": subject or "Unknown",
            "Class": payload.class_name or "11",
            "Chapter_Name": payload.chapter_name or "Unknown",
            "Question_Type": payload.question_type or "Conceptual",
            "Cognitive_Level": payload.cognitive_level or "Understand",
            "Option_A": payload.option_a or "",
            "Option_B": payload.option_b or "",
            "Option_C": payload.option_c or "",
            "Option_D": payload.option_d or "",
        },
    )
    return {"input": payload.model_dump(by_alias=True), "prediction": result}


@router.get("/repetitions")
def get_repetition_clusters(request: Request, subject: str | None = None, limit: int = 50) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        filters = {}
        if subject:
            resolved_subject = normalize_subject(subject, db.repetition_clusters.distinct("subject"))
            filters = {"subject": resolved_subject}
        items = [_map_repetition_cluster(doc) for doc in db.repetition_clusters.find(filters).limit(limit)]
        return {"items": items, "count": len(items)}

    state = get_app_state(request)
    clusters = state.repetition_clusters
    if subject:
        resolved_subject = normalize_subject(subject, get_subjects(state.df))
        clusters = [cluster for cluster in clusters if cluster["subject"] == resolved_subject]
    return {"items": clusters[:limit], "count": len(clusters[:limit])}


@router.get("/repetitions/{subject}")
def get_repetition_clusters_by_subject(subject: str, request: Request, limit: int = 50) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        resolved_subject = normalize_subject(subject, db.repetition_clusters.distinct("subject"))
        items = [
            _map_repetition_cluster(doc)
            for doc in db.repetition_clusters.find({"subject": resolved_subject}).limit(limit)
        ]
        return {"subject": resolved_subject, "items": items, "count": len(items)}

    state = get_app_state(request)
    resolved_subject = normalize_subject(subject, get_subjects(state.df))
    items = [cluster for cluster in state.repetition_clusters if cluster["subject"] == resolved_subject][:limit]
    return {"subject": resolved_subject, "items": items, "count": len(items)}


@router.get("/similar/{question_id}")
def get_similar_questions(question_id: str, request: Request, top_k: int = 10) -> dict:
    db = get_seeded_db(request)
    if db is not None:
        matched = db.questions.find_one({"$or": [{"_id": question_id}, {"question_id": question_id}]})
        if not matched:
            return {"question_id": question_id, "items": [], "count": 0}
        items = matched.get("ml", {}).get("similar_questions", [])
        return {"question_id": question_id, "items": items[:top_k], "count": len(items[:top_k])}

    state = get_app_state(request)
    if state.models["repetition"] is None:
        raise HTTPException(status_code=503, detail="Repetition model is not available.")

    items = state.models["repetition"].find_similar_questions(question_id, top_k=top_k)
    if not items:
        return {"question_id": question_id, "items": [], "count": 0}
    return {"question_id": question_id, "items": items, "count": len(items)}
