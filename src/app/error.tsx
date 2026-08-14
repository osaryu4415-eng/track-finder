'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-5xl">⚠️</p>
      <h1 className="mt-4 text-xl font-bold text-slate-900">
        エラーが発生しました
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        時間をおいて再度お試しください。
        {/* エラー本文はユーザーに出さない（内部情報の露出を避ける）。
            digestはサーバーログとの突き合わせ用の識別子で、機微情報を含まない。 */}
        {error.digest && (
          <span className="mt-1 block text-xs text-slate-400">
            エラーID: {error.digest}
          </span>
        )}
      </p>
      <div className="mt-6 flex gap-2">
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          再試行
        </button>
        <Link
          href="/"
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
        >
          トップへ戻る
        </Link>
      </div>
    </div>
  );
}
