import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * /admin/* の保護（Next.js 16 の proxy.ts = 旧 middleware.ts）。
 *
 * 暫定的に HTTP Basic 認証を使う。Supabase Auth をまだ接続していないため、
 * 「本番の認証方式を勝手に決めない」という方針に従い、サーバー側で完結し
 * クライアントに何も露出しない最小構成にしてある。
 *
 * Supabase Auth へ移行するときは、この関数の中の `isAuthorized` を
 * セッションCookieの検証に差し替えるだけでよい（呼び出し側・matcherは不変）。
 *
 * 重要な性質:
 * - 判定はサーバー（proxy）でのみ行う。robots.txt に依存しない実アクセス制御。
 * - 資格情報は NEXT_PUBLIC_ を付けない環境変数なのでクライアントバンドルに入らない。
 * - 資格情報が未設定のまま本番で動かした場合、/admin/* は 503 で塞ぐ。
 *   「未設定 = 無防備に公開」という最悪の失敗をしないための fail-closed 設計。
 * - matcher により /admin/* 以外のページには一切影響しない。
 */

/** 文字列比較のタイミング差から秘密を推測されないようにする。 */
function timingSafeEqual(a: string, b: string): boolean {
  const aBytes = new TextEncoder().encode(a);
  const bBytes = new TextEncoder().encode(b);
  // 長さが違っても早期returnしない（長さ自体は秘密ではないが、経路を揃える）。
  let diff = aBytes.length ^ bBytes.length;
  const len = Math.max(aBytes.length, bBytes.length);
  for (let i = 0; i < len; i++) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

function isAuthorized(request: NextRequest, user: string, password: string): boolean {
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Basic ')) return false;

  let decoded: string;
  try {
    decoded = atob(header.slice('Basic '.length));
  } catch {
    return false;
  }

  // パスワードに ':' が含まれてもよいよう、最初の ':' だけで分割する。
  const separator = decoded.indexOf(':');
  if (separator < 0) return false;
  const givenUser = decoded.slice(0, separator);
  const givenPassword = decoded.slice(separator + 1);

  // 早期returnで片方だけ評価されないよう、両方を必ず評価する。
  const userOk = timingSafeEqual(givenUser, user);
  const passwordOk = timingSafeEqual(givenPassword, password);
  return userOk && passwordOk;
}

export function proxy(request: NextRequest) {
  const user = process.env.ADMIN_BASIC_AUTH_USER;
  const password = process.env.ADMIN_BASIC_AUTH_PASSWORD;

  if (!user || !password) {
    // 開発環境では利便性のため通す（ローカルのデータ調査ツールとして使えるように）。
    if (process.env.NODE_ENV !== 'production') {
      return NextResponse.next();
    }
    // 本番で未設定なら開けない。
    return new NextResponse(
      '管理画面の認証情報（ADMIN_BASIC_AUTH_USER / ADMIN_BASIC_AUTH_PASSWORD）が未設定のため、この画面は無効化されています。',
      { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
    );
  }

  if (isAuthorized(request, user, password)) {
    return NextResponse.next();
  }

  // 401 + WWW-Authenticate でブラウザのログインダイアログを出す。
  return new NextResponse('認証が必要です。', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="Track Finder Admin", charset="UTF-8"',
      'Content-Type': 'text/plain; charset=utf-8',
      // 管理画面のレスポンスは検索エンジンにもキャッシュにも残さない。
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

export const config = {
  // /admin 配下のみ。通常ページ・静的アセットには一切かからない。
  matcher: ['/admin/:path*'],
};
