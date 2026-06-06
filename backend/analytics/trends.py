"""
NEET Dost — Trend Detector
============================
Detects rising, falling, and stable trends in chapter/topic frequency
over years using linear regression slope analysis.

A positive slope = topic is getting more frequent (HOT 🔥)
A negative slope = topic is declining (COLD ❄️)
Near zero slope = stable topic

Output:
    - Trend direction + slope for each chapter
    - Trend category: Rising / Falling / Stable
    - Recent momentum (last 3 years vs historical average)
"""

import pandas as pd
import numpy as np
from scipy import stats


class TrendDetector:
    """Detects frequency trends in NEET question patterns over years."""

    # Thresholds for trend classification
    RISING_THRESHOLD = 0.08     # slope > 0.08 = Rising
    FALLING_THRESHOLD = -0.08   # slope < -0.08 = Falling

    def __init__(self, df: pd.DataFrame):
        self.df = df
        self.years = sorted(df["Year"].unique())
        self.results = {}

    def run_all(self) -> dict:
        """Run all trend analyses."""
        self.results = {
            "chapter_trends": self.chapter_trends(),
            "topic_trends": self.topic_trends(),
            "difficulty_trends": self.difficulty_trends(),
            "hot_topics": self.hot_topics(),
            "cold_topics": self.cold_topics(),
        }
        return self.results

    def _calculate_trend(self, year_counts: dict) -> dict:
        """
        Calculate linear regression trend from year:count mapping.
        Returns slope, direction, p-value, and recent momentum.
        """
        if len(year_counts) < 3:
            return {
                "slope": 0.0,
                "direction": "Insufficient Data",
                "p_value": 1.0,
                "r_squared": 0.0,
                "recent_momentum": "N/A",
            }

        years = np.array(sorted(year_counts.keys()))
        counts = np.array([year_counts.get(y, 0) for y in years])

        # Linear regression
        slope, intercept, r_value, p_value, std_err = stats.linregress(years, counts)

        # Classify direction
        if slope > self.RISING_THRESHOLD:
            direction = "Rising"
        elif slope < self.FALLING_THRESHOLD:
            direction = "Falling"
        else:
            direction = "Stable"

        # Recent momentum: compare last 3 years avg vs overall avg
        if len(years) >= 4:
            recent_avg = np.mean(counts[-3:])
            historical_avg = np.mean(counts[:-3])
            if historical_avg > 0:
                momentum_ratio = recent_avg / historical_avg
                if momentum_ratio > 1.3:
                    recent_momentum = "Accelerating"
                elif momentum_ratio < 0.7:
                    recent_momentum = "Decelerating"
                else:
                    recent_momentum = "Steady"
            else:
                recent_momentum = "New Entry"
        else:
            recent_momentum = "N/A"

        return {
            "slope": round(slope, 4),
            "direction": direction,
            "p_value": round(p_value, 4),
            "r_squared": round(r_value ** 2, 4),
            "recent_momentum": recent_momentum,
        }

    def chapter_trends(self) -> pd.DataFrame:
        """Calculate trend for each chapter within each subject."""
        rows = []

        for (subject, chapter), group in self.df.groupby(["Subject", "Chapter_Name"]):
            year_counts = group.groupby("Year")["Question_ID"].count().to_dict()

            # Fill missing years with 0
            full_counts = {y: year_counts.get(y, 0) for y in self.years}

            trend = self._calculate_trend(full_counts)
            total_qs = sum(full_counts.values())
            avg_per_year = round(total_qs / len(self.years), 2)

            rows.append({
                "Subject": subject,
                "Chapter_Name": chapter,
                "Total_Questions": total_qs,
                "Avg_Per_Year": avg_per_year,
                "Years_Appeared": sum(1 for v in full_counts.values() if v > 0),
                "Slope": trend["slope"],
                "Direction": trend["direction"],
                "P_Value": trend["p_value"],
                "R_Squared": trend["r_squared"],
                "Recent_Momentum": trend["recent_momentum"],
                "Year_Counts": full_counts,
            })

        result = pd.DataFrame(rows)
        return result.sort_values(["Subject", "Slope"], ascending=[True, False])

    def topic_trends(self) -> pd.DataFrame:
        """Calculate trend for each topic within each chapter."""
        rows = []

        for (subject, chapter, topic), group in self.df.groupby(
            ["Subject", "Chapter_Name", "Topic_Name"]
        ):
            year_counts = group.groupby("Year")["Question_ID"].count().to_dict()
            full_counts = {y: year_counts.get(y, 0) for y in self.years}
            trend = self._calculate_trend(full_counts)

            rows.append({
                "Subject": subject,
                "Chapter_Name": chapter,
                "Topic_Name": topic,
                "Total_Questions": sum(full_counts.values()),
                "Slope": trend["slope"],
                "Direction": trend["direction"],
                "Recent_Momentum": trend["recent_momentum"],
            })

        result = pd.DataFrame(rows)
        return result.sort_values(["Subject", "Slope"], ascending=[True, False])

    def difficulty_trends(self) -> pd.DataFrame:
        """Track how difficulty distribution changes over years."""
        rows = []
        for subject, group in self.df.groupby("Subject"):
            for year, ygroup in group.groupby("Year"):
                diff_dist = ygroup["Difficulty_Level"].value_counts().to_dict()
                total = len(ygroup)
                rows.append({
                    "Subject": subject,
                    "Year": year,
                    "Easy_Pct": round(diff_dist.get("Easy", 0) / total * 100, 1),
                    "Medium_Pct": round(diff_dist.get("Medium", 0) / total * 100, 1),
                    "Hard_Pct": round(diff_dist.get("Hard", 0) / total * 100, 1),
                    "Avg_Difficulty": round(ygroup["Difficulty_Score"].mean(), 2),
                })

        return pd.DataFrame(rows)

    def hot_topics(self, top_n: int = 10) -> pd.DataFrame:
        """Get top N rising topics across all subjects."""
        trends = self.chapter_trends()
        hot = trends[trends["Direction"] == "Rising"].nlargest(top_n, "Slope")
        return hot[["Subject", "Chapter_Name", "Slope", "Avg_Per_Year", "Recent_Momentum"]]

    def cold_topics(self, top_n: int = 10) -> pd.DataFrame:
        """Get top N declining topics across all subjects."""
        trends = self.chapter_trends()
        cold = trends[trends["Direction"] == "Falling"].nsmallest(top_n, "Slope")
        return cold[["Subject", "Chapter_Name", "Slope", "Avg_Per_Year", "Recent_Momentum"]]


if __name__ == "__main__":
    from backend.data.loader import load_master_dataset

    df = load_master_dataset()
    detector = TrendDetector(df)
    results = detector.run_all()

    print("\n=== 🔥 HOT CHAPTERS (Rising) ===")
    print(results["hot_topics"].to_string(index=False))

    print("\n=== ❄️ COLD CHAPTERS (Falling) ===")
    print(results["cold_topics"].to_string(index=False))

    print("\n=== DIFFICULTY TREND ===")
    print(results["difficulty_trends"].to_string(index=False))
