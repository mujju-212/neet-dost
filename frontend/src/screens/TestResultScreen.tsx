import React, { useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import type { TestResult, TestSession, TestAnswer } from '../services/testService';

const OPT_LABELS = ['A', 'B', 'C', 'D'];

export function TestResultScreen() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const { session, answers, result }: { session: TestSession; answers: TestAnswer[]; result: TestResult } = route.params;

  const [showReview, setShowReview] = useState(false);
  const ansMap = new Map(answers.map(a => [a.questionId, a]));
  const pct = Math.round((result.score / result.totalMarks) * 100);

  function formatTime(s: number) {
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m ${sec}s`;
  }

  const grade = pct >= 85 ? { label: 'Excellent!', color: colors.green, icon: 'star-circle' as const }
    : pct >= 65 ? { label: 'Good Job!', color: colors.yellow, icon: 'thumb-up-outline' as const }
    : pct >= 45 ? { label: 'Keep Going', color: '#F3B36E', icon: 'arm-flex-outline' as const }
    : { label: 'Need Practice', color: colors.red, icon: 'book-open-outline' as const };

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
        {/* Header */}
        <View style={s.header}>
          <MaterialCommunityIcons name={grade.icon} size={36} color={grade.color} />
          <Text style={[s.gradeText, { color: grade.color }]}>{grade.label}</Text>
          <Text style={s.scoreBig}>{result.score}<Text style={s.scoreOf}>/{result.totalMarks}</Text></Text>
          <Text style={s.scorePct}>{pct}% Score</Text>
        </View>

        {/* Stats row */}
        <View style={s.statsRow}>
          {[
            { label: 'Correct', value: result.correct, color: colors.green, bg: '#E8F8E0' },
            { label: 'Wrong', value: result.wrong, color: colors.red, bg: '#FDE8E8' },
            { label: 'Skipped', value: result.skipped, color: colors.textMuted, bg: colors.surfaceMuted },
            { label: 'Accuracy', value: `${result.accuracy}%`, color: colors.limeDeep, bg: '#EEF8C7' },
          ].map(stat => (
            <View key={stat.label} style={[s.statCard, { backgroundColor: stat.bg }]}>
              <Text style={[s.statVal, { color: stat.color }]}>{stat.value}</Text>
              <Text style={s.statLbl}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* Time & marking */}
        <View style={s.card}>
          <View style={s.infoRow}>
            <Feather name="clock" size={16} color={colors.textSoft} />
            <Text style={s.infoText}>Time: {formatTime(result.timeTakenSeconds)}</Text>
            <Text style={s.infoDot}>•</Text>
            <Text style={s.infoText}>+4 correct, −1 wrong</Text>
          </View>
        </View>

        {/* Subject breakdown */}
        {result.subjectBreakdown.length > 1 && (
          <View style={s.card}>
            <Text style={s.cardTitle}>Subject Breakdown</Text>
            {result.subjectBreakdown.map(sub => {
              const total = sub.correct + sub.wrong + sub.skipped;
              const subPct = total > 0 ? Math.round((sub.correct / total) * 100) : 0;
              return (
                <View key={sub.subject} style={s.subRow}>
                  <Text style={s.subName}>{sub.subject}</Text>
                  <View style={{ flex: 1 }}>
                    <View style={s.subTrack}>
                      <View style={[s.subFill, { width: `${subPct}%`, backgroundColor: subPct >= 70 ? colors.green : subPct >= 50 ? colors.yellow : colors.red }]} />
                    </View>
                    <Text style={s.subMeta}>{sub.correct}✓ {sub.wrong}✗ {sub.skipped}—</Text>
                  </View>
                  <Text style={s.subScore}>{sub.score}</Text>
                </View>
              );
            })}
          </View>
        )}

        {/* Question Review toggle */}
        <TouchableOpacity style={s.reviewToggle} onPress={() => setShowReview(v => !v)}>
          <MaterialCommunityIcons name="format-list-checks" size={18} color={colors.text} />
          <Text style={s.reviewToggleText}>{showReview ? 'Hide' : 'Show'} Question Review</Text>
          <Feather name={showReview ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textMuted} />
        </TouchableOpacity>

        {showReview && (
          <View style={s.card}>
            {session.questions.map((q, i) => {
              const ans = ansMap.get(q.id);
              const selected = ans?.selectedOption ?? null;
              const correct = q.correctOption;
              const isCorrect = selected === correct;
              const isWrong = selected !== null && !isCorrect;
              const isSkipped = selected === null;
              const rowColor = isCorrect ? '#E8F8E0' : isWrong ? '#FDE8E8' : colors.surfaceMuted;
              const icon = isCorrect ? 'check-circle' : isWrong ? 'close-circle' : 'minus-circle-outline';
              const iconColor = isCorrect ? colors.green : isWrong ? colors.red : colors.textMuted;

              return (
                <View key={q.id} style={[s.reviewRow, { backgroundColor: rowColor }]}>
                  <MaterialCommunityIcons name={icon as never} size={18} color={iconColor} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.reviewQNum}>Q{i + 1} — {q.chapter}</Text>
                    <Text style={s.reviewQText} numberOfLines={2}>{q.questionText}</Text>
                    <View style={s.reviewOpts}>
                      {q.options.map((opt, oi) => {
                        const isCorrectOpt = oi === correct;
                        const isSelectedOpt = oi === selected;
                        return (
                          <Text key={oi} style={[
                            s.reviewOpt,
                            isCorrectOpt && s.reviewOptCorrect,
                            isSelectedOpt && !isCorrectOpt && s.reviewOptWrong,
                          ]}>
                            {OPT_LABELS[oi]}. {opt}
                          </Text>
                        );
                      })}
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Action buttons */}
        <View style={s.actionRow}>
          <TouchableOpacity style={s.actionBtn} onPress={() => nav.navigate('TestSetup')}>
            <MaterialCommunityIcons name="refresh" size={18} color={colors.text} />
            <Text style={s.actionBtnText}>New Test</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.actionBtn, s.actionBtnPrimary]} onPress={() => nav.navigate('Drawer')}>
            <Feather name="home" size={18} color={colors.black} />
            <Text style={[s.actionBtnText, { color: colors.black }]}>Home</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: 60, gap: 14 },
  header: { alignItems: 'center', paddingVertical: 24, gap: 6 },
  gradeText: { fontSize: 20, fontWeight: '800' },
  scoreBig: { fontSize: 48, fontWeight: '900', color: colors.text },
  scoreOf: { fontSize: 24, color: colors.textMuted },
  scorePct: { fontSize: 14, color: colors.textMuted },
  statsRow: { flexDirection: 'row', gap: 8 },
  statCard: { flex: 1, borderRadius: radius.md, padding: 10, alignItems: 'center' },
  statVal: { fontSize: 20, fontWeight: '900' },
  statLbl: { fontSize: 9, color: colors.textMuted, marginTop: 2 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow, gap: 10 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  infoText: { fontSize: 12, color: colors.textSoft },
  infoDot: { color: colors.border },
  cardTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  subName: { width: 80, fontSize: 12, fontWeight: '700', color: colors.text },
  subTrack: { height: 6, backgroundColor: colors.border, borderRadius: 3, marginBottom: 3 },
  subFill: { height: 6, borderRadius: 3 },
  subMeta: { fontSize: 10, color: colors.textMuted },
  subScore: { width: 30, fontSize: 14, fontWeight: '800', color: colors.text, textAlign: 'right' },
  reviewToggle: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 10, ...shadow },
  reviewToggleText: { flex: 1, fontSize: 13, fontWeight: '700', color: colors.text },
  reviewRow: { borderRadius: radius.md, padding: 10, flexDirection: 'row', gap: 10, marginBottom: 8 },
  reviewQNum: { fontSize: 10, fontWeight: '700', color: colors.textMuted, marginBottom: 2 },
  reviewQText: { fontSize: 12, color: colors.text, lineHeight: 18 },
  reviewOpts: { marginTop: 6, gap: 2 },
  reviewOpt: { fontSize: 11, color: colors.textSoft },
  reviewOptCorrect: { color: colors.green, fontWeight: '700' },
  reviewOptWrong: { color: colors.red, fontWeight: '700', textDecorationLine: 'line-through' },
  actionRow: { flexDirection: 'row', gap: 12 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16, backgroundColor: colors.surface, borderRadius: radius.lg, ...shadow },
  actionBtnPrimary: { backgroundColor: colors.lime },
  actionBtnText: { fontSize: 14, fontWeight: '700', color: colors.text },
});
