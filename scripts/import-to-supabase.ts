/**
 * data/facilities.export.json → Supabase への投入。
 *
 *   npm run supabase:dry-run   # 何も書き込まない。検証だけ行う
 *   npm run supabase:import    # 実際に投入する
 *
 * 事前に .env.local に NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY を
 * 設定し、supabase/migrations/0001〜0003 を対象プロジェクトへ適用しておくこと。
 * どちらも無ければ即座にエラーで止まる（ローカルJSON運用を壊さない）。
 *
 * 安全のため必ず次の順で進む:
 *   1. ローカルJSONの整合性検証（ID重複・JAAF番号重複・null/false混同が無いか）
 *   2. Supabase接続確認と現在の件数取得（何もまだ書き込まない）
 *   3. --dry-run ならここで停止。投入予定件数を表示して終了
 *   4. 実投入（upsert。既存データを勝手に消さない。fees/sourcesだけ施設単位で再構築）
 *   5. 投入後、件数・公認/非公認・大学関連・JAAF番号ありをJSON側と再照合
 *
 * upsert（id基準）で投入するため、再実行しても重複しない。
 */
import { config } from 'dotenv';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import type { Facility } from '../src/types/facility';

config({ path: join(__dirname, '..', '.env.local'), quiet: true });

const DRY_RUN = process.argv.includes('--dry-run');

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    '[エラー] NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY が未設定です。\n' +
      '.env.local を用意し、Supabaseプロジェクトの接続情報を入れてから再実行してください。\n' +
      '（.env.local はコミットされません。 .env.local.example を参照。）\n' +
      '実DBに一切触れていません。',
  );
  process.exit(1);
}

const supabase = createClient(url, serviceKey);

function loadFacilities(): Facility[] {
  const path = join(__dirname, '..', 'data', 'facilities.export.json');
  return JSON.parse(readFileSync(path, 'utf-8')) as Facility[];
}

/** Step 1: ローカルJSON自体の整合性検証。DBには一切アクセスしない。 */
function validateLocal(facilities: Facility[]): boolean {
  console.log('='.repeat(70));
  console.log('Step 1/5: ローカルJSONの整合性検証（DB未接続）');
  console.log('='.repeat(70));

  let ok = true;

  const idCounts = new Map<string, number>();
  for (const f of facilities) idCounts.set(f.id, (idCounts.get(f.id) ?? 0) + 1);
  const dupIds = [...idCounts.entries()].filter(([, n]) => n > 1);
  if (dupIds.length > 0) {
    ok = false;
    console.error(`✗ ID重複: ${dupIds.map(([id]) => id).join(', ')}`);
  } else {
    console.log(`✓ ID重複なし（${facilities.length}件）`);
  }

  const jaafCounts = new Map<string, string[]>();
  for (const f of facilities) {
    if (!f.jaafNumber) continue;
    jaafCounts.set(f.jaafNumber, [...(jaafCounts.get(f.jaafNumber) ?? []), f.id]);
  }
  const dupJaaf = [...jaafCounts.entries()].filter(([, ids]) => ids.length > 1);
  if (dupJaaf.length > 0) {
    ok = false;
    console.error(`✗ JAAF番号重複: ${dupJaaf.map(([n]) => n).join(', ')}`);
  } else {
    console.log(`✓ JAAF番号重複なし`);
  }

  const badNonCertified = facilities.filter(
    (f) => f.facilityType === 'nonCertified' && (f.jaafNumber !== null || f.certificationClass !== null),
  );
  if (badNonCertified.length > 0) {
    ok = false;
    console.error(`✗ 非公認なのにJAAF情報を持つ施設: ${badNonCertified.map((f) => f.id).join(', ')}`);
  } else {
    console.log('✓ 公認/非公認とJAAF情報の矛盾なし');
  }

  const partialCoords = facilities.filter((f) => (f.latitude === null) !== (f.longitude === null));
  if (partialCoords.length > 0) {
    ok = false;
    console.error(`✗ 緯度経度が片方だけnullの施設: ${partialCoords.map((f) => f.id).join(', ')}`);
  } else {
    console.log('✓ 緯度経度はnull/両方ありのどちらか（推測補完なし）');
  }

  // null と false が別々に存在すること（falseに丸められていないか）を確認。
  const hasNullIndividualUse = facilities.some((f) => f.usage.individualUse === null);
  if (!hasNullIndividualUse) {
    ok = false;
    console.error('✗ individualUse=null の施設が1件も無い（falseに丸められた疑い）');
  } else {
    console.log('✓ individualUse に null（未記載）が保持されている（falseと別）');
  }

  console.log('');
  return ok;
}

