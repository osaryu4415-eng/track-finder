import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import raw from '../../data/facilities.export.json';
import type { Facility } from '@/types/facility';

const root = join(__dirname, '..', '..');
const srcDir = join(root, 'src');
const facilities = raw as unknown as Facility[];

/**
 * proxy.ts は Next.js がサーバー専用として扱うファイルで、
 * クライアントバンドルには決して含まれない。したがってサーバー専用の
 * シークレット（NEXT_PUBLIC_ を付けない環境変数）を読んでよい唯一の場所。
 * クライアントに到達しうるコードとは検査ルールを分ける。
 */
const SERVER_ONLY_FILES = ['proxy.ts'];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    // テスト自身は検査対象から外す。検査文字列（'dangerouslySetInnerHTML' 等）を
    // 含んでいるため、含めると常に自分自身にヒットしてしまう。
    if (name === 'test') return [];
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(name) ? [p] : [];
  });
}
const srcFiles = walk(srcDir);
const srcContent = srcFiles.map((f) => readFileSync(f, 'utf-8')).join('\n');

/** クライアントバンドルに到達しうるファイル（サーバー専用ファイルを除いたもの）。 */
const clientReachableFiles = srcFiles.filter(
  (f) => !SERVER_ONLY_FILES.some((s) => f.endsWith(s)),
);
const clientReachableContent = clientReachableFiles
  .map((f) => readFileSync(f, 'utf-8'))
  .join('\n');

describe('セキュリティ: 資格情報の扱い', () => {
  it('.gitignore が .env* を除外している', () => {
    const gitignore = readFileSync(join(root, '.gitignore'), 'utf-8');
    expect(gitignore).toMatch(/^\.env\*/m);
  });

  it('リポジトリに実際の .env.local が存在しない（.example のみ）', () => {
    expect(existsSync(join(root, '.env.local'))).toBe(false);
    expect(existsSync(join(root, '.env.local.example'))).toBe(true);
  });

  it('.env.local.example に実際のキーの値が書かれていない', () => {
    const example = readFileSync(join(root, '.env.local.example'), 'utf-8');
    for (const line of example.split('\n')) {
      if (line.trim().startsWith('#') || !line.includes('=')) continue;
      const [, value] = line.split('=');
      expect(value.trim(), `${line} に値が入っている`).toBe('');
    }
  });

  it('src/ 配下に service role key を参照するコードが無い（クライアントバンドルに到達しうるため）', () => {
    expect(srcContent).not.toContain('SUPABASE_SERVICE_ROLE_KEY');
  });

  it('クライアントに到達しうるコードが読む環境変数は NEXT_PUBLIC_ 接頭辞のみ', () => {
    // NODE_ENV はNext.jsがビルド時に定数へ置換する組み込み変数で、秘密ではない。
    const BUILTIN = new Set(['NODE_ENV']);
    const envRefs = clientReachableContent.match(/process\.env\.([A-Z0-9_]+)/g) ?? [];
    for (const ref of envRefs) {
      const name = ref.replace('process.env.', '');
      if (BUILTIN.has(name)) continue;
      expect(name.startsWith('NEXT_PUBLIC_'), `${name} は NEXT_PUBLIC_ 接頭辞が無い`).toBe(true);
    }
  });

  it('管理画面の資格情報はサーバー専用ファイル(proxy.ts)でのみ読まれる', () => {
    for (const secret of ['ADMIN_BASIC_AUTH_USER', 'ADMIN_BASIC_AUTH_PASSWORD']) {
      expect(clientReachableContent, `${secret} がクライアント到達コードにある`).not.toContain(secret);
      expect(readFileSync(join(srcDir, 'proxy.ts'), 'utf-8')).toContain(secret);
    }
  });
});

describe('セキュリティ: XSS / 外部URL', () => {
  it('dangerouslySetInnerHTML を使っていない', () => {
    expect(srcContent).not.toContain('dangerouslySetInnerHTML');
  });

  it('eval / new Function を使っていない', () => {
    expect(srcContent).not.toMatch(/\beval\(/);
    expect(srcContent).not.toMatch(/new Function\(/);
  });

  it('target="_blank" のリンクにはすべて rel="noreferrer" が付いている', () => {
    for (const file of srcFiles) {
      const content = readFileSync(file, 'utf-8');
      // JSXの属性は改行を挟むことがあるため、タグ単位で確認する。
      const anchors = content.match(/<a\b[^>]*>/g) ?? [];
      for (const tag of anchors) {
        if (tag.includes('target="_blank"')) {
          expect(tag, `${file} の <a> に rel が無い`).toContain('rel="noreferrer"');
        }
      }
    }
  });

  it('データ中の外部URLはすべて http(s) スキーム（javascript: 等を含まない）', () => {
    const urls: string[] = [];
    for (const f of facilities) {
      if (f.officialUrl) urls.push(f.officialUrl);
      if (f.officialAvailabilityUrl) urls.push(f.officialAvailabilityUrl);
      if (f.usage.reservationUrl) urls.push(f.usage.reservationUrl);
      for (const s of f.sources) urls.push(s.url);
      for (const fee of f.fees) urls.push(fee.sourceUrl);
    }
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      expect(url, `不正なスキーム: ${url}`).toMatch(/^https?:\/\//);
    }
  });
});

describe('セキュリティ: 管理画面', () => {
  it('robots.ts が /admin をクロール対象から外している', () => {
    const robots = readFileSync(join(srcDir, 'app', 'robots.ts'), 'utf-8');
    expect(robots).toContain("'/admin'");
  });

  it('sitemap に /admin を含めていない', () => {
    const sitemap = readFileSync(join(srcDir, 'app', 'sitemap.ts'), 'utf-8');
    expect(sitemap).not.toContain('/admin');
  });
});
