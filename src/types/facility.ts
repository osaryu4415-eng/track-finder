/**
 * 施設ドメイン型。
 *
 * Flutter版 `lib/features/facilities/domain/facility.dart` の enum・不変条件を
 * そのまま移植したもの。意味を変える省略・統合はしていない。
 *
 * 最重要ルール：「確認できない」と「存在しない/利用できない」を混同しない。
 * 公式記載が無い項目は必ず `null`。`false` や「不可」に丸めない。
 */

export type FacilityStatus =
  | 'active' // 通常営業
  | 'temporarilyClosed' // 改修等で一時休止
  | 'permanentlyClosed' // 恒久閉鎖・廃止
  | 'privateOnly' // 団体・会員限定、一般開放なし
  | 'schoolOnly' // 学校専用
  | 'unknown'; // 状態未確認

export const FACILITY_STATUS_LABEL: Record<FacilityStatus, string> = {
  active: '利用可',
  temporarilyClosed: '一時休止',
  permanentlyClosed: '閉鎖・廃止',
  privateOnly: '一般利用不可',
  schoolOnly: '学校専用',
  unknown: '状態不明',
};

/** 一般の人が利用を検討できる状態か。unknown は false（分からないものを使えるとは言わない）。 */
export function isOpenToPublic(status: FacilityStatus): boolean {
  return status === 'active';
}

/**
 * 一般の人が使えないことが確定しているか。
 * unknown は false。検索から隠してよいのはここが true のものだけ。
 */
export function isDefinitelyUnavailable(status: FacilityStatus): boolean {
  return (
    status === 'permanentlyClosed' ||
    status === 'privateOnly' ||
    status === 'schoolOnly'
  );
}

export type FacilityOwnership =
  | 'publicSector'
  | 'university'
  | 'school'
  | 'corporate'
  | 'unknown';

export const FACILITY_OWNERSHIP_LABEL: Record<FacilityOwnership, string> = {
  publicSector: '公共施設',
  university: '大学施設',
  school: '学校施設',
  corporate: '企業・法人施設',
  unknown: '所有区分不明',
};

/**
 * JAAF公認種別。Flutter版のenumは4種と4L種を区別しない
 * （`CertificationClass.class4` に両方潰れる）。Web版では設計書の要求どおり
 * `class4L` を独立させる。移行時に原文テキスト（certificationText）から
 * 復元する。null は「公認かどうか自体を確認していない」ではなく
 * 「非公認、または種別を未確認」を表す（facilityType と併せて判定する）。
 */
export type CertificationClass =
  | 'class1'
  | 'class2'
  | 'class3'
  | 'class4'
  | 'class4L'
  | 'certifiedClassUnknown' // 公認一覧に載っているが種別を確認できていない
  | null;

export const CERTIFICATION_CLASS_LABEL: Record<
  Exclude<CertificationClass, null>,
  string
> = {
  class1: '第1種公認',
  class2: '第2種公認',
  class3: '第3種公認',
  class4: '第4種公認',
  class4L: '第4L種公認',
  certifiedClassUnknown: '公認（種別不明）',
};

export type FacilityType = 'certified' | 'nonCertified';

export const FACILITY_TYPE_LABEL: Record<FacilityType, string> = {
  certified: '公認',
  nonCertified: '非公認',
};

/**
 * この情報をどこまで検証できたか。
 * officialSearchResult は「検索結果に公式サイトが出ただけ」であり原文未確認。
 * unknown 相当の unverified と区別する。
 */
export type VerificationLevel =
  | 'officialVerified' // 施設運営者の公式サイト本体で確認
  | 'officialPdf' // 公式PDF（JAAF一覧など）で確認
  | 'governmentVerified' // 自治体ページで確認
  | 'officialSearchResult' // 検索結果に出ただけ。原文未確認
  | 'unverified'; // 根拠なし

export const VERIFICATION_LEVEL_LABEL: Record<VerificationLevel, string> = {
  officialVerified: '公式サイトで確認',
  officialPdf: 'JAAF公式PDF確認',
  governmentVerified: '自治体公式確認',
  officialSearchResult: '未確認（検索結果のみ）',
  unverified: '公式サイト未確認',
};

/** 一次情報で確認できているか。officialSearchResult は false。 */
export function isPrimarySource(level: VerificationLevel): boolean {
  return (
    level === 'officialVerified' ||
    level === 'officialPdf' ||
    level === 'governmentVerified'
  );
}

/**
 * 料金の種別。この型で分けることで、貸切・団体・夜間・屋内練習場・
 * トレーニング室・補助競技場の料金が個人利用料金として画面に出ることは
 * 構造的にありえなくなる。
 */
export type FeeKind =
  | 'individual' // 個人が1人で利用するときの料金
  | 'general' // 施設側が「一般」区分として示す料金。個人利用と一致するとは限らない
  | 'rental' // 貸切・専用使用
  | 'organization' // 団体利用
  | 'school' // 学校利用
  | 'night' // 夜間照明（走るための料金とは別に加算）
  | 'fieldOnly' // フィールドのみ
  | 'trackOnly' // トラックのみ
  | 'indoor' // 屋内練習場。陸上競技場のトラックの料金ではない
  | 'trainingRoom' // トレーニング室。陸上競技場のトラックの料金ではない
  | 'auxiliaryTrack'; // 補助競技場。メイン競技場の料金ではない

