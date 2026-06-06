import type { CompositeNavigationProp, NavigatorScreenParams } from '@react-navigation/native';
import type { DrawerNavigationProp } from '@react-navigation/drawer';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { SubjectFilter } from '../types';

export type DrawerParamList = {
  Home: undefined;
  Analytics: undefined;
  Predictions: undefined;
  "Q's": undefined;
  Tests: undefined;
  Chat: undefined;
};

export type RootStackParamList = {
  Drawer: NavigatorScreenParams<DrawerParamList> | undefined;
  QuestionDetail: {
    questionId?: string;
    subject?: SubjectFilter;
    chapter?: string;
    questionIds?: string[];
    currentIndex?: number;
  } | undefined;
  ChapterDetail: { subject?: SubjectFilter; chapter?: string } | undefined;
  Notifications: undefined;
  Profile: undefined;
  TestSetup: undefined;
  TestTaking: { session: any };
  TestResult: { session: any; answers: any[]; result: any };
};

export type AppNavigationProp = CompositeNavigationProp<
  DrawerNavigationProp<DrawerParamList>,
  NativeStackNavigationProp<RootStackParamList>
>;
