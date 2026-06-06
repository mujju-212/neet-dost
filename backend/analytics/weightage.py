"""
NEET Dost — Weightage Analyzer
================================
Calculates chapter-wise and topic-wise weightage (% of total questions)
across all years and per year. This is the most fundamental analysis.

Output:
    - Chapter weightage by subject (overall + per year)
    - Topic weightage within each chapter
    - Sub-subject distribution
    - Year-over-year question count
"""

import pandas as pd
import numpy as np


class WeightageAnalyzer:
    """Analyzes question distribution and weightage across chapters and topics."""

    def __init__(self, df: pd.DataFrame):
        self.df = df
        self.results = {}

    def run_all(self) -> dict:
        """Run all weightage analyses and return results dict."""
        self.results = {
            "chapter_weightage": self.chapter_weightage(),
            "topic_weightage": self.topic_weightage(),
            "yearly_chapter_distribution": self.yearly_chapter_distribution(),
            "difficulty_distribution": self.difficulty_distribution(),
            "subject_summary": self.subject_summary(),
            "class_distribution": self.class_distribution(),
            "question_type_distribution": self.question_type_distribution(),
            "cognitive_level_distribution": self.cognitive_level_distribution(),
        }
        return self.results

    def chapter_weightage(self) -> pd.DataFrame:
        """
        Calculate chapter weightage as % of total questions per subject.
        Returns DataFrame with columns: Subject, Chapter_Name, Count, Percentage, Avg_Per_Year
        """
        grouped = self.df.groupby(["Subject", "Chapter_Name"]).agg(
            Count=("Question_ID", "count"),
            Years_Appeared=("Year", "nunique"),
            Avg_Difficulty=("Difficulty_Score", "mean"),
        ).reset_index()

        # Calculate percentage within each subject
        total_per_subject = self.df.groupby("Subject")["Question_ID"].count()
        grouped["Percentage"] = grouped.apply(
            lambda row: round(row["Count"] / total_per_subject[row["Subject"]] * 100, 2),
            axis=1
        )

        # Average questions per year
        total_years = self.df["Year"].nunique()
        grouped["Avg_Per_Year"] = round(grouped["Count"] / total_years, 2)

        # Priority ranking (more questions = higher priority)
        grouped["Priority_Rank"] = grouped.groupby("Subject")["Count"].rank(
            ascending=False, method="min"
        ).astype(int)

        grouped["Avg_Difficulty"] = grouped["Avg_Difficulty"].round(2)

        return grouped.sort_values(["Subject", "Count"], ascending=[True, False])

    def topic_weightage(self) -> pd.DataFrame:
        """
        Calculate topic weightage within each chapter.
        Returns DataFrame with: Subject, Chapter_Name, Topic_Name, Count, Pct_In_Chapter
        """
        grouped = self.df.groupby(["Subject", "Chapter_Name", "Topic_Name"]).agg(
            Count=("Question_ID", "count"),
            Years_Appeared=("Year", "nunique"),
        ).reset_index()

        # Percentage within chapter
        chapter_totals = self.df.groupby(["Subject", "Chapter_Name"])["Question_ID"].count()
        grouped["Pct_In_Chapter"] = grouped.apply(
            lambda row: round(
                row["Count"] / chapter_totals.get((row["Subject"], row["Chapter_Name"]), 1) * 100, 1
            ),
            axis=1
        )

        return grouped.sort_values(["Subject", "Chapter_Name", "Count"], ascending=[True, True, False])

    def yearly_chapter_distribution(self) -> pd.DataFrame:
        """
        Pivot table: Rows = (Subject, Chapter), Columns = Year, Values = Question Count.
        This is the foundation for trend analysis.
        """
        pivot = self.df.pivot_table(
            index=["Subject", "Chapter_Name"],
            columns="Year",
            values="Question_ID",
            aggfunc="count",
            fill_value=0
        )
        return pivot

    def difficulty_distribution(self) -> pd.DataFrame:
        """Difficulty level distribution per chapter."""
        return self.df.groupby(
            ["Subject", "Chapter_Name", "Difficulty_Level"]
        )["Question_ID"].count().unstack(fill_value=0).reset_index()

    def subject_summary(self) -> pd.DataFrame:
        """High-level summary per subject."""
        summary = self.df.groupby("Subject").agg(
            Total_Questions=("Question_ID", "count"),
            Unique_Chapters=("Chapter_Name", "nunique"),
            Unique_Topics=("Topic_Name", "nunique"),
            Avg_Difficulty=("Difficulty_Score", "mean"),
            Years_Covered=("Year", "nunique"),
        ).reset_index()
        summary["Avg_Difficulty"] = summary["Avg_Difficulty"].round(2)
        return summary

    def class_distribution(self) -> pd.DataFrame:
        """Class 11 vs Class 12 distribution per subject."""
        return self.df.groupby(
            ["Subject", "Class"]
        )["Question_ID"].count().unstack(fill_value=0).reset_index()

    def question_type_distribution(self) -> pd.DataFrame:
        """Question type distribution (Conceptual, Factual, Numerical, Application)."""
        return self.df.groupby(
            ["Subject", "Question_Type"]
        )["Question_ID"].count().unstack(fill_value=0).reset_index()

    def cognitive_level_distribution(self) -> pd.DataFrame:
        """Cognitive level distribution (Remember, Understand, Apply, Analyze)."""
        return self.df.groupby(
            ["Subject", "Cognitive_Level"]
        )["Question_ID"].count().unstack(fill_value=0).reset_index()


if __name__ == "__main__":
    from backend.data.loader import load_master_dataset

    df = load_master_dataset()
    analyzer = WeightageAnalyzer(df)
    results = analyzer.run_all()

    print("\n=== CHAPTER WEIGHTAGE (Top 15) ===")
    cw = results["chapter_weightage"]
    print(cw.head(15).to_string(index=False))

    print("\n=== SUBJECT SUMMARY ===")
    print(results["subject_summary"].to_string(index=False))
