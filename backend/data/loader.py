"""
NEET Dost — Data Loader & Master Dataset Builder
==================================================
Loads all 36 JSON files, validates them, and creates a single
unified Pandas DataFrame as the foundation for ALL analytics.

Usage:
    from backend.data.loader import load_master_dataset
    df = load_master_dataset()
"""

import json
import os
import pandas as pd
import numpy as np
from pathlib import Path

# ============================================================
# CONFIG
# ============================================================
BASE_DIR = Path(__file__).resolve().parent.parent.parent / "datasets"
DATA_DIR = Path(__file__).resolve().parent
MASTER_PARQUET_PATH = DATA_DIR / "master_dataset.parquet"
MASTER_CSV_PATH = DATA_DIR / "master_dataset.csv"

SUBJECT_DIRS = {
    "Chemistry": ("chem", "c"),
    "Physics": ("phys", "p"),
    "Biology": ("biology", "b"),
}

# All expected fields in each question JSON
REQUIRED_FIELDS = [
    "Question_ID", "Year", "Subject", "Sub_Subject", "Class",
    "Question_Number", "Set_Code", "Question_Text",
    "Option_A", "Option_B", "Option_C", "Option_D",
    "Correct_Answer", "Correct_Answer_Text",
    "Chapter_Number", "Chapter_Name", "Chapter_Category",
    "Topic_Name", "Sub_Topic", "Class_Level",
    "Difficulty_Level", "Difficulty_Score",
    "Question_Type", "Cognitive_Level", "Answer_Type"
]


def load_subject_files(subject_name: str) -> list[dict]:
    """Load all JSON files for a given subject."""
    dir_name, prefix = SUBJECT_DIRS[subject_name]
    subject_dir = BASE_DIR / dir_name

    if not subject_dir.exists():
        raise FileNotFoundError(f"Dataset directory not found: {subject_dir}")

    all_questions = []
    files = sorted(subject_dir.glob("*.json"))

    for filepath in files:
        try:
            with open(filepath, "r", encoding="utf-8") as f:
                data = json.load(f)

            # Validate each question has required fields
            for q in data:
                missing = [field for field in REQUIRED_FIELDS if field not in q]
                if missing:
                    print(f"  WARNING: {filepath.name} -> {q.get('Question_ID', '?')} missing: {missing}")

            all_questions.extend(data)
            print(f"  [OK] {filepath.name}: {len(data)} questions loaded")

        except json.JSONDecodeError as e:
            print(f"  [ERROR] {filepath.name}: JSON parse error - {e}")
        except Exception as e:
            print(f"  [ERROR] {filepath.name}: Error - {e}")

    return all_questions


