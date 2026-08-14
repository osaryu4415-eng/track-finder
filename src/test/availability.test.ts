import { describe, expect, it } from 'vitest';
import {
  summaryStatus,
  statusAt,
  resolveFacilityDayStatus,
  isBookable,
  type AvailabilityDay,
  type AvailabilitySlot,
} from '@/types/availability';
import { sampleAvailabilityDayFor } from '@/lib/sampleAvailability';

function slot(overrides: Partial<AvailabilitySlot> = {}): AvailabilitySlot {
  return {
    facilityId: 'f',
    start: new Date(2026, 5, 1, 9),
    end: new Date(2026, 5, 1, 12),
    status: 'unknown',
    fetchedAt: new Date(2026, 5, 1, 8),
    ...overrides,
  };
}

describe('summaryStatus: スロットが無い日は必ずunknown', () => {
  it('スロットが1件も無ければunknown', () => {
    const day: AvailabilityDay = { facilityId: 'f', date: new Date(2026, 5, 1), slots: [] };
    expect(summaryStatus(day)).toBe('unknown');
  });

  it('1つでもavailableがあればavailable', () => {
    const day: AvailabilityDay = {
      facilityId: 'f',
      date: new Date(2026, 5, 1),
      slots: [slot({ status: 'unknown' }), slot({ status: 'available' })],
    };
    expect(summaryStatus(day, new Date(2026, 5, 1, 8, 30))).toBe('available');
  });

  it('全スロットがclosedならclosed', () => {
    const day: AvailabilityDay = {
      facilityId: 'f',
      date: new Date(2026, 5, 1),
      slots: [slot({ status: 'closed' }), slot({ status: 'closed' })],
    };
    expect(summaryStatus(day, new Date(2026, 5, 1, 8, 30))).toBe('closed');
  });

  it('古い情報(48時間超)はunknownに落ちる', () => {
    const day: AvailabilityDay = {
      facilityId: 'f',
      date: new Date(2026, 5, 1),
      slots: [slot({ status: 'available', fetchedAt: new Date(2026, 5, 1, 8) })],
    };
    // 3日後に評価すると鮮度切れ
    expect(summaryStatus(day, new Date(2026, 5, 4, 8))).toBe('unknown');
  });
});

describe('statusAt: スロットが無い時間帯はunknown（空いているとは解釈しない）', () => {
  it('該当スロットが無ければunknown', () => {
    const day: AvailabilityDay = {
      facilityId: 'f',
      date: new Date(2026, 5, 1),
      slots: [slot({ start: new Date(2026, 5, 1, 9), end: new Date(2026, 5, 1, 12), status: 'available' })],
    };
    const result = statusAt(day, new Date(2026, 5, 1, 20), new Date(2026, 5, 1, 21), new Date(2026, 5, 1, 8, 30));
    expect(result).toBe('unknown');
  });

  it('区間にunknownが混じるなら断定しない', () => {
    const day: AvailabilityDay = {
      facilityId: 'f',
      date: new Date(2026, 5, 1),
      slots: [
        slot({ start: new Date(2026, 5, 1, 9), end: new Date(2026, 5, 1, 10), status: 'available' }),
        slot({ start: new Date(2026, 5, 1, 10), end: new Date(2026, 5, 1, 11), status: 'unknown' }),
      ],
    };
    const result = statusAt(day, new Date(2026, 5, 1, 9), new Date(2026, 5, 1, 11), new Date(2026, 5, 1, 8, 30));
    expect(result).toBe('unknown');
  });
});

describe('resolveFacilityDayStatus: 利用停止は空き状況より優先', () => {
  it('停止中なら空き情報があってもclosed', () => {
    const day: AvailabilityDay = {
      facilityId: 'f',
      date: new Date(2026, 5, 1),
      slots: [slot({ status: 'available' })],
    };
    const result = resolveFacilityDayStatus({ suspended: true, day, now: new Date(2026, 5, 1, 8, 30) });
    expect(result).toBe('closed');
  });

  it('停止していなければ空き状況どおり', () => {
    const day: AvailabilityDay = { facilityId: 'f', date: new Date(2026, 5, 1), slots: [] };
    expect(resolveFacilityDayStatus({ suspended: false, day })).toBe('unknown');
  });
});

describe('isBookable: unknown/partialではtrueにならない', () => {
  it('availableだけがtrue', () => {
    expect(isBookable('available')).toBe(true);
    for (const s of ['unknown', 'partial', 'unavailable', 'closed', 'event'] as const) {
      expect(isBookable(s), s).toBe(false);
    }
  });
});

describe('sampleAvailability: サンプルデータの性質', () => {
  it('対象外の施設はunknownのみ（データが無い＝unknown）', () => {
    const day = sampleAvailabilityDayFor('oda-field', new Date(2026, 5, 1));
    expect(day.slots).toHaveLength(0);
  });

  it('同じ入力に対して決定的（毎回同じ結果）', () => {
    const a = sampleAvailabilityDayFor('yumenoshima', new Date(2026, 5, 2));
    const b = sampleAvailabilityDayFor('yumenoshima', new Date(2026, 5, 2));
    expect(a.slots.map((s) => s.status)).toEqual(b.slots.map((s) => s.status));
  });

  it('月曜は休場ルールが適用される', () => {
    // 2026-06-01 は月曜
    const monday = new Date(2026, 5, 1);
    expect(monday.getDay()).toBe(1);
    const day = sampleAvailabilityDayFor('yumenoshima', monday);
    expect(day.slots.every((s) => s.status === 'closed')).toBe(true);
  });

  it('スロットには rawStatus でサンプルであることが分かる印がある', () => {
    const day = sampleAvailabilityDayFor('todoroki', new Date(2026, 5, 3));
    for (const s of day.slots) expect(s.rawStatus).toBe('(サンプルデータ)');
  });
});
