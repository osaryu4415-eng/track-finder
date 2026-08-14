import { describe, expect, it } from 'vitest';
import { sampleAvailabilityDayFor } from '@/lib/sampleAvailability';

/**
 * useAutoRefresh 自体はReactの再描画をトリガーするだけの薄いフックなので
 * DOM無しでは直接テストしにくい。ここでは「定期的に再取得しても、
 * 同じ日の判定結果が変わらない（＝日付ベースで決定的）」という、
 * 自動更新が安全である根拠を確認する。
 */
describe('自動更新してもサンプル空き状況の判定は決定的（値を作り替えない）', () => {
  it('短い間隔を空けて2回呼んでも同じ日は同じstatus配列になる', () => {
    const first = sampleAvailabilityDayFor('yumenoshima', new Date(2026, 5, 5));
    const second = sampleAvailabilityDayFor('yumenoshima', new Date(2026, 5, 5));
    expect(first.slots.map((s) => s.status)).toEqual(second.slots.map((s) => s.status));
  });

  it('fetchedAtは呼び出しごとに更新される（自動更新のたびに鮮度が保たれる）', () => {
    const before = new Date();
    const day = sampleAvailabilityDayFor('todoroki', new Date(2026, 5, 5));
    const after = new Date();
    for (const slot of day.slots) {
      expect(slot.fetchedAt!.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(slot.fetchedAt!.getTime()).toBeLessThanOrEqual(after.getTime());
    }
  });
});
