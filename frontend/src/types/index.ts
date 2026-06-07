export type SubjectFilter = 'All' | 'Biology' | 'Chemistry' | 'Physics';
export type AnalyticsTabKey = 'weightage' | 'trends' | 'gaps';

export type SubjectSummary = {
  subject: Exclude<SubjectFilter, 'All'>;
  questions: number;
  chapters: number;
  statusLabel: string;
  statusTone: 'trending' | 'stable' | 'rising';
  icon: string;
  accent: string;
  softAccent: string;
};

export type HeroMetric = {
  totalQuestions: number;
  years: number;
  subjects: number;
  growthLabel: string;
  growthDelta: string;
  trend: number[];
};

export type InsightItem = {
  title: string;
  badge: string;
  meta: string;
  percentage: string;
  tone: 'lime' | 'orange' | 'red' | 'blue';
  icon: string;
  subject?: Exclude<SubjectFilter, 'All'>;
};

export type DifficultySplit = {
  label: 'Easy' | 'Medium' | 'Hard';
  percentage: number;
  count: number;
  color: string;
};

export type HomeData = {
  greeting: string;
  hero: HeroMetric;
  subjects: SubjectSummary[];
  hotRightNow: InsightItem[];
  overdueLikelyNext: InsightItem[];
  aiInsight: {
    title: string;
    eyebrow: string;
    description: string;
    cta: string;
  };
  difficulty: DifficultySplit[];
};

/** Year-wise difficulty entry for the bar chart */
export type YearDifficultyEntry = {
  year: number;
  easy: number;
  medium: number;
  hard: number;
};

/** One row in the NEET summary table (per subject) */
export type NeetTableRow = {
  subject: string;
  c11Qs: number;
  c11Marks: number;
  c12Qs: number;
  c12Marks: number;
  totalQs: number;
  totalMarks: number;
};

/** Grand total row for the NEET table */
export type NeetTableGrandTotal = {
  c11Qs: number;
  c11Marks: number;
  c12Qs: number;
  c12Marks: number;
  totalQs: number;
  totalMarks: number;
};

/** The new home data type with all sections */
export type HomeDataV2 = {
  greeting: string;
  totalQuestions: number;
  totalChapters: number;
  totalTopics: number;
  totalEasy: number;
  totalMedium: number;
  totalHard: number;
  subjects: (SubjectSummary & { topics: number })[];
  yearDifficulty: Record<string, YearDifficultyEntry[]>;
  years: number[];
  neetTable: NeetTableRow[];
  neetGrandTotal: NeetTableGrandTotal;
};

export type WeightageItem = {
  rank: number;
  subject: Exclude<SubjectFilter, 'All'>;
  chapter: string;
  questions: number;
  percentage: number;
  icon: string;
};

export type ChapterFocus = {
  chapter: string;
  subject: string;
  unit: string;
  badge: string;
  totalQuestions: number;
  avgPerYear: number;
  mediumPercentage: number;
  hardPercentage: number;
  easyPercentage: number;
  yearsAppeared: number;
  topics: { name: string; years: string }[];
};

export type TrendSeries = {
  label: string;
  color: string;
  values: number[];
};

export type TrendTopic = {
  title: string;
  subject: string;
  score: number;
  change: number;
  sentiment: string;
  color: string;
  sparkline: number[];
  icon: string;
};

export type GapItem = {
  chapter: string;
  subject: string;
  classLevel: string;
  lastAppeared: number;
  avgGap: string;
  gapYears: string;
  score: number;
  confidence: string;
  tone: string;
  icon: string;
};

export type GapTimelineRow = {
  chapter: string;
  subject: string;
  years: boolean[];
};

export type AnalyticsData = {
  years: number[];
  weightage: WeightageItem[];
  chapterFocus: Record<Exclude<SubjectFilter, 'All'>, ChapterFocus>;
  trendSeries: Record<SubjectFilter, TrendSeries[]>;
  risingTopics: Record<SubjectFilter, TrendTopic[]>;
  fallingTopics: Record<SubjectFilter, TrendTopic[]>;
  stableTopics: Record<SubjectFilter, TrendTopic[]>;
  gaps: Record<SubjectFilter, GapItem[]>;
  gapTimeline: GapTimelineRow[];
};

