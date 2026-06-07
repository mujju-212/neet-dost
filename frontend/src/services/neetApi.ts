import { NativeModules, Platform } from 'react-native';
import { colors } from '../theme/tokens';
import type {
  AnalyticsData,
  ChapterDetailData,
  ChapterQuestionItem,
  ChapterTopicItem,
  DifficultySplit,
  GapItem,
  HomeData,
  NotificationItem,
  QuestionBrowserChapter,
  PredictionItem,
  PredictionsData,
  ProfileData,
  QuestionDetailData,
  SubjectFilter,
  TrendSeries,
  TrendTopic,
  WeightageItem,
} from '../types';

// #region debug-point A:expo-api-connection
const DEBUG_SERVER_URL = 'http://192.168.1.128:7777/event';
const DEBUG_SESSION_ID = 'expo-api-connection';
const reportDebugEvent = (hypothesisId: string, msg: string, data: Record<string, unknown>) =>
  fetch(DEBUG_SERVER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: DEBUG_SESSION_ID,
      runId: 'post-fix',
      hypothesisId,
      location: 'frontend/src/services/neetApi.ts',
      msg,
      data,
      ts: Date.now(),
    }),
  }).catch(() => {});
// #endregion

const STATIC_COPY = {
  aiInsight: {
    title: 'AI Insight',
    eyebrow: 'BETA',
    description: 'Your analytics are powered by your full NEET question dataset.',
    cta: 'Explore insights',
  },
  explainer: {
    title: 'How it works',
    description: 'Predictions are based on historical NEET patterns across years.',
    cta: 'Learn more',
  },
  recommendation: {
    title: 'AI Recommendation',
    description: 'Start with the highest probability chapters, then cover your weak areas.',
    cta: 'Personalized Study Plan',
  },
};

