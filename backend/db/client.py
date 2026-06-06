"""MongoDB client lifecycle helpers."""

from __future__ import annotations

from collections.abc import Iterable

from pymongo import MongoClient
from pymongo.database import Database
from pymongo.errors import ServerSelectionTimeoutError

from backend.db.config import DB_NAME, MONGO_TIMEOUT_MS, MONGO_URI


SEED_REQUIRED_COLLECTIONS = (
    "questions",
    "chapters",
    "topics",
    "repetition_clusters",
    "analytics_cache",
    "predictions_meta",
)


def create_client() -> MongoClient:
    client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=MONGO_TIMEOUT_MS)
    client.admin.command("ping")
    return client


def initialize_mongo_state(app) -> None:
    if getattr(app.state, "mongo_db", None) is not None:
        return

    try:
        client = create_client()
    except ServerSelectionTimeoutError:
        return

    app.state.mongo_client = client
    app.state.mongo_db = client[DB_NAME]


def close_mongo_state(app) -> None:
    client = getattr(app.state, "mongo_client", None)
    if client is not None:
        client.close()
        app.state.mongo_client = None
        app.state.mongo_db = None


def get_mongo_db(app) -> Database | None:
    return getattr(app.state, "mongo_db", None)


def has_seed_data(
    db: Database | None,
    required_collections: Iterable[str] = SEED_REQUIRED_COLLECTIONS,
) -> bool:
    """Return True when Mongo contains the seeded read-model collections."""
    if db is None:
        return False

    try:
        existing = set(db.list_collection_names())
    except ServerSelectionTimeoutError:
        return False

    required = tuple(required_collections)
    if any(name not in existing for name in required):
        return False

    for name in required:
        if db[name].find_one({}, {"_id": 1}) is None:
            return False

    return True
