import { describe, expect, it } from 'vitest';
import { searchFacilitiesInMemory } from '@/lib/data/filter';
import type { Facility } from '@/types/facility';

function makeFacility(overrides: Partial<Facility>): Facility {
  return {
    id: 'test',
    name: 'テスト競技場',
    officialName: null,
    aliases: [],
    prefectureCode: '13',
    prefectureName: '東京都',
    city: '渋谷区',
    address: '東京都渋谷区',
    postalCode: null,
    phone: null,
    latitude: null,
    longitude: null,
    coordinatesApproximate: true,
    facilityType: 'certified',
    certificationClass: 'class3',
    certificationText: null,
    jaafNumber: null,
    jaafValidFrom: null,
    jaafValidUntil: null,
    ownership: 'unknown',
    universityRelated: false,
    needsOwnershipReview: false,
    excludeFromDefaultSearch: false,
    status: 'unknown',
    suspendedFrom: null,
    suspendedUntil: null,
    suspensionReason: null,
    track: { has400mTrack: true, trackLength: 400, lanes: null, surface: null, lighting: null },
    usage: {
      individualUse: null,
      generalUse: null,
      openingHours: null,
      closedDays: null,
      reservationUrl: null,
      reservationRequired: null,
    },
    fees: [],
    feeNote: null,
    operator: null,
    officialUrl: null,
    officialAvailabilityUrl: null,
    verification: 'unverified',
    sources: [],
    lastCheckedAt: null,
    ...overrides,
  };
}

describe('searchFacilitiesInMemory: 大学施設の既定除外', () => {
  const university = makeFacility({ id: 'uni', universityRelated: true });
  const nonUniversity = makeFacility({ id: 'plain', universityRelated: false });
  const openUniversity = makeFacility({
    id: 'uni-open',
    universityRelated: true,
    usage: { ...makeFacility({}).usage, generalUse: true },
  });

  it('大学施設は既定（excludeUniversity未指定=true相当）で除外される', () => {
    const result = searchFacilitiesInMemory([university, nonUniversity], {});
    expect(result.map((f) => f.id)).toEqual(['plain']);
  });

  it('showUniversity相当（excludeUniversity:false）で大学施設も表示される', () => {
    const result = searchFacilitiesInMemory([university, nonUniversity], {
      excludeUniversity: false,
    });
    expect(result.map((f) => f.id).sort()).toEqual(['plain', 'uni']);
  });

  it('generalUse=trueが確認できた大学施設は既定でも表示される', () => {
    const result = searchFacilitiesInMemory([university, openUniversity, nonUniversity], {});
    expect(result.map((f) => f.id).sort()).toEqual(['plain', 'uni-open']);
  });
});

describe('searchFacilitiesInMemory: 公認/非公認', () => {
  const certified = makeFacility({ id: 'c1', facilityType: 'certified' });
  const nonCertified = makeFacility({
    id: 'nc1',
    facilityType: 'nonCertified',
    certificationClass: null,
    jaafNumber: null,
  });

  it('非公認施設も検索できる（除外されない）', () => {
    const result = searchFacilitiesInMemory([certified, nonCertified], {});
    expect(result.map((f) => f.id).sort()).toEqual(['c1', 'nc1']);
  });

  it('facilityTypeで絞り込める', () => {
    const result = searchFacilitiesInMemory([certified, nonCertified], {
      facilityType: 'nonCertified',
    });
    expect(result.map((f) => f.id)).toEqual(['nc1']);
  });
});

describe('searchFacilitiesInMemory: null と false の区別', () => {
  const documented = makeFacility({
    id: 'yes',
    usage: { ...makeFacility({}).usage, individualUse: true },
  });
  const documentedFalse = makeFacility({
    id: 'no',
    usage: { ...makeFacility({}).usage, individualUse: false },
  });
  const undocumented = makeFacility({ id: 'unknown', usage: { ...makeFacility({}).usage, individualUse: null } });

  it('onlyIndividualUseはtrueの施設だけを返す。false/nullは対象外', () => {
    const result = searchFacilitiesInMemory([documented, documentedFalse, undocumented], {
      onlyIndividualUse: true,
    });
    expect(result.map((f) => f.id)).toEqual(['yes']);
  });

  it('個人利用未確認施設は「利用不可」としては除外されない（絞り込みをかけなければ表示される）', () => {
    const result = searchFacilitiesInMemory([documented, documentedFalse, undocumented], {});
    expect(result.map((f) => f.id).sort()).toEqual(['no', 'unknown', 'yes']);
  });

  it('情報未確認の状態(status=unknown)は「利用不可」として隠されない', () => {
    const unknownStatus = makeFacility({ id: 'status-unknown', status: 'unknown' });
    const result = searchFacilitiesInMemory([unknownStatus], { hideDefinitelyUnavailable: true });
    expect(result.map((f) => f.id)).toEqual(['status-unknown']);
  });

  it('確定的に利用不可(schoolOnly等)な施設はhideDefinitelyUnavailableで隠れる', () => {
    const schoolOnly = makeFacility({ id: 'school-only', status: 'schoolOnly' });
    const result = searchFacilitiesInMemory([schoolOnly], { hideDefinitelyUnavailable: true });
    expect(result).toHaveLength(0);
  });
});

describe('searchFacilitiesInMemory: 座標null', () => {
  it('座標が無い施設も検索結果に含まれる（座標の有無で除外しない）', () => {
    const noCoords = makeFacility({ id: 'no-coords', latitude: null, longitude: null });
    const result = searchFacilitiesInMemory([noCoords], {});
    expect(result).toHaveLength(1);
  });
});
