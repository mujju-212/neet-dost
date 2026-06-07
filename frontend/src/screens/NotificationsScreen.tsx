import React, { useEffect, useState, useCallback } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import { getNotifications } from '../services/neetApi';
import type { NotificationItem } from '../types';

const READ_KEY = 'neetdost_read_notifs';

export function NotificationsScreen() {
  const navigation = useNavigation();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());

  const loadReadIds = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(READ_KEY);
      if (raw) setReadIds(new Set(JSON.parse(raw)));
    } catch {}
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getNotifications();
      setItems(data);
    } catch { setItems([]); }
    setLoading(false);
  }, []);

  useEffect(() => { loadReadIds(); fetchData(); }, [loadReadIds, fetchData]);

  const markRead = useCallback(async (id: string) => {
    const next = new Set(readIds);
    next.add(id);
    setReadIds(next);
    await AsyncStorage.setItem(READ_KEY, JSON.stringify([...next]));
  }, [readIds]);

  const markAllRead = useCallback(async () => {
    const next = new Set(items.map(i => i.id));
    setReadIds(next);
    await AsyncStorage.setItem(READ_KEY, JSON.stringify([...next]));
  }, [items]);

  const unreadCount = items.filter(i => !readIds.has(i.id)).length;

  const getIcon = (icon: string) => {
    const map: Record<string, string> = {
      'clock-alert-outline': 'clock-alert-outline',
      'trending-up': 'trending-up',
      'star-four-points-outline': 'star-four-points-outline',
    };
    return map[icon] || 'bell-outline';
  };

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.circBtn} onPress={() => navigation.goBack()}>
          <Feather name="arrow-left" size={20} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Notifications</Text>
          <Text style={s.sub}>{unreadCount > 0 ? `${unreadCount} new` : 'All caught up!'}</Text>
        </View>
        {unreadCount > 0 && (
          <TouchableOpacity style={s.circBtn} onPress={markAllRead}>
            <Feather name="check-circle" size={18} color={colors.limeDeep} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchData} tintColor={colors.limeDeep} />}
      >
        {/* Unread Section */}
        {items.filter(i => !readIds.has(i.id)).length > 0 && (
          <>
            <View style={s.secHead}>
              <Text style={s.secTitle}>New</Text>
              <TouchableOpacity onPress={markAllRead}>
                <Text style={s.link}>Mark all read</Text>
              </TouchableOpacity>
            </View>
            {items.filter(i => !readIds.has(i.id)).map(item => (
              <TouchableOpacity key={item.id} style={[s.card, s.cardUnread]} activeOpacity={0.85} onPress={() => markRead(item.id)}>
                <View style={[s.iconWrap, { backgroundColor: item.tone || '#F0F7D6' }]}>
                  <MaterialCommunityIcons name={getIcon(item.icon) as never} size={18} color={colors.text} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={s.cardTop}>
                    <Text style={s.cardTitle} numberOfLines={1}>{item.title}</Text>
                    <View style={s.dot} />
                  </View>
                  <Text style={s.cardDesc}>{item.description}</Text>
                  <Text style={s.cardTime}>{item.time}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </>
        )}

        {/* Read Section */}
        {items.filter(i => readIds.has(i.id)).length > 0 && (
          <>
            <View style={s.secHead}><Text style={s.secTitle}>Earlier</Text></View>
            {items.filter(i => readIds.has(i.id)).map(item => (
              <View key={item.id} style={s.card}>
                <View style={[s.iconWrap, { backgroundColor: item.tone || '#F0F7D6', opacity: 0.6 }]}>
                  <MaterialCommunityIcons name={getIcon(item.icon) as never} size={18} color={colors.textMuted} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.cardTitle, { color: colors.textMuted }]} numberOfLines={1}>{item.title}</Text>
                  <Text style={[s.cardDesc, { color: colors.textMuted }]}>{item.description}</Text>
                  <Text style={s.cardTime}>{item.time}</Text>
                </View>
              </View>
            ))}
          </>
        )}

        {/* Empty State */}
        {!loading && items.length === 0 && (
          <View style={s.emptyCard}>
            <MaterialCommunityIcons name="bell-check-outline" size={40} color={colors.textMuted} />
            <Text style={s.emptyTitle}>No notifications yet</Text>
            <Text style={s.emptyDesc}>Analytics-driven alerts will appear here when new trends, overdue chapters, or predictions are detected.</Text>
          </View>
        )}

        {/* All caught up */}
        {!loading && items.length > 0 && unreadCount === 0 && (
          <View style={s.caughtUp}>
            <MaterialCommunityIcons name="check-circle-outline" size={24} color={colors.limeDeep} />
            <Text style={s.caughtUpText}>You're all caught up! 🎉</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.lg, marginTop: spacing.sm, marginBottom: 4 },
  circBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  sub: { color: colors.textMuted, fontSize: 11 },
  content: { paddingHorizontal: spacing.lg, paddingBottom: 100, gap: 10 },
  secHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  secTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  link: { color: colors.limeDeep, fontSize: 11, fontWeight: '700' },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14, flexDirection: 'row', gap: 12, ...shadow },
  cardUnread: { borderLeftWidth: 3, borderLeftColor: colors.limeDeep },
  iconWrap: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { flex: 1, color: colors.text, fontSize: 13, fontWeight: '700' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.limeDeep },
  cardDesc: { marginTop: 3, color: colors.textSoft, fontSize: 12, lineHeight: 17 },
  cardTime: { marginTop: 4, color: colors.textMuted, fontSize: 9 },
  emptyCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 30, alignItems: 'center', gap: 10, ...shadow, marginTop: 20 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  emptyDesc: { fontSize: 12, color: colors.textMuted, textAlign: 'center', lineHeight: 18 },
  caughtUp: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 20 },
  caughtUpText: { fontSize: 13, color: colors.textSoft, fontWeight: '600' },
});
