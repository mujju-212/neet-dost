import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, radius, shadow, spacing, typography } from '../../theme/tokens';
import { HorizontalBarChart } from '../charts/HorizontalBarChart';
import { DataTable, Pill, YearRangeSelector } from './AnalyticsShared';
import type { AnalyticsV2Data } from '../../services/neetApi';
import type { AppNavigationProp } from '../../navigation/types';

type Tab = 'overview' | 'trending' | 'gaps';

type SubjectChapterRow = {
  chapter: string;
  classLabel: string;
  questions: number;
  marks: number;
  avgPerYear: number;
  weightage: number;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
  topicCount: number;
  topTopics: { name: string; questions: number }[];
  yearCounts: number[];
  gapTimeline: boolean[];
  appearances: number;
  lastAppeared: number | null;
  gapYears: number;
  avgDifficulty: number;
};

function classSortValue(label: string) {
  if (label === 'Class 11') return 0;
  if (label === 'Class 12') return 1;
  if (label === 'Mixed') return 2;
  return 3;
}

function formatClassLabel(values: string[]) {
  const unique = Array.from(new Set(values.filter(Boolean))).sort();
  if (unique.length === 0) return 'Unknown';
  if (unique.length === 1) return unique[0];
  const has11 = unique.some((value) => value.includes('11'));
  const has12 = unique.some((value) => value.includes('12'));
  if (has11 && has12) return 'Mixed';
  return unique.join(', ');
}

