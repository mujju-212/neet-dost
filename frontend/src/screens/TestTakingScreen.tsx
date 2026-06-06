import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { FlatList, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import { computeResult, type TestAnswer, type TestSession } from '../services/testService';

const DIFF_COLOR: Record<string, string> = { Easy: colors.green, Medium: colors.yellow, Hard: colors.red };
const OPT_LABELS = ['A', 'B', 'C', 'D'];

function formatTime(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
  return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
}

export function TestTakingScreen() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const session: TestSession = route.params?.session;

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<TestAnswer[]>(
    session.questions.map(q => ({ questionId: q.id, selectedOption: null, markedForReview: false }))
  );
  const [timeLeft, setTimeLeft] = useState(session.durationSeconds);
  const [showPalette, setShowPalette] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const timeTakenRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const answersRef = useRef<TestAnswer[]>([]);
  const timeLeftRef = useRef(0);
  const hasSubmittedRef = useRef(false);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  const handleSubmit = useCallback((auto = false) => {
    if (hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;
    clearInterval(timerRef.current!);
    setShowSubmitConfirm(false);
    const finalAnswers = answersRef.current;
    const timeTaken = Math.max(0, session.durationSeconds - timeLeftRef.current + (auto ? 0 : 0));
    const result = computeResult(session, finalAnswers, timeTaken);
    nav.navigate('TestResult', { session, answers: finalAnswers, result });
  }, [nav, session]);

  useEffect(() => {
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        timeTakenRef.current++;
        if (t <= 1) {
          clearInterval(timerRef.current!);
          handleSubmit(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current!);
  }, [handleSubmit]);

  const currentQ = session.questions[currentIdx];
  const currentAns = answers[currentIdx];
  const totalQs = session.questions.length;

  const attempted = answers.filter(a => a.selectedOption !== null).length;
  const marked = answers.filter(a => a.markedForReview).length;

  function selectOption(optIdx: number) {
    setAnswers(prev => prev.map((a, i) =>
      i === currentIdx ? { ...a, selectedOption: a.selectedOption === optIdx ? null : optIdx } : a
    ));
  }

  function toggleReview() {
    setAnswers(prev => prev.map((a, i) =>
      i === currentIdx ? { ...a, markedForReview: !a.markedForReview } : a
    ));
  }

  function goTo(idx: number) {
    setCurrentIdx(idx);
    setShowPalette(false);
  }

  function confirmSubmit() {
    setShowSubmitConfirm(true);
  }

  // Question palette status color
  function paletteBg(idx: number) {
    const a = answers[idx];
    if (a.markedForReview) return '#9D8BFF';
    if (a.selectedOption !== null) return colors.limeDeep;
    return colors.surfaceMuted;
  }

  const timerColor = timeLeft < 300 ? colors.red : timeLeft < 600 ? colors.yellow : colors.text;

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      {/* Top Bar */}
      <View style={s.topBar}>
        <View style={s.topLeft}>
          <Text style={s.topTitle} numberOfLines={1}>
            {session.config.mode === 'full_neet' ? 'NEET Full Test' : `${session.config.subject ?? 'Custom'} Test`}
          </Text>
          <Text style={s.topMeta}>{currentIdx + 1}/{totalQs} • {attempted} done</Text>
        </View>
        <View style={s.topRight}>
          <View style={[s.timerPill, { borderColor: timerColor }]}>
            <Feather name="clock" size={14} color={timerColor} />
            <Text style={[s.timerText, { color: timerColor }]}>{formatTime(timeLeft)}</Text>
          </View>
          <TouchableOpacity style={s.paletteBtn} onPress={() => setShowPalette(v => !v)}>
            <MaterialCommunityIcons name="view-grid-outline" size={20} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Palette overlay */}
      {showPalette && (
        <View style={s.paletteOverlay}>
          <View style={s.paletteHeader}>
            <Text style={s.paletteTitle}>Question Palette</Text>
            <TouchableOpacity onPress={() => setShowPalette(false)}>
              <Feather name="x" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>
          <View style={s.paletteLegend}>
            {[{ c: colors.limeDeep, l: 'Answered' }, { c: '#9D8BFF', l: 'Marked' }, { c: colors.surfaceMuted, l: 'Not visited' }].map(i => (
              <View key={i.l} style={s.legendItem}><View style={[s.legendDot, { backgroundColor: i.c }]} /><Text style={s.legendText}>{i.l}</Text></View>
            ))}
          </View>
          <FlatList
            data={session.questions}
            numColumns={7}
            keyExtractor={(_, i) => String(i)}
            contentContainerStyle={s.paletteGrid}
            renderItem={({ index }) => (
              <TouchableOpacity style={[s.paletteDot, { backgroundColor: paletteBg(index) }]} onPress={() => goTo(index)}>
                <Text style={[s.paletteDotText, (answers[index].selectedOption !== null || answers[index].markedForReview) && { color: '#fff' }]}>{index + 1}</Text>
              </TouchableOpacity>
            )}
          />
          <TouchableOpacity style={s.submitBtnSmall} onPress={confirmSubmit}>
            <Text style={s.submitBtnText}>Submit Test</Text>
          </TouchableOpacity>
        </View>
      )}

      {showSubmitConfirm && (
        <View style={s.confirmOverlay}>
          <View style={s.confirmCard}>
            <View style={s.confirmIconWrap}>
              <Feather name="send" size={20} color={colors.black} />
            </View>
            <Text style={s.confirmTitle}>Submit Exam?</Text>
            <Text style={s.confirmText}>
              Attempted: {attempted}/{totalQs}{'\n'}
              Unattempted: {totalQs - attempted}{'\n'}
              Marked for review: {marked}
            </Text>
            <View style={s.confirmActions}>
              <TouchableOpacity style={s.confirmCancelBtn} activeOpacity={0.85} onPress={() => setShowSubmitConfirm(false)}>
                <Text style={s.confirmCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.confirmSubmitBtn} activeOpacity={0.85} onPress={() => handleSubmit()}>
                <Text style={s.confirmSubmitText}>Submit Now</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Main question area */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={s.questionScroll}>
        {/* Subject / Chapter tag */}
        <View style={s.qTagRow}>
          <View style={[s.diffTag, { backgroundColor: (DIFF_COLOR[currentQ.difficulty] ?? colors.yellow) + '20' }]}>
            <View style={[s.diffDot, { backgroundColor: DIFF_COLOR[currentQ.difficulty] ?? colors.yellow }]} />
            <Text style={[s.diffTagText, { color: DIFF_COLOR[currentQ.difficulty] ?? colors.yellow }]}>{currentQ.difficulty}</Text>
          </View>
          <Text style={s.qSubTag} numberOfLines={1}>{currentQ.subject} • {currentQ.chapter}</Text>
          {currentQ.year > 0 && <Text style={s.qYearTag}>{currentQ.year}</Text>}
        </View>

        {/* Question text */}
        <View style={s.qCard}>
          <Text style={s.qNum}>Q{currentIdx + 1}.</Text>
          <Text style={s.qText}>{currentQ.questionText || 'Question text not available.'}</Text>
        </View>

        {/* Options */}
        <View style={s.optionsWrap}>
          {currentQ.options.map((opt, oi) => {
            const selected = currentAns.selectedOption === oi;
            return (
              <TouchableOpacity key={oi} style={[s.option, selected && s.optionSelected]} onPress={() => selectOption(oi)} activeOpacity={0.85}>
                <View style={[s.optLabel, selected && s.optLabelSelected]}>
                  <Text style={[s.optLabelText, selected && { color: colors.black }]}>{OPT_LABELS[oi]}</Text>
                </View>
                <Text style={[s.optText, selected && { fontWeight: '700' }]} numberOfLines={4}>{opt}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Bottom Nav */}
      <View style={s.bottomBar}>
        <TouchableOpacity style={[s.navBtn, s.reviewBtn, currentAns.markedForReview && s.reviewBtnActive]} onPress={toggleReview}>
          <MaterialCommunityIcons name="bookmark-outline" size={18} color={currentAns.markedForReview ? colors.black : colors.textSoft} />
          <Text style={[s.navBtnText, currentAns.markedForReview && { color: colors.black }]}>
            {currentAns.markedForReview ? 'Marked' : 'Mark'}
          </Text>
        </TouchableOpacity>

        <View style={s.navArrows}>
          <TouchableOpacity style={[s.arrowBtn, currentIdx === 0 && s.arrowDisabled]}
            onPress={() => currentIdx > 0 && setCurrentIdx(i => i - 1)} disabled={currentIdx === 0}>
            <Feather name="chevron-left" size={22} color={currentIdx === 0 ? colors.border : colors.text} />
          </TouchableOpacity>
          <Text style={s.navProgress}>{currentIdx + 1} / {totalQs}</Text>
          <TouchableOpacity style={[s.arrowBtn, currentIdx === totalQs - 1 && s.arrowDisabled]}
            onPress={() => currentIdx < totalQs - 1 && setCurrentIdx(i => i + 1)} disabled={currentIdx === totalQs - 1}>
            <Feather name="chevron-right" size={22} color={currentIdx === totalQs - 1 ? colors.border : colors.text} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={[s.navBtn, s.submitBtn]} onPress={confirmSubmit}>
          <Feather name="send" size={16} color={colors.black} />
          <Text style={s.submitBtnText2}>Submit</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: 10, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  topLeft: { flex: 1 },
  topTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  topMeta: { fontSize: 11, color: colors.textMuted, marginTop: 1 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  timerPill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1.5, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  timerText: { fontSize: 14, fontWeight: '800' },
  paletteBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  paletteOverlay: { position: 'absolute', top: 70, right: 16, left: 16, zIndex: 99, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow, maxHeight: 420 },
  paletteHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  paletteTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  paletteLegend: { flexDirection: 'row', gap: 14, marginBottom: 10, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 10, color: colors.textMuted },
  paletteGrid: { paddingVertical: 4 },
  paletteDot: { width: 36, height: 36, borderRadius: 8, margin: 3, alignItems: 'center', justifyContent: 'center' },
  paletteDotText: { fontSize: 10, fontWeight: '700', color: colors.textSoft },
  submitBtnSmall: { backgroundColor: colors.lime, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center', marginTop: 10 },
  confirmOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 120, backgroundColor: 'rgba(16, 16, 16, 0.28)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  confirmCard: { width: '100%', maxWidth: 360, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, alignItems: 'center', gap: 12, ...shadow },
  confirmIconWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  confirmTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  confirmText: { fontSize: 13, lineHeight: 20, color: colors.textSoft, textAlign: 'center' },
  confirmActions: { flexDirection: 'row', gap: 10, width: '100%' },
  confirmCancelBtn: { flex: 1, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' },
  confirmCancelText: { fontSize: 13, fontWeight: '700', color: colors.text },
  confirmSubmitBtn: { flex: 1, backgroundColor: colors.lime, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' },
  confirmSubmitText: { fontSize: 13, fontWeight: '800', color: colors.black },
  questionScroll: { padding: spacing.lg, gap: 14, paddingBottom: 20 },
  qTagRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  diffTag: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 4 },
  diffDot: { width: 6, height: 6, borderRadius: 3 },
  diffTagText: { fontSize: 10, fontWeight: '700' },
  qSubTag: { fontSize: 10, color: colors.textMuted, flex: 1 },
  qYearTag: { fontSize: 10, color: colors.textMuted, fontWeight: '600' },
  qCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow },
  qNum: { fontSize: 13, fontWeight: '800', color: colors.limeDeep, marginBottom: 6 },
  qText: { fontSize: 14, color: colors.text, lineHeight: 22 },
  optionsWrap: { gap: 10 },
  option: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 2, borderColor: 'transparent', ...shadow },
  optionSelected: { borderColor: colors.limeDeep, backgroundColor: '#F6FBE0' },
  optLabel: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  optLabelSelected: { backgroundColor: colors.lime },
  optLabelText: { fontSize: 13, fontWeight: '800', color: colors.textSoft },
  optText: { flex: 1, fontSize: 13, color: colors.text, lineHeight: 20, paddingTop: 4 },
  bottomBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingVertical: 12, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  navBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md },
  reviewBtn: { backgroundColor: colors.surfaceMuted },
  reviewBtnActive: { backgroundColor: '#DCD7FF' },
  navBtnText: { fontSize: 12, fontWeight: '700', color: colors.textSoft },
  navArrows: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  arrowBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  arrowDisabled: { opacity: 0.3 },
  navProgress: { fontSize: 13, fontWeight: '700', color: colors.text, minWidth: 50, textAlign: 'center' },
  submitBtn: { backgroundColor: colors.lime },
  submitBtnText: { fontSize: 13, fontWeight: '800', color: colors.black },
  submitBtnText2: { fontSize: 13, fontWeight: '800', color: colors.black },
});
