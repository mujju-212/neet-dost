"""Chat endpoint backed by the local intent + entity + analytics assistant."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from datetime import datetime, timezone

from backend.api.dependencies import get_app_state, get_db


router = APIRouter(prefix="/api/chat", tags=["chat"])


class ChatRequest(BaseModel):
    message: str


@router.post("")
def chat(payload: ChatRequest, request: Request) -> dict:
    state = get_app_state(request)
    assistant = getattr(state, "chat_assistant", None)
    if assistant is None:
        raise HTTPException(status_code=503, detail="Chat assistant is not initialized.")

    result = assistant.respond(payload.message, state)
    response = {
        "response": result["response"],
        "intent": result["intent"],
        "entities": result["entities"],
        "data": result["data"],
    }
    db = get_db(request)
    if db is not None:
        db.chat_logs.insert_one({
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "user_message": payload.message,
            "detected_intent": result.get("intent"),
            "confidence": result.get("confidence"),
            "entities": result.get("entities", {}),
            "response_summary": result.get("response"),
            "session_id": None,
        })
    return response
