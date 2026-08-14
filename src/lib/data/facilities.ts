/**
 * データアクセスの窓口。
 *
 * Supabase接続情報（NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY）が
 * 環境変数に無ければローカルJSON実装（facilities.local.ts）を、あれば
 * Supabase実装（facilities.supabase.ts）を使う。呼び出し側（検索ページ・詳細ページ）
 * はどちらが動いているか意識しない。
 *
 * 両実装は静的importにしている（動的importにすると、クライアント側で
 * チャンク分割が増えて読み込みが不安定になったため）。Supabase実装側は
 * 呼び出されるまで接続を試みないので、未接続でも安全にimportできる。
 */
import { isSupabaseConfigured } from '@/lib/supabase/client';
import * as local from './facilities.local';
import * as supabase from './facilities.supabase';
import type { FacilitySearchFilter } from './facilities.local';

export type { FacilitySearchFilter } from './facilities.local';

function impl() {
  return isSupabaseConfigured() ? supabase : local;
}

export async function getAllFacilities() {
  return impl().getAllFacilities();
}

export async function getFacilityById(id: string) {
  return impl().getFacilityById(id);
}

export async function searchFacilities(filter: FacilitySearchFilter) {
  return impl().searchFacilities(filter);
}

export async function getFacilityCountByPrefecture() {
  return impl().getFacilityCountByPrefecture();
}
