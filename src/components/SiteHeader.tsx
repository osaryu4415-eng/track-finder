import Link from 'next/link';

export function SiteHeader() {
  return (
    <div className="sticky top-0 z-10 border-b border-emerald-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-2.5">
        <Link href="/" className="text-sm font-bold text-emerald-700">
          🏃 Track Finder
        </Link>
        <div className="flex items-center gap-4">
          <Link href="/calendar" className="text-sm text-slate-600 hover:underline">
            📅 カレンダー
          </Link>
          <Link href="/favorites" className="text-sm text-rose-500 hover:underline">
            ♥ お気に入り
          </Link>
        </div>
      </div>
    </div>
  );
}
