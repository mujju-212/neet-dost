"""
NEET Dost — Gap Analyzer
==========================
Identifies chapters/topics that are "overdue" — they used to appear
regularly but haven't been asked recently. These are high-probability
candidates for upcoming exams.

Logic:
    - Calculate average gap (years between appearances)
    - Calculate years since last appearance
    - If (years_since_last > avg_gap * 1.5) → OVERDUE
    - Higher overdue ratio = more likely to appear next
"""

import pandas as pd
import numpy as np


class GapAnalyzer:
    """Identifies overdue chapters and topics based on appearance gaps."""

    # If a chapter hasn't appeared for this many multiples of its average gap, it's overdue
    OVERDUE_MULTIPLIER = 1.3

    def __init__(self, df: pd.DataFrame):
        self.df = df
        self.latest_year = df["Year"].max()
        self.years = sorted(df["Year"].unique())
        self.results = {}

    def run_all(self) -> dict:
        """Run all gap analyses."""
        self.results = {
            "chapter_gaps": self.chapter_gaps(),
            "topic_gaps": self.topic_gaps(),
            "overdue_chapters": self.overdue_chapters(),
            "overdue_topics": self.overdue_topics(),
            "never_repeated": self.never_repeated_topics(),
        }
        return self.results

    def _analyze_gaps(self, appearance_years: list[int]) -> dict:
        """
        Analyze gaps between appearances.
        Returns gap statistics and overdue status.
        """
        sorted_years = sorted(appearance_years)
        n_appearances = len(sorted_years)

        if n_appearances == 0:
            return {
                "first_appearance": None,
                "last_appearance": None,
                "n_appearances": 0,
                "avg_gap": None,
                "max_gap": None,
                "years_since_last": None,
                "is_overdue": False,
                "overdue_score": 0.0,
            }

        if n_appearances == 1:
            years_since = self.latest_year - sorted_years[0]
            return {
                "first_appearance": sorted_years[0],
                "last_appearance": sorted_years[0],
                "n_appearances": 1,
                "avg_gap": None,
                "max_gap": None,
                "years_since_last": years_since,
                "is_overdue": years_since > 3,  # Single appearance, overdue if >3 years ago
                "overdue_score": min(years_since / 3, 3.0) if years_since > 3 else 0.0,
            }

        # Calculate gaps between consecutive appearances
        gaps = [sorted_years[i + 1] - sorted_years[i] for i in range(len(sorted_years) - 1)]
        avg_gap = np.mean(gaps)
        max_gap = max(gaps)
        years_since_last = self.latest_year - sorted_years[-1]

        # Overdue if years since last > avg_gap * multiplier
        overdue_threshold = avg_gap * self.OVERDUE_MULTIPLIER
        is_overdue = years_since_last > overdue_threshold and years_since_last >= 2

        # Overdue score: how many multiples of avg_gap since last appearance
        overdue_score = round(years_since_last / avg_gap, 2) if avg_gap > 0 else 0.0

        return {
            "first_appearance": sorted_years[0],
            "last_appearance": sorted_years[-1],
            "n_appearances": n_appearances,
            "avg_gap": round(avg_gap, 2),
            "max_gap": max_gap,
            "years_since_last": years_since_last,
            "is_overdue": is_overdue,
            "overdue_score": overdue_score if is_overdue else 0.0,
        }

    def chapter_gaps(self) -> pd.DataFrame:
        """Analyze gaps for each chapter."""
        rows = []
        for (subject, chapter), group in self.df.groupby(["Subject", "Chapter_Name"]):
            appearance_years = sorted(group["Year"].unique().tolist())
            gap_info = self._analyze_gaps(appearance_years)

            rows.append({
                "Subject": subject,
                "Chapter_Name": chapter,
                "Total_Questions": len(group),
                **gap_info,
            })

        result = pd.DataFrame(rows)
        return result.sort_values(["Subject", "overdue_score"], ascending=[True, False])

    def topic_gaps(self) -> pd.DataFrame:
        """Analyze gaps for each topic within chapters."""
        rows = []
        for (subject, chapter, topic), group in self.df.groupby(
            ["Subject", "Chapter_Name", "Topic_Name"]
        ):
            appearance_years = sorted(group["Year"].unique().tolist())
            gap_info = self._analyze_gaps(appearance_years)

            rows.append({
                "Subject": subject,
                "Chapter_Name": chapter,
                "Topic_Name": topic,
                "Total_Questions": len(group),
                **gap_info,
            })

        result = pd.DataFrame(rows)
        return result.sort_values(["Subject", "overdue_score"], ascending=[True, False])

    def overdue_chapters(self, min_appearances: int = 3) -> pd.DataFrame:
        """
        Get chapters that are overdue (appeared regularly but not recently).
        Filters to chapters with at least `min_appearances` to avoid noise.
        """
        gaps = self.chapter_gaps()
        overdue = gaps[
            (gaps["is_overdue"] == True) &
            (gaps["n_appearances"] >= min_appearances)
        ].copy()
        return overdue.sort_values("overdue_score", ascending=False)

    def overdue_topics(self, min_appearances: int = 2) -> pd.DataFrame:
        """Get topics that are overdue."""
        gaps = self.topic_gaps()
        overdue = gaps[
            (gaps["is_overdue"] == True) &
            (gaps["n_appearances"] >= min_appearances)
        ].copy()
        return overdue.sort_values("overdue_score", ascending=False)

    def never_repeated_topics(self) -> pd.DataFrame:
        """Find topics that appeared only once (potential one-off questions)."""
        gaps = self.topic_gaps()
        return gaps[gaps["n_appearances"] == 1].sort_values(
            ["Subject", "last_appearance"], ascending=[True, False]
        )


if __name__ == "__main__":
    from backend.data.loader import load_master_dataset

    df = load_master_dataset()
    analyzer = GapAnalyzer(df)
    results = analyzer.run_all()

    print("\n=== ⏰ OVERDUE CHAPTERS (High Priority for Next Exam) ===")
    overdue = results["overdue_chapters"]
    if len(overdue) > 0:
        print(overdue[["Subject", "Chapter_Name", "n_appearances", "avg_gap",
                       "years_since_last", "overdue_score"]].head(15).to_string(index=False))
    else:
        print("  No overdue chapters found!")

    print(f"\n=== Never-Repeated Topics: {len(results['never_repeated'])} ===")
    print(results["never_repeated"].head(10).to_string(index=False))
