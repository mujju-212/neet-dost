import { colors } from '../theme/tokens';
import type { AnalyticsData, HomeData, PredictionItem, PredictionsData, QuestionBrowserChapter } from '../types';

const mkP = (p: Partial<PredictionItem> & { rank: number; chapter: string; subject: string; probability: number; confidence: 'HIGH' | 'MEDIUM' | 'LOW' }): PredictionItem => ({
  classLevel: 'Class 12', trend: '', trendDelta: '', sparkline: [], icon: '', color: colors.limeDeep,
  confidenceScore: p.probability, direction: 'Stable', avgPerYear: 3, count: 20, weightage: 4,
  streak: 0, yearsGap: null, isOverdue: false, reasons: [], expectedQ: { low: 1, high: 3, marks_low: 4, marks_high: 12 },
  ...p,
});

export const homeData: HomeData = {
  greeting: 'Welcome back,\nMujju',
  hero: {
    totalQuestions: 2240,
    years: 12,
    subjects: 3,
    growthLabel: 'vs last month',
    growthDelta: '12.8%',
    trend: [8, 5, 8, 7, 11, 9, 13, 12, 17],
  },
  subjects: [
    {
      subject: 'Biology',
      questions: 1120,
      chapters: 37,
      statusLabel: 'Trending',
      statusTone: 'trending',
      icon: 'leaf',
      accent: '#DFF0B6',
      softAccent: '#F1F8DF',
    },
    {
      subject: 'Chemistry',
      questions: 560,
      chapters: 28,
      statusLabel: 'Stable',
      statusTone: 'stable',
      icon: 'flask-outline',
      accent: '#DCD7FF',
      softAccent: '#F1EEFF',
    },
    {
      subject: 'Physics',
      questions: 560,
      chapters: 29,
      statusLabel: 'Rising',
      statusTone: 'rising',
      icon: 'atom-variant',
      accent: '#D6E4FF',
      softAccent: '#EFF4FF',
    },
  ],
  hotRightNow: [
    {
      title: 'Current Electricity',
      subject: 'Physics',
      badge: 'HIGH PREDICTION',
      meta: 'trend',
      percentage: '18%',
      tone: 'lime',
      icon: 'flash',
    },
    {
      title: 'Molecular Basis of Inheritance',
      subject: 'Biology',
      badge: 'HIGH WEIGHTAGE',
      meta: 'trend',
      percentage: '15%',
      tone: 'lime',
      icon: 'dna',
    },
    {
      title: 'Aldehydes & Ketones',
      subject: 'Chemistry',
      badge: 'RISING TOPIC',
      meta: 'trend',
      percentage: '12%',
      tone: 'lime',
      icon: 'flask-outline',
    },
  ],
  overdueLikelyNext: [
    {
      title: 'Solid State',
      subject: 'Physics',
      badge: 'Missing for 2 years',
      meta: 'probability',
      percentage: '84%',
      tone: 'red',
      icon: 'clock-outline',
    },
    {
      title: 'p-Block (Class 11)',
      subject: 'Chemistry',
      badge: 'Missing for 2 years',
      meta: 'probability',
      percentage: '78%',
      tone: 'orange',
      icon: 'timer-sand',
    },
    {
      title: 'Environmental Issues',
      subject: 'Biology',
      badge: 'Missing for 2 years',
      meta: 'probability',
      percentage: '73%',
      tone: 'orange',
      icon: 'alert-circle-outline',
    },
  ],
  aiInsight: {
    title: 'AI Insight',
    eyebrow: 'Beta',
    description:
      'Physics prediction confidence increased by 11% this week. Focus on Current Electricity and Ray Optics.',
    cta: 'View Analysis',
  },
  difficulty: [
    { label: 'Easy', percentage: 28, count: 623, color: colors.green },
    { label: 'Medium', percentage: 48, count: 1075, color: colors.yellow },
    { label: 'Hard', percentage: 24, count: 542, color: colors.red },
  ],
};

