import React, { useEffect, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DrawerActions, useNavigation } from '@react-navigation/native';

import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import { getAnalyticsV2Data, type AnalyticsV2Data } from '../services/neetApi';
import { StackedBarChart } from '../components/charts/StackedBarChart';
import { DataTable, Pill, YearRangeSelector } from '../components/analytics/AnalyticsShared';
import { SubjectDetailView } from '../components/analytics/SubjectDetailView';
import type { AppNavigationProp } from '../navigation/types';

const SUBJECTS = ['All', 'Physics', 'Chemistry', 'Biology'];
const SUB_ICONS: Record<string, string> = { All: 'view-grid-outline', Physics: 'atom-variant', Chemistry: 'flask-outline', Biology: 'leaf' };
const SUB_BG: Record<string, string> = { All: '#FFF3E0', Physics: '#D6E4FF', Chemistry: '#F1EEFF', Biology: '#DFF0B6' };

export function AnalyticsScreen() {
  const nav = useNavigation<AppNavigationProp>();
  const { width } = useWindowDimensions();
  const chartW = Math.min(width - 64, 480);

  const [subject, setSubject] = useState('All');
  const [fromYear, setFromYear] = useState<number | null>(null);
  const [toYear, setToYear] = useState<number | null>(null);
  const [classFilter, setClassFilter] = useState<string | null>(null);
  const [data, setData] = useState<AnalyticsV2Data | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let m = true;
    setLoading(true);
    getAnalyticsV2Data({
      subject: subject !== 'All' ? subject : undefined,
      classLevel: subject === 'All' ? classFilter ?? undefined : undefined,
      fromYear: subject === 'All' ? fromYear : undefined,
      toYear: subject === 'All' ? toYear : undefined,
    })
      .then(d => m && setData(d))
      .catch(() => m && setData(null))
      .finally(() => m && setLoading(false));
    return () => { m = false; };
  }, [subject, classFilter, fromYear, toYear]);

  if (!data && !loading) {
    return (
      <SafeAreaView style={s.safe} edges={['top']}>
        <View style={s.center}>
          <MaterialCommunityIcons name="chart-bar" size={36} color={colors.textMuted} />
          <Text style={s.loadTitle}>Analytics unavailable</Text>
          <Text style={s.loadSub}>Check backend connection</Text>
        </View>
      </SafeAreaView>
    );
  }

  const allYears = data?.years ?? [];
  const filteredYears = allYears.filter(y => (!fromYear || y >= fromYear) && (!toYear || y <= toYear));

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

        {/* Header */}
        <View style={s.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>Analytics ✦</Text>
            <Text style={s.subtitle}>Deep NEET question analysis</Text>
          </View>
          <TouchableOpacity style={s.iconBtn} onPress={() => nav.dispatch(DrawerActions.openDrawer())}>
            <Feather name="menu" size={20} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Subject Cards */}
        <View style={s.subjectRow}>
          {SUBJECTS.map(sub => {
            const active = subject === sub;
            return (
              <TouchableOpacity key={sub} style={[s.subCard, active && s.subCardActive]}
                onPress={() => setSubject(sub)} activeOpacity={0.85}>
                <View style={[s.subIcon, { backgroundColor: SUB_BG[sub] }]}>
                  <MaterialCommunityIcons name={SUB_ICONS[sub] as never} size={18} color={colors.text} />
                </View>
                <Text style={[s.subLabel, active && { fontWeight: '800' }]}>{sub}</Text>
                {active && <View style={s.activeBar} />}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* If a subject is selected → delegate to SubjectDetailView */}
        {subject !== 'All' && data ? (
          <SubjectDetailView subject={subject} data={data} />
        ) : (
          <>
            {/* Global Filters */}
            <View style={s.card}>
              <Text style={s.sectionTitle}>Filters</Text>
              <Text style={s.filterLbl}>Class</Text>
              <View style={s.pillRow}>
                <Pill label="All" active={!classFilter} onPress={() => setClassFilter(null)} />
                <Pill label="Class 11" active={classFilter === '11'} onPress={() => setClassFilter(c => c === '11' ? null : '11')} />
                <Pill label="Class 12" active={classFilter === '12'} onPress={() => setClassFilter(c => c === '12' ? null : '12')} />
              </View>
              <Text style={[s.filterLbl, { marginTop: 10 }]}>Year Range</Text>
              <YearRangeSelector years={allYears} fromYear={fromYear} toYear={toYear}
                onFromChange={setFromYear} onToChange={setToYear} />
            </View>

            {/* Class-wise table */}
            {data && (
              <View style={s.card}>
                <Text style={s.sectionTitle}>Class-wise Distribution</Text>
                <DataTable
                  headers={[
                    { label: 'Subject', width: 82, group: '' },
                    { label: 'Qs', width: 46, group: 'Class 11', groupBg: '#F1EEFF' },
                    { label: 'Marks', width: 52, group: 'Class 11', groupBg: '#F1EEFF' },
                    { label: 'Qs', width: 46, group: 'Class 12', groupBg: '#EEF8C7' },
                    { label: 'Marks', width: 52, group: 'Class 12', groupBg: '#EEF8C7' },
                    { label: 'C11%', width: 44, group: 'Total %', groupBg: '#FFF3E0' },
                    { label: 'C12%', width: 44, group: 'Total %', groupBg: '#FFF3E0' },
                  ]}
                  rows={data.classTable.map(r => [r.subject, r.c11Qs, r.c11Marks, r.c12Qs, r.c12Marks, `${r.c11Pct}%`, `${r.c12Pct}%`])}
                  grandTotal={['Grand Total', data.classGrandTotal.c11Qs, data.classGrandTotal.c11Marks, data.classGrandTotal.c12Qs, data.classGrandTotal.c12Marks, `${data.classGrandTotal.c11Pct}%`, `${data.classGrandTotal.c12Pct}%`]}
                />
                <StackedBarChart
                  title="Class Wise Number of Questions"
                  data={data.classTable.map(r => ({ label: r.subject, values: [r.c11Qs, r.c12Qs] }))}
                  labels={['Class 11', 'Class 12']}
                  segmentColors={['#6B8EC2', '#C67171']}
                  chartWidth={chartW}
                />
              </View>
            )}

            {/* Difficulty table */}
            {data && (
              <View style={s.card}>
                <Text style={s.sectionTitle}>Difficulty Level Analysis</Text>
                <DataTable
                  headers={[
                    { label: 'Subject', width: 82, group: '' },
                    { label: 'Qs', width: 40, group: 'Easy', groupBg: '#E8F8E0' },
                    { label: 'Marks', width: 48, group: 'Easy', groupBg: '#E8F8E0' },
                    { label: 'Qs', width: 40, group: 'Medium', groupBg: '#FFF3E0' },
                    { label: 'Marks', width: 48, group: 'Medium', groupBg: '#FFF3E0' },
                    { label: 'Qs', width: 40, group: 'Hard', groupBg: '#FDE8E8' },
                    { label: 'Marks', width: 48, group: 'Hard', groupBg: '#FDE8E8' },
                  ]}
                  rows={data.diffTable.map(r => [r.subject, r.easyQs, r.easyMarks, r.medQs, r.medMarks, r.hardQs, r.hardMarks])}
                  grandTotal={['Grand Total', data.diffGrandTotal.easyQs, data.diffGrandTotal.easyMarks, data.diffGrandTotal.medQs, data.diffGrandTotal.medMarks, data.diffGrandTotal.hardQs, data.diffGrandTotal.hardMarks]}
                />
                <StackedBarChart
                  title="Question Wise Difficulty"
                  data={data.diffTable.map(r => ({ label: r.subject, values: [r.easyQs, r.medQs, r.hardQs] }))}
                  labels={['Easy', 'Medium', 'Hard']}
                  segmentColors={[colors.green, colors.yellow, colors.red]}
                  chartWidth={chartW}
                />
                <StackedBarChart
                  title="Marks Wise Difficulty Breakup"
                  data={data.diffTable.map(r => ({ label: r.subject, values: [r.easyMarks, r.medMarks, r.hardMarks] }))}
                  labels={['Easy', 'Medium', 'Hard']}
                  segmentColors={[colors.green, colors.yellow, colors.red]}
                  chartWidth={chartW}
                />
              </View>
            )}

            {/* Trending Topics (All) */}
            {data && (
              <View style={s.card}>
                <Text style={s.sectionTitle}>Trending Topics</Text>
                <Text style={s.sectionSub}>Chapters consistently asked across years</Text>
                {data.trendingTopics.slice(0, 10).map((t, i) => (
                  <TouchableOpacity key={t.chapter} style={s.trendRow}
                    onPress={() => nav.navigate('ChapterDetail', { subject: t.subject as any, chapter: t.chapter })}>
                    <Text style={s.trendIdx}>{i + 1}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={s.trendName} numberOfLines={1}>{t.chapter}</Text>
                      <Text style={s.trendMeta}>{t.subject} • {t.streak}</Text>
                    </View>
                    <View style={[s.badge, { backgroundColor: t.appearances >= 8 ? '#E8F8E0' : t.appearances >= 5 ? '#FFF3E0' : '#FDE8E8' }]}>
                      <Text style={s.badgeText}>{t.appearances} yrs</Text>
                    </View>
                    <Feather name="chevron-right" size={14} color={colors.textMuted} />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Gap Timeline (All) */}
            {data && data.gapTopics.length > 0 && (
              <View style={s.card}>
                <Text style={s.sectionTitle}>Gap Timeline</Text>
                <Text style={s.sectionSub}>● appeared  ○ not appeared  |  red = overdue gap</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
                  <View>
                    <View style={s.tlHeaderRow}>
                      <Text style={[s.tlH, { width: 110 }]}>Chapter</Text>
                      {filteredYears.map(y => <Text key={y} style={[s.tlH, { width: 26, textAlign: 'center' }]}>{String(y).slice(-2)}</Text>)}
                      <Text style={[s.tlH, { width: 36, textAlign: 'center' }]}>Gap</Text>
                    </View>
                    {data.gapTopics.map((g, ri) => (
                      <View key={g.chapter} style={[s.tlRow, ri % 2 === 0 && s.tlAlt]}>
                        <View style={{ width: 110 }}>
                          <Text style={s.tlChapter} numberOfLines={1}>{g.chapter}</Text>
                          <Text style={s.tlSub}>{g.subject}</Text>
                        </View>
                        {filteredYears.map((y, j) => {
                          const idx = allYears.indexOf(y);
                          const app = idx >= 0 ? g.appeared[idx] ?? false : false;
                          return (
                            <View key={j} style={{ width: 26, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 }}>
                              <View style={[s.tlDot, app ? s.tlDotFilled : s.tlDotEmpty]} />
                            </View>
                          );
                        })}
                        <View style={{ width: 36, alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={s.tlGap}>{g.gapYears}yr</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </ScrollView>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: 130, gap: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  loadTitle: { marginTop: 12, fontSize: typography.title, fontWeight: '700', color: colors.text },
  loadSub: { fontSize: typography.caption, color: colors.textMuted, marginTop: 4 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: spacing.sm },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  subtitle: { marginTop: 4, color: colors.textMuted, fontSize: typography.subtitle },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  subjectRow: { flexDirection: 'row', gap: 8 },
  subCard: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 10, alignItems: 'center', borderWidth: 2, borderColor: 'transparent', ...shadow },
  subCardActive: { borderColor: colors.limeDeep },
  subIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 5 },
  subLabel: { fontSize: 10, fontWeight: '700', color: colors.text },
  activeBar: { width: 16, height: 3, borderRadius: 2, backgroundColor: colors.limeDeep, marginTop: 4 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow },
  sectionTitle: { fontSize: typography.title, fontWeight: '700', color: colors.text, marginBottom: 4 },
  sectionSub: { fontSize: typography.caption, color: colors.textMuted, marginBottom: 4 },
  filterLbl: { fontSize: 10, fontWeight: '700', color: colors.textMuted, marginBottom: 4 },
  pillRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  trendRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  trendIdx: { width: 20, fontSize: 11, fontWeight: '800', color: colors.textMuted, textAlign: 'center' },
  trendName: { fontSize: 12, fontWeight: '600', color: colors.text },
  trendMeta: { fontSize: 10, color: colors.textMuted },
  badge: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 4 },
  badgeText: { fontSize: 10, fontWeight: '700', color: colors.text },
  tlHeaderRow: { flexDirection: 'row', borderBottomWidth: 2, borderBottomColor: colors.limeDeep, paddingVertical: 6 },
  tlH: { fontSize: 9, fontWeight: '700', color: colors.textSoft },
  tlRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border },
  tlAlt: { backgroundColor: '#FAFAF8' },
  tlChapter: { fontSize: 10, fontWeight: '600', color: colors.text, paddingVertical: 4 },
  tlSub: { fontSize: 8, color: colors.textMuted },
  tlDot: { width: 10, height: 10, borderRadius: 5 },
  tlDotFilled: { backgroundColor: colors.limeDeep },
  tlDotEmpty: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.border },
  tlGap: { fontSize: 10, fontWeight: '700', color: colors.red },
});
