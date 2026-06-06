import React, { useEffect, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { DrawerActions, useNavigation } from '@react-navigation/native';

import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import { LatexText } from '../components/LatexText';
import { sendChatMessage } from '../services/neetApi';
import type { AppNavigationProp } from '../navigation/types';

const SUBJECTS = ['All Subjects', 'Biology', 'Chemistry', 'Physics'];
const SUBJECT_ICONS: Record<string, string> = {
  'All Subjects': 'view-grid-outline',
  Biology: 'leaf',
  Chemistry: 'flask-outline',
  Physics: 'atom-variant',
};

const MODES = [
  { key: 'Smart', icon: 'auto-fix', active: true },
  { key: 'Study', icon: 'book-open-page-variant-outline', active: false },
  { key: 'Practice', icon: 'pencil-outline', active: false },
];

const CHAT_SUGGESTIONS = [
  { text: 'Explain electrostatic potential.', icon: 'lightbulb-outline', bg: '#F1EEFF' },
  { text: 'Make a 7-day revision plan.', icon: 'format-list-checks', bg: '#F1EEFF' },
  { text: 'Give 10 MCQs from a chapter.', icon: 'clipboard-text-outline', bg: '#F1EEFF' },
] as const;

const CHAT_FOLLOWUPS = ['Give an example', 'Explain simply', 'Show steps'] as const;

type ChatMessage = {
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
};

export function ChatScreen() {
  const [selectedSubject, setSelectedSubject] = useState('All Subjects');
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [showWelcome, setShowWelcome] = useState(messages.length === 0);
  const [sending, setSending] = useState(false);
  const { width } = useWindowDimensions();
  const isNarrow = width < 360;
  const insets = useSafeAreaInsets();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const navigation = useNavigation<AppNavigationProp>();
  const bottomBarOffset = 0;
  const openDrawer = () => navigation.dispatch(DrawerActions.openDrawer());

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const contentBottomPadding = spacing.xl + (keyboardVisible ? 80 : bottomBarOffset + 120) + insets.bottom;
  const inputBottomMargin = keyboardVisible ? 0 : bottomBarOffset;

  const handleSend = async () => {
    if (!inputText.trim() || sending) return;
    const userMsg: ChatMessage = {
      role: 'user',
      text: inputText.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setShowWelcome(false);

    setSending(true);
    try {
      const responseText = await sendChatMessage(userMsg.text);
      const assistantMsg: ChatMessage = {
        role: 'assistant',
        text: responseText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      const assistantMsg: ChatMessage = {
        role: 'assistant',
        text: 'Unable to reach backend. Check your connection and try again.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={bottomBarOffset + insets.bottom}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <View style={styles.brandRow}>
              <Text style={styles.screenTitle}>Chat Assistant</Text>
              <Text style={styles.sparkle}>✦✦</Text>
            </View>
            <Text style={styles.screenSubtitle}>Your AI study companion for NEET</Text>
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
              <Feather name="clock" size={20} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.avatarWrap}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('Profile' as never)}
            >
              <View style={styles.avatarAccent} />
              <Text style={styles.avatarText}>M</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Subject Filter */}
        {!keyboardVisible ? (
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
                      size={14}
                      color={active ? colors.black : colors.textSoft}
                    />
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{subject}</Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity style={styles.scrollArrow} activeOpacity={0.85}>
                <Feather name="arrow-right" size={16} color={colors.textSoft} />
              </TouchableOpacity>
            </View>
          </ScrollView>
        ) : null}

        {/* Chat Content */}
        <ScrollView
          style={styles.chatArea}
          contentContainerStyle={[styles.chatContent, { paddingBottom: contentBottomPadding }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Welcome Card */}
          {showWelcome || messages.length <= 2 ? (
            <>
              <LinearGradient
                colors={['#E9F78C', '#D9F74A']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.welcomeCard, isNarrow && styles.welcomeCardNarrow]}
              >
                <View style={styles.welcomeLeft}>
                  <Text style={styles.welcomeTitle}>Hi there! 👋</Text>
                  <Text style={styles.welcomeText}>
                    How can I help you with{'\n'}your NEET preparation today?
                  </Text>
                </View>
                <View style={styles.welcomeRight}>
                  <View style={styles.robotFace}>
                    <View style={styles.robotEye} />
                    <View style={styles.robotEye} />
                    <View style={styles.robotMouth} />
                  </View>
                </View>
              </LinearGradient>

              {/* Quick Suggestions */}
              <Text style={styles.suggestionsTitle}>Try asking about</Text>
              <View style={styles.suggestionsGrid}>
                {CHAT_SUGGESTIONS.map((suggestion) => (
                  <TouchableOpacity
                    key={suggestion.text}
                    style={[styles.suggestionCard, isNarrow && styles.suggestionCardNarrow]}
                    activeOpacity={0.85}
                    onPress={() => {
                      setInputText(suggestion.text);
                      setShowWelcome(false);
                    }}
                  >
                    <View style={[styles.suggestionIconWrap, { backgroundColor: suggestion.bg }]}>
                      <MaterialCommunityIcons name={suggestion.icon as never} size={18} color={colors.text} />
                    </View>
                    <Text style={styles.suggestionText} numberOfLines={2}>{suggestion.text}</Text>
                    <Feather name="chevron-right" size={14} color={colors.textMuted} />
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}

          {/* Messages */}
          {messages.map((msg, index) => (
            <View key={index} style={msg.role === 'user' ? styles.userMsgWrap : styles.assistantMsgWrap}>
              {msg.role === 'assistant' ? (
                <View style={styles.assistantAvatarSmall}>
                  <MaterialCommunityIcons name="star-four-points" size={14} color={colors.limeDeep} />
                </View>
              ) : null}
              <View style={msg.role === 'user' ? styles.userBubble : styles.assistantBubble}>
                <LatexText
                  text={msg.text}
                  textStyle={msg.role === 'user' ? styles.userMsgText : styles.assistantMsgText}
                  containerStyle={styles.msgTextWrap}
                />
                <View style={styles.msgFooter}>
                  {msg.role === 'user' ? (
                    <Feather name="check" size={12} color={colors.limeDeep} />
                  ) : null}
                  <Text style={styles.msgTimestamp}>{msg.timestamp}</Text>
                </View>
              </View>
              {msg.role === 'assistant' ? (
                <View style={styles.msgActions}>
                  <TouchableOpacity activeOpacity={0.85}><Feather name="copy" size={14} color={colors.textMuted} /></TouchableOpacity>
                  <TouchableOpacity activeOpacity={0.85}><Feather name="volume-2" size={14} color={colors.textMuted} /></TouchableOpacity>
                  <TouchableOpacity activeOpacity={0.85}><Feather name="thumbs-up" size={14} color={colors.textMuted} /></TouchableOpacity>
                  <TouchableOpacity activeOpacity={0.85}><Feather name="thumbs-down" size={14} color={colors.textMuted} /></TouchableOpacity>
                </View>
              ) : null}
            </View>
          ))}

          {/* Follow-up suggestions */}
          {messages.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.followUpScroll}>
              <View style={styles.followUpRow}>
                {CHAT_FOLLOWUPS.map((text) => (
                  <TouchableOpacity
                    key={text}
                    style={styles.followUpChip}
                    activeOpacity={0.85}
                    onPress={() => setInputText(text)}
                  >
                    <Text style={styles.followUpText}>{text}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity style={styles.followUpRefresh} activeOpacity={0.85}>
                  <Feather name="refresh-cw" size={14} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            </ScrollView>
          ) : null}
        </ScrollView>

        {/* Input Bar */}
        <View
          style={[
            styles.inputSection,
            { paddingBottom: spacing.sm + insets.bottom, marginBottom: inputBottomMargin },
          ]}
        >
          <View style={styles.inputRow}>
            <TouchableOpacity style={styles.addButton} activeOpacity={0.85}>
              <Feather name="plus" size={20} color={colors.text} />
            </TouchableOpacity>
            <View style={styles.inputBar}>
              <TextInput
                style={styles.input}
                placeholder="Ask anything about NEET..."
                placeholderTextColor={colors.textMuted}
                value={inputText}
                onChangeText={setInputText}
                onSubmitEditing={handleSend}
              />
              <TouchableOpacity
                style={[styles.sendButton, inputText ? styles.sendButtonActive : null]}
                activeOpacity={0.85}
                onPress={handleSend}
              >
                <Feather name="send" size={18} color={inputText ? colors.lime : colors.textMuted} />
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.micButton} activeOpacity={0.85}>
              <Feather name="mic" size={20} color={colors.surface} />
            </TouchableOpacity>
          </View>

          {!keyboardVisible ? (
            <>
              <View style={styles.modeRow}>
                {MODES.map((mode) => (
                  <View key={mode.key} style={[styles.modePill, mode.active && styles.modePillActive]}>
                    <MaterialCommunityIcons
                      name={mode.icon as never}
                      size={14}
                      color={mode.active ? colors.limeDeep : colors.textMuted}
                    />
                    <Text style={[styles.modeText, mode.active && styles.modeTextActive]}>{mode.key}</Text>
                  </View>
                ))}
              </View>

              <Text style={styles.disclaimer}>AI can make mistakes. Please verify important information.</Text>
            </>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: spacing.lg, marginTop: spacing.sm },
  brandRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  screenTitle: { fontSize: 25, fontWeight: '800', color: colors.text },
  sparkle: { color: colors.limeDeep, fontSize: 14, lineHeight: 24, marginTop: 2 },
  screenSubtitle: { marginTop: 4, color: colors.textMuted, fontSize: typography.subtitle },
  headerActions: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  iconButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  avatarWrap: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', ...shadow },
  avatarAccent: { position: 'absolute', right: -4, top: -4, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.lime },
  avatarText: { fontSize: 18, fontWeight: '800', color: colors.text },
  subjectScroll: { marginTop: spacing.md, maxHeight: 60 },
  subjectChips: { flexDirection: 'row', gap: 8, paddingHorizontal: spacing.lg, alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#EFEFEA', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8, height: 44, alignSelf: 'flex-start' },
  chipActive: { backgroundColor: colors.lime },
  chipText: { color: colors.textSoft, fontSize: typography.body, fontWeight: '600' },
  chipTextActive: { color: colors.black },
  scrollArrow: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#EFEFEA', alignItems: 'center', justifyContent: 'center' },
  chatArea: { flex: 1, marginTop: spacing.md },
  chatContent: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.md },
  welcomeCard: { borderRadius: radius.lg, padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 120 },
  welcomeCardNarrow: { flexDirection: 'column', alignItems: 'flex-start' },
  welcomeLeft: { flex: 1 },
  welcomeTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  welcomeText: { marginTop: 8, color: colors.text, fontSize: typography.subtitle, lineHeight: 20 },
  welcomeRight: { width: 80, alignItems: 'center' },
  robotFace: { width: 60, height: 60, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.5)', justifyContent: 'center', alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 12 },
  robotEye: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.black },
  robotMouth: { width: 24, height: 6, borderRadius: 3, backgroundColor: colors.black, marginTop: 2 },
  suggestionsTitle: { fontSize: typography.subtitle, fontWeight: '700', color: colors.text },
  suggestionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  suggestionCard: { width: '48%', backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 10, ...shadow },
  suggestionCardNarrow: { width: '100%' },
  suggestionIconWrap: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  suggestionText: { flex: 1, color: colors.text, fontSize: typography.body, lineHeight: 16 },
  userMsgWrap: { alignItems: 'flex-end' },
  assistantMsgWrap: { gap: 6 },
  assistantAvatarSmall: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#F0F7D6', alignItems: 'center', justifyContent: 'center' },
  userBubble: { maxWidth: '80%', backgroundColor: '#F5F5F1', borderRadius: 20, borderBottomRightRadius: 6, padding: 14 },
  assistantBubble: { maxWidth: '90%', backgroundColor: colors.surface, borderRadius: 20, borderTopLeftRadius: 6, padding: 14, ...shadow },
  msgTextWrap: { alignSelf: 'stretch' },
  userMsgText: { color: colors.text, fontSize: typography.subtitle, lineHeight: 20 },
  assistantMsgText: { color: colors.text, fontSize: typography.subtitle, lineHeight: 20 },
  msgFooter: { flexDirection: 'row', alignItems: 'center', gap: 4, justifyContent: 'flex-end', marginTop: 6 },
  msgTimestamp: { color: colors.textMuted, fontSize: 10 },
  msgActions: { flexDirection: 'row', gap: 16, paddingLeft: 34 },
  followUpScroll: { marginTop: 4 },
  followUpRow: { flexDirection: 'row', gap: 8 },
  followUpChip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 10 },
  followUpText: { color: colors.textSoft, fontSize: typography.body },
  followUpRefresh: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  inputSection: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  addButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#EFEFEA', alignItems: 'center', justifyContent: 'center' },
  inputBar: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.pill, paddingLeft: 16, paddingRight: 6, height: 48, ...shadow },
  input: { flex: 1, color: colors.text, fontSize: typography.subtitle },
  sendButton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  sendButtonActive: { backgroundColor: colors.black },
  micButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.limeDeep, alignItems: 'center', justifyContent: 'center' },
  modeRow: { flexDirection: 'row', gap: 8, marginTop: 10, justifyContent: 'center' },
  modePill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#EFEFEA', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8 },
  modePillActive: { backgroundColor: '#F0F7D6', borderWidth: 1, borderColor: '#D8EE7B' },
  modeText: { color: colors.textMuted, fontSize: typography.caption, fontWeight: '600' },
  modeTextActive: { color: colors.limeDeep },
  disclaimer: { textAlign: 'center', color: colors.textMuted, fontSize: 10, marginTop: 8 },
});
