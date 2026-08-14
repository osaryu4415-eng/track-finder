import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import raw from '../../data/facilities.export.json';
import type { Facility } from '@/types/facility';

const facilities = raw as unknown as Facility[];
const migrationsDir = join(__dirname, '..', '..', 'supabase', 'migrations');
const sqlFiles = readdirSync(migrationsDir).sort();
const sql = sqlFiles.map((f) => readFileSync(join(migrationsDir, f), 'utf-8')).join('\n');

/**
 * Supabase未接続のため実DBには投入していない。
 * ここでは「投入したときに壊れないこと」をローカルで機械検証する。
 */
describe('Supabase migration: 構成の検証', () => {
  it('migrationファイルが連番で存在する', () => {
    expect(sqlFiles).toEqual(['0001_init.sql', '0002_normalize.sql', '0003_rls.sql']);
  });

  it('必要なテーブルが定義されている', () => {
    for (const table of [
      'facilities',
      'tracks',
      'usage',
      'fees',
      'sources',
      'facility_aliases',
      'facility_verifications',
      'prefectures',
    ]) {
      expect(sql, `${table} テーブルが無い`).toContain(`create table ${table}`);
    }
  });

  it('facilities.id が主キー、jaaf_number が UNIQUE（重複INSERTを構造的に防ぐ）', () => {
    expect(sql).toMatch(/id text primary key/);
    expect(sql).toMatch(/jaaf_number text unique/);
  });

  it('緯度経度は「両方null」か「両方あり」のみ許す制約がある', () => {
    expect(sql).toContain('coordinates_both_or_neither');
    expect(sql).toMatch(/\(latitude is null\) = \(longitude is null\)/);
  });

  it('非公認施設がJAAF情報を持てない制約がある', () => {
    expect(sql).toContain('non_certified_has_no_jaaf');
  });

  it('boolean列にNOT NULL/DEFAULT falseが付いておらず、nullを保持できる', () => {
    // individual_use / general_use / lighting は3値(true/false/null)を保持する必要がある。
    // "not null" や "default false" が付いていたら null が false に潰れてしまう。
    for (const col of ['individual_use', 'general_use', 'lighting']) {
      const line = sql.split('\n').find((l) => l.trim().startsWith(col));
      expect(line, `${col} の定義が見つからない`).toBeDefined();
      expect(line!.toLowerCase(), `${col} が null を保持できない`).not.toContain('not null');
      expect(line!.toLowerCase(), `${col} に default false が付いている`).not.toContain('default false');
    }
  });

  it('RLSが全テーブルで有効化されている', () => {
    for (const table of [
      'facilities',
      'tracks',
      'usage',
      'fees',
      'sources',
      'facility_aliases',
      'facility_verifications',
      'prefectures',
    ]) {
      expect(sql, `${table} でRLS未有効`).toContain(`alter table ${table} enable row level security`);
    }
  });

  it('anonには読み取りポリシーのみで、書き込み(insert/update/delete)ポリシーが無い', () => {
    expect(sql).toContain('for select to anon');
    expect(sql).not.toMatch(/for (insert|update|delete) to anon/);
  });

  it('facility_verificationsにはanon向けポリシーを作らない（内部用のため）', () => {
    const policyLines = sql.split('\n').filter((l) => l.startsWith('create policy'));
    expect(policyLines.some((l) => l.includes('facility_verifications'))).toBe(false);
  });
});

describe('Supabase投入シミュレーション: 443施設を入れても壊れない', () => {
  it('facilities.id に重複が無い（主キー制約に違反しない）', () => {
    const ids = facilities.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('jaaf_number に重複が無い（UNIQUE制約に違反しない）', () => {
    const numbers = facilities.map((f) => f.jaafNumber).filter((n): n is string => n !== null);
    expect(new Set(numbers).size).toBe(numbers.length);
  });

  it('coordinates_both_or_neither 制約に違反する行が無い', () => {
    for (const f of facilities) {
      expect((f.latitude === null) === (f.longitude === null), f.id).toBe(true);
    }
  });

  it('non_certified_has_no_jaaf 制約に違反する行が無い', () => {
    for (const f of facilities) {
      if (f.facilityType !== 'certified') {
        expect(f.jaafNumber, f.id).toBeNull();
        expect(f.certificationClass, f.id).toBeNull();
      }
    }
  });

  it('prefecture_code がすべて prefectures マスタ（01〜47）に存在する', () => {
    for (const f of facilities) {
      const n = Number(f.prefectureCode);
      expect(Number.isInteger(n) && n >= 1 && n <= 47, `${f.id}: ${f.prefectureCode}`).toBe(true);
      expect(sql).toContain(`('${f.prefectureCode}',`);
    }
  });

  it('enum列の値がmigrationで定義した値の範囲に収まっている', () => {
    const facilityTypes = new Set(facilities.map((f) => f.facilityType));
    expect([...facilityTypes].every((t) => ['certified', 'nonCertified'].includes(t))).toBe(true);

    const certClasses = new Set(facilities.map((f) => f.certificationClass).filter(Boolean));
    const allowed = ['class1', 'class2', 'class3', 'class4', 'class4L', 'certifiedClassUnknown'];
    for (const c of certClasses) expect(allowed, `未定義のcertificationClass: ${c}`).toContain(c);

    const feeKinds = new Set(facilities.flatMap((f) => f.fees.map((x) => x.kind)));
    const allowedKinds = [
      'individual', 'general', 'rental', 'organization', 'school', 'night',
      'fieldOnly', 'trackOnly', 'indoor', 'trainingRoom', 'auxiliaryTrack',
    ];
    for (const k of feeKinds) expect(allowedKinds, `未定義のfeeKind: ${k}`).toContain(k);
  });

  it('大学施設の除外条件が保持される（university_related と general_use の両方が投入対象）', () => {
    // Supabase側では excludeFromDefaultSearch を保存せず、
    // university_related と usage.general_use から都度算出する（0001のビュー定義）。
    expect(sql).toContain('exclude_from_default_search');
    expect(sql).toMatch(/university_related and coalesce\(u\.general_use, false\) is not true/);

    const university = facilities.filter((f) => f.universityRelated);
    expect(university.length).toBe(28);
  });

  it('null と false が投入データ上で区別されている', () => {
    const hasNull = facilities.some((f) => f.usage.individualUse === null);
    expect(hasNull).toBe(true);
    // null を false に変換していないこと（null の件数が0になっていない）。
    expect(facilities.filter((f) => f.usage.individualUse === null).length).toBe(414);
    expect(facilities.filter((f) => f.usage.individualUse === true).length).toBe(29);
    expect(facilities.filter((f) => f.usage.individualUse === false).length).toBe(0);
  });
});
