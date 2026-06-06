"""Small TF-IDF + Logistic Regression intent classifier for chat queries."""

from __future__ import annotations

from typing import Any

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from backend.chat.training_data import INTENT_DESCRIPTIONS, get_training_examples


class IntentClassifier:
    """Train on bundled examples and predict the closest chat intent."""

    def __init__(self) -> None:
        self.pipeline = Pipeline(
            steps=[
                ("tfidf", TfidfVectorizer(ngram_range=(1, 2), lowercase=True)),
                (
                    "clf",
                    LogisticRegression(
                        max_iter=1500,
                        random_state=42,
                    ),
                ),
            ]
        )
        self.intent_labels = sorted(INTENT_DESCRIPTIONS)
        self.is_trained = False
        self._train()

    def _train(self) -> None:
        examples = get_training_examples()
        texts = [item.text for item in examples]
        labels = [item.intent for item in examples]
        self.pipeline.fit(texts, labels)
        self.is_trained = True

    def predict(self, message: str) -> dict[str, Any]:
        if not self.is_trained:
            raise RuntimeError("Intent classifier is not trained.")

        probabilities = self.pipeline.predict_proba([message])[0]
        classes = list(self.pipeline.classes_)
        ranked = sorted(
            zip(classes, probabilities),
            key=lambda item: item[1],
            reverse=True,
        )
        intent, confidence = ranked[0]
        return {
            "intent": intent,
            "confidence": round(float(confidence), 4),
            "description": INTENT_DESCRIPTIONS.get(intent, ""),
            "alternatives": [
                {"intent": label, "confidence": round(float(score), 4)}
                for label, score in ranked[1:4]
            ],
        }
