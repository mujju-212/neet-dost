"""
NEET Dost — ML Training Orchestrator
====================================
Runs the Phase 3 ML workflow:
1. Load master dataset
2. Train difficulty classifier
3. Fit repetition finder
4. Save model artifacts and JSON outputs
"""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

from backend.data.loader import load_master_dataset, refresh_master_dataset
from backend.ml.difficulty_classifier import DEFAULT_MODEL_PATH, DifficultyClassifier
from backend.ml.repetition_finder import (
    DEFAULT_BENCHMARK_PATH,
    DEFAULT_OUTPUT_PATH,
    DEFAULT_MODEL_PATH as DEFAULT_TFIDF_MODEL_PATH,
    RepetitionFinder,
)


ROOT_DIR = Path(__file__).resolve().parent.parent.parent
OUTPUT_DIR = ROOT_DIR / "backend" / "output"


def save_json(payload: dict, path: Path) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as file:
        json.dump(payload, file, indent=2, ensure_ascii=False)
    return path


def train_all(force_refresh: bool = False, similarity_threshold: float = 0.65) -> dict:
    start_time = time.time()

    print("=" * 70)
    print("NEET DOST - ML TRAINING")
    print("=" * 70)

    print("\n[1/4] Loading master dataset...")
    dataset = refresh_master_dataset() if force_refresh else load_master_dataset()
    print(f"  Loaded {len(dataset)} questions across {dataset['Subject'].nunique()} subjects")

    print("\n[2/4] Training difficulty classifier...")
    difficulty = DifficultyClassifier()
    difficulty_metrics = difficulty.train(dataset)
    difficulty_model_path = difficulty.save(DEFAULT_MODEL_PATH)
    difficulty_metrics_path = save_json(
        difficulty_metrics,
        OUTPUT_DIR / "difficulty_metrics.json",
    )
    print(f"  Accuracy: {difficulty_metrics['accuracy']:.2%}")
    print(f"  Model saved: {difficulty_model_path}")
    print(f"  Metrics saved: {difficulty_metrics_path}")

    print("\n[3/4] Running repetition finder...")
    repetition = RepetitionFinder(similarity_threshold=similarity_threshold)
    clusters = repetition.fit(dataset)
    repetition_model_path = repetition.save(DEFAULT_TFIDF_MODEL_PATH)
    repetition_output_path = repetition.save_clusters_json(DEFAULT_OUTPUT_PATH)
    repetition_benchmark_path = repetition.save_benchmark_json(DEFAULT_BENCHMARK_PATH)
    print(f"  Clusters found: {len(clusters)}")
    print(f"  Model saved: {repetition_model_path}")
    print(f"  Cluster output saved: {repetition_output_path}")
    print(
        "  Duplicate retrieval hit@1: "
        f"{repetition.benchmark_summary.get('hit_at_1', 0):.2%}"
    )
    print(f"  Benchmark saved: {repetition_benchmark_path}")

    elapsed = round(time.time() - start_time, 2)
    summary = {
        "dataset": {
            "total_questions": int(len(dataset)),
            "subjects": sorted(dataset["Subject"].dropna().astype(str).unique().tolist()),
            "years": sorted(dataset["Year"].dropna().astype(int).unique().tolist()),
        },
        "difficulty_classifier": {
            "model_path": str(difficulty_model_path),
            "metrics_path": str(difficulty_metrics_path),
            "accuracy": difficulty_metrics["accuracy"],
            "cross_validation": difficulty_metrics.get("cross_validation", {}),
            "top_features": difficulty_metrics["feature_importance"][:10],
        },
        "repetition_finder": {
            "model_path": str(repetition_model_path),
            "clusters_path": str(repetition_output_path),
            "benchmark_path": str(repetition_benchmark_path),
            "cluster_count": len(clusters),
            "similarity_threshold": similarity_threshold,
            "benchmark": repetition.benchmark_summary,
        },
        "runtime_seconds": elapsed,
    }

    summary_path = save_json(summary, OUTPUT_DIR / "ml_training_summary.json")

    print("\n[4/4] Training complete")
    print(f"  Summary saved: {summary_path}")
    print(f"  Total runtime: {elapsed}s")

    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Train NEET Dost ML models")
    parser.add_argument(
        "--refresh",
        action="store_true",
        help="Rebuild the master dataset before training",
    )
    parser.add_argument(
        "--similarity-threshold",
        type=float,
        default=0.65,
        help="Cosine similarity threshold for repetition clustering",
    )
    args = parser.parse_args()

    train_all(
        force_refresh=args.refresh,
        similarity_threshold=args.similarity_threshold,
    )


if __name__ == "__main__":
    main()
