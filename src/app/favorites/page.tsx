'use client';

import { useEffect, useState } from 'react';
import { getAllFacilities } from '@/lib/data/facilities';
import { useFavorites } from '@/lib/useFavorites';
import { FacilityCard } from '@/components/FacilityCard';
import { SiteHeader } from '@/components/SiteHeader';
import type { Facility } from '@/types/facility';

export default function FavoritesPage() {
  const { ids, ready } = useFavorites();
  const [all, setAll] = useState<Facility[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    getAllFacilities()
      .then(setAll)
      .catch((err) => setLoadError(String(err)));
  }, []);

  // localStorageに残っているIDのうち、現在の施設マスタに無いもの
  // （施設が削除された等）は静かに無視する。クラッシュさせない。
  const favorites = all?.filter((f) => ids.includes(f.id)) ?? [];
  const orphanCount = all ? ids.length - favorites.length : 0;
  const favoriteUniversities = favorites.filter((f) => f.universityRelated);

  return (
    <>
      <SiteHeader />
      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <h1 className="mb-4 text-xl font-bold text-slate-900">♥ お気に入り</h1>

        {loadError ? (
          <p className="text-sm text-rose-600">読み込みに失敗しました: {loadError}</p>
        ) : !ready || all === null ? (
          <p className="text-sm text-slate-400">読み込み中…</p>
        ) : favorites.length === 0 ? (
          <p className="text-sm text-slate-400">
            お気に入りに登録した施設はまだありません。施設カードの♡をタップすると追加できます。
          </p>
        ) : (
          <>
            {favoriteUniversities.length > 0 && (
              <p className="mb-3 rounded bg-violet-50 px-3 py-2 text-xs text-violet-700">
                大学施設は通常検索では既定で除外されますが、お気に入りに登録した施設はここに表示され続けます。
              </p>
            )}
            {orphanCount > 0 && (
              <p className="mb-3 text-xs text-slate-400">
                施設マスタから見つからないお気に入り登録が{orphanCount}件あります（表示からは省いています）。
              </p>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {favorites.map((f) => (
                <FacilityCard key={f.id} facility={f} />
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
