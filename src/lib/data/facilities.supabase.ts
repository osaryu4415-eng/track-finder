import { getSupabaseClient } from '@/lib/supabase/client';
import type { Facility, FacilityFee, FacilitySource } from '@/types/facility';
import type { FacilitySearchFilter } from './facilities.local';
import { searchFacilitiesInMemory } from './filter';

/**
 * Supabase実装。facilities/tracks/usage/fees/sources を1施設ぶん
 * まとめて取得し、facilities.local.ts と同じ Facility 形状に組み立てる。
 * ローカルJSON実装（facilities.local.ts）と同じシグネチャを保つことで、
 * facilities.ts の re-export先を差し替えるだけで切り替えられるようにする。
 *
 * この実装は `isSupabaseConfigured()` が true の場合のみ facilities.ts
 * から呼ばれる。未接続時にこのファイルの関数が呼ばれることはない。
 */

const SELECT = `
  *,
  tracks(*),
  usage(*),
  fees(*),
  sources(*),
  facility_aliases(alias)
`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function rowToFacility(row: any): Facility {
  const track = row.tracks ?? {};
  const usage = row.usage ?? {};
  return {
    id: row.id,
    name: row.name,
    officialName: row.official_name,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    aliases: (row.facility_aliases ?? []).map((a: any) => a.alias),
    prefectureCode: row.prefecture_code,
    prefectureName: row.prefecture_name,
    city: row.city,
    address: row.address,
    postalCode: row.postal_code,
    phone: row.phone,
    latitude: row.latitude,
    longitude: row.longitude,
    coordinatesApproximate: row.coordinates_approximate,
    facilityType: row.facility_type,
    certificationClass: row.certification_class,
    certificationText: row.certification_text,
    jaafNumber: row.jaaf_number,
    jaafValidFrom: row.jaaf_valid_from,
    jaafValidUntil: row.jaaf_valid_until,
    ownership: row.ownership,
    universityRelated: row.university_related,
    needsOwnershipReview: row.needs_ownership_review,
    excludeFromDefaultSearch: row.university_related && usage.general_use !== true,
    status: row.status,
    suspendedFrom: row.suspended_from,
    suspendedUntil: row.suspended_until,
    suspensionReason: row.suspension_reason,
    track: {
      has400mTrack: track.has_400m_track ?? false,
      trackLength: track.track_length ?? null,
      lanes: track.lanes ?? null,
      surface: track.surface ?? null,
      lighting: track.lighting ?? null,
    },
    usage: {
      individualUse: usage.individual_use ?? null,
      generalUse: usage.general_use ?? null,
      openingHours: usage.opening_hours ?? null,
      closedDays: usage.closed_days ?? null,
      reservationUrl: usage.reservation_url ?? null,
      reservationRequired: usage.reservation_required ?? null,
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    fees: (row.fees ?? []).map((f: any): FacilityFee => ({
      kind: f.kind,
      amount: f.amount,
      unit: f.unit,
      target: f.target,
      conditions: f.conditions,
      description: f.description,
      sourceUrl: f.source_url,
      verification: f.verification,
      checkedAt: f.checked_at,
    })),
    feeNote: row.fee_note ?? null,
    operator: row.operator,
    officialUrl: row.official_url,
    officialAvailabilityUrl: row.official_availability_url,
    verification: row.verification,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    sources: (row.sources ?? []).map((s: any): FacilitySource => ({
      type: s.type,
      name: s.name,
      url: s.url,
      checkedAt: s.checked_at,
      isPrimary: s.is_primary,
    })),
    lastCheckedAt: row.last_checked_at,
  };
}

function requireClient() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Supabaseが未接続です。isSupabaseConfigured()で確認してからこの実装を使ってください。',
    );
  }
  return client;
}

export async function getAllFacilities(): Promise<Facility[]> {
  const { data, error } = await requireClient().from('facilities').select(SELECT);
  if (error) throw error;
  return (data ?? []).map(rowToFacility);
}

export async function getFacilityById(id: string): Promise<Facility | null> {
  const { data, error } = await requireClient()
    .from('facilities')
    .select(SELECT)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data ? rowToFacility(data) : null;
}

export async function searchFacilities(filter: FacilitySearchFilter): Promise<Facility[]> {
  // フィルタはひとまずクライアント側で行う。件数が数千規模になったら
  // .eq/.ilike などをここに足してサーバー側絞り込みへ寄せる。
  const all = await getAllFacilities();
  return searchFacilitiesInMemory(all, filter);
}

export async function getFacilityCountByPrefecture(): Promise<Record<string, number>> {
  const all = await getAllFacilities();
  const counts: Record<string, number> = {};
  for (const f of all) counts[f.prefectureCode] = (counts[f.prefectureCode] ?? 0) + 1;
  return counts;
}
