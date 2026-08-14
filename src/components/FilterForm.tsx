'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useState } from 'react';
import { PREFECTURES } from '@/lib/prefectures';
import { CERTIFICATION_CLASS_LABEL, type CertificationClass } from '@/types/facility';

const CERT_CLASSES = Object.keys(CERTIFICATION_CLASS_LABEL) as Exclude<CertificationClass, null>[];

/**
 * 検索フィルタ。フォームの状態はURLのquery paramsに反映する
 * （サーバー側の searchFacilities がそのまま読める形にする）。
 * 大学施設除外は既定ON — Flutter版 FacilityFilter.excludeUniversity と同じ。
 */
export function FilterForm() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [keyword, setKeyword] = useState(searchParams.get('q') ?? '');

  function set(name: string, value: string | boolean) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === '' || value === false) {
      params.delete(name);
    } else {
      params.set(name, value === true ? '1' : value);
    }
    router.push(`${pathname}?${params.toString()}`);
  }

  const pref = searchParams.get('pref') ?? '';
  const facilityType = searchParams.get('type') ?? '';
  const certClass = searchParams.get('certClass') ?? '';
  const only400m = searchParams.get('track400') === '1';
  const onlyIndividual = searchParams.get('individual') === '1';
  const onlyGeneral = searchParams.get('general') === '1';
  const onlyLighting = searchParams.get('lighting') === '1';
  const onlyReservable = searchParams.get('reservable') === '1';
  const onlyHasFee = searchParams.get('hasFee') === '1';
  // 既定は除外(ON)。URLに showUniversity=1 が付いている時だけ表示する。
  const showUniversity = searchParams.get('showUniversity') === '1';

  const activeFilterCount = [
    pref,
    facilityType,
    certClass,
    only400m,
    onlyIndividual,
    onlyGeneral,
    onlyLighting,
    onlyReservable,
    onlyHasFee,
    showUniversity,
  ].filter(Boolean).length;

  // スマホでは検索窓を常に前面に出し、詳細フィルタは既定で畳んでおく
  // （近くの競技場を探す→検索→一覧→詳細、を最短操作にするため）。
  // 何か条件が付いている状態でページを開いた場合は開いたままにする。
  const [expanded, setExpanded] = useState(activeFilterCount > 0);

  return (
    <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          set('q', keyword);
        }}
        className="flex gap-2"
      >
        <input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="施設名・市区町村で検索"
          className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="shrink-0 rounded bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          検索
        </button>
      </form>

      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between text-sm font-medium text-slate-600"
      >
        <span>
          絞り込み条件
          {activeFilterCount > 0 && (
            <span className="ml-1.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-xs text-emerald-700">
              {activeFilterCount}
            </span>
          )}
        </span>
        <span>{expanded ? '閉じる ▲' : '開く ▼'}</span>
      </button>

      <div className={`space-y-4 ${expanded ? '' : 'hidden'}`}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <label className="text-sm">
          都道府県
          <select
            value={pref}
            onChange={(e) => set('pref', e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
          >
            <option value="">すべて</option>
            {PREFECTURES.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm">
          公認／非公認
          <select
            value={facilityType}
            onChange={(e) => set('type', e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
          >
            <option value="">すべて</option>
            <option value="certified">公認</option>
            <option value="nonCertified">非公認</option>
          </select>
        </label>

        {facilityType === 'certified' && (
          <label className="text-sm">
            公認種別
            <select
              value={certClass}
              onChange={(e) => set('certClass', e.target.value)}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
            >
              <option value="">すべて</option>
              {CERT_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {CERTIFICATION_CLASS_LABEL[c]}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <Checkbox label="400mトラックあり" checked={only400m} onChange={(v) => set('track400', v)} />
        <Checkbox label="個人利用可能" checked={onlyIndividual} onChange={(v) => set('individual', v)} />
        <Checkbox label="一般利用可能" checked={onlyGeneral} onChange={(v) => set('general', v)} />
        <Checkbox label="ナイターあり" checked={onlyLighting} onChange={(v) => set('lighting', v)} />
        <Checkbox label="予約可能" checked={onlyReservable} onChange={(v) => set('reservable', v)} />
        <Checkbox label="料金情報あり" checked={onlyHasFee} onChange={(v) => set('hasFee', v)} />
      </div>

      <div className="border-t border-slate-100 pt-3">
        <Checkbox
          label="大学施設も表示する（既定では検索対象外）"
          checked={showUniversity}
          onChange={(v) => set('showUniversity', v)}
        />
      </div>
      </div>
    </div>
  );
}

function Checkbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-1.5">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-slate-300"
      />
      {label}
    </label>
  );
}
