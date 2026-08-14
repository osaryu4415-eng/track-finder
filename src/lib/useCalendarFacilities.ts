'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { isFavoriteId, toggleFavoriteId } from './favorites';

/**
 * カレンダーに表示する施設。**お気に入りとは別管理。**
 * お気に入り10施設・カレンダー表示3施設、という状態を作れるようにするため、
 * 意図的に別のストレージキーにしてある（Flutter版 calendar_providers.dart と同じ方針）。
 */
const STORAGE_KEY = 'track-finder:calendar-facilities';
const EVENT = 'track-finder:calendar-facilities-changed';
const DEFAULT_IDS = ['oda-field', 'yumenoshima'];

const emptySnapshot: string[] = [];
let cachedRaw: string | null = null;
let cachedIds: string[] = DEFAULT_IDS;
let initialized = false;

function readStorage(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw && initialized) return cachedIds;
    cachedRaw = raw;
    initialized = true;
    cachedIds = raw ? (JSON.parse(raw) as string[]) : DEFAULT_IDS;
    return cachedIds;
  } catch {
    cachedRaw = null;
    cachedIds = DEFAULT_IDS;
    return cachedIds;
  }
}

function writeStorage(ids: string[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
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

function getServerSnapshot(): string[] {
  return emptySnapshot;
}

export function useCalendarFacilities() {
  const ids = useSyncExternalStore(subscribe, readStorage, getServerSnapshot);
  const ready = ids !== emptySnapshot;

  const isSelected = useCallback((id: string) => isFavoriteId(ids, id), [ids]);

  const toggle = useCallback((id: string) => {
    writeStorage(toggleFavoriteId(readStorage(), id));
  }, []);

  return { ids, ready, isSelected, toggle };
}
