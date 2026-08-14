import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Facility } from '@/types/facility';
import type { JaafReconciliationEntry } from '@/types/reconciliation';

const dataDir = join(__dirname, '..', '..', 'data');
const facilities = JSON.parse(
  readFileSync(join(dataDir, 'facilities.export.json'), 'utf-8'),
) as Facility[];
const reconciliation = JSON.parse(
  readFileSync(join(dataDir, 'jaaf-reconciliation.json'), 'utf-8'),
) as JaafReconciliationEntry[];

describe('JAAF449件とWeb443施設の差分（再現可能性）', () => {
  it('JAAF照合データは449件ちょうど', () => {
    expect(reconciliation.length).toBe(449);
  });

  it('登録件数の内訳を足すと449になる', () => {
    const counts = { registeredSeparate: 0, registeredMerged: 0, candidateUnconfirmed: 0 };
    for (const e of reconciliation) counts[e.status]++;
    expect(counts.registeredSeparate + counts.registeredMerged + counts.candidateUnconfirmed).toBe(449);
  });

  it('registeredSeparate + registeredMerged の件数が、施設マスタでJAAF番号を持つ件数と一致する', () => {
    const registered = reconciliation.filter(
      (e) => e.status === 'registeredSeparate' || e.status === 'registeredMerged',
    ).length;
    const numbered = facilities.filter((f) => f.jaafNumber !== null).length;
    expect(numbered).toBe(registered);
  });

  it('candidateUnconfirmed の施設はどの施設のjaafNumberにも現れない（推測で付与していない）', () => {
    const candidateNumbers = new Set(
      reconciliation.filter((e) => e.status === 'candidateUnconfirmed').map((e) => e.jaafNumber),
    );
    for (const f of facilities) {
      if (f.jaafNumber) expect(candidateNumbers.has(f.jaafNumber)).toBe(false);
    }
  });

  it('445（Web施設数）と449（JAAF掲載数）の差は、JAAF一覧に無い独自登録施設の数で説明できる', () => {
    // Web側の445件のうち、JAAF番号を持つのは425件（registeredSeparate 375 + registeredMerged 50）。
    // 残り20件はJAAF一覧に無い、または未確定のため番号を持たない独自登録施設
    // （東新小岩運動場・和田堀公園第２陸上競技場を追加した分、18→20に増加）。
    const nonJaafNumbered = facilities.filter((f) => f.jaafNumber === null).length;
    expect(facilities.length).toBe(445);
    expect(nonJaafNumbered).toBe(445 - 425);
  });
});
