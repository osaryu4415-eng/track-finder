/**
 * 施設データの自動検証。
 *
 *   npm run validate-data
 *
 * ID・JAAF番号の重複、住所+名称からの重複疑い、JAAF449件との整合性を検証する。
 * 確実な一致だけを見る（推測でのマッチングはしない）。エラーがあれば非ゼロ終了。
 */
import { readFileSync } from 'node:fs';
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

let errors = 0;
let warnings = 0;

function fail(msg: string) {
  console.error(`[エラー] ${msg}`);
  errors++;
}
function warn(msg: string) {
  console.warn(`[警告] ${msg}`);
  warnings++;
}

// ── ID重複 ──────────────────────────────────────────────
const idCounts = new Map<string, number>();
for (const f of facilities) idCounts.set(f.id, (idCounts.get(f.id) ?? 0) + 1);
for (const [id, n] of idCounts) if (n > 1) fail(`IDが重複: ${id} × ${n}`);

// ── JAAF番号重複 ────────────────────────────────────────
const jaafCounts = new Map<string, string[]>();
for (const f of facilities) {
  if (!f.jaafNumber) continue;
  jaafCounts.set(f.jaafNumber, [...(jaafCounts.get(f.jaafNumber) ?? []), f.id]);
}
for (const [num, ids] of jaafCounts) {
  if (ids.length > 1) fail(`JAAF番号が重複: ${num} -> ${ids.join(', ')}`);
}

// ── 補助競技場の誤統合チェック ──────────────────────────
// 「補助」を含む施設名の候補が、本競技場（補助を含まない同名施設）と
// 同じJAAF番号を共有していないことを確認する。
const auxiliaries = facilities.filter((f) => f.name.includes('補助') && f.jaafNumber);
for (const aux of auxiliaries) {
  const mainCandidate = facilities.find(
    (f) => !f.name.includes('補助') && f.jaafNumber === aux.jaafNumber,
  );
  if (mainCandidate) {
    fail(
      `補助競技場と本競技場が同一JAAF番号を共有: ${aux.id}(補助) と ${mainCandidate.id}(本競技場) が ${aux.jaafNumber}`,
    );
  }
}

// ── 名称+住所からの重複疑い（自動統合はしない、警告のみ） ──
const byPrefCity = new Map<string, Facility[]>();
for (const f of facilities) {
  const key = `${f.prefectureCode}:${f.city}`;
  byPrefCity.set(key, [...(byPrefCity.get(key) ?? []), f]);
}
function coreName(s: string): string {
  // 「補助」は意図的に残す。本競技場と補助競技場は別施設(仕様)であり、
  // ここを剥がすと両者が同名扱いになって誤った重複警告を出してしまう。
  return s
    .replace(/[\s　・･（）()〈〉「」\-−–—〜~]/g, '')
    .replace(/(陸上競技場|競技場|運動公園|総合|市営|県営|市立|県立)/g, '')
    .toLowerCase();
}
let possibleDuplicates = 0;
for (const list of byPrefCity.values()) {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = coreName(list[i].name);
      const b = coreName(list[j].name);
      if (a.length < 2 || b.length < 2) continue;
      if (a === b) {
        possibleDuplicates++;
        warn(`同一施設の可能性（統合はしない）: ${list[i].id} <-> ${list[j].id} (${list[i].name})`);
      }
    }
  }
}

// ── JAAF449件との整合性 ────────────────────────────────
if (reconciliation.length !== 449) {
  fail(`JAAF照合データが449件ではない: ${reconciliation.length}件`);
}
const byStatus = { registeredSeparate: 0, registeredMerged: 0, candidateUnconfirmed: 0 };
for (const e of reconciliation) byStatus[e.status]++;

const jaafNumbered = facilities.filter((f) => f.jaafNumber !== null).length;
const expectedNumbered = byStatus.registeredSeparate + byStatus.registeredMerged;
if (jaafNumbered !== expectedNumbered) {
  fail(
    `JAAF番号を持つ施設数(${jaafNumbered})が照合データの登録済み件数(${expectedNumbered})と一致しない`,
  );
}

console.log('='.repeat(62));
console.log('データ検証サマリ');
console.log('='.repeat(62));
console.log(`総施設数                     : ${facilities.length}`);
console.log(`JAAF449件 - 独立登録         : ${byStatus.registeredSeparate}`);
console.log(`JAAF449件 - 既存施設へ統合   : ${byStatus.registeredMerged}`);
console.log(`JAAF449件 - 未確定候補       : ${byStatus.candidateUnconfirmed}`);
console.log(`  (合計 ${byStatus.registeredSeparate + byStatus.registeredMerged + byStatus.candidateUnconfirmed} / 449)`);
console.log(`同一施設の可能性（要目視確認）: ${possibleDuplicates} 組`);
console.log(`エラー                       : ${errors} 件`);
console.log(`警告                         : ${warnings} 件`);

if (errors > 0) {
  console.error('\nエラーがあります。');
  process.exit(1);
}
console.log('\nエラーなし。');
