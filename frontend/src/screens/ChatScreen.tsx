import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  FlatList, Keyboard, KeyboardAvoidingView, Modal, Platform,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { DrawerActions, useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LatexText } from '../components/LatexText';
import { sendChatMessage } from '../services/neetApi';
import type { ChatResponse } from '../services/neetApi';
import { colors, radius, shadow, spacing, typography } from '../theme/tokens';
import type { AppNavigationProp } from '../navigation/types';

/* ── Types ─────────────────────────────────── */
type ChatMsg = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  time: string;
  intent?: string;
};
type ChatSession = { id: string; title: string; messages: ChatMsg[]; mode: string; created: number };
type ChatMode = 'mentor' | 'analytics' | 'study';

const MODE_META: Record<ChatMode, { label: string; icon: string; desc: string; color: string }> = {
  mentor:    { label: 'Mentor',    icon: 'school-outline',           desc: 'NEET guidance & motivation', color: colors.limeDeep },
  analytics: { label: 'Analytics', icon: 'chart-bar',               desc: 'Stats, trends & predictions', color: colors.blue },
  study:     { label: 'Study Guide', icon: 'book-open-page-variant-outline', desc: 'Concepts & revision help', color: colors.violet },
};

const SUGGESTIONS: Record<ChatMode, { text: string; icon: string }[]> = {
  mentor: [
    { text: 'How should I plan my last 30 days before NEET?', icon: 'calendar-outline' },
    { text: 'Which subjects should I prioritize?', icon: 'star-outline' },
    { text: 'I am feeling stressed about my preparation.', icon: 'heart-outline' },
  ],
  analytics: [
    { text: 'What are the most important Biology chapters?', icon: 'leaf' },
    { text: 'Show me trending chapters in Physics', icon: 'trending-up' },
    { text: 'Which chapters are overdue for questions?', icon: 'alert-circle-outline' },
  ],
  study: [
    { text: 'Explain the Krebs cycle simply.', icon: 'lightbulb-outline' },
    { text: 'Give me 10 MCQs on Chemical Bonding.', icon: 'clipboard-text-outline' },
    { text: 'Make a 7-day revision plan for Biology.', icon: 'format-list-checks' },
  ],
};

