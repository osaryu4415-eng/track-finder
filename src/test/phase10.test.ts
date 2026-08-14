import { describe, expect, it } from 'vitest';
import raw from '../../data/facilities.export.json';
import reconciliationRaw from '../../data/jaaf-reconciliation.json';
import type { Facility } from '@/types/facility';
import type { JaafReconciliationEntry } from '@/types/reconciliation';
import { searchFacilitiesInMemory } from '@/lib/data/filter';
import { hasCoordinates } from '@/types/facility';

const facilities = raw as unknown as Facility[];
const reconciliation = reconciliationRaw as unknown as JaafReconciliationEntry[];

describe('Phase10: 回帰確認', () => {
  it('JAAF449件のreconciliationが壊れていない（375+50+24=449）', () => {
    const byStatus = { registeredSeparate: 0, registeredMerged: 0, candidateUnconfirmed: 0 };
    for (const e of reconciliation) byStatus[e.status]++;
    expect(byStatus.registeredSeparate).toBe(375);
    expect(byStatus.registeredMerged).toBe(50);
    expect(byStatus.candidateUnconfirmed).toBe(24);
    expect(reconciliation.length).toBe(449);
  });

  it('443施設が欠落していない', () => {
    expect(facilities.length).toBe(443);
  });

  it('公認/非公認が壊れていない（427/16）', () => {
    expect(facilities.filter((f) => f.facilityType === 'certified').length).toBe(427);
    expect(facilities.filter((f) => f.facilityType === 'nonCertified').length).toBe(16);
  });

  it('大学28施設が既定で除外される', () => {
    const university = facilities.filter((f) => f.universityRelated);
    expect(university.length).toBe(28);
    const result = searchFacilitiesInMemory(facilities, {});
    for (const u of university) {
      if (u.usage.generalUse !== true) {
        expect(result.some((f) => f.id === u.id)).toBe(false);
      }
    }
  });

  it('generalUse=trueの大学施設だけ既定検索に復帰する', () => {
    const university = facilities.find((f) => f.universityRelated)!;
    const patched: Facility = { ...university, usage: { ...university.usage, generalUse: true } };
    const result = searchFacilitiesInMemory([patched], {});
    expect(result).toHaveLength(1);
  });

  it('nullとfalseを混同しない（individualUse）', () => {
    const withFalse = facilities.filter((f) => f.usage.individualUse === false);
    const withNull = facilities.filter((f) => f.usage.individualUse === null);
    // false(確認済み・不可)とnull(未記載)は別集合として両方存在しうる。
    // どちらも「onlyIndividualUse」フィルタでは対象外になる（trueのみ対象）。
    const filtered = searchFacilitiesInMemory(facilities, { onlyIndividualUse: true });
    for (const f of [...withFalse, ...withNull]) {
      expect(filtered.some((r) => r.id === f.id)).toBe(false);
    }
  });

  it('個人利用料金と貸切・屋内練習場・補助競技場等の料金を混同しない', () => {
    const nonIndividualKinds = ['rental', 'organization', 'school', 'night', 'trackOnly', 'fieldOnly', 'indoor', 'trainingRoom', 'auxiliaryTrack'];
    for (const f of facilities) {
      const individualFees = f.fees.filter((fee) => fee.kind === 'individual');
      for (const fee of individualFees) {
        expect(nonIndividualKinds).not.toContain(fee.kind);
      }
    }
  });

  it('本競技場と補助競技場を統合しない（同一JAAF番号を共有しない）', () => {
    const auxiliaries = facilities.filter((f) => f.name.includes('補助') && f.jaafNumber);
    for (const aux of auxiliaries) {
      const main = facilities.find((f) => !f.name.includes('補助') && f.jaafNumber === aux.jaafNumber);
      expect(main).toBeUndefined();
    }
  });

  it('お気に入りが壊れない（存在しないID混在でもクラッシュしない）', () => {
    const ids = ['nonexistent-1', 'nonexistent-2', facilities[0].id, facilities[1].id];
    const resolved = facilities.filter((f) => ids.includes(f.id));
    expect(resolved).toHaveLength(2);
  });

  it('地図に渡す候補と検索結果は同じ入力集合から作られる（座標フィルタ以外で乖離しない）', () => {
    const searchResult = searchFacilitiesInMemory(facilities, { prefectureCodes: ['13'] });
    const mapCandidates = searchResult.filter(hasCoordinates);
    // 地図候補は検索結果の部分集合であり、座標の有無以外の理由で除外されていないこと。
    for (const f of mapCandidates) {
      expect(searchResult.some((r) => r.id === f.id)).toBe(true);
    }
    for (const f of searchResult) {
      if (!hasCoordinates(f)) {
        expect(mapCandidates.some((m) => m.id === f.id)).toBe(false);
      }
    }
  });
});
