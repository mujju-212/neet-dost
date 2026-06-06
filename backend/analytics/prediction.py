"""
NEET Dost — Prediction Engine
================================
Combines weightage, trend, and gap scores into a single weighted
prediction score for each chapter/topic. Produces a ranked list
of "most likely to appear in next NEET" topics.

Formula:
    Prediction_Score = (Frequency × 0.40) + (Trend × 0.35) + (Gap × 0.25)

Where:
    - Frequency = normalized chapter weightage (0-1)
    - Trend = normalized slope value (0-1), higher = rising
    - Gap = normalized overdue score (0-1), higher = more overdue
"""

import pandas as pd
import numpy as np
from backend.analytics.weightage import WeightageAnalyzer
from backend.analytics.trends import TrendDetector
from backend.analytics.gaps import GapAnalyzer


class PredictionEngine:
    """
    Combines all analytics signals into a unified prediction score.
    Predicts which chapters/topics are most likely to appear in the next NEET exam.
    """

    # Weight configuration for the prediction formula
    WEIGHT_FREQUENCY = 0.40
    WEIGHT_TREND = 0.35
    WEIGHT_GAP = 0.25

    def __init__(self, df: pd.DataFrame):
        self.df = df
        self.latest_year = df["Year"].max()

        # Run all upstream analyzers
        print("Running Weightage Analyzer...")
        self.weightage = WeightageAnalyzer(df)
        self.weightage_results = self.weightage.run_all()

        print("Running Trend Detector...")
        self.trends = TrendDetector(df)
        self.trend_results = self.trends.run_all()

        print("Running Gap Analyzer...")
        self.gaps = GapAnalyzer(df)
        self.gap_results = self.gaps.run_all()

    def _normalize(self, series: pd.Series) -> pd.Series:
        """Min-max normalize a series to [0, 1]."""
        min_val = series.min()
        max_val = series.max()
        if max_val == min_val:
            return pd.Series(0.5, index=series.index)
        return (series - min_val) / (max_val - min_val)

    def predict_chapters(self) -> pd.DataFrame:
        """
        Generate prediction scores for each chapter.
        Returns ranked DataFrame with prediction scores and contributing factors.
        """
        # Get data from each analyzer
        weightage_df = self.weightage_results["chapter_weightage"][
            ["Subject", "Chapter_Name", "Count", "Percentage", "Avg_Per_Year"]
        ].copy()

        trend_df = self.trend_results["chapter_trends"][
            ["Subject", "Chapter_Name", "Slope", "Direction", "Recent_Momentum"]
        ].copy()

        gap_df = self.gap_results["chapter_gaps"][
            ["Subject", "Chapter_Name", "years_since_last", "overdue_score", "is_overdue"]
        ].copy()

        # Merge all three
        merged = weightage_df.merge(trend_df, on=["Subject", "Chapter_Name"], how="outer")
        merged = merged.merge(gap_df, on=["Subject", "Chapter_Name"], how="outer")

        # Fill NaN
        merged["Count"] = merged["Count"].fillna(0)
        merged["Percentage"] = merged["Percentage"].fillna(0)
        merged["Slope"] = merged["Slope"].fillna(0)
        merged["overdue_score"] = merged["overdue_score"].fillna(0)

        # Normalize each component to [0, 1] within each subject
        result_rows = []
        for subject, group in merged.groupby("Subject"):
            g = group.copy()

            # Normalize frequency (higher count = higher score)
            g["Freq_Score"] = self._normalize(g["Count"])

            # Normalize trend (higher slope = higher score)
            # Shift slope so negative slopes get low scores
            g["Trend_Score"] = self._normalize(g["Slope"])

            # Normalize gap (higher overdue = higher score, but cap it)
            g["Gap_Score"] = self._normalize(g["overdue_score"].clip(upper=5))

            # Compute final prediction score
            g["Prediction_Score"] = (
                g["Freq_Score"] * self.WEIGHT_FREQUENCY +
                g["Trend_Score"] * self.WEIGHT_TREND +
                g["Gap_Score"] * self.WEIGHT_GAP
            ).round(4)

            # Confidence level based on data availability
            g["Confidence"] = g.apply(
                lambda row: "High" if row["Count"] >= 20 and pd.notna(row.get("Slope"))
                else "Medium" if row["Count"] >= 10
                else "Low",
                axis=1
            )

            result_rows.append(g)

        result = pd.concat(result_rows, ignore_index=True)

        # Rank within subject
        result["Rank"] = result.groupby("Subject")["Prediction_Score"].rank(
            ascending=False, method="min"
        ).astype(int)

        # Select and order columns
        columns = [
            "Rank", "Subject", "Chapter_Name",
            "Prediction_Score", "Freq_Score", "Trend_Score", "Gap_Score",
            "Count", "Avg_Per_Year", "Direction", "Recent_Momentum",
            "years_since_last", "is_overdue", "Confidence"
        ]
        result = result[columns].sort_values(["Subject", "Rank"])

        return result

    def predict_topics(self, top_n: int = 20) -> pd.DataFrame:
        """
        Generate prediction scores at topic level (finer granularity).
        Returns top N predicted topics per subject.
        """
        rows = []

        for (subject, chapter, topic), group in self.df.groupby(
            ["Subject", "Chapter_Name", "Topic_Name"]
        ):
            total = len(group)
            years_appeared = sorted(group["Year"].unique())
            last_year = max(years_appeared)
            years_since = self.latest_year - last_year

            # Frequency component
            freq = total

            # Simple trend: compare recent (last 4 years) vs earlier
            recent_cutoff = self.latest_year - 3
            recent_count = len(group[group["Year"] >= recent_cutoff])
            early_count = len(group[group["Year"] < recent_cutoff])
            early_years = len([y for y in self.df["Year"].unique() if y < recent_cutoff])
            recent_years = len([y for y in self.df["Year"].unique() if y >= recent_cutoff])

            recent_rate = recent_count / max(recent_years, 1)
            early_rate = early_count / max(early_years, 1)
            trend_signal = recent_rate - early_rate

            # Gap component
            if len(years_appeared) >= 2:
                gaps = [years_appeared[i+1] - years_appeared[i] for i in range(len(years_appeared)-1)]
                avg_gap = np.mean(gaps)
                gap_signal = years_since / max(avg_gap, 1)
            else:
                gap_signal = years_since / 3  # Default

            rows.append({
                "Subject": subject,
                "Chapter_Name": chapter,
                "Topic_Name": topic,
                "Total_Questions": total,
                "Last_Appeared": last_year,
                "Years_Since_Last": years_since,
                "Trend_Signal": round(trend_signal, 3),
                "Gap_Signal": round(gap_signal, 2),
            })

        result = pd.DataFrame(rows)

        # Normalize and score per subject
        final_rows = []
        for subject, group in result.groupby("Subject"):
            g = group.copy()
            g["Freq_Norm"] = self._normalize(g["Total_Questions"])
            g["Trend_Norm"] = self._normalize(g["Trend_Signal"])
            g["Gap_Norm"] = self._normalize(g["Gap_Signal"].clip(upper=5))

            g["Prediction_Score"] = (
                g["Freq_Norm"] * self.WEIGHT_FREQUENCY +
                g["Trend_Norm"] * self.WEIGHT_TREND +
                g["Gap_Norm"] * self.WEIGHT_GAP
            ).round(4)

            final_rows.append(g.nlargest(top_n, "Prediction_Score"))

        return pd.concat(final_rows, ignore_index=True).sort_values(
            ["Subject", "Prediction_Score"], ascending=[True, False]
        )

    def generate_full_report(self) -> dict:
        """Generate complete prediction report with all components."""
        chapter_predictions = self.predict_chapters()
        topic_predictions = self.predict_topics(top_n=15)

        return {
            "chapter_predictions": chapter_predictions,
            "topic_predictions": topic_predictions,
            "weightage": self.weightage_results,
            "trends": self.trend_results,
            "gaps": self.gap_results,
            "metadata": {
                "latest_year": int(self.latest_year),
                "total_questions": len(self.df),
                "subjects": sorted(self.df["Subject"].unique().tolist()),
                "years_covered": sorted(self.df["Year"].unique().tolist()),
                "weights": {
                    "frequency": self.WEIGHT_FREQUENCY,
                    "trend": self.WEIGHT_TREND,
                    "gap": self.WEIGHT_GAP,
                }
            }
        }


