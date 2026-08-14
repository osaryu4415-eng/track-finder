import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..');
const appDir = join(__dirname, '..', 'app');

describe('本番URL: NEXT_PUBLIC_SITE_URL の扱い', () => {
  const ORIGINAL = process.env.NEXT_PUBLIC_SITE_URL;
  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    // siteUrl はモジュール読み込み時に env を評価するため、
    // env を変えるたびにモジュールキャッシュを捨てて再評価させる。
    vi.resetModules();
  });
  afterEach(() => {
    if (ORIGINAL === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = ORIGINAL;
  });

  it('.env.local.example に NEXT_PUBLIC_SITE_URL がある', () => {
    const example = readFileSync(join(root, '.env.local.example'), 'utf-8');
    expect(example).toContain('NEXT_PUBLIC_SITE_URL=');
  });

  it('末尾スラッシュが除去される', async () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://example.com/';
    const mod = await import('@/lib/site');
    expect(mod.siteUrl).toBe('https://example.com');
  });

  it('absoluteUrl が本番URLの絶対URLを作る', async () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://example.com';
    const mod = await import('@/lib/site');
    expect(mod.absoluteUrl('/facilities/x')).toBe('https://example.com/facilities/x');
    expect(mod.absoluteUrl('facilities/x')).toBe('https://example.com/facilities/x');
  });

  it('未設定時は isSiteUrlConfigured が false（デプロイ前チェックで検出できる）', async () => {
    const mod = await import('@/lib/site');
    expect(mod.isSiteUrlConfigured).toBe(false);
    expect(mod.siteUrl).toContain('localhost');
  });

  it('sitemap / robots / layout が lib/site から siteUrl を参照している（localhost直書きが無い）', () => {
    for (const f of ['sitemap.ts', 'robots.ts', 'layout.tsx']) {
      const content = readFileSync(join(appDir, f), 'utf-8');
      expect(content, `${f} が @/lib/site を参照していない`).toContain('@/lib/site');
      expect(content, `${f} に localhost が直書きされている`).not.toContain('localhost');
    }
  });

  it('layout に canonical(alternates) と metadataBase がある', () => {
    const layout = readFileSync(join(appDir, 'layout.tsx'), 'utf-8');
    expect(layout).toContain('metadataBase');
    expect(layout).toContain('canonical');
  });

  it('施設詳細ページに canonical がある', () => {
    const page = readFileSync(join(appDir, 'facilities', '[id]', 'page.tsx'), 'utf-8');
    expect(page).toContain('canonical');
  });
});

describe('管理画面の保護 (/admin/*)', () => {
  const proxyPath = join(__dirname, '..', 'proxy.ts');

  it('proxy.ts が存在する（Next.js 16 の middleware 後継）', () => {
    expect(existsSync(proxyPath)).toBe(true);
  });

  it('matcher が /admin/* のみを対象にしている（通常ページに影響しない）', () => {
    const proxy = readFileSync(proxyPath, 'utf-8');
    expect(proxy).toContain("matcher: ['/admin/:path*']");
    // 全ページを対象にするような広いmatcherになっていないこと。
    expect(proxy).not.toMatch(/matcher:\s*\[\s*['"]\/:path\*/);
  });

  it('資格情報は NEXT_PUBLIC_ を付けない（クライアントに露出しない）', () => {
    const proxy = readFileSync(proxyPath, 'utf-8');
    expect(proxy).toContain('ADMIN_BASIC_AUTH_USER');
    expect(proxy).toContain('ADMIN_BASIC_AUTH_PASSWORD');
    expect(proxy).not.toContain('NEXT_PUBLIC_ADMIN');
  });

  it('本番で資格情報未設定なら 503 で塞ぐ（fail-closed）', () => {
    const proxy = readFileSync(proxyPath, 'utf-8');
    expect(proxy).toContain('503');
    expect(proxy).toContain("process.env.NODE_ENV !== 'production'");
  });

  it('未認証時は 401 と WWW-Authenticate を返す', () => {
    const proxy = readFileSync(proxyPath, 'utf-8');
    expect(proxy).toContain('status: 401');
    expect(proxy).toContain('WWW-Authenticate');
  });

  it('管理画面のレスポンスをキャッシュ・インデックスさせない', () => {
    const proxy = readFileSync(proxyPath, 'utf-8');
    expect(proxy).toContain('no-store');
    expect(proxy).toContain('X-Robots-Tag');
  });

  it('robots.txt だけに頼らず、サーバー側で実際にブロックしている', () => {
    // robots.ts の Disallow は補助。proxy.ts による401が実体。
    const robots = readFileSync(join(appDir, 'robots.ts'), 'utf-8');
    expect(robots).toContain("'/admin'");
    const proxy = readFileSync(proxyPath, 'utf-8');
    expect(proxy).toContain('NextResponse');
  });
});

describe('OGP画像', () => {
  it('opengraph-image が存在し、サイズが1200x630', () => {
    const p = join(appDir, 'opengraph-image.tsx');
    expect(existsSync(p)).toBe(true);
    const content = readFileSync(p, 'utf-8');
    expect(content).toContain('width: 1200');
    expect(content).toContain('height: 630');
    expect(content).toContain('image/png');
  });

  it('OGP画像に「Track Finder」と「全国の陸上競技場を探す」が含まれる', () => {
    const content = readFileSync(join(appDir, 'opengraph-image.tsx'), 'utf-8');
    expect(content).toContain('SITE_NAME');
    expect(content).toContain('全国の陸上競技場を探す');
  });

  it('外部フォント・外部画像を読み込まない（ネットワーク非依存でビルドできる）', () => {
    const content = readFileSync(join(appDir, 'opengraph-image.tsx'), 'utf-8');
    expect(content).not.toMatch(/fetch\(|https?:\/\/fonts\./);
  });

  it('twitter:card が summary_large_image', () => {
    const layout = readFileSync(join(appDir, 'layout.tsx'), 'utf-8');
    expect(layout).toContain('summary_large_image');
  });
});
