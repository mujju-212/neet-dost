"""
NEET Dost — Repetition Finder
=============================
Finds similar or repeated questions using hybrid TF-IDF similarity.
Similarity is computed within each subject to keep comparisons relevant.
"""

from __future__ import annotations

import json
import pickle
import re
from collections import defaultdict, deque
from pathlib import Path
from typing import Any

import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


MODEL_DIR = Path(__file__).resolve().parent.parent / "models"
OUTPUT_DIR = Path(__file__).resolve().parent.parent / "output"
DEFAULT_MODEL_PATH = MODEL_DIR / "tfidf_model.pkl"
DEFAULT_OUTPUT_PATH = OUTPUT_DIR / "repetition_clusters.json"
DEFAULT_BENCHMARK_PATH = OUTPUT_DIR / "repetition_benchmark.json"


class RepetitionFinder:
    """Cluster similar questions and expose lookup utilities."""

    def __init__(
        self,
        similarity_threshold: float = 0.65,
        max_features: int = 6000,
        ngram_range: tuple[int, int] = (1, 2),
        char_ngram_range: tuple[int, int] = (3, 5),
        word_weight: float = 0.65,
        char_weight: float = 0.35,
    ) -> None:
        self.similarity_threshold = similarity_threshold
        self.max_features = max_features
        self.ngram_range = ngram_range
        self.char_ngram_range = char_ngram_range
        self.word_weight = word_weight
        self.char_weight = char_weight
        self.word_vectorizers: dict[str, TfidfVectorizer] = {}
        self.char_vectorizers: dict[str, TfidfVectorizer] = {}
        self.word_matrices: dict[str, Any] = {}
        self.char_matrices: dict[str, Any] = {}
        self.similarity_matrices: dict[str, Any] = {}
        self.subject_frames: dict[str, pd.DataFrame] = {}
        self.question_lookup: dict[str, dict[str, Any]] = {}
        self.question_to_subject: dict[str, str] = {}
        self.pair_lookup: dict[str, list[dict[str, Any]]] = defaultdict(list)
        self.clusters: list[dict[str, Any]] = []
        self.benchmark_summary: dict[str, Any] = {}
        self.is_fitted = False

    @staticmethod
    def _clean_text(text: Any) -> str:
        raw = "" if text is None or pd.isna(text) else str(text)
        lowered = raw.lower()
        stripped = re.sub(r"[^a-z0-9\s]", " ", lowered)
        normalized = re.sub(r"\s+", " ", stripped).strip()
        return normalized

    def _word_vectorizer(self) -> TfidfVectorizer:
        return TfidfVectorizer(
            preprocessor=self._clean_text,
            stop_words="english",
            max_features=self.max_features,
            ngram_range=self.ngram_range,
        )

    def _char_vectorizer(self) -> TfidfVectorizer:
        return TfidfVectorizer(
            preprocessor=self._clean_text,
            analyzer="char_wb",
            ngram_range=self.char_ngram_range,
        )

    def _combined_similarity(self, texts: list[str]) -> tuple[TfidfVectorizer, Any, TfidfVectorizer, Any, Any]:
        word_vectorizer = self._word_vectorizer()
        char_vectorizer = self._char_vectorizer()
        word_matrix = word_vectorizer.fit_transform(texts)
        char_matrix = char_vectorizer.fit_transform(texts)
        similarity = (
            self.word_weight * cosine_similarity(word_matrix)
            + self.char_weight * cosine_similarity(char_matrix)
        )
        return word_vectorizer, word_matrix, char_vectorizer, char_matrix, similarity

    def fit(self, df: pd.DataFrame) -> list[dict[str, Any]]:
        """Fit per-subject hybrid TF-IDF models and generate repetition clusters."""
        self.word_vectorizers = {}
        self.char_vectorizers = {}
        self.word_matrices = {}
        self.char_matrices = {}
        self.similarity_matrices = {}
        self.subject_frames = {}
        self.question_lookup = {}
        self.question_to_subject = {}
        self.pair_lookup = defaultdict(list)
        self.clusters = []
        self.benchmark_summary = {}

        for subject, group in df.groupby("Subject"):
            subject_frame = (
                group[
                    ["Question_ID", "Year", "Subject", "Chapter_Name", "Topic_Name", "Question_Text"]
                ]
                .dropna(subset=["Question_ID", "Question_Text"])
                .copy()
                .reset_index(drop=True)
            )
            if subject_frame.empty:
                continue

            subject_frame["Question_Text"] = subject_frame["Question_Text"].astype(str)
            (
                word_vectorizer,
                word_matrix,
                char_vectorizer,
                char_matrix,
                similarity_matrix,
            ) = self._combined_similarity(subject_frame["Question_Text"].tolist())

            self.word_vectorizers[subject] = word_vectorizer
            self.char_vectorizers[subject] = char_vectorizer
            self.word_matrices[subject] = word_matrix
            self.char_matrices[subject] = char_matrix
            self.similarity_matrices[subject] = similarity_matrix
            self.subject_frames[subject] = subject_frame

            for _, row in subject_frame.iterrows():
                question_id = str(row["Question_ID"])
                record = row.to_dict()
                record["Question_ID"] = question_id
                record["Year"] = int(record["Year"])
                self.question_lookup[question_id] = record
                self.question_to_subject[question_id] = subject

            subject_clusters = self._build_clusters_for_subject(subject, subject_frame, similarity_matrix)
            self.clusters.extend(subject_clusters)

        self.clusters.sort(key=lambda item: (item["subject"], -item["size"], -item["avg_similarity"]))
        for index, cluster in enumerate(self.clusters, start=1):
            cluster["cluster_id"] = f"cluster_{index:04d}"

        self.benchmark_summary = self.benchmark_retrieval()
        self.is_fitted = True
        return self.clusters

    def _build_clusters_for_subject(
        self,
        subject: str,
        subject_frame: pd.DataFrame,
        similarity_matrix: Any,
    ) -> list[dict[str, Any]]:
        adjacency: dict[int, set[int]] = defaultdict(set)
        pair_scores: dict[tuple[int, int], float] = {}

        row_count = len(subject_frame)
        for left in range(row_count):
            for right in range(left + 1, row_count):
                score = float(similarity_matrix[left, right])
                if score < self.similarity_threshold:
                    continue

                adjacency[left].add(right)
                adjacency[right].add(left)
                pair_scores[(left, right)] = score

                left_id = str(subject_frame.iloc[left]["Question_ID"])
                right_id = str(subject_frame.iloc[right]["Question_ID"])
                pair_record = {
                    "question_id": right_id,
                    "similarity": round(score, 4),
                    "year": int(subject_frame.iloc[right]["Year"]),
                    "chapter": str(subject_frame.iloc[right]["Chapter_Name"]),
                    "topic": str(subject_frame.iloc[right]["Topic_Name"]),
                    "question_text": str(subject_frame.iloc[right]["Question_Text"]),
                }
                reverse_record = {
                    "question_id": left_id,
                    "similarity": round(score, 4),
                    "year": int(subject_frame.iloc[left]["Year"]),
                    "chapter": str(subject_frame.iloc[left]["Chapter_Name"]),
                    "topic": str(subject_frame.iloc[left]["Topic_Name"]),
                    "question_text": str(subject_frame.iloc[left]["Question_Text"]),
                }
                self.pair_lookup[left_id].append(pair_record)
                self.pair_lookup[right_id].append(reverse_record)

        visited: set[int] = set()
        clusters: list[dict[str, Any]] = []

        for start in adjacency:
            if start in visited:
                continue

            component = []
            queue = deque([start])
            visited.add(start)

            while queue:
                node = queue.popleft()
                component.append(node)
                for neighbor in adjacency[node]:
                    if neighbor not in visited:
                        visited.add(neighbor)
                        queue.append(neighbor)

            if len(component) < 2:
                continue

            component.sort()
            clusters.append(self._build_cluster_summary(subject, subject_frame, component, pair_scores))

        return clusters

    def _build_cluster_summary(
        self,
        subject: str,
        subject_frame: pd.DataFrame,
        component: list[int],
        pair_scores: dict[tuple[int, int], float],
    ) -> dict[str, Any]:
        question_ids = [str(subject_frame.iloc[idx]["Question_ID"]) for idx in component]
        years = sorted(int(subject_frame.iloc[idx]["Year"]) for idx in component)
        chapters = sorted({str(subject_frame.iloc[idx]["Chapter_Name"]) for idx in component})
        topics = sorted({str(subject_frame.iloc[idx]["Topic_Name"]) for idx in component})

        edges = []
        node_scores: dict[int, list[float]] = defaultdict(list)
        for left_pos, left in enumerate(component):
            for right in component[left_pos + 1:]:
                key = (left, right) if (left, right) in pair_scores else (right, left)
                if key not in pair_scores:
                    continue
                score = round(pair_scores[key], 4)
                node_scores[left].append(score)
                node_scores[right].append(score)
                edges.append(
                    {
                        "question_id_1": str(subject_frame.iloc[left]["Question_ID"]),
                        "question_id_2": str(subject_frame.iloc[right]["Question_ID"]),
                        "similarity": score,
                    }
                )

        representative_index = max(
            component,
            key=lambda idx: (sum(node_scores.get(idx, [])) / max(len(node_scores.get(idx, [])), 1)),
        )
        representative_row = subject_frame.iloc[representative_index]
        avg_similarity = round(
            sum(edge["similarity"] for edge in edges) / max(len(edges), 1),
            4,
        )
        max_similarity = round(max((edge["similarity"] for edge in edges), default=0.0), 4)

        return {
            "cluster_id": "",
            "subject": subject,
            "chapter_names": chapters,
            "topic_names": topics,
            "question_ids": question_ids,
            "years": years,
            "size": len(question_ids),
            "pair_count": len(edges),
            "avg_similarity": avg_similarity,
            "max_similarity": max_similarity,
            "representative_question_id": str(representative_row["Question_ID"]),
            "representative_question": str(representative_row["Question_Text"]),
            "similarity_pairs": sorted(edges, key=lambda item: item["similarity"], reverse=True),
        }

    def find_similar_questions(self, question_id: str, top_k: int = 10) -> list[dict[str, Any]]:
        """Return the most similar known questions for a stored question id."""
        if not self.is_fitted:
            raise RuntimeError("Repetition finder is not fitted. Fit or load a model first.")

        subject = self.question_to_subject.get(str(question_id))
        if not subject:
            return []

        frame = self.subject_frames[subject]
        similarity_matrix = self.similarity_matrices[subject]
        question_ids = frame["Question_ID"].astype(str).tolist()
        try:
            query_index = question_ids.index(str(question_id))
        except ValueError:
            return []

        ranked_indices = sorted(
            (
                (idx, float(score))
                for idx, score in enumerate(similarity_matrix[query_index])
                if question_ids[idx] != str(question_id)
            ),
            key=lambda item: item[1],
            reverse=True,
        )
        matches: list[dict[str, Any]] = []
        for idx, score in ranked_indices[:top_k]:
            row = frame.iloc[idx]
            matches.append(
                {
                    "question_id": str(row["Question_ID"]),
                    "similarity": round(score, 4),
                    "year": int(row["Year"]),
                    "chapter": str(row["Chapter_Name"]),
                    "topic": str(row["Topic_Name"]),
                    "question_text": str(row["Question_Text"]),
                }
            )
        return matches

    def benchmark_retrieval(self) -> dict[str, Any]:
        """
        Evaluate retrieval on exact normalized duplicates across years.
        This is a proxy benchmark for repeated-question recall.
        """
        benchmark_groups: list[pd.DataFrame] = []
        all_frames = []
        for subject, frame in self.subject_frames.items():
            tmp = frame.copy()
            tmp["Subject"] = subject
            tmp["Normalized_Text"] = tmp["Question_Text"].map(self._clean_text)
            all_frames.append(tmp)

        if not all_frames:
            return {
                "benchmark_type": "exact_duplicate_retrieval",
                "duplicate_groups": 0,
                "queries": 0,
                "hit_at_1": None,
                "hit_at_3": None,
                "mrr": None,
            }

        merged = pd.concat(all_frames, ignore_index=True)
        for (_, _), group in merged.groupby(["Subject", "Normalized_Text"]):
            if len(group) >= 2 and group["Year"].nunique() >= 2:
                benchmark_groups.append(group.reset_index(drop=True))

        hit_at_1 = 0
        hit_at_3 = 0
        reciprocal_ranks: list[float] = []
        total_queries = 0

        grouped_by_subject: dict[str, list[pd.DataFrame]] = defaultdict(list)
        for group in benchmark_groups:
            grouped_by_subject[str(group.iloc[0]["Subject"])].append(group)

        for subject, subject_groups in grouped_by_subject.items():
            frame = self.subject_frames[subject]
            similarity_matrix = self.similarity_matrices[subject]
            question_ids = frame["Question_ID"].astype(str).tolist()
            id_to_index = {question_id: idx for idx, question_id in enumerate(question_ids)}

            for dup_group in subject_groups:
                duplicate_ids = dup_group["Question_ID"].astype(str).tolist()
                relevant_lookup = {qid: {other for other in duplicate_ids if other != qid} for qid in duplicate_ids}

                for query_id in duplicate_ids:
                    total_queries += 1
                    query_index = id_to_index[query_id]
                    ranked = sorted(
                        (
                            (idx, float(score))
                            for idx, score in enumerate(similarity_matrix[query_index])
                            if question_ids[idx] != query_id
                        ),
                        key=lambda item: item[1],
                        reverse=True,
                    )
                    ranked_ids = [question_ids[idx] for idx, _ in ranked]
                    relevant = relevant_lookup[query_id]
                    if ranked_ids[:1] and ranked_ids[0] in relevant:
                        hit_at_1 += 1
                    if any(candidate in relevant for candidate in ranked_ids[:3]):
                        hit_at_3 += 1

                    rr = 0.0
                    for rank, candidate in enumerate(ranked_ids, start=1):
                        if candidate in relevant:
                            rr = 1.0 / rank
                            break
                    reciprocal_ranks.append(rr)

        return {
            "benchmark_type": "exact_duplicate_retrieval",
            "duplicate_groups": len(benchmark_groups),
            "duplicate_questions": int(sum(len(group) for group in benchmark_groups)),
            "queries": total_queries,
            "hit_at_1": round(hit_at_1 / total_queries, 4) if total_queries else None,
            "hit_at_3": round(hit_at_3 / total_queries, 4) if total_queries else None,
            "mrr": round(sum(reciprocal_ranks) / total_queries, 4) if total_queries else None,
            "similarity_model": {
                "word_weight": self.word_weight,
                "char_weight": self.char_weight,
                "word_ngram_range": list(self.ngram_range),
                "char_ngram_range": list(self.char_ngram_range),
                "threshold": self.similarity_threshold,
            },
        }

    def save(self, path: str | Path = DEFAULT_MODEL_PATH) -> Path:
        """Persist fitted hybrid TF-IDF models, matrices, and lookup metadata."""
        if not self.is_fitted:
            raise RuntimeError("Cannot save repetition finder before fitting.")

        model_path = Path(path)
        model_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "similarity_threshold": self.similarity_threshold,
            "max_features": self.max_features,
            "ngram_range": self.ngram_range,
            "char_ngram_range": self.char_ngram_range,
            "word_weight": self.word_weight,
            "char_weight": self.char_weight,
            "word_vectorizers": self.word_vectorizers,
            "char_vectorizers": self.char_vectorizers,
            "word_matrices": self.word_matrices,
            "char_matrices": self.char_matrices,
            "similarity_matrices": self.similarity_matrices,
            "subject_frames": self.subject_frames,
            "question_lookup": self.question_lookup,
            "question_to_subject": self.question_to_subject,
            "pair_lookup": dict(self.pair_lookup),
            "clusters": self.clusters,
            "benchmark_summary": self.benchmark_summary,
        }
        with model_path.open("wb") as file:
            pickle.dump(payload, file)
        return model_path

    def save_clusters_json(self, path: str | Path = DEFAULT_OUTPUT_PATH) -> Path:
        """Save cluster summaries to JSON for frontend and API use."""
        output_path = Path(path)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        with output_path.open("w", encoding="utf-8") as file:
            json.dump(self.clusters, file, indent=2, ensure_ascii=False)
        return output_path

    def save_benchmark_json(self, path: str | Path = DEFAULT_BENCHMARK_PATH) -> Path:
        """Persist retrieval benchmark results to JSON."""
        output_path = Path(path)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        with output_path.open("w", encoding="utf-8") as file:
            json.dump(self.benchmark_summary, file, indent=2, ensure_ascii=False)
        return output_path

    @classmethod
    def load(cls, path: str | Path = DEFAULT_MODEL_PATH) -> "RepetitionFinder":
        """Load a previously saved repetition finder."""
        model_path = Path(path)
        with model_path.open("rb") as file:
            payload = pickle.load(file)

        finder = cls(
            similarity_threshold=payload.get("similarity_threshold", 0.65),
            max_features=payload.get("max_features", 6000),
            ngram_range=tuple(payload.get("ngram_range", (1, 2))),
            char_ngram_range=tuple(payload.get("char_ngram_range", (3, 5))),
            word_weight=payload.get("word_weight", 0.65),
            char_weight=payload.get("char_weight", 0.35),
        )
        finder.word_vectorizers = payload.get("word_vectorizers", {})
        finder.char_vectorizers = payload.get("char_vectorizers", {})
        finder.word_matrices = payload.get("word_matrices", {})
        finder.char_matrices = payload.get("char_matrices", {})
        finder.similarity_matrices = payload.get("similarity_matrices", {})
        finder.subject_frames = payload.get("subject_frames", {})
        finder.question_lookup = payload.get("question_lookup", {})
        finder.question_to_subject = payload.get("question_to_subject", {})
        finder.pair_lookup = defaultdict(list, payload.get("pair_lookup", {}))
        finder.clusters = payload.get("clusters", [])
        finder.benchmark_summary = payload.get("benchmark_summary", {})
        finder.is_fitted = True
        return finder


if __name__ == "__main__":
    from backend.data.loader import load_master_dataset

    dataset = load_master_dataset()
    finder = RepetitionFinder()
    clusters = finder.fit(dataset)
    model_path = finder.save()
    output_path = finder.save_clusters_json()
    benchmark_path = finder.save_benchmark_json()

    print("\n=== Repetition Finder Summary ===")
    print(f"Clusters found: {len(clusters)}")
    print(f"Saved model: {model_path}")
    print(f"Saved clusters: {output_path}")
    print(f"Saved benchmark: {benchmark_path}")