export const analyticsData: AnalyticsData = {
  years: [2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2023, 2024, 2025],
  weightage: [
    { rank: 1, subject: 'Biology', chapter: 'Molecular Basis of Inheritance', questions: 75, percentage: 6.7, icon: 'dna' },
    { rank: 2, subject: 'Biology', chapter: 'Biotechnology: Principles & Processes', questions: 52, percentage: 4.6, icon: 'leaf' },
    { rank: 3, subject: 'Biology', chapter: 'Cell: The Unit of Life', questions: 49, percentage: 4.4, icon: 'hexagon-multiple-outline' },
    { rank: 4, subject: 'Biology', chapter: 'Principles of Inheritance & Variation', questions: 48, percentage: 4.3, icon: 'source-branch' },
    { rank: 5, subject: 'Biology', chapter: 'Sexual Reproduction in Flowering Plants', questions: 45, percentage: 4.0, icon: 'flower-outline' },
    { rank: 1, subject: 'Physics', chapter: 'Current Electricity', questions: 39, percentage: 6.9, icon: 'flash' },
    { rank: 2, subject: 'Physics', chapter: 'Ray Optics', questions: 34, percentage: 6.1, icon: 'image-filter-center-focus' },
    { rank: 3, subject: 'Physics', chapter: 'Semiconductors', questions: 28, percentage: 4.9, icon: 'chip' },
    { rank: 1, subject: 'Chemistry', chapter: 'Aldehydes & Ketones', questions: 31, percentage: 5.5, icon: 'flask-outline' },
    { rank: 2, subject: 'Chemistry', chapter: 'p-Block Elements', questions: 28, percentage: 5.0, icon: 'atom' },
    { rank: 3, subject: 'Chemistry', chapter: 'Chemical Equilibrium', questions: 26, percentage: 4.7, icon: 'scale-balance' },
  ],
  chapterFocus: {
    Biology: {
      chapter: 'Molecular Basis of Inheritance',
      subject: 'Biology',
      unit: 'Unit: Genetics',
      badge: 'HIGH WEIGHTAGE',
      totalQuestions: 75,
      avgPerYear: 6.25,
      mediumPercentage: 60,
      hardPercentage: 25,
      easyPercentage: 15,
      yearsAppeared: 10,
      topics: [
        { name: 'DNA Replication', years: '6yr' },
        { name: 'Transcription', years: '6yr' },
        { name: 'DNA Double Helix', years: '6yr' },
        { name: 'Translation', years: '5yr' },
        { name: 'Genetic Code', years: '3yr' },
      ],
    },
    Chemistry: {
      chapter: 'Aldehydes & Ketones',
      subject: 'Chemistry',
      unit: 'Unit: Organic Chemistry',
      badge: 'RISING TOPIC',
      totalQuestions: 31,
      avgPerYear: 2.58,
      mediumPercentage: 57,
      hardPercentage: 28,
      easyPercentage: 15,
      yearsAppeared: 9,
      topics: [
        { name: 'Nucleophilic Addition', years: '5yr' },
        { name: 'Reduction Reactions', years: '4yr' },
        { name: 'Aldol', years: '4yr' },
        { name: 'Cannizzaro', years: '3yr' },
        { name: 'IUPAC Naming', years: '3yr' },
      ],
    },
    Physics: {
      chapter: 'Current Electricity',
      subject: 'Physics',
      unit: 'Unit: Class 12',
      badge: 'HIGH PREDICTION',
      totalQuestions: 39,
      avgPerYear: 3.25,
      mediumPercentage: 52,
      hardPercentage: 31,
      easyPercentage: 17,
      yearsAppeared: 10,
      topics: [
        { name: "Ohm's Law", years: '10yr' },
        { name: "Kirchhoff's Law", years: '6yr' },
        { name: 'Wheatstone Bridge', years: '4yr' },
        { name: 'Drift Velocity', years: '4yr' },
        { name: 'Combination of Cells', years: '3yr' },
      ],
    },
  },
  trendSeries: {
    All: [
      { label: 'Current Electricity', color: colors.limeDeep, values: [2, 3, 4, 3.5, 4.4, 4.1, 5.2, 5.2, 4.7, 5.0, 6.0] },
      { label: 'Ray Optics', color: colors.violet, values: [3, 3, 3.4, 4.0, 3.1, 3.5, 4.8, 4.7, 3.6, 4.0, 5.0] },
      { label: 'Molecular Basis of Inheritance', color: '#76A8FF', values: [1, 1.8, 1.8, 2.6, 1.8, 1.8, 3.0, 2.0, 2.6, 2.0, 3.0] },
    ],
    Biology: [
      { label: 'Molecular Basis of Inheritance', color: colors.limeDeep, values: [4, 5, 5, 7, 7, 6, 4, 10, 5, 6, 8] },
      { label: 'Biotech P & P', color: colors.violet, values: [2, 3, 4, 5, 2, 3, 6, 7, 4, 5, 6] },
      { label: 'Human Reproduction', color: '#76A8FF', values: [3, 4, 3, 1, 4, 2, 3, 3, 3, 5, 5] },
    ],
    Chemistry: [
      { label: 'Aldehydes & Ketones', color: colors.limeDeep, values: [1, 2, 2, 1, 2, 3, 2, 3, 2, 3, 4] },
      { label: 'Chemical Equilibrium', color: colors.violet, values: [2, 2, 2, 3, 2, 2, 2, 2, 2, 2, 2] },
      { label: 'p-Block Elements', color: '#76A8FF', values: [1, 1, 2, 2, 1, 2, 2, 2, 1, 0, 0] },
    ],
    Physics: [
      { label: 'Current Electricity', color: colors.limeDeep, values: [3, 3, 3, 3, 4, 3, 3, 4, 4, 4, 4] },
      { label: 'Ray Optics', color: colors.violet, values: [2, 2, 3, 3, 2, 3, 4, 4, 3, 4, 5] },
      { label: 'Semiconductors', color: '#76A8FF', values: [1, 1, 2, 2, 1, 1, 2, 2, 2, 2, 3] },
    ],
  },
  risingTopics: {
    All: [
      { title: 'Current Electricity', subject: 'Physics', score: 0.82, change: 0.18, sentiment: 'High Rise', color: colors.limeDeep, sparkline: [2, 3, 2.5, 3.6, 3.2, 4.0, 5.0], icon: 'flash' },
      { title: 'Ray Optics', subject: 'Physics', score: 0.71, change: 0.15, sentiment: 'High Rise', color: colors.limeDeep, sparkline: [1.6, 2.0, 2.2, 2.6, 2.4, 3.4, 3.1], icon: 'image-filter-center-focus' },
      { title: 'Biotechnology: P & P', subject: 'Biology', score: 0.63, change: 0.12, sentiment: 'Moderate Rise', color: colors.limeDeep, sparkline: [1.5, 1.7, 2.0, 1.9, 2.2, 2.2, 2.6], icon: 'dna' },
    ],
    Biology: [
      { title: 'Molecular Basis of Inheritance', subject: 'Biology', score: 0.79, change: 0.14, sentiment: 'High Rise', color: colors.limeDeep, sparkline: [2, 3, 3.2, 3.8, 3.6, 4.4, 5.0], icon: 'dna' },
      { title: 'Biotechnology: P & P', subject: 'Biology', score: 0.63, change: 0.12, sentiment: 'Moderate Rise', color: colors.limeDeep, sparkline: [1.5, 1.7, 2.0, 1.9, 2.2, 2.2, 2.6], icon: 'leaf' },
      { title: 'Human Reproduction', subject: 'Biology', score: 0.58, change: 0.08, sentiment: 'Steady Rise', color: colors.limeDeep, sparkline: [1.2, 1.4, 1.8, 2.0, 2.1, 2.2, 2.4], icon: 'heart-pulse' },
    ],
    Chemistry: [
      { title: 'Aldehydes & Ketones', subject: 'Chemistry', score: 0.69, change: 0.12, sentiment: 'High Rise', color: colors.limeDeep, sparkline: [1.2, 1.8, 1.6, 2.2, 2.4, 2.8, 3.1], icon: 'flask-outline' },
      { title: 'Chemical Kinetics', subject: 'Chemistry', score: 0.57, change: 0.07, sentiment: 'Moderate Rise', color: colors.limeDeep, sparkline: [1.2, 1.3, 1.7, 1.6, 1.9, 2.2, 2.3], icon: 'chart-line' },
    ],
    Physics: [
      { title: 'Current Electricity', subject: 'Physics', score: 0.82, change: 0.18, sentiment: 'High Rise', color: colors.limeDeep, sparkline: [2, 3, 2.5, 3.6, 3.2, 4.0, 5.0], icon: 'flash' },
      { title: 'Ray Optics', subject: 'Physics', score: 0.71, change: 0.15, sentiment: 'High Rise', color: colors.limeDeep, sparkline: [1.6, 2.0, 2.2, 2.6, 2.4, 3.4, 3.1], icon: 'image-filter-center-focus' },
      { title: 'Semiconductors', subject: 'Physics', score: 0.54, change: 0.06, sentiment: 'Steady Rise', color: colors.limeDeep, sparkline: [1.0, 1.2, 1.4, 1.6, 1.5, 1.7, 1.9], icon: 'chip' },
    ],
  },
  fallingTopics: {
    All: [
      { title: 'Environmental Issues', subject: 'Biology', score: -0.61, change: -0.09, sentiment: 'High Fall', color: '#A9BCFF', sparkline: [4.2, 4.0, 3.7, 3.4, 3.3, 2.9, 2.5], icon: 'leaf-off' },
      { title: 'Thermal Properties', subject: 'Physics', score: -0.48, change: -0.06, sentiment: 'Moderate Fall', color: '#A9BCFF', sparkline: [3.4, 3.0, 2.8, 2.3, 2.2, 1.9, 1.5], icon: 'thermometer' },
    ],
    Biology: [
      { title: 'Environmental Issues', subject: 'Biology', score: -0.61, change: -0.09, sentiment: 'High Fall', color: '#A9BCFF', sparkline: [4.2, 4.0, 3.7, 3.4, 3.3, 2.9, 2.5], icon: 'leaf-off' },
      { title: 'Organisms and Populations', subject: 'Biology', score: -0.36, change: -0.04, sentiment: 'Light Fall', color: '#A9BCFF', sparkline: [2.6, 2.4, 2.2, 2.1, 1.9, 1.7, 1.5], icon: 'account-group-outline' },
    ],
    Chemistry: [
      { title: 'p-Block Elements', subject: 'Chemistry', score: -0.39, change: -0.05, sentiment: 'Moderate Fall', color: '#A9BCFF', sparkline: [3.0, 2.8, 2.5, 2.2, 2.0, 1.3, 0.9], icon: 'atom' },
    ],
    Physics: [
      { title: 'Thermal Properties', subject: 'Physics', score: -0.48, change: -0.06, sentiment: 'Moderate Fall', color: '#A9BCFF', sparkline: [3.4, 3.0, 2.8, 2.3, 2.2, 1.9, 1.5], icon: 'thermometer' },
      { title: 'Communication Systems', subject: 'Physics', score: -0.28, change: -0.03, sentiment: 'Light Fall', color: '#A9BCFF', sparkline: [2.0, 1.9, 1.8, 1.7, 1.5, 1.3, 1.2], icon: 'radio-tower' },
    ],
  },
  stableTopics: {
    All: [
      { title: 'Semiconductors', subject: 'Physics', score: 0.02, change: 0.02, sentiment: 'Stable', color: '#BFAFFF', sparkline: [2.0, 2.1, 2.0, 2.1, 2.0, 2.0, 2.0], icon: 'calendar-check-outline' },
      { title: 'Chemical Equilibrium', subject: 'Chemistry', score: 0.01, change: 0.01, sentiment: 'Stable', color: '#BFAFFF', sparkline: [2.0, 1.9, 2.0, 1.9, 2.0, 1.9, 1.9], icon: 'scale-balance' },
    ],
    Biology: [
      { title: 'Evolution', subject: 'Biology', score: 0.02, change: 0.01, sentiment: 'Stable', color: '#BFAFFF', sparkline: [2.6, 2.5, 2.6, 2.5, 2.5, 2.6, 2.5], icon: 'tortoise' },
    ],
    Chemistry: [
      { title: 'Chemical Equilibrium', subject: 'Chemistry', score: 0.01, change: 0.01, sentiment: 'Stable', color: '#BFAFFF', sparkline: [2.0, 1.9, 2.0, 1.9, 2.0, 1.9, 1.9], icon: 'scale-balance' },
      { title: 'Redox Reactions', subject: 'Chemistry', score: 0.02, change: 0.01, sentiment: 'Stable', color: '#BFAFFF', sparkline: [1.6, 1.7, 1.7, 1.6, 1.7, 1.7, 1.6], icon: 'transfer' },
    ],
    Physics: [
      { title: 'Semiconductors', subject: 'Physics', score: 0.02, change: 0.02, sentiment: 'Stable', color: '#BFAFFF', sparkline: [2.0, 2.1, 2.0, 2.1, 2.0, 2.0, 2.0], icon: 'calendar-check-outline' },
      { title: 'Wave Optics', subject: 'Physics', score: 0.01, change: 0.01, sentiment: 'Stable', color: '#BFAFFF', sparkline: [1.8, 1.8, 1.9, 1.8, 1.9, 1.8, 1.8], icon: 'waves' },
    ],
  },
  gaps: {
    All: [
      { chapter: 'Solid State', subject: 'Physics', classLevel: 'Class 12', lastAppeared: 2023, avgGap: '1.0 yr', gapYears: '2 Years Gap', score: 2.0, confidence: 'High', tone: '#F8DDDD', icon: 'clock-alert-outline' },
      { chapter: 'p-Block Elements', subject: 'Chemistry', classLevel: 'Class 11', lastAppeared: 2023, avgGap: '1.0 yr', gapYears: '2 Years Gap', score: 2.0, confidence: 'High', tone: '#F7E1D4', icon: 'timer-sand' },
      { chapter: 'Metallurgy', subject: 'Chemistry', classLevel: 'Class 12', lastAppeared: 2023, avgGap: '1.2 yr', gapYears: '2 Years Gap', score: 1.8, confidence: 'High', tone: '#F9E7BF', icon: 'anvil' },
      { chapter: 'Environmental Issues', subject: 'Biology', classLevel: 'Class 12', lastAppeared: 2023, avgGap: '1.1 yr', gapYears: '2 Years Gap', score: 1.7, confidence: 'Medium', tone: '#E6F0BE', icon: 'earth' },
      { chapter: 'Ray Optics', subject: 'Physics', classLevel: 'Class 12', lastAppeared: 2022, avgGap: '1.3 yr', gapYears: '3 Years Gap', score: 1.6, confidence: 'Medium', tone: '#D9E6FF', icon: 'image-filter-center-focus' },
    ],
    Biology: [
      { chapter: 'Environmental Issues', subject: 'Biology', classLevel: 'Class 12', lastAppeared: 2023, avgGap: '1.1 yr', gapYears: '2 Years Gap', score: 1.7, confidence: 'Medium', tone: '#E6F0BE', icon: 'earth' },
      { chapter: 'Transport in Plants', subject: 'Biology', classLevel: 'Class 11', lastAppeared: 2022, avgGap: '1.2 yr', gapYears: '3 Years Gap', score: 1.6, confidence: 'Medium', tone: '#E6F0BE', icon: 'leaf' },
    ],
    Chemistry: [
      { chapter: 'p-Block Elements', subject: 'Chemistry', classLevel: 'Class 11', lastAppeared: 2023, avgGap: '1.0 yr', gapYears: '2 Years Gap', score: 2.0, confidence: 'High', tone: '#F7E1D4', icon: 'timer-sand' },
      { chapter: 'Metallurgy', subject: 'Chemistry', classLevel: 'Class 12', lastAppeared: 2023, avgGap: '1.2 yr', gapYears: '2 Years Gap', score: 1.8, confidence: 'High', tone: '#F9E7BF', icon: 'anvil' },
    ],
    Physics: [
      { chapter: 'Solid State', subject: 'Physics', classLevel: 'Class 12', lastAppeared: 2023, avgGap: '1.0 yr', gapYears: '2 Years Gap', score: 2.0, confidence: 'High', tone: '#F8DDDD', icon: 'clock-alert-outline' },
      { chapter: 'Ray Optics', subject: 'Physics', classLevel: 'Class 12', lastAppeared: 2022, avgGap: '1.3 yr', gapYears: '3 Years Gap', score: 1.6, confidence: 'Medium', tone: '#D9E6FF', icon: 'image-filter-center-focus' },
    ],
  },
  gapTimeline: [
    { chapter: 'Solid State', subject: 'Physics', years: [true, true, false, true, true, true, true, true, false, false, false] },
    { chapter: 'p-Block (Class 11)', subject: 'Chemistry', years: [false, true, true, false, true, true, true, true, false, false, false] },
    { chapter: 'Metallurgy', subject: 'Chemistry', years: [false, true, true, false, true, true, true, false, true, false, false] },
    { chapter: 'Environmental Issues', subject: 'Biology', years: [true, true, false, true, false, true, true, false, true, false, false] },
    { chapter: 'Ray Optics', subject: 'Physics', years: [false, true, true, false, true, true, false, true, false, false, false] },
  ],
};