const STORAGE_KEY = 'neetdost_chat_sessions';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/* ── Component ─────────────────────────────── */
export function ChatScreen() {
  const nav = useNavigation<AppNavigationProp>();
  const insets = useSafeAreaInsets();
  const flatRef = useRef<FlatList>(null);

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [mode, setMode] = useState<ChatMode>('mentor');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [kbVisible, setKbVisible] = useState(false);

  const active = sessions.find(s => s.id === activeId) ?? null;
  const messages = active?.messages ?? [];

  /* ── Persistence ── */
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(raw => {
      if (!raw) return;
      try { const parsed = JSON.parse(raw); setSessions(parsed); } catch {}
    });
  }, []);
  const persist = useCallback((list: ChatSession[]) => {
    setSessions(list);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 50))).catch(() => {});
  }, []);

  useEffect(() => {
    const s1 = Keyboard.addListener('keyboardDidShow', () => setKbVisible(true));
    const s2 = Keyboard.addListener('keyboardDidHide', () => setKbVisible(false));
    return () => { s1.remove(); s2.remove(); };
  }, []);

  /* ── New chat ── */
  const newChat = useCallback(() => {
    const s: ChatSession = { id: uid(), title: 'New Chat', messages: [], mode, created: Date.now() };
    const updated = [s, ...sessions];
    persist(updated);
    setActiveId(s.id);
    setHistoryOpen(false);
  }, [sessions, mode, persist]);

  /* ── Send ── */
  const handleSend = useCallback(async (text?: string) => {
    const msg = (text ?? input).trim();
    if (!msg || sending) return;
    setInput('');

    let session = active;
    let list = [...sessions];
    if (!session) {
      session = { id: uid(), title: msg.slice(0, 40), messages: [], mode, created: Date.now() };
      list = [session, ...list];
    }

    const userMsg: ChatMsg = { id: uid(), role: 'user', text: msg, time: now() };
    session = { ...session, messages: [...session.messages, userMsg], title: session.messages.length === 0 ? msg.slice(0, 40) : session.title };
    list = list.map(s => s.id === session!.id ? session! : s);
    persist(list);
    setActiveId(session.id);

    setSending(true);
    try {
      const res: ChatResponse = await sendChatMessage(msg, mode);
      const botMsg: ChatMsg = { id: uid(), role: 'assistant', text: res.response, time: now(), intent: res.intent?.intent };
      session = { ...session, messages: [...session.messages, botMsg] };
      list = list.map(s => s.id === session!.id ? session! : s);
      persist(list);
    } catch {
      const errMsg: ChatMsg = { id: uid(), role: 'assistant', text: 'Could not reach the server. Please check your connection.', time: now() };
      session = { ...session, messages: [...session.messages, errMsg] };
      list = list.map(s => s.id === session!.id ? session! : s);
      persist(list);
    } finally {
      setSending(false);
      setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 200);
    }
  }, [input, sending, active, sessions, mode, persist]);

  const deleteSession = useCallback((id: string) => {
    const updated = sessions.filter(s => s.id !== id);
    persist(updated);
    if (activeId === id) setActiveId(null);
  }, [sessions, activeId, persist]);

  /* ── Render ─────────────────────────────── */
  const renderMsg = ({ item }: { item: ChatMsg }) => {
    const isUser = item.role === 'user';
    return (
      <View style={[st.msgWrap, isUser ? st.msgWrapUser : st.msgWrapBot]}>
        {!isUser && (
          <View style={st.botAvatar}>
            <MaterialCommunityIcons name="star-four-points" size={14} color={colors.limeDeep} />
          </View>
        )}
        <View style={isUser ? st.userBubble : st.botBubble}>
          <LatexText text={item.text} textStyle={isUser ? st.userText : st.botText} containerStyle={{ alignSelf: 'stretch' }} />
          <View style={st.msgFooter}>
            {item.intent && <Text style={st.intentBadge}>{item.intent}</Text>}
            <Text style={st.msgTime}>{item.time}</Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={st.safe} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>

        {/* ── Header ── */}
        <View style={st.header}>
          <TouchableOpacity style={st.iconBtn} onPress={() => nav.dispatch(DrawerActions.openDrawer())}>
            <Feather name="menu" size={20} color={colors.text} />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={st.headerTitle}>NEET Dost <Text style={{ color: colors.limeDeep }}>✦</Text></Text>
            <Text style={st.headerSub}>{MODE_META[mode].label} Mode</Text>
          </View>
          <TouchableOpacity style={st.iconBtn} onPress={() => setHistoryOpen(true)}>
            <Feather name="clock" size={20} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity style={[st.iconBtn, { backgroundColor: colors.lime }]} onPress={newChat}>
            <Feather name="edit" size={18} color={colors.black} />
          </TouchableOpacity>
        </View>

        {/* ── Mode Selector ── */}
        {!kbVisible && (
          <View style={st.modeRow}>
            {(Object.keys(MODE_META) as ChatMode[]).map(m => {
              const meta = MODE_META[m];
              const act = mode === m;
              return (
                <TouchableOpacity key={m} style={[st.modePill, act && { backgroundColor: meta.color + '22', borderColor: meta.color }]}
                  onPress={() => setMode(m)} activeOpacity={0.8}>
                  <MaterialCommunityIcons name={meta.icon as never} size={14} color={act ? meta.color : colors.textMuted} />
                  <Text style={[st.modeLabel, act && { color: meta.color, fontWeight: '800' }]}>{meta.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* ── Messages ── */}
        {messages.length === 0 ? (
          <ScrollView contentContainerStyle={st.welcomeWrap} showsVerticalScrollIndicator={false}>
            <View style={st.welcomeCard}>
              <View style={[st.welcomeIconWrap, { backgroundColor: MODE_META[mode].color + '22' }]}>
                <MaterialCommunityIcons name={MODE_META[mode].icon as never} size={32} color={MODE_META[mode].color} />
              </View>
              <Text style={st.welcomeTitle}>Hi there! 👋</Text>
              <Text style={st.welcomeDesc}>{MODE_META[mode].desc}</Text>
              <Text style={st.welcomeSub}>Ask me anything about NEET preparation</Text>
            </View>
            <Text style={st.sugTitle}>Try asking</Text>
            {SUGGESTIONS[mode].map(s => (
              <TouchableOpacity key={s.text} style={st.sugCard} onPress={() => handleSend(s.text)} activeOpacity={0.85}>
                <View style={st.sugIcon}>
                  <MaterialCommunityIcons name={s.icon as never} size={18} color={colors.text} />
                </View>
                <Text style={st.sugText} numberOfLines={2}>{s.text}</Text>
                <Feather name="arrow-up-right" size={14} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
            <Text style={st.disclaimer}>AI can make mistakes. Verify important info with teachers.</Text>
          </ScrollView>
        ) : (
          <FlatList
            ref={flatRef}
            data={messages}
            keyExtractor={m => m.id}
            renderItem={renderMsg}
            contentContainerStyle={{ padding: spacing.lg, paddingBottom: 20, gap: 12 }}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => flatRef.current?.scrollToEnd({ animated: false })}
          />
        )}

        {/* ── Typing indicator ── */}
        {sending && (
          <View style={st.typingRow}>
            <View style={st.botAvatar}><MaterialCommunityIcons name="star-four-points" size={12} color={colors.limeDeep} /></View>
            <Text style={st.typingText}>Thinking...</Text>
          </View>
        )}

        {/* ── Input ── */}
        <View style={[st.inputSection, { paddingBottom: Math.max(insets.bottom, 8) }]}>
          <View style={st.inputRow}>
            <TouchableOpacity style={st.addBtn} activeOpacity={0.85}>
              <Feather name="plus" size={20} color={colors.text} />
            </TouchableOpacity>
            <View style={st.inputBar}>
              <TextInput style={st.input} placeholder="Ask anything about NEET..." placeholderTextColor={colors.textMuted}
                value={input} onChangeText={setInput} onSubmitEditing={() => handleSend()} multiline maxLength={500} />
            </View>
            {input.trim() ? (
              <TouchableOpacity style={[st.sendBtn, st.sendBtnActive]}
                onPress={() => handleSend()} activeOpacity={0.85} disabled={sending}>
                <Feather name="arrow-up" size={20} color="#FFF" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={st.micBtn} activeOpacity={0.85}>
                <Feather name="mic" size={20} color="#FFF" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* ── History Modal ── */}
      <Modal visible={historyOpen} transparent animationType="slide" onRequestClose={() => setHistoryOpen(false)}>
        <View style={st.modalOverlay}>
          <View style={st.modalContent}>
            <View style={st.modalHeader}>
              <Text style={st.modalTitle}>Chat History</Text>
              <TouchableOpacity onPress={() => setHistoryOpen(false)} style={st.modalClose}>
                <Feather name="x" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={st.newChatBtn} onPress={newChat} activeOpacity={0.85}>
              <Feather name="plus" size={18} color={colors.black} />
              <Text style={st.newChatText}>New Chat</Text>
            </TouchableOpacity>
            <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 12 }}>
              {sessions.length === 0 ? (
                <Text style={st.emptyHistory}>No chats yet. Start a conversation!</Text>
              ) : sessions.map(s => {
                const isActive = s.id === activeId;
                const lastMsg = s.messages[s.messages.length - 1];
                return (
                  <TouchableOpacity key={s.id} style={[st.historyItem, isActive && st.historyItemActive]}
                    onPress={() => { setActiveId(s.id); setMode(s.mode as ChatMode); setHistoryOpen(false); }} activeOpacity={0.85}>
                    <View style={{ flex: 1 }}>
                      <Text style={st.historyTitle} numberOfLines={1}>{s.title}</Text>
                      <Text style={st.historyPreview} numberOfLines={1}>
                        {lastMsg ? lastMsg.text.slice(0, 60) : 'Empty chat'}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Text style={st.historyDate}>{new Date(s.created).toLocaleDateString()}</Text>
                      <TouchableOpacity onPress={() => deleteSession(s.id)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                        <Feather name="trash-2" size={14} color={colors.red} />
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/* ── Styles ─────────────────────────────── */
const st = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: spacing.lg, paddingVertical: 8 },
  headerTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  headerSub: { fontSize: 10, color: colors.textMuted },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },

  modeRow: { flexDirection: 'row', gap: 8, paddingHorizontal: spacing.lg, paddingBottom: 8 },
  modePill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: 'transparent', ...shadow },
  modeLabel: { fontSize: 11, fontWeight: '600', color: colors.textMuted },

  welcomeWrap: { padding: spacing.lg, gap: 12, paddingBottom: 40 },
  welcomeCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 24, alignItems: 'center', gap: 8, ...shadow },
  welcomeIconWrap: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  welcomeTitle: { fontSize: 22, fontWeight: '800', color: colors.text },
  welcomeDesc: { fontSize: 13, color: colors.textSoft, textAlign: 'center' },
  welcomeSub: { fontSize: 11, color: colors.textMuted, marginTop: 4 },

  sugTitle: { fontSize: 13, fontWeight: '700', color: colors.textSoft, paddingLeft: 4 },
  sugCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.md, padding: 14, ...shadow },
  sugIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#F1EEFF', alignItems: 'center', justifyContent: 'center' },
  sugText: { flex: 1, fontSize: 13, color: colors.text, lineHeight: 18 },
  disclaimer: { textAlign: 'center', color: colors.textMuted, fontSize: 10, marginTop: 8 },

  msgWrap: { gap: 4 },
  msgWrapUser: { alignItems: 'flex-end' },
  msgWrapBot: { gap: 6 },
  botAvatar: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#F0F7D6', alignItems: 'center', justifyContent: 'center' },
  userBubble: { maxWidth: '80%', backgroundColor: '#F0F0EC', borderRadius: 20, borderBottomRightRadius: 6, padding: 14 },
  botBubble: { maxWidth: '90%', backgroundColor: colors.surface, borderRadius: 20, borderTopLeftRadius: 6, padding: 14, ...shadow },
  userText: { color: colors.text, fontSize: 14, lineHeight: 20 },
  botText: { color: colors.text, fontSize: 14, lineHeight: 20 },
  msgFooter: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'flex-end', marginTop: 6 },
  intentBadge: { fontSize: 9, fontWeight: '700', color: colors.blue, backgroundColor: '#E3F2FD', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  msgTime: { fontSize: 9, color: colors.textMuted },

  typingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: spacing.lg, paddingBottom: 8 },
  typingText: { fontSize: 12, color: colors.textMuted, fontStyle: 'italic' },

  inputSection: { paddingHorizontal: spacing.lg, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  inputBar: { flex: 1, backgroundColor: colors.surface, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 8, minHeight: 48, maxHeight: 120, ...shadow },
  input: { color: colors.text, fontSize: 14, maxHeight: 100 },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#E0E0DC', alignItems: 'center', justifyContent: 'center' },
  sendBtnActive: { backgroundColor: colors.black },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#EFEFEA', alignItems: 'center', justifyContent: 'center' },
  micBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.limeDeep, alignItems: 'center', justifyContent: 'center' },

  // History Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  modalClose: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  newChatBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.lime, borderRadius: radius.md, paddingVertical: 14, marginTop: 12 },
  newChatText: { fontSize: 14, fontWeight: '700', color: colors.black },
  emptyHistory: { textAlign: 'center', color: colors.textMuted, fontSize: 13, marginTop: 30 },
  historyItem: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, borderBottomWidth: 0.5, borderBottomColor: colors.border },
  historyItemActive: { backgroundColor: '#F0F7D6' },
  historyTitle: { fontSize: 13, fontWeight: '700', color: colors.text },
  historyPreview: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  historyDate: { fontSize: 9, color: colors.textMuted },
});
