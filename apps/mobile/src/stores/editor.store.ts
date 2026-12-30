import { Language } from '@codearena/shared-types';
import { create } from 'zustand';
import { getStarterCode } from '../constants/editor';
import { getStorageItem, setStorageItem } from '../lib/storage';
import { useAuthStore } from './auth.store';

export type EditorTheme = 'dark' | 'light';

interface EditorState {
  theme: EditorTheme;
  fontSize: number;
  isFullscreen: boolean;
  toggleTheme: () => void;
  increaseFontSize: () => void;
  decreaseFontSize: () => void;
  toggleFullscreen: () => void;
  loadDraft: (problemId: string, language: Language) => Promise<string>;
  saveDraft: (problemId: string, language: Language, code: string) => Promise<void>;
}

function draftKey(problemId: string, language: Language): string {
  const userId = useAuthStore.getState().user?.id ?? 'anonymous';
  return `codearena.draft.${userId}.${problemId}.${language}`;
}

export const useEditorStore = create<EditorState>((set) => ({
  theme: 'dark',
  fontSize: 14,
  isFullscreen: false,

  toggleTheme() {
    set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' }));
  },

  increaseFontSize() {
    set((state) => ({ fontSize: Math.min(28, state.fontSize + 2) }));
  },

  decreaseFontSize() {
    set((state) => ({ fontSize: Math.max(10, state.fontSize - 2) }));
  },

  toggleFullscreen() {
    set((state) => ({ isFullscreen: !state.isFullscreen }));
  },

  async loadDraft(problemId: string, language: Language) {
    const saved = await getStorageItem(draftKey(problemId, language));
    return saved ?? getStarterCode(language);
  },

  async saveDraft(problemId: string, language: Language, code: string) {
    await setStorageItem(draftKey(problemId, language), code);
  },
}));
