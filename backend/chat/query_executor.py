"""Map chat intents and extracted entities to dataset-backed answers.

Responses are formatted in a mentor-friendly, conversational tone — not raw data dumps.
"""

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
        # Strip mode prefix if present (e.g., "[mentor] ...")
        clean_message = message
        mode = "mentor"
        if message.startswith("[") and "]" in message:
            bracket_end = message.index("]")
            mode = message[1:bracket_end].strip().lower()
            clean_message = message[bracket_end + 1:].strip()

        intent_result = self.intent_classifier.predict(clean_message)
        entities = self.entity_extractor.extract(clean_message)

        executor = getattr(self, f"_intent_{intent_result['intent']}", self._intent_fallback)
        payload = executor(
            message=clean_message,
            entities=entities,
            state=state,
            intent_result=intent_result,
            mode=mode,
        )
        payload["intent"] = intent_result
        payload["entities"] = entities
        return payload

    # ──────────────────────────────────────────────
    # Formatting helpers
    # ──────────────────────────────────────────────
    @staticmethod
    def _fmt_chapter_list(rows, show_score: bool = False) -> str:
        """Format chapter rows as a nice numbered list."""
        lines = []
        for i, row in enumerate(rows.itertuples(), 1):
            name = getattr(row, "Chapter_Name", "Unknown")
            subj = getattr(row, "Subject", "")
            extra = ""
            if show_score:
                score = getattr(row, "Prediction_Score", 0)
                conf = getattr(row, "Confidence", "")
                extra = f" — {conf} confidence ({score:.0%})"
            count = getattr(row, "Count", getattr(row, "Total_Questions", 0))
            lines.append(f"  {i}. **{name}** ({subj}, {int(count)} Qs){extra}")
        return "\n".join(lines)

    @staticmethod
    def _mentor_wrap(response: str, mode: str) -> str:
        """Add mentor-style framing based on the chat mode."""
        if mode == "study":
            return response + "\n\n📚 *Focus on understanding concepts over rote memorization.*"
        if mode == "analytics":
            return response
        # mentor mode — add encouragement
        return response + "\n\n💪 *Stay consistent — you've got this!*"

    # ──────────────────────────────────────────────
    # Intent handlers
    # ──────────────────────────────────────────────
    def _intent_weightage_chapter(
        self, *, message: str, entities: dict, state: Any, intent_result: dict, mode: str = "mentor",
    ) -> dict[str, Any]:
        frame = self._records_frame(state.analytics["weightage"]["chapter_weightage"])
        frame = self._contains(frame, "Subject", entities.get("subject"))
        frame = self._contains(frame, "Chapter_Name", entities.get("chapter"))

        if not frame.empty:
            row = frame.sort_values("Count", ascending=False).iloc[0]
            response = (
                f"📖 **{row['Chapter_Name']}** ({row['Subject']})\n\n"
                f"This chapter has appeared **{int(row['Count'])} times** in NEET, "
                f"making up **{float(row['Percentage']):.1f}%** of {row['Subject']} questions. "
                f"On average, you can expect **{float(row['Avg_Per_Year']):.1f} questions per year**.\n\n"
                f"🎯 Priority Rank: **#{int(row['Priority_Rank'])}** — "
                f"{'This is a must-prepare chapter!' if int(row['Priority_Rank']) <= 5 else 'Worth solid preparation.'}"
            )
            return {"response": self._mentor_wrap(response, mode), "data": row.to_dict()}

        if entities.get("subject"):
            subject_frame = self._contains(
                self._records_frame(state.analytics["weightage"]["chapter_weightage"]),
                "Subject", entities["subject"],
            ).head(5)
            if not subject_frame.empty:
                listing = self._fmt_chapter_list(subject_frame)
                response = (
                    f"📊 **Top Weighted Chapters in {entities['subject']}**\n\n"
                    f"{listing}\n\n"
                    f"These chapters have historically carried the most marks. "
                    f"Make sure you cover them thoroughly!"
                )
                return {"response": self._mentor_wrap(response, mode), "data": {"subject": entities["subject"]}}

        return self._intent_question_count(message=message, entities=entities, state=state, intent_result=intent_result, mode=mode)

    def _intent_weightage_subject(
        self, *, message: str, entities: dict, state: Any, intent_result: dict, mode: str = "mentor",
    ) -> dict[str, Any]:
        frame = self._records_frame(state.analytics["weightage"]["chapter_weightage"])
        if entities.get("subject"):
            subject_frame = self._contains(frame, "Subject", entities["subject"]).head(5)
            if subject_frame.empty:
                return self._intent_fallback(message=message, entities=entities, state=state, intent_result=intent_result, mode=mode)
            listing = self._fmt_chapter_list(subject_frame)
            response = (
                f"📊 **{entities['subject']} — Top Weighted Chapters**\n\n"
                f"{listing}\n\n"
                f"Focus your energy on these — they've consistently carried high marks in NEET!"
            )
            return {"response": self._mentor_wrap(response, mode), "data": {"subject": entities["subject"]}}

        subject_summary = (
            state.df.groupby("Subject")["Question_ID"]
            .count()
            .sort_values(ascending=False)
            .reset_index(name="Total_Questions")
        )
        lines = "\n".join(
            f"  • **{row.Subject}**: {int(row.Total_Questions)} questions"
            for row in subject_summary.itertuples()
        )
        response = f"📋 **Subject Distribution in NEET**\n\n{lines}\n\nBiology typically has the highest share — prepare accordingly!"
        return {"response": self._mentor_wrap(response, mode), "data": {}}

    def _intent_trend_chapter(
        self, *, message: str, entities: dict, state: Any, intent_result: dict, mode: str = "mentor",
    ) -> dict[str, Any]:
        frame = self._records_frame(state.analytics["trends"]["chapter_trends"])
        frame = self._contains(frame, "Subject", entities.get("subject"))
        frame = self._contains(frame, "Chapter_Name", entities.get("chapter"))

        if frame.empty:
            return self._intent_trend_hot(message=message, entities=entities, state=state, intent_result=intent_result, mode=mode)

        row = frame.sort_values("Slope", ascending=False).iloc[0]
        direction = str(row['Direction']).lower()
        emoji = "📈" if direction == "rising" else "📉" if direction == "falling" else "➡️"
        response = (
            f"{emoji} **{row['Chapter_Name']}** ({row['Subject']})\n\n"
            f"Trend: **{row['Direction']}** with momentum: **{row['Recent_Momentum']}**\n"
            f"Total questions: **{int(row['Total_Questions'])}**\n\n"
            f"{'This chapter is gaining importance — prioritize it!' if direction == 'rising' else 'Monitor this chapter but dont skip it entirely.'}"
        )
        return {"response": self._mentor_wrap(response, mode), "data": row.to_dict()}

    def _intent_trend_hot(
        self, *, message: str, entities: dict, state: Any, intent_result: dict, mode: str = "mentor",
    ) -> dict[str, Any]:
        frame = self._records_frame(state.analytics["trends"]["chapter_trends"])
        frame = self._contains(frame, "Subject", entities.get("subject"))
        wants_cold = any(kw in message.lower() for kw in ["cold", "falling", "declining", "down"])
        ranked = frame.sort_values("Slope", ascending=wants_cold).head(5)

        if ranked.empty:
            return self._intent_fallback(message=message, entities=entities, state=state, intent_result=intent_result, mode=mode)

        label = "Declining" if wants_cold else "Trending"
        emoji = "📉" if wants_cold else "🔥"
        subject_prefix = f" in {entities['subject']}" if entities.get("subject") else ""
        lines = "\n".join(
            f"  {i}. **{row.Chapter_Name}** — {row.Direction}, momentum: {row.Recent_Momentum}"
            for i, row in enumerate(ranked.itertuples(), 1)
        )
        response = (
            f"{emoji} **{label} Chapters{subject_prefix}**\n\n"
            f"{lines}\n\n"
            f"{'Rising chapters are likely to appear in upcoming exams — give them extra attention!' if not wants_cold else 'These chapters are seeing fewer questions but dont ignore them completely.'}"
        )
        return {"response": self._mentor_wrap(response, mode), "data": {"mode": label}}

    def _intent_prediction_next(
        self, *, message: str, entities: dict, state: Any, intent_result: dict, mode: str = "mentor",
    ) -> dict[str, Any]:
        wants_topic = entities.get("topic") is not None or "topic" in message.lower()
        key = "topic_predictions" if wants_topic else "chapter_predictions"
        frame = self._records_frame(state.predictions[key])
        frame = self._contains(frame, "Subject", entities.get("subject"))
        frame = self._contains(frame, "Chapter_Name", entities.get("chapter"))
        frame = self._contains(frame, "Topic_Name", entities.get("topic"))
        ranked = frame.sort_values("Prediction_Score", ascending=False).head(5)

        if ranked.empty:
            return self._intent_fallback(message=message, entities=entities, state=state, intent_result=intent_result, mode=mode)

        subject_prefix = f" in {entities['subject']}" if entities.get("subject") else ""
        if wants_topic:
            lines = "\n".join(
                f"  {i}. **{row.Topic_Name}** ({row.Chapter_Name}) — Probability: {float(row.Prediction_Score):.0%}"
                for i, row in enumerate(ranked.itertuples(), 1)
            )
            response = f"🎯 **Most Likely Topics{subject_prefix}**\n\n{lines}"
        else:
            lines = []
            for i, row in enumerate(ranked.itertuples(), 1):
                conf = getattr(row, "Confidence_Score", getattr(row, "Confidence", ""))
                reasons = getattr(row, "Reasons", [])
                line = f"  {i}. **{row.Chapter_Name}** ({row.Subject}) — Confidence: **{conf}%**"
                if reasons and isinstance(reasons, list) and len(reasons) > 0:
                    line += f"\n     ↳ {reasons[0]}"
                lines.append(line)
            response = (
                f"🎯 **Top Predicted Chapters for NEET 2026{subject_prefix}**\n\n"
                + "\n".join(lines)
                + "\n\n"
                + "These chapters have the highest probability of appearing based on historical pattern analysis. "
                + "Start your revision with these!"
            )
        return {"response": self._mentor_wrap(response, mode), "data": {"level": key}}

    def _intent_difficulty_chapter(
        self, *, message: str, entities: dict, state: Any, intent_result: dict, mode: str = "mentor",
    ) -> dict[str, Any]:
        frame = state.df.copy()
        if entities.get("subject"):
            frame = self._contains(frame, "Subject", entities["subject"])
        if entities.get("chapter"):
            frame = self._contains(frame, "Chapter_Name", entities["chapter"])

        if frame.empty:
            return self._intent_fallback(message=message, entities=entities, state=state, intent_result=intent_result, mode=mode)

        distribution = (
            frame.groupby("Difficulty_Level")["Question_ID"]
            .count()
            .sort_values(ascending=False)
            .reset_index(name="Count")
        )
        scope = entities.get("chapter") or entities.get("subject") or "NEET overall"
        lines = "\n".join(
            f"  • **{row.Difficulty_Level}**: {int(row.Count)} questions"
            for row in distribution.itertuples()
        )
        top_level = distribution.iloc[0]["Difficulty_Level"]
        response = (
            f"📊 **Difficulty Breakdown — {scope}**\n\n"
            f"{lines}\n\n"
            f"Most questions are **{top_level}** level. "
            f"{'Focus on building strong conceptual clarity for medium-difficulty questions.' if top_level == 'Medium' else 'Practice regularly to handle this difficulty level.'}"
        )
        return {"response": self._mentor_wrap(response, mode), "data": {"distribution": distribution.to_dict(orient="records")}}

    def _intent_gap_overdue(
        self, *, message: str, entities: dict, state: Any, intent_result: dict, mode: str = "mentor",
    ) -> dict[str, Any]:
        frame = self._records_frame(state.analytics["gaps"]["chapter_gaps"])
        frame = frame[frame["is_overdue"] == True].reset_index(drop=True)
        frame = self._contains(frame, "Subject", entities.get("subject"))
        ranked = frame.sort_values("overdue_score", ascending=False).head(5)

        if ranked.empty:
            return {"response": "I didn't find any overdue chapters for that filter. All chapters seem to have appeared recently! ✅", "data": {}}

        lines = "\n".join(
            f"  {i}. **{row.Chapter_Name}** ({row.Subject}) — Last seen **{int(row.years_since_last)} years ago**"
            for i, row in enumerate(ranked.itertuples(), 1)
        )
        response = (
            f"⚠️ **Overdue Chapters — High Chance of Return**\n\n"
            f"{lines}\n\n"
            f"These chapters haven't appeared recently but have strong historical presence. "
            f"There's a good chance they'll return — don't skip them!"
        )
        return {"response": self._mentor_wrap(response, mode), "data": {}}

    def _intent_repetition_check(
        self, *, message: str, entities: dict, state: Any, intent_result: dict, mode: str = "mentor",
    ) -> dict[str, Any]:
        repetition_model = state.models.get("repetition")
        question_id = entities.get("question_id")
        if repetition_model is not None and question_id:
            matches = repetition_model.find_similar_questions(question_id, top_k=5)
            if matches:
                lines = "\n".join(
                    f"  {i}. {item['question_id']} (similarity: {item['similarity']:.0%})"
                    for i, item in enumerate(matches, 1)
                )
                response = f"🔄 **Similar Questions to {question_id}**\n\n{lines}\n\nNEET often repeats concepts — practice these similar questions!"
                return {"response": self._mentor_wrap(response, mode), "data": {"items": matches}}

        clusters = state.repetition_clusters
        if entities.get("subject"):
            clusters = [c for c in clusters if c["subject"].lower() == entities["subject"].lower()]
        top_clusters = sorted(clusters, key=lambda x: (x.get("max_similarity", 0), x.get("size", 0)), reverse=True)[:5]

        if not top_clusters:
            return {"response": "I couldn't find repeated-question clusters for that filter.", "data": {}}

        lines = "\n".join(
            f"  {i}. {c['subject']}: {c['size']} similar questions (max similarity: {c['max_similarity']:.0%})"
            for i, c in enumerate(top_clusters, 1)
        )
        response = f"🔄 **Top Repetition Clusters**\n\n{lines}\n\nRepeated questions are your easiest marks — master these patterns!"
        return {"response": self._mentor_wrap(response, mode), "data": {}}

    def _intent_question_count(
        self, *, message: str, entities: dict, state: Any, intent_result: dict, mode: str = "mentor",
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
            filters.append(f"**{entities['subject']}**")
        if entities.get("chapter"):
            filters.append(f"**{entities['chapter']}**")
        if entities.get("year") is not None:
            filters.append(f"year **{entities['year']}**")
        scope = ", ".join(filters) if filters else "the full NEET dataset"
        response = f"📋 There are **{count} questions** in {scope}."
        return {"response": self._mentor_wrap(response, mode), "data": {"count": count}}

    def _intent_compare(
        self, *, message: str, entities: dict, state: Any, intent_result: dict, mode: str = "mentor",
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
                    .agg(total_questions=("Question_ID", "count"), unique_chapters=("Chapter_Name", "nunique"))
                    .reset_index()
                )
                lines = "\n".join(
                    f"  • **{row.Subject}**: {int(row.total_questions)} Qs across {int(row.unique_chapters)} chapters"
                    for row in compared.itertuples()
                )
                response = f"⚖️ **Comparison**\n\n{lines}"
                return {"response": self._mentor_wrap(response, mode), "data": {}}

            if chapter_mask.any():
                compared = (
                    frame[chapter_mask]
                    .groupby("Chapter_Name")
                    .agg(total_questions=("Question_ID", "count"), last_year=("Year", "max"))
                    .reset_index()
                )
                lines = "\n".join(
                    f"  • **{row.Chapter_Name}**: {int(row.total_questions)} Qs, last seen {int(row.last_year)}"
                    for row in compared.itertuples()
                )
                response = f"⚖️ **Chapter Comparison**\n\n{lines}"
                return {"response": self._mentor_wrap(response, mode), "data": {}}

        return self._intent_fallback(message=message, entities=entities, state=state, intent_result=intent_result, mode=mode)

    def _intent_fallback(
        self, *, message: str, entities: dict, state: Any, intent_result: dict, mode: str = "mentor",
    ) -> dict[str, Any]:
        latest_year = int(state.df["Year"].max())
        total_questions = int(len(state.df))
        subjects = sorted(state.df["Subject"].dropna().astype(str).unique().tolist())

        response = (
            f"👋 I'm your NEET study companion! I have access to **{total_questions} questions** "
            f"across **{', '.join(subjects)}** up to **{latest_year}**.\n\n"
            f"Here's what I can help with:\n"
            f"  • 📊 **Chapter weightage** — \"Most important Biology chapters\"\n"
            f"  • 📈 **Trends** — \"What's trending in Physics?\"\n"
            f"  • 🎯 **Predictions** — \"What chapters will come in NEET 2026?\"\n"
            f"  • 📋 **Question counts** — \"How many Chemistry questions?\"\n"
            f"  • ⚠️ **Overdue chapters** — \"Which chapters are overdue?\"\n"
            f"  • 🔄 **Repeated patterns** — \"Show repeated question patterns\"\n"
            f"  • ⚖️ **Compare** — \"Compare Biology and Physics\"\n\n"
            f"Try asking one of these!"
        )
        return {"response": response, "data": {}}