export function SubjectDetailView({ subject, data }: {
  subject: string; data: AnalyticsV2Data;
}) {
  const { width } = useWindowDimensions();
  const nav = useNavigation<AppNavigationProp>();
  const chartW = Math.min(width - 80, 480);

  const [tab, setTab] = useState<Tab>('overview');
  const [classFilter, setClassFilter] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [fromYear, setFromYear] = useState<number | null>(null);
  const [toYear, setToYear] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<'weightage' | 'class' | 'questions'>('weightage');
  const [sortAsc, setSortAsc] = useState(false);

  const subjectQuestions = useMemo(
    () => data.questionItems.filter((item) => item.subject === subject),
    [data.questionItems, subject],
  );

  const availableYears = useMemo(() => {
    const yearSet = new Set<number>();
    subjectQuestions.forEach((item) => { if (item.year) yearSet.add(item.year); });
    return Array.from(yearSet).sort((a, b) => a - b);
  }, [subjectQuestions]);

  const filteredYears = useMemo(() =>
    availableYears.filter((year) => {
      if (selectedYear && year !== selectedYear) return false;
      if (fromYear && year < fromYear) return false;
      if (toYear && year > toYear) return false;
      return true;
    }),
    [availableYears, selectedYear, fromYear, toYear],
  );

  const filteredQuestions = useMemo(
    () => subjectQuestions.filter((item) => {
      if (classFilter && !item.classLevel.includes(classFilter)) return false;
      if (selectedYear && item.year !== selectedYear) return false;
      if (fromYear && item.year < fromYear) return false;
      if (toYear && item.year > toYear) return false;
      return true;
    }),
    [subjectQuestions, classFilter, selectedYear, fromYear, toYear],
  );

  const chapterRows = useMemo(() => {
    const byChapter = new Map<string, typeof filteredQuestions>();
    filteredQuestions.forEach((question) => {
      if (!byChapter.has(question.chapter)) byChapter.set(question.chapter, []);
      byChapter.get(question.chapter)!.push(question);
    });

    const totalQuestions = filteredQuestions.length || 1;
    let rows = Array.from(byChapter.entries()).map(([chapter, items]) => {
      const easyCount = items.filter((item) => item.difficulty === 'Easy').length;
      const mediumCount = items.filter((item) => item.difficulty === 'Medium').length;
      const hardCount = items.filter((item) => item.difficulty === 'Hard').length;
      const classLabel = formatClassLabel(items.map((item) => item.classLevel));
      const topicMap = new Map<string, { questions: number }>();
      const yearSet = new Set(items.map((item) => item.year).filter(Boolean));

      items.forEach((item) => {
        const key = item.topic || 'Unknown Topic';
        if (!topicMap.has(key)) topicMap.set(key, { questions: 0 });
        topicMap.get(key)!.questions += 1;
      });

      const sortedYears = Array.from(yearSet).sort((a, b) => a - b);
      const topTopics = Array.from(topicMap.entries())
        .map(([name, topic]) => ({ name, questions: topic.questions }))
        .sort((a, b) => b.questions - a.questions || a.name.localeCompare(b.name))
        .slice(0, 3);
      const avgDifficultyRaw = ((easyCount * 1) + (mediumCount * 3) + (hardCount * 5)) / Math.max(items.length, 1);

      return {
        chapter,
        classLabel,
        questions: items.length,
        marks: items.length * 4,
        avgPerYear: Math.round((items.length / Math.max(sortedYears.length, 1)) * 10) / 10,
        weightage: Math.round((items.length / totalQuestions) * 1000) / 10,
        easyCount,
        mediumCount,
        hardCount,
        topicCount: topicMap.size,
        topTopics,
        yearCounts: filteredYears.map((year) => items.filter((item) => item.year === year).length),
        gapTimeline: filteredYears.map((year) => yearSet.has(year)),
        appearances: sortedYears.length,
        lastAppeared: sortedYears.length ? sortedYears[sortedYears.length - 1] : null,
        gapYears: filteredYears.length && sortedYears.length
          ? Math.max(0, filteredYears[filteredYears.length - 1] - sortedYears[sortedYears.length - 1])
          : 0,
        avgDifficulty: Math.round(avgDifficultyRaw * 10) / 10,
      } satisfies SubjectChapterRow;
    });

    rows = rows.sort((a, b) => {
      const dir = sortAsc ? 1 : -1;
      if (sortBy === 'weightage') return (a.weightage - b.weightage) * dir || (a.questions - b.questions) * dir;
      if (sortBy === 'questions') return (a.questions - b.questions) * dir || (a.weightage - b.weightage) * dir;
      return (classSortValue(a.classLabel) - classSortValue(b.classLabel)) * dir || a.chapter.localeCompare(b.chapter) * dir;
    });

    return rows;
  }, [filteredQuestions, filteredYears, sortAsc, sortBy]);

  const totalQuestions = filteredQuestions.length;
  const easyTotal = filteredQuestions.filter((item) => item.difficulty === 'Easy').length;
  const mediumTotal = filteredQuestions.filter((item) => item.difficulty === 'Medium').length;
  const hardTotal = filteredQuestions.filter((item) => item.difficulty === 'Hard').length;
  const totalTopics = useMemo(() => new Set(filteredQuestions.map((item) => item.topic || 'Unknown Topic')).size, [filteredQuestions]);
  const totalChapters = chapterRows.length;

  const trendingRows = useMemo(
    () => [...chapterRows]
      .sort((a, b) => b.appearances - a.appearances || b.questions - a.questions || a.chapter.localeCompare(b.chapter))
      .slice(0, 15),
    [chapterRows],
  );

  const gapRows = useMemo(
    () => [...chapterRows]
      .sort((a, b) => b.gapYears - a.gapYears || b.appearances - a.appearances || a.chapter.localeCompare(b.chapter))
      .slice(0, 15),
    [chapterRows],
  );

  const subjectColor = subject === 'Physics' ? '#6B8EC2' : subject === 'Chemistry' ? '#9D8BFF' : '#6BAB6B';

  return (
    <View style={s.wrap}>
      {/* Filters */}
      <View style={s.card}>
        <Text style={s.filterHead}>Filters</Text>
        <Text style={s.filterLabel}>Class</Text>
        <View style={s.pillRow}>
          <Pill label="All" active={!classFilter} onPress={() => setClassFilter(null)} />
          <Pill label="Class 11" active={classFilter === '11'} onPress={() => setClassFilter(c => c === '11' ? null : '11')} />
          <Pill label="Class 12" active={classFilter === '12'} onPress={() => setClassFilter(c => c === '12' ? null : '12')} />
        </View>
        <Text style={[s.filterLabel, { marginTop: 10 }]}>Year</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={s.pillRow}>
            <Pill label="All" active={!selectedYear} onPress={() => setSelectedYear(null)} />
            {availableYears.map((year) => (
              <Pill
                key={year}
                label={String(year)}
                active={selectedYear === year}
                onPress={() => {
                  const next = selectedYear === year ? null : year;
                  setSelectedYear(next);
                  if (next) {
                    setFromYear(null);
                    setToYear(null);
                  }
                }}
              />
            ))}
          </View>
        </ScrollView>
        <Text style={[s.filterLabel, { marginTop: 10 }]}>Year Range</Text>
        <YearRangeSelector
          years={availableYears}
          fromYear={fromYear}
          toYear={toYear}
          onFromChange={(year) => {
            setSelectedYear(null);
            setFromYear(year);
          }}
          onToChange={(year) => {
            setSelectedYear(null);
            setToYear(year);
          }}
        />
        <Text style={s.filterHint}>
          Showing {totalQuestions} questions across {totalChapters} chapters and {totalTopics} topics
        </Text>
      </View>

      {/* Stats cards */}
      <View style={s.statsRow}>
        {[
          { label: 'Questions', value: totalQuestions, bg: '#EEF8C7' },
          { label: 'Easy', value: easyTotal, bg: '#E8F8E0' },
          { label: 'Medium', value: mediumTotal, bg: '#FFF3E0' },
          { label: 'Hard', value: hardTotal, bg: '#FDE8E8' },
          { label: 'Topics', value: totalTopics, bg: '#E8F1FF' },
          { label: 'Chapters', value: totalChapters, bg: '#F1EEFF' },
        ].map(stat => (
          <View key={stat.label} style={[s.statCard, { backgroundColor: stat.bg }]}>
            <Text style={s.statVal}>{stat.value}</Text>
            <Text style={s.statLbl}>{stat.label}</Text>
          </View>
        ))}
      </View>

      {/* Tab selector */}
      <View style={s.tabBar}>
        {(['overview', 'trending', 'gaps'] as Tab[]).map(t => (
          <TouchableOpacity key={t} style={[s.tabBtn, tab === t && s.tabBtnActive]} onPress={() => setTab(t)}>
            <Text style={[s.tabText, tab === t && s.tabTextActive]}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Overview tab */}
      {tab === 'overview' && (
        <>
          {/* Chapter weightage chart */}
          <View style={s.card}>
            <Text style={s.cardTitle}>Chapter Wise Weightage</Text>
            <HorizontalBarChart
              data={chapterRows.slice(0, 12).map((row) => ({
                label: row.chapter.length > 24 ? `${row.chapter.slice(0, 24)}...` : row.chapter,
                value: row.weightage,
              }))}
              title=""
              chartWidth={chartW}
              barColor={subjectColor}
              maxValue={Math.max(5, ...chapterRows.map((row) => row.weightage))}
              formatValue={(value) => `${value}%`}
            />
          </View>

          {/* Difficulty chart */}
          <View style={s.card}>
            <Text style={s.cardTitle}>Chapter Difficulty (0-5)</Text>
            <Text style={s.cardSub}>1 = easy, 3 = medium, 5 = hard</Text>
            <HorizontalBarChart
              data={[...chapterRows]
                .sort((a, b) => b.avgDifficulty - a.avgDifficulty)
                .slice(0, 12)
                .map((row) => ({
                  label: row.chapter.length > 24 ? `${row.chapter.slice(0, 24)}...` : row.chapter,
                  value: row.avgDifficulty,
                }))}
              title=""
              chartWidth={chartW}
              barColor={colors.orange}
              maxValue={5}
              tickValues={[0, 1, 2, 3, 4, 5]}
              formatValue={(value) => value.toFixed(1)}
            />
          </View>

          {/* Chapter table */}
          <View style={s.card}>
            <View style={s.tableHeader}>
              <Text style={s.cardTitle}>Chapter Breakdown</Text>
              <View style={s.sortRow}>
                {(['weightage', 'questions', 'class'] as const).map(opt => (
                  <TouchableOpacity key={opt} style={[s.sortChip, sortBy === opt && s.sortChipActive]}
                    onPress={() => { if (sortBy === opt) setSortAsc(a => !a); else { setSortBy(opt); setSortAsc(false); } }}>
                    <Text style={[s.sortText, sortBy === opt && s.sortTextActive]}>{opt}</Text>
                    {sortBy === opt && <Feather name={sortAsc ? 'arrow-up' : 'arrow-down'} size={11} color={colors.black} />}
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <Text style={s.cardSub}>Tap any chapter row to open the full chapter analysis.</Text>
            <DataTable
              headers={[
                { label: 'Chapter', width: 130 },
                { label: 'Class', width: 60 },
                { label: 'Qs', width: 40 },
                { label: 'Marks', width: 48 },
                { label: 'Avg/Yr', width: 52 },
                { label: 'Weight%', width: 56 },
                { label: 'Topics', width: 52 },
              ]}
              rows={chapterRows.map((row) => [
                row.chapter.length > 20 ? `${row.chapter.slice(0, 20)}...` : row.chapter,
                row.classLabel,
                row.questions,
                row.marks,
                row.avgPerYear.toFixed(1),
                `${row.weightage}%`,
                row.topicCount,
              ])}
              grandTotal={[
                'Total',
                classFilter ? `Class ${classFilter}` : 'Mixed',
                chapterRows.reduce((sum, row) => sum + row.questions, 0),
                chapterRows.reduce((sum, row) => sum + row.marks, 0),
                (totalQuestions / Math.max(filteredYears.length || availableYears.length || 1, 1)).toFixed(1),
                `${chapterRows.reduce((sum, row) => sum + row.weightage, 0).toFixed(1)}%`,
                totalTopics,
              ]}
              onRowPress={(_, rowIndex) => {
                const selectedRow = chapterRows[rowIndex];
                if (!selectedRow) return;
                nav.navigate('ChapterDetail', { subject: subject as any, chapter: selectedRow.chapter });
              }}
            />
            {chapterRows.length === 0 && <Text style={s.emptyText}>No chapter data available for this filter.</Text>}
          </View>
        </>
      )}

      {/* Trending tab */}
      {tab === 'trending' && (
        <View style={s.card}>
          <Text style={s.cardTitle}>Important Chapters</Text>
          <Text style={s.cardSub}>Consistently asked chapters with their top topics</Text>
          {trendingRows.map((row, i) => (
            <TouchableOpacity key={row.chapter} style={s.trendRow}
              onPress={() => nav.navigate('ChapterDetail', { subject: subject as any, chapter: row.chapter })}>
              <Text style={s.trendIdx}>{i + 1}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.trendName} numberOfLines={1}>{row.chapter}</Text>
                <Text style={s.trendMeta}>{row.appearances}/{Math.max(filteredYears.length, 1)} years • {row.classLabel}</Text>
                <Text style={s.trendTopics} numberOfLines={2}>
                  Topics: {row.topTopics.length ? row.topTopics.map((topic) => topic.name).join(', ') : 'No topics'}
                </Text>
              </View>
              <View style={[s.badge, { backgroundColor: row.appearances >= 8 ? '#E8F8E0' : row.appearances >= 5 ? '#FFF3E0' : '#FDE8E8' }]}>
                <Text style={s.badgeText}>{row.appearances} yrs</Text>
              </View>
              <Feather name="chevron-right" size={14} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
          {trendingRows.length === 0 && <Text style={s.emptyText}>No trending data available for this filter.</Text>}
        </View>
      )}

      {/* Gaps tab */}
      {tab === 'gaps' && (
        <>
          <View style={s.card}>
            <Text style={s.cardTitle}>Gap Timeline</Text>
            <Text style={s.cardSub}>● appeared  ○ not appeared</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
              <View>
                <View style={s.tlHeaderRow}>
                  <Text style={[s.tlH, { width: 110 }]}>Chapter</Text>
                  {filteredYears.map(y => <Text key={y} style={[s.tlH, { width: 26, textAlign: 'center' }]}>{String(y).slice(-2)}</Text>)}
                  <Text style={[s.tlH, { width: 36, textAlign: 'center' }]}>Gap</Text>
                </View>
                {gapRows.length === 0 && <Text style={s.emptyText}>No gap data available</Text>}
                {gapRows.map((row, ri) => (
                  <View key={row.chapter} style={[s.tlRow, ri % 2 === 0 && s.tlAlt]}>
                    <View style={{ width: 110 }}>
                      <Text style={s.tlChapter} numberOfLines={1}>{row.chapter}</Text>
                    </View>
                    {row.gapTimeline.map((appeared, j) => (
                      <View key={j} style={{ width: 26, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 }}>
                        <View style={[s.tlDot, appeared ? s.tlDotFilled : s.tlDotEmpty]} />
                      </View>
                    ))}
                    <View style={{ width: 36, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={s.tlGap}>{row.gapYears}yr</Text>
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>

          <View style={s.card}>
            <Text style={s.cardTitle}>Gap Priority</Text>
            <Text style={s.cardSub}>Overdue chapters with topic context</Text>
            {gapRows.map((row, index) => (
              <TouchableOpacity
                key={`gap-${row.chapter}`}
                style={s.trendRow}
                onPress={() => nav.navigate('ChapterDetail', { subject: subject as any, chapter: row.chapter })}
              >
                <Text style={s.trendIdx}>{index + 1}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.trendName} numberOfLines={1}>{row.chapter}</Text>
                  <Text style={s.trendMeta}>
                    Last {row.lastAppeared ?? '—'} • Gap {row.gapYears} yr • {row.classLabel}
                  </Text>
                  <Text style={s.trendTopics} numberOfLines={2}>
                    Topics: {row.topTopics.length ? row.topTopics.map((topic) => topic.name).join(', ') : 'No topics'}
                  </Text>
                </View>
                <View style={[s.badge, { backgroundColor: row.gapYears >= 3 ? '#FDE8E8' : row.gapYears >= 1 ? '#FFF3E0' : '#E8F8E0' }]}>
                  <Text style={s.badgeText}>{row.gapYears} yr</Text>
                </View>
                <Feather name="chevron-right" size={14} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
            {gapRows.length === 0 && <Text style={s.emptyText}>No gap priority data available for this filter.</Text>}
          </View>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 12 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: '#F0F0EB', ...shadow },
  filterHead: { fontSize: typography.subtitle, fontWeight: '700', color: colors.text, marginBottom: 8 },
  filterLabel: { fontSize: 10, fontWeight: '700', color: colors.textMuted, marginBottom: 4 },
  filterHint: { fontSize: 10, color: colors.textMuted, marginTop: 8, fontWeight: '600' },
  pillRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  statsRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  statCard: { borderRadius: radius.md, padding: 10, alignItems: 'center', minWidth: 60, flex: 1, borderWidth: 1, borderColor: 'rgba(0,0,0,0.04)' },
  statVal: { fontSize: 18, fontWeight: '800', color: colors.text },
  statLbl: { fontSize: 9, color: colors.textMuted, marginTop: 2 },
  tabBar: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.lg, padding: 4, borderWidth: 1, borderColor: '#F0F0EB', ...shadow },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: radius.md, alignItems: 'center' },
  tabBtnActive: { backgroundColor: colors.lime },
  tabText: { fontSize: 12, fontWeight: '700', color: colors.textSoft },
  tabTextActive: { color: colors.black },
  cardTitle: { fontSize: typography.title, fontWeight: '700', color: colors.text },
  cardSub: { fontSize: typography.caption, color: colors.textMuted, marginTop: 2 },
  tableHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  sortRow: { flexDirection: 'row', gap: 6 },
  sortChip: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  sortChipActive: { backgroundColor: colors.lime },
  sortText: { fontSize: 11, color: colors.textSoft, fontWeight: '600' },
  sortTextActive: { color: colors.black, fontWeight: '700' },
  trendRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  trendIdx: { width: 20, fontSize: 11, fontWeight: '800', color: colors.textMuted, textAlign: 'center' },
  trendName: { fontSize: 12, fontWeight: '600', color: colors.text },
  trendMeta: { fontSize: 10, color: colors.textMuted },
  trendTopics: { fontSize: 10, color: colors.textSoft, marginTop: 2 },
  badge: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 4 },
  badgeText: { fontSize: 10, fontWeight: '700', color: colors.text },
  tlHeaderRow: { flexDirection: 'row', borderBottomWidth: 2, borderBottomColor: colors.limeDeep, paddingVertical: 6 },
  tlH: { fontSize: 9, fontWeight: '700', color: colors.textSoft },
  tlRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border },
  tlAlt: { backgroundColor: '#FAFAF8' },
  tlChapter: { fontSize: 10, fontWeight: '600', color: colors.text, paddingVertical: 6 },
  tlDot: { width: 10, height: 10, borderRadius: 5 },
  tlDotFilled: { backgroundColor: colors.limeDeep },
  tlDotEmpty: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.border },
  tlGap: { fontSize: 10, fontWeight: '700', color: colors.red },
  emptyText: { textAlign: 'center', color: colors.textMuted, paddingVertical: 16, fontSize: 12 },
});