if __name__ == "__main__":
    from backend.data.loader import load_master_dataset

    df = load_master_dataset()
    engine = PredictionEngine(df)

    print("\n" + "=" * 70)
    print("📊 NEET CHAPTER PREDICTIONS — Next Exam Forecast")
    print("=" * 70)

    predictions = engine.predict_chapters()

    for subject in sorted(predictions["Subject"].unique()):
        subj_data = predictions[predictions["Subject"] == subject].head(10)
        print(f"\n--- {subject} (Top 10 Predicted Chapters) ---")
        print(subj_data[[
            "Rank", "Chapter_Name", "Prediction_Score",
            "Direction", "Recent_Momentum", "Avg_Per_Year", "Confidence"
        ]].to_string(index=False))

    print("\n" + "=" * 70)
    print("🔮 TOP PREDICTED TOPICS (Per Subject)")
    print("=" * 70)
    topic_preds = engine.predict_topics(top_n=10)
    for subject in sorted(topic_preds["Subject"].unique()):
        subj_data = topic_preds[topic_preds["Subject"] == subject]
        print(f"\n--- {subject} ---")
        print(subj_data[[
            "Chapter_Name", "Topic_Name", "Prediction_Score",
            "Total_Questions", "Last_Appeared"
        ]].to_string(index=False))
