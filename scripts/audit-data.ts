/**
 * 443施設の完全監査。
 *
 *   npm run audit-data
 *
 * 新機能を足す前に、現在のデータそのものの整合性を検証する。
 * 見つかった問題は「自動修正可能」（機械的に導出できる値の食い違いなど）と
 * 「人間確認が必要」（重複の可能性、住所の一致、名称類似など、判断を要するもの）
 * に分ける。**人間確認が必要な項目は推測で直さない。** 一覧を出すだけに留める。
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Facility } from '../src/types/facility';

const dataDir = join(__dirname, '..', 'data');
const facilities = JSON.parse(
  readFileSync(join(dataDir, 'facilities.export.json'), 'utf-8'),
) as Facility[];

interface Finding {
  category: string;
  severity: 'error' | 'needsReview' | 'info';
  facilityId?: string;
  message: string;
}

const findings: Finding[] = [];
function report(f: Finding) {
  findings.push(f);
}

// ── 1. ID重複 ──────────────────────────────────────────
{
  const counts = new Map<string, number>();
  for (const f of facilities) counts.set(f.id, (counts.get(f.id) ?? 0) + 1);
  for (const [id, n] of counts) {
    if (n > 1) report({ category: 'idDuplicate', severity: 'error', facilityId: id, message: `IDが${n}件重複` });
  }
}

// ── 2. JAAF番号重複 ────────────────────────────────────
{
  const byNumber = new Map<string, string[]>();
  for (const f of facilities) {
    if (!f.jaafNumber) continue;
    byNumber.set(f.jaafNumber, [...(byNumber.get(f.jaafNumber) ?? []), f.id]);
  }
  for (const [num, ids] of byNumber) {
    if (ids.length > 1) {
      report({ category: 'jaafNumberDuplicate', severity: 'error', message: `JAAF番号 ${num} が重複: ${ids.join(', ')}` });
    }
  }
}

// ── 3. 同一住所＋異なる施設ID（人間確認） ────────────────
//
// 同一の運動公園の中に本競技場と補助（第2）競技場が併設されている場合、
// 住所が一致するのは正常。JAAF公認番号が別なら別施設として扱うのが仕様なので、
// この組み合わせは needsReview ではなく info として報告する。
// **住所が同じというだけで統合してはならない。**
//
// 2026-08-14 に一次情報で確認済みの併設パターン:
// - 北上総合運動公園（岩手県北上市相去町高前檀地内）: 本競技場(031020) と
//   北上陸上補助競技場(033190) が併設。
//   出典: https://kitakami-kanko.jp/location/rikujohojo/ ,
//        https://www.city.kitakami.iwate.jp/life/soshikikarasagasu/sportssuishinka/shisetsukakari/2/5214.html
// - 兵庫県立三木総合防災公園（兵庫県三木市志染町三津田1708）: 陸上競技場(281070) と
//   第2陸上競技場(283150、第3種公認) が併設。
//   出典: https://www.hyogo-park.or.jp/mikisougou/ ,
//        https://ja.wikipedia.org/wiki/兵庫県立三木総合防災公園陸上競技場
const AUXILIARY_MARKER = /補助|第\s*[2２]|第二/;
{
  const byAddress = new Map<string, Facility[]>();
  for (const f of facilities) {
    // 都道府県名だけの住所（番地未取得）は汎用的すぎるため対象外にする。
    // これを含めると同じ県の「住所不明」施設同士が誤って全部重複扱いになる。
    if (f.address === f.prefectureName || f.address.length <= f.prefectureName.length + 3) continue;
    byAddress.set(f.address, [...(byAddress.get(f.address) ?? []), f]);
  }
  for (const [addr, list] of byAddress) {
    if (list.length <= 1) continue;

    const distinctJaafNumbers = new Set(list.map((f) => f.jaafNumber).filter(Boolean));
    const hasAuxiliary = list.some((f) => AUXILIARY_MARKER.test(f.name));
    const allNumbered = list.every((f) => f.jaafNumber !== null);
    // 全員がJAAF番号を持ち、それが全て異なり、片方が補助/第2 → 併設として正常。
    const isKnownCoLocation =
      hasAuxiliary && allNumbered && distinctJaafNumbers.size === list.length;

    report({
      category: isKnownCoLocation ? 'sameAddressCoLocatedFacilities' : 'sameAddressDifferentId',
      severity: isKnownCoLocation ? 'info' : 'needsReview',
      message: isKnownCoLocation
        ? `住所「${addr}」に本競技場と補助/第2競技場が併設（別施設として正常）: ${list.map((f) => `${f.id}(${f.name}/${f.jaafNumber})`).join(', ')}`
        : `住所「${addr}」が複数施設で重複: ${list.map((f) => `${f.id}(${f.name})`).join(', ')}`,
    });
  }
}

// ── 4. 本競技場と補助競技場の誤統合 ──────────────────────
{
  for (const aux of facilities.filter((f) => f.name.includes('補助') && f.jaafNumber)) {
    const main = facilities.find((f) => !f.name.includes('補助') && f.jaafNumber === aux.jaafNumber);
    if (main) {
      report({
        category: 'auxiliaryMergedWithMain',
        severity: 'error',
        facilityId: aux.id,
        message: `補助競技場 ${aux.id} と本競技場 ${main.id} が同一JAAF番号 ${aux.jaafNumber} を共有`,
      });
    }
  }
}

// ── 5. 大学施設の判定 ──────────────────────────────────
{
  for (const f of facilities) {
    const nameHasUniversity = /大学|大學/.test(f.name);
    if (nameHasUniversity && !f.universityRelated) {
      report({
        category: 'universityFlagMismatch',
        severity: 'needsReview',
        facilityId: f.id,
        message: `施設名に「大学」を含むが universityRelated=false: ${f.name}`,
      });
    }
  }
}

// ── 6. 公認/非公認の矛盾 ────────────────────────────────
{
  for (const f of facilities) {
    if (f.facilityType === 'nonCertified' && f.certificationClass !== null) {
      report({
        category: 'nonCertifiedHasClass',
        severity: 'error',
        facilityId: f.id,
        message: `非公認だが certificationClass=${f.certificationClass}`,
      });
    }
    if (f.facilityType === 'nonCertified' && f.jaafNumber !== null) {
      report({
        category: 'nonCertifiedHasJaafNumber',
        severity: 'error',
        facilityId: f.id,
        message: `非公認だが jaafNumber=${f.jaafNumber}`,
      });
    }
  }
}

// ── 7. JAAF番号があるのに公認扱いになっていない ───────────
{
  for (const f of facilities) {
    if (f.jaafNumber !== null && f.facilityType !== 'certified') {
      report({
        category: 'jaafNumberButNotCertified',
        severity: 'error',
        facilityId: f.id,
        message: `jaafNumber=${f.jaafNumber} だが facilityType=${f.facilityType}`,
      });
    }
  }
}

// ── 8. 個人利用料金とFeeKindの矛盾（人間確認） ────────────
//
// 「トレーニング室を除く」のように、他施設の料金では**ない**ことを明示する
// 除外表現は誤りではない。むしろ料金の範囲を正しく限定しているので、
// 除外表現が付いている場合は警告しない。
//
// 2026-08-14 に一次情報で確認済み:
// - haruno-kochi（高知県立春野総合運動公園）「共用の場合 児童・生徒70円／
//   その他の者180円（トレーニング室を除く）」は正しい。公式料金ページ上、
//   トレーニング室は児童・生徒130円／その他250円の別料金であり、
//   陸上競技場の共用料金(70/180円)には含まれない。
//   出典: https://www.kochi-haruno.org/info/charge
{
  const suspiciousWords = ['貸切', '貸し切り', '専用使用', '団体', '屋内練習場', 'トレーニング室', '補助競技場'];
  /** 「<語>を除く」「<語>は別料金」など、他施設ではないと明示している表現か。 */
  const isExcluded = (description: string, word: string) =>
    new RegExp(`${word}[^）)]{0,6}(を除く|除く|は別|別料金|を含まない|含まず)`).test(description);
  for (const f of facilities) {
    for (const fee of f.fees) {
      if (fee.kind !== 'individual') continue;
      const hit = suspiciousWords.find(
        (w) => fee.description.includes(w) && !isExcluded(fee.description, w),
      );
      if (hit) {
        report({
          category: 'individualFeeSuspiciousDescription',
          severity: 'needsReview',
          facilityId: f.id,
          message: `kind=individualだが説明文に「${hit}」を含む: ${fee.description}`,
        });
      }
    }
  }
}

