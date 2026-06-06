import { getJson } from './neetApi';
import type { BrowseQuestionItem } from './neetApi';

/* ── Test config types ── */
export type TestMode = 'full_neet' | 'subject' | 'custom';
export type DifficultyMix = 'all' | 'easy' | 'medium' | 'hard';

export type TestConfig = {
  mode: TestMode;
  // Full NEET options
  year?: number | 'random';
  // Subject / custom options
  subject?: string;
  chapters?: string[];
  classLevel?: string | null;
  difficulty?: DifficultyMix;
  questionCount?: number;
  durationMinutes?: number;
};

export type TestQuestion = BrowseQuestionItem & {
  options: string[];
  correctOption: number; // 0-3 index
};

export type TestSession = {
  config: TestConfig;
  questions: TestQuestion[];
  totalMarks: number;
  durationSeconds: number;
};

export type TestAnswer = {
  questionId: string;
  selectedOption: number | null; // null = not attempted
  markedForReview: boolean;
};

export type TestResult = {
  attempted: number;
  correct: number;
  wrong: number;
  skipped: number;
  score: number;
  totalMarks: number;
  accuracy: number;
  timeTakenSeconds: number;
  subjectBreakdown: {
    subject: string;
    correct: number;
    wrong: number;
    skipped: number;
    score: number;
  }[];
};


/* ── Build TestSession from config ── */
export async function buildTestSession(config: TestConfig): Promise<TestSession> {
  const params = new URLSearchParams({ limit: '5000' });
  if (config.mode === 'full_neet' && config.year && config.year !== 'random') {
    params.set('year', String(config.year));
  }
  // Always filter by subject if provided (subject & custom modes)
  if (config.subject) params.set('subject', config.subject);
  // classLevel comes as 'Class 11' or 'Class 12' — extract just the number
  if (config.classLevel) {
    const classNum = config.classLevel.replace(/\D/g, '');
    if (classNum) params.set('class_level', classNum);
  }
  if (config.difficulty && config.difficulty !== 'all') {
    const diffMap: Record<string, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
    params.set('difficulty', diffMap[config.difficulty] ?? config.difficulty);
  }

  const res = await getJson<any>(`/api/questions?${params.toString()}`);
  let raw: any[] = Array.isArray(res?.items) ? res.items : [];

  // Filter by chapters if specified
  if (config.chapters && config.chapters.length > 0) {
    raw = raw.filter(q => config.chapters!.includes(String(q.Chapter_Name ?? q.chapter_name ?? '')));
  }

  // Shuffle
  raw = raw.sort(() => Math.random() - 0.5);

  // Determine count
  let count = config.questionCount ?? (config.mode === 'full_neet' ? 180 : 45);
  raw = raw.slice(0, Math.min(count, raw.length));

  const questions: TestQuestion[] = raw.map((q: any) => {
    const opts = [
      String(q.Option_A ?? q.option_a ?? ''),
      String(q.Option_B ?? q.option_b ?? ''),
      String(q.Option_C ?? q.option_c ?? ''),
      String(q.Option_D ?? q.option_d ?? ''),
    ].filter(o => o.length > 0);

    // Determine correct answer index
    const correct = q.Correct_Answer ?? q.correct_answer ?? 'A';
    const correctIdx = ['A', 'B', 'C', 'D'].indexOf(String(correct).toUpperCase());

    return {
      id: String(q.Question_ID ?? q.question_id ?? Math.random()),
      year: Number(q.Year ?? q.year ?? 0),
      subject: String(q.Subject ?? q.subject ?? ''),
      chapter: String(q.Chapter_Name ?? q.chapter_name ?? ''),
      topic: String(q.Topic_Name ?? q.topic_name ?? ''),
      questionText: String(q.Question_Text ?? q.question_text ?? ''),
      difficulty: String(q.Difficulty_Level ?? q.difficulty_level ?? 'Medium'),
      classLevel: String(q.Class_Level ?? q.Class ?? q.class_level ?? ''),
      questionNumber: Number(q.Question_Number ?? q.question_number ?? 0),
      setCode: String(q.Set_Code ?? q.set_code ?? ''),
      options: opts.length >= 2 ? opts : ['Option A', 'Option B', 'Option C', 'Option D'],
      correctOption: correctIdx >= 0 ? correctIdx : 0,
    };
  });

  // Auto duration: 1 min per question for NEET full, else 1.5 min per question
  const durationMinutes = config.durationMinutes
    ?? (config.mode === 'full_neet' ? questions.length : Math.ceil(questions.length * 1.5));

  return {
    config,
    questions,
    totalMarks: questions.length * 4,
    durationSeconds: durationMinutes * 60,
  };
}

/* ── Compute result ── */
export function computeResult(
  session: TestSession,
  answers: TestAnswer[],
  timeTakenSeconds: number,
): TestResult {
  const ansMap = new Map(answers.map(a => [a.questionId, a]));
  let correct = 0, wrong = 0, skipped = 0;
  const subjectMap: Record<string, { correct: number; wrong: number; skipped: number }> = {};

  for (const q of session.questions) {
    const sub = q.subject || 'Unknown';
    if (!subjectMap[sub]) subjectMap[sub] = { correct: 0, wrong: 0, skipped: 0 };
    const ans = ansMap.get(q.id);
    if (!ans || ans.selectedOption === null) {
      skipped++; subjectMap[sub].skipped++;
    } else if (ans.selectedOption === q.correctOption) {
      correct++; subjectMap[sub].correct++;
    } else {
      wrong++; subjectMap[sub].wrong++;
    }
  }

  const score = correct * 4 - wrong * 1;

  return {
    attempted: correct + wrong,
    correct,
    wrong,
    skipped,
    score,
    totalMarks: session.totalMarks,
    accuracy: correct + wrong > 0 ? Math.round((correct / (correct + wrong)) * 100) : 0,
    timeTakenSeconds,
    subjectBreakdown: Object.entries(subjectMap).map(([subject, d]) => ({
      subject,
      ...d,
      score: d.correct * 4 - d.wrong,
    })),
  };
}
