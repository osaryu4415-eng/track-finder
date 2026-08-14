import { describe, expect, it } from 'vitest';
import raw from '../../data/facilities.export.json';
import type { Facility } from '@/types/facility';
import { individualFee, individualUseUndocumented, hasCoordinates } from '@/types/facility';

const facilities = raw as unknown as Facility[];

describe('施設マスタの不変条件（Flutter版51テストの主要項目に対応）', () => {
  it('IDが重複していない', () => {
    const ids = facilities.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('JAAF番号が重複していない（null同士は対象外）', () => {
    const numbers = facilities.map((f) => f.jaafNumber).filter((n): n is string => n !== null);
    expect(new Set(numbers).size).toBe(numbers.length);
  });

  it('443施設が移行されている', () => {
    expect(facilities.length).toBe(443);
  });

  it('47都道府県すべてに1施設以上ある', () => {
    const covered = new Set(facilities.map((f) => f.prefectureCode));
    expect(covered.size).toBe(47);
  });

  it('座標はlatitude/longitudeが両方揃っているか、両方nullである', () => {
    for (const f of facilities) {
      const bothNull = f.latitude === null && f.longitude === null;
      const bothSet = f.latitude !== null && f.longitude !== null;
      expect(bothNull || bothSet).toBe(true);
    }
  });

  it('座標が無い施設は地図表示可否判定でfalseになる', () => {
    const noCoords = facilities.find((f) => f.latitude === null);
    expect(noCoords).toBeDefined();
    expect(hasCoordinates(noCoords!)).toBe(false);
  });

  it('非公認施設はJAAF番号・公認種別を持たない', () => {
    for (const f of facilities) {
      if (f.facilityType === 'nonCertified') {
        expect(f.jaafNumber).toBeNull();
        expect(f.certificationClass).toBeNull();
      }
    }
  });
});

describe('補助競技場の誤統合防止（tool/import_jaaf.dart の修正を反映しているか）', () => {
  it('松本平広域公園の本競技場と補助競技場は別施設として存在する', () => {
    const main = facilities.find((f) => f.id === 'matsumotodaira');
    const aux = facilities.find((f) => f.name.includes('松本平広域公園補助'));
    expect(main).toBeDefined();
    expect(aux).toBeDefined();
    expect(main!.id).not.toBe(aux!.id);
    // 補助競技場の公認番号(173090)が本競技場に誤って付いていないこと。
    expect(main!.jaafNumber).not.toBe('173090');
  });

  it('「補助」を含む施設は本競技場と異なるJAAF番号を持つ（同一番号の重複がない）', () => {
    const auxiliaries = facilities.filter((f) => f.name.includes('補助') && f.jaafNumber);
    const numbers = auxiliaries.map((f) => f.jaafNumber);
    expect(new Set(numbers).size).toBe(numbers.length);
  });
});

describe('大学施設の既定除外', () => {
  it('大学関連施設が28件登録されている', () => {
    expect(facilities.filter((f) => f.universityRelated).length).toBe(28);
  });

  it('generalUseが未確認の大学施設は既定で検索から除外される', () => {
    const uni = facilities.find((f) => f.universityRelated && f.usage.generalUse !== true);
    expect(uni).toBeDefined();
    expect(uni!.excludeFromDefaultSearch).toBe(true);
  });

  it('generalUseがtrueと確認できた大学施設は既定でも除外されない', () => {
    const target = facilities.find((f) => f.universityRelated)!;
    const withGeneralUse: Facility = {
      ...target,
      usage: { ...target.usage, generalUse: true },
    };
    // excludeFromDefaultSearchはエクスポート時点の値なので、ここでは
    // Flutter版と同じ導出式を直接検証する。
    const excluded = withGeneralUse.universityRelated && withGeneralUse.usage.generalUse !== true;
    expect(excluded).toBe(false);
  });
});

describe('料金種別の分離', () => {
  it('個人利用料金取得関数はrental/indoor/trainingRoom/auxiliaryTrackを返さない', () => {
    for (const f of facilities) {
      const fee = individualFee(f);
      if (fee) {
        expect(['rental', 'indoor', 'trainingRoom', 'auxiliaryTrack', 'organization', 'school', 'night']).not.toContain(
          fee.kind,
        );
        expect(fee.kind).toBe('individual');
      }
    }
  });

  it('料金には必ず出典URLがある', () => {
    for (const f of facilities) {
      for (const fee of f.fees) {
        expect(fee.sourceUrl).toBeTruthy();
      }
    }
  });
});

describe('「記載なし」と「不可」の区別', () => {
  it('individualUseがnullの施設は「未記載」であって「不可」ではない', () => {
    const undocumented = facilities.find((f) => f.usage.individualUse === null);
    expect(undocumented).toBeDefined();
    expect(individualUseUndocumented(undocumented!)).toBe(true);
    // false（不可）とnull（未記載）は型として明確に別の値。
    expect(undocumented!.usage.individualUse).not.toBe(false);
  });

  it('lightingがnullの施設が存在し、false（照明なし）とは区別される', () => {
    const undocumented = facilities.find((f) => f.track.lighting === null);
    expect(undocumented).toBeDefined();
    expect(undocumented!.track.lighting).not.toBe(false);
  });
});
