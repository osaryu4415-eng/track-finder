import Link from 'next/link';
import {
  CERTIFICATION_CLASS_LABEL,
  FACILITY_TYPE_LABEL,
  displayOfficialName,
  fullAddress,
  individualFee,
  type Facility,
} from '@/types/facility';
import { BooleanField } from './NullableField';
import { FavoriteButton } from './FavoriteButton';

export function FacilityCard({
  facility: f,
  distanceKm,
}: {
  facility: Facility;
  /** 現在地からの距離(km)。ユーザーが現在地取得を許可した場合のみ渡される。 */
  distanceKm?: number;
}) {
  const fee = individualFee(f);

  return (
    <Link
      href={`/facilities/${f.id}`}
      className="block rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-base font-semibold text-slate-900">
          {displayOfficialName(f)}
        </h3>
        <div className="flex shrink-0 items-center gap-1">
          {f.universityRelated && (
            <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[11px] text-violet-700">
              大学施設
            </span>
          )}
          <FavoriteButton facilityId={f.id} />
        </div>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        📍 {fullAddress(f)}
        {distanceKm !== undefined && (
          <span className="ml-2 text-emerald-600">現在地から {distanceKm.toFixed(1)}km</span>
        )}
      </p>

      <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
        <span
          className={`rounded px-1.5 py-0.5 ${
            f.facilityType === 'certified'
              ? 'bg-blue-100 text-blue-700'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          {FACILITY_TYPE_LABEL[f.facilityType]}
        </span>
        {f.certificationClass && (
          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-blue-700">
            {CERTIFICATION_CLASS_LABEL[f.certificationClass]}
          </span>
        )}
        {f.track.has400mTrack && (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
            400mトラック
          </span>
        )}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <dt className="text-slate-500">個人利用</dt>
        <dd>
          <BooleanField value={f.usage.individualUse} />
        </dd>
        <dt className="text-slate-500">料金</dt>
        <dd>
          {fee ? (
            fee.amount !== null ? (
              <span>
                {fee.amount}円{fee.unit ? ` / ${fee.unit}` : ''}
              </span>
            ) : (
              <span className="text-slate-500">{fee.description}</span>
            )
          ) : (
            <span className="text-slate-400">公式サイトに記載なし</span>
          )}
        </dd>
      </dl>
    </Link>
  );
}
