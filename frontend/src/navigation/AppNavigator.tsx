import React from 'react';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { HomeScreen } from '../screens/HomeScreen';
import { AnalyticsScreen } from '../screens/AnalyticsScreen';
import { PredictionsScreen } from '../screens/PredictionsScreen';
import { QuestionBrowserScreen } from '../screens/QuestionBrowserScreen';
import { ChatScreen } from '../screens/ChatScreen';
import { QuestionDetailScreen } from '../screens/QuestionDetailScreen';
import { ChapterDetailScreen } from '../screens/ChapterDetailScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { TestSetupScreen } from '../screens/TestSetupScreen';
import { TestTakingScreen } from '../screens/TestTakingScreen';
import { TestResultScreen } from '../screens/TestResultScreen';
import { colors } from '../theme/tokens';
import type { DrawerParamList, RootStackParamList } from './types';

const Drawer = createDrawerNavigator<DrawerParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

const DRAWER_ICONS: Record<string, string> = {
  Home: 'home-outline',
  Analytics: 'chart-bar',
  Predictions: 'star-four-points-outline',
  "Q's": 'file-document-outline',
  Tests: 'clipboard-list-outline',
  Chat: 'chat-outline',
};

function DrawerNavigator() {
  return (
    <Drawer.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        swipeEnabled: false,
        drawerActiveTintColor: colors.text,
        drawerInactiveTintColor: colors.textMuted,
        drawerStyle: { backgroundColor: colors.surface },
        sceneContainerStyle: { backgroundColor: colors.background },
        drawerIcon: ({ color, size }) => {
          const iconName = DRAWER_ICONS[route.name] || 'circle-outline';
          return <MaterialCommunityIcons name={iconName as never} size={size} color={color} />;
        },
      })}
    >
      <Drawer.Screen name="Home" component={HomeScreen} />
      <Drawer.Screen name="Analytics" component={AnalyticsScreen} />
      <Drawer.Screen name="Predictions" component={PredictionsScreen} />
      <Drawer.Screen name="Q's" component={QuestionBrowserScreen} />
      <Drawer.Screen name="Tests" component={TestSetupScreen} />
      <Drawer.Screen name="Chat" component={ChatScreen} />
    </Drawer.Navigator>
  );
}

export function AppNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Drawer" component={DrawerNavigator} />
      <Stack.Screen name="QuestionDetail" component={QuestionDetailScreen} />
      <Stack.Screen name="ChapterDetail" component={ChapterDetailScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="Profile" component={ProfileScreen} />
      <Stack.Screen name="TestSetup" component={TestSetupScreen} />
      <Stack.Screen name="TestTaking" component={TestTakingScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="TestResult" component={TestResultScreen} options={{ gestureEnabled: false }} />
    </Stack.Navigator>
  );
}