export const predictionsData: PredictionsData = {
  overallConfidence: 82,
  confidenceLabel: 'High Confidence',
  confidenceDelta: '9% vs last week',
  confidenceTrend: [2, 2, 2.5, 3, 3.2, 3.9, 3.7, 4.3, 5.4],
  predictions: {
    All: [
      mkP({ rank: 1, chapter: 'Current Electricity', subject: 'Physics', probability: 92, confidence: 'HIGH', trend: 'Appeared 6/7 years', trendDelta: '+ 18%', sparkline: [2, 3, 2.6, 3.5, 3.2, 4.0, 5.0], icon: 'flash', color: colors.limeDeep }),
      mkP({ rank: 2, chapter: 'Molecular Basis of Inheritance', subject: 'Biology', probability: 89, confidence: 'HIGH', trend: 'Appeared 6/7 years', trendDelta: '+ 12%', sparkline: [2.3, 2.9, 2.8, 3.5, 3.3, 4.1, 4.5], icon: 'dna', color: colors.limeDeep }),
      mkP({ rank: 3, chapter: 'Aldehydes & Ketones', subject: 'Chemistry', probability: 78, confidence: 'HIGH', trend: 'Appeared 5/7 years', trendDelta: '+ 10%', sparkline: [1.6, 2.0, 2.2, 2.4, 2.3, 3.0, 3.4], icon: 'flask-outline', color: colors.limeDeep }),
      mkP({ rank: 4, chapter: 'Ray Optics', subject: 'Physics', probability: 68, confidence: 'MEDIUM', trend: 'Appeared 5/7 years', trendDelta: '+ 6%', sparkline: [1.4, 1.8, 1.7, 2.5, 2.3, 2.8, 3.0], icon: 'image-filter-center-focus', color: colors.yellow }),
      mkP({ rank: 5, chapter: 'Environmental Issues', subject: 'Biology', probability: 64, confidence: 'MEDIUM', trend: 'Appeared 4/7 years', trendDelta: '+ 5%', sparkline: [1.0, 1.1, 1.0, 1.2, 1.1, 1.8, 1.7], icon: 'leaf-off', color: colors.red }),
    ],
    Biology: [
      mkP({ rank: 1, chapter: 'Molecular Basis of Inheritance', subject: 'Biology', probability: 89, confidence: 'HIGH', trend: 'Appeared 6/7 years', trendDelta: '+ 12%', sparkline: [2.3, 2.9, 2.8, 3.5, 3.3, 4.1, 4.5], icon: 'dna', color: colors.limeDeep }),
      mkP({ rank: 2, chapter: 'Environmental Issues', subject: 'Biology', probability: 64, confidence: 'MEDIUM', trend: 'Appeared 4/7 years', trendDelta: '+ 5%', sparkline: [1.0, 1.1, 1.0, 1.2, 1.1, 1.8, 1.7], icon: 'leaf-off', color: colors.red }),
    ],
    Chemistry: [
      mkP({ rank: 1, chapter: 'Aldehydes & Ketones', subject: 'Chemistry', probability: 78, confidence: 'HIGH', trend: 'Appeared 5/7 years', trendDelta: '+ 10%', sparkline: [1.6, 2.0, 2.2, 2.4, 2.3, 3.0, 3.4], icon: 'flask-outline', color: colors.limeDeep }),
      mkP({ rank: 2, chapter: 'p-Block Elements', subject: 'Chemistry', probability: 67, confidence: 'MEDIUM', trend: 'Appeared 4/7 years', trendDelta: '+ 7%', sparkline: [1.4, 1.7, 1.9, 1.8, 2.4, 2.6, 2.8], icon: 'atom', color: colors.yellow }),
    ],
    Physics: [
      mkP({ rank: 1, chapter: 'Current Electricity', subject: 'Physics', probability: 92, confidence: 'HIGH', trend: 'Appeared 6/7 years', trendDelta: '+ 18%', sparkline: [2, 3, 2.6, 3.5, 3.2, 4.0, 5.0], icon: 'flash', color: colors.limeDeep }),
      mkP({ rank: 2, chapter: 'Ray Optics', subject: 'Physics', probability: 68, confidence: 'MEDIUM', trend: 'Appeared 5/7 years', trendDelta: '+ 6%', sparkline: [1.4, 1.8, 1.7, 2.5, 2.3, 2.8, 3.0], icon: 'image-filter-center-focus', color: colors.yellow }),
    ],
  },
  distribution: {
    total: 37,
    items: [
      { label: 'High Probability', count: 15, percent: 40, color: colors.limeDeep },
      { label: 'Medium Probability', count: 13, percent: 35, color: colors.yellow },
      { label: 'Low Probability', count: 6, percent: 16, color: '#F3B36E' },
      { label: 'Unlikely', count: 3, percent: 9, color: colors.red },
    ],
  },
  explainer: {
    title: 'How it works',
    description:
      'Our AI analyzes 12 years of NEET questions to predict which chapters are most likely to appear in 2026.',
    cta: 'Learn more',
  },
  recommendation: {
    title: 'AI Recommendation',
    description:
      'Focus on high probability chapters first. You have 15 high probability chapters with 82% average confidence.',
    cta: 'Personalized Study Plan',
  },
};

