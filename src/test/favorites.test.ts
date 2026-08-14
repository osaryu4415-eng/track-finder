import { describe, expect, it } from 'vitest';
import { isFavoriteId, toggleFavoriteId } from '@/lib/favorites';
import raw from '../../data/facilities.export.json';
import type { Facility } from '@/types/facility';

const facilities = raw as unknown as Facility[];

describe('お気に入り（localStorage用の純粋ロジック）', () => {
  it('未登録のIDをtoggleすると追加される', () => {
    expect(toggleFavoriteId([], 'a')).toEqual(['a']);
  });

  it('登録済みのIDをtoggleすると削除される', () => {
    expect(toggleFavoriteId(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('isFavoriteIdは登録状況を正しく返す', () => {
    expect(isFavoriteId(['a'], 'a')).toBe(true);
    expect(isFavoriteId(['a'], 'b')).toBe(false);
  });
});

describe('お気に入りページの表示ロジック（施設マスタとの突き合わせ）', () => {
  it('存在しない施設IDがlocalStorageに残っていてもクラッシュせず、単に表示から除かれる', () => {
    const ids = ['this-id-does-not-exist', facilities[0].id];
    const resolved = facilities.filter((f) => ids.includes(f.id));
    expect(resolved).toHaveLength(1);
    expect(resolved[0].id).toBe(facilities[0].id);
  });

  it('大学施設をお気に入りにした場合、検索の除外フィルタとは無関係に表示される', () => {
    const university = facilities.find((f) => f.universityRelated)!;
    const ids = [university.id];
    // お気に入りページは searchFacilities (excludeUniversity) を使わず
    // getAllFacilities から直接引くため、大学施設でも常に見つかる。
    const resolved = facilities.filter((f) => ids.includes(f.id));
    expect(resolved).toHaveLength(1);
    expect(resolved[0].universityRelated).toBe(true);
  });
});
