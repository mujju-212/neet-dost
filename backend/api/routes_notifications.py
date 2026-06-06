"""Notification feed endpoints powered by analytics insights."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Request

from backend.api.dependencies import get_app_state, get_seeded_db


router = APIRouter(prefix="/api/notifications", tags=["notifications"])


def _format_time(dt: datetime) -> str:
    local = dt.astimezone(timezone.utc)
    return local.strftime("%b %d, %I:%M %p")


def _subject_tone(subject: str) -> str:
    return "#EEF8C7" if subject == "Biology" else "#F1EEFF" if subject == "Chemistry" else "#DDE8FF"


def _build_notification(
    item_id: str,
    title: str,
    description: str,
    icon: str,
    tone: str,
    timestamp: datetime,
    unread: bool = True,
) -> dict:
    return {
        "id": item_id,
        "title": title,
        "description": description,
        "time": _format_time(timestamp),
        "icon": icon,
        "tone": tone,
        "unread": unread,
    }


@router.get("")
def get_notifications(request: Request) -> dict:
    now = datetime.now(timezone.utc)
    db = get_seeded_db(request)
    items: list[dict] = []

    if db is not None:
        overdue = list(
            db.chapters.find({"gap.is_overdue": True}, {"_id": 0})
            .sort("gap.overdue_score", -1)
            .limit(2)
        )
        hot = list(
            db.chapters.find({"trend.direction": "Rising"}, {"_id": 0})
            .sort("trend.slope", -1)
            .limit(2)
        )
        predictions = list(
            db.chapters.find({}, {"_id": 0})
            .sort("prediction.rank", 1)
            .limit(1)
        )

        for index, doc in enumerate(overdue):
            years_missing = doc.get("gap", {}).get("years_since_last")
            items.append(
                _build_notification(
                    f"overdue-{index}",
                    f"Gap alert: {doc.get('chapter_name')} overdue",
                    f"Missing for {years_missing} years. High chance to reappear.",
                    "clock-alert-outline",
                    "#FFF2E9",
                    now - timedelta(hours=index + 1),
                )
            )

        for index, doc in enumerate(hot):
            slope = doc.get("trend", {}).get("slope", 0)
            items.append(
                _build_notification(
                    f"hot-{index}",
                    f"Hot topic rising: {doc.get('chapter_name')}",
                    f"Trend slope up by {slope:.2f} in recent years.",
                    "trending-up",
                    _subject_tone(doc.get("subject")),
                    now - timedelta(hours=index + 4),
                )
            )

        for index, doc in enumerate(predictions):
            confidence = doc.get("prediction", {}).get("confidence", "Medium")
            items.append(
                _build_notification(
                    f"prediction-{index}",
                    f"New prediction: {doc.get('chapter_name')}",
                    f"{doc.get('subject')} confidence now {confidence}.",
                    "star-four-points-outline",
                    "#F0F7D6",
                    now - timedelta(hours=8),
                    unread=False,
                )
            )

        return {"items": items}

    state = get_app_state(request)
    overdue = state.analytics["gaps"]["overdue_chapters"][:2]
    hot = state.analytics["trends"]["hot_topics"][:2]
    predictions = state.predictions["chapter_predictions"][:1]

    for index, doc in enumerate(overdue):
        items.append(
            _build_notification(
                f"overdue-{index}",
                f"Gap alert: {doc['Chapter_Name']} overdue",
                f"Missing for {doc.get('years_since_last')} years. High chance to reappear.",
                "clock-alert-outline",
                "#FFF2E9",
                now - timedelta(hours=index + 1),
            )
        )

    for index, doc in enumerate(hot):
        items.append(
            _build_notification(
                f"hot-{index}",
                f"Hot topic rising: {doc['Chapter_Name']}",
                f"Trend slope up by {doc.get('Slope', 0):.2f} in recent years.",
                "trending-up",
                _subject_tone(doc.get("Subject")),
                now - timedelta(hours=index + 4),
            )
        )

    for index, doc in enumerate(predictions):
        items.append(
            _build_notification(
                f"prediction-{index}",
                f"New prediction: {doc['Chapter_Name']}",
                f"{doc.get('Subject')} confidence now {doc.get('Confidence', 'Medium') }.",
                "star-four-points-outline",
                "#F0F7D6",
                now - timedelta(hours=8),
                unread=False,
            )
        )

    return {"items": items}
