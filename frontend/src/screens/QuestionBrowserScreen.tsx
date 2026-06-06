import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DrawerActions, useNavigation } from '@react-navigation/native';

import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import {
  getAvailableFilters,
  getBrowseQuestions,
  type BrowseQuestionItem,
} from '../services/neetApi';
import type { AppNavigationProp } from '../navigation/types';

/* ─── Constants ─── */
const SUBJECTS = [
  { key: 'Physics', icon: 'atom-variant' as const, accent: '#D6E4FF', softAccent: '#EFF4FF' },
  { key: 'Chemistry', icon: 'flask-outline' as const, accent: '#DCD7FF', softAccent: '#F1EEFF' },
  { key: 'Biology', icon: 'leaf' as const, accent: '#DFF0B6', softAccent: '#F1F8DF' },
];

const DIFF_COLORS: Record<string, string> = {
  Easy: colors.green,
  Medium: colors.yellow,
  Hard: colors.red,
};

const PAGE_SIZE = 20;

/* ─── Pill component ─── */
function FilterPill({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[s.pill, active && s.pillActive]}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <Text style={[s.pillText, active && s.pillTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

/* ─── Question Card ─── */
function QuestionCard({
  item,
  index,
  onPress,
}: {
  item: BrowseQuestionItem;
  index: number;
  onPress: () => void;
}) {
  const diffColor = DIFF_COLORS[item.difficulty] ?? colors.yellow;
  // Truncate question text
  const preview =
    item.questionText.length > 120
      ? item.questionText.slice(0, 120) + '…'
      : item.questionText;

  return (
    <TouchableOpacity style={s.qCard} activeOpacity={0.85} onPress={onPress}>
      <View style={s.qHeader}>
        <Text style={s.qIndex}>Q{item.questionNumber || index + 1}</Text>
        <View style={[s.diffBadge, { backgroundColor: diffColor + '20' }]}>
          <View style={[s.diffDot, { backgroundColor: diffColor }]} />
          <Text style={[s.diffText, { color: diffColor }]}>{item.difficulty}</Text>
        </View>
        <Text style={s.qYear}>{item.year}</Text>
      </View>
      <Text style={s.qText} numberOfLines={3}>
        {preview || 'No preview available'}
      </Text>
      <View style={s.qFooter}>
        <Text style={s.qMeta} numberOfLines={1}>
          {item.chapter}
        </Text>
        <Text style={s.qMetaSep}>•</Text>
        <Text style={s.qMeta}>{item.classLevel}</Text>
        {item.topic ? (
          <>
            <Text style={s.qMetaSep}>•</Text>
            <Text style={s.qMeta} numberOfLines={1}>
              {item.topic}
            </Text>
          </>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

/* ─── Main Screen ─── */
export function QuestionBrowserScreen() {
  const navigation = useNavigation<AppNavigationProp>();
  const openDrawer = () => navigation.dispatch(DrawerActions.openDrawer());

  // State
  const [selectedSubject, setSelectedSubject] = useState('Physics');
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedClass, setSelectedClass] = useState<string | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [showChapterPicker, setShowChapterPicker] = useState(false);

  // Data
  const [availableYears, setAvailableYears] = useState<number[]>([]);
  const [availableChapters, setAvailableChapters] = useState<string[]>([]);
  const [availableClasses, setAvailableClasses] = useState<string[]>([]);
  const [questions, setQuestions] = useState<BrowseQuestionItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [filtersLoading, setFiltersLoading] = useState(false);

  // Load filters when subject changes
  useEffect(() => {
    let m = true;
    setFiltersLoading(true);
    setSelectedYear(null);
    setSelectedClass(null);
    setSelectedChapter(null);
    setSearchText('');
    setShowChapterPicker(false);

    getAvailableFilters(selectedSubject)
      .then((data) => {
        if (m) {
          setAvailableYears(data.years);
          setAvailableChapters(data.chapters);
          setAvailableClasses(data.classes);
        }
      })
      .catch(() => {
        if (m) {
          setAvailableYears([]);
          setAvailableChapters([]);
          setAvailableClasses([]);
        }
      })
      .finally(() => m && setFiltersLoading(false));
    return () => {
      m = false;
    };
  }, [selectedSubject]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedSubject, selectedYear, selectedClass, selectedChapter]);

  // Load questions when filters change
  useEffect(() => {
    let m = true;
    setIsLoading(true);
    getBrowseQuestions({
      subject: selectedSubject,
      year: selectedYear ?? undefined,
      classLevel: selectedClass ?? undefined,
      chapter: selectedChapter ?? undefined,
      page: currentPage,
      limit: PAGE_SIZE,
    })
      .then((data) => {
        if (m) {
          setQuestions(data.items);
          setTotalCount(data.total);
          setTotalPages(Math.max(data.pages, 1));
        }
      })
      .catch(() => {
        if (m) {
          setQuestions([]);
          setTotalCount(0);
          setTotalPages(1);
        }
      })
      .finally(() => m && setIsLoading(false));
    return () => {
      m = false;
    };
  }, [selectedSubject, selectedYear, selectedClass, selectedChapter, currentPage]);

  // Filter by search text locally
  const filteredQuestions = useMemo(() => {
    if (!searchText.trim()) return questions;
    const q = searchText.toLowerCase();
    return questions.filter(
      (item) =>
        item.chapter.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q) ||
        item.questionText.toLowerCase().includes(q),
    );
  }, [questions, searchText]);

  // Filter chapters by search for picker
  const filteredChapters = useMemo(() => {
    if (!searchText.trim()) return availableChapters;
    const q = searchText.toLowerCase();
    return availableChapters.filter((ch) => ch.toLowerCase().includes(q));
  }, [availableChapters, searchText]);

  const subjectStyle = SUBJECTS.find((s) => s.key === selectedSubject);

  const handleQuestionPress = useCallback(
    (item: BrowseQuestionItem, index: number) => {
      navigation.navigate('QuestionDetail', {
        questionId: item.id,
        subject: item.subject as any,
        chapter: item.chapter,
        questionIds: filteredQuestions.map((question) => question.id).filter(Boolean),
        currentIndex: index,
      });
    },
    [filteredQuestions, navigation],
  );

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <FlatList
        data={filteredQuestions}
        keyExtractor={(item, i) => item.id || String(i)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.scroll}
        ListHeaderComponent={
          <>
            {/* ── Header ── */}
            <View style={s.headerRow}>
              <View style={{ flex: 1 }}>
                <View style={s.brandRow}>
                  <Text style={s.title}>Question Browser</Text>
                  <Text style={s.sparkle}>✦</Text>
                </View>
                <Text style={s.subtitle}>Browse NEET questions by subject, year & chapter</Text>
              </View>
              <View style={s.headerActions}>
                <TouchableOpacity style={s.iconBtn} onPress={openDrawer}>
                  <Feather name="menu" size={20} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            {/* ── Subject Cards ── */}
            <Text style={s.sectionTitle}>Select Subject</Text>
            <View style={s.subjectRow}>
              {SUBJECTS.map((sub) => {
                const active = selectedSubject === sub.key;
                return (
                  <TouchableOpacity
                    key={sub.key}
                    style={[
                      s.subjectCard,
                      active && { borderColor: colors.limeDeep, borderWidth: 2 },
                    ]}
                    activeOpacity={0.85}
                    onPress={() => setSelectedSubject(sub.key)}
                  >
                    <View style={[s.subjectIconWrap, { backgroundColor: sub.softAccent }]}>
                      <MaterialCommunityIcons name={sub.icon} size={22} color={colors.text} />
                    </View>
                    <Text style={[s.subjectLabel, active && { fontWeight: '800' }]}>{sub.key}</Text>
                    {active && <View style={s.activeIndicator} />}
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* ── Year Filter ── */}
            <Text style={s.sectionTitle}>Select Year</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.pillScroll}>
              <View style={s.pillRow}>
                <FilterPill
                  label="All Years"
                  active={selectedYear === null}
                  onPress={() => setSelectedYear(null)}
                />
                {availableYears.map((yr) => (
                  <FilterPill
                    key={yr}
                    label={String(yr)}
                    active={selectedYear === yr}
                    onPress={() => setSelectedYear(yr === selectedYear ? null : yr)}
                  />
                ))}
              </View>
            </ScrollView>

            {/* ── Class Filter ── */}
            {availableClasses.length > 0 && (
              <>
                <Text style={s.sectionTitle}>Class</Text>
                <View style={s.pillRow}>
                  <FilterPill
                    label="All"
                    active={selectedClass === null}
                    onPress={() => setSelectedClass(null)}
                  />
                  {availableClasses.map((cls) => (
                    <FilterPill
                      key={cls}
                      label={cls}
                      active={selectedClass === cls}
                      onPress={() => setSelectedClass(cls === selectedClass ? null : cls)}
                    />
                  ))}
                </View>
              </>
            )}

            {/* ── Chapter Filter ── */}
            <Text style={s.sectionTitle}>Chapter</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.pillScroll}>
              <View style={s.pillRow}>
                <FilterPill
                  label="All Chapters"
                  active={selectedChapter === null}
                  onPress={() => {
                    setSelectedChapter(null);
                    setShowChapterPicker(false);
                  }}
                />
                <TouchableOpacity
                  style={[s.pill, showChapterPicker && s.pillActive]}
                  onPress={() => setShowChapterPicker(!showChapterPicker)}
                >
                  <Feather name="list" size={14} color={showChapterPicker ? colors.black : colors.textSoft} />
                  <Text style={[s.pillText, showChapterPicker && s.pillTextActive]}>
                    {selectedChapter ? selectedChapter.slice(0, 20) + (selectedChapter.length > 20 ? '…' : '') : 'Pick Chapter'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            {/* Chapter picker dropdown */}
            {showChapterPicker && (
              <View style={s.chapterPicker}>
                <View style={s.searchBar}>
                  <Feather name="search" size={16} color={colors.textMuted} />
                  <TextInput
                    style={s.searchInput}
                    placeholder="Search chapters or topics..."
                    placeholderTextColor={colors.textMuted}
                    value={searchText}
                    onChangeText={setSearchText}
                  />
                  {searchText ? (
                    <TouchableOpacity onPress={() => setSearchText('')}>
                      <Feather name="x" size={16} color={colors.textMuted} />
                    </TouchableOpacity>
                  ) : null}
                </View>
                <ScrollView style={s.chapterList} nestedScrollEnabled>
                  {filteredChapters.map((ch) => (
                    <TouchableOpacity
                      key={ch}
                      style={[s.chapterOption, selectedChapter === ch && s.chapterOptionActive]}
                      onPress={() => {
                        setSelectedChapter(ch);
                        setShowChapterPicker(false);
                        setSearchText('');
                      }}
                    >
                      <Text
                        style={[
                          s.chapterOptionText,
                          selectedChapter === ch && s.chapterOptionTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {ch}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  {filteredChapters.length === 0 && (
                    <Text style={s.emptyText}>No chapters found</Text>
                  )}
                </ScrollView>
              </View>
            )}

            {/* ── Search (when chapter picker is closed) ── */}
            {!showChapterPicker && (
              <View style={s.searchBar}>
                <Feather name="search" size={16} color={colors.textMuted} />
                <TextInput
                  style={s.searchInput}
                  placeholder={`Search in ${selectedSubject} questions...`}
                  placeholderTextColor={colors.textMuted}
                  value={searchText}
                  onChangeText={setSearchText}
                />
                {searchText ? (
                  <TouchableOpacity onPress={() => setSearchText('')}>
                    <Feather name="x" size={16} color={colors.textMuted} />
                  </TouchableOpacity>
                ) : null}
              </View>
            )}

            {/* ── Results header ── */}
            <View style={s.resultsHeader}>
              <Text style={s.resultsTitle}>
                {isLoading
                  ? 'Loading...'
                  : `${filteredQuestions.length} of ${totalCount} Questions`}
              </Text>
              <View style={s.activeFilters}>
                {selectedYear && (
                  <View style={s.activeTag}>
                    <Text style={s.activeTagText}>{selectedYear}</Text>
                    <TouchableOpacity onPress={() => setSelectedYear(null)}>
                      <Feather name="x" size={12} color={colors.textSoft} />
                    </TouchableOpacity>
                  </View>
                )}
                {selectedClass && (
                  <View style={s.activeTag}>
                    <Text style={s.activeTagText}>{selectedClass}</Text>
                    <TouchableOpacity onPress={() => setSelectedClass(null)}>
                      <Feather name="x" size={12} color={colors.textSoft} />
                    </TouchableOpacity>
                  </View>
                )}
                {selectedChapter && (
                  <View style={s.activeTag}>
                    <Text style={s.activeTagText} numberOfLines={1}>
                      {selectedChapter.slice(0, 16)}…
                    </Text>
                    <TouchableOpacity onPress={() => setSelectedChapter(null)}>
                      <Feather name="x" size={12} color={colors.textSoft} />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          </>
        }
        renderItem={({ item, index }) => (
          <QuestionCard
            item={item}
            index={(currentPage - 1) * PAGE_SIZE + index}
            onPress={() => handleQuestionPress(item, index)}
          />
        )}
        ListFooterComponent={
          !isLoading && totalPages > 1 ? (
            <View style={s.paginationBar}>
              <TouchableOpacity
                style={[s.pageButton, currentPage === 1 && s.pageButtonDisabled]}
                disabled={currentPage === 1}
                onPress={() => setCurrentPage((page) => Math.max(1, page - 1))}
              >
                <Feather name="chevron-left" size={16} color={currentPage === 1 ? colors.textMuted : colors.text} />
                <Text style={[s.pageButtonText, currentPage === 1 && s.pageButtonTextDisabled]}>
                  Prev
                </Text>
              </TouchableOpacity>

              <Text style={s.pageInfo}>
                Page {currentPage} / {totalPages}
              </Text>

              <TouchableOpacity
                style={[s.pageButton, currentPage >= totalPages && s.pageButtonDisabled]}
                disabled={currentPage >= totalPages}
                onPress={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
              >
                <Text
                  style={[
                    s.pageButtonText,
                    currentPage >= totalPages && s.pageButtonTextDisabled,
                  ]}
                >
                  Next
                </Text>
                <Feather
                  name="chevron-right"
                  size={16}
                  color={currentPage >= totalPages ? colors.textMuted : colors.text}
                />
              </TouchableOpacity>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <View style={s.emptyWrap}>
            <MaterialCommunityIcons
              name={isLoading ? 'cloud-download-outline' : 'book-search-outline'}
              size={36}
              color={colors.textMuted}
            />
            <Text style={s.emptyTitle}>
              {isLoading ? 'Loading questions...' : 'No questions found'}
            </Text>
            <Text style={s.emptySub}>
              {isLoading ? '' : 'Try adjusting your filters or search'}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

/* ─── Styles ─── */
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: 130, gap: 12 },

  /* Header */
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: spacing.sm },
  brandRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  sparkle: { color: colors.limeDeep, fontSize: 14, lineHeight: 24, marginTop: 2 },
  subtitle: { marginTop: 4, color: colors.textMuted, fontSize: typography.subtitle },
  headerActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },

  /* Section */
  sectionTitle: { fontSize: typography.subtitle, fontWeight: '700', color: colors.text, marginTop: 4 },

  /* Subject cards */
  subjectRow: { flexDirection: 'row', gap: 10 },
  subjectCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    ...shadow,
  },
  subjectIconWrap: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  subjectLabel: { fontSize: 13, fontWeight: '700', color: colors.text },
  activeIndicator: { width: 20, height: 3, borderRadius: 2, backgroundColor: colors.limeDeep, marginTop: 6 },

  /* Pills */
  pillScroll: { marginHorizontal: -spacing.lg },
  pillRow: { flexDirection: 'row', gap: 8, paddingHorizontal: spacing.lg, flexWrap: 'wrap' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  pillActive: { backgroundColor: colors.lime },
  pillText: { fontSize: 12, fontWeight: '600', color: colors.textSoft },
  pillTextActive: { color: colors.black, fontWeight: '700' },

  /* Search */
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 44,
    ...shadow,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 13 },

  /* Chapter picker */
  chapterPicker: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.sm, ...shadow, gap: 8 },
  chapterList: { maxHeight: 220 },
  chapterOption: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.sm },
  chapterOptionActive: { backgroundColor: colors.lime },
  chapterOptionText: { fontSize: 13, color: colors.text },
  chapterOptionTextActive: { fontWeight: '700', color: colors.black },

  /* Results header */
  resultsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  resultsTitle: { fontSize: typography.subtitle, fontWeight: '700', color: colors.text },
  activeFilters: { flexDirection: 'row', gap: 6 },
  activeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.lime,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  activeTagText: { fontSize: 11, fontWeight: '700', color: colors.black, maxWidth: 100 },

  paginationBar: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...shadow,
  },
  pageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  pageButtonDisabled: { opacity: 0.55 },
  pageButtonText: { fontSize: 12, fontWeight: '700', color: colors.text },
  pageButtonTextDisabled: { color: colors.textMuted },
  pageInfo: { fontSize: 12, fontWeight: '700', color: colors.textSoft },

  /* Question card */
  qCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    ...shadow,
  },
  qHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  qIndex: { fontSize: 13, fontWeight: '800', color: colors.limeDeep },
  diffBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  diffDot: { width: 6, height: 6, borderRadius: 3 },
  diffText: { fontSize: 10, fontWeight: '700' },
  qYear: { fontSize: 11, color: colors.textMuted, fontWeight: '600', marginLeft: 'auto' },
  qText: { fontSize: 13, color: colors.text, lineHeight: 20 },
  qFooter: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10, flexWrap: 'wrap' },
  qMeta: { fontSize: 10, color: colors.textMuted, maxWidth: 160 },
  qMetaSep: { fontSize: 10, color: colors.border },

  /* Empty */
  emptyWrap: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyTitle: { fontSize: typography.subtitle, fontWeight: '700', color: colors.text },
  emptySub: { fontSize: typography.caption, color: colors.textMuted },
  emptyText: { textAlign: 'center', color: colors.textMuted, paddingVertical: 16, fontSize: 13 },
});
