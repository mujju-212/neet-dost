import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'neet-dost:question-bookmarks';

export type QuestionBookmark = {
  questionId: string;
  subject: string;
  chapter: string;
  topic: string;
  year: number;
  difficulty: string;
  questionText: string;
  savedAt: string;
};

const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

async function readBookmarks(): Promise<QuestionBookmark[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is QuestionBookmark => Boolean(item?.questionId))
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  } catch {
    return [];
  }
}

async function writeBookmarks(bookmarks: QuestionBookmark[]) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(bookmarks));
  notifyListeners();
}

export async function getQuestionBookmarks(): Promise<QuestionBookmark[]> {
  return readBookmarks();
}

export async function isQuestionBookmarked(questionId?: string): Promise<boolean> {
  if (!questionId) return false;
  const bookmarks = await readBookmarks();
  return bookmarks.some((bookmark) => bookmark.questionId === questionId);
}

export async function toggleQuestionBookmark(bookmark: QuestionBookmark): Promise<boolean> {
  const bookmarks = await readBookmarks();
  const exists = bookmarks.some((item) => item.questionId === bookmark.questionId);

  if (exists) {
    await writeBookmarks(bookmarks.filter((item) => item.questionId !== bookmark.questionId));
    return false;
  }

  await writeBookmarks([bookmark, ...bookmarks.filter((item) => item.questionId !== bookmark.questionId)]);
  return true;
}

export function subscribeToQuestionBookmarks(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useQuestionBookmark(questionId?: string) {
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      setIsBookmarked(await isQuestionBookmarked(questionId));
    } finally {
      setIsLoading(false);
    }
  }, [questionId]);

  useEffect(() => {
    refresh();
    return subscribeToQuestionBookmarks(refresh);
  }, [refresh]);

  const toggle = useCallback(
    async (bookmark: QuestionBookmark) => {
      const nextValue = await toggleQuestionBookmark(bookmark);
      setIsBookmarked(nextValue);
      return nextValue;
    },
    [],
  );

  return {
    isBookmarked,
    isBookmarkLoading: isLoading,
    refreshBookmark: refresh,
    toggleBookmark: toggle,
  };
}