export const questionBrowserData: { chapters: QuestionBrowserChapter[] } = {
  chapters: [
    { chapter: 'Molecular Basis of Inheritance', subject: 'Biology', classLevel: 'Class 12', questions: 75, weightage: 6.7, easy: 15, medium: 60, hard: 25, icon: 'dna' },
    { chapter: 'Biotechnology: Principles & Processes', subject: 'Biology', classLevel: 'Class 12', questions: 52, weightage: 4.6, easy: 20, medium: 55, hard: 25, icon: 'leaf' },
    { chapter: 'Cell: The Unit of Life', subject: 'Biology', classLevel: 'Class 11', questions: 49, weightage: 4.4, easy: 15, medium: 50, hard: 35, icon: 'hexagon-multiple-outline' },
    { chapter: 'Principles of Inheritance & Variation', subject: 'Biology', classLevel: 'Class 12', questions: 48, weightage: 4.3, easy: 20, medium: 45, hard: 35, icon: 'source-branch' },
    { chapter: 'Sexual Reproduction in Flowering Plants', subject: 'Biology', classLevel: 'Class 12', questions: 45, weightage: 4.0, easy: 20, medium: 50, hard: 30, icon: 'flower-outline' },
    { chapter: 'Plant Growth & Development', subject: 'Biology', classLevel: 'Class 11', questions: 42, weightage: 3.6, easy: 15, medium: 55, hard: 30, icon: 'sprout-outline' },
    { chapter: 'Microbes in Human Welfare', subject: 'Biology', classLevel: 'Class 12', questions: 38, weightage: 3.2, easy: 25, medium: 50, hard: 25, icon: 'bacteria' },
    { chapter: 'Current Electricity', subject: 'Physics', classLevel: 'Class 12', questions: 39, weightage: 6.9, easy: 17, medium: 52, hard: 31, icon: 'flash' },
    { chapter: 'Ray Optics', subject: 'Physics', classLevel: 'Class 12', questions: 34, weightage: 6.1, easy: 20, medium: 45, hard: 35, icon: 'image-filter-center-focus' },
    { chapter: 'Semiconductors', subject: 'Physics', classLevel: 'Class 12', questions: 28, weightage: 4.9, easy: 18, medium: 50, hard: 32, icon: 'chip' },
    { chapter: 'Wave Optics', subject: 'Physics', classLevel: 'Class 12', questions: 26, weightage: 4.6, easy: 15, medium: 50, hard: 35, icon: 'waves' },
    { chapter: 'Electromagnetic Induction', subject: 'Physics', classLevel: 'Class 12', questions: 24, weightage: 4.3, easy: 20, medium: 45, hard: 35, icon: 'magnet-on' },
    { chapter: 'Gravitation', subject: 'Physics', classLevel: 'Class 11', questions: 22, weightage: 3.9, easy: 15, medium: 55, hard: 30, icon: 'earth' },
    { chapter: 'Thermodynamics', subject: 'Physics', classLevel: 'Class 11', questions: 20, weightage: 3.6, easy: 20, medium: 50, hard: 30, icon: 'thermometer' },
    { chapter: 'Aldehydes & Ketones', subject: 'Chemistry', classLevel: 'Class 12', questions: 31, weightage: 5.5, easy: 15, medium: 57, hard: 28, icon: 'flask-outline' },
    { chapter: 'p-Block Elements', subject: 'Chemistry', classLevel: 'Class 11', questions: 28, weightage: 5.0, easy: 22, medium: 50, hard: 28, icon: 'atom' },
    { chapter: 'Chemical Equilibrium', subject: 'Chemistry', classLevel: 'Class 11', questions: 26, weightage: 4.7, easy: 18, medium: 52, hard: 30, icon: 'scale-balance' },
    { chapter: 'Coordination Compounds', subject: 'Chemistry', classLevel: 'Class 12', questions: 24, weightage: 4.3, easy: 20, medium: 55, hard: 25, icon: 'molecule' },
    { chapter: 'Chemical Bonding', subject: 'Chemistry', classLevel: 'Class 11', questions: 22, weightage: 3.9, easy: 25, medium: 50, hard: 25, icon: 'link-variant' },
    { chapter: 'Electrochemistry', subject: 'Chemistry', classLevel: 'Class 12', questions: 20, weightage: 3.6, easy: 15, medium: 55, hard: 30, icon: 'battery-charging' },
    { chapter: 'Solutions', subject: 'Chemistry', classLevel: 'Class 12', questions: 18, weightage: 3.2, easy: 20, medium: 50, hard: 30, icon: 'beaker-outline' },
  ],
};

