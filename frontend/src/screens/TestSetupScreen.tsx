import React, { useEffect, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import { getAvailableFilters } from '../services/neetApi';
import { buildTestSession, type TestConfig, type TestMode, type DifficultyMix } from '../services/testService';
import type { AppNavigationProp } from '../navigation/types';

const YEARS = [2025,2024,2023,2022,2021,2020,2019,2018,2017,2016,2015,2014];
const SUBJECTS = ['Physics', 'Chemistry', 'Biology'];
const DIFF_COLOR: Record<string, string> = { all: colors.lime, easy: colors.green, medium: colors.yellow, hard: colors.red };

function Chip({ label, active, color, onPress }: { label: string; active: boolean; color?: string; onPress: () => void }) {
  return (
    <TouchableOpacity
      style={[s.chip, active && { backgroundColor: color ?? colors.lime, borderColor: color ?? colors.limeDeep }]}
      onPress={onPress} activeOpacity={0.8}>
      <Text style={[s.chipText, active && { color: colors.black, fontWeight: '700' }]}>{label}</Text>
    </TouchableOpacity>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export function TestSetupScreen() {
  const nav = useNavigation<AppNavigationProp>();
  const [mode, setMode] = useState<TestMode>('full_neet');
  const [year, setYear] = useState<number | 'random' | null>(null);
  const [subject, setSubject] = useState<string | null>(null);
  const [chapters, setChapters] = useState<string[]>([]);
  const [classLevel, setClassLevel] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState<DifficultyMix>('all');
  const [questionCount, setQuestionCount] = useState(45);
  const [availableChapters, setAvailableChapters] = useState<string[]>([]);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (subject) {
      getAvailableFilters(subject).then(f => setAvailableChapters(f.chapters)).catch(() => {});
    } else {
      setAvailableChapters([]);
      setChapters([]);
    }
  }, [subject]);

  // Auto question count for Full NEET
  useEffect(() => {
    if (mode === 'full_neet') setQuestionCount(180);
    else if (mode === 'subject') setQuestionCount(45);
  }, [mode]);

  const toggleChapter = (ch: string) =>
    setChapters(prev => prev.includes(ch) ? prev.filter(c => c !== ch) : [...prev, ch]);

  const autoMinutes = mode === 'full_neet' ? questionCount : Math.ceil(questionCount * 1.5);

  async function handleStart() {
    setError('');
    if (mode === 'subject' && !subject) { setError('Please select a subject.'); return; }
    setStarting(true);
    try {
      const config: TestConfig = {
        mode,
        year: mode === 'full_neet' ? (year ?? 'random') : undefined,
        subject: subject ?? undefined,
        chapters: chapters.length > 0 ? chapters : undefined,
        classLevel,
        difficulty,
        questionCount,
        durationMinutes: autoMinutes,
      };
      const session = await buildTestSession(config);
      if (session.questions.length === 0) { setError('No questions found for these filters. Try broader settings.'); return; }
      (nav as any).navigate('TestTaking', { session });
    } catch (e) {
      setError('Failed to load questions. Check backend connection.');
    } finally {
      setStarting(false);
    }
  }

  const countOptions = [10, 20, 30, 45, 60, 90, 120, 180];

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity style={s.backBtn} onPress={() => nav.goBack()}>
            <Feather name="arrow-left" size={20} color={colors.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>Test Setup ✦</Text>
            <Text style={s.subtitle}>Configure your NEET practice exam</Text>
          </View>
        </View>

        {/* Mode cards */}
        <Section title="Exam Mode">
          <View style={s.modeRow}>
            {[
              { key: 'full_neet', label: 'Full NEET', icon: 'file-document-outline', sub: '180 Qs • 3 hrs • All subjects' },
              { key: 'subject', label: 'Subject Test', icon: 'book-open-outline', sub: 'One subject • Custom Qs' },
              { key: 'custom', label: 'Custom Mix', icon: 'tune-variant', sub: 'Your rules, your exam' },
            ].map(m => {
              const active = mode === m.key;
              return (
                <TouchableOpacity key={m.key} style={[s.modeCard, active && s.modeCardActive]}
                  onPress={() => setMode(m.key as TestMode)} activeOpacity={0.85}>
                  <MaterialCommunityIcons name={m.icon as never} size={24} color={active ? colors.black : colors.textSoft} />
                  <Text style={[s.modeLabel, active && { color: colors.black }]}>{m.label}</Text>
                  <Text style={[s.modeSub, active && { color: '#555' }]}>{m.sub}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Section>

        {/* Full NEET: year selection */}
        {mode === 'full_neet' && (
          <Section title="Year / Paper">
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={s.chipRow}>
                <Chip label="🎲 Random Mix" active={year === 'random' || year === null}
                  onPress={() => setYear('random')} />
                {YEARS.map(y => (
                  <Chip key={y} label={String(y)} active={year === y} onPress={() => setYear(year === y ? 'random' : y)} />
                ))}
              </View>
            </ScrollView>
          </Section>
        )}

        {/* Subject & Custom: subject selection */}
        {(mode === 'subject' || mode === 'custom') && (
          <Section title="Subject">
            <View style={s.chipRow}>
              {SUBJECTS.map(sub => (
                <Chip key={sub} label={sub} active={subject === sub}
                  onPress={() => { setSubject(subject === sub ? null : sub); setChapters([]); }} />
              ))}
            </View>
          </Section>
        )}

        {/* Class filter */}
        {mode !== 'full_neet' && (
          <Section title="Class">
            <View style={s.chipRow}>
              {['All', 'Class 11', 'Class 12'].map(cl => (
                <Chip key={cl} label={cl} active={(classLevel ?? 'All') === cl}
                  onPress={() => setClassLevel(cl === 'All' ? null : cl)} />
              ))}
            </View>
          </Section>
        )}

        {/* Difficulty */}
        <Section title="Difficulty">
          <View style={s.chipRow}>
            {(['all', 'easy', 'medium', 'hard'] as DifficultyMix[]).map(d => (
              <Chip key={d} label={d.charAt(0).toUpperCase() + d.slice(1)} active={difficulty === d}
                color={DIFF_COLOR[d]} onPress={() => setDifficulty(d)} />
            ))}
          </View>
        </Section>

        {/* Chapter selection (if subject selected) */}
        {availableChapters.length > 0 && (
          <Section title={`Chapters (${subject}) — ${chapters.length === 0 ? 'All' : chapters.length + ' selected'}`}>
            <View style={s.chipGrid}>
              {availableChapters.map(ch => (
                <TouchableOpacity key={ch} style={[s.chapterChip, chapters.includes(ch) && s.chapterChipActive]}
                  onPress={() => toggleChapter(ch)}>
                  <Text style={[s.chapterChipText, chapters.includes(ch) && s.chapterChipTextActive]} numberOfLines={1}>{ch}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Section>
        )}

        {/* Question count (not for full_neet) */}
        {mode !== 'full_neet' && (
          <Section title="Number of Questions">
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={s.chipRow}>
                {countOptions.map(n => (
                  <Chip key={n} label={String(n)} active={questionCount === n} onPress={() => setQuestionCount(n)} />
                ))}
              </View>
            </ScrollView>
          </Section>
        )}

        {/* Summary Card */}
        <View style={s.summaryCard}>
          <MaterialCommunityIcons name="clipboard-check-outline" size={22} color={colors.limeDeep} />
          <View style={{ flex: 1 }}>
            <Text style={s.summaryTitle}>Exam Summary</Text>
            <Text style={s.summaryLine}>📋 {questionCount} Questions  •  🎯 {questionCount * 4} Marks</Text>
            <Text style={s.summaryLine}>⏱️ {autoMinutes} minutes  •  ✏️ +4 / −1 marking</Text>
            {subject && <Text style={s.summaryLine}>📚 {subject}{chapters.length > 0 ? ` • ${chapters.length} chapters` : ''}</Text>}
            {difficulty !== 'all' && <Text style={s.summaryLine}>🔥 {difficulty} questions only</Text>}
          </View>
        </View>

        {error ? <Text style={s.errorText}>{error}</Text> : null}

        {/* Start Button */}
        <TouchableOpacity style={[s.startBtn, starting && { opacity: 0.7 }]}
          onPress={handleStart} disabled={starting} activeOpacity={0.9}>
          {starting
            ? <ActivityIndicator color={colors.black} />
            : <><MaterialCommunityIcons name="play" size={22} color={colors.black} /><Text style={s.startText}>Start Exam</Text></>}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: 60, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: spacing.sm },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  section: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow, gap: 10 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: colors.text },
  modeRow: { flexDirection: 'row', gap: 8 },
  modeCard: { flex: 1, borderRadius: radius.md, padding: 12, backgroundColor: colors.surfaceMuted, alignItems: 'center', gap: 6, borderWidth: 2, borderColor: 'transparent' },
  modeCardActive: { backgroundColor: colors.lime, borderColor: colors.limeDeep },
  modeLabel: { fontSize: 12, fontWeight: '700', color: colors.textSoft, textAlign: 'center' },
  modeSub: { fontSize: 9, color: colors.textMuted, textAlign: 'center' },
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, borderWidth: 1.5, borderColor: 'transparent' },
  chipText: { fontSize: 12, color: colors.textSoft, fontWeight: '600' },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chapterChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.surfaceMuted, maxWidth: 160 },
  chapterChipActive: { backgroundColor: colors.lime },
  chapterChipText: { fontSize: 11, color: colors.textSoft },
  chapterChipTextActive: { color: colors.black, fontWeight: '700' },
  summaryCard: { backgroundColor: '#F3F7D7', borderRadius: radius.lg, padding: spacing.md, flexDirection: 'row', gap: 12, alignItems: 'flex-start', ...shadow },
  summaryTitle: { fontSize: 13, fontWeight: '800', color: colors.text, marginBottom: 4 },
  summaryLine: { fontSize: 12, color: colors.textSoft, marginTop: 2 },
  errorText: { color: colors.red, fontSize: 12, fontWeight: '600', textAlign: 'center' },
  startBtn: { backgroundColor: colors.lime, borderRadius: radius.lg, paddingVertical: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, ...shadow },
  startText: { fontSize: 16, fontWeight: '800', color: colors.black },
});