function getBundleHostname(): string | null {
  const scriptURL = (NativeModules as any)?.SourceCode?.scriptURL as string | undefined;
  if (!scriptURL) return null;
  try {
    return new URL(scriptURL).hostname || null;
  } catch {
    const match = scriptURL.match(/^https?:\/\/([^:/?#]+)/i);
    return match?.[1] ?? null;
  }
}

function getWebHostname(): string | null {
  if (Platform.OS !== 'web') return null;
  const hostname = globalThis.location?.hostname;
  return hostname ? hostname : null;
}

function resolveApiBaseUrl() {
  const envUrl = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').trim();
  const bundleHost = getBundleHostname();
  const webHost = getWebHostname();
  const isLocalHost = (host: string) => host === '127.0.0.1' || host === 'localhost';
  const isPrivateIpv4Host = (host: string) =>
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);

  if (envUrl) {
    try {
      const url = new URL(envUrl);
      if (bundleHost && isLocalHost(url.hostname)) {
        url.hostname = bundleHost;
      }
      if (webHost && url.hostname !== webHost && (isLocalHost(url.hostname) || isPrivateIpv4Host(url.hostname))) {
        url.hostname = webHost;
      }
      const resolvedUrl = url.toString().replace(/\/$/, '');
      // #region debug-point B:resolved-api-base
      reportDebugEvent('A', '[DEBUG] Resolved API base URL from env.', {
        envUrl,
        bundleHost,
        webHost,
        platform: Platform.OS,
        resolvedUrl,
      });
      // #endregion
      return resolvedUrl;
    } catch {
      const resolvedUrl = envUrl.replace(/\/$/, '');
      // #region debug-point B:resolved-api-base-fallback
      reportDebugEvent('A', '[DEBUG] Resolved API base URL from env fallback.', {
        envUrl,
        bundleHost,
        webHost,
        platform: Platform.OS,
        resolvedUrl,
      });
      // #endregion
      return resolvedUrl;
    }
  }

  let resolvedUrl: string;
  if (bundleHost) {
    if (Platform.OS === 'android' && isLocalHost(bundleHost)) {
      resolvedUrl = 'http://10.0.2.2:8000';
    } else if (Platform.OS !== 'android' && isLocalHost(bundleHost)) {
      resolvedUrl = 'http://127.0.0.1:8000';
    } else {
      resolvedUrl = `http://${bundleHost}:8000`;
    }
  } else if (Platform.OS === 'android') {
    resolvedUrl = 'http://10.0.2.2:8000';
  } else {
    resolvedUrl = 'http://127.0.0.1:8000';
  }
  // #region debug-point C:resolved-api-base-fallback
  reportDebugEvent('B', '[DEBUG] Resolved API base URL from fallback path.', {
    envUrl,
    bundleHost,
    webHost,
    platform: Platform.OS,
    resolvedUrl,
  });
  // #endregion
  return resolvedUrl;
}

const API_BASE_URL = resolveApiBaseUrl();

const SUBJECT_STYLES: Record<string, { icon: string; accent: string; softAccent: string; status: string; tone: 'trending' | 'stable' | 'rising' }> = {
  Biology: { icon: 'leaf', accent: '#DFF0B6', softAccent: '#F1F8DF', status: 'Trending', tone: 'trending' },
  Chemistry: { icon: 'flask-outline', accent: '#DCD7FF', softAccent: '#F1EEFF', status: 'Stable', tone: 'stable' },
  Physics: { icon: 'atom-variant', accent: '#D6E4FF', softAccent: '#EFF4FF', status: 'Rising', tone: 'rising' },
};

export async function getJson<T>(path: string): Promise<T> {
  const requestUrl = `${API_BASE_URL}${path}`;
  // #region debug-point D:request-start
  reportDebugEvent('C', '[DEBUG] Starting API request.', {
    path,
    requestUrl,
  });
  // #endregion
  const response = await fetch(requestUrl).catch((error: unknown) => {
    // #region debug-point E:request-failure
    reportDebugEvent('D', '[DEBUG] API request failed before response.', {
      path,
      requestUrl,
      error: error instanceof Error ? error.message : String(error),
    });
    // #endregion
    throw error;
  });
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json() as Promise<T>;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function subjectIcon(subject: string) {
  return SUBJECT_STYLES[subject]?.icon ?? 'star-four-points-outline';
}

function buildDifficulty(items: Array<Record<string, number>>): DifficultySplit[] {
  let easy = 0;
  let medium = 0;
  let hard = 0;
  items.forEach((row) => {
    easy += Number(row.Easy ?? 0);
    medium += Number(row.Medium ?? 0);
    hard += Number(row.Hard ?? 0);
  });
  const total = easy + medium + hard || 1;
  return [
    { label: 'Easy', percentage: Math.round((easy / total) * 100), count: easy, color: colors.green },
    { label: 'Medium', percentage: Math.round((medium / total) * 100), count: medium, color: colors.yellow },
    { label: 'Hard', percentage: Math.round((hard / total) * 100), count: hard, color: colors.red },
  ];
}

function extractYearsFromTrends(items: Array<Record<string, any>>): number[] {
  const yearSet = new Set<number>();
  items.forEach((item) => {
    const yearCounts = item.Year_Counts ?? {};
    Object.keys(yearCounts).forEach((year) => yearSet.add(Number(year)));
  });
  return Array.from(yearSet).sort((a, b) => a - b);
}

function sparklineFromYearCounts(yearCounts: Record<string, number>, years: number[]): number[] {
  return years.map((year) => Number(yearCounts?.[String(year)] ?? 0));
}

function buildTrendSeries(
  items: Array<Record<string, any>>,
  subject: SubjectFilter,
  years: number[],
): TrendSeries[] {
  const filtered = items
    .filter((item) => (subject === 'All' ? true : item.Subject === subject))
    .sort((a, b) => b.Slope - a.Slope)
    .slice(0, 3);
  return filtered.map((item, index) => ({
    label: item.Chapter_Name,
    color: index === 0 ? colors.limeDeep : index === 1 ? colors.violet : '#76A8FF',
    values: sparklineFromYearCounts(item.Year_Counts ?? {}, years),
  }));
}

function buildTrendTopics(
  items: Array<Record<string, any>>,
  subject: SubjectFilter,
  years: number[],
  direction: string,
  color: string,
): TrendTopic[] {
  return items
    .filter((item) => (subject === 'All' ? true : item.Subject === subject) && item.Direction === direction)
    .sort((a, b) => Math.abs(b.Slope) - Math.abs(a.Slope))
    .slice(0, 3)
    .map((item) => ({
      title: item.Chapter_Name,
      subject: item.Subject,
      score: Number(Math.abs(item.Slope).toFixed(2)),
      change: Number(item.Slope.toFixed(2)),
      sentiment: item.Recent_Momentum ?? direction,
      color,
      sparkline: sparklineFromYearCounts(item.Year_Counts ?? {}, years),
      icon: subjectIcon(item.Subject),
    }));
}

function mapOverdue(overdue: Array<Record<string, any>>): HomeData['overdueLikelyNext'] {
  return overdue.slice(0, 3).map((item) => {
    const yearsMissing = Number(item.years_since_last ?? 0);
    const probability = clamp(Math.round((item.overdue_score ?? 0) * 30 + 40), 45, 95);
    return {
      title: item.Chapter_Name,
      subject: item.Subject ?? item.subject,
      badge: `Missing for ${yearsMissing} years`,
      meta: 'probability',
      percentage: `${probability}%`,
      tone: yearsMissing >= 3 ? 'red' : 'orange',
      icon: 'clock-outline',
    };
  });
}

function mapHotTopics(items: Array<Record<string, any>>): HomeData['hotRightNow'] {
  return items.slice(0, 3).map((item) => ({
    title: item.Chapter_Name,
    subject: item.Subject ?? item.subject,
    badge: `${(item.Recent_Momentum ?? 'Rising').toString().toUpperCase()} TREND`,
    meta: 'trend',
    percentage: `${Math.round(Math.abs(item.Slope) * 100)}%`,
    tone: 'lime',
    icon: subjectIcon(item.Subject),
  }));
}

function mapPredictionItems(items: Array<Record<string, any>>): PredictionItem[] {
  return items.map((item) => {
    const confidenceScore = Number(item.Confidence_Score ?? clamp(Math.round((item.Prediction_Score ?? 0) * 100), 10, 99));
    const probability = confidenceScore;
    const confLabel = item.Confidence?.toString().toUpperCase();
    const confidence = confLabel === 'HIGH' ? 'HIGH' as const : confLabel === 'LOW' ? 'LOW' as const : 'MEDIUM' as const;
    const trendDelta = `${item.Trend_Score ? '+' : ''}${Math.round((item.Trend_Score ?? 0) * 10)}%`;
    const sparkline = [
      (item.Freq_Score ?? 0) * 5,
      (item.Trend_Score ?? 0) * 5,
      (item.Gap_Score ?? 0) * 5,
      (item.Trend_Score ?? 0) * 6,
      (item.Freq_Score ?? 0) * 6,
    ].map((val) => Number(val.toFixed(2)));

    const expectedQ = item.Expected_Q ?? { low: 1, high: 2, marks_low: 4, marks_high: 8 };
    const reasons: string[] = Array.isArray(item.Reasons) ? item.Reasons : [];

    return {
      rank: item.Rank,
      chapter: item.Chapter_Name,
      subject: item.Subject,
      classLevel: 'Class 11-12',
      probability,
      confidence,
      confidenceScore,
      trend: `${item.Direction ?? 'Stable'} • ${item.Avg_Per_Year ?? 0} Qs/yr`,
      trendDelta,
      sparkline,
      icon: subjectIcon(item.Subject),
      color: confidence === 'HIGH' ? colors.limeDeep : confidence === 'LOW' ? colors.red : colors.yellow,
      direction: String(item.Direction ?? 'Stable'),
      avgPerYear: Number(item.Avg_Per_Year ?? 0),
      count: Number(item.Count ?? 0),
      weightage: Number(item.Percentage ?? 0),
      streak: Number(item.Streak_Score ?? 0),
      yearsGap: item.years_since_last != null ? Number(item.years_since_last) : null,
      isOverdue: Boolean(item.is_overdue),
      reasons,
      expectedQ,
    };
  });
}

function toPercentage(value: number) {
  return Math.round(value);
}

function difficultyPercentages(dist: Record<string, number>) {
  const easy = Number(dist?.Easy ?? 0);
  const medium = Number(dist?.Medium ?? 0);
  const hard = Number(dist?.Hard ?? 0);
  const total = easy + medium + hard || 1;
  return {
    easy: Math.round((easy / total) * 100),
    medium: Math.round((medium / total) * 100),
    hard: Math.round((hard / total) * 100),
  };
}

function chapterImportance(weightagePct: number) {
  if (weightagePct >= 5) return 'High';
  if (weightagePct >= 3) return 'Medium';
  return 'Low';
}

function buildYearSeries(yearCounts: Record<string, number>) {
  const years = Object.keys(yearCounts ?? {})
    .map((year) => Number(year))
    .sort((a, b) => a - b);
  return years.map((year) => Number(yearCounts?.[String(year)] ?? 0));
}

function normalizeClassLevel(value: unknown) {
  const classValue = String(value ?? '').trim();
  const digits = classValue.replace(/\D+/g, '');
  if (!classValue) return 'Unknown';
  if (classValue.toLowerCase().startsWith('class')) return classValue;
  if (digits) return `Class ${digits}`;
  return classValue;
}

type AnalyticsQuestionItem = {
  subject: string;
  chapter: string;
  topic: string;
  year: number;
  classLevel: string;
  difficulty: string;
};

type AnalyticsTopicPreview = {
  name: string;
  questions: number;
  yearsAppeared: number;
};

function mapAnalyticsQuestions(items: Array<Record<string, any>>): AnalyticsQuestionItem[] {
  return items
    .map((item) => ({
      subject: String(item.Subject ?? item.subject ?? ''),
      chapter: String(item.Chapter_Name ?? item.chapter_name ?? ''),
      topic: String(item.Topic_Name ?? item.topic_name ?? 'Unknown Topic'),
      year: Number(item.Year ?? item.year ?? 0),
      classLevel: normalizeClassLevel(item.Class_Level ?? item.Class ?? item.class_level ?? item.class),
      difficulty: String(item.Difficulty_Level ?? item.difficulty_level ?? 'Medium'),
    }))
    .filter((item) => item.subject && item.chapter && item.year);
}

function mapChapterTopics(
  topics: ChapterQuestionItem[],
  years: number[],
  totalQuestions: number,
): ChapterTopicItem[] {
  const byTopic = new Map<string, ChapterQuestionItem[]>();
  topics.forEach((topic) => {
    const name = topic.topic || 'Unknown Topic';
    if (!byTopic.has(name)) byTopic.set(name, []);
    byTopic.get(name)!.push(topic);
  });

  return Array.from(byTopic.entries())
    .map(([name, items]) => {
      const easyCount = items.filter((item) => item.difficulty === 'Easy').length;
      const mediumCount = items.filter((item) => item.difficulty === 'Medium').length;
      const hardCount = items.filter((item) => item.difficulty === 'Hard').length;
      const yearSet = new Set(items.map((item) => item.year).filter(Boolean));
      const sortedYears = Array.from(yearSet).sort((a, b) => a - b);
      const yearCounts = years.map((year) => items.filter((item) => item.year === year).length);
      const avgGap = sortedYears.length > 1
        ? `${((sortedYears.slice(1).reduce((sum, year, index) => sum + (year - sortedYears[index]), 0)) / (sortedYears.length - 1)).toFixed(1)} yrs`
        : '—';

      return {
        name,
        questions: items.length,
        weightage: totalQuestions > 0 ? `${(Math.round((items.length / totalQuestions) * 1000) / 10).toFixed(1)}%` : '0.0%',
        accuracy: items.length ? Math.round((easyCount / items.length) * 100) : 0,
        easyCount,
        mediumCount,
        hardCount,
        yearsAppeared: sortedYears.length,
        lastAppeared: sortedYears.length ? sortedYears[sortedYears.length - 1] : null,
        avgGap,
        yearCounts,
        gapTimeline: years.map((year) => yearSet.has(year)),
      };
    })
    .sort((a, b) => b.questions - a.questions || a.name.localeCompare(b.name));
}

function mapChapterQuestions(items: Array<Record<string, any>>): ChapterQuestionItem[] {
  return items
    .map((item) => {
      return {
        id: String(item.Question_ID ?? item.question_id ?? ''),
        year: Number(item.Year ?? item.year ?? 0),
        questionText: String(item.Question_Text ?? item.question_text ?? ''),
        difficulty: String(item.Difficulty_Level ?? item.difficulty_level ?? 'Medium'),
        topic: String(item.Topic_Name ?? item.topic_name ?? 'Unknown Topic'),
        classLevel: normalizeClassLevel(item.Class_Level ?? item.Class ?? item.class_level ?? item.class),
        questionNumber: Number(item.Question_Number ?? item.question_number ?? 0),
        setCode: String(item.Set_Code ?? item.set_code ?? ''),
        options: [
          item.Option_A ?? item.option_a,
          item.Option_B ?? item.option_b,
          item.Option_C ?? item.option_c,
          item.Option_D ?? item.option_d,
        ]
          .map((value) => String(value ?? '').trim())
          .filter(Boolean),
        correctAnswer: String(item.Correct_Answer ?? item.correct_answer ?? ''),
      };
    })
    .sort((a, b) => b.year - a.year || a.questionNumber - b.questionNumber);
}

function mapChapterDetailResponse(payload: any, rawQuestions: Array<Record<string, any>>): ChapterDetailData {
  const chapter = payload?.chapter ?? {};
  const weightage = chapter.weightage ?? {};
  const gap = chapter.gap ?? {};
  const trend = chapter.trend ?? {};
  const prediction = chapter.prediction ?? {};
  const questions = mapChapterQuestions(rawQuestions);
  const availableYears = Array.from(new Set(questions.map((item) => item.year).filter(Boolean))).sort((a, b) => a - b);
  const availableClasses = Array.from(new Set(questions.map((item) => item.classLevel).filter(Boolean))).sort();
  const totalQuestions = questions.length || Number(weightage.total_questions ?? chapter.total_questions ?? 0);
  const chapterDifficultyCounts = {
    easy: questions.filter((item) => item.difficulty === 'Easy').length,
    medium: questions.filter((item) => item.difficulty === 'Medium').length,
    hard: questions.filter((item) => item.difficulty === 'Hard').length,
  };
  const difficulty = difficultyPercentages({
    Easy: chapterDifficultyCounts.easy,
    Medium: chapterDifficultyCounts.medium,
    Hard: chapterDifficultyCounts.hard,
  });
  const yearsAppeared = Number(weightage.years_appeared ?? availableYears.length);
  const avgPerYear = Number(
    weightage.avg_per_year
      ?? (totalQuestions && yearsAppeared ? (totalQuestions / yearsAppeared).toFixed(1) : 0),
  );
  const weightagePercent = Number(weightage.percentage ?? 0);
  const predictedProbability = Math.round((prediction.prediction_score ?? 0) * 100);
  const avgLastAppeared = gap.years_since_last != null ? `${gap.years_since_last} yrs` : '—';
  const classLevels = availableClasses.length ? availableClasses.join(' • ') : 'Class 11-12';
  const importance = chapterImportance(weightagePercent);
  const mastery = clamp(100 - Number(weightage.avg_difficulty ?? 2.5) * 18, 30, 95);
  const yearAccuracy = availableYears.length
    ? availableYears.map((year) => questions.filter((item) => item.year === year).length)
    : buildYearSeries(trend.year_counts ?? {});
  const topics = mapChapterTopics(questions, availableYears, totalQuestions);
  const topicTrendLines: TrendSeries[] = topics.slice(0, 4).map((topic, index) => ({
    label: topic.name,
    color: index === 0 ? colors.limeDeep : index === 1 ? colors.violet : index === 2 ? colors.blue : colors.orange,
    values: topic.yearCounts,
  }));
  const topicGapTimeline = topics.slice(0, 6).map((topic) => ({
    topic: topic.name,
    years: topic.gapTimeline,
    totalQuestions: topic.questions,
  }));
  const badge = prediction.confidence?.toString().toUpperCase() === 'HIGH' ? 'High Priority' : `${trend.direction ?? 'Stable'} Trend`;
  const aiInsight = gap.is_overdue
    ? `This chapter is overdue by ${gap.years_since_last ?? 0} years and likely to reappear.`
    : `Trend is ${trend.direction ?? 'Stable'} with ${avgPerYear} questions per year and ${weightagePercent}% chapter weightage.`;
  const overview = `${chapter.chapter_name ?? 'This chapter'} has ${totalQuestions} PYQs across ${yearsAppeared} years, averages ${avgPerYear} questions per year, carries ${weightagePercent}% weightage, and covers ${topics.length} topics.`;

  return {
    chapter: chapter.chapter_name ?? 'Unknown',
    subject: chapter.subject ?? 'Unknown',
    classLevel: classLevels,
    badge,
    mastery: Math.round(mastery),
    totalQuestions,
    avgLastAppeared,
    predictedProbability,
    importance,
    weightage: weightagePercent,
    avgPerYear,
    yearsAppeared,
    totalTopics: topics.length,
    availableYears,
    availableClasses,
    chapterDifficultyCounts,
    aiInsight,
    overview,
    metrics: [
      { label: 'Total Questions', value: String(totalQuestions), icon: 'help-circle-outline' },
      { label: 'Avg / Year', value: String(avgPerYear), icon: 'chart-line' },
      { label: 'Weightage', value: `${weightagePercent}%`, icon: 'percent', highlight: true },
      { label: 'Importance', value: importance, icon: 'star-outline', highlight: true },
      { label: 'Topics', value: String(topics.length), icon: 'tag-multiple-outline' },
      { label: 'Easy', value: String(chapterDifficultyCounts.easy), icon: 'emoticon-outline' },
      { label: 'Medium', value: String(chapterDifficultyCounts.medium), icon: 'scale-balance' },
      { label: 'Hard', value: String(chapterDifficultyCounts.hard), icon: 'flash-outline' },
    ],
    performance: {
      easy: difficulty.easy,
      medium: difficulty.medium,
      hard: difficulty.hard,
      yearAccuracy,
    },
    quickStats: [
      { label: 'First Appeared', value: String(gap.first_appearance ?? '—'), icon: 'calendar-blank-outline' },
      { label: 'Last Appeared', value: String(gap.last_appearance ?? '—'), icon: 'calendar-check-outline' },
      { label: 'Avg Gap', value: gap.avg_gap ? `${gap.avg_gap} yrs` : '—', icon: 'clock-outline' },
      { label: 'Years Appeared', value: String(yearsAppeared), icon: 'calendar-range' },
    ],
    topicTrendLines,
    topicGapTimeline,
    topics,
    questions,
  };
}

function mapQuestionDetailResponse(payload: any): QuestionDetailData {
  const item = payload?.item ?? {};
  const summary = payload?.chapter_summary ?? {};
  const weightage = summary.weightage ?? {};
  const gap = summary.gap ?? {};
  const trend = summary.trend ?? {};
  const difficulty = difficultyPercentages(summary.difficulty_dist ?? {});
  const yearAccuracy = buildYearSeries(summary.year_counts ?? {});
  const options = [item.Option_A, item.Option_B, item.Option_C, item.Option_D].map((value) => String(value ?? ''));
  const shift = item.Set_Code ? `Set ${item.Set_Code}` : item.Question_Number ? `Q${item.Question_Number}` : 'NEET';
  const classLevel = item.Class_Level ? `Class ${item.Class_Level}` : item.Class ? `Class ${item.Class}` : 'Class 11-12';
  const related = Array.isArray(payload?.related_questions) ? payload.related_questions : [];
  const similarQuestions = related.slice(0, 5).map((q: any) => ({
    questionId: String(q.Question_ID ?? q.question_id ?? ''),
    year: Number(q.Year ?? q.year ?? 0),
    shift: q.Set_Code ? `Set ${q.Set_Code}` : q.Question_Number ? `Q${q.Question_Number}` : 'NEET',
    chapter: String(q.Chapter_Name ?? q.chapter_name ?? ''),
    topic: String(q.Topic_Name ?? q.topic_name ?? ''),
    difficulty: String(q.Difficulty_Level ?? q.difficulty_level ?? 'Medium'),
  }));

  return {
    questionId: String(item.Question_ID ?? item.question_id ?? ''),
    year: Number(item.Year ?? item.year ?? 0),
    shift,
    subject: String(item.Subject ?? item.subject ?? 'Unknown'),
    chapter: String(item.Chapter_Name ?? item.chapter_name ?? 'Unknown'),
    topic: String(item.Topic_Name ?? item.topic_name ?? 'Unknown Topic'),
    subjectIcon: subjectIcon(String(item.Subject ?? item.subject ?? '')),
    classLevel,
    difficulty: String(item.Difficulty_Level ?? item.difficulty_level ?? 'Medium'),
    questionType: item.Question_Type ?? item.question_type,
    questionText: String(item.Question_Text ?? item.question_text ?? ''),
    options,
    correctAnswer: String(item.Correct_Answer ?? item.correct_answer ?? ''),
    correctAnswerText: item.Correct_Answer_Text ?? item.correct_answer_text,
    analytics: {
      weightage: Number(weightage.percentage ?? 0),
      avgPerYear: Number(weightage.avg_per_year ?? 0),
      yearsAppeared: Number(weightage.years_appeared ?? 0),
      yearsSinceLast: gap.years_since_last ?? null,
      yearAccuracy,
      difficultyDist: difficulty,
    },
    similarQuestions,
    explanation: item.Explanation ?? item.explanation,
    currentIndex: 1,
    totalQuestions: Number(weightage.total_questions ?? related.length ?? 0),
  };
}

export async function getHomeData(): Promise<HomeData> {
  const [summary, trends, hot, overdue, difficulty, profile] = await Promise.all([
    getJson<any>('/api/analytics/summary'),
    getJson<any>('/api/analytics/trends'),
    getJson<any>('/api/analytics/trends/hot?top_n=3'),
    getJson<any>('/api/analytics/gaps/overdue'),
    getJson<any>('/api/analytics/difficulty'),
    getJson<any>('/api/profile').catch(() => null),
  ]);

  const dataset = summary?.dataset_summary ?? {};
  const totalQuestions = Number(dataset.total_questions ?? 0);
  const yearMin = Number(dataset.years?.min ?? 2014);
  const yearMax = Number(dataset.years?.max ?? 2025);

  const subjects = Array.isArray(summary?.subjects)
    ? summary.subjects.map((item: any) => {
      const style = SUBJECT_STYLES[item.Subject] ?? SUBJECT_STYLES.Biology;
      return {
        subject: item.Subject,
        questions: Number(item.Total_Questions ?? 0),
        chapters: Number(item.Unique_Chapters ?? 0),
        statusLabel: style.status,
        statusTone: style.tone,
        icon: style.icon,
        accent: style.accent,
        softAccent: style.softAccent,
      };
    })
    : [];

  const chapterTrends = Array.isArray(trends?.chapter_trends) ? trends.chapter_trends : [];
  const years = extractYearsFromTrends(chapterTrends);
  const resolvedYears = years.length ? years : [yearMax];
  const totalsByYear: Record<number, number> = {};
  resolvedYears.forEach((year) => (totalsByYear[year] = 0));
  chapterTrends.forEach((item: any) => {
    const counts = item.Year_Counts ?? {};
    Object.keys(counts).forEach((year) => {
      const y = Number(year);
      if (!Number.isFinite(y)) return;
      totalsByYear[y] = (totalsByYear[y] ?? 0) + Number(counts[year] ?? 0);
    });
  });
  const heroTrend = resolvedYears.map((year) => Number(totalsByYear[year] ?? 0));
  const last = heroTrend[heroTrend.length - 1] ?? 0;
  const prev = heroTrend[heroTrend.length - 2] ?? last;
  const deltaPct = prev ? Math.round(((last - prev) / prev) * 100) : 0;
  const growthDelta = `${deltaPct >= 0 ? '+' : ''}${deltaPct}%`;

  return {
    greeting: profile?.profile?.name ?? 'Student',
    hero: {
      totalQuestions,
      years: yearMax - yearMin + 1,
      subjects: Number(dataset.subjects?.length ?? 3),
      growthLabel: 'vs previous year',
      growthDelta,
      trend: heroTrend.length ? heroTrend : [0],
    },
    subjects,
    hotRightNow: Array.isArray(hot?.items) ? mapHotTopics(hot.items) : [],
    overdueLikelyNext: Array.isArray(overdue?.overdue_chapters) ? mapOverdue(overdue.overdue_chapters) : [],
    aiInsight: STATIC_COPY.aiInsight,
    difficulty: Array.isArray(difficulty?.items) ? buildDifficulty(difficulty.items) : buildDifficulty([]),
  };
}

export async function getHomeDataV2(): Promise<import('../types').HomeDataV2> {
  const [summary, difficulty, questions, profile] = await Promise.all([
    getJson<any>('/api/analytics/summary'),
    getJson<any>('/api/analytics/difficulty'),
    getJson<any>('/api/questions?limit=5000'),
    getJson<any>('/api/profile').catch(() => null),
  ]);

  const dataset = summary?.dataset_summary ?? {};
  const totalQuestions = Number(dataset.total_questions ?? 0);
  const totalChapters = Number(dataset.unique_chapters ?? 0);
  const totalTopics = Number(dataset.unique_topics ?? 0);
  const greeting = profile?.profile?.name ?? 'Student';

  // Build subjects with topic counts from summary
  const subjectSummaries = Array.isArray(summary?.subjects) ? summary.subjects : [];
  const subjects = subjectSummaries.map((item: any) => {
    const style = SUBJECT_STYLES[item.Subject] ?? SUBJECT_STYLES.Biology;
    return {
      subject: item.Subject as 'Biology' | 'Chemistry' | 'Physics',
      questions: Number(item.Total_Questions ?? 0),
      chapters: Number(item.Unique_Chapters ?? 0),
      topics: Number(item.Unique_Topics ?? 0),
      statusLabel: style.status,
      statusTone: style.tone as 'trending' | 'stable' | 'rising',
      icon: style.icon,
      accent: style.accent,
      softAccent: style.softAccent,
    };
  });

  // Build year-wise difficulty data from raw questions
  const rawQuestions: any[] = Array.isArray(questions?.items) ? questions.items : [];
  const yearSet = new Set<number>();
  const subjectNames = ['Biology', 'Chemistry', 'Physics'];

  // Count difficulty per year per subject
  const yearSubjectDiff: Record<string, Record<number, { easy: number; medium: number; hard: number }>> = {};
  subjectNames.forEach((s) => { yearSubjectDiff[s] = {}; });
  yearSubjectDiff['All'] = {};

  rawQuestions.forEach((q: any) => {
    const year = Number(q.Year ?? q.year ?? 0);
    const subject = String(q.Subject ?? q.subject ?? '');
    const diff = String(q.Difficulty_Level ?? q.difficulty_level ?? 'Medium');
    if (!year || !subject) return;
    yearSet.add(year);

    for (const key of [subject, 'All']) {
      if (!yearSubjectDiff[key]) yearSubjectDiff[key] = {};
      if (!yearSubjectDiff[key][year]) yearSubjectDiff[key][year] = { easy: 0, medium: 0, hard: 0 };
      if (diff === 'Easy') yearSubjectDiff[key][year].easy++;
      else if (diff === 'Hard') yearSubjectDiff[key][year].hard++;
      else yearSubjectDiff[key][year].medium++;
    }
  });

  const years = Array.from(yearSet).sort((a, b) => a - b);

  const yearDifficulty: Record<string, import('../types').YearDifficultyEntry[]> = {};
  for (const key of ['All', ...subjectNames]) {
    yearDifficulty[key] = years.map((year) => ({
      year,
      easy: yearSubjectDiff[key]?.[year]?.easy ?? 0,
      medium: yearSubjectDiff[key]?.[year]?.medium ?? 0,
      hard: yearSubjectDiff[key]?.[year]?.hard ?? 0,
    }));
  }

  // Build NEET-style table: one row per subject with C11/C12 question counts + marks
  const classCountMap: Record<string, Record<string, number>> = {};
  let totalEasy = 0;
  let totalMedium = 0;
  let totalHard = 0;

  rawQuestions.forEach((q: any) => {
    const subject = String(q.Subject ?? q.subject ?? '');
    const classLevel = String(q.Class_Level ?? q.Class ?? q.class_level ?? '');
    const diff = String(q.Difficulty_Level ?? q.difficulty_level ?? 'Medium');
    if (!subject) return;

    if (!classCountMap[subject]) classCountMap[subject] = {};
    const cls = classLevel.includes('11') ? 'c11' : 'c12';
    classCountMap[subject][cls] = (classCountMap[subject][cls] ?? 0) + 1;

    if (diff === 'Easy') totalEasy++;
    else if (diff === 'Hard') totalHard++;
    else totalMedium++;
  });

  const MARKS_PER_Q = 4;
  const neetTable: import('../types').NeetTableRow[] = subjectNames.map((subject) => {
    const c11Qs = classCountMap[subject]?.c11 ?? 0;
    const c12Qs = classCountMap[subject]?.c12 ?? 0;
    const totalQs = c11Qs + c12Qs;
    return {
      subject,
      c11Qs,
      c11Marks: c11Qs * MARKS_PER_Q,
      c12Qs,
      c12Marks: c12Qs * MARKS_PER_Q,
      totalQs,
      totalMarks: totalQs * MARKS_PER_Q,
    };
  });

  const neetGrandTotal = neetTable.reduce(
    (acc, row) => ({
      c11Qs: acc.c11Qs + row.c11Qs,
      c11Marks: acc.c11Marks + row.c11Marks,
      c12Qs: acc.c12Qs + row.c12Qs,
      c12Marks: acc.c12Marks + row.c12Marks,
      totalQs: acc.totalQs + row.totalQs,
      totalMarks: acc.totalMarks + row.totalMarks,
    }),
    { c11Qs: 0, c11Marks: 0, c12Qs: 0, c12Marks: 0, totalQs: 0, totalMarks: 0 },
  );

  return {
    greeting,
    totalQuestions,
    totalChapters,
    totalTopics,
    totalEasy,
    totalMedium,
    totalHard,
    subjects,
    yearDifficulty,
    years,
    neetTable,
    neetGrandTotal,
  };
}

export type AnalyticsV2Data = {
  years: number[];
  classTable: { subject: string; c11Qs: number; c11Marks: number; c12Qs: number; c12Marks: number; c11Pct: number; c12Pct: number }[];
  classGrandTotal: { c11Qs: number; c11Marks: number; c12Qs: number; c12Marks: number; c11Pct: number; c12Pct: number };
  diffTable: { subject: string; easyQs: number; easyMarks: number; medQs: number; medMarks: number; hardQs: number; hardMarks: number }[];
  diffGrandTotal: { easyQs: number; easyMarks: number; medQs: number; medMarks: number; hardQs: number; hardMarks: number };
  chapterWeightage: Record<string, { chapter: string; questions: number; percentage: number }[]>;
  trendingTopics: { chapter: string; subject: string; appearances: number; totalYears: number; streak: string; topTopics: AnalyticsTopicPreview[] }[];
  gapTopics: { chapter: string; subject: string; lastAppeared: number; gapYears: number; avgGap: string; appeared: boolean[]; topTopics: AnalyticsTopicPreview[] }[];
  questionItems: AnalyticsQuestionItem[];
};

export async function getAnalyticsV2Data(filters?: {
  subject?: string;
  year?: number;
  fromYear?: number | null;
  toYear?: number | null;
  classLevel?: string;
}): Promise<AnalyticsV2Data> {
  const questionsRes = await getJson<any>('/api/questions?limit=5000');

  let raw = mapAnalyticsQuestions(Array.isArray(questionsRes?.items) ? questionsRes.items : []);
  if (filters?.subject && filters.subject !== 'All') raw = raw.filter((q) => q.subject === filters.subject);
  if (filters?.year) raw = raw.filter((q) => q.year === filters.year);
  if (filters?.fromYear) raw = raw.filter((q) => q.year >= filters.fromYear!);
  if (filters?.toYear) raw = raw.filter((q) => q.year <= filters.toYear!);
  if (filters?.classLevel) raw = raw.filter((q) => q.classLevel.includes(filters.classLevel!));

  const subjects = ['Physics', 'Chemistry', 'Biology'];
  const yearSet = new Set<number>();
  raw.forEach((q) => { if (q.year) yearSet.add(q.year); });
  const years = Array.from(yearSet).sort((a, b) => a - b);
  const M = 4;

  // Class table
  const classMap: Record<string, { c11: number; c12: number }> = {};
  raw.forEach((q) => {
    const s = q.subject;
    const cls = q.classLevel;
    if (!classMap[s]) classMap[s] = { c11: 0, c12: 0 };
    if (cls.includes('11')) classMap[s].c11++; else classMap[s].c12++;
  });
  const classTable = subjects.map((s) => {
    const d = classMap[s] ?? { c11: 0, c12: 0 };
    const t = d.c11 + d.c12 || 1;
    return { subject: s, c11Qs: d.c11, c11Marks: d.c11 * M, c12Qs: d.c12, c12Marks: d.c12 * M, c11Pct: Math.round((d.c11 / t) * 100), c12Pct: Math.round((d.c12 / t) * 100) };
  });
  const cgt = classTable.reduce((a, r) => ({ c11Qs: a.c11Qs + r.c11Qs, c11Marks: a.c11Marks + r.c11Marks, c12Qs: a.c12Qs + r.c12Qs, c12Marks: a.c12Marks + r.c12Marks, c11Pct: 0, c12Pct: 0 }),
    { c11Qs: 0, c11Marks: 0, c12Qs: 0, c12Marks: 0, c11Pct: 0, c12Pct: 0 });
  const cgtTotal = cgt.c11Qs + cgt.c12Qs || 1;
  cgt.c11Pct = Math.round((cgt.c11Qs / cgtTotal) * 100);
  cgt.c12Pct = Math.round((cgt.c12Qs / cgtTotal) * 100);

  // Difficulty table
  const diffMap: Record<string, { easy: number; med: number; hard: number }> = {};
  raw.forEach((q) => {
    const s = q.subject;
    const d = q.difficulty;
    if (!diffMap[s]) diffMap[s] = { easy: 0, med: 0, hard: 0 };
    if (d === 'Easy') diffMap[s].easy++; else if (d === 'Hard') diffMap[s].hard++; else diffMap[s].med++;
  });
  const diffTable = subjects.map((s) => {
    const d = diffMap[s] ?? { easy: 0, med: 0, hard: 0 };
    return { subject: s, easyQs: d.easy, easyMarks: d.easy * M, medQs: d.med, medMarks: d.med * M, hardQs: d.hard, hardMarks: d.hard * M };
  });
  const dgt = diffTable.reduce((a, r) => ({ easyQs: a.easyQs + r.easyQs, easyMarks: a.easyMarks + r.easyMarks, medQs: a.medQs + r.medQs, medMarks: a.medMarks + r.medMarks, hardQs: a.hardQs + r.hardQs, hardMarks: a.hardMarks + r.hardMarks }),
    { easyQs: 0, easyMarks: 0, medQs: 0, medMarks: 0, hardQs: 0, hardMarks: 0 });

  // Chapter weightage per subject
  const chapterWeightage: Record<string, { chapter: string; questions: number; percentage: number }[]> = {};
  const chapterCount: Record<string, Record<string, number>> = {};
  raw.forEach((q) => {
    const s = q.subject;
    const ch = q.chapter;
    if (!chapterCount[s]) chapterCount[s] = {};
    chapterCount[s][ch] = (chapterCount[s][ch] ?? 0) + 1;
  });
  for (const s of subjects) {
    const entries = Object.entries(chapterCount[s] ?? {});
    const total = entries.reduce((a, [, c]) => a + c, 0) || 1;
    chapterWeightage[s] = entries.map(([chapter, questions]) => ({ chapter, questions, percentage: Math.round((questions / total) * 1000) / 10 }))
      .sort((a, b) => b.questions - a.questions);
  }

  // Trending topics (appeared in many years consistently)
  const chapterYears: Record<string, { subject: string; years: Set<number>; topicMap: Map<string, { questions: number; years: Set<number> }> }> = {};
  raw.forEach((q) => {
    const ch = q.chapter;
    const s = q.subject;
    const y = q.year;
    const topic = q.topic || 'Unknown Topic';
    if (!ch || !y) return;
    const key = `${s}|${ch}`;
    if (!chapterYears[key]) chapterYears[key] = { subject: s, years: new Set(), topicMap: new Map() };
    chapterYears[key].years.add(y);
    if (!chapterYears[key].topicMap.has(topic)) {
      chapterYears[key].topicMap.set(topic, { questions: 0, years: new Set() });
    }
    const topicData = chapterYears[key].topicMap.get(topic)!;
    topicData.questions += 1;
    topicData.years.add(y);
  });
  const trendingTopics = Object.entries(chapterYears)
    .map(([key, val]) => {
      const [, chapter] = key.split('|');
      const sortedYrs = Array.from(val.years).sort((a, b) => a - b);
      const consec = sortedYrs.length >= 3 ? `${sortedYrs.length}/${years.length} years` : `${sortedYrs.length} years`;
      const topTopics = Array.from(val.topicMap.entries())
        .map(([name, topic]) => ({ name, questions: topic.questions, yearsAppeared: topic.years.size }))
        .sort((a, b) => b.questions - a.questions || a.name.localeCompare(b.name))
        .slice(0, 3);
      return { chapter, subject: val.subject, appearances: sortedYrs.length, totalYears: years.length, streak: consec, topTopics };
    })
    .sort((a, b) => b.appearances - a.appearances)
    .slice(0, 15);

  // Gap topics
  const gapTopics = Object.entries(chapterYears)
    .map(([key, val]) => {
      const [, chapter] = key.split('|');
      const sortedYrs = Array.from(val.years).sort((a, b) => a - b);
      const lastAppeared = sortedYrs[sortedYrs.length - 1] ?? 0;
      const gapYears = years.length && lastAppeared ? Math.max(0, years[years.length - 1] - lastAppeared) : 0;
      const avgGap = sortedYrs.length > 1
        ? `${(
            sortedYrs
              .slice(1)
              .reduce((sum, year, index) => sum + (year - sortedYrs[index]), 0) /
            (sortedYrs.length - 1)
          ).toFixed(1)}`
        : '—';
      const topTopics = Array.from(val.topicMap.entries())
        .map(([name, topic]) => ({ name, questions: topic.questions, yearsAppeared: topic.years.size }))
        .sort((a, b) => b.questions - a.questions || a.name.localeCompare(b.name))
        .slice(0, 3);
      return {
        chapter,
        subject: val.subject,
        lastAppeared,
        gapYears,
        avgGap,
        appeared: years.map((year) => val.years.has(year)),
        topTopics,
      };
    })
    .sort((a, b) => b.gapYears - a.gapYears || b.appeared.filter(Boolean).length - a.appeared.filter(Boolean).length)
    .slice(0, 15);

  return {
    years,
    classTable,
    classGrandTotal: cgt,
    diffTable,
    diffGrandTotal: dgt,
    chapterWeightage,
    trendingTopics,
    gapTopics,
    questionItems: raw,
  };
}

export async function getAnalyticsData(): Promise<AnalyticsData> {
  const [weightage, trends, overdue, difficulty, biology, chemistry, physics] = await Promise.all([
    getJson<any>('/api/analytics/weightage'),
    getJson<any>('/api/analytics/trends'),
    getJson<any>('/api/analytics/gaps/overdue'),
    getJson<any>('/api/analytics/difficulty'),
    getJson<any>('/api/analytics/weightage/Biology').catch(() => null),
    getJson<any>('/api/analytics/weightage/Chemistry').catch(() => null),
    getJson<any>('/api/analytics/weightage/Physics').catch(() => null),
  ]);

  const chapterTrends = Array.isArray(trends?.chapter_trends) ? trends.chapter_trends : [];
  const yearsFromTrends = extractYearsFromTrends(chapterTrends);
  const years = yearsFromTrends.length ? yearsFromTrends : [2025];

  const weightageItems: WeightageItem[] = Array.isArray(weightage?.items)
    ? weightage.items.map((item: any) => ({
      rank: Number(item.Priority_Rank ?? item.priority_rank ?? 0),
      subject: item.Subject,
      chapter: item.Chapter_Name,
      questions: Number(item.Count ?? 0),
      percentage: Number(item.Percentage ?? 0),
      icon: subjectIcon(item.Subject),
    }))
    : [];

  const diffItems = Array.isArray(difficulty?.items) ? difficulty.items : [];

  const topicWeightageBySubject: Record<Exclude<SubjectFilter, 'All'>, Array<Record<string, any>>> = {
    Biology: Array.isArray(biology?.topic_weightage) ? biology.topic_weightage : [],
    Chemistry: Array.isArray(chemistry?.topic_weightage) ? chemistry.topic_weightage : [],
    Physics: Array.isArray(physics?.topic_weightage) ? physics.topic_weightage : [],
  };

  function buildChapterFocus(subject: Exclude<SubjectFilter, 'All'>): AnalyticsData['chapterFocus'][Exclude<SubjectFilter, 'All'>] {
    const top = weightageItems
      .filter((item) => item.subject === subject)
      .sort((a, b) => b.percentage - a.percentage)[0];

    const chapterName = top?.chapter ?? 'N/A';
    const totalQuestions = top?.questions ?? 0;
    const diffRow = diffItems.find((row: any) => row.Subject === subject && row.Chapter_Name === chapterName);
    const diffPct = difficultyPercentages(diffRow ?? {});
    const yearsAppeared = Number((diffRow as any)?.Years_Appeared ?? 0);

    const topics = topicWeightageBySubject[subject]
      .filter((row) => row.Chapter_Name === chapterName)
      .sort((a, b) => Number(b.Count ?? 0) - Number(a.Count ?? 0))
      .slice(0, 5)
      .map((row) => ({
        name: String(row.Topic_Name ?? row.topic_name ?? 'Topic'),
        years: `${Number(row.Years_Appeared ?? row.years_appeared ?? 0)}yr`,
      }));

    const avgPerYear = top ? Number((top.questions / Math.max(1, years.length)).toFixed(2)) : 0;

    return {
      chapter: chapterName,
      subject,
      unit: 'Unit',
      badge: chapterImportance(Number(top?.percentage ?? 0)).toUpperCase(),
      totalQuestions,
      avgPerYear,
      mediumPercentage: diffPct.medium,
      hardPercentage: diffPct.hard,
      easyPercentage: diffPct.easy,
      yearsAppeared,
      topics,
    };
  }

  const risingTopics = {
    All: buildTrendTopics(chapterTrends, 'All', years, 'Rising', colors.limeDeep),
    Biology: buildTrendTopics(chapterTrends, 'Biology', years, 'Rising', colors.limeDeep),
    Chemistry: buildTrendTopics(chapterTrends, 'Chemistry', years, 'Rising', colors.limeDeep),
    Physics: buildTrendTopics(chapterTrends, 'Physics', years, 'Rising', colors.limeDeep),
  };

  const fallingTopics = {
    All: buildTrendTopics(chapterTrends, 'All', years, 'Falling', '#A9BCFF'),
    Biology: buildTrendTopics(chapterTrends, 'Biology', years, 'Falling', '#A9BCFF'),
    Chemistry: buildTrendTopics(chapterTrends, 'Chemistry', years, 'Falling', '#A9BCFF'),
    Physics: buildTrendTopics(chapterTrends, 'Physics', years, 'Falling', '#A9BCFF'),
  };

  const stableTopics = {
    All: buildTrendTopics(chapterTrends, 'All', years, 'Stable', '#BFAFFF'),
    Biology: buildTrendTopics(chapterTrends, 'Biology', years, 'Stable', '#BFAFFF'),
    Chemistry: buildTrendTopics(chapterTrends, 'Chemistry', years, 'Stable', '#BFAFFF'),
    Physics: buildTrendTopics(chapterTrends, 'Physics', years, 'Stable', '#BFAFFF'),
  };

  const gapItems = Array.isArray(overdue?.overdue_chapters)
    ? overdue.overdue_chapters.map((item: any) => {
      const yearsMissing = Number(item.years_since_last ?? 0);
      const confidence = item.overdue_score >= 2 ? 'High' : 'Medium';
      const tone = item.Subject === 'Physics' ? '#F8DDDD' : item.Subject === 'Chemistry' ? '#F7E1D4' : '#E6F0BE';
      return {
        chapter: item.Chapter_Name,
        subject: item.Subject,
        classLevel: 'Class 11-12',
        lastAppeared: Number(item.last_appearance ?? 0),
        avgGap: `${item.avg_gap ?? 1.0} yr`,
        gapYears: `${yearsMissing} Years Gap`,
        score: item.overdue_score ?? 0,
        confidence,
        tone,
        icon: subjectIcon(item.Subject),
      } as GapItem;
    })
    : [];

  const gapTimeline = gapItems.map((gap: GapItem) => {
    const trend = chapterTrends.find((item: any) => item.Subject === gap.subject && item.Chapter_Name === gap.chapter);
    return {
      chapter: gap.chapter,
      subject: gap.subject,
      years: sparklineFromYearCounts(trend?.Year_Counts ?? {}, years).map((count) => count > 0),
    };
  });

  return {
    years,
    weightage: weightageItems,
    chapterFocus: {
      Biology: buildChapterFocus('Biology'),
      Chemistry: buildChapterFocus('Chemistry'),
      Physics: buildChapterFocus('Physics'),
    },
    trendSeries: {
      All: buildTrendSeries(chapterTrends, 'All', years),
      Biology: buildTrendSeries(chapterTrends, 'Biology', years),
      Chemistry: buildTrendSeries(chapterTrends, 'Chemistry', years),
      Physics: buildTrendSeries(chapterTrends, 'Physics', years),
    },
    risingTopics,
    fallingTopics,
    stableTopics,
    gaps: {
      All: gapItems,
      Biology: gapItems.filter((item: GapItem) => item.subject === 'Biology'),
      Chemistry: gapItems.filter((item: GapItem) => item.subject === 'Chemistry'),
      Physics: gapItems.filter((item: GapItem) => item.subject === 'Physics'),
    },
    gapTimeline,
  };
}

export async function getPredictionsData(): Promise<PredictionsData> {
  const response = await getJson<any>('/api/predictions/chapters?top_n=100');
  const items = Array.isArray(response?.items) ? response.items : [];
  const mapped = mapPredictionItems(items);
  const grouped: Record<SubjectFilter, PredictionItem[]> = {
    All: mapped,
    Biology: mapped.filter((item) => item.subject === 'Biology'),
    Chemistry: mapped.filter((item) => item.subject === 'Chemistry'),
    Physics: mapped.filter((item) => item.subject === 'Physics'),
  };

  const confidenceValues = mapped.slice(0, 10).map((item) => item.probability);
  const overallConfidence = confidenceValues.length
    ? Math.round(confidenceValues.reduce((sum, value) => sum + value, 0) / confidenceValues.length)
    : 0;

  const distributionBuckets = {
    high: mapped.filter((item) => item.probability >= 70).length,
    medium: mapped.filter((item) => item.probability >= 50 && item.probability < 70).length,
    low: mapped.filter((item) => item.probability >= 35 && item.probability < 50).length,
    unlikely: mapped.filter((item) => item.probability < 35).length,
  };
  const total = mapped.length || 1;
  const trendValues = mapped.slice(0, 9).map((item) => item.probability);

  return {
    overallConfidence,
    confidenceLabel: overallConfidence >= 70 ? 'High Confidence' : overallConfidence >= 50 ? 'Medium Confidence' : 'Low Confidence',
    confidenceDelta: 'based on top chapters',
    confidenceTrend: trendValues.length ? trendValues : [overallConfidence],
    predictions: grouped,
    distribution: {
      total: mapped.length,
      items: [
        { label: 'High Probability', count: distributionBuckets.high, percent: Math.round((distributionBuckets.high / total) * 100), color: colors.limeDeep },
        { label: 'Medium Probability', count: distributionBuckets.medium, percent: Math.round((distributionBuckets.medium / total) * 100), color: colors.yellow },
        { label: 'Low Probability', count: distributionBuckets.low, percent: Math.round((distributionBuckets.low / total) * 100), color: '#F3B36E' },
        { label: 'Unlikely', count: distributionBuckets.unlikely, percent: Math.round((distributionBuckets.unlikely / total) * 100), color: colors.red },
      ],
    },
    explainer: STATIC_COPY.explainer,
    recommendation: STATIC_COPY.recommendation,
  };
}

export async function getQuestionBrowserChapters(subject: SubjectFilter): Promise<QuestionBrowserChapter[]> {
  const [weightage, difficulty] = await Promise.all([
    getJson<any>(`/api/analytics/weightage/${subject}`),
    getJson<any>('/api/analytics/difficulty'),
  ]);

  const diffItems = Array.isArray(difficulty?.items) ? difficulty.items : [];
  return (weightage.chapter_weightage ?? []).map((item: any) => {
    const diffRow = diffItems.find(
      (row: any) => row.Subject === item.Subject && row.Chapter_Name === item.Chapter_Name,
    );
    const easy = Number(diffRow?.Easy ?? 0);
    const medium = Number(diffRow?.Medium ?? 0);
    const hard = Number(diffRow?.Hard ?? 0);
    const total = easy + medium + hard || 1;

    return {
      chapter: item.Chapter_Name,
      subject: item.Subject as QuestionBrowserChapter['subject'],
      classLevel: 'Class 11-12',
      questions: Number(item.Count ?? 0),
      weightage: Number(item.Percentage ?? 0),
      easy: Math.round((easy / total) * 100),
      medium: Math.round((medium / total) * 100),
      hard: Math.round((hard / total) * 100),
      icon: subjectIcon(item.Subject),
    };
  });
}

export async function getQuestionBrowserSummary() {
  const summary = await getJson<any>('/api/analytics/summary');
  const dataset = summary.dataset_summary ?? {};
  return {
    totalQuestions: Number(dataset.total_questions ?? 0),
    uniqueChapters: Number(dataset.unique_chapters ?? 0),
    uniqueTopics: Number(dataset.unique_topics ?? 0),
    years: (Number(dataset.years?.max ?? 2025) - Number(dataset.years?.min ?? 2014)) + 1,
    downloaded: 0,
  };
}

export type BrowseQuestionItem = {
  id: string;
  year: number;
  subject: string;
  chapter: string;
  topic: string;
  questionText: string;
  difficulty: string;
  classLevel: string;
  questionNumber: number;
  setCode: string;
};

export async function getBrowseQuestions(filters: {
  subject?: string;
  year?: number;
  classLevel?: string;
  chapter?: string;
  topic?: string;
  difficulty?: string;
  page?: number;
  limit?: number;
}): Promise<{ items: BrowseQuestionItem[]; total: number; pages: number }> {
  const params = new URLSearchParams();
  if (filters.subject && filters.subject !== 'All') params.set('subject', filters.subject);
  if (filters.year) params.set('year', String(filters.year));
  if (filters.classLevel) params.set('classLevel', filters.classLevel);
  if (filters.chapter) params.set('chapter', filters.chapter);
  if (filters.topic) params.set('topic', filters.topic);
  if (filters.difficulty) params.set('difficulty', filters.difficulty);
  params.set('page', String(filters.page ?? 1));
  params.set('limit', String(filters.limit ?? 20));

  const response = await getJson<any>(`/api/questions?${params.toString()}`);
  const rawItems: any[] = Array.isArray(response?.items) ? response.items : [];
  const items: BrowseQuestionItem[] = rawItems.map((q) => ({
    id: String(q.Question_ID ?? q.question_id ?? ''),
    year: Number(q.Year ?? q.year ?? 0),
    subject: String(q.Subject ?? q.subject ?? ''),
    chapter: String(q.Chapter_Name ?? q.chapter_name ?? ''),
    topic: String(q.Topic_Name ?? q.topic_name ?? ''),
    questionText: String(q.Question_Text ?? q.question_text ?? ''),
    difficulty: String(q.Difficulty_Level ?? q.difficulty_level ?? 'Medium'),
    classLevel: String(q.Class_Level ?? q.Class ?? q.class_level ?? ''),
    questionNumber: Number(q.Question_Number ?? q.question_number ?? 0),
    setCode: String(q.Set_Code ?? q.set_code ?? ''),
  }));
  const pagination = response?.pagination ?? {};
  return {
    items,
    total: Number(pagination.total ?? items.length),
    pages: Number(pagination.pages ?? 1),
  };
}

export async function getAvailableFilters(subject?: string): Promise<{
  years: number[];
  chapters: string[];
  classes: string[];
}> {
  // Fetch a large batch to extract unique values
  const params = new URLSearchParams({ limit: '5000' });
  if (subject && subject !== 'All') params.set('subject', subject);
  const response = await getJson<any>(`/api/questions?${params.toString()}`);
  const items: any[] = Array.isArray(response?.items) ? response.items : [];

  const yearSet = new Set<number>();
  const chapterSet = new Set<string>();
  const classSet = new Set<string>();

  items.forEach((q) => {
    const yr = Number(q.Year ?? q.year ?? 0);
    if (yr) yearSet.add(yr);
    const ch = String(q.Chapter_Name ?? q.chapter_name ?? '');
    if (ch) chapterSet.add(ch);
    const cls = String(q.Class_Level ?? q.Class ?? q.class_level ?? '');
    if (cls) classSet.add(cls);
  });

  return {
    years: Array.from(yearSet).sort((a, b) => b - a),
    chapters: Array.from(chapterSet).sort(),
    classes: Array.from(classSet).sort(),
  };
}

export type ChatResponse = {
  response: string;
  intent?: { intent: string; confidence: number };
  data?: Record<string, any>;
};

export async function sendChatMessage(message: string, mode?: string): Promise<ChatResponse> {
  const url = `${API_BASE_URL}/api/chat`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: mode ? `[${mode}] ${message}` : message }),
  });
  if (!res.ok) throw new Error('Chat request failed');
  const data = await res.json();
  return {
    response: data.response ?? data.answer ?? 'I could not process that request.',
    intent: data.intent,
    data: data.data,
  };
}

