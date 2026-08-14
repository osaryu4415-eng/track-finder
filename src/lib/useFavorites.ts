'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { isFavoriteId, toggleFavoriteId } from './favorites';

const STORAGE_KEY = 'track-finder:favorites';
const EVENT = 'track-finder:favorites-changed';

const emptySnapshot: string[] = [];

// useSyncExternalStore の getSnapshot は、ストアが変化していない限り
// **同一参照** を返さなければならない。毎回 JSON.parse した新しい配列を返すと
// Reactはスナップショットが変わり続けていると判断し、無限再描画
// （React error #185: Maximum update depth exceeded）になる。
// 生の文字列をキャッシュキーにして、変化したときだけ配列を作り直す。
let cachedRaw: string | null = null;
let cachedIds: string[] = emptySnapshot;

function readStorage(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedIds;
    cachedRaw = raw;
    cachedIds = raw ? (JSON.parse(raw) as string[]) : emptySnapshot;
    return cachedIds;
  } catch {
    cachedRaw = null;
    cachedIds = emptySnapshot;
    return cachedIds;
  }
}

function writeStorage(ids: string[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  // 同一タブ内の他コンポーネントにも変化を伝える（storageイベントは他タブにしか飛ばない）。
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

/**
 * お気に入り（ログイン不要、localStorage）。
 * サーバーコンポーネントからは呼べない。UIの各所は必ずこのフックを通す。
 *
 * localStorageという外部ストアを購読するので useSyncExternalStore を使う。
 * サーバー側スナップショットは常に空配列（SSR時にlocalStorageは無い）。
 */
export function useFavorites() {
  const ids = useSyncExternalStore(subscribe, readStorage, getServerSnapshot);

  // localStorageが空のときも読み込み済みとして扱う必要があるため、
  // 「参照が emptySnapshot かどうか」では判定できない（空配列でも読み込み完了）。
  // 実際に一度でもクライアント側で読んだかどうかを cachedRaw の状態で見る。
  const ready = typeof window !== 'undefined';

  const isFavorite = useCallback((id: string) => isFavoriteId(ids, id), [ids]);

  const toggle = useCallback((id: string) => {
    writeStorage(toggleFavoriteId(readStorage(), id));
  }, []);

  return { ids, ready, isFavorite, toggle };
}
