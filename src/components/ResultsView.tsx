'use client';

import { useMemo, useState } from 'react';
import { FacilityCard } from './FacilityCard';
import { FacilityMap } from './FacilityMap';
import { distanceKm } from '@/lib/maps';
import { hasCoordinates, type Facility } from '@/types/facility';

/**
 * 検索結果の表示（一覧／地図の切り替え）。
 *
 * - 現在地の取得はボタンを押した場合のみ行う（自動取得はしない）
 * - 地図の表示範囲で絞り込む場合も、渡された `facilities`（検索フィルタ結果）の
 *   部分集合を出すだけで、フィルタ条件そのものは変えない
 */
export function ResultsView({ facilities }: { facilities: Facility[] }) {
  const [view, setView] = useState<'list' | 'map'>('list');
  const [visibleOnMapIds, setVisibleOnMapIds] = useState<string[] | null>(null);
  const [onlyMapBounds, setOnlyMapBounds] = useState(false);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);

  function requestCurrentLocation() {
    setGeoError(null);
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setGeoLoading(false);
      },
      (err) => {
        setGeoError(err.message || '現在地を取得できませんでした');
        setGeoLoading(false);
      },
    );
  }

  const displayed =
    view === 'map' && onlyMapBounds && visibleOnMapIds
      ? facilities.filter((f) => visibleOnMapIds.includes(f.id))
      : facilities;

  const sorted = useMemo(() => {
    if (!userLocation) return displayed;
    // 座標が無い施設は距離順に並べられないので末尾にそのまま残す（除外しない）。
    const withDist = displayed.map((f) => ({
      f,
      d: hasCoordinates(f) ? distanceKm(userLocation, { latitude: f.latitude!, longitude: f.longitude! }) : null,
    }));
    withDist.sort((a, b) => {
      if (a.d === null && b.d === null) return 0;
      if (a.d === null) return 1;
      if (b.d === null) return -1;
      return a.d - b.d;
    });
    return withDist.map((x) => x.f);
  }, [displayed, userLocation]);

  return (
    <div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm">
          <button
            type="button"
            onClick={() => setView('list')}
            className={`rounded-md px-3 py-1 ${view === 'list' ? 'bg-emerald-600 text-white' : 'text-slate-600'}`}
          >
            一覧
          </button>
          <button
            type="button"
            onClick={() => setView('map')}
            className={`rounded-md px-3 py-1 ${view === 'map' ? 'bg-emerald-600 text-white' : 'text-slate-600'}`}
          >
            地図
          </button>
        </div>

        <button
          type="button"
          onClick={requestCurrentLocation}
          disabled={geoLoading}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          {geoLoading ? '取得中…' : userLocation ? '📍 現在地取得済み・近い順で表示中' : '📍 現在地から近い順に並べる'}
        </button>

        {view === 'map' && (
          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={onlyMapBounds}
              onChange={(e) => setOnlyMapBounds(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            表示中の地図範囲のみ一覧に反映
          </label>
        )}
      </div>

      {geoError && <p className="mt-2 text-sm text-rose-600">{geoError}</p>}

      {view === 'map' && (
        <div className="mt-4">
          <FacilityMap facilities={facilities} onVisibleChange={setVisibleOnMapIds} />
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {sorted.map((f) => (
          <FacilityCard
            key={f.id}
            facility={f}
            distanceKm={
              userLocation && hasCoordinates(f)
                ? distanceKm(userLocation, { latitude: f.latitude!, longitude: f.longitude! })
                : undefined
            }
          />
        ))}
      </div>

      {sorted.length === 0 && (
        <p className="mt-10 text-center text-sm text-slate-400">
          条件に一致する施設が見つかりませんでした。
        </p>
      )}
    </div>
  );
}