export const questionDetailData = {
  year: 2023,
  shift: 'May 7, Shift 1',
  subject: 'Physics',
  subjectIcon: 'atom-variant',
  classLevel: 'Class 12',
  difficulty: 'Medium',
  attempted: 68,
  questionText: 'A rectangular loop of area $A$ and resistance $R$ is moving with a constant velocity $v$ in a region of uniform magnetic field $B$ directed perpendicular to the plane of the loop. The induced emf in the loop is proportional to:',
  options: ['$\\frac{v}{B}$', '$\\frac{B A}{R}$', '$B A v$', '$\\frac{B A v}{R}$'],
  correctAnswer: 'C',
  explanation: 'As the loop moves with velocity $v$ perpendicular to $B$, the area inside the magnetic field changes. Induced emf is given by Faraday\'s law: $\\varepsilon = -\\frac{d\\Phi}{dt}$. For a rectangular loop moving out of the field, $\\Phi = B A$, and $\\frac{dA}{dt} = l v$ (where $l$ is the length in the direction of motion). Therefore $\\varepsilon = B \\cdot \\frac{dA}{dt} = B(l v) = B A v$ (since $A = l$ for unit width).',
  analytics: {
    attempted: 68,
    attemptedLevel: 'High',
    correct: 56,
    correctLevel: 'Medium',
    weightage: 0.78,
    weightageLevel: 'High',
    yearsAppeared: '8 / 12',
    yearAccuracy: [48, 52, 61, 59, 63, 55, 57, 62, 65, 58, 58],
  },
  similarQuestions: [
    { year: 2024, shift: 'June Shift 2', difficulty: 'Medium' },
    { year: 2022, shift: 'Sept Shift 1', difficulty: 'Medium' },
    { year: 2021, shift: 'Aug Shift 2', difficulty: 'Medium' },
    { year: 2019, shift: 'May Shift 1', difficulty: 'Medium' },
    { year: 2018, shift: 'April Shift 2', difficulty: 'Easy' },
  ],
  currentIndex: 8,
  totalQuestions: 2240,
};