export type PredictionItem = {
  rank: number;
  chapter: string;
  subject: string;
  classLevel: string;
  probability: number;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  confidenceScore: number;
  trend: string;
  trendDelta: string;
  sparkline: number[];
  icon: string;
  color: string;
  direction: string;
  avgPerYear: number;
  count: number;
  weightage: number;
  streak: number;
  yearsGap: number | null;
  isOverdue: boolean;
  reasons: string[];
  expectedQ: { low: number; high: number; marks_low: number; marks_high: number };
};

export type PredictionsData = {
  overallConfidence: number;
  confidenceLabel: string;
  confidenceDelta: string;
  confidenceTrend: number[];
  predictions: Record<SubjectFilter, PredictionItem[]>;
  distribution: {
    total: number;
    items: {
      label: string;
      count: number;
      percent: number;
      color: string;
    }[];
  };
  explainer: {
    title: string;
    description: string;
    cta: string;
  };
  recommendation: {
    title: string;
    description: string;
    cta: string;
  };
};

export type NotificationItem = {
  id: string;
  title: string;
  description: string;
  time: string;
  icon: string;
  tone: string;
  unread: boolean;
};

export type ProfileData = {
  profile: {
    name: string;
    examYear: number;
    classLevel: string;
    goal: string;
  };
  stats: {
    label: string;
    value: string;
    icon: string;
  }[];
  metrics?: {
    avgDifficulty?: number | null;
  };
};

export type ChapterTopicItem = {
  name: string;
  questions: number;
  weightage: string;
  accuracy: number;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
  yearsAppeared: number;
  lastAppeared: number | null;
  avgGap: string;
  yearCounts: number[];
  gapTimeline: boolean[];
};

export type QuestionBrowserChapter = {
  chapter: string;
  subject: Exclude<SubjectFilter, 'All'>;
  classLevel: string;
  questions: number;
  weightage: number;
  easy: number;
  medium: number;
  hard: number;
  icon: string;
};

export type ChapterQuestionItem = {
  id: string;
  year: number;
  questionText: string;
  difficulty: string;
  topic: string;
  classLevel: string;
  questionNumber: number;
  setCode: string;
  options: string[];
  correctAnswer: string;
};

export type TopicGapTimelineItem = {
  topic: string;
  years: boolean[];
  totalQuestions: number;
};

export type ChapterMetricItem = {
  label: string;
  value: string;
  icon: string;
  highlight?: boolean;
};

export type ChapterDetailData = {
  chapter: string;
  subject: string;
  classLevel: string;
  badge: string;
  mastery: number;
  totalQuestions: number;
  avgLastAppeared: string;
  predictedProbability: number;
  importance: string;
  weightage: number;
  avgPerYear: number;
  yearsAppeared: number;
  totalTopics: number;
  availableYears: number[];
  availableClasses: string[];
  chapterDifficultyCounts: {
    easy: number;
    medium: number;
    hard: number;
  };
  aiInsight: string;
  overview: string;
  metrics: ChapterMetricItem[];
  performance: {
    easy: number;
    medium: number;
    hard: number;
    yearAccuracy: number[];
  };
  quickStats: {
    label: string;
    value: string;
    icon: string;
    highlight?: boolean;
  }[];
  topicTrendLines: TrendSeries[];
  topicGapTimeline: TopicGapTimelineItem[];
  topics: ChapterTopicItem[];
  questions: ChapterQuestionItem[];
};

export type QuestionDetailData = {
  questionId: string;
  year: number;
  shift: string;
  subject: string;
  chapter: string;
  topic: string;
  subjectIcon: string;
  classLevel: string;
  difficulty: string;
  questionType?: string;
  questionText: string;
  options: string[];
  correctAnswer: string;
  correctAnswerText?: string;
  analytics: {
    weightage: number;
    avgPerYear: number;
    yearsAppeared: number;
    yearsSinceLast: number | null;
    yearAccuracy: number[];
    difficultyDist: {
      easy: number;
      medium: number;
      hard: number;
    };
  };
  similarQuestions: {
    questionId: string;
    year: number;
    shift: string;
    chapter: string;
    topic: string;
    difficulty: string;
  }[];
  explanation?: string;
  currentIndex: number;
  totalQuestions: number;
};
