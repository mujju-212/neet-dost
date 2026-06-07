import React, { useEffect, useState, useCallback } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  Alert, ScrollView, StyleSheet, Switch, Text,
  TextInput, TouchableOpacity, View, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { getProfileData, updateProfileData } from '../services/neetApi';
import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import type { ProfileData } from '../types';

const STORE = {
  profile: 'neetdost_profile',
  plan: 'neetdost_daily_plan',
  prefs: 'neetdost_prefs',
};

type Prefs = { darkMode: boolean; dailyReminder: boolean; weeklyReport: boolean; soundEffects: boolean };
const DEFAULT_PREFS: Prefs = { darkMode: false, dailyReminder: true, weeklyReport: true, soundEffects: false };

const QUICK_PLANS = [
  'Complete 50 Biology MCQs',
  'Revise Organic Chemistry reactions',
  'Solve 3 full-length Physics problems',
  'Read NCERT — Human Reproduction chapter',
  'Practice 20 Inorganic Chemistry questions',
];

export function ProfileScreen() {
  const navigation = useNavigation();
  const [profile, setProfile] = useState<ProfileData['profile']>({ name: 'Student', examYear: 2026, classLevel: 'Class 12', goal: '650+' });
  const [stats, setStats] = useState<ProfileData['stats']>([]);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [dailyPlan, setDailyPlan] = useState('Complete 50 Biology MCQs');

  // Modal visibility
  const [editModal, setEditModal] = useState(false);
  const [planModal, setPlanModal] = useState(false);
  const [settingsModal, setSettingsModal] = useState(false);

  // Edit form
  const [fn, setFn] = useState('');
  const [fy, setFy] = useState('');
  const [fc, setFc] = useState('');
  const [fg, setFg] = useState('');
  const [planInput, setPlanInput] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await getProfileData();
      setProfile(data.profile);
      setStats(data.stats);
    } catch {}
    try {
      const raw = await AsyncStorage.getItem(STORE.plan);
      if (raw) setDailyPlan(raw);
      const pRaw = await AsyncStorage.getItem(STORE.prefs);
      if (pRaw) setPrefs(JSON.parse(pRaw));
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);

  const saveProfile = async () => {
    const u = { name: fn || 'Student', examYear: parseInt(fy) || 2026, classLevel: fc || 'Class 12', goal: fg || '650+' };
    await updateProfileData(u);
    setProfile(u);
    setEditModal(false);
    Alert.alert('✅ Saved', 'Profile updated successfully!');
  };

  const savePlan = async () => {
    const v = planInput.trim() || dailyPlan;
    await AsyncStorage.setItem(STORE.plan, v);
    setDailyPlan(v);
    setPlanModal(false);
  };

  const togglePref = async (key: keyof Prefs) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    await AsyncStorage.setItem(STORE.prefs, JSON.stringify(next));
  };

  const openEdit = () => { setFn(profile.name); setFy(String(profile.examYear)); setFc(profile.classLevel); setFg(profile.goal); setEditModal(true); };

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity style={s.circBtn} onPress={() => navigation.goBack()}><Feather name="arrow-left" size={20} color={colors.text} /></TouchableOpacity>
          <View style={{ flex: 1 }}><Text style={s.title}>Profile</Text><Text style={s.sub}>Your study dashboard</Text></View>
          <TouchableOpacity style={s.circBtn} onPress={() => setSettingsModal(true)}><Feather name="settings" size={18} color={colors.text} /></TouchableOpacity>
        </View>

        {/* Profile Card */}
        <View style={s.profileCard}>
          <View style={s.avatar}><View style={s.avatarDot} /><Text style={s.avatarLetter}>{profile.name.charAt(0).toUpperCase()}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={s.profileName}>{profile.name}</Text>
            <Text style={s.profileMeta}>NEET {profile.examYear} • {profile.classLevel}</Text>
            <View style={s.goalBadge}><Text style={s.goalText}>🎯 Goal: {profile.goal}</Text></View>
          </View>
          <TouchableOpacity style={s.editBtn} onPress={openEdit}><Feather name="edit-2" size={16} color={colors.text} /></TouchableOpacity>
        </View>

        {/* Stats */}
        <View style={s.statsRow}>
          {stats.map(st => (
            <View key={st.label} style={s.statCard}>
              <MaterialCommunityIcons name={st.icon as never} size={18} color={colors.limeDeep} />
              <Text style={s.statVal}>{st.value}</Text>
              <Text style={s.statLbl}>{st.label}</Text>
            </View>
          ))}
        </View>

        {/* Daily Plan */}
        <View style={s.secHead}><Text style={s.secTitle}>Today's Plan</Text>
          <TouchableOpacity onPress={() => { setPlanInput(dailyPlan); setPlanModal(true); }}><Text style={s.link}>Edit</Text></TouchableOpacity>
        </View>
        <View style={s.planCard}>
          <MaterialCommunityIcons name="bullseye-arrow" size={22} color={colors.limeDeep} />
          <View style={{ flex: 1 }}>
            <Text style={s.planLabel}>CURRENT OBJECTIVE</Text>
            <Text style={s.planText}>{dailyPlan}</Text>
          </View>
        </View>

        {/* Settings Section */}
        <View style={s.secHead}><Text style={s.secTitle}>Quick Settings</Text></View>
        <View style={s.settingsCard}>
          {([
            { key: 'dailyReminder' as const, icon: 'bell-ring-outline', label: 'Daily Reminder', desc: 'Get study reminders' },
            { key: 'weeklyReport' as const, icon: 'chart-box-outline', label: 'Weekly Report', desc: 'Progress summary' },
            { key: 'soundEffects' as const, icon: 'volume-high', label: 'Sound Effects', desc: 'In-app sounds' },
          ]).map(item => (
            <View key={item.key} style={s.settingRow}>
              <View style={s.settingIcon}><MaterialCommunityIcons name={item.icon as never} size={18} color={colors.text} /></View>
              <View style={{ flex: 1 }}><Text style={s.settingLabel}>{item.label}</Text><Text style={s.settingDesc}>{item.desc}</Text></View>
              <Switch value={prefs[item.key]} onValueChange={() => togglePref(item.key)}
                trackColor={{ false: '#DDD', true: colors.lime }} thumbColor={prefs[item.key] ? colors.limeDeep : '#FFF'} />
            </View>
          ))}
        </View>

        {/* Actions */}
        <View style={s.actRow}>
          <TouchableOpacity style={s.outlineBtn} onPress={() => Alert.alert('Log Out', 'Are you sure?', [{ text: 'Cancel' }, { text: 'Log Out', style: 'destructive' }])}>
            <Feather name="log-out" size={16} color={colors.red} /><Text style={[s.outlineTxt, { color: colors.red }]}>Log Out</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.fillBtn} onPress={() => { setPlanInput(dailyPlan); setPlanModal(true); }}>
            <MaterialCommunityIcons name="calendar-edit" size={16} color={colors.lime} /><Text style={s.fillTxt}>Manage Plan</Text>
          </TouchableOpacity>
        </View>

        <Text style={s.version}>NEET Dost v2.0 • Made with 💚</Text>
      </ScrollView>

      {/* ── Edit Profile Modal ── */}
      <Modal visible={editModal} transparent animationType="slide" onRequestClose={() => setEditModal(false)}>
        <View style={s.modalBg}><View style={s.modalCard}>
          <View style={s.modalHead}><Text style={s.modalTitle}>Edit Profile</Text><TouchableOpacity onPress={() => setEditModal(false)}><Feather name="x" size={22} color={colors.text} /></TouchableOpacity></View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={s.fldLbl}>Name</Text>
            <TextInput style={s.fld} value={fn} onChangeText={setFn} placeholder="Your name" placeholderTextColor={colors.textMuted} />
            <Text style={s.fldLbl}>Exam Year</Text>
            <View style={s.chipRow}>{[2025, 2026, 2027].map(y => (
              <TouchableOpacity key={y} style={[s.chip, fy === String(y) && s.chipActive]} onPress={() => setFy(String(y))}>
                <Text style={[s.chipTxt, fy === String(y) && s.chipTxtActive]}>{y}</Text>
              </TouchableOpacity>
            ))}</View>
            <Text style={s.fldLbl}>Class Level</Text>
            <View style={s.chipRow}>{['Class 11', 'Class 12', 'Dropper'].map(c => (
              <TouchableOpacity key={c} style={[s.chip, fc === c && s.chipActive]} onPress={() => setFc(c)}>
                <Text style={[s.chipTxt, fc === c && s.chipTxtActive]}>{c}</Text>
              </TouchableOpacity>
            ))}</View>
            <Text style={s.fldLbl}>Target Score</Text>
            <View style={s.chipRow}>{['600+', '650+', '680+', '700+'].map(g => (
              <TouchableOpacity key={g} style={[s.chip, fg === g && s.chipActive]} onPress={() => setFg(g)}>
                <Text style={[s.chipTxt, fg === g && s.chipTxtActive]}>{g}</Text>
              </TouchableOpacity>
            ))}</View>
            <TouchableOpacity style={[s.fillBtn, { marginTop: 20 }]} onPress={saveProfile}>
              <Text style={s.fillTxt}>Save Profile</Text>
            </TouchableOpacity>
          </ScrollView>
        </View></View>
      </Modal>

      {/* ── Daily Plan Modal ── */}
      <Modal visible={planModal} transparent animationType="slide" onRequestClose={() => setPlanModal(false)}>
        <View style={s.modalBg}><View style={s.modalCard}>
          <View style={s.modalHead}><Text style={s.modalTitle}>Daily Plan</Text><TouchableOpacity onPress={() => setPlanModal(false)}><Feather name="x" size={22} color={colors.text} /></TouchableOpacity></View>
          <View style={s.tipBox}><Text style={s.tipText}>💡 Setting a specific goal increases study completion by 40%!</Text></View>
          <Text style={s.fldLbl}>Quick Select</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {QUICK_PLANS.map(p => (
              <TouchableOpacity key={p} style={[s.qPlan, planInput === p && { borderColor: colors.limeDeep, backgroundColor: '#F0F7D6' }]}
                onPress={() => setPlanInput(p)}><Text style={s.qPlanTxt}>{p}</Text></TouchableOpacity>
            ))}
          </ScrollView>
          <Text style={s.fldLbl}>Or write your own</Text>
          <TextInput style={[s.fld, { height: 80, textAlignVertical: 'top' }]} multiline value={planInput}
            onChangeText={setPlanInput} placeholder="e.g. Revise Kinematics + solve 30 MCQs" placeholderTextColor={colors.textMuted} />
          <TouchableOpacity style={[s.fillBtn, { marginTop: 16 }]} onPress={savePlan}><Text style={s.fillTxt}>Save Plan</Text></TouchableOpacity>
        </View></View>
      </Modal>

      {/* ── Settings Modal ── */}
      <Modal visible={settingsModal} transparent animationType="slide" onRequestClose={() => setSettingsModal(false)}>
        <View style={s.modalBg}><View style={s.modalCard}>
          <View style={s.modalHead}><Text style={s.modalTitle}>Settings</Text><TouchableOpacity onPress={() => setSettingsModal(false)}><Feather name="x" size={22} color={colors.text} /></TouchableOpacity></View>
          <ScrollView showsVerticalScrollIndicator={false}>
            {([
              { icon: 'account-circle-outline', label: 'Edit Profile', desc: 'Name, class, goal', action: () => { setSettingsModal(false); setTimeout(openEdit, 300); } },
              { icon: 'calendar-check-outline', label: 'Study Plan', desc: 'Daily objective', action: () => { setSettingsModal(false); setPlanInput(dailyPlan); setTimeout(() => setPlanModal(true), 300); } },
              { icon: 'bell-outline', label: 'Notifications', desc: 'Manage alerts', action: () => { setSettingsModal(false); (navigation as any).navigate('Notifications'); } },
              { icon: 'information-outline', label: 'About', desc: 'NEET Dost v2.0', action: () => Alert.alert('NEET Dost', 'Version 2.0\nPowered by ML Analytics\nBuilt for NEET aspirants') },
            ]).map(item => (
              <TouchableOpacity key={item.label} style={s.settingRow} onPress={item.action} activeOpacity={0.8}>
                <View style={s.settingIcon}><MaterialCommunityIcons name={item.icon as never} size={18} color={colors.text} /></View>
                <View style={{ flex: 1 }}><Text style={s.settingLabel}>{item.label}</Text><Text style={s.settingDesc}>{item.desc}</Text></View>
                <Feather name="chevron-right" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View></View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: 100, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: spacing.sm },
  circBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  sub: { color: colors.textMuted, fontSize: 11 },
  profileCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 12, ...shadow },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#EEF8C7', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarDot: { position: 'absolute', right: -4, top: -4, width: 28, height: 28, borderRadius: 14, backgroundColor: colors.lime },
  avatarLetter: { fontSize: 22, fontWeight: '800', color: colors.text },
  profileName: { fontSize: 17, fontWeight: '800', color: colors.text },
  profileMeta: { marginTop: 2, color: colors.textMuted, fontSize: 12 },
  goalBadge: { marginTop: 6, alignSelf: 'flex-start', backgroundColor: '#E8F5A4', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  goalText: { color: '#6B7A12', fontSize: 10, fontWeight: '700' },
  editBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { width: '47%', backgroundColor: colors.surface, borderRadius: radius.md, padding: 14, gap: 4, ...shadow },
  statVal: { fontSize: 17, fontWeight: '800', color: colors.text },
  statLbl: { fontSize: 10, color: colors.textMuted },
  secHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  secTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  link: { color: colors.limeDeep, fontSize: 11, fontWeight: '700' },
  planCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#F9FBE7', borderRadius: radius.md, padding: 14, borderWidth: 1, borderColor: colors.lime },
  planLabel: { fontSize: 9, fontWeight: '800', color: colors.limeDeep, letterSpacing: 0.5, marginBottom: 2 },
  planText: { fontSize: 13, color: colors.text, fontWeight: '500', lineHeight: 18 },
  settingsCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 6, ...shadow },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 8 },
  settingIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#F0F7D6', alignItems: 'center', justifyContent: 'center' },
  settingLabel: { fontSize: 13, fontWeight: '700', color: colors.text },
  settingDesc: { fontSize: 10, color: colors.textMuted, marginTop: 1 },
  actRow: { flexDirection: 'row', gap: 10 },
  outlineBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.pill, paddingVertical: 13, borderWidth: 1.5, borderColor: colors.border },
  outlineTxt: { fontSize: 12, fontWeight: '700' },
  fillBtn: { flex: 1.2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.black, borderRadius: radius.pill, paddingVertical: 13 },
  fillTxt: { color: colors.lime, fontSize: 12, fontWeight: '700' },
  version: { textAlign: 'center', color: colors.textMuted, fontSize: 10, marginTop: 8 },
  // Modals
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg, maxHeight: '85%' },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  fldLbl: { fontSize: 12, fontWeight: '700', color: colors.text, marginTop: 14, marginBottom: 6 },
  fld: { backgroundColor: colors.surface, borderRadius: radius.md, padding: 14, fontSize: 13, color: colors.text, borderWidth: 1, borderColor: colors.border },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border },
  chipActive: { backgroundColor: colors.lime, borderColor: colors.limeDeep },
  chipTxt: { fontSize: 12, fontWeight: '600', color: colors.textSoft },
  chipTxtActive: { color: colors.black, fontWeight: '800' },
  tipBox: { backgroundColor: '#F0F7D6', borderRadius: radius.md, padding: 12, marginBottom: 8 },
  tipText: { fontSize: 12, color: colors.text, lineHeight: 18 },
  qPlan: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginRight: 8 },
  qPlanTxt: { fontSize: 11, color: colors.text, fontWeight: '500' },
});
