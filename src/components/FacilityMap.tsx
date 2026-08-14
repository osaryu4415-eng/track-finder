'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { setOptions, importLibrary } from '@googlemaps/js-api-loader';
import { isMapsConfigured, getMapsApiKey } from '@/lib/maps';
import { hasCoordinates, type Facility } from '@/types/facility';

const CERTIFIED_COLOR = '#2563eb'; // blue-600
const NON_CERTIFIED_COLOR = '#64748b'; // slate-500
const JAPAN_CENTER = { lat: 36.2048, lng: 138.2529 };

let optionsSet = false;
function ensureOptionsSet() {
  if (optionsSet) return;
  setOptions({ key: getMapsApiKey()!, v: 'weekly' });
  optionsSet = true;
}

interface Props {
  facilities: Facility[];
  /** 表示中の地図範囲に入っている施設IDが変わるたびに呼ばれる。 */
  onVisibleChange?: (ids: string[]) => void;
}

/**
 * Google Maps表示。APIキー未設定時はプレースホルダー（座標がある施設の一覧）にフォールバックする。
 *
 * - 座標が無い施設は地図に出さない（推測でジオコーディングしない）
 * - マーカー色で公認／非公認を区別する
 * - マーカークリックで施設詳細へ遷移する
 * - 表示施設はすべて呼び出し側（検索フィルタ）が渡したものだけ。大学施設の除外や
 *   本競技場/補助競技場の扱いはこのコンポーネントでは判定しない
 *   （フィルタ結果と地図表示を一致させるため、ここでは絞り込みを行わない）
 */
export function FacilityMap({ facilities, onVisibleChange }: Props) {
  const withCoords = facilities.filter(hasCoordinates);

  if (!isMapsConfigured()) {
    return <MapPlaceholder facilities={withCoords} total={facilities.length} />;
  }

  return <LiveMap facilities={withCoords} onVisibleChange={onVisibleChange} />;
}

function MapPlaceholder({ facilities, total }: { facilities: Facility[]; total: number }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4">
      <p className="text-sm font-medium text-slate-600">
        🗺 地図表示は準備中です（Google Maps APIキー未設定）
      </p>
      <p className="mt-1 text-xs text-slate-400">
        座標が確認できている施設: {facilities.length} / {total}件。
        APIキー設定後、このまま地図表示に切り替わります。
      </p>
      {facilities.length > 0 && (
        <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto text-sm">
          {facilities.map((f) => (
            <li key={f.id} className="text-slate-600">
              📍 {f.name}（{f.latitude!.toFixed(4)}, {f.longitude!.toFixed(4)}）
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LiveMap({ facilities, onVisibleChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const router = useRouter();
  const [loadError, setLoadError] = useState<string | null>(null);

  // 'idle' リスナーはマップ初期化時に1度だけ登録するため、facilitiesを直接
  // クロージャで捕まえると古い値のまま固定されてしまう。refで常に最新を参照する。
  const facilitiesRef = useRef(facilities);
  useEffect(() => {
    facilitiesRef.current = facilities;
  }, [facilities]);

  useEffect(() => {
    let cancelled = false;
    if (!containerRef.current) return;
    ensureOptionsSet();

    importLibrary('maps')
      .then(async ({ Map }) => {
        if (cancelled || !containerRef.current) return;
        await importLibrary('marker');

        const map = new Map(containerRef.current, {
          center: JAPAN_CENTER,
          zoom: 5,
          mapId: 'track-finder-map',
        });
        mapRef.current = map;

        if (onVisibleChange) {
          map.addListener('idle', () => {
            const bounds = map.getBounds();
            if (!bounds) return;
            const visible = facilitiesRef.current.filter((f) =>
              bounds.contains({ lat: f.latitude!, lng: f.longitude! }),
            );
            onVisibleChange(visible.map((f) => f.id));
          });
        }
      })
      .catch((err: unknown) => setLoadError(String(err)));

    return () => {
      cancelled = true;
    };
    // マップ初期化は初回のみ。facilities更新はマーカー側のeffectで反映する。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    let cancelled = false;

    (async () => {
      const { AdvancedMarkerElement } = await importLibrary('marker');
      if (cancelled) return;

      for (const m of markersRef.current) m.map = null;
      markersRef.current = [];

      const bounds = new google.maps.LatLngBounds();
      for (const f of facilities) {
        const pin = document.createElement('div');
        pin.style.width = '14px';
        pin.style.height = '14px';
        pin.style.borderRadius = '50%';
        pin.style.border = '2px solid white';
        pin.style.boxShadow = '0 0 2px rgba(0,0,0,0.5)';
        pin.style.background = f.facilityType === 'certified' ? CERTIFIED_COLOR : NON_CERTIFIED_COLOR;

        const marker = new AdvancedMarkerElement({
          map,
          position: { lat: f.latitude!, lng: f.longitude! },
          content: pin,
          title: f.name,
        });
        marker.addListener('click', () => router.push(`/facilities/${f.id}`));
        markersRef.current.push(marker);
        bounds.extend({ lat: f.latitude!, lng: f.longitude! });
      }

      if (facilities.length > 0) map.fitBounds(bounds);
    })();

    return () => {
      cancelled = true;
    };
  }, [facilities, router]);

  if (loadError) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-600">
        地図の読み込みに失敗しました: {loadError}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div ref={containerRef} className="h-96 w-full rounded-lg border border-slate-200" />
      <div className="flex gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1">
          <span
            className="inline-block h-3 w-3 rounded-full"
            style={{ background: CERTIFIED_COLOR }}
          />
          公認
        </span>
        <span className="flex items-center gap-1">
          <span
            className="inline-block h-3 w-3 rounded-full"
            style={{ background: NON_CERTIFIED_COLOR }}
          />
          非公認
        </span>
        <span>座標がある施設のみ表示（{facilities.length}件）</span>
      </div>
    </div>
  );
}
