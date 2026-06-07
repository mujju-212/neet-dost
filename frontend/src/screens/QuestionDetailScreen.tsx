import React, { useEffect, useMemo, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute } from '@react-navigation/native';

import { LatexText } from '../components/LatexText';
import { useQuestionBookmark } from '../services/bookmarks';
import { getQuestionDetail } from '../services/neetApi';
import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import type { QuestionDetailData, SubjectFilter } from '../types';

const OPTIONS = ['A', 'B', 'C', 'D'];

export function QuestionDetailScreen({ navigation }: { navigation?: any }) {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [data, setData] = useState<QuestionDetailData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const route = useRoute();
  const { width } = useWindowDimensions();
  const isNarrow = width < 380;
  const params = route.params as {
    questionId?: string;
    subject?: SubjectFilter;
    chapter?: string;
    questionIds?: string[];
    currentIndex?: number;
  } | undefined;
  const currentQuestionId = params?.questionId ?? params?.questionIds?.[(params?.currentIndex ?? 0)] ?? undefined;
  const questionIds = params?.questionIds?.filter(Boolean) ?? [];
  const hasQuestionFlow = questionIds.length > 0;
  const activeIndex = hasQuestionFlow
    ? Math.max(0, questionIds.indexOf(currentQuestionId ?? '') >= 0 ? questionIds.indexOf(currentQuestionId ?? '') : (params?.currentIndex ?? 0))
    : 0;

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    getQuestionDetail({
      questionId: currentQuestionId,
      subject: params?.subject,
      chapter: params?.chapter,
    })
      .then((payload) => {
        if (isMounted) {
          setData(payload);
          setSelectedOption(null);
          setShowAnswer(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setData(null);
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, [currentQuestionId, params?.subject, params?.chapter]);

  const bookmarkPayload = useMemo(
    () => ({
      questionId: data?.questionId ?? '',
      subject: data?.subject ?? '',
      chapter: data?.chapter ?? '',
      topic: data?.topic ?? '',
      year: data?.year ?? 0,
      difficulty: data?.difficulty ?? '',
      questionText: data?.questionText ?? '',
      savedAt: new Date().toISOString(),
    }),
    [data],
  );
  const {
    isBookmarked,
    isBookmarkLoading,
    toggleBookmark,
  } = useQuestionBookmark(data?.questionId);

  if (!data) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.loadingWrap}>
          <MaterialCommunityIcons name="cloud-off-outline" size={36} color={colors.textMuted} />
          <Text style={styles.loadingTitle}>Question data unavailable</Text>
          <Text style={styles.loadingText}>{isLoading ? 'Loading question details...' : 'Check backend connection.'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const correctAnswer = data.correctAnswer;
  const correctIndex = OPTIONS.indexOf(correctAnswer);
  const correctOptionText = correctIndex >= 0 ? data.options[correctIndex] : (data.correctAnswerText ?? '—');
  const selectedIndex = selectedOption ? OPTIONS.indexOf(selectedOption) : -1;
  const selectedOptionText = selectedIndex >= 0 ? data.options[selectedIndex] : '—';
  const isCorrect = selectedOption === correctAnswer;
  const explanationText = data.explanation ?? 'Explanation not available yet. Tap "View Full Solution" to ask the AI.';
  const displayIndex = hasQuestionFlow ? activeIndex + 1 : (data.currentIndex || 1);
  const displayTotal = hasQuestionFlow ? questionIds.length : data.totalQuestions;
  const similarQuestionIds = data.similarQuestions.map((question) => question.questionId).filter(Boolean);
  const resolvedSubject = (params?.subject ?? data.subject) as SubjectFilter;
  const resolvedChapter = params?.chapter ?? data.chapter;

  function openQuestion(questionId: string, index?: number, ids?: string[]) {
    const resolvedIds = (ids ?? questionIds).filter(Boolean);
    const resolvedIndex = typeof index === 'number'
      ? index
      : resolvedIds.findIndex((id) => id === questionId);
    navigation?.replace?.('QuestionDetail', {
      questionId,
      subject: resolvedSubject,
      chapter: resolvedChapter,
      questionIds: resolvedIds.length ? resolvedIds : undefined,
      currentIndex: resolvedIndex >= 0 ? resolvedIndex : undefined,
    } as never);
  }

  function openRelativeQuestion(offset: -1 | 1) {
    if (!hasQuestionFlow) return;
    const nextIndex = activeIndex + offset;
    if (nextIndex < 0 || nextIndex >= questionIds.length) return;
    const nextQuestionId = questionIds[nextIndex];
    if (!nextQuestionId) return;
    openQuestion(nextQuestionId, nextIndex, questionIds);
  }

  async function handleToggleBookmark() {
    await toggleBookmark(bookmarkPayload);
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* Header */}
        <View style={[styles.headerRow, isNarrow && styles.headerRowNarrow]}>
          <TouchableOpacity style={styles.backButton} activeOpacity={0.85} onPress={() => navigation?.goBack?.()}>
            <Feather name="arrow-left" size={20} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.screenTitle}>Question Detail</Text>
            <Text style={styles.screenSubtitle}>Understand • Analyze • Master</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={[styles.iconButton, isBookmarked && styles.iconButtonActive]}
              activeOpacity={0.85}
              onPress={handleToggleBookmark}
              disabled={isBookmarkLoading}
            >
              <MaterialCommunityIcons
                name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                size={18}
                color={isBookmarked ? colors.black : colors.text}
              />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconButton} activeOpacity={0.85}>
              <Feather name="more-vertical" size={18} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Question Meta Bar */}
        <View style={[styles.metaBar, isNarrow && styles.metaBarNarrow]}>
          <View style={[styles.metaItem, isNarrow && styles.metaItemNarrow]}>
            <View style={[styles.metaIcon, { backgroundColor: '#E8F5A4' }]}>
              <MaterialCommunityIcons name="calendar-blank-outline" size={14} color={colors.text} />
            </View>
            <View>
              <Text style={styles.metaValue}>NEET {data.year}</Text>
              <Text style={styles.metaMeta}>{data.shift}</Text>
            </View>
          </View>
          <View style={[styles.metaItem, isNarrow && styles.metaItemNarrow]}>
            <View style={[styles.metaIcon, { backgroundColor: '#F1EEFF' }]}>
              <MaterialCommunityIcons name={data.subjectIcon as never} size={14} color={colors.text} />
            </View>
            <View>
              <Text style={styles.metaValue}>{data.subject}</Text>
              <Text style={styles.metaMeta}>{data.chapter}</Text>
            </View>
          </View>
          <View style={[styles.metaItem, isNarrow && styles.metaItemNarrow]}>
            <MaterialCommunityIcons name="chart-bar" size={18} color={colors.textSoft} />
            <View>
              <Text style={styles.metaValue}>{data.difficulty}</Text>
              <Text style={styles.metaMeta}>{data.classLevel}</Text>
            </View>
          </View>
          <View style={[styles.metaItem, isNarrow && styles.metaItemNarrow]}>
            <MaterialCommunityIcons name="file-document-outline" size={18} color={colors.textSoft} />
            <View>
              <Text style={styles.metaValue}>{data.questionType ?? 'Conceptual'}</Text>
              <Text style={styles.metaMeta}>{data.topic}</Text>
            </View>
          </View>
        </View>

        {/* Question Text */}
        <View style={styles.questionCard}>
          <View style={styles.questionBadge}>
            <Text style={styles.questionBadgeText}>Q.</Text>
          </View>
          <LatexText
            text={data.questionText}
            textStyle={styles.questionText}
            containerStyle={styles.questionTextWrap}
          />
        </View>

        {/* Options */}
        {data.options.map((option, index) => {
          const optionLabel = OPTIONS[index];
          const isSelected = selectedOption === optionLabel;
          const isCorrectOption = optionLabel === correctAnswer;
          const showCorrectHighlight = showAnswer && isCorrectOption;
          const showWrongHighlight = showAnswer && isSelected && !isCorrect && optionLabel === selectedOption;

          return (
            <TouchableOpacity
              key={optionLabel}
              style={[
                styles.optionCard,
                showCorrectHighlight && styles.optionCorrect,
                showWrongHighlight && styles.optionWrong,
              ]}
              activeOpacity={0.85}
              onPress={() => {
                setSelectedOption(optionLabel);
                setShowAnswer(true);
              }}
            >
              <View style={[
                styles.optionLabel,
                showCorrectHighlight && styles.optionLabelCorrect,
              ]}>
                <Text style={[styles.optionLabelText, showCorrectHighlight && { color: '#fff' }]}>{optionLabel}</Text>
              </View>
              <LatexText
                text={option}
                textStyle={styles.optionText}
                containerStyle={styles.optionTextWrap}
              />
              {showCorrectHighlight ? (
                <View style={styles.checkMark}>
                  <Feather name="check" size={16} color={colors.limeDeep} />
                </View>
              ) : null}
              {showWrongHighlight ? (
                <View style={styles.crossMark}>
                  <Feather name="x" size={16} color={colors.red} />
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}

        {/* Answer Summary */}
        {showAnswer ? (
          <View style={[styles.answerSummary, isNarrow && styles.answerSummaryNarrow]}>
            <View style={[styles.answerItem, isNarrow && styles.answerItemNarrow]}>
              <Text style={styles.answerLabel}>Correct Answer</Text>
              <View style={styles.answerValueRow}>
                <View style={styles.answerBadgeCorrect}>
                  <Text style={styles.answerBadgeCorrectText}>{correctAnswer}</Text>
                </View>
                <LatexText
                  text={correctOptionText}
                  textStyle={styles.answerValueText}
                  containerStyle={styles.answerValueTextWrap}
                />
              </View>
            </View>
            <View style={[styles.answerItem, isNarrow && styles.answerItemNarrow]}>
              <Text style={styles.answerLabel}>Your Answer</Text>
              <View style={styles.answerValueRow}>
                <View style={styles.answerBadgeUser}>
                  <Text style={styles.answerBadgeUserText}>{selectedOption}</Text>
                </View>
                <LatexText
                  text={selectedOption ? selectedOptionText : '—'}
                  textStyle={styles.answerValueText}
                  containerStyle={styles.answerValueTextWrap}
                />
                {selectedOption && !isCorrect ? <Feather name="x" size={14} color={colors.red} /> : null}
              </View>
            </View>
            <View style={[styles.answerItem, isNarrow && styles.answerItemNarrow]}>
              <Text style={styles.answerLabel}>Time Taken</Text>
              <View style={styles.answerValueRow}>
                <Feather name="clock" size={14} color={colors.textSoft} />
                <Text style={styles.answerValueText}>48s</Text>
                <Text style={styles.answerMeta}>Avg 62s</Text>
              </View>
            </View>
          </View>
        ) : null}

        {/* AI Explanation */}
        <View style={styles.explanationCard}>
          <View style={styles.explanationHeader}>
            <View style={styles.explanationTitleRow}>
              <MaterialCommunityIcons name="auto-fix" size={18} color={colors.limeDeep} />
              <Text style={styles.explanationTitle}>AI Explanation</Text>
            </View>
            <TouchableOpacity activeOpacity={0.85}>
              <Text style={styles.linkText}>View Full Solution</Text>
            </TouchableOpacity>
          </View>
          <LatexText
            text={explanationText}
            textStyle={styles.explanationText}
            containerStyle={styles.explanationTextWrap}
          />
        </View>

        {/* Similar Questions */}
        <View style={styles.similarSection}>
          <View style={styles.sectionHeaderInline}>
            <View style={styles.similarHeaderLeft}>
              <MaterialCommunityIcons name="star-four-points" size={16} color={colors.limeDeep} />
              <Text style={styles.sectionTitle}>Similar Questions</Text>
            </View>
            <TouchableOpacity activeOpacity={0.85}>
              <Text style={styles.linkText}>Practice Now</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.similarRow}>
              {data.similarQuestions.map((q) => (
                <TouchableOpacity
                  key={q.questionId || `${q.year}-${q.shift}-${q.chapter}`}
                  style={styles.similarCard}
                  activeOpacity={0.85}
                  onPress={() => {
                    const mergedIds = Array.from(new Set([data.questionId, ...similarQuestionIds]));
                    const targetIndex = mergedIds.findIndex((id) => id === q.questionId);
                    openQuestion(q.questionId, targetIndex >= 0 ? targetIndex : undefined, mergedIds);
                  }}
                >
                  <Text style={styles.similarYear}>{q.year}</Text>
                  <Text style={styles.similarShift}>{q.shift}</Text>
                  <Text style={styles.similarTopic} numberOfLines={2}>{q.chapter || q.topic || 'Similar question'}</Text>
                  <View style={[styles.similarDiffBadge, { backgroundColor: q.difficulty === 'Easy' ? '#E8F5A4' : q.difficulty === 'Hard' ? '#FDDEDE' : '#FFF0D4' }]}>
                    <Text style={[styles.similarDiffText, { color: q.difficulty === 'Easy' ? '#818A1B' : q.difficulty === 'Hard' ? '#C23D3D' : '#A67C3B' }]}>{q.difficulty}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>

        {/* Navigation */}
        <View style={styles.navRow}>
          <TouchableOpacity
            style={[styles.navButton, !hasQuestionFlow || activeIndex === 0 ? styles.navButtonDisabled : null]}
            activeOpacity={0.85}
            disabled={!hasQuestionFlow || activeIndex === 0}
            onPress={() => openRelativeQuestion(-1)}
          >
            <Feather name="chevron-left" size={16} color={colors.text} />
            <Text style={styles.navText}>Previous</Text>
          </TouchableOpacity>
          <Text style={styles.navCounter}>{displayIndex} of {displayTotal} Questions</Text>
          <TouchableOpacity
            style={[styles.navButton, !hasQuestionFlow || activeIndex >= questionIds.length - 1 ? styles.navButtonDisabled : null]}
            activeOpacity={0.85}
            disabled={!hasQuestionFlow || activeIndex >= questionIds.length - 1}
            onPress={() => openRelativeQuestion(1)}
          >
            <Text style={styles.navText}>Next</Text>
            <Feather name="chevron-right" size={16} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Bottom Actions */}
        <View style={[styles.bottomActions, isNarrow && styles.bottomActionsNarrow]}>
          <TouchableOpacity
            style={[styles.bookmarkButton, isBookmarked && styles.bookmarkButtonActive]}
            activeOpacity={0.85}
            onPress={handleToggleBookmark}
            disabled={isBookmarkLoading}
          >
            <MaterialCommunityIcons
              name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
              size={18}
              color={isBookmarked ? colors.black : colors.text}
            />
            <Text style={[styles.bookmarkText, isBookmarked && styles.bookmarkTextActive]}>
              {isBookmarked ? 'Bookmarked' : 'Bookmark'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.practiceButton}
            activeOpacity={0.85}
            onPress={() => {
              const firstSimilarId = similarQuestionIds[0];
              if (!firstSimilarId) return;
              const mergedIds = Array.from(new Set([data.questionId, ...similarQuestionIds]));
              openQuestion(firstSimilarId, mergedIds.findIndex((id) => id === firstSimilarId), mergedIds);
            }}
          >
            <MaterialCommunityIcons name="pencil-outline" size={18} color={colors.lime} />
            <Text style={styles.practiceText}>Practice Similar</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.lg, paddingBottom: 40, gap: spacing.md },
  loadingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.xl, gap: 10 },
  loadingTitle: { fontSize: typography.title, fontWeight: '700', color: colors.text },
  loadingText: { fontSize: typography.body, color: colors.textMuted, textAlign: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: spacing.sm, flexWrap: 'wrap', rowGap: 8 },
  headerRowNarrow: { alignItems: 'flex-start' },
  backButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  headerCenter: { flex: 1 },
  screenTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  screenSubtitle: { color: colors.textMuted, fontSize: typography.caption },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  iconButtonActive: { backgroundColor: colors.lime },
  metaBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metaBarNarrow: { rowGap: 10 },
  metaItem: { width: '48%', minWidth: 148, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow },
  metaItemNarrow: { width: '100%' },
  metaIcon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  metaValue: { color: colors.text, fontSize: 12, fontWeight: '800' },
  metaMeta: { color: colors.textMuted, fontSize: 10, marginTop: 2 },
  questionCard: { backgroundColor: '#FAFAF8', borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', gap: 10 },
  questionBadge: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#EEF8C7', alignItems: 'center', justifyContent: 'center' },
  questionBadgeText: { fontSize: typography.body, fontWeight: '800', color: colors.text },
  questionTextWrap: { flex: 1 },
  questionText: { color: colors.text, fontSize: typography.subtitle, lineHeight: 21 },
  optionCard: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: colors.border },
  optionCorrect: { borderColor: colors.limeDeep, backgroundColor: '#F7FBE8' },
  optionWrong: { borderColor: '#F5CECE', backgroundColor: '#FFF8F8' },
  optionLabel: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#F0F0ED', alignItems: 'center', justifyContent: 'center' },
  optionLabelCorrect: { backgroundColor: colors.limeDeep },
  optionLabelText: { fontSize: typography.body, fontWeight: '800', color: colors.text },
  optionTextWrap: { flex: 1 },
  optionText: { color: colors.text, fontSize: typography.subtitle, lineHeight: 20 },
  checkMark: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#EEF8C7', alignItems: 'center', justifyContent: 'center' },
  crossMark: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#FDDEDE', alignItems: 'center', justifyContent: 'center' },
  answerSummary: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, flexDirection: 'row', gap: 8, ...shadow },
  answerSummaryNarrow: { flexWrap: 'wrap', rowGap: 10 },
  answerItem: { flex: 1, gap: 6 },
  answerItemNarrow: { minWidth: '100%' },
  answerLabel: { color: colors.textMuted, fontSize: 10, fontWeight: '600' },
  answerValueRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  answerBadgeCorrect: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.limeDeep, alignItems: 'center', justifyContent: 'center' },
  answerBadgeCorrectText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  answerBadgeUser: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#F0F0ED', alignItems: 'center', justifyContent: 'center' },
  answerBadgeUserText: { color: colors.text, fontSize: 11, fontWeight: '800' },
  answerValueTextWrap: { flex: 1 },
  answerValueText: { color: colors.text, fontSize: typography.caption, fontWeight: '600' },
  answerMeta: { color: colors.textMuted, fontSize: 10 },
  explanationCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, ...shadow },
  explanationHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  explanationTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  explanationTitle: { fontSize: typography.subtitle, fontWeight: '800', color: colors.text },
  explanationTextWrap: { marginTop: 10 },
  explanationText: { color: colors.textSoft, fontSize: typography.body, lineHeight: 20 },
  linkText: { color: colors.limeDeep, fontSize: typography.caption, fontWeight: '700' },
  similarSection: { gap: 12 },
  sectionHeaderInline: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  similarHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontSize: typography.title, fontWeight: '800', color: colors.text },
  similarRow: { flexDirection: 'row', gap: 10 },
  similarCard: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, alignItems: 'center', gap: 4, width: 90, ...shadow },
  similarYear: { fontSize: typography.subtitle, fontWeight: '800', color: colors.text },
  similarShift: { fontSize: 10, color: colors.textMuted },
  similarTopic: { fontSize: 9, color: colors.textSoft, textAlign: 'center', minHeight: 28 },
  similarDiffBadge: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 4, marginTop: 4 },
  similarDiffText: { fontSize: 9, fontWeight: '700' },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  navButton: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  navButtonDisabled: { opacity: 0.35 },
  navText: { color: colors.text, fontSize: typography.body, fontWeight: '600' },
  navCounter: { color: colors.textMuted, fontSize: typography.caption, textAlign: 'center', flex: 1 },
  bottomActions: { flexDirection: 'row', gap: 12 },
  bottomActionsNarrow: { flexDirection: 'column' },
  bookmarkButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.surface, borderRadius: radius.pill, paddingVertical: 16, borderWidth: 1, borderColor: colors.border },
  bookmarkButtonActive: { backgroundColor: colors.lime, borderColor: colors.lime },
  bookmarkText: { color: colors.text, fontSize: typography.body, fontWeight: '700' },
  bookmarkTextActive: { color: colors.black },
  practiceButton: { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.black, borderRadius: radius.pill, paddingVertical: 16 },
  practiceText: { color: colors.lime, fontSize: typography.body, fontWeight: '700' },
});
