import type { Facility } from '@/types/facility';
import { individualFee } from '@/types/facility';
import type { FacilitySearchFilter } from './facilities.local';

const DEFINITELY_UNAVAILABLE = new Set(['permanentlyClosed', 'privateOnly', 'schoolOnly']);

/**
 * 検索フィルタの本体。ローカルJSON実装・Supabase実装の両方から呼ばれる
 * 共通ロジック（データソースが変わってもフィルタの意味は変えない）。
 *
 * 「公式記載が無い（null）」項目は、絞り込み条件では常に「あり」と
 * 断定できないものとして除外する。null を false 扱いにしない。
 */
export function searchFacilitiesInMemory(
  facilities: Facility[],
  filter: FacilitySearchFilter,
): Facility[] {
  const {
    prefectureCodes,
    city,
    facilityType,
    certificationClass,
    only400m,
    onlyIndividualUse,
    onlyGeneralUse,
    onlyLighting,
    onlyReservable,
    onlyHasFee,
    excludeUniversity = true,
    hideDefinitelyUnavailable = true,
    keyword,
  } = filter;

  const kw = keyword?.trim().toLowerCase();

  return facilities.filter((f) => {
    if (prefectureCodes && prefectureCodes.length > 0 && !prefectureCodes.includes(f.prefectureCode)) {
      return false;
    }
    if (city && f.city !== city) return false;
    if (facilityType && f.facilityType !== facilityType) return false;
    if (certificationClass && f.certificationClass !== certificationClass) return false;
    if (only400m && !f.track.has400mTrack) return false;
    if (onlyIndividualUse && f.usage.individualUse !== true) return false;
    if (onlyGeneralUse && f.usage.generalUse !== true) return false;
    if (onlyLighting && f.track.lighting !== true) return false;
    if (onlyReservable && !f.usage.reservationUrl) return false;
    if (onlyHasFee && !individualFee(f) && f.fees.length === 0) return false;
    if (hideDefinitelyUnavailable && DEFINITELY_UNAVAILABLE.has(f.status)) return false;
    if (excludeUniversity && f.universityRelated && f.usage.generalUse !== true) return false;
    if (kw) {
      const haystack = [f.name, f.officialName ?? '', ...f.aliases, f.city, f.address, f.prefectureName]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(kw)) return false;
    }
    return true;
  });
}
