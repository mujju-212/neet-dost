import React, { useEffect, useMemo, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute } from '@react-navigation/native';

import { DonutChart } from '../components/charts/DonutChart';
import { TrendLineChart } from '../components/charts/TrendLineChart';
import { getChapterDetail } from '../services/neetApi';
import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import type { ChapterDetailData, ChapterQuestionItem, ChapterTopicItem, SubjectFilter } from '../types';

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
    <TouchableOpacity style={[styles.filterPill, active && styles.filterPillActive]} onPress={onPress} activeOpacity={0.85}>
      <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function buildFilteredTopics(questions: ChapterQuestionItem[], years: number[]): ChapterTopicItem[] {
  const totalQuestions = questions.length || 1;
  const byTopic = new Map<string, ChapterQuestionItem[]>();

  questions.forEach((question) => {
    const key = question.topic || 'Unknown Topic';
    if (!byTopic.has(key)) byTopic.set(key, []);
    byTopic.get(key)!.push(question);
  });

  return Array.from(byTopic.entries())
    .map(([name, items]) => {
      const easyCount = items.filter((item) => item.difficulty === 'Easy').length;
      const mediumCount = items.filter((item) => item.difficulty === 'Medium').length;
      const hardCount = items.filter((item) => item.difficulty === 'Hard').length;
      const yearSet = new Set(items.map((item) => item.year).filter(Boolean));
      const sortedYears = Array.from(yearSet).sort((a, b) => a - b);
      const avgGap = sortedYears.length > 1
        ? `${(
            sortedYears
              .slice(1)
              .reduce((sum, year, index) => sum + (year - sortedYears[index]), 0) /
            (sortedYears.length - 1)
          ).toFixed(1)} yrs`
        : '—';

      return {
        name,
        questions: items.length,
        weightage: `${(Math.round((items.length / totalQuestions) * 1000) / 10).toFixed(1)}%`,
        accuracy: items.length ? Math.round((easyCount / items.length) * 100) : 0,
        easyCount,
        mediumCount,
        hardCount,
        yearsAppeared: sortedYears.length,
        lastAppeared: sortedYears.length ? sortedYears[sortedYears.length - 1] : null,
        avgGap,
        yearCounts: years.map((year) => items.filter((item) => item.year === year).length),
        gapTimeline: years.map((year) => yearSet.has(year)),
      };
    })
    .sort((a, b) => b.questions - a.questions || a.name.localeCompare(b.name));
}

function TopicQuestionCard({
  question,
  onPress,
}: {
  question: ChapterQuestionItem;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.questionCard} activeOpacity={0.85} onPress={onPress}>
      <View style={styles.questionCardTop}>
        <View style={styles.questionNumberBadge}>
          <Text style={styles.questionNumberBadgeText}>Q{question.questionNumber || 'PYQ'}</Text>
        </View>
        <Text style={styles.questionCardTopic} numberOfLines={2}>{question.topic}</Text>
        <Feather name="arrow-up-right" size={16} color={colors.textMuted} />
      </View>
      <View style={styles.questionCardHeader}>
        <View style={styles.questionMetaPill}>
          <Text style={styles.questionMetaPillText}>{question.year}</Text>
        </View>
        <View style={styles.questionMetaPill}>
          <Text style={styles.questionMetaPillText}>{question.classLevel}</Text>
        </View>
        <View style={styles.questionMetaPill}>
          <Text style={styles.questionMetaPillText}>{question.difficulty}</Text>
        </View>
        {question.setCode ? (
          <View style={styles.questionMetaPill}>
            <Text style={styles.questionMetaPillText}>Set {question.setCode}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.questionCardText} numberOfLines={3}>{question.questionText}</Text>
      {question.options.length > 0 && (
        <View style={styles.optionsWrap}>
          {question.options.map((option, index) => (
            <View key={`${question.id}-option-${index}`} style={styles.optionChip}>
              <Text style={styles.optionChipText} numberOfLines={1}>
                {String.fromCharCode(65 + index)}. {option}
              </Text>
            </View>
          ))}
        </View>
      )}
    </TouchableOpacity>
  );
}

