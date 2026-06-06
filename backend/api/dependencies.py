"""Shared helpers for FastAPI routes."""

from __future__ import annotations

from typing import Any

import pandas as pd
from fastapi import HTTPException, Request

from backend.api.bootstrap import initialize_app_state
from backend.db.client import get_mongo_db as _get_mongo_db
from backend.db.client import has_seed_data


def get_app_state(request: Request) -> Any:
    """Return application state and guard startup initialization."""
    state = request.app.state
    if not hasattr(state, "df"):
        initialize_app_state(request.app)
    if not hasattr(state, "df"):
        raise HTTPException(status_code=503, detail="Application state is not initialized yet.")
    return state


def get_db(request: Request):
    return _get_mongo_db(request.app)


def get_seeded_db(request: Request):
    db = get_db(request)
    return db if has_seed_data(db) else None


def get_subjects(df: pd.DataFrame) -> list[str]:
    return sorted(df["Subject"].dropna().astype(str).unique().tolist())


def normalize_subject(value: str, available_subjects: list[str]) -> str:
    """Resolve a subject name in a case-insensitive way."""
    normalized = value.strip().lower()
    for subject in available_subjects:
        if subject.lower() == normalized:
            return subject
    raise HTTPException(
        status_code=404,
        detail=f"Subject '{value}' not found. Available subjects: {', '.join(available_subjects)}",
    )


def records(df: pd.DataFrame) -> list[dict[str, Any]]:
    """Convert a DataFrame to JSON-safe records."""
    cleaned = df.where(pd.notna(df), None)
    return cleaned.to_dict(orient="records")


def dataframe_from_records(items: list[dict[str, Any]]) -> pd.DataFrame:
    """Create a DataFrame from precomputed result records."""
    if not items:
        return pd.DataFrame()
    return pd.DataFrame(items)