def build_master_dataframe() -> pd.DataFrame:
    """
    Load ALL subjects and build a single unified DataFrame.
    This is the master dataset used by all analytics modules.
    """
    print("=" * 60)
    print("BUILDING MASTER DATASET")
    print("=" * 60)

    all_questions = []

    for subject in SUBJECT_DIRS:
        print(f"\n--- Loading {subject} ---")
        questions = load_subject_files(subject)
        all_questions.extend(questions)
        print(f"  Total: {len(questions)} questions")

    # Build DataFrame
    df = pd.DataFrame(all_questions)

    # ============================================================
    # DATA TYPE ENFORCEMENT
    # ============================================================
    df["Year"] = df["Year"].astype(int)
    df["Question_Number"] = df["Question_Number"].astype(int)
    df["Chapter_Number"] = pd.to_numeric(df["Chapter_Number"], errors="coerce").fillna(0).astype(int)
    df["Difficulty_Score"] = pd.to_numeric(df["Difficulty_Score"], errors="coerce").fillna(2).astype(int)

    # ============================================================
    # DERIVED FEATURES (useful for ML later)
    # ============================================================
    # Question text length (feature for difficulty classifier)
    df["Question_Length"] = df["Question_Text"].str.len()

    # Word count
    df["Word_Count"] = df["Question_Text"].str.split().str.len()

    # Has numerical data (numbers in question)
    df["Has_Numbers"] = df["Question_Text"].str.contains(r'\d+\.?\d*', regex=True).astype(int)

    # Is assertion-reason type
    df["Is_Assertion_Reason"] = df["Question_Text"].str.contains(
        r'assertion|reason|statement\s*(?:I|II|1|2)', case=False, regex=True
    ).astype(int)

    # Is match-the-following type
    df["Is_Match_Type"] = df["Question_Text"].str.contains(
        r'match\s*(?:list|column|the following)', case=False, regex=True
    ).astype(int)

    # Option count that are numerical
    option_cols = ["Option_A", "Option_B", "Option_C", "Option_D"]
    for col in option_cols:
        df[col] = df[col].astype(str)

    # ============================================================
    # SORT & INDEX
    # ============================================================
    df = df.sort_values(["Subject", "Year", "Question_Number"]).reset_index(drop=True)

    print(f"\n{'=' * 60}")
    print(f"MASTER DATASET BUILT SUCCESSFULLY")
    print(f"  Total Questions: {len(df)}")
    print(f"  Subjects: {df['Subject'].nunique()} - {sorted(df['Subject'].unique())}")
    print(f"  Years: {df['Year'].min()} to {df['Year'].max()}")
    print(f"  Chapters: {df['Chapter_Name'].nunique()} unique")
    print(f"  Topics: {df['Topic_Name'].nunique()} unique")
    print(f"  Columns: {len(df.columns)}")
    print(f"{'=' * 60}")

    return df


def export_master_dataset_csv(
    df: pd.DataFrame,
    output_path: str | Path = MASTER_CSV_PATH,
) -> Path:
    """Persist the unified dataset as a single CSV file."""
    csv_path = Path(output_path)
    csv_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(csv_path, index=False, encoding="utf-8")
    return csv_path


def load_master_dataset(cache: bool = True, ensure_csv: bool = True) -> pd.DataFrame:
    """
    Main entry point. Loads or builds the master dataset.
    Caches to parquet for fast subsequent loads.
    """
    if cache and MASTER_PARQUET_PATH.exists():
        print(f"Loading cached dataset from {MASTER_PARQUET_PATH.name}...")
        df = pd.read_parquet(MASTER_PARQUET_PATH)
        print(f"  Loaded {len(df)} questions from cache.")
        if ensure_csv and not MASTER_CSV_PATH.exists():
            export_path = export_master_dataset_csv(df)
            print(f"  Exported combined CSV to {export_path}")
        return df

    # Build fresh
    df = build_master_dataframe()

    # Save cache
    if cache:
        MASTER_PARQUET_PATH.parent.mkdir(parents=True, exist_ok=True)
        df.to_parquet(MASTER_PARQUET_PATH, index=False)
        print(f"  Cached to {MASTER_PARQUET_PATH}")

    if ensure_csv:
        export_path = export_master_dataset_csv(df)
        print(f"  Exported combined CSV to {export_path}")

    return df


def refresh_master_dataset() -> pd.DataFrame:
    """Force rebuild the master dataset (ignores cache)."""
    return load_master_dataset(cache=False)


# ============================================================
# STANDALONE EXECUTION
# ============================================================
if __name__ == "__main__":
    df = refresh_master_dataset()

    print("\n--- DATASET SUMMARY ---")
    print(f"\nQuestions per Subject:")
    print(df.groupby("Subject").size().to_string())

    print(f"\nQuestions per Year:")
    print(df.groupby(["Subject", "Year"]).size().unstack(fill_value=0).to_string())

    print(f"\nDifficulty Distribution:")
    print(df.groupby(["Subject", "Difficulty_Level"]).size().unstack(fill_value=0).to_string())

    print(f"\nTop 10 Chapters by Question Count:")
    top_chapters = df.groupby(["Subject", "Chapter_Name"]).size().reset_index(name="Count")
    top_chapters = top_chapters.sort_values("Count", ascending=False).head(10)
    for _, row in top_chapters.iterrows():
        print(f"  {row['Subject']} → {row['Chapter_Name']}: {row['Count']} Qs")