/** Step 2: Supabase接続確認。まだ何も書き込まない。 */
async function checkConnection(): Promise<{ existingCount: number }> {
  console.log('='.repeat(70));
  console.log('Step 2/5: Supabase接続確認（まだ書き込みません）');
  console.log('='.repeat(70));

  const { count, error } = await supabase.from('facilities').select('*', { count: 'exact', head: true });
  if (error) {
    console.error(
      '✗ facilities テーブルにアクセスできません。' +
        'supabase/migrations/0001〜0003 を適用済みか確認してください。',
    );
    throw error;
  }
  console.log(`✓ 接続成功。現在のSupabase側 facilities 件数: ${count ?? 0}`);
  console.log('');
  return { existingCount: count ?? 0 };
}

async function importRows(facilities: Facility[]) {
  console.log('='.repeat(70));
  console.log('Step 4/5: 投入');
  console.log('='.repeat(70));

  const facilityRows = facilities.map((f) => ({
    id: f.id,
    name: f.name,
    official_name: f.officialName,
    prefecture_code: f.prefectureCode,
    prefecture_name: f.prefectureName,
    city: f.city,
    address: f.address,
    postal_code: f.postalCode,
    phone: f.phone,
    latitude: f.latitude,
    longitude: f.longitude,
    coordinates_approximate: f.coordinatesApproximate,
    facility_type: f.facilityType,
    certification_class: f.certificationClass,
    certification_text: f.certificationText,
    jaaf_number: f.jaafNumber,
    jaaf_valid_from: f.jaafValidFrom,
    jaaf_valid_until: f.jaafValidUntil,
    ownership: f.ownership,
    university_related: f.universityRelated,
    needs_ownership_review: f.needsOwnershipReview,
    status: f.status,
    suspended_from: f.suspendedFrom,
    suspended_until: f.suspendedUntil,
    suspension_reason: f.suspensionReason,
    operator: f.operator,
    official_url: f.officialUrl,
    official_availability_url: f.officialAvailabilityUrl,
    verification: f.verification,
    last_checked_at: f.lastCheckedAt,
    fee_note: f.feeNote,
  }));

  // facilities を先に確定させてから子テーブルを入れる（外部キー制約のため）。
  // upsert なので、既存行はid一致で更新されるだけで、他施設の行は消えない。
  const { error: facilitiesError } = await supabase
    .from('facilities')
    .upsert(facilityRows, { onConflict: 'id' });
  if (facilitiesError) throw facilitiesError;
  console.log(`facilities: ${facilityRows.length}件 投入完了`);

  const trackRows = facilities.map((f) => ({
    facility_id: f.id,
    has_400m_track: f.track.has400mTrack,
    track_length: f.track.trackLength,
    lanes: f.track.lanes,
    surface: f.track.surface,
    lighting: f.track.lighting,
  }));
  const { error: tracksError } = await supabase
    .from('tracks')
    .upsert(trackRows, { onConflict: 'facility_id' });
  if (tracksError) throw tracksError;
  console.log(`tracks: ${trackRows.length}件 投入完了`);

  const usageRows = facilities.map((f) => ({
    facility_id: f.id,
    individual_use: f.usage.individualUse,
    general_use: f.usage.generalUse,
    opening_hours: f.usage.openingHours,
    closed_days: f.usage.closedDays,
    reservation_url: f.usage.reservationUrl,
    reservation_required: f.usage.reservationRequired,
  }));
  const { error: usageError } = await supabase
    .from('usage')
    .upsert(usageRows, { onConflict: 'facility_id' });
  if (usageError) throw usageError;
  console.log(`usage: ${usageRows.length}件 投入完了`);

  // fees/sources/aliases は「施設ごとに全消し→入れ直し」にする。upsertのキーが
  // 無い（1施設に複数行）ため、再実行時の重複を避けるにはこれが一番安全。
  // 対象は今回投入する施設のIDに限定し、無関係な施設の行を消さない。
  const facilityIds = facilities.map((f) => f.id);

  const { error: deleteFeesError } = await supabase.from('fees').delete().in('facility_id', facilityIds);
  if (deleteFeesError) throw deleteFeesError;
  const feeRows = facilities.flatMap((f) =>
    f.fees.map((fee) => ({
      facility_id: f.id,
      kind: fee.kind,
      amount: fee.amount,
      unit: fee.unit,
      target: fee.target,
      conditions: fee.conditions,
      description: fee.description,
      source_url: fee.sourceUrl,
      verification: fee.verification,
      checked_at: fee.checkedAt,
    })),
  );
  if (feeRows.length > 0) {
    const { error } = await supabase.from('fees').insert(feeRows);
    if (error) throw error;
  }
  console.log(`fees: ${feeRows.length}件 投入完了`);

  const { error: deleteSourcesError } = await supabase.from('sources').delete().in('facility_id', facilityIds);
  if (deleteSourcesError) throw deleteSourcesError;
  const sourceRows = facilities.flatMap((f) =>
    f.sources.map((s) => ({
      facility_id: f.id,
      type: s.type,
      name: s.name,
      url: s.url,
      checked_at: s.checkedAt,
      is_primary: s.isPrimary,
    })),
  );
  if (sourceRows.length > 0) {
    const { error } = await supabase.from('sources').insert(sourceRows);
    if (error) throw error;
  }
  console.log(`sources: ${sourceRows.length}件 投入完了`);

  const { error: deleteAliasesError } = await supabase
    .from('facility_aliases')
    .delete()
    .in('facility_id', facilityIds);
  if (deleteAliasesError) throw deleteAliasesError;
  const aliasRows = facilities.flatMap((f) => f.aliases.map((alias) => ({ facility_id: f.id, alias })));
  if (aliasRows.length > 0) {
    const { error } = await supabase.from('facility_aliases').insert(aliasRows);
    if (error) throw error;
  }
  console.log(`facility_aliases: ${aliasRows.length}件 投入完了`);
  console.log('');
}