// ── 9. generalUse=false と「公式記載なし」の混同 ─────────
// データ側:generalUseがfalseの件数を確認（falseは「公式確認済みで不可」のみを表すべき）。
{
  const falseCount = facilities.filter((f) => f.usage.generalUse === false).length;
  report({
    category: 'generalUseFalseCount',
    severity: 'info',
    message: `generalUse=false（公式確認済みで利用不可）: ${falseCount}件。falseはnull(未記載)と別に管理されている`,
  });
}

// ── 10. 緯度経度の範囲 ──────────────────────────────────
{
  // 日本の大まかな範囲（南鳥島・沖ノ鳥島などの離島を除く一般的な範囲）。
  const LAT_MIN = 24;
  const LAT_MAX = 46;
  const LNG_MIN = 122;
  const LNG_MAX = 154;
  for (const f of facilities) {
    if (f.latitude === null || f.longitude === null) continue;
    if (f.latitude < LAT_MIN || f.latitude > LAT_MAX || f.longitude < LNG_MIN || f.longitude > LNG_MAX) {
      report({
        category: 'coordinatesOutOfRange',
        severity: 'error',
        facilityId: f.id,
        message: `座標が日本の範囲外: (${f.latitude}, ${f.longitude})`,
      });
    }
    if ((f.latitude === null) !== (f.longitude === null)) {
      report({
        category: 'coordinatesPartiallyNull',
        severity: 'error',
        facilityId: f.id,
        message: '緯度経度の片方だけがnull',
      });
    }
  }
}

