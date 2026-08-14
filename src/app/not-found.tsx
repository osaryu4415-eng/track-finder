import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-5xl">🏃</p>
      <h1 className="mt-4 text-xl font-bold text-slate-900">
        ページが見つかりませんでした
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        お探しの施設ページは存在しないか、URLが変更された可能性があります。
      </p>
      <Link
        href="/"
        className="mt-6 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
      >
        競技場を検索する
      </Link>
    </div>
  );
}