export const chatData = {
  suggestions: [
    { text: 'Explain photosynthesis in detail', icon: 'book-open-page-variant-outline', bg: '#EAF2C8' },
    { text: 'Difference between SN1 and SN2 reaction', icon: 'flask-outline', bg: '#F1EEFF' },
    { text: 'Derive the formula for EMF in a moving conductor', icon: 'flash', bg: '#E8F5A4' },
    { text: 'How to improve accuracy in NEET Physics?', icon: 'help-circle-outline', bg: '#FFF0D4' },
    { text: 'Give me a summary of human heart', icon: 'book-outline', bg: '#EAF2C8' },
    { text: 'Create a study plan for last 60 days', icon: 'format-list-checks', bg: '#F1EEFF' },
  ],
  initialMessages: [
    {
      role: 'user' as const,
      text: 'Explain the mechanism of electrophilic substitution reaction in benzene.',
      timestamp: '9:40 AM',
    },
    {
      role: 'assistant' as const,
      text: 'Sure! Electrophilic substitution in benzene occurs in three main steps:\n\n1. Generation of electrophile: An electrophile (E⁺) is generated using a suitable reagent or catalyst.\n\n2. Attack on benzene ring: The electrophile attacks the π-electron cloud of benzene to form a carbocation intermediate (arenium ion).\n\n3. Deprotonation: A base removes a proton from the intermediate, restoring aromaticity and forming the substituted benzene.\n\nThis mechanism explains the high stability and characteristic substitution reactions of benzene.',
      timestamp: '9:40 AM',
    },
  ],
  followUps: [
    'Can you give an example?',
    'Why is benzene so stable?',
    'Draw the mechanism',
  ],
};