export async function getNotifications(): Promise<NotificationItem[]> {
  const response = await getJson<any>('/api/notifications');
  return Array.isArray(response?.items) ? response.items : [];
}

import AsyncStorage from '@react-native-async-storage/async-storage';

export async function getProfileData(): Promise<ProfileData> {
  const response = await getJson<any>('/api/profile');
  
  // Local overrides
  let localOverrides: Partial<ProfileData['profile']> = {};
  try {
    const saved = await AsyncStorage.getItem('userProfile_override');
    if (saved) localOverrides = JSON.parse(saved);
  } catch (e) {}

  return {
    profile: {
      name: localOverrides.name ?? response?.profile?.name ?? 'Student',
      examYear: Number(localOverrides.examYear ?? response?.profile?.exam_year ?? 2026),
      classLevel: localOverrides.classLevel ?? response?.profile?.class_level ?? 'Class 12',
      goal: localOverrides.goal ?? response?.profile?.goal ?? '650+',
    },
    stats: Array.isArray(response?.stats) ? response.stats : [],
    metrics: response?.metrics ?? {},
  };
}

export async function updateProfileData(updates: Partial<ProfileData['profile']>): Promise<void> {
  try {
    const current = await AsyncStorage.getItem('userProfile_override');
    let data = {};
    if (current) data = JSON.parse(current);
    const newData = { ...data, ...updates };
    await AsyncStorage.setItem('userProfile_override', JSON.stringify(newData));
  } catch (e) {}
}

