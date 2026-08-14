'use client';

import { useCallback, useSyncExternalStore } from 'react';
import type { PersonalEvent } from '@/types/personalEvent';
import { isEventOn } from '@/types/personalEvent';

const STORAGE_KEY = 'track-finder:personal-events';
const EVENT = 'track-finder:personal-events-changed';

const emptySnapshot: PersonalEvent[] = [];

// useFavorites.ts と同じパターン。getSnapshot は変化していない限り同一参照を
// 返す必要がある（さもないと React error #185 の無限再描画になる）ため、
// 生の文字列をキャッシュキーにする。
let cachedRaw: string | null = null;
let cachedEvents: PersonalEvent[] = emptySnapshot;

function readStorage(): PersonalEvent[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedEvents;
    cachedRaw = raw;
    cachedEvents = raw ? (JSON.parse(raw) as PersonalEvent[]) : emptySnapshot;
    return cachedEvents;
  } catch {
    cachedRaw = null;
    cachedEvents = emptySnapshot;
    return cachedEvents;
  }
}

function writeStorage(events: PersonalEvent[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function getServerSnapshot(): PersonalEvent[] {
  return emptySnapshot;
}

/**
 * 自分の練習予定（ログイン不要、localStorage）。
 * サーバー同期は無い。この端末・このブラウザだけの予定として扱う。
 */
export function usePersonalEvents() {
  const events = useSyncExternalStore(subscribe, readStorage, getServerSnapshot);
  const ready = typeof window !== 'undefined';

  const add = useCallback((event: PersonalEvent) => {
    writeStorage([...readStorage(), event]);
  }, []);

  const remove = useCallback((id: string) => {
    writeStorage(readStorage().filter((e) => e.id !== id));
  }, []);

  const onDate = useCallback((date: Date) => events.filter((e) => isEventOn(e, date)), [events]);

  return { events, ready, add, remove, onDate };
}
