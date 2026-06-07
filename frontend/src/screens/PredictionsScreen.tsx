import React, { useEffect, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  ActivityIndicator, Modal, ScrollView, StyleSheet, Text,
  TouchableOpacity, useWindowDimensions, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DrawerActions, useNavigation } from '@react-navigation/native';
import { DonutChart } from '../components/charts/DonutChart';
import { getPredictionsData } from '../services/neetApi';
import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import type { PredictionItem, PredictionsData, SubjectFilter } from '../types';
import type { AppNavigationProp } from '../navigation/types';

type PredSub = 'All Subjects' | 'Biology' | 'Chemistry' | 'Physics';
const SUBJECTS: PredSub[] = ['All Subjects', 'Biology', 'Chemistry', 'Physics'];
const SUB_ICONS: Record<string, { icon: string; accent: string; bg: string }> = {
  'All Subjects': { icon: 'view-grid-outline', accent: colors.limeDeep, bg: '#F0F7D6' },
  Biology: { icon: 'leaf', accent: '#4CAF50', bg: '#E8F5E9' },
  Chemistry: { icon: 'flask-outline', accent: '#7C4DFF', bg: '#EDE7F6' },
  Physics: { icon: 'atom-variant', accent: '#2196F3', bg: '#E3F2FD' },
};

const confColor = (s: number) => s >= 75 ? colors.green : s >= 50 ? colors.yellow : colors.red;