async function verifyAfterImport(facilities: Facility[]) {
  console.log('='.repeat(70));
  console.log('Step 5/5: 投入後の件数照合');
  console.log('='.repeat(70));

  const { count: facilityCount, error: countError } = await supabase
    .from('facilities')
    .select('*', { count: 'exact', head: true });
  if (countError) throw countError;

  const { count: certifiedCount, error: certifiedError } = await supabase
    .from('facilities')
    .select('*', { count: 'exact', head: true })
    .eq('facility_type', 'certified');
  if (certifiedError) throw certifiedError;

  const { count: nonCertifiedCount, error: nonCertifiedError } = await supabase
    .from('facilities')
    .select('*', { count: 'exact', head: true })
    .eq('facility_type', 'nonCertified');
  if (nonCertifiedError) throw nonCertifiedError;

  const { count: universityCount, error: universityError } = await supabase
    .from('facilities')
    .select('*', { count: 'exact', head: true })
    .eq('university_related', true);
  if (universityError) throw universityError;

  const { count: jaafNumberCount, error: jaafNumberError } = await supabase
    .from('facilities')
    .select('*', { count: 'exact', head: true })
    .not('jaaf_number', 'is', null);
  if (jaafNumberError) throw jaafNumberError;

  const expected = {
    total: facilities.length,
    certified: facilities.filter((f) => f.facilityType === 'certified').length,
    nonCertified: facilities.filter((f) => f.facilityType === 'nonCertified').length,
    university: facilities.filter((f) => f.universityRelated).length,
    jaafNumbered: facilities.filter((f) => f.jaafNumber !== null).length,
  };

  console.log(`総施設数     : JSON ${expected.total}  / Supabase ${facilityCount}`);
  console.log(`公認施設数   : JSON ${expected.certified}  / Supabase ${certifiedCount}`);
  console.log(`非公認施設数 : JSON ${expected.nonCertified}  / Supabase ${nonCertifiedCount}`);
  console.log(`大学関連数   : JSON ${expected.university}  / Supabase ${universityCount}`);
  console.log(`JAAF番号あり : JSON ${expected.jaafNumbered}  / Supabase ${jaafNumberCount}`);

  const mismatches = [
    ['総施設数', expected.total, facilityCount],
    ['公認施設数', expected.certified, certifiedCount],
    ['非公認施設数', expected.nonCertified, nonCertifiedCount],
    ['大学関連数', expected.university, universityCount],
    ['JAAF番号あり', expected.jaafNumbered, jaafNumberCount],
  ].filter(([, a, b]) => a !== b);

  console.log('');
  if (mismatches.length > 0) {
    console.error('件数が一致しない項目があります:');
    for (const [label, a, b] of mismatches) console.error(`  ${label}: JSON=${a} Supabase=${b}`);
    process.exit(1);
  }
  console.log('すべて一致しました。');
}

async function main() {
  const facilities = loadFacilities();
  console.log(`対象: data/facilities.export.json（${facilities.length}件）`);
  console.log(DRY_RUN ? 'モード: --dry-run（書き込みなし）' : 'モード: 実投入');
  console.log('');

  if (!validateLocal(facilities)) {
    console.error('ローカルJSONの検証に失敗しました。投入を中止します。');
    process.exit(1);
  }

  const { existingCount } = await checkConnection();

  console.log('='.repeat(70));
  console.log('Step 3/5: 投入予定の確認');
  console.log('='.repeat(70));
  console.log(`投入予定: ${facilities.length}件（Supabase側の現在の件数: ${existingCount}）`);
  console.log('facilities/tracks/usage は id基準の upsert（既存行は更新、他施設は影響なし）');
  console.log('fees/sources/facility_aliases は対象施設ぶんのみ削除→再投入');
  console.log('');

  if (DRY_RUN) {
    console.log('--dry-run のため、ここで終了します。実際の書き込みは行っていません。');
    console.log('実投入するには: npm run supabase:import');
    return;
  }

  await importRows(facilities);
  await verifyAfterImport(facilities);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
