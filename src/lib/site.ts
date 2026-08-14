/**
 * サイト全体の公開設定。
 *
 * `NEXT_PUBLIC_SITE_URL` は sitemap.xml / robots.txt / OGP / canonical の
 * 絶対URL生成に使う。未設定のままビルドすると localhost が公開HTMLに
 * 残ってしまうため、本番ビルド時は必ず設定すること
 * （scripts/check-production-env.ts が検出する）。
 */
const FALLBACK_SITE_URL = 'http://localhost:3000';

/** 末尾スラッシュを除いた正規形のサイトURL。 */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || FALLBACK_SITE_URL).replace(/\/+$/, '');

/** 本番URLが明示的に設定されているか（localhostフォールバックでないか）。 */
export const isSiteUrlConfigured = Boolean(process.env.NEXT_PUBLIC_SITE_URL);

export const SITE_NAME = 'Track Finder';
export const SITE_TITLE = 'Track Finder | 全国陸上競技場検索';
export const SITE_DESCRIPTION =
  '全国のJAAF公認・非公認の陸上競技場を、個人利用の可否・料金・利用時間から検索できます。' +
  '公式情報で確認できない項目は「公式サイトに記載なし」と明示し、推測では表示しません。';

/** サイト内パスを絶対URLにする。 */
export function absoluteUrl(path: string): string {
  return `${siteUrl}${path.startsWith('/') ? path : `/${path}`}`;
}
