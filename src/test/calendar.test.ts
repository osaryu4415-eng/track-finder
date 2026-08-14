import { describe, expect, it } from 'vitest';
import { isEventOn, type PersonalEvent } from '@/types/personalEvent';
import { isFavoriteId, toggleFavoriteId } from '@/lib/favorites';

describe('個人予定 (PersonalEvent)', () => {
  const event: PersonalEvent = {
    id: '1',
    facilityId: 'oda-field',
    title: '400mポイント練習',
    start: new Date(2026, 5, 10, 18).toISOString(),
    end: new Date(2026, 5, 10, 20).toISOString(),
  };

  it('isEventOn は日付部分だけで判定する', () => {
    expect(isEventOn(event, new Date(2026, 5, 10))).toBe(true);
    expect(isEventOn(event, new Date(2026, 5, 10, 23, 59))).toBe(true);
    expect(isEventOn(event, new Date(2026, 5, 11))).toBe(false);
  });

  it('追加・削除はローカル配列操作として素直に動く', () => {
    let events: PersonalEvent[] = [];
    events = [...events, event];
    expect(events).toHaveLength(1);
    events = events.filter((e) => e.id !== event.id);
    expect(events).toHaveLength(0);
  });
});

describe('カレンダー表示施設は、お気に入りとは別のストレージキーで管理される', () => {
  it('toggleFavoriteId/isFavoriteId は施設ID集合の汎用ロジックとして両方で共用できる', () => {
    // useFavorites と useCalendarFacilities は同じ純粋関数(favorites.ts)を
    // 使うが、実際の永続化先(localStorageのキー)は別。ここではロジックの
    // 独立性（同じ関数を別の状態に対して呼んでも混ざらない）だけを確認する。
    const favorites = toggleFavoriteId([], 'oda-field');
    const calendarFacilities = toggleFavoriteId([], 'yumenoshima');
    expect(favorites).toEqual(['oda-field']);
    expect(calendarFacilities).toEqual(['yumenoshima']);
    expect(isFavoriteId(favorites, 'yumenoshima')).toBe(false);
    expect(isFavoriteId(calendarFacilities, 'oda-field')).toBe(false);
  });

  it('お気に入り10件・カレンダー表示3件のような非対称な状態を表現できる', () => {
    let favorites: string[] = [];
    let calendarFacilities: string[] = [];
    const tenFacilities = Array.from({ length: 10 }, (_, i) => `fav-${i}`);
    for (const id of tenFacilities) favorites = toggleFavoriteId(favorites, id);
    for (const id of ['a', 'b', 'c']) calendarFacilities = toggleFavoriteId(calendarFacilities, id);

    expect(favorites).toHaveLength(10);
    expect(calendarFacilities).toHaveLength(3);
    // 集合が独立している（片方の変更がもう片方に影響しない）。
    expect(calendarFacilities.some((id) => favorites.includes(id))).toBe(false);
  });
});