export const FEE_KIND_LABEL: Record<FeeKind, string> = {
  individual: '個人利用料金',
  general: '一般利用料金',
  rental: '貸切・専用使用料金',
  organization: '団体利用料金',
  school: '学校利用料金',
  night: '夜間照明料金',
  fieldOnly: 'フィールドのみ',
  trackOnly: 'トラックのみ',
  indoor: '屋内練習場',
  trainingRoom: 'トレーニング室',
  auxiliaryTrack: '補助競技場',
};

/** 個人がトラックを走るために払う料金として扱ってよいか。 */
export function isIndividualTrackUse(kind: FeeKind): boolean {
  return kind === 'individual';
}

export type SourceType =
  | 'officialFacility'
  | 'officialAvailability'
  | 'reservationSystem'
  | 'officialPdf'
  | 'governmentOpenData'
  | 'otherOfficial';

export interface FacilityFee {
  kind: FeeKind;
  /** 代表額（円）。区分が複数あって1つに決められないときは null。 */
  amount: number | null;
  /** '1回' '2時間' など。 */
  unit: string | null;
  /** 対象者（一般／高校生以下／市内在住 など）。 */
  target: string | null;
  /** 適用条件。 */
  conditions: string | null;
  /** 原文に近い記述。 */
  description: string;
  sourceUrl: string;
  verification: VerificationLevel;
  checkedAt: string | null;
}

export interface FacilitySource {
  type: SourceType;
  name: string;
  url: string;
  checkedAt: string;
  isPrimary: boolean;
}

export interface FacilityTrack {
  has400mTrack: boolean;
  /** m。公式記載が無ければ null。 */
  trackLength: number | null;
  lanes: number | null;
  surface: string | null;
  /** 夜間照明。公式記載が無ければ null（「無い」ではない）。 */
  lighting: boolean | null;
}

export interface FacilityUsage {
  /** 個人利用可否。公式記載が無ければ null（「不可」ではない）。 */
  individualUse: boolean | null;
  /** 一般（団体を含む）利用可否。individualUse とは別。 */
  generalUse: boolean | null;
  openingHours: string | null;
  closedDays: string | null;
  reservationUrl: string | null;
  reservationRequired: boolean | null;
}

export interface Facility {
  id: string;
  name: string;
  officialName: string | null;
  aliases: string[];

  prefectureCode: string;
  prefectureName: string;
  city: string;
  address: string;
  postalCode: string | null;
  phone: string | null;

  /** 未取得なら null。推測座標は禁止。 */
  latitude: number | null;
  longitude: number | null;
  coordinatesApproximate: boolean;

  facilityType: FacilityType;
  certificationClass: CertificationClass;
  certificationText: string | null;
  jaafNumber: string | null;
  jaafValidFrom: string | null;
  jaafValidUntil: string | null;

  ownership: FacilityOwnership;
  universityRelated: boolean;
  needsOwnershipReview: boolean;
  /**
   * 通常検索から除外するか。`universityRelated && generalUse !== true` から
   * 都度算出する派生値（固定フラグではない）。generalUse が公式確認できれば
   * 自動的に false へ戻る。
   */
  excludeFromDefaultSearch: boolean;

  status: FacilityStatus;
  suspendedFrom: string | null;
  suspendedUntil: string | null;
  suspensionReason: string | null;

  track: FacilityTrack;
  usage: FacilityUsage;
  fees: FacilityFee[];
  feeNote: string | null;

  operator: string | null;
  officialUrl: string | null;
  officialAvailabilityUrl: string | null;

  verification: VerificationLevel;
  sources: FacilitySource[];
  lastCheckedAt: string | null;
}

/** 座標が地図に出せるか。lat/lng どちらかだけ null という状態は許さない。 */
export function hasCoordinates(f: Pick<Facility, 'latitude' | 'longitude'>): boolean {
  return f.latitude !== null && f.longitude !== null;
}

/** 個人利用料金のみを返す。他kindの料金が紛れ込むことはない。 */
export function individualFee(f: Pick<Facility, 'fees'>): FacilityFee | null {
  return f.fees.find((fee) => isIndividualTrackUse(fee.kind)) ?? null;
}

/** 公式サイトに個人利用の記載が無い状態か。「不可」ではなく「未記載」。 */
export function individualUseUndocumented(f: Pick<Facility, 'usage'>): boolean {
  return f.usage.individualUse === null;
}

export function fullAddress(f: Pick<Facility, 'prefectureName' | 'city'>): string {
  return `${f.prefectureName}${f.city}`;
}

export function displayOfficialName(
  f: Pick<Facility, 'officialName' | 'name'>,
): string {
  return f.officialName ?? f.name;
}