export function PredictionsScreen() {
  const [sel, setSel] = useState<PredSub>('All Subjects');
  const [data, setData] = useState<PredictionsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<PredictionItem | null>(null);
  const { width } = useWindowDimensions();
  const nav = useNavigation<AppNavigationProp>();

  useEffect(() => {
    let m = true;
    setLoading(true);
    getPredictionsData()
      .then(d => m && setData(d))
      .catch(() => m && setData(null))
      .finally(() => m && setLoading(false));
    return () => { m = false; };
  }, []);

  if (!data) {
    return (
      <SafeAreaView style={s.safe} edges={['top']}>
        <View style={s.center}>
          <MaterialCommunityIcons name="cloud-off-outline" size={36} color={colors.textMuted} />
          <Text style={s.centerTitle}>{loading ? 'Loading predictions...' : 'Predictions unavailable'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const subKey = sel === 'All Subjects' ? 'All' : sel;
  const predictions = data.predictions[subKey as SubjectFilter] ?? data.predictions.All;

  // Stats for current view
  const totalQ = predictions.reduce((a, p) => a + p.count, 0);
  const avgConf = predictions.length
    ? Math.round(predictions.reduce((a, p) => a + p.confidenceScore, 0) / predictions.length)
    : 0;
  const highCount = predictions.filter(p => p.confidence === 'HIGH').length;

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
        {/* Header */}
        <View style={s.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>Predictions <Text style={{ color: colors.limeDeep }}>✦✦</Text></Text>
            <Text style={s.subtitle}>AI-powered chapter predictions for NEET 2026</Text>
          </View>
          <TouchableOpacity style={s.iconBtn} onPress={() => nav.dispatch(DrawerActions.openDrawer())}>
            <Feather name="menu" size={20} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* ML Disclaimer */}
        <View style={s.disclaimer}>
          <MaterialCommunityIcons name="information-outline" size={16} color="#A67C3B" />
          <Text style={s.disclaimerText}>
            Predictions are ML-generated based on historical NEET patterns. Use as reference only — do not rely solely on these scores.
          </Text>
        </View>

        {/* Subject Cards */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -spacing.lg }}>
          <View style={s.cardRow}>
            {SUBJECTS.map(sub => {
              const active = sel === sub;
              const meta = SUB_ICONS[sub];
              const subPreds = sub === 'All Subjects'
                ? data.predictions.All
                : data.predictions[sub as SubjectFilter] ?? [];
              const subAvgConf = subPreds.length
                ? Math.round(subPreds.reduce((a, p) => a + p.confidenceScore, 0) / subPreds.length) : 0;
              return (
                <TouchableOpacity key={sub} style={[s.subCard, active && { borderColor: meta.accent, borderWidth: 2 }]}
                  onPress={() => setSel(sub)} activeOpacity={0.85}>
                  <View style={[s.subCardIcon, { backgroundColor: meta.bg }]}>
                    <MaterialCommunityIcons name={meta.icon as never} size={22} color={meta.accent} />
                  </View>
                  <Text style={s.subCardName}>{sub === 'All Subjects' ? 'All' : sub}</Text>
                  <Text style={s.subCardCount}>{subPreds.length} chapters</Text>
                  <View style={[s.subCardBadge, { backgroundColor: confColor(subAvgConf) + '22' }]}>
                    <Text style={[s.subCardBadgeText, { color: confColor(subAvgConf) }]}>{subAvgConf}%</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {/* Stats Row */}
        <View style={s.statsRow}>
          {[
            { label: 'Chapters', value: predictions.length, icon: 'book-open-outline' },
            { label: 'Total Qs', value: totalQ, icon: 'file-document-outline' },
            { label: 'Avg Conf', value: `${avgConf}%`, icon: 'chart-bar' },
            { label: 'High Prob', value: highCount, icon: 'star-four-points-outline' },
          ].map(st => (
            <View key={st.label} style={s.statCard}>
              <MaterialCommunityIcons name={st.icon as never} size={16} color={colors.textSoft} />
              <Text style={s.statVal}>{st.value}</Text>
              <Text style={s.statLbl}>{st.label}</Text>
            </View>
          ))}
        </View>

        {/* Chapter Table */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Important Chapters — {sel}</Text>
          <Text style={s.cardSub}>Tap any row for detailed analysis</Text>

          {/* Table Header */}
          <View style={s.tableHead}>
            <Text style={[s.th, { flex: 2.5 }]}>Chapter</Text>
            <Text style={[s.th, { width: 36, textAlign: 'center' }]}>Cls</Text>
            <Text style={[s.th, { width: 32, textAlign: 'center' }]}>Qs</Text>
            <Text style={[s.th, { width: 40, textAlign: 'center' }]}>Marks</Text>
            <Text style={[s.th, { width: 42, textAlign: 'center' }]}>Conf</Text>
            <Text style={[s.th, { width: 38, textAlign: 'center' }]}>Wt%</Text>
          </View>

          {predictions.map((p, i) => {
            const confPct = p.confidenceScore;
            return (
              <TouchableOpacity key={`${p.subject}-${p.chapter}`} style={[s.tableRow, i % 2 === 0 && s.tableRowAlt]}
                onPress={() => setDetail(p)} activeOpacity={0.8}>
                <View style={{ flex: 2.5 }}>
                  <Text style={s.chapterName} numberOfLines={1}>{p.chapter}</Text>
                  <Text style={s.chapterMeta}>{p.subject} • {p.direction}</Text>
                </View>
                <Text style={[s.td, { width: 36, textAlign: 'center' }]}>{p.classLevel.replace('Class ', '')}</Text>
                <Text style={[s.td, { width: 32, textAlign: 'center' }]}>{p.expectedQ.low}-{p.expectedQ.high}</Text>
                <Text style={[s.td, { width: 40, textAlign: 'center' }]}>{p.expectedQ.marks_low}-{p.expectedQ.marks_high}</Text>
                <View style={{ width: 42, alignItems: 'center' }}>
                  <Text style={[s.confBadge, { color: confColor(confPct), backgroundColor: confColor(confPct) + '18' }]}>
                    {confPct}%
                  </Text>
                </View>
                <Text style={[s.td, { width: 38, textAlign: 'center', fontWeight: '700' }]}>{p.weightage.toFixed(1)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Confidence Distribution */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Confidence Distribution</Text>
          <View style={s.distRow}>
            <DonutChart
              size={100}
              strokeWidth={12}
              segments={data.distribution.items.map(d => ({ value: d.count || 1, color: d.color }))}
            />
            <View style={s.distLegend}>
              {data.distribution.items.map(d => (
                <View key={d.label} style={s.legendRow}>
                  <View style={[s.legendDot, { backgroundColor: d.color }]} />
                  <Text style={s.legendLabel}>{d.label}</Text>
                  <Text style={s.legendVal}>{d.count} ({d.percent}%)</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Difficulty Overview */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Subject Difficulty Profile</Text>
          {(['Biology', 'Chemistry', 'Physics'] as const).map(sub => {
            const subPreds = data.predictions[sub as SubjectFilter] ?? [];
            const subAvg = subPreds.length
              ? Math.round(subPreds.reduce((a, p) => a + p.confidenceScore, 0) / subPreds.length) : 0;
            const highP = subPreds.filter(p => p.confidence === 'HIGH').length;
            const medP = subPreds.filter(p => p.confidence === 'MEDIUM').length;
            const lowP = subPreds.filter(p => p.confidence === 'LOW').length;
            const diffLabel = subAvg >= 70 ? 'Easy to predict' : subAvg >= 50 ? 'Moderately predictable' : 'Hard to predict';
            return (
              <View key={sub} style={s.diffRow}>
                <View style={[s.diffIcon, { backgroundColor: SUB_ICONS[sub].bg }]}>
                  <MaterialCommunityIcons name={SUB_ICONS[sub].icon as never} size={18} color={SUB_ICONS[sub].accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.diffName}>{sub}</Text>
                  <Text style={s.diffMeta}>{diffLabel} • Avg {subAvg}%</Text>
                </View>
                <View style={s.diffBadges}>
                  <Text style={[s.diffBadge, { backgroundColor: '#E8F5E9', color: colors.green }]}>H:{highP}</Text>
                  <Text style={[s.diffBadge, { backgroundColor: '#FFF8E1', color: '#A67C3B' }]}>M:{medP}</Text>
                  <Text style={[s.diffBadge, { backgroundColor: '#FDE8E8', color: colors.red }]}>L:{lowP}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Chapter Detail Modal */}
      <Modal visible={!!detail} transparent animationType="slide" onRequestClose={() => setDetail(null)}>
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {detail && (
                <>
                  <View style={s.modalHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.modalTitle}>{detail.chapter}</Text>
                      <Text style={s.modalSub}>{detail.subject} • {detail.classLevel}</Text>
                    </View>
                    <TouchableOpacity onPress={() => setDetail(null)} style={s.modalClose}>
                      <Feather name="x" size={20} color={colors.text} />
                    </TouchableOpacity>
                  </View>

                  {/* ML Disclaimer in modal */}
                  <View style={[s.disclaimer, { marginHorizontal: 0 }]}>
                    <MaterialCommunityIcons name="robot-outline" size={14} color="#A67C3B" />
                    <Text style={[s.disclaimerText, { fontSize: 10 }]}>
                      ML-generated prediction. Use as study reference only.
                    </Text>
                  </View>

                  {/* Score cards */}
                  <View style={s.modalStats}>
                    {[
                      { label: 'Confidence', value: `${detail.confidenceScore}%`, color: confColor(detail.confidenceScore) },
                      { label: 'Expected Qs', value: `${detail.expectedQ.low}-${detail.expectedQ.high}`, color: colors.text },
                      { label: 'Expected Marks', value: `${detail.expectedQ.marks_low}-${detail.expectedQ.marks_high}`, color: colors.limeDeep },
                      { label: 'Weightage', value: `${detail.weightage.toFixed(1)}%`, color: colors.text },
                    ].map(ms => (
                      <View key={ms.label} style={s.modalStatCard}>
                        <Text style={[s.modalStatVal, { color: ms.color }]}>{ms.value}</Text>
                        <Text style={s.modalStatLbl}>{ms.label}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Info row */}
                  <View style={s.modalInfoRow}>
                    <View style={s.modalInfoItem}>
                      <Text style={s.modalInfoLabel}>Trend</Text>
                      <Text style={s.modalInfoVal}>{detail.direction}</Text>
                    </View>
                    <View style={s.modalInfoItem}>
                      <Text style={s.modalInfoLabel}>Avg/Year</Text>
                      <Text style={s.modalInfoVal}>{detail.avgPerYear.toFixed(1)} Qs</Text>
                    </View>
                    <View style={s.modalInfoItem}>
                      <Text style={s.modalInfoLabel}>Total Qs</Text>
                      <Text style={s.modalInfoVal}>{detail.count}</Text>
                    </View>
                    <View style={s.modalInfoItem}>
                      <Text style={s.modalInfoLabel}>Streak</Text>
                      <Text style={s.modalInfoVal}>{Math.round(detail.streak * 100)}%</Text>
                    </View>
                  </View>
                  {detail.isOverdue && detail.yearsGap != null && (
                    <View style={[s.disclaimer, { marginHorizontal: 0, backgroundColor: '#FDE8E8' }]}>
                      <MaterialCommunityIcons name="alert-outline" size={14} color={colors.red} />
                      <Text style={[s.disclaimerText, { color: colors.red }]}>
                        Overdue — not appeared for {detail.yearsGap} year(s). High chance of return.
                      </Text>
                    </View>
                  )}

                  {/* Reasons */}
                  <Text style={[s.cardTitle, { marginTop: 14 }]}>Why This Chapter Is Predicted</Text>
                  {detail.reasons.length > 0 ? detail.reasons.map((r, i) => (
                    <View key={i} style={s.reasonRow}>
                      <MaterialCommunityIcons name="check-circle" size={14} color={colors.limeDeep} />
                      <Text style={s.reasonText}>{r}</Text>
                    </View>
                  )) : (
                    <Text style={s.reasonText}>Moderate signals across frequency, trend and gap.</Text>
                  )}

                  {/* Expected question types */}
                  <Text style={[s.cardTitle, { marginTop: 14 }]}>Expected Question Types</Text>
                  <Text style={s.modalMeta}>
                    Based on historical patterns, expect {detail.direction === 'Rising' ? 'more' : 'similar'} conceptual
                    and application-based questions. {detail.avgPerYear >= 3
                      ? 'This is a core chapter — prepare all topics thoroughly.'
                      : detail.avgPerYear >= 1.5
                        ? 'Regular chapter — focus on high-weightage topics.'
                        : 'Selective chapter — focus on frequently repeated topics.'}
                  </Text>

                  <TouchableOpacity style={s.modalCta}
                    onPress={() => { setDetail(null); nav.navigate('ChapterDetail', { subject: detail.subject as SubjectFilter, chapter: detail.chapter }); }}>
                    <Text style={s.modalCtaText}>View Chapter Details</Text>
                    <Feather name="arrow-right" size={16} color={colors.black} />
                  </TouchableOpacity>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  centerTitle: { fontSize: 14, color: colors.textMuted },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: 80, gap: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: spacing.sm },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },

  disclaimer: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#FFF8E1', borderRadius: radius.md, padding: 10, borderLeftWidth: 3, borderLeftColor: '#F3B36E' },
  disclaimerText: { flex: 1, fontSize: 11, color: '#A67C3B', lineHeight: 16 },

  cardRow: { flexDirection: 'row', gap: 10, paddingHorizontal: spacing.lg },
  subCard: { width: 110, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14, alignItems: 'center', gap: 6, ...shadow, borderWidth: 2, borderColor: 'transparent' },
  subCardIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  subCardName: { fontSize: 13, fontWeight: '800', color: colors.text },
  subCardCount: { fontSize: 10, color: colors.textMuted },
  subCardBadge: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
  subCardBadgeText: { fontSize: 11, fontWeight: '800' },

  statsRow: { flexDirection: 'row', gap: 8 },
  statCard: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, padding: 10, alignItems: 'center', gap: 4, ...shadow },
  statVal: { fontSize: 18, fontWeight: '900', color: colors.text },
  statLbl: { fontSize: 9, color: colors.textMuted },

  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow, gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  cardSub: { fontSize: 11, color: colors.textMuted, marginTop: -4 },

  tableHead: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  th: { fontSize: 10, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' as any },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: colors.border },
  tableRowAlt: { backgroundColor: '#FAFAF7' },
  chapterName: { fontSize: 12, fontWeight: '700', color: colors.text },
  chapterMeta: { fontSize: 9, color: colors.textMuted, marginTop: 1 },
  td: { fontSize: 12, color: colors.text },
  confBadge: { fontSize: 10, fontWeight: '800', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden' },

  distRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  distLegend: { flex: 1, gap: 6 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { flex: 1, fontSize: 11, color: colors.textSoft },
  legendVal: { fontSize: 11, fontWeight: '700', color: colors.text },

  diffRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: colors.border },
  diffIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  diffName: { fontSize: 13, fontWeight: '700', color: colors.text },
  diffMeta: { fontSize: 10, color: colors.textMuted },
  diffBadges: { flexDirection: 'row', gap: 4 },
  diffBadge: { fontSize: 9, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  modalSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  modalClose: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  modalStats: { flexDirection: 'row', gap: 8, marginTop: 6 },
  modalStatCard: { flex: 1, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: 10, alignItems: 'center' },
  modalStatVal: { fontSize: 18, fontWeight: '900' },
  modalStatLbl: { fontSize: 9, color: colors.textMuted, marginTop: 2 },
  modalInfoRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  modalInfoItem: { flex: 1, backgroundColor: '#FAFAF7', borderRadius: radius.sm, padding: 8 },
  modalInfoLabel: { fontSize: 9, color: colors.textMuted },
  modalInfoVal: { fontSize: 13, fontWeight: '700', color: colors.text, marginTop: 2 },
  reasonRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 6 },
  reasonText: { flex: 1, fontSize: 12, color: colors.textSoft, lineHeight: 18 },
  modalMeta: { fontSize: 12, color: colors.textSoft, lineHeight: 18, marginTop: 4 },
  modalCta: { backgroundColor: colors.lime, borderRadius: radius.lg, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 16 },
  modalCtaText: { fontSize: 14, fontWeight: '800', color: colors.black },
});
