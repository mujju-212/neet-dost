"""Map chat intents and extracted entities to dataset-backed answers."""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any

import pandas as pd

from backend.chat.entity_extractor import EntityExtractor
from backend.chat.intent_classifier import IntentClassifier


class ChatAssistant:
    """Phase 6 chat assistant powered by lightweight local ML + analytics."""

    def __init__(self, df: pd.DataFrame) -> None:
        self.intent_classifier = IntentClassifier()
        self.entity_extractor = EntityExtractor(df)

    @staticmethod
    def _records_frame(items: list[dict[str, Any]]) -> pd.DataFrame:
        if not items:
            return pd.DataFrame()
        return pd.DataFrame(items)

    @staticmethod
    def _contains(df: pd.DataFrame, column: str, value: str | None) -> pd.DataFrame:
        if not value or column not in df.columns:
            return df
        mask = df[column].fillna("").astype(str).str.lower() == value.lower()
        exact = df[mask]
        if not exact.empty:
            return exact.reset_index(drop=True)
        partial = df[
            df[column].fillna("").astype(str).str.lower().str.contains(value.lower(), regex=False)
        ]
        return partial.reset_index(drop=True)

    def respond(self, message: str, state: Any) -> dict[str, Any]:
        intent_result = self.intent_classifier.predict(message)
        entities = self.entity_extractor.extract(message)

        executor = getattr(self, f"_intent_{intent_result['intent']}", self._intent_fallback)
        payload = executor(
            message=message,
            entities=entities,
            state=state,
            intent_result=intent_result,
        )
        payload["intent"] = intent_result
        payload["entities"] = entities
        return payload

    def _intent_weightage_chapter(
        self,
        *,
        message: str,
        entities: dict[str, Any],
        state: Any,
        intent_result: dict[str, Any],
    ) -> dict[str, Any]:
        frame = self._records_frame(state.analytics["weightage"]["chapter_weightage"])
        frame = self._contains(frame, "Subject", entities.get("subject"))
        frame = self._contains(frame, "Chapter_Name", entities.get("chapter"))

        if not frame.empty:
            row = frame.sort_values("Count", ascending=False).iloc[0]
            response = (
                f"{row['Chapter_Name']} in {row['Subject']} has appeared {int(row['Count'])} times "
                f"({float(row['Percentage']):.2f}% of that subject), averaging "
                f"{float(row['Avg_Per_Year']):.2f} questions per year with priority rank "
                f"{int(row['Priority_Rank'])}."
            )
            return {"response": response, "data": row.to_dict()}

        if entities.get("subject"):
            subject_frame = self._contains(
                self._records_frame(state.analytics["weightage"]["chapter_weightage"]),
                "Subject",
                entities["subject"],
            ).head(5)
            if not subject_frame.empty:
                top = ", ".join(
                    f"{row.Chapter_Name} ({int(row.Count)})"
                    for row in subject_frame.itertuples()
                )
                return {
                    "response": f"Top weighted chapters in {entities['subject']} are: {top}.",
                    "data": {"subject": entities["subject"], "top_chapters": subject_frame.to_dict(orient="records")},
                }

        return self._intent_question_count(
            message=message,
            entities=entities,
            state=state,
            intent_result=intent_result,
        )

    def _intent_weightage_subject(
        self,
        *,
        message: str,
        entities: dict[str, Any],
        state: Any,
        intent_result: dict[str, Any],
    ) -> dict[str, Any]:
        frame = self._records_frame(state.analytics["weightage"]["chapter_weightage"])
        if entities.get("subject"):
            subject_frame = self._contains(frame, "Subject", entities["subject"]).head(5)
            if subject_frame.empty:
                return self._intent_fallback(message=message, entities=entities, state=state, intent_result=intent_result)
            top = ", ".join(
                f"{row.Chapter_Name} ({int(row.Count)})"
                for row in subject_frame.itertuples()
            )
            return {
                "response": f"{entities['subject']} weightage is led by: {top}.",
                "data": {"subject": entities["subject"], "items": subject_frame.to_dict(orient="records")},
            }

        subject_summary = (
            state.df.groupby("Subject")["Question_ID"]
            .count()
            .sort_values(ascending=False)
            .reset_index(name="Total_Questions")
        )
        top = ", ".join(
            f"{row.Subject} ({int(row.Total_Questions)})"
            for row in subject_summary.itertuples()
        )
        return {
            "response": f"Overall subject distribution is: {top}.",
            "data": {"items": subject_summary.to_dict(orient="records")},
        }

    def _intent_trend_chapter(
        self,
        *,
        message: str,
        entities: dict[str, Any],
        state: Any,
        intent_result: dict[str, Any],
    ) -> dict[str, Any]:
        frame = self._records_frame(state.analytics["trends"]["chapter_trends"])
        frame = self._contains(frame, "Subject", entities.get("subject"))
        frame = self._contains(frame, "Chapter_Name", entities.get("chapter"))

        if frame.empty:
            return self._intent_trend_hot(message=message, entities=entities, state=state, intent_result=intent_result)

        row = frame.sort_values("Slope", ascending=False).iloc[0]
        response = (
            f"{row['Chapter_Name']} in {row['Subject']} is {str(row['Direction']).lower()} "
            f"with slope {float(row['Slope']):.3f}, momentum {row['Recent_Momentum']}, "
            f"and {int(row['Total_Questions'])} total questions."
        )
        return {"response": response, "data": row.to_dict()}

    def _intent_trend_hot(
        self,
        *,
        message: str,
        entities: dict[str, Any],
        state: Any,
        intent_result: dict[str, Any],
    ) -> dict[str, Any]:
        frame = self._records_frame(state.analytics["trends"]["chapter_trends"])
        frame = self._contains(frame, "Subject", entities.get("subject"))
        wants_cold = any(keyword in message.lower() for keyword in ["cold", "falling", "declining", "down"])
        ranked = frame.sort_values("Slope", ascending=wants_cold).head(5)

        if ranked.empty:
            return self._intent_fallback(message=message, entities=entities, state=state, intent_result=intent_result)

        summary = ", ".join(
            f"{row.Chapter_Name} ({row.Direction}, slope {float(row.Slope):.3f})"
            for row in ranked.itertuples()
        )
        label = "cold" if wants_cold else "hot"
        subject_prefix = f" in {entities['subject']}" if entities.get("subject") else ""
        return {
            "response": f"Top {label} chapters{subject_prefix}: {summary}.",
            "data": {"items": ranked.to_dict(orient="records"), "mode": label},
        }

    def _intent_prediction_next(
        self,
        *,
        message: str,
        entities: dict[str, Any],
        state: Any,
        intent_result: dict[str, Any],
    ) -> dict[str, Any]:
        wants_topic = entities.get("topic") is not None or "topic" in message.lower()
        key = "topic_predictions" if wants_topic else "chapter_predictions"
        frame = self._records_frame(state.predictions[key])
        frame = self._contains(frame, "Subject", entities.get("subject"))
        frame = self._contains(frame, "Chapter_Name", entities.get("chapter"))
        frame = self._contains(frame, "Topic_Name", entities.get("topic"))
        ranked = frame.sort_values("Prediction_Score", ascending=False).head(5)

        if ranked.empty:
            return self._intent_fallback(message=message, entities=entities, state=state, intent_result=intent_result)

        if wants_topic:
            summary = ", ".join(
                f"{row.Topic_Name} in {row.Chapter_Name} ({float(row.Prediction_Score):.3f})"
                for row in ranked.itertuples()
            )
            response = f"Top predicted topics are: {summary}."
        else:
            summary = ", ".join(
                f"{row.Chapter_Name} ({float(row.Prediction_Score):.3f}, {row.Confidence})"
                for row in ranked.itertuples()
            )
            response = f"Top predicted chapters are: {summary}."
        return {"response": response, "data": {"items": ranked.to_dict(orient="records"), "level": key}}

    def _intent_difficulty_chapter(
        self,
        *,
        message: str,
        entities: dict[str, Any],
        state: Any,
        intent_result: dict[str, Any],
    ) -> dict[str, Any]:
        frame = state.df.copy()
        if entities.get("subject"):
            frame = self._contains(frame, "Subject", entities["subject"])
        if entities.get("chapter"):
            frame = self._contains(frame, "Chapter_Name", entities["chapter"])

        if frame.empty:
            return self._intent_fallback(message=message, entities=entities, state=state, intent_result=intent_result)

        distribution = (
            frame.groupby("Difficulty_Level")["Question_ID"]
            .count()
            .sort_values(ascending=False)
            .reset_index(name="Count")
        )
        top_level = distribution.iloc[0]
        scope = entities.get("chapter") or entities.get("subject") or "the selected scope"
        summary = ", ".join(
            f"{row.Difficulty_Level} ({int(row.Count)})"
            for row in distribution.itertuples()
        )
        response = f"Difficulty distribution for {scope} is {summary}. Most common level is {top_level['Difficulty_Level']}."
        return {"response": response, "data": {"distribution": distribution.to_dict(orient="records")}}

    def _intent_gap_overdue(
        self,
        *,
        message: str,
        entities: dict[str, Any],
        state: Any,
        intent_result: dict[str, Any],
    ) -> dict[str, Any]:
        frame = self._records_frame(state.analytics["gaps"]["chapter_gaps"])
        frame = frame[frame["is_overdue"] == True].reset_index(drop=True)
        frame = self._contains(frame, "Subject", entities.get("subject"))
        frame = self._contains(frame, "Chapter_Name", entities.get("chapter"))
        ranked = frame.sort_values("overdue_score", ascending=False).head(5)

        if ranked.empty:
            return {
                "response": "I did not find any overdue chapters for that filter.",
                "data": {"items": []},
            }

        summary = ", ".join(
            f"{row.Chapter_Name} ({int(row.years_since_last)} years since last, score {float(row.overdue_score):.2f})"
            for row in ranked.itertuples()
        )
        return {
            "response": f"Most overdue chapters are: {summary}.",
            "data": {"items": ranked.to_dict(orient="records")},
        }

    def _intent_repetition_check(
        self,
        *,
        message: str,
        entities: dict[str, Any],
        state: Any,
        intent_result: dict[str, Any],
    ) -> dict[str, Any]:
        repetition_model = state.models.get("repetition")
        question_id = entities.get("question_id")
        if repetition_model is not None and question_id:
            matches = repetition_model.find_similar_questions(question_id, top_k=5)
            if matches:
                summary = ", ".join(
                    f"{item['question_id']} ({item['similarity']:.2f})"
                    for item in matches
                )
                return {
                    "response": f"Closest repeated/similar questions for {question_id} are: {summary}.",
                    "data": {"question_id": question_id, "items": matches},
                }

        clusters = state.repetition_clusters
        if entities.get("subject"):
            clusters = [cluster for cluster in clusters if cluster["subject"].lower() == entities["subject"].lower()]
        if entities.get("chapter"):
            clusters = [
                cluster for cluster in clusters
                if entities["chapter"] in cluster.get("chapter_names", [])
            ]
        top_clusters = sorted(
            clusters,
            key=lambda item: (item.get("max_similarity", 0), item.get("size", 0)),
            reverse=True,
        )[:5]

        if not top_clusters:
            return {
                "response": "I could not find repeated-question clusters for that filter.",
                "data": {"items": []},
            }

        summary = ", ".join(
            f"{cluster['subject']}:{cluster['representative_question_id']} ({cluster['size']} questions, max {cluster['max_similarity']:.2f})"
            for cluster in top_clusters
        )
        return {
            "response": f"Top repetition clusters are: {summary}.",
            "data": {"items": top_clusters},
        }

    def _intent_question_count(
        self,
        *,
        message: str,
        entities: dict[str, Any],
        state: Any,
        intent_result: dict[str, Any],
    ) -> dict[str, Any]:
        frame = state.df.copy()
        if entities.get("subject"):
            frame = self._contains(frame, "Subject", entities["subject"])
        if entities.get("chapter"):
            frame = self._contains(frame, "Chapter_Name", entities["chapter"])
        if entities.get("topic"):
            frame = self._contains(frame, "Topic_Name", entities["topic"])
        if entities.get("year") is not None:
            frame = frame[frame["Year"] == entities["year"]].reset_index(drop=True)

        count = int(len(frame))
        filters = []
        if entities.get("subject"):
            filters.append(entities["subject"])
        if entities.get("chapter"):
            filters.append(entities["chapter"])
        if entities.get("topic"):
            filters.append(entities["topic"])
        if entities.get("year") is not None:
            filters.append(str(entities["year"]))
        scope = ", ".join(filters) if filters else "the full dataset"
        return {
            "response": f"There are {count} questions in {scope}.",
            "data": {"count": count, "scope": scope},
        }

    def _intent_compare(
        self,
        *,
        message: str,
        entities: dict[str, Any],
        state: Any,
        intent_result: dict[str, Any],
    ) -> dict[str, Any]:
        compare_targets = entities.get("compare_targets", [])
        if len(compare_targets) >= 2:
            frame = state.df.copy()
            subject_mask = frame["Subject"].isin(compare_targets)
            chapter_mask = frame["Chapter_Name"].isin(compare_targets)

            if subject_mask.any():
                compared = (
                    frame[subject_mask]
                    .groupby("Subject")
                    .agg(
                        total_questions=("Question_ID", "count"),
                        avg_difficulty=("Difficulty_Score", "mean"),
                        unique_chapters=("Chapter_Name", "nunique"),
                    )
                    .reset_index()
                )
                summary = ", ".join(
                    f"{row.Subject}: {int(row.total_questions)} questions, avg difficulty {float(row.avg_difficulty):.2f}, {int(row.unique_chapters)} chapters"
                    for row in compared.itertuples()
                )
                return {
                    "response": f"Comparison summary: {summary}.",
                    "data": {"items": compared.to_dict(orient="records")},
                }

            if chapter_mask.any():
                compared = (
                    frame[chapter_mask]
                    .groupby("Chapter_Name")
                    .agg(
                        total_questions=("Question_ID", "count"),
                        avg_difficulty=("Difficulty_Score", "mean"),
                        last_year=("Year", "max"),
                    )
                    .reset_index()
                )
                summary = ", ".join(
                    f"{row.Chapter_Name}: {int(row.total_questions)} questions, avg difficulty {float(row.avg_difficulty):.2f}, last seen {int(row.last_year)}"
                    for row in compared.itertuples()
                )
                return {
                    "response": f"Comparison summary: {summary}.",
                    "data": {"items": compared.to_dict(orient="records")},
                }

        return self._intent_fallback(message=message, entities=entities, state=state, intent_result=intent_result)

    def _intent_fallback(
        self,
        *,
        message: str,
        entities: dict[str, Any],
        state: Any,
        intent_result: dict[str, Any],
    ) -> dict[str, Any]:
        latest_year = int(state.df["Year"].max())
        total_questions = int(len(state.df))
        subjects = sorted(state.df["Subject"].dropna().astype(str).unique().tolist())
        response = (
            "I can answer weightage, trends, predictions, difficulty, overdue gaps, repetition, "
            f"question counts, and comparisons. Current dataset has {total_questions} questions "
            f"across {', '.join(subjects)} up to {latest_year}."
        )
        return {
            "response": response,
            "data": {
                "supported_intents": sorted(self.intent_classifier.pipeline.classes_.tolist()),
                "dataset_summary": {
                    "total_questions": total_questions,
                    "latest_year": latest_year,
                    "subjects": subjects,
                },
            },
        }
