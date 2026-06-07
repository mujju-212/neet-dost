"""FastAPI app for NEET Dost analytics, questions, and ML endpoints. (v2)"""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.api.bootstrap import initialize_app_state
from backend.db.client import close_mongo_state, initialize_mongo_state
from backend.api.routes_analytics import router as analytics_router
from backend.api.routes_chat import router as chat_router
from backend.api.routes_ml import router as ml_router
from backend.api.routes_predictions import router as predictions_router
from backend.api.routes_questions import router as questions_router
from backend.api.routes_chapters import router as chapters_router
from backend.api.routes_profile import router as profile_router
from backend.api.routes_notifications import router as notifications_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    initialize_mongo_state(app)
    initialize_app_state(app)
    yield
    close_mongo_state(app)


app = FastAPI(
    title="NEET Dost API",
    version="0.1.0",
    description="Analytics and ML API for NEET PYQ chapter/topic analysis.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root() -> dict:
    return {
        "name": "NEET Dost API",
        "status": "ok",
        "docs": "/docs",
        "endpoints": [
            "/api/analytics",
            "/api/predictions",
            "/api/questions",
            "/api/ml",
            "/api/chat",
            "/api/chapters",
            "/api/profile",
            "/api/notifications",
        ],
    }


@app.get("/health")
def health() -> dict:
    return {"status": "healthy"}


app.include_router(analytics_router)
app.include_router(predictions_router)
app.include_router(questions_router)
app.include_router(ml_router)
app.include_router(chat_router)
app.include_router(chapters_router)
app.include_router(profile_router)
app.include_router(notifications_router)
