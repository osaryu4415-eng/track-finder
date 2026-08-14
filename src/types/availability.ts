/**
 * 施設の利用状況ドメイン。Flutter版
 * `lib/features/availability/domain/{availability_status,availability_slot}.dart`
 * の移植。
 *
 * このモデルはアプリ全体で最も重要な不変条件を担っている:
 * - 取得できない・解釈できない場合は必ず unknown
 * - unknown を available として扱ってはならない
 * - 「その時間帯のスロットが無い」ことは「空いている」ことを意味しない
 */
export type AvailabilityStatus =
  | 'available' // 明示的に「空き」と読み取れた場合のみ
  | 'partial' // 一部のレーン・一部の時間のみ利用可
  | 'unavailable' // 利用不可・貸切
  | 'closed' // 休場日
  | 'event' // 大会・イベント開催
  | 'unknown'; // 既定値。取得失敗・未対応・情報が古い、のすべてを含む

export const AVAILABILITY_LABEL: Record<AvailabilityStatus, string> = {
  available: '利用可能',
  partial: '一部利用可能',
  unavailable: '利用不可・貸切',
  closed: '休場',
  event: '大会・イベント',
  unknown: '情報不明',
};

export const AVAILABILITY_SHORT_LABEL: Record<AvailabilityStatus, string> = {
  available: '空き',
  partial: '一部',
  unavailable: '不可',
  closed: '休場',
  event: '大会',
  unknown: '不明',
};

/** ライト/ダーク共通のアクセントカラー。意味（空き=緑・不可=赤）はテーマに関わらず固定する。 */
export const AVAILABILITY_COLOR: Record<AvailabilityStatus, string> = {
  available: '#16a34a', // green-600
  partial: '#ca8a04', // yellow-600
  unavailable: '#dc2626', // red-600
  closed: '#475569', // slate-600
  event: '#0891b2', // cyan-600
  unknown: '#94a3b8', // slate-400
};

/** この状態を見て「行けば走れる」と判断してよいか。unknown/partialではtrueにならない。 */
export function isBookable(status: AvailabilityStatus): boolean {
  return status === 'available';
}

export interface AvailabilitySlot {
  facilityId: string;
  start: Date;
  end: Date;
  status: AvailabilityStatus;
  /** 取得元の生文字列。後から解釈を見直せるよう保持する。 */
  rawStatus?: string;
  sourceUrl?: string;
  fetchedAt?: Date;
}

/** 鮮度を加味した状態。古い情報は unknown に落ちる。 */
export function resolvedSlotStatus(
  slot: AvailabilitySlot,
  now: Date = new Date(),
  maxAgeMs: number = 48 * 60 * 60 * 1000,
): AvailabilityStatus {
  if (!slot.fetchedAt) return 'unknown';
  if (now.getTime() - slot.fetchedAt.getTime() > maxAgeMs) return 'unknown';
  return slot.status;
}

function overlaps(slot: AvailabilitySlot, from: Date, to: Date): boolean {
  return slot.start < to && slot.end > from;
}

export interface AvailabilityDay {
  facilityId: string;
  date: Date;
  slots: AvailabilitySlot[];
}

export function hasData(day: AvailabilityDay): boolean {
  return day.slots.length > 0;
}

/**
 * その日を代表する状態。情報が無ければ unknown。
 * 1つでもavailableがあれば available（「その日のどこかに空きがある」という意味で、
 * 特定の時間に空いていることは意味しない）。
 */
export function summaryStatus(day: AvailabilityDay, now: Date = new Date()): AvailabilityStatus {
  if (day.slots.length === 0) return 'unknown';
  const resolved = day.slots.map((s) => resolvedSlotStatus(s, now));
  if (resolved.some((s) => s === 'available')) return 'available';
  if (resolved.some((s) => s === 'partial')) return 'partial';
  if (resolved.every((s) => s === 'closed')) return 'closed';
  if (resolved.some((s) => s === 'event')) return 'event';
  if (resolved.every((s) => s === 'unknown')) return 'unknown';
  return 'unavailable';
}

/**
 * 指定した時間帯の状態。該当スロットが無ければ unknown。
 * 「スロットが無い＝空いている」と解釈してはならない。
 */
export function statusAt(
  day: AvailabilityDay,
  from: Date,
  to: Date,
  now: Date = new Date(),
): AvailabilityStatus {
  const covering = day.slots.filter((s) => overlaps(s, from, to));
  if (covering.length === 0) return 'unknown';
  const resolved = covering.map((s) => resolvedSlotStatus(s, now));
  if (resolved.some((s) => s === 'unknown')) return 'unknown';
  if (resolved.every((s) => s === 'available')) return 'available';
  if (resolved.some((s) => s === 'available')) return 'partial';
  return resolved[0];
}

/**
 * 施設の「その日の状態」。長期の利用停止は空き状況より優先する。
 * 停止情報も空き情報も無ければ unknown。
 */
export function resolveFacilityDayStatus(args: {
  suspended: boolean;
  day: AvailabilityDay;
  now?: Date;
}): AvailabilityStatus {
  if (args.suspended) return 'closed';
  return summaryStatus(args.day, args.now);
}
