import React, { useEffect, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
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

import { DonutChart } from '../components/charts/DonutChart';
import { MiniSparkline } from '../components/charts/MiniSparkline';
import { getPredictionsData } from '../services/neetApi';
import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import type { PredictionsData, SubjectFilter } from '../types';
import type { AppNavigationProp } from '../navigation/types';

type PredictionSubject = 'All Subjects' | 'Biology' | 'Chemistry' | 'Physics';

const SUBJECTS: PredictionSubject[] = ['All Subjects', 'Biology', 'Chemistry', 'Physics'];
const SUBJECT_ICONS: Record<string, string> = {
  'All Subjects': 'view-grid-outline',
  Biology: 'leaf',
  Chemistry: 'flask-outline',
  Physics: 'atom-variant',
};

export function PredictionsScreen() {
  const [selectedSubject, setSelectedSubject] = useState<PredictionSubject>('All Subjects');
  const [data, setData] = useState<PredictionsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { width } = useWindowDimensions();
  const isNarrow = width < 380;
  const navigation = useNavigation<AppNavigationProp>();
  const [showAllPredictions, setShowAllPredictions] = useState(false);

  const goToChapter = (subject?: string, chapter?: string) => {
    if (!subject || !chapter) return;
    navigation.navigate('ChapterDetail', { subject: subject as SubjectFilter, chapter });
  };
  const goToAnalytics = () => navigation.navigate('Analytics');
  const goToChat = () => navigation.navigate('Chat');
  const openDrawer = () => navigation.dispatch(DrawerActions.openDrawer());

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    getPredictionsData()
      .then((payload) => {
        if (isMounted) {
          setData(payload);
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
  }, []);

  if (!data) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.loadingWrap}>
          <MaterialCommunityIcons name="cloud-off-outline" size={36} color={colors.textMuted} />
          <Text style={styles.loadingTitle}>Predictions unavailable</Text>
          <Text style={styles.loadingText}>
            {isLoading ? 'Loading predictions...' : 'Check backend connection.'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const subjectKey = selectedSubject === 'All Subjects' ? 'All' : selectedSubject;
  const predictions = data.predictions[subjectKey as SubjectFilter] ?? data.predictions.All;
  const visiblePredictions = showAllPredictions ? predictions : predictions.slice(0, 8);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <View style={styles.brandRow}>
              <Text style={styles.screenTitle}>Predictions</Text>
              <Text style={styles.sparkle}>✦✦</Text>
            </View>
            <Text style={styles.screenSubtitle}>AI-powered chapter predictions for NEET 2026</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.iconButton}
              activeOpacity={0.85}
              onPress={openDrawer}
            >
              <Feather name="menu" size={20} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconButton}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('Notifications')}
            >
              <Feather name="bell" size={20} color={colors.text} />
              <View style={styles.notificationDot} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.avatarWrap}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('Profile')}
            >
              <View style={styles.avatarAccent} />
              <Text style={styles.avatarText}>M</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Subject Filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.subjectScroll}>
          <View style={styles.subjectChips}>
            {SUBJECTS.map((subject) => {
              const active = selectedSubject === subject;
              return (
                <TouchableOpacity
                  key={subject}
                  style={[styles.chip, active && styles.chipActive]}
                  activeOpacity={0.85}
                  onPress={() => setSelectedSubject(subject)}
                >
                  <MaterialCommunityIcons
                    name={SUBJECT_ICONS[subject] as never}
                    size={16}
                    color={active ? colors.black : colors.textSoft}
                  />
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{subject}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {/* Overall Confidence Card */}
        <View style={[styles.confidenceCard, isNarrow && styles.confidenceCardNarrow]}>
          <View style={styles.confidenceLeft}>
            <Text style={styles.confidenceLabel}>Overall Prediction Confidence</Text>
            <Text style={styles.confidenceValue}>{data.overallConfidence}%</Text>
            <Text style={styles.confidenceDescription}>High chance of accurate predictions</Text>
            <View style={styles.confidenceDelta}>
              <Feather name="arrow-up" size={13} color={colors.limeDeep} />
              <Text style={styles.confidenceDeltaText}>{data.confidenceDelta}</Text>
            </View>
          </View>
          <View style={styles.confidenceRight}>
            <View style={styles.confidenceRingWrap}>
              <DonutChart
                size={90}
                strokeWidth={10}
                segments={[
                  { value: data.overallConfidence, color: colors.limeDeep },
                  { value: 100 - data.overallConfidence, color: '#ECECE8' },
                ]}
              />
              <View style={styles.confidenceRingCenter}>
                <MaterialCommunityIcons name="star-four-points" size={22} color={colors.limeDeep} />
              </View>
            </View>
            <Text style={styles.confidenceRingLabel}>High</Text>
            <Text style={styles.confidenceRingLabelSub}>Confidence</Text>
          </View>
        </View>

        {/* Most Likely Chapters */}
        <View style={styles.sectionHeaderInline}>
          <Text style={styles.sectionTitle}>Most Likely Chapters (High Probability)</Text>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setShowAllPredictions((prev) => !prev)}
          >
            <Text style={styles.linkText}>{showAllPredictions ? 'Show Less' : 'View All'}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.predictionsCard}>
          {visiblePredictions.map((item) => (
            <TouchableOpacity
              key={`${item.subject}-${item.chapter}`}
              style={[styles.predictionRow, isNarrow && styles.predictionRowNarrow]}
              activeOpacity={0.85}
              onPress={() => goToChapter(item.subject, item.chapter)}
            >
              <Text style={styles.predictionRank}>{String(item.rank).padStart(2, '0')}</Text>
              <View style={styles.predictionIconWrap}>
                <MaterialCommunityIcons name={item.icon as never} size={18} color={colors.text} />
              </View>
              <View style={[styles.predictionContent, isNarrow && styles.predictionContentNarrow]}>
                <View style={styles.predictionTitleRow}>
                  <Text style={styles.predictionTitle} numberOfLines={2} ellipsizeMode="tail">
                    {item.chapter}
                  </Text>
                  <View style={[styles.confidenceBadge, { backgroundColor: item.confidence === 'HIGH' ? '#E8F5A4' : '#FFF0D4' }]}>
                    <Text style={[styles.confidenceBadgeText, { color: item.confidence === 'HIGH' ? '#818A1B' : '#A67C3B' }]}>{item.confidence}</Text>
                  </View>
                </View>
                <Text style={styles.predictionMeta}>{item.subject} • {item.classLevel}</Text>
                <Text style={styles.predictionTrend}>
                  <MaterialCommunityIcons name="chart-bar" size={12} color={colors.textMuted} />{' '}{item.trend}
                </Text>
              </View>
              <View style={[styles.predictionProbWrap, isNarrow && styles.predictionProbWrapNarrow]}>
                <Text style={styles.predictionProb}>{item.probability}%</Text>
                <Text style={styles.predictionProbLabel}>Probability</Text>
                <View style={styles.predictionSparkline}>
                  <MiniSparkline values={item.sparkline} color={item.color} width={50} height={18} strokeWidth={1.8} />
                </View>
                <Text style={styles.predictionDelta}>{item.trendDelta}</Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Prediction Distribution */}
        <View style={styles.distributionSection}>
          <Text style={styles.sectionTitle}>Prediction Distribution</Text>
          <View style={[styles.distributionCard, isNarrow && styles.distributionCardNarrow]}>
            <View style={styles.distributionLeft}>
              <View style={styles.donutWrap}>
                <DonutChart
                  size={110}
                  strokeWidth={14}
                  segments={data.distribution.items.map((item) => ({
                    value: item.count,
                    color: item.color,
                  }))}
                />
                <View style={styles.donutCenter}>
                  <Text style={styles.donutCenterValue}>{data.distribution.total}</Text>
                  <Text style={styles.donutCenterLabel}>Chapters</Text>
                </View>
              </View>
              <View style={styles.distributionLegend}>
                {data.distribution.items.map((item) => (
                  <View key={item.label} style={styles.legendRow}>
                    <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                    <Text style={styles.legendLabel}>{item.label}</Text>
                    <Text style={styles.legendValue}>{item.count} ({item.percent}%)</Text>
                  </View>
                ))}
              </View>
            </View>
            <View style={styles.explainerCard}>
              <Text style={styles.explainerTitle}>{data.explainer.title}</Text>
              <Text style={styles.explainerDescription}>{data.explainer.description}</Text>
              <TouchableOpacity activeOpacity={0.85} style={styles.explainerCta} onPress={goToAnalytics}>
                <Text style={styles.explainerCtaText}>{data.explainer.cta}</Text>
                <Feather name="chevron-right" size={14} color={colors.textSoft} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* AI Recommendation */}
        <LinearGradient
          colors={['#E9F78C', '#D9F74A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.recommendCard, isNarrow && styles.recommendCardNarrow]}
        >
          <View style={styles.recommendIcon}>
            <MaterialCommunityIcons name="star-four-points" size={18} color={colors.lime} />
          </View>
          <View style={styles.recommendContent}>
            <Text style={styles.recommendTitle}>{data.recommendation.title}</Text>
            <Text style={styles.recommendDescription}>{data.recommendation.description}</Text>
          </View>
          <TouchableOpacity activeOpacity={0.9} style={styles.recommendCta} onPress={goToChat}>
            <Text style={styles.recommendCtaText}>{data.recommendation.cta}</Text>
            <Feather name="chevron-right" size={16} color={colors.lime} />
          </TouchableOpacity>
        </LinearGradient>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  loadingTitle: { marginTop: spacing.md, fontSize: typography.title, fontWeight: '700', color: colors.text },
  loadingText: { marginTop: spacing.sm, fontSize: typography.subtitle, color: colors.textMuted, textAlign: 'center' },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 130, gap: spacing.lg },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: spacing.sm },
  brandRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  screenTitle: { fontSize: 25, fontWeight: '800', color: colors.text },
  sparkle: { color: colors.limeDeep, fontSize: 14, lineHeight: 24, marginTop: 2 },
  screenSubtitle: { marginTop: 4, color: colors.textMuted, fontSize: typography.subtitle },
  headerActions: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  iconButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  notificationDot: { position: 'absolute', top: 11, right: 11, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.limeDeep, borderWidth: 2, borderColor: colors.surface },
  avatarWrap: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', ...shadow },
  avatarAccent: { position: 'absolute', right: -4, top: -4, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.lime },
  avatarText: { fontSize: 18, fontWeight: '800', color: colors.text },
  subjectScroll: { marginHorizontal: -spacing.lg },
  subjectChips: { flexDirection: 'row', gap: 10, paddingHorizontal: spacing.lg },
  chip: { backgroundColor: '#EFEFEA', borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipActive: { backgroundColor: colors.lime },
  chipText: { color: colors.textSoft, fontSize: typography.body, fontWeight: '600' },
  chipTextActive: { color: colors.black },
  confidenceCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, flexDirection: 'row', justifyContent: 'space-between', ...shadow },
  confidenceCardNarrow: { flexDirection: 'column', alignItems: 'flex-start', gap: 12 },
  confidenceLeft: { flex: 1 },
  confidenceLabel: { color: colors.textMuted, fontSize: typography.body },
  confidenceValue: { fontSize: 38, fontWeight: '800', color: colors.text, marginTop: 4 },
  confidenceDescription: { color: colors.textSoft, fontSize: typography.body, marginTop: 4 },
  confidenceDelta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  confidenceDeltaText: { color: colors.limeDeep, fontSize: typography.caption, fontWeight: '700' },
  confidenceRight: { alignItems: 'center' },
  confidenceRingWrap: { position: 'relative' },
  confidenceRingCenter: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' },
  confidenceRingLabel: { marginTop: 6, color: colors.text, fontSize: typography.subtitle, fontWeight: '800' },
  confidenceRingLabelSub: { color: colors.textMuted, fontSize: typography.caption },
  sectionHeaderInline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 6 },
  sectionTitle: { fontSize: typography.title, fontWeight: '800', color: colors.text },
  linkText: { color: colors.limeDeep, fontSize: typography.caption, fontWeight: '700' },
  predictionsCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow },
  predictionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F0F0ED', flexWrap: 'wrap', rowGap: 8 },
  predictionRowNarrow: { alignItems: 'flex-start' },
  predictionRank: { width: 24, color: colors.textMuted, fontSize: typography.subtitle, fontWeight: '800', textAlign: 'center' },
  predictionIconWrap: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#EAF2C8', alignItems: 'center', justifyContent: 'center' },
  predictionContent: { flex: 1, minWidth: 160, flexShrink: 1 },
  predictionContentNarrow: { minWidth: 0 },
  predictionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  predictionTitle: { flex: 1, color: colors.text, fontSize: typography.subtitle, fontWeight: '700', flexShrink: 1 },
  confidenceBadge: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 4 },
  confidenceBadgeText: { fontSize: 9, fontWeight: '800' },
  predictionMeta: { color: colors.textMuted, fontSize: typography.caption, marginTop: 2 },
  predictionTrend: { color: colors.textMuted, fontSize: typography.caption, marginTop: 2 },
  predictionProbWrap: { alignItems: 'flex-end', minWidth: 60 },
  predictionProbWrapNarrow: { width: '100%', alignItems: 'flex-start' },
  predictionProb: { fontSize: 20, fontWeight: '800', color: colors.text },
  predictionProbLabel: { color: colors.textMuted, fontSize: 9 },
  predictionSparkline: { marginTop: 4 },
  predictionDelta: { color: colors.limeDeep, fontSize: 10, fontWeight: '700', marginTop: 2 },
  distributionSection: { gap: 12 },
  distributionCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, flexDirection: 'row', gap: 16, ...shadow },
  distributionCardNarrow: { flexDirection: 'column' },
  distributionLeft: { flex: 1, alignItems: 'center' },
  donutWrap: { position: 'relative' },
  donutCenter: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' },
  donutCenterValue: { fontSize: 20, fontWeight: '800', color: colors.text },
  donutCenterLabel: { color: colors.textMuted, fontSize: 10 },
  distributionLegend: { marginTop: 12, gap: 6, width: '100%' },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { flex: 1, color: colors.textSoft, fontSize: typography.caption },
  legendValue: { color: colors.text, fontSize: typography.caption, fontWeight: '700' },
  explainerCard: { flex: 1, backgroundColor: '#FAFAF8', borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border },
  explainerTitle: { color: colors.text, fontSize: typography.subtitle, fontWeight: '800' },
  explainerDescription: { color: colors.textSoft, fontSize: typography.body, lineHeight: 18, marginTop: 8 },
  explainerCta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 12 },
  explainerCtaText: { color: colors.textSoft, fontSize: typography.body, fontWeight: '600' },
  recommendCard: { borderRadius: radius.lg, padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap', rowGap: 10, ...shadow },
  recommendCardNarrow: { flexDirection: 'column', alignItems: 'flex-start' },
  recommendIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center' },
  recommendContent: { flex: 1, minWidth: 180 },
  recommendTitle: { color: colors.text, fontSize: typography.subtitle, fontWeight: '800' },
  recommendDescription: { color: colors.text, fontSize: typography.body, lineHeight: 18, marginTop: 4 },
  recommendCta: { backgroundColor: colors.black, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  recommendCtaText: { color: colors.lime, fontSize: typography.body, fontWeight: '700' },
});
