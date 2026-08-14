import { individualFee, type Facility } from '@/types/facility';

/**
 * 調査状況の管理。データを推測で埋めるためのものではなく、
 * 「次にどの施設のどの項目を公式サイトで確認すべきか」を可視化するための
 * 内部ツール用ロジック。
 */
export type FieldStatus = 'confirmed' | 'unavailable' | 'unlisted' | 'needsReview';

export const FIELD_STATUS_LABEL: Record<FieldStatus, string> = {
  confirmed: '確認済み',
  unavailable: '確認済み・利用不可/なし',
  unlisted: '公式サイトに記載なし',
  needsReview: '要調査（公式サイト自体が未確認）',
};

export const TRACKED_FIELDS = [
  'officialUrl',
  'openingHours',
  'individualFee',
  'individualUse',
  'reservationUrl',
  'officialAvailabilityUrl',
  'closedDays',
  'lighting',
  'coordinates',
] as const;
export type TrackedField = (typeof TRACKED_FIELDS)[number];

export const TRACKED_FIELD_LABEL: Record<TrackedField, string> = {
  officialUrl: '公式URL',
  openingHours: '利用時間',
  individualFee: '料金',
  individualUse: '個人利用可否',
  reservationUrl: '予約',
  officialAvailabilityUrl: '空き状況',
  closedDays: '休場日',
  lighting: 'ナイター',
  coordinates: '緯度経度',
};

function fieldStatus(f: Facility, field: TrackedField): FieldStatus {
  // 公式サイト自体が見つかっていなければ、他の項目もまだ調査のしようがない。
  const hasOfficialSource = f.officialUrl !== null || f.sources.some((s) => s.isPrimary);

  switch (field) {
    case 'officialUrl':
      return f.officialUrl !== null ? 'confirmed' : hasOfficialSource ? 'unlisted' : 'needsReview';
    case 'openingHours':
      if (f.usage.openingHours !== null) return 'confirmed';
      return hasOfficialSource ? 'unlisted' : 'needsReview';
    case 'individualFee': {
      const fee = individualFee(f);
      if (fee) return 'confirmed';
      return hasOfficialSource ? 'unlisted' : 'needsReview';
    }
    case 'individualUse':
      if (f.usage.individualUse === true) return 'confirmed';
      if (f.usage.individualUse === false) return 'unavailable';
      return hasOfficialSource ? 'unlisted' : 'needsReview';
    case 'reservationUrl':
      if (f.usage.reservationUrl !== null) return 'confirmed';
      return hasOfficialSource ? 'unlisted' : 'needsReview';
    case 'officialAvailabilityUrl':
      if (f.officialAvailabilityUrl !== null) return 'confirmed';
      return hasOfficialSource ? 'unlisted' : 'needsReview';
    case 'closedDays':
      if (f.usage.closedDays !== null) return 'confirmed';
      return hasOfficialSource ? 'unlisted' : 'needsReview';
    case 'lighting':
      if (f.track.lighting === true) return 'confirmed';
      if (f.track.lighting === false) return 'unavailable';
      return hasOfficialSource ? 'unlisted' : 'needsReview';
    case 'coordinates':
      return f.latitude !== null && f.longitude !== null ? 'confirmed' : 'needsReview';
  }
}

export interface FacilityCompleteness {
  facilityId: string;
  fields: Record<TrackedField, FieldStatus>;
  /** 確認済み(confirmed/unavailable)の割合。0〜1。 */
  completenessRatio: number;
}

export function computeCompleteness(f: Facility): FacilityCompleteness {
  const fields = {} as Record<TrackedField, FieldStatus>;
  let done = 0;
  for (const field of TRACKED_FIELDS) {
    const status = fieldStatus(f, field);
    fields[field] = status;
    if (status === 'confirmed' || status === 'unavailable') done++;
  }
  return { facilityId: f.id, fields, completenessRatio: done / TRACKED_FIELDS.length };
}

/** 大都市圏。調査優先度1位。 */
const METRO_PREFECTURE_CODES = new Set([
  '13', // 東京都
  '14', // 神奈川県
  '11', // 埼玉県
  '12', // 千葉県
  '27', // 大阪府
  '28', // 兵庫県
  '23', // 愛知県
  '40', // 福岡県
  '01', // 北海道
]);

/**
 * 調査の優先順位を算出する。低いほど優先度が高い。
 *
 * 1. 大都市圏
 * 2. 利用者が多そうな地域（人口の多い政令指定都市を含む県。簡易的に県レベルで判定）
 * 3. 公式サイトが存在する（次の一歩を踏み出しやすい）
 * 4. 空き状況ページがある
 * 5. 情報充足率が低い（優先度が同じ場合の最終的なタイブレーク）
 *
 * ここでは「どこを先に調べるべきか」を決めるだけで、値そのものは一切推測しない。
 */
export function priorityScore(f: Facility, completeness: FacilityCompleteness): number {
  let score = 0;
  if (!METRO_PREFECTURE_CODES.has(f.prefectureCode)) score += 1000;
  if (f.officialUrl === null) score += 100;
  if (f.officialAvailabilityUrl === null) score += 10;
  score += completeness.completenessRatio; // 0〜1、同点時のタイブレークのみに効く
  return score;
}

export interface PrioritizedFacility {
  facility: Facility;
  completeness: FacilityCompleteness;
  score: number;
}

export function prioritize(facilities: Facility[]): PrioritizedFacility[] {
  return facilities
    .map((facility) => {
      const completeness = computeCompleteness(facility);
      return { facility, completeness, score: priorityScore(facility, completeness) };
    })
    .sort((a, b) => a.score - b.score);
}
