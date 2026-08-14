import type { Facility } from '@/types/facility';
import raw from '../../../data/facilities.export.json';
import { searchFacilitiesInMemory } from './filter';

/**
 * ローカルJSON実装。Flutter版からのエクスポートデータ（tool/export_web_data.dart）
 * を読み込むだけの層。Supabase接続情報が揃ったら、この関数群と同じシグネチャで
 * `facilities.supabase.ts` を実装し、`facilities.ts` の re-export先を差し替える。
 * 呼び出し側（検索UI等）はこのファイルの存在を意識しない。
 */
const facilities = raw as unknown as Facility[];

export async function getAllFacilities(): Promise<Facility[]> {
  return facilities;
}

export async function getFacilityById(id: string): Promise<Facility | null> {
  return facilities.find((f) => f.id === id) ?? null;
}

export interface FacilitySearchFilter {
  prefectureCodes?: string[];
  city?: string;
  facilityType?: 'certified' | 'nonCertified';
  certificationClass?: string;
  only400m?: boolean;
  onlyIndividualUse?: boolean;
  onlyGeneralUse?: boolean;
  onlyLighting?: boolean;
  onlyReservable?: boolean;
  /** 料金情報（個人利用に限らずfeesが1件でもある）を持つ施設のみ。 */
  onlyHasFee?: boolean;
  /** 大学施設を除外するか。既定 true（Flutter版 excludeUniversity と同じ）。 */
  excludeUniversity?: boolean;
  /** 一般利用できないことが確定している施設を隠すか。既定 true。 */
  hideDefinitelyUnavailable?: boolean;
  keyword?: string;
}

export async function searchFacilities(
  filter: FacilitySearchFilter,
): Promise<Facility[]> {
  return searchFacilitiesInMemory(facilities, filter);
}

export async function getFacilityCountByPrefecture(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const f of facilities) {
    counts[f.prefectureCode] = (counts[f.prefectureCode] ?? 0) + 1;
  }
  return counts;
}
