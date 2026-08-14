import { describe, expect, it } from 'vitest';
import raw from '../../data/facilities.export.json';
import type { Facility } from '@/types/facility';

const facilities = raw as unknown as Facility[];

describe('完全監査（scripts/audit-data.ts と同じ観点をテストにも残す）', () => {
  it('公認/非公認と JAAF番号・公認種別の矛盾が無い', () => {
    for (const f of facilities) {
      if (f.facilityType === 'nonCertified') {
        expect(f.certificationClass, `${f.id}: 非公認だがcertificationClassあり`).toBeNull();
        expect(f.jaafNumber, `${f.id}: 非公認だがjaafNumberあり`).toBeNull();
      }
      if (f.jaafNumber !== null) {
        expect(f.facilityType, `${f.id}: jaafNumberありだがnonCertified`).toBe('certified');
      }
    }
  });

  it('補助競技場が本競技場と同一JAAF番号を共有していない', () => {
    const auxiliaries = facilities.filter((f) => f.name.includes('補助') && f.jaafNumber);
    for (const aux of auxiliaries) {
      const main = facilities.find((f) => !f.name.includes('補助') && f.jaafNumber === aux.jaafNumber);
      expect(main, `${aux.id}が本競技場と番号を共有: ${main?.id}`).toBeUndefined();
    }
  });

  it('座標は日本の範囲内、または両方null', () => {
    for (const f of facilities) {
      expect(f.latitude === null).toBe(f.longitude === null);
      if (f.latitude !== null && f.longitude !== null) {
        expect(f.latitude).toBeGreaterThanOrEqual(24);
        expect(f.latitude).toBeLessThanOrEqual(46);
        expect(f.longitude).toBeGreaterThanOrEqual(122);
        expect(f.longitude).toBeLessThanOrEqual(154);
      }
    }
  });

  it('officialUrl / officialAvailabilityUrl / 予約URL / sourceのURLはhttp(s)始まり', () => {
    for (const f of facilities) {
      for (const url of [f.officialUrl, f.officialAvailabilityUrl, f.usage.reservationUrl]) {
        if (url) expect(url).toMatch(/^https?:\/\//);
      }
      for (const s of f.sources) expect(s.url).toMatch(/^https?:\/\//);
    }
  });

  it('料金には必ずsourceUrlがある', () => {
    for (const f of facilities) {
      for (const fee of f.fees) expect(fee.sourceUrl, `${f.id} fee`).toBeTruthy();
    }
  });

  it('verificationは既定の5値のいずれか', () => {
    const valid = new Set(['officialVerified', 'officialPdf', 'governmentVerified', 'officialSearchResult', 'unverified']);
    for (const f of facilities) expect(valid.has(f.verification), f.id).toBe(true);
  });

  it('名称に「大学」を含む施設はuniversityRelated=true', () => {
    for (const f of facilities) {
      if (/大学|大學/.test(f.name)) {
        expect(f.universityRelated, `${f.id}: ${f.name}`).toBe(true);
      }
    }
  });
});

describe('非公認施設が公認施設と同じフィールドで管理されている（Phase3）', () => {
  const nonCertified = facilities.filter((f) => f.facilityType === 'nonCertified');

  it('非公認施設が18件存在し、単純な「JAAF一覧に無い=非公認」だけでなく facilityType で明示的に管理されている', () => {
    expect(nonCertified.length).toBe(18);
    for (const f of nonCertified) {
      expect(f.certificationClass).toBeNull();
      expect(f.jaafNumber).toBeNull();
    }
  });

  it('非公認施設もtrack/usage/fees/officialUrl等、公認施設と同一のフィールド構造を持つ', () => {
    for (const f of nonCertified) {
      expect(f).toHaveProperty('track.has400mTrack');
      expect(f).toHaveProperty('track.lanes');
      expect(f).toHaveProperty('usage.individualUse');
      expect(f).toHaveProperty('usage.openingHours');
      expect(f).toHaveProperty('usage.reservationUrl');
      expect(Array.isArray(f.fees)).toBe(true);
      expect(f).toHaveProperty('officialUrl');
    }
  });

  it('「公認状態」と「JAAF情報の有無」は別軸: certificationClassはあるがjaafNumberが無い施設が存在する', () => {
    const certifiedWithoutNumber = facilities.filter(
      (f) => f.facilityType === 'certified' && f.certificationClass !== null && f.jaafNumber === null,
    );
    expect(certifiedWithoutNumber.length).toBeGreaterThan(0);
  });
});
