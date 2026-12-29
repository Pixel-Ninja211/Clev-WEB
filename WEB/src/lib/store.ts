import { useEffect, useState } from 'react';

export interface Task { id: string; text: string; done: boolean }
export interface Timer { id: string; label: string; endsAt: number }
export interface Link { id: string; name: string; url: string }
export interface Message { id: string; role: 'user' | 'assistant' | 'notice'; text: string; links?: { label: string; url: string }[] }

export interface Settings {
  geminiKey: string;
  model: string;
  elevenKey: string;
  voiceId: string;
  speak: boolean;
  spotifyClientId?: string;
  discordWebhook?: string;
  motion?: boolean;
  userName: string;
}

export const DEFAULT_SETTINGS: Settings = {
  geminiKey: '',
  model: 'gemini-3.8-flash',
  elevenKey: '',
  voiceId: 'JBFqnCBsd6RMkjVDRZzb',
  speak: true,
  userName: '',
};

export const DEFAULT_LINKS: Link[] = [
  { id: '1', name: 'GitHub', url: 'https://github.com' },
  { id: '2', name: 'YouTube', url: 'https://youtube.com' },
  { id: '3', name: 'Spotify', url: 'https://open.spotify.com' },
  { id: '4', name: 'Reddit', url: 'https://reddit.com' },
];

export interface Data {
  tasks: Task[];
  timers: Timer[];
  memories: string[];
  links: Link[];
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function useStored<T>(key: string, fallback: () => T) {
  const [value, setValue] = useState<T>(() => load(key, fallback()));
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
  }, [key, value]);
  return [value, setValue] as const;
}
