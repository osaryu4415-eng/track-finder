import type { AvailabilityDay, AvailabilitySlot, AvailabilityStatus } from '@/types/availability';

/**
 * 開発用のサンプル空き状況。Flutter版
 * `lib/features/availability/data/sample_availability.dart` の移植。
 *
 * **これは実データではない。** 空き状況を自動取得するCollectorは未実装のため、
 * カレンダーUIが「unknownだらけでも成立するか」を確認するための仮データとして
 * 一部の施設にだけ持たせている。カレンダー画面には必ず
 * 「空き状況はサンプルです」という注記を出すこと（推測データを本物のように
 * 見せないため）。
 *
 * 生成は日付から決定的に導く（実行のたびに表示が変わるとUI確認ができない）。
 */

/** サンプルデータを持つ施設。それ以外は unknown になる。 */
const FACILITIES_WITH_SAMPLE_DATA = new Set(['yumenoshima', 'todoroki']);

const SLOT_HOURS: [number, number][] = [
  [9, 12],
  [12, 17],
  [17, 19],
  [19, 21],
];

function hashSeed(...parts: (string | number)[]): number {
  let h = 0;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function statusFor(facilityId: string, day: Date, slotIndex: number): AvailabilityStatus {
  // 月曜は休場、という分かりやすい規則を1つ入れておく。
  if (day.getDay() === 1) return 'closed';

  const bucket = hashSeed(facilityId, day.getFullYear(), day.getMonth() + 1, day.getDate(), slotIndex) % 10;
  if (bucket <= 3) return 'available';
  if (bucket <= 5) return 'unavailable';
  if (bucket === 6) return 'partial';
  if (bucket === 7) return 'event';
  // 取得できたはずの施設でも一部の枠は不明になりうる。
  return 'unknown';
}

export function sampleAvailabilityDayFor(facilityId: string, date: Date): AvailabilityDay {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  if (!FACILITIES_WITH_SAMPLE_DATA.has(facilityId)) {
    // データが無い＝unknown。空のスロットで表現する。
    return { facilityId, date: day, slots: [] };
  }

  const now = new Date();
  const slots: AvailabilitySlot[] = SLOT_HOURS.map(([startHour, endHour], i) => ({
    facilityId,
    start: new Date(day.getFullYear(), day.getMonth(), day.getDate(), startHour),
    end: new Date(day.getFullYear(), day.getMonth(), day.getDate(), endHour),
    status: statusFor(facilityId, day, i),
    rawStatus: '(サンプルデータ)',
    fetchedAt: now,
  }));

  return { facilityId, date: day, slots };
}
