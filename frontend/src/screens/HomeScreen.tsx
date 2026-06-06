import React, { useEffect, useState } from 'react';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DrawerActions, useNavigation } from '@react-navigation/native';
import Svg, { Rect, Text as SvgText, Line } from 'react-native-svg';

import { getHomeDataV2 } from '../services/neetApi';
import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import type { HomeDataV2, SubjectFilter, YearDifficultyEntry } from '../types';
import type { AppNavigationProp } from '../navigation/types';

/* ─── Difficulty Bar Chart (SVG) ─── */
function DifficultyBarChart({
  data,
  chartWidth,
}: {
  data: YearDifficultyEntry[];
  chartWidth: number;
}) {
  if (!data.length) return null;
  const barWidth = Math.min(28, (chartWidth - 40) / data.length - 6);
  const gap = Math.max(4, ((chartWidth - 40) - barWidth * data.length) / (data.length));
  const chartH = 180;
  const maxVal = Math.max(...data.map((d) => d.easy + d.medium + d.hard), 1);
  const leftPad = 30;

  return (
    <Svg width={chartWidth} height={chartH + 30}>
      {/* Y-axis lines */}
      {[0, 0.25, 0.5, 0.75, 1].map((f) => {
        const y = chartH - chartH * f;
        return (
          <React.Fragment key={f}>
            <Line x1={leftPad} y1={y} x2={chartWidth} y2={y} stroke={colors.border} strokeWidth={0.5} />
            <SvgText x={2} y={y + 4} fontSize={9} fill={colors.textMuted}>
              {Math.round(maxVal * f)}
            </SvgText>
          </React.Fragment>
        );
      })}
      {data.map((entry, i) => {
        const total = entry.easy + entry.medium + entry.hard;
        const hEasy = (entry.easy / maxVal) * chartH;
        const hMed = (entry.medium / maxVal) * chartH;
        const hHard = (entry.hard / maxVal) * chartH;
        const x = leftPad + i * (barWidth + gap) + gap / 2;
        const baseY = chartH;
        return (
          <React.Fragment key={entry.year}>
            {/* Easy (bottom) */}
            <Rect x={x} y={baseY - hEasy} width={barWidth} height={hEasy} rx={2} fill={colors.green} opacity={0.9} />
            {/* Medium (middle) */}
            <Rect x={x} y={baseY - hEasy - hMed} width={barWidth} height={hMed} rx={2} fill={colors.yellow} opacity={0.9} />
            {/* Hard (top) */}
            <Rect x={x} y={baseY - hEasy - hMed - hHard} width={barWidth} height={hHard} rx={2} fill={colors.red} opacity={0.9} />
            {/* Year label */}
            <SvgText x={x + barWidth / 2} y={chartH + 16} fontSize={8} fill={colors.textMuted} textAnchor="middle">
              {String(entry.year).slice(-2)}
            </SvgText>
          </React.Fragment>
        );
      })}
    </Svg>
  );
}

