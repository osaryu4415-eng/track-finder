'use client';

import { useFavorites } from '@/lib/useFavorites';

export function FavoriteButton({ facilityId }: { facilityId: string }) {
  const { isFavorite, toggle, ready } = useFavorites();
  const active = ready && isFavorite(facilityId);

  return (
    <button
      type="button"
      aria-label={active ? 'お気に入りから削除' : 'お気に入りに追加'}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(facilityId);
      }}
      className={`shrink-0 rounded-full p-1.5 text-lg leading-none transition ${
        active ? 'text-rose-500' : 'text-slate-300 hover:text-rose-300'
      }`}
    >
      {active ? '♥' : '♡'}
    </button>
  );
}
