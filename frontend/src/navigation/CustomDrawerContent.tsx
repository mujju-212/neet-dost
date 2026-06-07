import React from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DrawerContentScrollView, DrawerItemList, type DrawerContentComponentProps } from '@react-navigation/drawer';
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow, spacing, typography } from '../theme/tokens';

const NAV_ITEMS = [
  { name: 'Home', icon: 'home-outline' },
  { name: 'Analytics', icon: 'chart-bar' },
  { name: 'Predictions', icon: 'star-four-points-outline' },
  { name: "Q's", icon: 'file-document-outline' },
  { name: 'Tests', icon: 'clipboard-list-outline' },
  { name: 'Chat', icon: 'chat-outline' },
];

export function CustomDrawerContent(props: DrawerContentComponentProps) {
  const insets = useSafeAreaInsets();
  const currentRoute = props.state.routes[props.state.index]?.name ?? '';

  function handleLogout() {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: () => Alert.alert('Logged out', 'Session cleared.') },
    ]);
  }

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      {/* Profile Header */}
      <View style={s.profileHeader}>
        <View style={s.avatarWrap}>
          <View style={s.avatarAccent} />
          <Text style={s.avatarText}>M</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.profileName}>Student</Text>
          <Text style={s.profileMeta}>NEET 2026 • Class 12</Text>
        </View>
        <TouchableOpacity style={s.editBtn}
          onPress={() => props.navigation.navigate('Profile' as never)}>
          <Feather name="edit-2" size={15} color={colors.textSoft} />
        </TouchableOpacity>
      </View>

      {/* Divider */}
      <View style={s.divider} />

      {/* Nav Items */}
      <View style={s.navList}>
        {NAV_ITEMS.map(item => {
          const active = currentRoute === item.name;
          return (
            <TouchableOpacity
              key={item.name}
              style={[s.navItem, active && s.navItemActive]}
              onPress={() => props.navigation.navigate(item.name as never)}
              activeOpacity={0.8}
            >
              <View style={[s.navIconWrap, active && s.navIconWrapActive]}>
                <MaterialCommunityIcons
                  name={item.icon as never}
                  size={20}
                  color={active ? colors.black : colors.textSoft}
                />
              </View>
              <Text style={[s.navLabel, active && s.navLabelActive]}>{item.name}</Text>
              {active && <View style={s.activePip} />}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Bottom section */}
      <View style={[s.bottom, { paddingBottom: insets.bottom + 12 }]}>
        <View style={s.divider} />

        {/* Settings */}
        <TouchableOpacity style={s.bottomRow}
          onPress={() => props.navigation.navigate('Profile' as never)}
          activeOpacity={0.8}>
          <View style={[s.navIconWrap, { backgroundColor: '#F0F7D6' }]}>
            <Feather name="settings" size={18} color={colors.textSoft} />
          </View>
          <Text style={s.bottomLabel}>Settings</Text>
          <Feather name="chevron-right" size={16} color={colors.border} />
        </TouchableOpacity>

        {/* Notifications */}
        <TouchableOpacity style={s.bottomRow}
          onPress={() => props.navigation.navigate('Notifications' as never)}
          activeOpacity={0.8}>
          <View style={[s.navIconWrap, { backgroundColor: '#E8F0FE' }]}>
            <Feather name="bell" size={18} color={colors.textSoft} />
          </View>
          <Text style={s.bottomLabel}>Notifications</Text>
          <Feather name="chevron-right" size={16} color={colors.border} />
        </TouchableOpacity>

        {/* Log Out */}
        <TouchableOpacity style={[s.bottomRow, s.logoutRow]} onPress={handleLogout} activeOpacity={0.8}>
          <View style={[s.navIconWrap, { backgroundColor: '#FDE8E8' }]}>
            <Feather name="log-out" size={18} color={colors.red} />
          </View>
          <Text style={[s.bottomLabel, { color: colors.red }]}>Log Out</Text>
        </TouchableOpacity>

        {/* App version */}
        <Text style={s.version}>NEET Dost v1.0.0</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },

  profileHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: spacing.lg, paddingVertical: 16,
  },
  avatarWrap: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: '#EEF8C7', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  avatarAccent: {
    position: 'absolute', right: -4, top: -4, width: 24, height: 24,
    borderRadius: 12, backgroundColor: colors.lime,
  },
  avatarText: { fontSize: 18, fontWeight: '800', color: colors.text },
  profileName: { fontSize: 14, fontWeight: '800', color: colors.text },
  profileMeta: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  editBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center',
  },

  divider: { height: 1, backgroundColor: colors.border, marginHorizontal: spacing.lg, marginVertical: 6 },

  navList: { flex: 1, paddingHorizontal: spacing.md, paddingTop: 4, gap: 2 },
  navItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 11, paddingHorizontal: 12, borderRadius: radius.lg,
  },
  navItemActive: { backgroundColor: colors.lime },
  navIconWrap: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center',
  },
  navIconWrapActive: { backgroundColor: 'rgba(0,0,0,0.08)' },
  navLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.textSoft },
  navLabelActive: { color: colors.black, fontWeight: '800' },
  activePip: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.black },

  bottom: { paddingHorizontal: spacing.md, gap: 2 },
  bottomRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.lg,
  },
  logoutRow: { marginTop: 4 },
  bottomLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.textSoft },
  version: { fontSize: 10, color: colors.border, textAlign: 'center', marginTop: 10 },
});
