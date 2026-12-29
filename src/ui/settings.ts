import type { MusicPack } from '../audio/index.ts';
import { MUSIC_PACKS } from '../audio/index.ts';

export type ThemeId = 'classic' | 'pub' | 'modern' | 'deco' | 'neon' | 'warehouse';

export const THEME_OPTIONS: readonly { readonly id: ThemeId; readonly label: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'pub', label: 'Pub' },
  { id: 'modern', label: 'Modern' },
  { id: 'deco', label: 'Deco' },
  { id: 'neon', label: 'Neon' },
  { id: 'warehouse', label: 'Warehouse' },
];

export const MUSIC_PACK_LABELS: Record<MusicPack, string> = {
  fireside: 'Fireside',
  '80s': '80s',
  rock: 'Rock',
  synth: 'Synth',
  techno: 'Techno',
};

export interface AppSettings {
  theme: ThemeId;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  musicPack: MusicPack;
  playerName: string;
}

const SETTINGS_KEY = 'call-bridge.settings.v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'classic',
  sfxEnabled: true,
  musicEnabled: false,
  musicPack: 'fireside',
  playerName: 'You',
};

function isThemeId(value: unknown): value is ThemeId {
  return THEME_OPTIONS.some((t) => t.id === value);
}

function isMusicPack(value: unknown): value is MusicPack {
  return typeof value === 'string' && MUSIC_PACKS.includes(value as MusicPack);
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      theme: isThemeId(parsed.theme) ? parsed.theme : DEFAULT_SETTINGS.theme,
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : DEFAULT_SETTINGS.sfxEnabled,
      musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : DEFAULT_SETTINGS.musicEnabled,
      musicPack: isMusicPack(parsed.musicPack) ? parsed.musicPack : DEFAULT_SETTINGS.musicPack,
      playerName:
        typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
          ? parsed.playerName.trim().slice(0, 16)
          : DEFAULT_SETTINGS.playerName,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota/privacy failures.
  }
}

export function applyTheme(theme: ThemeId): void {
  document.documentElement.setAttribute('data-theme', theme);
}
