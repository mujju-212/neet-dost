"""
NEET Dost — Prediction Engine v2
================================
Formula: Freq×0.35 + Trend×0.30 + Gap×0.20 + Streak×0.15

Improvements over v1:
- Recency-weighted frequency (recent 3 yrs count 2×)
- Streak bonus for chapters in 3+ consecutive recent years
- Confidence as 0–99% integer (not just High/Med/Low)
- Human-readable "reasons" list per chapter
- Expected questions range per chapter
"""
import pandas as pd
import numpy as np
from backend.analytics.weightage import WeightageAnalyzer
from backend.analytics.trends import TrendDetector
from backend.analytics.gaps import GapAnalyzer


class PredictionEngine:
    WEIGHT_FREQUENCY = 0.35
    WEIGHT_TREND     = 0.30
    WEIGHT_GAP       = 0.20
    WEIGHT_STREAK    = 0.15

    def __init__(self, df: pd.DataFrame):
        self.df = df
        self.latest_year = int(df["Year"].max())
        self.all_years = sorted(df["Year"].unique().tolist())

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
        lo, hi = series.min(), series.max()
        if hi == lo:
            return pd.Series(0.5, index=series.index)
        return (series - lo) / (hi - lo)

    def _recency_count(self, chapter: str, subject: str) -> float:
        grp = self.df[(self.df["Subject"] == subject) & (self.df["Chapter_Name"] == chapter)]
        cutoff = self.latest_year - 2
        return float(len(grp[grp["Year"] >= cutoff]) * 2 + len(grp[grp["Year"] < cutoff]))

    def _streak(self, chapter: str, subject: str) -> float:
        grp = self.df[(self.df["Subject"] == subject) & (self.df["Chapter_Name"] == chapter)]
        years_set = set(grp["Year"].unique())
        window = [y for y in self.all_years if y >= self.latest_year - 3]
        if not window:
            return 0.0
        return sum(1 for y in window if y in years_set) / len(window)

    def _confidence_pct(self, count: float, streak: float,
                        freq: float, trend: float, gap: float) -> int:
        base = freq * 40 + trend * 30 + gap * 15 + streak * 15
        factor = 1.0 if count >= 20 else 0.88 if count >= 10 else 0.72 if count >= 5 else 0.55
        return min(99, max(10, int(round(base * 100 * factor))))

    def _label(self, score: int) -> str:
        return "High" if score >= 75 else "Medium" if score >= 50 else "Low"

    def _reasons(self, row: pd.Series) -> list:
        r = []
        count = int(row.get("Count", 0))
        freq  = float(row.get("Freq_Score", 0))
        trend = float(row.get("Trend_Score", 0))
        streak = float(row.get("Streak_Score", 0))
        direction = str(row.get("Direction", "Stable"))
        momentum  = str(row.get("Recent_Momentum", ""))
        ysl = row.get("years_since_last")
        overdue = bool(row.get("is_overdue", False))
        avg_per_year = float(row.get("Avg_Per_Year", 0))

        if freq >= 0.7:
            r.append(f"High historical frequency — {count} questions across NEET papers.")
        elif freq >= 0.4:
            r.append(f"Moderate frequency — {count} questions in NEET history.")
        else:
            r.append(f"Low frequency chapter ({count} questions), but other signals are strong.")

        if direction == "Rising":
            r.append(f"Upward trend — questions increasing recently ({momentum}).")
        elif direction == "Stable":
            r.append("Consistently stable pattern across years.")
        else:
            r.append(f"Declining trend, but gap increases return probability ({momentum}).")

        if streak >= 0.75:
            r.append("Appeared in 3–4 consecutive recent years — very consistent.")
        elif streak >= 0.5:
            r.append("Appeared in most recent years — shows continuity.")

        if overdue and ysl:
            r.append(f"Overdue — not seen for {int(ysl)} year(s); historically returns after gaps.")
        elif ysl == 1:
            r.append("Appeared last year — possible repeat.")

        if avg_per_year >= 3:
            r.append(f"Core chapter: avg {avg_per_year:.1f} Qs/year.")
        elif avg_per_year >= 1.5:
            r.append(f"Regular chapter: avg {avg_per_year:.1f} Qs/year.")

        return r or ["Moderate signals across frequency, trend and gap."]

    def _expected_q(self, avg_per_year: float, trend: float) -> dict:
        base = max(1, round(avg_per_year))
        if trend >= 0.7:
            lo, hi = base, base + 2
        elif trend >= 0.4:
            lo, hi = max(1, base - 1), base + 1
        else:
            lo, hi = max(1, base - 1), base
        return {"low": int(lo), "high": int(hi), "marks_low": int(lo * 4), "marks_high": int(hi * 4)}

    def predict_chapters(self) -> pd.DataFrame:
        w_df = self.weightage_results["chapter_weightage"][
            ["Subject", "Chapter_Name", "Count", "Percentage", "Avg_Per_Year"]].copy()
        t_df = self.trend_results["chapter_trends"][
            ["Subject", "Chapter_Name", "Slope", "Direction", "Recent_Momentum"]].copy()
        g_df = self.gap_results["chapter_gaps"][
            ["Subject", "Chapter_Name", "years_since_last", "overdue_score", "is_overdue"]].copy()

        merged = w_df.merge(t_df, on=["Subject", "Chapter_Name"], how="outer")
        merged = merged.merge(g_df, on=["Subject", "Chapter_Name"], how="outer")
        for col in ["Count", "Percentage", "Slope", "overdue_score", "Avg_Per_Year"]:
            merged[col] = merged[col].fillna(0)

        merged["Recency_Count"] = merged.apply(
            lambda r: self._recency_count(r["Chapter_Name"], r["Subject"]), axis=1)
        merged["Streak_Score"] = merged.apply(
            lambda r: self._streak(r["Chapter_Name"], r["Subject"]), axis=1)

        rows = []
        for subject, grp in merged.groupby("Subject"):
            g = grp.copy()
            g["Freq_Score"]  = self._normalize(g["Recency_Count"])
            g["Trend_Score"] = self._normalize(g["Slope"])
            g["Gap_Score"]   = self._normalize(g["overdue_score"].clip(upper=5))

            g["Prediction_Score"] = (
                g["Freq_Score"]  * self.WEIGHT_FREQUENCY +
                g["Trend_Score"] * self.WEIGHT_TREND +
                g["Gap_Score"]   * self.WEIGHT_GAP +
                g["Streak_Score"]* self.WEIGHT_STREAK
            ).round(4)

            g["Confidence_Score"] = g.apply(
                lambda r: self._confidence_pct(r["Count"], r["Streak_Score"],
                                               r["Freq_Score"], r["Trend_Score"], r["Gap_Score"]), axis=1)
            g["Confidence"] = g["Confidence_Score"].apply(self._label)
            g["Reasons"]    = g.apply(self._reasons, axis=1)
            g["Expected_Q"] = g.apply(
                lambda r: self._expected_q(r["Avg_Per_Year"], r["Trend_Score"]), axis=1)
            rows.append(g)

        result = pd.concat(rows, ignore_index=True)
        result["Rank"] = result.groupby("Subject")["Prediction_Score"].rank(
            ascending=False, method="min").astype(int)

        keep = ["Rank","Subject","Chapter_Name","Prediction_Score","Freq_Score",
                "Trend_Score","Gap_Score","Streak_Score","Confidence_Score","Confidence",
                "Count","Avg_Per_Year","Direction","Recent_Momentum",
                "years_since_last","is_overdue","Percentage","Reasons","Expected_Q"]
        result = result[[c for c in keep if c in result.columns]].sort_values(["Subject","Rank"])
        return result

    def predict_topics(self, top_n: int = 20) -> pd.DataFrame:
        rows = []
        for (subject, chapter, topic), grp in self.df.groupby(
                ["Subject", "Chapter_Name", "Topic_Name"]):
            total = len(grp)
            years_appeared = sorted(grp["Year"].unique())
            last_year  = max(years_appeared)
            years_since = self.latest_year - last_year

            cutoff = self.latest_year - 3
            recent_count = len(grp[grp["Year"] >= cutoff])
            early_count  = len(grp[grp["Year"] <  cutoff])
            early_years  = len([y for y in self.df["Year"].unique() if y < cutoff])
            recent_years = len([y for y in self.df["Year"].unique() if y >= cutoff])

            trend_signal = (recent_count / max(recent_years, 1)) - (early_count / max(early_years, 1))

            if len(years_appeared) >= 2:
                gaps = [years_appeared[i+1]-years_appeared[i] for i in range(len(years_appeared)-1)]
                gap_signal = years_since / max(np.mean(gaps), 1)
            else:
                gap_signal = years_since / 3

            rows.append({
                "Subject": subject, "Chapter_Name": chapter, "Topic_Name": topic,
                "Total_Questions": total, "Last_Appeared": last_year,
                "Years_Since_Last": years_since,
                "Trend_Signal": round(trend_signal, 3),
                "Gap_Signal": round(gap_signal, 2),
                "years_appeared": years_appeared,
            })

        result = pd.DataFrame(rows)
        final = []
        for subject, grp in result.groupby("Subject"):
            g = grp.copy()
            g["Freq_Norm"]  = self._normalize(g["Total_Questions"])
            g["Trend_Norm"] = self._normalize(g["Trend_Signal"])
            g["Gap_Norm"]   = self._normalize(g["Gap_Signal"].clip(upper=5))
            g["Prediction_Score"] = (
                g["Freq_Norm"] * self.WEIGHT_FREQUENCY +
                g["Trend_Norm"]* self.WEIGHT_TREND +
                g["Gap_Norm"]  * self.WEIGHT_GAP
            ).round(4)
            final.append(g.nlargest(top_n, "Prediction_Score"))

        return pd.concat(final, ignore_index=True).sort_values(
            ["Subject", "Prediction_Score"], ascending=[True, False])

    def generate_full_report(self) -> dict:
        chapter_predictions = self.predict_chapters()
        topic_predictions   = self.predict_topics(top_n=15)
        return {
            "chapter_predictions": chapter_predictions,
            "topic_predictions":   topic_predictions,
            "weightage": self.weightage_results,
            "trends":    self.trend_results,
            "gaps":      self.gap_results,
            "metadata": {
                "latest_year":     int(self.latest_year),
                "total_questions": len(self.df),
                "subjects":        sorted(self.df["Subject"].unique().tolist()),
                "years_covered":   sorted(self.df["Year"].unique().tolist()),
                "weights": {
                    "frequency": self.WEIGHT_FREQUENCY,
                    "trend":     self.WEIGHT_TREND,
                    "gap":       self.WEIGHT_GAP,
                    "streak":    self.WEIGHT_STREAK,
                }
            }
        }


if __name__ == "__main__":
    from backend.data.loader import load_master_dataset
    df = load_master_dataset()
    engine = PredictionEngine(df)
    predictions = engine.predict_chapters()
    for subject in sorted(predictions["Subject"].unique()):
        subj_data = predictions[predictions["Subject"] == subject].head(10)
        print(f"\n--- {subject} (Top 10) ---")
        print(subj_data[["Rank","Chapter_Name","Prediction_Score","Confidence_Score","Confidence","Direction"]].to_string(index=False))