export async function getChapterQuestions(
  subject: SubjectFilter,
  chapter: string,
  limit: number = 5000,
): Promise<ChapterQuestionItem[]> {
  const params = new URLSearchParams({
    subject,
    chapter,
    page: '1',
    limit: String(limit),
  });
  const response = await getJson<any>(`/api/questions?${params.toString()}`);
  return mapChapterQuestions(Array.isArray(response?.items) ? response.items : []);
}

export async function getChapterDetail(
  subject: SubjectFilter,
  chapter: string,
  limit: number = 5000,
): Promise<ChapterDetailData> {
  const chapterPath = `/api/chapters/${encodeURIComponent(subject)}/${encodeURIComponent(chapter)}`;
  const questionParams = new URLSearchParams({
    subject,
    chapter,
    page: '1',
    limit: String(limit),
  });
  const [response, questionsResponse] = await Promise.all([
    getJson<any>(chapterPath),
    getJson<any>(`/api/questions?${questionParams.toString()}`),
  ]);
  const rawQuestions = Array.isArray(questionsResponse?.items) ? questionsResponse.items : [];
  return mapChapterDetailResponse(response, rawQuestions);
}

export async function getQuestionDetail(params: {
  questionId?: string;
  subject?: SubjectFilter;
  chapter?: string;
}): Promise<QuestionDetailData> {
  const { questionId, subject, chapter } = params;
  if (questionId) {
    const response = await getJson<any>(`/api/questions/${encodeURIComponent(questionId)}`);
    return mapQuestionDetailResponse(response);
  }

  const searchParams = new URLSearchParams({
    page: '1',
    limit: '1',
  });
  if (subject) {
    searchParams.set('subject', subject);
  }
  if (chapter) {
    searchParams.set('chapter', chapter);
  }
  const response = await getJson<any>(`/api/questions?${searchParams.toString()}`);
  const first = Array.isArray(response?.items) ? response.items[0] : null;
  if (!first) {
    throw new Error('No questions found for the selection.');
  }
  const detail = await getJson<any>(`/api/questions/${encodeURIComponent(first.Question_ID)}`);
  return mapQuestionDetailResponse(detail);
}
