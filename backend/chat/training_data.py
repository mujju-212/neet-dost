"""Training examples for the lightweight NEET Dost chat intent classifier."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class IntentExample:
    intent: str
    text: str


INTENT_DESCRIPTIONS: dict[str, str] = {
    "weightage_chapter": "Question frequency or weightage for a chapter.",
    "weightage_subject": "Overall chapter/topic distribution for a subject.",
    "trend_chapter": "Trend direction for a chapter over time.",
    "trend_hot": "Top rising or falling chapters/topics.",
    "prediction_next": "Likely future questions, chapters, or topics.",
    "difficulty_chapter": "Difficulty pattern for a chapter or subject.",
    "gap_overdue": "Overdue chapters or topics missing recently.",
    "repetition_check": "Repeated or similar questions.",
    "question_count": "Count of questions by year, subject, chapter, or topic.",
    "compare": "Comparison between subjects, chapters, or years.",
}


TRAINING_EXAMPLES: list[IntentExample] = [
    IntentExample("weightage_chapter", "how many questions came from equilibrium"),
    IntentExample("weightage_chapter", "what is the weightage of optics"),
    IntentExample("weightage_chapter", "tell me chapter wise count for organic chemistry"),
    IntentExample("weightage_chapter", "how often is current electricity asked"),
    IntentExample("weightage_chapter", "questions from human reproduction"),
    IntentExample("weightage_subject", "give me physics weightage breakdown"),
    IntentExample("weightage_subject", "show biology chapter weightage"),
    IntentExample("weightage_subject", "subject wise distribution for chemistry"),
    IntentExample("weightage_subject", "which chapters carry more weight in physics"),
    IntentExample("weightage_subject", "overall weightage for botany topics"),
    IntentExample("trend_chapter", "is optics increasing in recent years"),
    IntentExample("trend_chapter", "show me the trend for equilibrium"),
    IntentExample("trend_chapter", "is electrostatics going down"),
    IntentExample("trend_chapter", "how has genetics changed over the years"),
    IntentExample("trend_chapter", "trend of current electricity"),
    IntentExample("trend_hot", "what are the hot topics right now"),
    IntentExample("trend_hot", "top rising chapters in neet"),
    IntentExample("trend_hot", "which topics are getting colder"),
    IntentExample("trend_hot", "show me declining topics"),
    IntentExample("trend_hot", "what chapters are trending"),
    IntentExample("prediction_next", "what will come in neet 2026"),
    IntentExample("prediction_next", "predict the most important chapters next year"),
    IntentExample("prediction_next", "which topics are likely to appear"),
    IntentExample("prediction_next", "neet prediction for physics"),
    IntentExample("prediction_next", "future expected chapters"),
    IntentExample("difficulty_chapter", "how hard is organic chemistry"),
    IntentExample("difficulty_chapter", "difficulty of rotational motion"),
    IntentExample("difficulty_chapter", "which chapter is harder in physics"),
    IntentExample("difficulty_chapter", "show difficulty distribution for botany"),
    IntentExample("difficulty_chapter", "hardness of equilibrium questions"),
    IntentExample("gap_overdue", "which chapters are overdue"),
    IntentExample("gap_overdue", "topics not asked recently"),
    IntentExample("gap_overdue", "what is missing for many years"),
    IntentExample("gap_overdue", "show overdue chapters in chemistry"),
    IntentExample("gap_overdue", "which areas have a gap"),
    IntentExample("repetition_check", "is this question repeated"),
    IntentExample("repetition_check", "show repeated questions"),
    IntentExample("repetition_check", "find similar questions for this one"),
    IntentExample("repetition_check", "which questions repeat across years"),
    IntentExample("repetition_check", "check repetition in biology"),
    IntentExample("question_count", "how many questions were asked in 2023"),
    IntentExample("question_count", "count chemistry questions"),
    IntentExample("question_count", "number of questions from optics"),
    IntentExample("question_count", "how many botany questions are there"),
    IntentExample("question_count", "question count in 2024 physics"),
    IntentExample("compare", "compare physics and chemistry"),
    IntentExample("compare", "compare botany vs zoology"),
    IntentExample("compare", "difference between equilibrium and thermodynamics"),
    IntentExample("compare", "which subject has more hard questions"),
    IntentExample("compare", "compare years 2023 and 2024"),
]


def get_training_examples() -> list[IntentExample]:
    return list(TRAINING_EXAMPLES)
