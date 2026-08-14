import { getAllFacilities } from '@/lib/data/facilities';
import { prioritize, TRACKED_FIELDS, TRACKED_FIELD_LABEL, FIELD_STATUS_LABEL } from '@/lib/completeness';
import Link from 'next/link';

/**
 * 内部向け・データ調査の優先順位ツール。
 *
 * ログイン機構はまだ無いため誰でも閲覧できてしまう点に注意（Phase5の管理画面とは別物、
 * 認証は今後の課題）。ここでは値を編集する機能もあえて持たせていない
 * （このツールは調査の優先順位を出すだけで、データを書き換える手段ではない）。
 */
export default async function CompletenessPage(
  props: PageProps<'/admin/completeness'>,
) {
  const sp = await props.searchParams;
  const limitParam = Array.isArray(sp.limit) ? sp.limit[0] : sp.limit;
  const limit = Number(limitParam) || 50;

  const facilities = await getAllFacilities();
  const prioritized = prioritize(facilities).slice(0, limit);

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
      <Link href="/" className="text-sm text-emerald-600 hover:underline">
        ← 検索に戻る
      </Link>
      <h1 className="mt-3 mb-2 text-xl font-bold text-slate-900">データ調査の優先順位</h1>
      <p className="mb-4 text-sm text-slate-500">
        次にどの施設のどの項目を公式サイトで確認すべきかを機械的に並べたもの。
        値そのものは推測しない。優先順位: ①大都市圏 → ②公式URLが無い施設 → ③空き状況ページが無い施設 → ④情報充足率が低い施設。
        表示中: {prioritized.length} / {facilities.length}件
      </p>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full text-xs">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="px-2 py-2">施設</th>
              <th className="px-2 py-2">都道府県</th>
              <th className="px-2 py-2">充足率</th>
              {TRACKED_FIELDS.map((field) => (
                <th key={field} className="px-2 py-2">
                  {TRACKED_FIELD_LABEL[field]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {prioritized.map(({ facility, completeness }) => (
              <tr key={facility.id} className="border-t border-slate-100">
                <td className="px-2 py-2">
                  <Link href={`/facilities/${facility.id}`} className="text-emerald-600 hover:underline">
                    {facility.name}
                  </Link>
                </td>
                <td className="px-2 py-2 text-slate-500">{facility.prefectureName}</td>
                <td className="px-2 py-2 text-slate-500">
                  {Math.round(completeness.completenessRatio * 100)}%
                </td>
                {TRACKED_FIELDS.map((field) => (
                  <td key={field} className="px-2 py-2">
                    <StatusDot status={completeness.fields[field]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatusDot({ status }: { status: 'confirmed' | 'unavailable' | 'unlisted' | 'needsReview' }) {
  const color = {
    confirmed: 'bg-emerald-500',
    unavailable: 'bg-slate-400',
    unlisted: 'bg-amber-400',
    needsReview: 'bg-rose-500',
  }[status];
  return (
    <span
      className={`inline-block h-3 w-3 rounded-full ${color}`}
      title={FIELD_STATUS_LABEL[status]}
    />
  );
}
