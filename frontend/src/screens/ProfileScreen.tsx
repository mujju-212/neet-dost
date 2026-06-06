import React, { useEffect, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';

import { getProfileData } from '../services/neetApi';
import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import type { ProfileData } from '../types';

const SETTINGS = [
  { key: 'Account', icon: 'account-circle-outline', meta: 'Name, phone, email' },
  { key: 'Study Plan', icon: 'calendar-check-outline', meta: 'Personalized schedule' },
  { key: 'Notifications', icon: 'bell-outline', meta: 'Alerts and reminders' },
  { key: 'Data Export', icon: 'download', meta: 'CSV and reports' },
  { key: 'Help & Support', icon: 'help-circle-outline', meta: 'FAQs and contact' },
];

export function ProfileScreen() {
  const navigation = useNavigation();
  const [profile, setProfile] = useState<ProfileData['profile']>({
    name: 'Student',
    examYear: 2026,
    classLevel: 'Class 12',
    goal: '650+',
  });
  const [stats, setStats] = useState<ProfileData['stats']>([]);

  useEffect(() => {
    let isMounted = true;
    getProfileData()
      .then((data) => {
        if (isMounted) {
          setProfile(data.profile);
          setStats(data.stats);
        }
      })
      .catch(() => undefined);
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
            <Text style={styles.screenTitle}>Profile</Text>
            <Text style={styles.screenSubtitle}>Your study dashboard</Text>
          </View>
          <TouchableOpacity style={styles.iconButton} activeOpacity={0.85}>
            <Feather name="settings" size={18} color={colors.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.profileCard}>
          <View style={styles.avatarWrap}>
            <View style={styles.avatarAccent} />
            <Text style={styles.avatarText}>M</Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{profile.name}</Text>
            <Text style={styles.profileMeta}>NEET {profile.examYear} • {profile.classLevel}</Text>
            <View style={styles.profileBadge}>
              <Text style={styles.profileBadgeText}>Goal: {profile.goal}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.editButton} activeOpacity={0.85}>
            <Feather name="edit-2" size={16} color={colors.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.statsGrid}>
          {stats.map((stat) => (
            <View key={stat.label} style={styles.statCard}>
              <MaterialCommunityIcons name={stat.icon as never} size={18} color={colors.textSoft} />
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Settings</Text>
          <TouchableOpacity activeOpacity={0.85}>
            <Text style={styles.linkText}>View all</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.settingsCard}>
          {SETTINGS.map((item) => (
            <TouchableOpacity key={item.key} style={styles.settingRow} activeOpacity={0.85}>
              <View style={styles.settingIconWrap}>
                <MaterialCommunityIcons name={item.icon as never} size={18} color={colors.text} />
              </View>
              <View style={styles.settingInfo}>
                <Text style={styles.settingTitle}>{item.key}</Text>
                <Text style={styles.settingMeta}>{item.meta}</Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.actionButton} activeOpacity={0.85}>
            <Feather name="log-out" size={18} color={colors.text} />
            <Text style={styles.actionText}>Log out</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.primaryButton} activeOpacity={0.85}>
            <MaterialCommunityIcons name="calendar-check-outline" size={18} color={colors.lime} />
            <Text style={styles.primaryButtonText}>Start daily plan</Text>
          </TouchableOpacity>
        </View>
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
  profileCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 12, ...shadow },
  avatarWrap: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#EEF8C7', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarAccent: { position: 'absolute', right: -6, top: -6, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.lime },
  avatarText: { fontSize: 22, fontWeight: '800', color: colors.text },
  profileInfo: { flex: 1 },
  profileName: { fontSize: typography.title, fontWeight: '800', color: colors.text },
  profileMeta: { marginTop: 4, color: colors.textMuted, fontSize: typography.body },
  profileBadge: { marginTop: 8, alignSelf: 'flex-start', backgroundColor: '#E8F5A4', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  profileBadgeText: { color: '#818A1B', fontSize: 10, fontWeight: '800' },
  editButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  statCard: { width: '48%', backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, gap: 6, ...shadow },
  statValue: { fontSize: typography.title, fontWeight: '800', color: colors.text },
  statLabel: { fontSize: typography.caption, color: colors.textMuted },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: typography.title, fontWeight: '800', color: colors.text },
  linkText: { color: colors.limeDeep, fontSize: typography.caption, fontWeight: '700' },
  settingsCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  settingIconWrap: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#F0F7D6', alignItems: 'center', justifyContent: 'center' },
  settingInfo: { flex: 1 },
  settingTitle: { color: colors.text, fontSize: typography.subtitle, fontWeight: '700' },
  settingMeta: { color: colors.textMuted, fontSize: typography.caption, marginTop: 2 },
  actionRow: { flexDirection: 'row', gap: 12 },
  actionButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.surface, borderRadius: radius.pill, paddingVertical: 14, borderWidth: 1, borderColor: colors.border },
  actionText: { color: colors.text, fontSize: typography.body, fontWeight: '700' },
  primaryButton: { flex: 1.2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.black, borderRadius: radius.pill, paddingVertical: 14 },
  primaryButtonText: { color: colors.lime, fontSize: typography.body, fontWeight: '700' },
});