// ── 11. URLの形式 ───────────────────────────────────────
{
  const urlFields: [string, (f: Facility) => string | null][] = [
    ['officialUrl', (f) => f.officialUrl],
    ['officialAvailabilityUrl', (f) => f.officialAvailabilityUrl],
    ['reservationUrl', (f) => f.usage.reservationUrl],
  ];
  for (const f of facilities) {
    for (const [name, get] of urlFields) {
      const url = get(f);
      if (url && !/^https?:\/\//.test(url)) {
        report({
          category: 'invalidUrlFormat',
          severity: 'error',
          facilityId: f.id,
          message: `${name} がhttp(s)で始まらない: ${url}`,
        });
      }
    }
    for (const s of f.sources) {
      if (!/^https?:\/\//.test(s.url)) {
        report({ category: 'invalidUrlFormat', severity: 'error', facilityId: f.id, message: `sources[].url がhttp(s)で始まらない: ${s.url}` });
      }
    }
  }
}

// ── 12. 料金のsourceUrl欠落 ─────────────────────────────
{
  for (const f of facilities) {
    for (const fee of f.fees) {
      if (!fee.sourceUrl) {
        report({ category: 'feeMissingSourceUrl', severity: 'error', facilityId: f.id, message: `料金(${fee.kind})にsourceUrlが無い` });
      }
    }
  }
}

// ── 13. verification欠落 ────────────────────────────────
{
  const VALID = new Set(['officialVerified', 'officialPdf', 'governmentVerified', 'officialSearchResult', 'unverified']);
  for (const f of facilities) {
    if (!VALID.has(f.verification)) {
      report({ category: 'invalidVerification', severity: 'error', facilityId: f.id, message: `verificationが不正な値: ${f.verification}` });
    }
  }
}

// ── 14. checkedAt欠落（情報として集計のみ、エラーではない） ─
{
  const missing = facilities.filter((f) => f.lastCheckedAt === null).length;
  report({ category: 'lastCheckedAtMissing', severity: 'info', message: `lastCheckedAtが無い施設: ${missing}件` });
}

// ── 15. nullを勝手にfalseとして扱っているコード箇所 ───────
// ソース中に boolean|null のフィールドを `?? false` や `=== false` で
// 誤って落としている箇所が無いかを静的に走査する。
{
  const dangerousFields = ['individualUse', 'generalUse', 'lighting'];
  const srcDir = join(__dirname, '..', 'src');

  function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) return walk(p);
      return /\.(ts|tsx)$/.test(name) ? [p] : [];
    });
  }

  for (const file of walk(srcDir)) {
    const content = readFileSync(file, 'utf-8');
    for (const field of dangerousFields) {
      const coercionPattern = new RegExp(`${field}\\s*\\?\\?\\s*false`);
      if (coercionPattern.test(content)) {
        report({
          category: 'nullCoercedToFalseInCode',
          severity: 'error',
          message: `${file.replace(srcDir, 'src')} で ${field} を \`?? false\` で扱っている（nullとfalseを混同）`,
        });
      }
    }
  }
}

// ── 出力 ─────────────────────────────────────────────
const errors = findings.filter((f) => f.severity === 'error');
const needsReview = findings.filter((f) => f.severity === 'needsReview');
const infos = findings.filter((f) => f.severity === 'info');

writeFileSync(join(dataDir, 'audit-report.json'), JSON.stringify(findings, null, 2));

console.log('='.repeat(62));
console.log('443施設 完全監査レポート');
console.log('='.repeat(62));
console.log(`検証施設数: ${facilities.length}`);
console.log('');
console.log(`[自動修正すべきエラー] ${errors.length}件`);
for (const e of errors) console.log(`  ! [${e.category}] ${e.facilityId ? e.facilityId + ': ' : ''}${e.message}`);
console.log('');
console.log(`[人間確認が必要] ${needsReview.length}件（推測で自動修正しない）`);
for (const e of needsReview) console.log(`  ? [${e.category}] ${e.facilityId ? e.facilityId + ': ' : ''}${e.message}`);
console.log('');
console.log(`[参考情報] ${infos.length}件`);
for (const e of infos) console.log(`  - [${e.category}] ${e.message}`);

console.log('');
console.log(`出力: ${join(dataDir, 'audit-report.json')}`);

if (errors.length > 0) {
  console.error(`\n${errors.length}件のエラーがあります。`);
  process.exit(1);
}
console.log('\nエラーなし。');
