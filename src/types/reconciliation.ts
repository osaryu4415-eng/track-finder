/**
 * JAAF一覧449件と、このアプリのFacilityマスタとの照合結果。
 *
 * 449件と443件の数字が食い違う理由をコードで説明するためのデータ。
 * `registeredSeparate` + `registeredMerged` + `candidateUnconfirmed` は常に449。
 */
export type ReconciliationStatus =
  | 'registeredSeparate' // 独立した施設として登録済み（本競技場と補助競技場を別施設にする方針を含む）
  | 'registeredMerged' // 既存の手作業登録施設にJAAF情報を統合済み
  | 'candidateUnconfirmed'; // 名称は似た施設があるが市区町村レベルで確証が取れず未確定

export type MatchMethod = 'newFacility' | 'nameAndCity' | 'nameOnly';
export type MatchConfidence = 'n/a' | 'high' | 'low';
export type UnresolvedReason = 'ambiguousMultipleCandidates' | 'cityMismatchOrUnconfirmed';

export interface JaafReconciliationEntry {
  jaafNumber: string;
  name: string;
  prefectureCode: string;
  prefectureName: string;
  status: ReconciliationStatus;
  matchedFacilityId: string | null;
  /** candidateUnconfirmed のときだけ、名称が似ている登録済み施設のID候補。 */
  candidateFacilityIds: string[] | null;
  matchMethod: MatchMethod;
  matchConfidence: MatchConfidence;
  /**
   * candidateUnconfirmedのときだけ設定される。
   * - ambiguousMultipleCandidates: 候補が複数あり、どれと同一か判断できない
   * - cityMismatchOrUnconfirmed: 候補は1件だが市区町村レベルで確証が取れない
   *
   * 「Webに施設が存在しない」は現行アルゴリズムでは発生しない
   * （名称が一致する既存施設が無ければ即座に独立施設として登録されるため）。
   */
  unresolvedReason: UnresolvedReason | null;
}
