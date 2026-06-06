import React, { useEffect, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';

import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import { getNotifications } from '../services/neetApi';
import type { NotificationItem } from '../types';

export function NotificationsScreen() {
  const navigation = useNavigation();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    getNotifications()
      .then((data) => {
        if (isMounted) {
          setItems(data);
        }
      })
      .catch(() => {
        if (isMounted) {
          setItems([]);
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

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.85}
            onPress={() => navigation.goBack()}
          >
            <Feather name="arrow-left" size={20} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.screenTitle}>Notifications</Text>
            <Text style={styles.screenSubtitle}>Stay updated with NEET insights</Text>
          </View>
          <TouchableOpacity style={styles.iconButton} activeOpacity={0.85}>
            <Feather name="check" size={18} color={colors.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>New</Text>
          <TouchableOpacity activeOpacity={0.85}>
            <Text style={styles.linkText}>Mark all read</Text>
          </TouchableOpacity>
        </View>

        {items.length === 0 && !isLoading ? (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="bell-off-outline" size={32} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No notifications yet</Text>
            <Text style={styles.emptyText}>Check back after analytics refresh.</Text>
          </View>
        ) : null}

        {items.map((item) => (
          <View key={item.id} style={[styles.card, item.unread && styles.cardUnread]}>
            <View style={[styles.iconWrap, { backgroundColor: item.tone }]}>
              <MaterialCommunityIcons name={item.icon as never} size={18} color={colors.text} />
            </View>
            <View style={styles.cardBody}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                {item.unread ? <View style={styles.unreadDot} /> : null}
              </View>
              <Text style={styles.cardDescription}>{item.description}</Text>
              <Text style={styles.cardTime}>{item.time}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.lg, paddingBottom: 130, gap: spacing.md },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: spacing.sm },
  backButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  headerCenter: { flex: 1 },
  screenTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  screenSubtitle: { color: colors.textMuted, fontSize: typography.caption },
  iconButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  sectionHeader: { marginTop: spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: typography.title, fontWeight: '800', color: colors.text },
  linkText: { color: colors.limeDeep, fontSize: typography.caption, fontWeight: '700' },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, flexDirection: 'row', gap: 12, ...shadow },
  cardUnread: { borderWidth: 1, borderColor: '#D8EE7B' },
  iconWrap: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  cardBody: { flex: 1 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { flex: 1, color: colors.text, fontSize: typography.subtitle, fontWeight: '700' },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.limeDeep },
  cardDescription: { marginTop: 4, color: colors.textSoft, fontSize: typography.body, lineHeight: 18 },
  cardTime: { marginTop: 6, color: colors.textMuted, fontSize: 10 },
  emptyCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, alignItems: 'center', gap: 8, ...shadow },
  emptyTitle: { fontSize: typography.subtitle, fontWeight: '700', color: colors.text },
  emptyText: { fontSize: typography.body, color: colors.textMuted, textAlign: 'center' },
});
