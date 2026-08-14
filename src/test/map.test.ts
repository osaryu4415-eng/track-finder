import { describe, expect, it } from 'vitest';
import raw from '../../data/facilities.export.json';
import type { Facility } from '@/types/facility';
import { hasCoordinates } from '@/types/facility';
import { searchFacilitiesInMemory } from '@/lib/data/filter';
import { isMapsConfigured, distanceKm } from '@/lib/maps';

const facilities = raw as unknown as Facility[];

/** FacilityMap が地図に出す集合（コンポーネント内の filter と同じ条件）。 */
function mapPins(input: Facility[]): Facility[] {
  return input.filter(hasCoordinates);
}

describe('地図: APIキー未設定でもUIが壊れない', () => {
  it('テスト環境ではAPIキーが未設定であり、プレースホルダー経路が選ばれる', () => {
    expect(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY).toBeUndefined();
    expect(isMapsConfigured()).toBe(false);
  });
});

describe('地図: 緯度経度がnullの施設にピンを立てない', () => {
  it('座標なし施設はピン集合に含まれない', () => {
    const noCoords = facilities.filter((f) => f.latitude === null || f.longitude === null);
    expect(noCoords.length).toBeGreaterThan(0);
    const pins = mapPins(facilities);
    for (const f of noCoords) {
      expect(pins.some((p) => p.id === f.id)).toBe(false);
    }
  });

  it('ピンは常に有効な緯度経度を持つ（推測座標を生成しない）', () => {
    for (const p of mapPins(facilities)) {
      expect(typeof p.latitude).toBe('number');
      expect(typeof p.longitude).toBe('number');
    }
  });
});

describe('地図: 検索フィルタと地図表示の一致', () => {
  it('大学施設は既定で地図にも出ない', () => {
    const searchResult = searchFacilitiesInMemory(facilities, {});
    const pins = mapPins(searchResult);
    for (const p of pins) {
      if (p.universityRelated) expect(p.usage.generalUse).toBe(true);
    }
  });

  it('大学施設を表示ONにすると、座標を持つ大学施設は地図にも出うる', () => {
    const shown = searchFacilitiesInMemory(facilities, { excludeUniversity: false });
    const hiddenByDefault = searchFacilitiesInMemory(facilities, {});
    expect(shown.length).toBeGreaterThan(hiddenByDefault.length);
  });

  it('非公認施設も地図に表示できる（公認/非公認はピン化の条件にならない）', () => {
    // 非公認は全18件。うち1件(関西大学千里山中央グランド)は大学施設のため
    // 既定検索では除外され17件になる。除外の理由は「非公認だから」ではない。
    expect(facilities.filter((f) => f.facilityType === 'nonCertified').length).toBe(18);

    const defaultSearch = searchFacilitiesInMemory(facilities, { facilityType: 'nonCertified' });
    expect(defaultSearch.length).toBe(17);
    expect(defaultSearch.every((f) => !f.universityRelated)).toBe(true);

    const withUniversity = searchFacilitiesInMemory(facilities, {
      facilityType: 'nonCertified',
      excludeUniversity: false,
    });
    expect(withUniversity.length).toBe(18);

    // 座標の有無だけがピン化の条件。
    const pins = mapPins(defaultSearch);
    for (const p of pins) expect(p.facilityType).toBe('nonCertified');
  });

  it('地図のピン数 = 検索結果のうち座標を持つ施設数（座標以外の理由で増減しない）', () => {
    for (const filter of [
      {},
      { facilityType: 'certified' as const },
      { facilityType: 'nonCertified' as const },
      { excludeUniversity: false },
      { prefectureCodes: ['13'] },
      { onlyIndividualUse: true },
      { onlyHasFee: true },
      { onlyLighting: true },
    ]) {
      const searchResult = searchFacilitiesInMemory(facilities, filter);
      const pins = mapPins(searchResult);
      const expected = searchResult.filter((f) => f.latitude !== null && f.longitude !== null).length;
      expect(pins.length).toBe(expected);
      // ピンはすべて検索結果の部分集合。
      for (const p of pins) expect(searchResult.some((r) => r.id === p.id)).toBe(true);
    }
  });
});

describe('地図: 本競技場と補助競技場は別ピン', () => {
  it('同一住所に併設された本競技場と補助競技場は、別々の施設として扱われる', () => {
    const pairs = [
      ['jaaf-031020', 'jaaf-033190'], // 北上総合運動公園
      ['jaaf-281070', 'jaaf-283150'], // 兵庫県立三木総合防災公園
    ];
    for (const [mainId, auxId] of pairs) {
      const main = facilities.find((f) => f.id === mainId);
      const aux = facilities.find((f) => f.id === auxId);
      expect(main, mainId).toBeDefined();
      expect(aux, auxId).toBeDefined();
      expect(main!.id).not.toBe(aux!.id);
      expect(main!.jaafNumber).not.toBe(aux!.jaafNumber);
      // 住所が同じでも統合しない。
      expect(main!.address).toBe(aux!.address);
    }
  });
});

describe('地図: 距離計算', () => {
  it('東京駅〜横浜駅がおおよそ27〜30km', () => {
    const tokyo = { latitude: 35.6812, longitude: 139.7671 };
    const yokohama = { latitude: 35.4657, longitude: 139.6223 };
    const d = distanceKm(tokyo, yokohama);
    expect(d).toBeGreaterThan(25);
    expect(d).toBeLessThan(32);
  });

  it('同一地点は0km', () => {
    const p = { latitude: 35.0, longitude: 139.0 };
    expect(distanceKm(p, p)).toBeCloseTo(0, 5);
  });
});
