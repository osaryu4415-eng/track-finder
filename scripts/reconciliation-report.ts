/**
 * JAAF449件とWeb施設マスタの完全なreconciliationレポート。
 *
 *   npm run reconciliation-report
 *
 * data/jaaf-reconciliation.json（Dart側 tool/import_jaaf.dart --emit-reconciliation の出力）
 * と data/facilities.export.json を突き合わせ、JAAF番号・JAAF施設名・Web施設ID・
 * Web施設名・都道府県・市区町村・マッチ方法・マッチ確度・未確定理由を1行にまとめる。
 * 出力: data/jaaf-reconciliation-detailed.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Facility } from '../src/types/facility';
import type { JaafReconciliationEntry } from '../src/types/reconciliation';

const dataDir = join(__dirname, '..', 'data');
const facilities = JSON.parse(
  readFileSync(join(dataDir, 'facilities.export.json'), 'utf-8'),
) as Facility[];
const reconciliation = JSON.parse(
  readFileSync(join(dataDir, 'jaaf-reconciliation.json'), 'utf-8'),
) as JaafReconciliationEntry[];

const byId = new Map(facilities.map((f) => [f.id, f]));

interface DetailedRow {
  jaafNumber: string;
  jaafName: string;
  prefectureCode: string;
  prefectureName: string;
  status: JaafReconciliationEntry['status'];
  matchMethod: JaafReconciliationEntry['matchMethod'];
  matchConfidence: JaafReconciliationEntry['matchConfidence'];
  unresolvedReason: JaafReconciliationEntry['unresolvedReason'];
  webFacilityId: string | null;
  webFacilityName: string | null;
  webCity: string | null;
  /** candidateUnconfirmedのとき、候補ごとの詳細。 */
  candidates: { facilityId: string; name: string; city: string }[] | null;
}

const detailed: DetailedRow[] = reconciliation.map((e) => {
  const matched = e.matchedFacilityId ? byId.get(e.matchedFacilityId) : undefined;
  const candidates = e.candidateFacilityIds
    ?.map((id) => byId.get(id))
    .filter((f): f is Facility => f !== undefined)
    .map((f) => ({ facilityId: f.id, name: f.name, city: f.city }));

  return {
    jaafNumber: e.jaafNumber,
    jaafName: e.name,
    prefectureCode: e.prefectureCode,
    prefectureName: e.prefectureName,
    status: e.status,
    matchMethod: e.matchMethod,
    matchConfidence: e.matchConfidence,
    unresolvedReason: e.unresolvedReason,
    webFacilityId: matched?.id ?? null,
    webFacilityName: matched?.name ?? null,
    webCity: matched?.city ?? null,
    candidates: candidates ?? null,
  };
});

const outPath = join(dataDir, 'jaaf-reconciliation-detailed.json');
writeFileSync(outPath, JSON.stringify(detailed, null, 2));

const byStatus = { registeredSeparate: 0, registeredMerged: 0, candidateUnconfirmed: 0 };
const byReason = { ambiguousMultipleCandidates: 0, cityMismatchOrUnconfirmed: 0 };
for (const e of reconciliation) {
  byStatus[e.status]++;
  if (e.unresolvedReason) byReason[e.unresolvedReason]++;
}

console.log('='.repeat(62));
console.log('JAAF449件 完全reconciliationレポート');
console.log('='.repeat(62));
console.log(`出力先: ${outPath}`);
console.log('');
console.log(`独立登録 (newFacility, confidence n/a)      : ${byStatus.registeredSeparate}`);
console.log(`既存施設へ統合 (nameAndCity, confidence high): ${byStatus.registeredMerged}`);
console.log(`未確定候補 (nameOnly, confidence low)        : ${byStatus.candidateUnconfirmed}`);
console.log(`  内訳 - 候補は1件だが市区町村で確証が取れない: ${byReason.cityMismatchOrUnconfirmed}`);
console.log(`  内訳 - 候補が複数あり判断できない            : ${byReason.ambiguousMultipleCandidates}`);
console.log(`合計                                          : ${reconciliation.length} / 449`);
console.log('');
console.log('未確定候補の詳細（先頭10件）:');
for (const row of detailed.filter((r) => r.status === 'candidateUnconfirmed').slice(0, 10)) {
  console.log(
    `  [${row.jaafNumber}] JAAF:${row.jaafName} (${row.prefectureName}) ` +
      `<-> 候補: ${row.candidates?.map((c) => `${c.facilityId}:${c.name}(${c.city})`).join(', ')}`,
  );
}
