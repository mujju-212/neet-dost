"""Extract subject, chapter, topic, year, and question identifiers from chat text."""

from __future__ import annotations

import re
from difflib import get_close_matches
from typing import Any

import pandas as pd


def _normalize(value: Any) -> str:
    text = "" if value is None else str(value)
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


class EntityExtractor:
    """Keyword and fuzzy entity extraction over the in-memory dataset."""

    def __init__(self, df: pd.DataFrame) -> None:
        self.df = df.copy()
        self.subject_aliases = self._build_subject_aliases()
        self.chapters = self._sorted_unique("Chapter_Name")
        self.topics = self._sorted_unique("Topic_Name")

    def _sorted_unique(self, column: str) -> list[str]:
        if column not in self.df:
            return []
        values = (
            self.df[column]
            .dropna()
            .astype(str)
            .map(str.strip)
            .loc[lambda series: series != ""]
            .unique()
            .tolist()
        )
        return sorted(values, key=lambda item: (len(item), item.lower()), reverse=True)

    def _build_subject_aliases(self) -> dict[str, str]:
        aliases: dict[str, str] = {}
        subjects = self.df.get("Subject", pd.Series(dtype="object")).dropna().astype(str).unique().tolist()
        for subject in subjects:
            aliases[_normalize(subject)] = subject

        if "Sub_Subject" in self.df.columns:
            for sub_subject in self.df["Sub_Subject"].dropna().astype(str).unique():
                normalized = _normalize(sub_subject)
                if normalized in {"botany", "zoology"}:
                    aliases[normalized] = "Biology"
                elif normalized:
                    aliases[normalized] = str(sub_subject)

        aliases["bio"] = "Biology"
        aliases["chem"] = "Chemistry"
        aliases["phy"] = "Physics"
        return aliases

    def _match_named_entity(self, message: str, values: list[str]) -> str | None:
        normalized_message = _normalize(message)
        direct_matches = [
            value for value in values
            if _normalize(value) and _normalize(value) in normalized_message
        ]
        if direct_matches:
            return max(direct_matches, key=len)

        tokens = normalized_message.split()
        phrase_candidates: list[str] = []
        for size in range(min(6, len(tokens)), 0, -1):
            for start in range(0, len(tokens) - size + 1):
                phrase_candidates.append(" ".join(tokens[start:start + size]))

        normalized_lookup = {_normalize(value): value for value in values if _normalize(value)}
        for phrase in phrase_candidates:
            matches = get_close_matches(phrase, list(normalized_lookup), n=1, cutoff=0.88)
            if matches:
                return normalized_lookup[matches[0]]
        return None

    def extract(self, message: str) -> dict[str, Any]:
        normalized_message = _normalize(message)
        entities: dict[str, Any] = {
            "subject": None,
            "chapter": None,
            "topic": None,
            "year": None,
            "question_id": None,
            "comparison_subjects": [],
        }

        years = re.findall(r"\b(20\d{2})\b", message)
        if years:
            entities["year"] = int(years[0])

        question_match = re.search(r"\bQ[_\-]?\d{4}[_\-][A-Z]+[_\-]\d+\b", message, re.IGNORECASE)
        if question_match:
            entities["question_id"] = question_match.group(0).replace("-", "_").upper()

        subject_matches: list[str] = []
        for alias, canonical in self.subject_aliases.items():
            if alias and alias in normalized_message and canonical not in subject_matches:
                subject_matches.append(canonical)

        if subject_matches:
            entities["subject"] = subject_matches[0]
            if len(subject_matches) > 1:
                entities["comparison_subjects"] = subject_matches[:2]

        chapter = self._match_named_entity(message, self.chapters)
        if chapter:
            entities["chapter"] = chapter

        topic = self._match_named_entity(message, self.topics)
        if topic:
            entities["topic"] = topic

        compare_targets = []
        if "compare" in normalized_message or "vs" in normalized_message:
            for value in self.chapters:
                if _normalize(value) in normalized_message:
                    compare_targets.append(value)
                if len(compare_targets) == 2:
                    break
            if len(compare_targets) < 2:
                compare_targets = subject_matches[:2]

        if compare_targets:
            entities["compare_targets"] = compare_targets[:2]
        else:
            entities["compare_targets"] = []

        return entities
