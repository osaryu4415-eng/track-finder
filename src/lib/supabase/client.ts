import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase接続情報が揃っているかどうかを判定する。
 * 未設定でもアプリ全体が落ちないよう、呼び出し側は必ずこれを先に見る。
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

let cached: SupabaseClient | null = null;

/**
 * ブラウザ／サーバーコンポーネントから使う、anon keyのクライアント。
 * 接続情報が無ければ null を返す。呼び出し側は facilities.ts 経由で
 * ローカルJSON実装にフォールバックするため、ここで例外は投げない。
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (cached) return cached;
  cached = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
  return cached;
}

// service role key を使うクライアントはここに置かない。
// このファイルはクライアントコンポーネント（app/favorites など）からも
// 到達するモジュールグラフ上にあるため、service role key を参照するコードを
// 同居させない。書き込み用クライアントは scripts/import-to-supabase.ts が
// スクリプト内で直接生成する（Node上でのみ実行され、バンドルされない）。
