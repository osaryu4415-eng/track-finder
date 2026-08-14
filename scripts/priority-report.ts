/**
 * データ調査の優先順位をCLIで確認する。
 *
 *   npm run priority-report [-- --limit 30]
 *
 * 値を推測して埋めるための機能ではない。次に公式サイトを確認すべき施設を
 * 機械的に並べるだけ。/admin/completeness と同じロジック（src/lib/completeness.ts）を使う。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Facility } from '../src/types/facility';
import { prioritize, TRACKED_FIELD_LABEL, FIELD_STATUS_LABEL, TRACKED_FIELDS } from '../src/lib/completeness';

const limitArg = process.argv.indexOf('--limit');
const limit = limitArg >= 0 ? Number(process.argv[limitArg + 1]) : 30;

const facilities = JSON.parse(
  readFileSync(join(__dirname, '..', 'data', 'facilities.export.json'), 'utf-8'),
) as Facility[];

const prioritized = prioritize(facilities).slice(0, limit);

console.log('='.repeat(74));
console.log(`データ調査の優先順位（上位${limit}件 / 全${facilities.length}件）`);
console.log('='.repeat(74));
for (const { facility, completeness, score } of prioritized) {
  console.log(
    `[score ${score.toFixed(2)}] ${facility.prefectureName} ${facility.name} ` +
      `(充足率 ${Math.round(completeness.completenessRatio * 100)}%)`,
  );
  const missing = TRACKED_FIELDS.filter(
    (f) => completeness.fields[f] === 'needsReview' || completeness.fields[f] === 'unlisted',
  );
  if (missing.length > 0) {
    console.log(
      `  未確認: ${missing.map((f) => `${TRACKED_FIELD_LABEL[f]}(${FIELD_STATUS_LABEL[completeness.fields[f]]})`).join(', ')}`,
    );
  }
}
