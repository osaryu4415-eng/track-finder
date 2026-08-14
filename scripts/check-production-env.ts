/**
 * 本番デプロイ前の環境変数チェック。
 *
 *   npm run check-production-env
 *
 * 本番ビルドで必須の設定が漏れていないかを確認する。
 * 未設定のままデプロイすると、localhost が公開HTMLに残る（SEO破綻）・
 * 管理画面が塞がる、といった問題になるため、デプロイ手順に組み込む想定。
 */
import { config } from 'dotenv';
import { join } from 'node:path';

config({ path: join(__dirname, '..', '.env.local'), quiet: true });

interface Check {
  name: string;
  value: string | undefined;
  required: boolean;
  note: string;
}

const checks: Check[] = [
  {
    name: 'NEXT_PUBLIC_SITE_URL',
    value: process.env.NEXT_PUBLIC_SITE_URL,
    required: true,
    note: 'sitemap/robots/OGP/canonical の絶対URL。未設定だと localhost が公開HTMLに残る',
  },
  {
    name: 'ADMIN_BASIC_AUTH_USER',
    value: process.env.ADMIN_BASIC_AUTH_USER,
    required: true,
    note: '/admin/* のBasic認証ユーザー。未設定だと本番では /admin/* が503になる',
  },
  {
    name: 'ADMIN_BASIC_AUTH_PASSWORD',
    value: process.env.ADMIN_BASIC_AUTH_PASSWORD,
    required: true,
    note: '/admin/* のBasic認証パスワード',
  },
  {
    name: 'NEXT_PUBLIC_GOOGLE_MAPS_API_KEY',
    value: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
    required: false,
    note: '未設定なら地図はプレースホルダー表示（アプリは正常動作）',
  },
  {
    name: 'NEXT_PUBLIC_SUPABASE_URL',
    value: process.env.NEXT_PUBLIC_SUPABASE_URL,
    required: false,
    note: '未設定ならローカルJSONをデータソースとして動作',
  },
  {
    name: 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    value: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    required: false,
    note: '未設定ならローカルJSONをデータソースとして動作',
  },
];

let missingRequired = 0;

console.log('='.repeat(70));
console.log('本番デプロイ前の環境変数チェック');
console.log('='.repeat(70));

for (const c of checks) {
  const set = Boolean(c.value);
  const mark = set ? '✓' : c.required ? '✗' : '-';
  const label = set ? '設定済み' : c.required ? '未設定（必須）' : '未設定（任意）';
  console.log(`${mark} ${c.name.padEnd(34)} ${label}`);
  console.log(`    ${c.note}`);
  if (c.required && !set) missingRequired++;
}

// 値そのものの妥当性も見る（httpsか、localhostでないか）。
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
if (siteUrl) {
  console.log('');
  if (/localhost|127\.0\.0\.1/.test(siteUrl)) {
    console.error(`✗ NEXT_PUBLIC_SITE_URL が localhost を指しています: ${siteUrl}`);
    missingRequired++;
  } else if (!siteUrl.startsWith('https://')) {
    console.warn(`! NEXT_PUBLIC_SITE_URL が https:// で始まっていません: ${siteUrl}`);
  }
  if (siteUrl.endsWith('/')) {
    console.warn('! NEXT_PUBLIC_SITE_URL の末尾スラッシュは自動で除去されます');
  }
}

console.log('');
if (missingRequired > 0) {
  console.error(`必須項目が ${missingRequired} 件未設定です。本番デプロイ前に .env.local（またはホスティングの環境変数）へ設定してください。`);
  process.exit(1);
}
console.log('本番デプロイに必要な環境変数はすべて設定されています。');