/* ─── Main Screen ─── */
export function HomeScreen() {
  const [data, setData] = useState<HomeDataV2 | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [diffSubject, setDiffSubject] = useState<'All' | 'Biology' | 'Chemistry' | 'Physics'>('All');
  const { width } = useWindowDimensions();
  const navigation = useNavigation<AppNavigationProp>();
  const openDrawer = () => navigation.dispatch(DrawerActions.openDrawer());

  useEffect(() => {
    let m = true;
    setIsLoading(true);
    getHomeDataV2()
      .then((d) => m && setData(d))
      .catch(() => m && setData(null))
      .finally(() => m && setIsLoading(false));
    return () => { m = false; };
  }, []);

  if (!data) {
    return (
      <SafeAreaView style={s.safe} edges={['top']}>
        <View style={s.loadWrap}>
          <MaterialCommunityIcons name="cloud-off-outline" size={36} color={colors.textMuted} />
          <Text style={s.loadTitle}>{isLoading ? 'Loading dashboard...' : 'Home data unavailable'}</Text>
          <Text style={s.loadSub}>{isLoading ? '' : 'Check backend connection.'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const chartW = Math.min(width - 72, 500);
  const diffTabs: ('All' | 'Biology' | 'Chemistry' | 'Physics')[] = ['All', 'Biology', 'Chemistry', 'Physics'];

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
        {/* ── Header ── */}
        <View style={s.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.greetLabel}>Welcome back,</Text>
            <Text style={s.greetName}>{data.greeting} 👋</Text>
            <View style={s.brandRow}>
              <Text style={s.brandTitle}>NEET Dost</Text>
              <Text style={s.sparkle}>✦</Text>
            </View>
          </View>
          <View style={s.headerActions}>
            <TouchableOpacity style={s.iconBtn} onPress={openDrawer}>
              <Feather name="menu" size={20} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity style={s.iconBtn} onPress={() => navigation.navigate('Notifications')}>
              <Ionicons name="notifications-outline" size={20} color={colors.text} />
              <View style={s.notifDot} />
            </TouchableOpacity>
            <TouchableOpacity style={s.avatarWrap} onPress={() => navigation.navigate('Profile')}>
              <View style={s.avatarAccent} />
              <Text style={s.avatarText}>{data.greeting.charAt(0).toUpperCase()}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Summary Stats ── */}
        <View style={s.statRow}>
          {[
            { label: 'Total Questions', value: data.totalQuestions.toLocaleString(), icon: 'help-circle-outline' as const, bg: '#EEF8C7' },
            { label: 'Total Chapters', value: data.totalChapters.toLocaleString(), icon: 'book-open-outline' as const, bg: '#F1EEFF' },
            { label: 'Total Topics', value: data.totalTopics.toLocaleString(), icon: 'tag-outline' as const, bg: '#E8F5F0' },
          ].map((item) => (
            <View key={item.label} style={s.statCard}>
              <View style={[s.statIconWrap, { backgroundColor: item.bg }]}>
                <MaterialCommunityIcons name={item.icon} size={18} color={colors.text} />
              </View>
              <Text style={s.statValue}>{item.value}</Text>
              <Text style={s.statLabel}>{item.label}</Text>
            </View>
          ))}
        </View>
        <View style={s.statRow}>
          {[
            { label: 'Easy', value: data.totalEasy.toLocaleString(), color: colors.green, bg: '#E8F8E0' },
            { label: 'Medium', value: data.totalMedium.toLocaleString(), color: colors.yellow, bg: '#FFF8E0' },
            { label: 'Hard', value: data.totalHard.toLocaleString(), color: colors.red, bg: '#FDE8E8' },
          ].map((item) => (
            <View key={item.label} style={s.diffStatCard}>
              <View style={[s.diffDot, { backgroundColor: item.color }]} />
              <Text style={s.diffStatValue}>{item.value}</Text>
              <Text style={s.diffStatLabel}>{item.label}</Text>
            </View>
          ))}
        </View>

        {/* ── Subject Cards ── */}
        <Text style={s.sectionTitle}>Subjects Overview</Text>
        <View style={s.subjectRow}>
          {data.subjects.map((sub) => {
            const accentMap: Record<string, string> = { Biology: '#DFF0B6', Chemistry: '#DCD7FF', Physics: '#D6E4FF' };
            return (
              <View key={sub.subject} style={s.subjectCard}>
                <View style={[s.subjectIconWrap, { backgroundColor: sub.softAccent }]}>
                  <MaterialCommunityIcons name={sub.icon as never} size={20} color={colors.text} />
                </View>
                <Text style={s.subjectName}>{sub.subject}</Text>
                <View style={s.subjectStatsRow}>
                  <View style={s.subjectStatBlock}>
                    <Text style={s.subjectStatVal}>{sub.questions.toLocaleString()}</Text>
                    <Text style={s.subjectStatLbl}>Questions</Text>
                  </View>
                  <View style={[s.subjectDivider, { backgroundColor: sub.softAccent }]} />
                  <View style={s.subjectStatBlock}>
                    <Text style={s.subjectStatVal}>{sub.chapters}</Text>
                    <Text style={s.subjectStatLbl}>Chapters</Text>
                  </View>
                </View>
              </View>
            );
          })}
        </View>

        {/* ── Difficulty Year-wise Chart ── */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Difficulty Trend (Year-wise)</Text>
          <Text style={s.sectionSub}>How difficulty changes across NEET years</Text>

          {/* Subject filter tabs */}
          <View style={s.tabRow}>
            {diffTabs.map((t) => (
              <TouchableOpacity
                key={t}
                style={[s.tab, diffSubject === t && s.tabActive]}
                onPress={() => setDiffSubject(t)}
              >
                <Text style={[s.tabText, diffSubject === t && s.tabTextActive]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Legend */}
          <View style={s.legendRow}>
            {[
              { label: 'Easy', color: colors.green },
              { label: 'Medium', color: colors.yellow },
              { label: 'Hard', color: colors.red },
            ].map((l) => (
              <View key={l.label} style={s.legendItem}>
                <View style={[s.legendDot, { backgroundColor: l.color }]} />
                <Text style={s.legendText}>{l.label}</Text>
              </View>
            ))}
          </View>

          <View style={{ alignItems: 'center', marginTop: 8 }}>
            <DifficultyBarChart
              data={data.yearDifficulty[diffSubject] ?? []}
              chartWidth={chartW}
            />
          </View>
        </View>

        {/* ── NEET Summary Table ── */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>NEET Question Distribution</Text>
          <Text style={s.sectionSub}>Subject-wise Class 11 vs Class 12 breakdown</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
            <View>
              {/* Two-level header */}
              <View style={s.tRow}>
                <Text style={[s.tH, s.tSubject]}>{''}</Text>
                <Text style={[s.tH, s.tGroupH, { backgroundColor: '#F1EEFF' }]}>Class 11</Text>
                <Text style={[s.tH, s.tGroupH, { backgroundColor: '#EEF8C7' }]}>Class 12</Text>
                <Text style={[s.tH, s.tGroupH, { backgroundColor: '#FFF3E0' }]}>Total</Text>
              </View>
              <View style={s.tRow}>
                <Text style={[s.tH, s.tSubject]}>Subject</Text>
                <Text style={[s.tH, s.tNum2]}>Qs</Text>
                <Text style={[s.tH, s.tNum2]}>Marks</Text>
                <Text style={[s.tH, s.tNum2]}>Qs</Text>
                <Text style={[s.tH, s.tNum2]}>Marks</Text>
                <Text style={[s.tH, s.tNum2]}>Qs</Text>
                <Text style={[s.tH, s.tNum2]}>Marks</Text>
              </View>
              {/* Body rows */}
              {data.neetTable.map((row, i) => (
                <View key={row.subject} style={[s.tRow, i % 2 === 0 && s.tRowAlt]}>
                  <Text style={[s.tD, s.tSubject, { fontWeight: '700' }]}>{row.subject}</Text>
                  <Text style={[s.tD, s.tNum2]}>{row.c11Qs}</Text>
                  <Text style={[s.tD, s.tNum2]}>{row.c11Marks}</Text>
                  <Text style={[s.tD, s.tNum2]}>{row.c12Qs}</Text>
                  <Text style={[s.tD, s.tNum2]}>{row.c12Marks}</Text>
                  <Text style={[s.tD, s.tNum2, { fontWeight: '700' }]}>{row.totalQs}</Text>
                  <Text style={[s.tD, s.tNum2, { fontWeight: '700' }]}>{row.totalMarks}</Text>
                </View>
              ))}
              {/* Grand Total */}
              <View style={[s.tRow, s.tRowGrand]}>
                <Text style={[s.tD, s.tSubject, { fontWeight: '800' }]}>Grand Total</Text>
                <Text style={[s.tD, s.tNum2, { fontWeight: '800' }]}>{data.neetGrandTotal.c11Qs}</Text>
                <Text style={[s.tD, s.tNum2, { fontWeight: '800' }]}>{data.neetGrandTotal.c11Marks}</Text>
                <Text style={[s.tD, s.tNum2, { fontWeight: '800' }]}>{data.neetGrandTotal.c12Qs}</Text>
                <Text style={[s.tD, s.tNum2, { fontWeight: '800' }]}>{data.neetGrandTotal.c12Marks}</Text>
                <Text style={[s.tD, s.tNum2, { fontWeight: '800' }]}>{data.neetGrandTotal.totalQs}</Text>
                <Text style={[s.tD, s.tNum2, { fontWeight: '800' }]}>{data.neetGrandTotal.totalMarks}</Text>
              </View>
            </View>
          </ScrollView>
        </View>

        {/* ── Quick Actions ── */}
        <Text style={s.sectionTitle}>Quick Actions</Text>
        <View style={s.actionRow}>
          {([
            { label: 'Browse\nQuestions', icon: 'book-search-outline', screen: "Q's", bg: '#EEF8C7', iconColor: '#6B7C1A' },
            { label: 'Analytics', icon: 'chart-bar', screen: 'Analytics', bg: '#F1EEFF', iconColor: '#6B5CE7' },
            { label: 'Predictions', icon: 'crystal-ball', screen: 'Predictions', bg: '#FFF3E0', iconColor: '#E6922E' },
            { label: 'Tests', icon: 'clipboard-text-outline', screen: 'Tests', bg: '#E6F4FF', iconColor: '#2B6CB0' },
            { label: 'Chat', icon: 'chat-processing-outline', screen: 'Chat', bg: '#E8F5F0', iconColor: '#2E9B7A' },
          ] as const).map((action) => (
            <TouchableOpacity
              key={action.label}
              style={s.actionCard}
              activeOpacity={0.8}
              onPress={() => navigation.navigate(action.screen as any)}
            >
              <View style={[s.actionIconWrap, { backgroundColor: action.bg }]}>
                <MaterialCommunityIcons name={action.icon as never} size={24} color={action.iconColor} />
              </View>
              <Text style={s.actionLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/* ─── Styles ─── */
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: 130, gap: 16 },
  loadWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  loadTitle: { marginTop: 12, fontSize: typography.title, fontWeight: '700', color: colors.text },
  loadSub: { marginTop: 6, fontSize: typography.subtitle, color: colors.textMuted, textAlign: 'center' },

  /* Header */
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: spacing.sm },
  greetLabel: { color: colors.textMuted, fontSize: typography.subtitle, marginBottom: 2 },
  greetName: { color: colors.textSoft, fontSize: typography.subtitle, marginBottom: 6 },
  brandRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  brandTitle: { fontSize: 26, lineHeight: 30, fontWeight: '800', color: colors.text },
  sparkle: { color: colors.limeDeep, fontSize: 18, lineHeight: 24, marginTop: 1 },
  headerActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  notifDot: { position: 'absolute', top: 10, right: 10, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.limeDeep, borderWidth: 2, borderColor: colors.surface },
  avatarWrap: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', ...shadow },
  avatarAccent: { position: 'absolute', right: -4, top: -4, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.lime },
  avatarText: { fontSize: 18, fontWeight: '800', color: colors.text },

  /* Summary stats */
  statRow: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, alignItems: 'center', ...shadow },
  statIconWrap: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  statValue: { fontSize: 22, fontWeight: '800', color: colors.text },
  statLabel: { fontSize: 10, color: colors.textMuted, marginTop: 4, textAlign: 'center' },

  /* Subject cards */
  sectionTitle: { fontSize: typography.title, fontWeight: '700', color: colors.text },
  sectionSub: { fontSize: typography.caption, color: colors.textMuted, marginTop: 2 },
  subjectRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  subjectCard: { flex: 1, minWidth: 140, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow },
  subjectIconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  subjectName: { fontSize: typography.subtitle, fontWeight: '700', color: colors.text, marginBottom: 10 },
  subjectStatsRow: { flexDirection: 'row', alignItems: 'center' },
  subjectStatBlock: { flex: 1, alignItems: 'center' },
  subjectStatVal: { fontSize: 18, fontWeight: '800', color: colors.text },
  subjectStatLbl: { fontSize: 9, color: colors.textMuted, marginTop: 2 },
  subjectDivider: { width: 1, height: 28, marginHorizontal: 6 },

  /* Card wrapper */
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow },

  /* Tabs */
  tabRow: { flexDirection: 'row', gap: 6, marginTop: 12, flexWrap: 'wrap' },
  tab: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  tabActive: { backgroundColor: colors.lime },
  tabText: { fontSize: typography.caption, color: colors.textMuted, fontWeight: '600' },
  tabTextActive: { color: colors.black, fontWeight: '700' },

  /* Legend */
  legendRow: { flexDirection: 'row', gap: 16, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 10, color: colors.textMuted },

  /* Difficulty stat row */
  diffStatCard: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8, ...shadow },
  diffDot: { width: 12, height: 12, borderRadius: 6 },
  diffStatValue: { fontSize: 17, fontWeight: '800', color: colors.text },
  diffStatLabel: { fontSize: 10, color: colors.textMuted },

  /* Table */
  tRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 8, alignItems: 'center' },
  tRowAlt: { backgroundColor: '#FAFAF8' },
  tRowGrand: { backgroundColor: '#F3F7D7', borderTopWidth: 2, borderTopColor: colors.limeDeep },
  tH: { fontSize: 10, fontWeight: '700', color: colors.textSoft, paddingHorizontal: 4 },
  tD: { fontSize: 12, color: colors.text, paddingHorizontal: 4 },
  tSubject: { width: 86 },
  tGroupH: { width: 108, textAlign: 'center', borderRadius: 6, paddingVertical: 4, overflow: 'hidden', fontSize: 10, fontWeight: '700', color: colors.text },
  tNum2: { textAlign: 'center', width: 54 },

  /* Quick actions */
  actionRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  actionCard: { flex: 1, minWidth: 70, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, alignItems: 'center', ...shadow },
  actionIconWrap: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  actionLabel: { fontSize: 11, fontWeight: '700', color: colors.text, textAlign: 'center', lineHeight: 15 },
});
