import { Suspense } from 'react';
import { searchFacilities } from '@/lib/data/facilities';
import { FilterForm } from '@/components/FilterForm';
import { SiteHeader } from '@/components/SiteHeader';
import { ResultsView } from '@/components/ResultsView';
import { prefectureNameOf } from '@/lib/prefectures';
import type { FacilityType } from '@/types/facility';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const get = (key: string) => {
    const v = sp[key];
    return Array.isArray(v) ? v[0] : v;
  };

  const showUniversity = get('showUniversity') === '1';
  const prefCode = get('pref') ?? '';

  const facilities = await searchFacilities({
    keyword: get('q'),
    prefectureCodes: prefCode ? [prefCode] : undefined,
    facilityType: (get('type') as FacilityType | undefined) || undefined,
    certificationClass: get('certClass') || undefined,
    only400m: get('track400') === '1',
    onlyIndividualUse: get('individual') === '1',
    onlyGeneralUse: get('general') === '1',
    onlyLighting: get('lighting') === '1',
    onlyReservable: get('reservable') === '1',
    onlyHasFee: get('hasFee') === '1',
    excludeUniversity: !showUniversity,
  });

  return (
    <>
      <SiteHeader />
      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <header className="mb-6">
          <p className="text-sm text-slate-500">
            JAAF公認・非公認の陸上競技場を検索できます。大学施設は既定では表示されません。
          </p>
        </header>

        <Suspense>
          <FilterForm />
        </Suspense>

        <div className="mt-4 flex items-center justify-between text-sm text-slate-500">
          <span>
            {facilities.length}件
            {prefCode ? `（${prefectureNameOf(prefCode)}）` : ''}
          </span>
          {!showUniversity && <span>大学施設は除外して表示しています</span>}
        </div>

        <ResultsView facilities={facilities} />
      </div>
    </>
  );
}
