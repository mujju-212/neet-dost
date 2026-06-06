"""
NEET Dost — Difficulty Classifier
=================================
Trains a text + metadata classifier to predict question difficulty from
question wording, options, and structural metadata.
"""

from __future__ import annotations

import pickle
import re
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler


MODEL_DIR = Path(__file__).resolve().parent.parent / "models"
DEFAULT_MODEL_PATH = MODEL_DIR / "difficulty_model.pkl"

DIFFICULTY_MAP = {
    "Easy": 0,
    "Medium": 1,
    "Hard": 2,
}

DIFFICULTY_LABELS = {value: key for key, value in DIFFICULTY_MAP.items()}


class DifficultyClassifier:
    """Train and serve a difficulty prediction model."""

    text_column = "Combined_Text"
    categorical_columns = [
        "Subject",
        "Question_Type",
        "Cognitive_Level",
        "Sub_Subject",
        "Answer_Type",
    ]
    numeric_columns = [
        "Question_Length",
        "Word_Count",
        "Option_Avg_Length",
        "Chapter_Frequency",
        "Class_Encoded",
        "Has_Numbers",
        "Is_Assertion_Reason",
        "Is_Match_Type",
    ]

    def __init__(
        self,
        random_state: int = 42,
        text_max_features: int = 15000,
        logistic_c: float = 1.5,
    ) -> None:
        self.random_state = random_state
        self.text_max_features = text_max_features
        self.logistic_c = logistic_c
        self.chapter_frequency: dict[tuple[str, str], int] = {}
        self.model = self._build_pipeline()
        self.is_trained = False

    def _build_pipeline(self) -> Pipeline:
        preprocess = ColumnTransformer(
            transformers=[
                (
                    "text",
                    TfidfVectorizer(
                        lowercase=True,
                        ngram_range=(1, 2),
                        min_df=2,
                        max_features=self.text_max_features,
                        sublinear_tf=True,
                    ),
                    self.text_column,
                ),
                (
                    "categorical",
                    OneHotEncoder(handle_unknown="ignore"),
                    self.categorical_columns,
                ),
                (
                    "numeric",
                    Pipeline(
                        steps=[
                            ("imputer", SimpleImputer(strategy="median")),
                            ("scaler", StandardScaler(with_mean=False)),
                        ]
                    ),
                    self.numeric_columns,
                ),
            ]
        )
        classifier = LogisticRegression(
            max_iter=5000,
            random_state=self.random_state,
            C=self.logistic_c,
        )
        return Pipeline(
            steps=[
                ("preprocess", preprocess),
                ("classifier", classifier),
            ]
        )

    @staticmethod
    def _safe_text(value: Any) -> str:
        if value is None or pd.isna(value):
            return ""
        return str(value)

    @staticmethod
    def _parse_class_level(value: Any) -> int:
        digits = re.findall(r"\d+", str(value).strip())
        if not digits:
            return 0
        return 1 if int(digits[0]) >= 12 else 0

    def _build_chapter_frequency(self, df: pd.DataFrame) -> None:
        counts = (
            df.groupby(["Subject", "Chapter_Name"])["Question_ID"]
            .count()
            .to_dict()
        )
        self.chapter_frequency = {
            (str(subject), str(chapter)): int(count)
            for (subject, chapter), count in counts.items()
        }

    def extract_features(self, df: pd.DataFrame, fit: bool = False) -> pd.DataFrame:
        """Build model-ready text and metadata features."""
        working = df.copy()
        option_cols = ["Option_A", "Option_B", "Option_C", "Option_D"]

        defaults = {
            "Question_Text": "",
            "Subject": "Unknown",
            "Sub_Subject": "Unknown",
            "Class": "11",
            "Chapter_Name": "Unknown",
            "Question_Type": "Conceptual",
            "Cognitive_Level": "Understand",
            "Answer_Type": "Direct",
        }
        for column, default in defaults.items():
            if column not in working:
                working[column] = default
            working[column] = working[column].fillna(default).astype(str)

        for col in option_cols:
            if col not in working:
                working[col] = ""
            working[col] = working[col].fillna("").astype(str)

        question_text = working["Question_Text"].fillna("").astype(str)
        working["Question_Length"] = question_text.str.len()
        working["Word_Count"] = question_text.str.split().str.len().fillna(0).astype(int)
        working["Has_Numbers"] = question_text.str.contains(r"\d+\.?\d*", regex=True).astype(int)
        working["Is_Assertion_Reason"] = question_text.str.contains(
            r"assertion|reason|statement\s*(?:I|II|1|2)",
            case=False,
            regex=True,
        ).astype(int)
        working["Is_Match_Type"] = question_text.str.contains(
            r"match\s*(?:list|column|the following)",
            case=False,
            regex=True,
        ).astype(int)
        working["Option_Avg_Length"] = (
            pd.concat([working[col].str.len() for col in option_cols], axis=1)
            .mean(axis=1)
            .round(2)
        )
        working["Class_Encoded"] = working["Class"].apply(self._parse_class_level).astype(int)

        if fit or not self.chapter_frequency:
            self._build_chapter_frequency(working)

        working["Chapter_Frequency"] = working.apply(
            lambda row: self.chapter_frequency.get(
                (self._safe_text(row.get("Subject")), self._safe_text(row.get("Chapter_Name"))),
                0,
            ),
            axis=1,
        ).astype(int)
        working[self.text_column] = (
            working["Question_Text"]
            + " [SEP] "
            + working["Option_A"]
            + " [SEP] "
            + working["Option_B"]
            + " [SEP] "
            + working["Option_C"]
            + " [SEP] "
            + working["Option_D"]
        )

        return working[[self.text_column, *self.categorical_columns, *self.numeric_columns]].copy()

    def _encode_target(self, series: pd.Series) -> pd.Series:
        return series.map(DIFFICULTY_MAP)

    def _cross_validate(self, features: pd.DataFrame, target: pd.Series) -> dict[str, Any]:
        cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=self.random_state)
        scores = cross_validate(
            self._build_pipeline(),
            features,
            target,
            cv=cv,
            scoring={
                "accuracy": "accuracy",
                "weighted_f1": "f1_weighted",
            },
            n_jobs=1,
        )
        return {
            "folds": 5,
            "accuracy_mean": round(float(scores["test_accuracy"].mean()), 4),
            "accuracy_std": round(float(scores["test_accuracy"].std()), 4),
            "weighted_f1_mean": round(float(scores["test_weighted_f1"].mean()), 4),
            "weighted_f1_std": round(float(scores["test_weighted_f1"].std()), 4),
        }

    def train(
        self,
        df: pd.DataFrame,
        test_size: float = 0.2,
    ) -> dict[str, Any]:
        """Train the difficulty classifier and return evaluation metrics."""
        target = self._encode_target(df["Difficulty_Level"])
        valid_mask = target.notna()
        features = self.extract_features(df.loc[valid_mask].reset_index(drop=True), fit=True)
        target = target.loc[valid_mask].astype(int).reset_index(drop=True)
        subject_series = (
            df.loc[valid_mask, "Subject"]
            .fillna("Unknown")
            .astype(str)
            .reset_index(drop=True)
        )
        stratify_labels = target.astype(str) + "__" + subject_series

        x_train, x_test, y_train, y_test = train_test_split(
            features,
            target,
            test_size=test_size,
            random_state=self.random_state,
            stratify=stratify_labels,
        )

        self.model = self._build_pipeline()
        self.model.fit(x_train, y_train)
        self.is_trained = True

        y_pred = self.model.predict(x_test)
        report = classification_report(
            y_test,
            y_pred,
            labels=[0, 1, 2],
            target_names=["Easy", "Medium", "Hard"],
            output_dict=True,
            zero_division=0,
        )
        metrics = {
            "model_type": "tfidf_logistic_regression",
            "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
            "confusion_matrix": confusion_matrix(y_test, y_pred, labels=[0, 1, 2]).tolist(),
            "classification_report": report,
            "cross_validation": self._cross_validate(features, target),
            "feature_importance": self.feature_importance(),
            "train_size": int(len(x_train)),
            "test_size": int(len(x_test)),
        }
        return metrics

    def feature_importance(self, top_n: int = 20) -> list[dict[str, Any]]:
        if not self.is_trained:
            return []

        preprocess: ColumnTransformer = self.model.named_steps["preprocess"]
        classifier: LogisticRegression = self.model.named_steps["classifier"]
        feature_names = preprocess.get_feature_names_out()
        importances = np.abs(classifier.coef_).mean(axis=0)
        ranked_indices = np.argsort(importances)[::-1][:top_n]
        return [
            {
                "feature": str(feature_names[idx]),
                "importance": round(float(importances[idx]), 4),
            }
            for idx in ranked_indices
        ]

    def predict(self, question_text: str, metadata: dict[str, Any] | None = None) -> dict[str, Any]:
        """Predict difficulty for a new question with optional metadata."""
        if not self.is_trained:
            raise RuntimeError("Difficulty model is not trained. Train or load a model first.")

        metadata = metadata or {}
        row = {
            "Question_Text": question_text,
            "Subject": metadata.get("Subject", "Unknown"),
            "Sub_Subject": metadata.get("Sub_Subject", "Unknown"),
            "Class": metadata.get("Class", metadata.get("Class_Level", "11")),
            "Chapter_Name": metadata.get("Chapter_Name", "Unknown"),
            "Question_Type": metadata.get("Question_Type", "Conceptual"),
            "Cognitive_Level": metadata.get("Cognitive_Level", "Understand"),
            "Answer_Type": metadata.get("Answer_Type", "Direct"),
            "Option_A": metadata.get("Option_A", ""),
            "Option_B": metadata.get("Option_B", ""),
            "Option_C": metadata.get("Option_C", ""),
            "Option_D": metadata.get("Option_D", ""),
        }

        features = self.extract_features(pd.DataFrame([row]), fit=False)
        probabilities = self.model.predict_proba(features)[0]
        predicted_index = int(self.model.predict(features)[0])
        return {
            "predicted_label": DIFFICULTY_LABELS[predicted_index],
            "predicted_class": predicted_index,
            "confidence": round(float(probabilities[predicted_index]), 4),
            "probabilities": {
                DIFFICULTY_LABELS[index]: round(float(prob), 4)
                for index, prob in enumerate(probabilities)
            },
        }

    def save(self, path: str | Path = DEFAULT_MODEL_PATH) -> Path:
        """Persist model and preprocessing metadata to disk."""
        if not self.is_trained:
            raise RuntimeError("Cannot save an untrained difficulty model.")

        model_path = Path(path)
        model_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "model": self.model,
            "chapter_frequency": self.chapter_frequency,
            "random_state": self.random_state,
            "text_max_features": self.text_max_features,
            "logistic_c": self.logistic_c,
        }
        with model_path.open("wb") as file:
            pickle.dump(payload, file)
        return model_path

    @classmethod
    def load(cls, path: str | Path = DEFAULT_MODEL_PATH) -> "DifficultyClassifier":
        """Load a previously saved difficulty model."""
        model_path = Path(path)
        with model_path.open("rb") as file:
            payload = pickle.load(file)

        classifier = cls(
            random_state=payload.get("random_state", 42),
            text_max_features=payload.get("text_max_features", 15000),
            logistic_c=payload.get("logistic_c", 1.5),
        )
        classifier.model = payload["model"]
        classifier.chapter_frequency = payload.get("chapter_frequency", {})
        classifier.is_trained = True
        return classifier


if __name__ == "__main__":
    from backend.data.loader import load_master_dataset

    dataset = load_master_dataset()
    classifier = DifficultyClassifier()
    metrics = classifier.train(dataset)
    saved_path = classifier.save()

    print("\n=== Difficulty Classifier Metrics ===")
    print(f"Accuracy: {metrics['accuracy']:.2%}")
    print(
        "Cross-val accuracy: "
        f"{metrics['cross_validation']['accuracy_mean']:.2%} "
        f"+/- {metrics['cross_validation']['accuracy_std']:.2%}"
    )
    print(f"Saved model: {saved_path}")
    print("\nTop features:")
    for item in metrics["feature_importance"][:10]:
        print(f"  {item['feature']}: {item['importance']}")
