"""Prediction endpoints — always uses in-memory v2 prediction engine."""

from __future__ import annotations

from fastapi import APIRouter, Request

from backend.api.dependencies import get_app_state, get_subjects, normalize_subject


router = APIRouter(prefix="/api/predictions", tags=["predictions"])


@router.get("/chapters")
def get_chapter_predictions(request: Request, top_n: int = 30) -> dict:
    state = get_app_state(request)
    items = state.predictions["chapter_predictions"][:top_n]
    return {"items": items, "count": len(items)}


@router.get("/chapters/{subject}")
def get_subject_chapter_predictions(subject: str, request: Request, top_n: int = 30) -> dict:
    state = get_app_state(request)
    resolved_subject = normalize_subject(subject, get_subjects(state.df))
    items = [
        item for item in state.predictions["chapter_predictions"]
        if item["Subject"] == resolved_subject
    ][:top_n]
    return {"subject": resolved_subject, "items": items, "count": len(items)}


@router.get("/topics")
def get_topic_predictions(request: Request, top_n: int = 20) -> dict:
    state = get_app_state(request)
    items = state.predictions["topic_predictions"][:top_n]
    return {"items": items, "count": len(items)}


@router.get("/topics/{subject}")
def get_subject_topic_predictions(subject: str, request: Request, top_n: int = 20) -> dict:
    state = get_app_state(request)
    resolved_subject = normalize_subject(subject, get_subjects(state.df))
    items = [
        item for item in state.predictions["topic_predictions"]
        if item["Subject"] == resolved_subject
    ][:top_n]
    return {"subject": resolved_subject, "items": items, "count": len(items)}
