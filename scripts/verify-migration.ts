/**
 * Flutter版 → Web版のデータ移行検証。
 *
 *   npm run verify-migration
 *
 * data/facilities.export.json（tool/export_web_data.dart の出力）を読み込み、
 * 件数・都道府県数・公認/非公認件数・大学施設件数・JAAF番号件数・重複を集計する。
 * Flutter側の `flutter pub run tool/data_report.dart` /
 * `flutter pub run tool/validate_data.dart` の出力と目視で突き合わせる。
 * 不一致（ID重複・JAAF番号重複）があれば非ゼロ終了する。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Facility } from '../src/types/facility';

const path = join(__dirname, '..', 'data', 'facilities.export.json');
const facilities = JSON.parse(readFileSync(path, 'utf-8')) as Facility[];

const prefectures = new Set(facilities.map((f) => f.prefectureCode));
const certified = facilities.filter((f) => f.facilityType === 'certified');
const nonCertified = facilities.filter((f) => f.facilityType === 'nonCertified');
const university = facilities.filter((f) => f.universityRelated);
const jaafNumbered = facilities.filter((f) => f.jaafNumber !== null);

const idCounts = new Map<string, number>();
for (const f of facilities) idCounts.set(f.id, (idCounts.get(f.id) ?? 0) + 1);
const dupIds = [...idCounts.entries()].filter(([, n]) => n > 1);

const jaafCounts = new Map<string, string[]>();
for (const f of facilities) {
  if (!f.jaafNumber) continue;
  jaafCounts.set(f.jaafNumber, [...(jaafCounts.get(f.jaafNumber) ?? []), f.id]);
}
const dupJaaf = [...jaafCounts.entries()].filter(([, ids]) => ids.length > 1);

console.log('='.repeat(62));
console.log('Web版 移行検証サマリ');
console.log('='.repeat(62));
console.log(`総施設数             : ${facilities.length}`);
console.log(`カバー都道府県       : ${prefectures.size} / 47`);
console.log(`公認施設             : ${certified.length}`);
console.log(`非公認施設           : ${nonCertified.length}`);
console.log(`大学関連施設         : ${university.length}`);
console.log(`JAAF番号あり         : ${jaafNumbered.length}`);
console.log(`ID重複               : ${dupIds.length} 件`);
for (const [id, n] of dupIds) console.log(`  ! ${id} × ${n}`);
console.log(`JAAF番号重複         : ${dupJaaf.length} 件`);
for (const [num, ids] of dupJaaf) console.log(`  ! ${num} -> ${ids.join(', ')}`);

if (dupIds.length > 0 || dupJaaf.length > 0) {
  console.error('\n重複が検出されました。移行データを確認してください。');
  process.exit(1);
}

console.log('\n重複なし。');
