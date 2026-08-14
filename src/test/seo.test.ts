import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const appDir = join(__dirname, '..', 'app');

describe('SEO/公開準備: 必須ファイル', () => {
  it('robots.ts / sitemap.ts / not-found.tsx / error.tsx が存在する', () => {
    for (const f of ['robots.ts', 'sitemap.ts', 'not-found.tsx', 'error.tsx']) {
      expect(existsSync(join(appDir, f)), `${f} が無い`).toBe(true);
    }
  });

  it('layout.tsx に title / description / openGraph / metadataBase / viewport がある', () => {
    const layout = readFileSync(join(appDir, 'layout.tsx'), 'utf-8');
    for (const key of ['title', 'description', 'openGraph', 'metadataBase', 'viewport']) {
      expect(layout, `${key} が無い`).toContain(key);
    }
  });

  it('favicon が存在する', () => {
    expect(existsSync(join(appDir, 'favicon.ico'))).toBe(true);
  });

  it('施設詳細ページに generateMetadata がある（個別のtitle/description）', () => {
    const page = readFileSync(join(appDir, 'facilities', '[id]', 'page.tsx'), 'utf-8');
    expect(page).toContain('generateMetadata');
  });
});

describe('SEO: notFound() が 404 ステータスを返せる構成', () => {
  /**
   * Next.jsはレスポンスがストリーミングされ始めると
   * ステータスコードを変更できず、notFound() でも 200 を返してしまう
   * （docs: file-conventions/loading.md #status-codes）。
   * ストリーミングは Suspense 境界（loading.tsx）で始まるため、
   * notFound() を呼ぶルート（/facilities/[id]）の祖先に loading.tsx を
   * 置いてはいけない。
   *
   * 検索ページ用の loading.tsx は (search) ルートグループ内に隔離してある。
   */
  it('app直下に loading.tsx が無い（あると全ルートがストリーミングされ404が200になる）', () => {
    expect(existsSync(join(appDir, 'loading.tsx'))).toBe(false);
  });

  it('facilities/[id] の祖先セグメントに loading.tsx が無い', () => {
    for (const dir of [appDir, join(appDir, 'facilities'), join(appDir, 'facilities', '[id]')]) {
      expect(existsSync(join(dir, 'loading.tsx')), `${dir} に loading.tsx がある`).toBe(false);
    }
  });

  it('検索ページ用の loading.tsx は (search) グループ内に存在する', () => {
    expect(existsSync(join(appDir, '(search)', 'loading.tsx'))).toBe(true);
    expect(existsSync(join(appDir, '(search)', 'page.tsx'))).toBe(true);
  });

  it('layout.tsx が meta robots を明示していない（404のnoindexと衝突させない）', () => {
    const layout = readFileSync(join(appDir, 'layout.tsx'), 'utf-8');
    expect(layout).not.toMatch(/robots:\s*\{/);
  });
});

describe('レスポンシブ: モバイル対応', () => {
  it('viewport に width=device-width が設定されている', () => {
    const layout = readFileSync(join(appDir, 'layout.tsx'), 'utf-8');
    expect(layout).toContain('device-width');
  });

  it('主要ページがレスポンシブなグリッド/最大幅クラスを使っている', () => {
    const files = [
      join(appDir, '(search)', 'page.tsx'),
      join(appDir, 'favorites', 'page.tsx'),
      join(appDir, 'facilities', '[id]', 'page.tsx'),
    ];
    for (const f of files) {
      const content = readFileSync(f, 'utf-8');
      expect(content, `${f} に max-w-* が無い`).toMatch(/max-w-/);
    }
  });

  it('一覧のカードグリッドがモバイル1カラム→sm以上で2カラムになる', () => {
    const results = readFileSync(join(__dirname, '..', 'components', 'ResultsView.tsx'), 'utf-8');
    expect(results).toContain('grid-cols-1');
    expect(results).toContain('sm:grid-cols-2');
  });
});

describe('app配下の構成', () => {
  it('ルートグループ (search) がURLに影響しない位置にある', () => {
    const entries = readdirSync(appDir);
    expect(entries).toContain('(search)');
    // ルート直下に page.tsx を残していない（(search)/page.tsx が / を担当する）
    expect(entries).not.toContain('page.tsx');
  });
});
