"""Application bootstrap helpers for shared API state. (v2 prediction engine)"""

from __future__ import annotations

from fastapi import FastAPI

from backend.analytics.gaps import GapAnalyzer
from backend.analytics.prediction import PredictionEngine
from backend.analytics.trends import TrendDetector
from backend.analytics.weightage import WeightageAnalyzer
from backend.chat import ChatAssistant
from backend.data.loader import load_master_dataset
from backend.ml.difficulty_classifier import DEFAULT_MODEL_PATH as DIFFICULTY_MODEL_PATH
from backend.ml.difficulty_classifier import DifficultyClassifier
from backend.ml.repetition_finder import DEFAULT_MODEL_PATH as REPETITION_MODEL_PATH
from backend.ml.repetition_finder import RepetitionFinder


def _serialize_result_map(result_map: dict) -> dict:
    serialized = {}
    for key, value in result_map.items():
        if hasattr(value, "reset_index") and key == "yearly_chapter_distribution":
            serialized[key] = value.reset_index().to_dict(orient="records")
        elif hasattr(value, "reset_index"):
            serialized[key] = value.reset_index(drop=True).to_dict(orient="records")
        else:
            serialized[key] = value
    return serialized


def load_models() -> dict:
    difficulty_model = None
    repetition_model = None

    if DIFFICULTY_MODEL_PATH.exists():
        difficulty_model = DifficultyClassifier.load(DIFFICULTY_MODEL_PATH)
    if REPETITION_MODEL_PATH.exists():
        repetition_model = RepetitionFinder.load(REPETITION_MODEL_PATH)

    return {
        "difficulty": difficulty_model,
        "repetition": repetition_model,
    }


def precompute(df) -> dict:
    weightage = WeightageAnalyzer(df).run_all()
    trends = TrendDetector(df).run_all()
    gaps = GapAnalyzer(df).run_all()
    predictions = PredictionEngine(df).generate_full_report()

    return {
        "analytics": {
            "weightage": _serialize_result_map(weightage),
            "trends": _serialize_result_map(trends),
            "gaps": _serialize_result_map(gaps),
        },
        "predictions": {
            "chapter_predictions": predictions["chapter_predictions"].reset_index(drop=True).to_dict(orient="records"),
            "topic_predictions": predictions["topic_predictions"].reset_index(drop=True).to_dict(orient="records"),
            "metadata": predictions["metadata"],
        },
    }


def initialize_app_state(app: FastAPI) -> None:
    """Initialize shared app state if it has not been loaded yet."""
    if hasattr(app.state, "df"):
        return

    df = load_master_dataset()
    computed = precompute(df)
    models = load_models()

    app.state.df = df
    app.state.analytics = computed["analytics"]
    app.state.predictions = computed["predictions"]
    app.state.models = models
    app.state.repetition_clusters = models["repetition"].clusters if models["repetition"] else []
    app.state.chat_assistant = ChatAssistant(df)