export const chapterDetailData = {
  chapter: 'Molecular Basis of Inheritance',
  subject: 'Biology',
  classLevel: 'Class 12',
  badge: 'High Priority',
  mastery: 72,
  totalQuestions: 52,
  avgLastAppeared: '6.7 yrs',
  predictedProbability: 89,
  importance: 'High',
  aiInsight: 'This chapter has a high weightage in NEET. Focus on weak topics to improve your score.',
  overview: 'This chapter explains the genetic material, its replication, transcription and translation processes and how traits are expressed and inherited.',
  performance: {
    accuracy: 68,
    classAvg: 89,
    weightage: 0.78,
    yearAccuracy: [48, 52, 59, 63, 65, 55, 57, 62, 60, 66, 68],
  },
  quickStats: [
    { label: 'First Appeared', value: '2013', icon: 'calendar-blank-outline', highlight: false },
    { label: 'Last Appeared', value: '2024', icon: 'calendar-check-outline', highlight: false },
    { label: 'Avg. Time to Solve', value: '8.2 min', icon: 'clock-outline', highlight: false },
    { label: 'Your Attempts', value: '24', icon: 'chart-bar', highlight: false },
    { label: 'Accuracy Trend', value: 'Improving', icon: 'trending-up', highlight: true },
  ],
  resources: [
    { name: 'NCERT Notes', type: 'PDF', icon: 'file-document-outline' },
    { name: 'Mind Map', type: 'PDF', icon: 'sitemap-outline' },
    { name: 'Formula Sheet', type: 'PDF', icon: 'sigma' },
    { name: 'Flashcards', type: '32 Cards', icon: 'cards-outline' },
  ],
  topics: [
    { name: 'Structure of DNA and RNA', questions: 5, weightage: 'High Weightage', accuracy: 85 },
    { name: 'DNA Replication', questions: 6, weightage: 'High Weightage', accuracy: 72 },
    { name: 'Transcription', questions: 5, weightage: 'Medium Weightage', accuracy: 65 },
    { name: 'Genetic Code and Translation', questions: 6, weightage: 'High Weightage', accuracy: 78 },
    { name: 'Gene Expression', questions: 4, weightage: 'Medium Weightage', accuracy: 60 },
    { name: 'Human Genome Project', questions: 3, weightage: 'Low Weightage', accuracy: 82 },
    { name: 'DNA Fingerprinting', questions: 4, weightage: 'Medium Weightage', accuracy: 70 },
    { name: 'Packaging of DNA', questions: 3, weightage: 'Low Weightage', accuracy: 55 },
    { name: 'Search for Genetic Material', questions: 4, weightage: 'Medium Weightage', accuracy: 75 },
    { name: 'Lac Operon', questions: 5, weightage: 'High Weightage', accuracy: 68 },
    { name: 'Post-translational Modifications', questions: 3, weightage: 'Low Weightage', accuracy: 50 },
    { name: 'Regulation of Gene Expression', questions: 4, weightage: 'Medium Weightage', accuracy: 62 },
  ],
};
