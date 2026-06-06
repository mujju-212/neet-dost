"""
NEET Dost — Full Pipeline Runner
==================================
Runs the complete analytics pipeline end-to-end:
1. Load & build master dataset
2. Run Weightage Analyzer
3. Run Trend Detector
4. Run Gap Analyzer
5. Run Prediction Engine
6. Save all results to JSON for frontend consumption
"""

import sys
import os
import json
import time
import numpy as np


class NumpyEncoder(json.JSONEncoder):
    """Custom JSON encoder that handles numpy types."""
    def default(self, obj):
        if isinstance(obj, (np.integer,)):
            return int(obj)
        if isinstance(obj, (np.floating,)):
            return float(obj)
        if isinstance(obj, (np.bool_,)):
            return bool(obj)
        if isinstance(obj, np.ndarray):
            return obj.tolist()
        return super().default(obj)

# Add project root to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from backend.data.loader import load_master_dataset, refresh_master_dataset
from backend.analytics.weightage import WeightageAnalyzer
from backend.analytics.trends import TrendDetector
from backend.analytics.gaps import GapAnalyzer
from backend.analytics.prediction import PredictionEngine

OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "backend", "output")


def _convert_keys(obj):
    """Recursively convert all dict keys to native Python types."""
    if isinstance(obj, dict):
        return {int(k) if isinstance(k, (np.integer,)) else k: _convert_keys(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_convert_keys(item) for item in obj]
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (np.floating,)):
        return float(obj)
    if isinstance(obj, (np.bool_,)):
        return bool(obj)
    return obj


def save_results(results: dict, filename: str):
    """Save results dict to JSON (converting DataFrames to records)."""
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    filepath = os.path.join(OUTPUT_DIR, filename)

    serializable = {}
    for key, value in results.items():
        if hasattr(value, "to_dict"):
            # DataFrame → list of records
            serializable[key] = _convert_keys(value.reset_index(drop=True).to_dict(orient="records"))
        elif isinstance(value, dict):
            # Nested dict — recurse
            nested = {}
            for k, v in value.items():
                if hasattr(v, "to_dict"):
                    nested[k] = _convert_keys(v.reset_index(drop=True).to_dict(orient="records"))
                else:
                    nested[k] = _convert_keys(v)
            serializable[key] = nested
        else:
            serializable[key] = _convert_keys(value)

    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(serializable, f, indent=2, ensure_ascii=False, cls=NumpyEncoder)

    print(f"  Saved → {filepath} ({os.path.getsize(filepath) / 1024:.1f} KB)")


def run_pipeline(force_refresh: bool = False):
    """Execute the full analytics pipeline."""
    start_time = time.time()

    print("=" * 70)
    print("🚀 NEET DOST — ANALYTICS PIPELINE")
    print("=" * 70)

    # ============================================================
    # STEP 1: Load Data
    # ============================================================
    print("\n📦 STEP 1: Loading Master Dataset...")
    if force_refresh:
        df = refresh_master_dataset()
    else:
        df = load_master_dataset()
    print(f"  → {len(df)} questions loaded")

    # ============================================================
    # STEP 2: Weightage Analysis
    # ============================================================
    print("\n📊 STEP 2: Running Weightage Analyzer...")
    weightage = WeightageAnalyzer(df)
    weightage_results = weightage.run_all()
    save_results(weightage_results, "weightage_results.json")

    # ============================================================
    # STEP 3: Trend Detection
    # ============================================================
    print("\n📈 STEP 3: Running Trend Detector...")
    trends = TrendDetector(df)
    trend_results = trends.run_all()
    save_results(trend_results, "trend_results.json")

    # ============================================================
    # STEP 4: Gap Analysis
    # ============================================================
    print("\n⏰ STEP 4: Running Gap Analyzer...")
    gaps = GapAnalyzer(df)
    gap_results = gaps.run_all()
    save_results(gap_results, "gap_results.json")

    # ============================================================
    # STEP 5: Prediction Engine
    # ============================================================
    print("\n🔮 STEP 5: Running Prediction Engine...")
    engine = PredictionEngine(df)
    full_report = engine.generate_full_report()
    save_results({
        "chapter_predictions": full_report["chapter_predictions"],
        "topic_predictions": full_report["topic_predictions"],
        "metadata": full_report["metadata"],
    }, "predictions.json")

    # ============================================================
    # STEP 6: Summary Report
    # ============================================================
    elapsed = time.time() - start_time
    print(f"\n{'=' * 70}")
    print(f"✅ PIPELINE COMPLETE in {elapsed:.1f}s")
    print(f"{'=' * 70}")

    # Print highlights
    chapter_preds = full_report["chapter_predictions"]
    for subject in sorted(df["Subject"].unique()):
        subj_preds = chapter_preds[chapter_preds["Subject"] == subject].head(5)
        print(f"\n🏆 {subject} — Top 5 Predicted Chapters:")
        for _, row in subj_preds.iterrows():
            emoji = "🔥" if row["Direction"] == "Rising" else "❄️" if row["Direction"] == "Falling" else "➡️"
            print(f"  #{int(row['Rank'])} {row['Chapter_Name']} "
                  f"(Score: {row['Prediction_Score']:.3f}, {emoji} {row['Direction']}, "
                  f"~{row['Avg_Per_Year']} Qs/yr)")

    # Overdue chapters
    overdue = gap_results["overdue_chapters"]
    if len(overdue) > 0:
        print(f"\n⚠️ OVERDUE CHAPTERS (Likely to Return):")
        for _, row in overdue.head(8).iterrows():
            print(f"  {row['Subject']} → {row['Chapter_Name']} "
                  f"(Last: {int(row['last_appearance'])}, Gap: {row['years_since_last']}yr, "
                  f"Score: {row['overdue_score']})")

    return full_report


if __name__ == "__main__":
    run_pipeline(force_refresh=True)