export function ChapterDetailScreen({ navigation }: { navigation?: any }) {
  const [selectedTab, setSelectedTab] = useState('Overview');
  const [data, setData] = useState<ChapterDetailData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedClass, setSelectedClass] = useState<string>('All');
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [yearFrom, setYearFrom] = useState<number | null>(null);
  const [yearTo, setYearTo] = useState<number | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [topicSearch, setTopicSearch] = useState('');
  const [questionSearch, setQuestionSearch] = useState('');
  const route = useRoute();
  const { width } = useWindowDimensions();
  const isNarrow = width < 380;

  const params = route.params as { subject?: SubjectFilter; chapter?: string } | undefined;
  const subject = params?.subject ?? 'Biology';
  const chapter = params?.chapter ?? 'Molecular Basis of Inheritance';

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    getChapterDetail(subject, chapter)
      .then((payload) => {
        if (!isMounted) return;
        setData(payload);
        setSelectedClass('All');
        setSelectedYear(null);
        setYearFrom(null);
        setYearTo(null);
        setSelectedTopic(null);
        setTopicSearch('');
        setQuestionSearch('');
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
  }, [subject, chapter]);

  const visibleYears = useMemo(() => {
    if (!data) return [];
    return data.availableYears.filter((year) => {
      if (selectedYear !== null && year !== selectedYear) return false;
      if (yearFrom !== null && year < yearFrom) return false;
      if (yearTo !== null && year > yearTo) return false;
      return true;
    });
  }, [data, selectedYear, yearFrom, yearTo]);

  const baseFilteredQuestions = useMemo(() => {
    if (!data) return [];
    return data.questions.filter((question) => {
      if (selectedClass !== 'All' && question.classLevel !== selectedClass) return false;
      if (selectedYear !== null && question.year !== selectedYear) return false;
      if (yearFrom !== null && question.year < yearFrom) return false;
      if (yearTo !== null && question.year > yearTo) return false;
      return true;
    });
  }, [data, selectedClass, selectedYear, yearFrom, yearTo]);

  const topicCatalog = useMemo(() => buildFilteredTopics(baseFilteredQuestions, visibleYears), [baseFilteredQuestions, visibleYears]);

  const filteredTopics = useMemo(() => {
    const query = topicSearch.trim().toLowerCase();
    if (!query) return topicCatalog;
    return topicCatalog.filter((topic) => topic.name.toLowerCase().includes(query));
  }, [topicCatalog, topicSearch]);

  useEffect(() => {
    if (!selectedTopic) return;
    if (!topicCatalog.some((topic) => topic.name === selectedTopic)) {
      setSelectedTopic(null);
    }
  }, [topicCatalog, selectedTopic]);

  const selectedTopicData = useMemo(
    () => topicCatalog.find((topic) => topic.name === selectedTopic) ?? null,
    [topicCatalog, selectedTopic],
  );

  const visibleQuestions = useMemo(() => {
    const query = questionSearch.trim().toLowerCase();
    return baseFilteredQuestions.filter((question) => {
      if (selectedTopic && question.topic !== selectedTopic) return false;
      if (!query) return true;
      return [
        question.topic,
        question.questionText,
        question.classLevel,
        String(question.year),
      ].some((value) => value.toLowerCase().includes(query));
    });
  }, [baseFilteredQuestions, selectedTopic, questionSearch]);

  const selectedTopicQuestions = useMemo(() => {
    if (!selectedTopic) return [];
    return visibleQuestions.filter((question) => question.topic === selectedTopic);
  }, [visibleQuestions, selectedTopic]);

  const topicTrendLines = useMemo(
    () => filteredTopics.slice(0, 4).map((topic, index) => ({
      label: topic.name,
      color: index === 0 ? colors.limeDeep : index === 1 ? colors.violet : index === 2 ? colors.blue : colors.orange,
      values: topic.yearCounts,
    })),
    [filteredTopics],
  );

  const tabs = [
    { key: 'Overview', label: 'Overview', icon: 'view-grid-outline' },
    { key: 'Topics', label: `Topics (${filteredTopics.length})`, icon: 'tag-multiple-outline' },
    { key: 'Questions', label: `Questions (${visibleQuestions.length})`, icon: 'help-circle-outline' },
    { key: 'PYQs', label: `PYQs (${visibleQuestions.length})`, icon: 'book-open-page-variant-outline' },
    { key: 'Notes', label: 'Notes', icon: 'note-text-outline' },
  ];

  if (!data) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.loadingWrap}>
          <MaterialCommunityIcons name="cloud-off-outline" size={36} color={colors.textMuted} />
          <Text style={styles.loadingTitle}>Chapter data unavailable</Text>
          <Text style={styles.loadingText}>{isLoading ? 'Loading chapter details...' : 'Check backend connection.'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const renderFilterBlock = () => (
    <View style={styles.filterCard}>
      <Text style={styles.sectionTitle}>Filters</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
        <View style={styles.filterRow}>
          <FilterPill label="All Classes" active={selectedClass === 'All'} onPress={() => setSelectedClass('All')} />
          {data.availableClasses.map((classLevel) => (
            <FilterPill
              key={classLevel}
              label={classLevel}
              active={selectedClass === classLevel}
              onPress={() => setSelectedClass(classLevel)}
            />
          ))}
        </View>
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
        <View style={styles.filterRow}>
          <FilterPill label="All Years" active={selectedYear === null} onPress={() => setSelectedYear(null)} />
          {data.availableYears.map((year) => (
            <FilterPill
              key={`year-${year}`}
              label={String(year)}
              active={selectedYear === year}
              onPress={() => {
                const next = selectedYear === year ? null : year;
                setSelectedYear(next);
                if (next !== null) {
                  setYearFrom(null);
                  setYearTo(null);
                }
              }}
            />
          ))}
        </View>
      </ScrollView>
      <View style={styles.rangeWrap}>
        <View style={styles.rangeSection}>
          <Text style={styles.rangeLabel}>From</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.filterRowCompact}>
              <FilterPill label="Any" active={yearFrom === null} onPress={() => setYearFrom(null)} />
              {data.availableYears.map((year) => (
                <FilterPill
                  key={`from-${year}`}
                  label={String(year)}
                  active={yearFrom === year}
                  onPress={() => {
                    setSelectedYear(null);
                    setYearFrom(yearFrom === year ? null : year);
                    if (yearTo !== null && year > yearTo) setYearTo(year);
                  }}
                />
              ))}
            </View>
          </ScrollView>
        </View>
        <View style={styles.rangeSection}>
          <Text style={styles.rangeLabel}>To</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.filterRowCompact}>
              <FilterPill label="Any" active={yearTo === null} onPress={() => setYearTo(null)} />
              {data.availableYears.map((year) => (
                <FilterPill
                  key={`to-${year}`}
                  label={String(year)}
                  active={yearTo === year}
                  onPress={() => {
                    setSelectedYear(null);
                    setYearTo(yearTo === year ? null : year);
                    if (yearFrom !== null && year < yearFrom) setYearFrom(year);
                  }}
                />
              ))}
            </View>
          </ScrollView>
        </View>
      </View>
      <View style={styles.searchGroup}>
        <Text style={styles.rangeLabel}>{selectedTab === 'Topics' ? 'Search Topics' : 'Search Questions'}</Text>
        <View style={styles.searchBar}>
          <Feather name="search" size={16} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder={selectedTab === 'Topics' ? 'Find a topic...' : 'Search question text or topic...'}
            placeholderTextColor={colors.textMuted}
            value={selectedTab === 'Topics' ? topicSearch : questionSearch}
            onChangeText={selectedTab === 'Topics' ? setTopicSearch : setQuestionSearch}
          />
          {(selectedTab === 'Topics' ? topicSearch : questionSearch) ? (
            <TouchableOpacity onPress={() => (selectedTab === 'Topics' ? setTopicSearch('') : setQuestionSearch(''))}>
              <Feather name="x" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      <Text style={styles.rangeLabel}>Topic Filter</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.filterRowCompact}>
          <FilterPill label="All Topics" active={!selectedTopic} onPress={() => setSelectedTopic(null)} />
          {topicCatalog.map((topic) => (
            <FilterPill
              key={`topic-${topic.name}`}
              label={topic.name}
              active={selectedTopic === topic.name}
              onPress={() => setSelectedTopic(selectedTopic === topic.name ? null : topic.name)}
            />
          ))}
        </View>
      </ScrollView>
      <Text style={styles.filterSummary}>
        Showing {visibleQuestions.length} questions • {filteredTopics.length} topics
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={[styles.headerRow, isNarrow && styles.headerRowNarrow]}>
          <TouchableOpacity style={styles.backButton} activeOpacity={0.85} onPress={() => navigation?.goBack?.()}>
            <Feather name="arrow-left" size={20} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.screenTitle}>Chapter Detail</Text>
            <Text style={styles.screenSubtitle}>Stats • Topics • PYQs</Text>
          </View>
        </View>

        <View style={[styles.heroCard, isNarrow && styles.heroCardNarrow]}>
          <View style={styles.heroLeft}>
            <View style={styles.heroIconWrap}>
              <MaterialCommunityIcons name="dna" size={28} color={colors.text} />
            </View>
            <View style={styles.heroInfo}>
              <Text style={styles.heroTitle}>{data.chapter}</Text>
              <Text style={styles.heroMeta}>{data.subject} • {data.classLevel}</Text>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>{data.badge}</Text>
              </View>
            </View>
          </View>
          <View style={styles.masteryWrap}>
            <DonutChart
              size={70}
              strokeWidth={8}
              segments={[
                { value: data.mastery, color: colors.limeDeep },
                { value: 100 - data.mastery, color: '#ECECE8' },
              ]}
            />
            <View style={styles.masteryCenter}>
              <Text style={styles.masteryValue}>{data.mastery}%</Text>
            </View>
            <Text style={styles.masteryLabel}>Mastery</Text>
          </View>
        </View>

        <View style={[styles.quickStatsRow, isNarrow && styles.quickStatsRowNarrow]}>
          <View style={[styles.quickStat, isNarrow && styles.quickStatNarrow]}>
            <MaterialCommunityIcons name="help-circle-outline" size={18} color={colors.textSoft} />
            <Text style={styles.quickStatValue}>{data.totalQuestions}</Text>
            <Text style={styles.quickStatLabel}>Questions</Text>
          </View>
          <View style={[styles.quickStat, isNarrow && styles.quickStatNarrow]}>
            <MaterialCommunityIcons name="chart-line" size={18} color={colors.textSoft} />
            <Text style={styles.quickStatValue}>{data.avgPerYear}</Text>
            <Text style={styles.quickStatLabel}>Avg / Year</Text>
          </View>
          <View style={[styles.quickStat, isNarrow && styles.quickStatNarrow]}>
            <MaterialCommunityIcons name="percent" size={18} color={colors.textSoft} />
            <Text style={styles.quickStatValue}>{data.weightage}%</Text>
            <Text style={styles.quickStatLabel}>Weightage</Text>
          </View>
          <View style={[styles.quickStat, isNarrow && styles.quickStatNarrow]}>
            <MaterialCommunityIcons name="star-outline" size={18} color={colors.textSoft} />
            <Text style={styles.quickStatValue}>{data.importance}</Text>
            <Text style={styles.quickStatLabel}>Importance</Text>
          </View>
        </View>

        <View style={[styles.insightBar, isNarrow && styles.insightBarNarrow]}>
          <View style={styles.insightLeft}>
            <MaterialCommunityIcons name="auto-fix" size={18} color={colors.limeDeep} />
            <View style={styles.insightTextWrap}>
              <Text style={styles.insightTitle}>AI Insight</Text>
              <Text style={styles.insightDescription}>{data.aiInsight}</Text>
            </View>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll}>
          <View style={styles.tabBar}>
            {tabs.map((tab) => {
              const active = selectedTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[styles.tabItem, active && styles.tabItemActive]}
                  activeOpacity={0.85}
                  onPress={() => setSelectedTab(tab.key)}
                >
                  <MaterialCommunityIcons name={tab.icon as never} size={16} color={active ? colors.black : colors.textSoft} />
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {selectedTab === 'Overview' ? (
          <>
            <View style={styles.overviewCard}>
              <Text style={styles.sectionTitle}>Chapter Overview</Text>
              <Text style={styles.overviewText}>{data.overview}</Text>
            </View>

            <View style={[styles.metricsGrid, isNarrow && styles.metricsGridNarrow]}>
              {data.metrics.map((metric) => (
                <View key={metric.label} style={styles.metricCard}>
                  <MaterialCommunityIcons
                    name={metric.icon as never}
                    size={18}
                    color={metric.highlight ? colors.limeDeep : colors.textSoft}
                  />
                  <Text style={[styles.metricValue, metric.highlight && styles.metricValueHighlight]}>{metric.value}</Text>
                  <Text style={styles.metricLabel}>{metric.label}</Text>
                </View>
              ))}
            </View>

            <View style={styles.quickStatsCard}>
              <Text style={styles.sectionTitle}>Chapter Stats</Text>
              {data.quickStats.map((stat) => (
                <View key={stat.label} style={styles.quickStatRowDetail}>
                  <MaterialCommunityIcons name={stat.icon as never} size={16} color={colors.textSoft} />
                  <Text style={styles.quickStatRowLabel}>{stat.label}</Text>
                  <Text style={[styles.quickStatRowValue, stat.highlight && styles.metricValueHighlight]}>{stat.value}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {(selectedTab === 'Topics' || selectedTab === 'Questions' || selectedTab === 'PYQs') && renderFilterBlock()}

        {selectedTab === 'Topics' ? (
          <>
            <View style={styles.chartCard}>
              <Text style={styles.sectionTitle}>Topics vs Year</Text>
              {visibleYears.length > 0 && topicTrendLines.length > 0 ? (
                <TrendLineChart years={visibleYears} lines={topicTrendLines} chartWidth={Math.min(width - 64, 420)} />
              ) : (
                <Text style={styles.emptySubtle}>No topic trend data for this filter.</Text>
              )}
            </View>

            <View style={styles.chartCard}>
              <Text style={styles.sectionTitle}>Topic Gap Timeline</Text>
              {visibleYears.length > 0 && filteredTopics.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View>
                    <View style={styles.timelineHeaderRow}>
                      <Text style={styles.timelineTopicHeader}>Topic</Text>
                      {visibleYears.map((year) => (
                        <Text key={`timeline-year-${year}`} style={styles.timelineYearHeader}>{String(year).slice(-2)}</Text>
                      ))}
                    </View>
                    {filteredTopics.slice(0, 8).map((topic) => (
                      <View key={`timeline-${topic.name}`} style={styles.timelineRow}>
                        <Text style={styles.timelineTopicLabel} numberOfLines={1}>{topic.name}</Text>
                        {topic.gapTimeline.map((present, index) => (
                          <View
                            key={`${topic.name}-${visibleYears[index]}`}
                            style={[styles.timelineCell, present ? styles.timelineCellActive : styles.timelineCellInactive]}
                          />
                        ))}
                      </View>
                    ))}
                  </View>
                </ScrollView>
              ) : (
                <Text style={styles.emptySubtle}>No topic gap data for this filter.</Text>
              )}
            </View>

            <View style={styles.tableCard}>
              <View style={styles.tableHeaderRow}>
                <Text style={[styles.tableHeaderText, styles.topicColumn]}>Topic</Text>
                <Text style={styles.tableHeaderText}>Qs</Text>
                <Text style={styles.tableHeaderText}>Wtge</Text>
              </View>
              {filteredTopics.map((topic) => {
                const active = selectedTopic === topic.name;
                return (
                  <TouchableOpacity
                    key={topic.name}
                    style={[styles.tableRow, active && styles.tableRowActive]}
                    activeOpacity={0.85}
                    onPress={() => setSelectedTopic(active ? null : topic.name)}
                  >
                    <View style={styles.topicColumn}>
                      <Text style={styles.tableTopicName} numberOfLines={2}>{topic.name}</Text>
                      <Text style={styles.tableSubText}>
                        Easy {topic.easyCount} • Med {topic.mediumCount} • Hard {topic.hardCount}
                      </Text>
                    </View>
                    <Text style={styles.tableCellText}>{topic.questions}</Text>
                    <Text style={styles.tableCellText}>{topic.weightage}</Text>
                  </TouchableOpacity>
                );
              })}
              {filteredTopics.length === 0 && <Text style={styles.emptySubtle}>No topics found for this filter.</Text>}
            </View>

            {selectedTopicData && (
              <View style={styles.topicDetailCard}>
                <Text style={styles.sectionTitle}>{selectedTopicData.name}</Text>
                <View style={[styles.topicStatsRow, isNarrow && styles.topicStatsRowNarrow]}>
                  <View style={styles.topicStatChip}><Text style={styles.topicStatChipText}>Questions {selectedTopicData.questions}</Text></View>
                  <View style={styles.topicStatChip}><Text style={styles.topicStatChipText}>Weightage {selectedTopicData.weightage}</Text></View>
                  <View style={styles.topicStatChip}><Text style={styles.topicStatChipText}>Years {selectedTopicData.yearsAppeared}</Text></View>
                  <View style={styles.topicStatChip}><Text style={styles.topicStatChipText}>Avg Gap {selectedTopicData.avgGap}</Text></View>
                </View>
                <Text style={styles.subSectionTitle}>Questions asked on this topic</Text>
                <TouchableOpacity
                  style={styles.topicActionButton}
                  activeOpacity={0.85}
                  onPress={() => setSelectedTab('Questions')}
                >
                  <Text style={styles.topicActionButtonText}>View filtered questions</Text>
                  <Feather name="arrow-right" size={14} color={colors.black} />
                </TouchableOpacity>
                {selectedTopicQuestions.map((question) => (
                  <TopicQuestionCard
                    key={question.id}
                    question={question}
                    onPress={() => navigation?.navigate?.('QuestionDetail', {
                      questionId: question.id,
                      subject: data.subject as SubjectFilter,
                      chapter: data.chapter,
                      questionIds: selectedTopicQuestions.map((item) => item.id).filter(Boolean),
                      currentIndex: selectedTopicQuestions.findIndex((item) => item.id === question.id),
                    } as never)}
                  />
                ))}
              </View>
            )}
          </>
        ) : null}

        {selectedTab === 'Questions' ? (
          <View style={styles.tableCard}>
            <Text style={styles.sectionTitle}>Question List</Text>
            {visibleQuestions.map((question, index) => (
              <TouchableOpacity
                key={question.id || index}
                style={styles.simpleQuestionRow}
                activeOpacity={0.85}
                onPress={() => navigation?.navigate?.('QuestionDetail', {
                  questionId: question.id,
                  subject: data.subject as SubjectFilter,
                  chapter: data.chapter,
                  questionIds: visibleQuestions.map((item) => item.id).filter(Boolean),
                  currentIndex: index,
                } as never)}
              >
                <Text style={styles.simpleQuestionIndex}>{String(index + 1).padStart(2, '0')}</Text>
                <View style={styles.simpleQuestionBody}>
                  <Text style={styles.simpleQuestionText} numberOfLines={2}>{question.questionText}</Text>
                  <Text style={styles.tableSubText}>{question.year} • {question.classLevel} • {question.topic}</Text>
                </View>
                <Feather name="chevron-right" size={14} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
            {visibleQuestions.length === 0 && <Text style={styles.emptySubtle}>No questions found for this filter.</Text>}
          </View>
        ) : null}

        {selectedTab === 'PYQs' ? (
          <View style={styles.tableCard}>
            <Text style={styles.sectionTitle}>PYQ Cards</Text>
            {visibleQuestions.map((question) => (
              <TopicQuestionCard
                key={`pyq-${question.id}`}
                question={question}
                onPress={() => navigation?.navigate?.('QuestionDetail', {
                  questionId: question.id,
                  subject: data.subject as SubjectFilter,
                  chapter: data.chapter,
                  questionIds: visibleQuestions.map((item) => item.id).filter(Boolean),
                  currentIndex: visibleQuestions.findIndex((item) => item.id === question.id),
                } as never)}
              />
            ))}
            {visibleQuestions.length === 0 && <Text style={styles.emptySubtle}>No PYQs found for this filter.</Text>}
          </View>
        ) : null}

        {selectedTab === 'Notes' ? (
          <View style={styles.placeholderTab}>
            <MaterialCommunityIcons name="note-text-outline" size={48} color={colors.textMuted} />
            <Text style={styles.placeholderText}>Notes coming soon</Text>
          </View>
        ) : null}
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
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: spacing.sm },
  headerRowNarrow: { alignItems: 'flex-start' },
  backButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  headerCenter: { flex: 1 },
  screenTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  screenSubtitle: { color: colors.textMuted, fontSize: typography.caption },
  heroCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', ...shadow },
  heroCardNarrow: { flexDirection: 'column', alignItems: 'flex-start', gap: 12 },
  heroLeft: { flex: 1, flexDirection: 'row', gap: 12, alignItems: 'center' },
  heroIconWrap: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#E8F5A4', alignItems: 'center', justifyContent: 'center' },
  heroInfo: { flex: 1 },
  heroTitle: { fontSize: typography.title, fontWeight: '800', color: colors.text },
  heroMeta: { color: colors.textMuted, fontSize: typography.body, marginTop: 2 },
  heroBadge: { alignSelf: 'flex-start', backgroundColor: '#E8F5A4', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, marginTop: 6 },
  heroBadgeText: { color: '#818A1B', fontSize: 10, fontWeight: '800' },
  masteryWrap: { alignItems: 'center', position: 'relative' },
  masteryCenter: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 18, justifyContent: 'center', alignItems: 'center' },
  masteryValue: { fontSize: 16, fontWeight: '800', color: colors.text },
  masteryLabel: { marginTop: 4, fontSize: typography.caption, color: colors.textMuted },
  quickStatsRow: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow },
  quickStatsRowNarrow: { flexWrap: 'wrap', rowGap: 12 },
  quickStat: { flex: 1, alignItems: 'center', gap: 4 },
  quickStatNarrow: { minWidth: '50%' },
  quickStatValue: { fontSize: typography.subtitle, fontWeight: '800', color: colors.text },
  quickStatLabel: { fontSize: 9, color: colors.textMuted, textAlign: 'center' },
  insightBar: { backgroundColor: '#F0F7D6', borderRadius: radius.lg, padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 10 },
  insightBarNarrow: { flexWrap: 'wrap' },
  insightLeft: { flex: 1, flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  insightTextWrap: { flex: 1 },
  insightTitle: { fontSize: typography.body, fontWeight: '800', color: colors.text },
  insightDescription: { color: colors.textSoft, fontSize: typography.body, lineHeight: 18, marginTop: 2 },
  tabScroll: { marginHorizontal: -spacing.lg },
  tabBar: { flexDirection: 'row', gap: 6, paddingHorizontal: spacing.lg },
  tabItem: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#EFEFEA', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 10 },
  tabItemActive: { backgroundColor: colors.lime },
  tabText: { color: colors.textSoft, fontSize: typography.body, fontWeight: '600' },
  tabTextActive: { color: colors.black },
  sectionTitle: { fontSize: typography.subtitle, fontWeight: '800', color: colors.text },
  subSectionTitle: { fontSize: typography.body, fontWeight: '800', color: colors.text, marginTop: 14, marginBottom: 8 },
  overviewCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow },
  overviewText: { marginTop: 8, color: colors.textSoft, fontSize: typography.body, lineHeight: 19 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metricsGridNarrow: { flexDirection: 'row' },
  metricCard: { width: '48%', backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, gap: 6, ...shadow },
  metricValue: { fontSize: 18, fontWeight: '800', color: colors.text },
  metricValueHighlight: { color: colors.limeDeep },
  metricLabel: { fontSize: typography.caption, color: colors.textMuted },
  quickStatsCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, gap: 10, ...shadow },
  quickStatRowDetail: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  quickStatRowLabel: { flex: 1, color: colors.textSoft, fontSize: typography.caption },
  quickStatRowValue: { color: colors.text, fontSize: typography.caption, fontWeight: '800' },
  filterCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, gap: 10, ...shadow },
  filterScroll: { marginHorizontal: -spacing.md },
  filterRow: { flexDirection: 'row', gap: 8, paddingHorizontal: spacing.md },
  filterRowCompact: { flexDirection: 'row', gap: 8, paddingRight: spacing.md },
  filterPill: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  filterPillActive: { backgroundColor: colors.lime },
  filterPillText: { fontSize: 12, fontWeight: '700', color: colors.textSoft },
  filterPillTextActive: { color: colors.black },
  rangeWrap: { gap: 8 },
  rangeSection: { gap: 6 },
  rangeLabel: { fontSize: typography.caption, color: colors.textMuted, fontWeight: '700' },
  searchGroup: { gap: 6 },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, paddingHorizontal: 12, height: 44 },
  searchInput: { flex: 1, color: colors.text, fontSize: typography.body },
  filterSummary: { fontSize: typography.caption, color: colors.textSoft, fontWeight: '700' },
  chartCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow },
  emptySubtle: { marginTop: 8, color: colors.textMuted, fontSize: typography.body },
  timelineHeaderRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12, marginBottom: 6 },
  timelineTopicHeader: { width: 140, fontSize: 10, color: colors.textMuted, fontWeight: '800' },
  timelineYearHeader: { width: 22, textAlign: 'center', fontSize: 10, color: colors.textMuted, fontWeight: '700' },
  timelineRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  timelineTopicLabel: { width: 140, color: colors.text, fontSize: 11, fontWeight: '600' },
  timelineCell: { width: 14, height: 14, borderRadius: 4, marginHorizontal: 4 },
  timelineCellActive: { backgroundColor: colors.limeDeep },
  timelineCellInactive: { backgroundColor: '#ECECE8' },
  tableCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, gap: 10, ...shadow },
  tableHeaderRow: { flexDirection: 'row', alignItems: 'center', paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.border },
  tableHeaderText: { width: 56, textAlign: 'center', fontSize: 11, color: colors.textMuted, fontWeight: '800' },
  topicColumn: { flex: 1, marginRight: 8 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F0F0ED' },
  tableRowActive: { backgroundColor: '#F8FBEA', borderRadius: radius.md },
  tableTopicName: { color: colors.text, fontSize: typography.body, fontWeight: '700' },
  tableSubText: { color: colors.textMuted, fontSize: 10, marginTop: 2 },
  tableCellText: { width: 56, textAlign: 'center', color: colors.text, fontSize: typography.body, fontWeight: '700' },
  topicDetailCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow },
  topicStatsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  topicStatsRowNarrow: { flexDirection: 'row' },
  topicStatChip: { backgroundColor: '#F5F5F1', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8 },
  topicStatChipText: { color: colors.textSoft, fontSize: 11, fontWeight: '700' },
  topicActionButton: { marginTop: 10, marginBottom: 2, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.lime, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 },
  topicActionButtonText: { color: colors.black, fontSize: typography.caption, fontWeight: '800' },
  questionCard: { marginTop: 10, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, backgroundColor: colors.surfaceMuted, gap: 10 },
  questionCardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  questionNumberBadge: { backgroundColor: '#EEF8C7', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6 },
  questionNumberBadgeText: { color: colors.text, fontSize: 10, fontWeight: '800' },
  questionCardHeader: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  questionMetaPill: { backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  questionMetaPillText: { color: colors.textSoft, fontSize: 10, fontWeight: '700' },
  questionCardTopic: { flex: 1, color: colors.text, fontSize: typography.body, fontWeight: '800' },
  questionCardText: { color: colors.text, fontSize: typography.body, lineHeight: 19 },
  optionsWrap: { marginTop: 2, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionChip: { width: '48%', backgroundColor: colors.surface, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 8 },
  optionChipText: { color: colors.textSoft, fontSize: 11 },
  simpleQuestionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  simpleQuestionIndex: { width: 28, color: colors.textMuted, fontSize: typography.subtitle, fontWeight: '800', textAlign: 'center' },
  simpleQuestionBody: { flex: 1 },
  simpleQuestionText: { color: colors.text, fontSize: typography.body, lineHeight: 18 },
  placeholderTab: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 40, alignItems: 'center', justifyContent: 'center', gap: 12, ...shadow },
  placeholderText: { color: colors.textMuted, fontSize: typography.subtitle },
});
