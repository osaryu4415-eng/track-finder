import { FEE_KIND_LABEL, type FacilityFee, type FeeKind } from '@/types/facility';

/**
 * kind別に完全分離して表示する。個人利用・貸切・団体・夜間・トラックのみ・
 * フィールドのみ・屋内練習場・トレーニング室・補助競技場を絶対に混同しない。
 * 1つの<dl>にまとめて「代表額」として出す、といった省略はしない。
 */
const DISPLAY_ORDER: FeeKind[] = [
  'individual',
  'general',
  'rental',
  'organization',
  'school',
  'night',
  'trackOnly',
  'fieldOnly',
  'indoor',
  'trainingRoom',
  'auxiliaryTrack',
];

export function FeeTable({ fees, feeNote }: { fees: FacilityFee[]; feeNote: string | null }) {
  if (fees.length === 0) {
    return (
      <div>
        <p className="text-slate-400">公式サイトに記載なし</p>
        {feeNote && <p className="mt-1 text-sm text-slate-500">{feeNote}</p>}
      </div>
    );
  }

  const byKind = new Map<FeeKind, FacilityFee[]>();
  for (const fee of fees) {
    byKind.set(fee.kind, [...(byKind.get(fee.kind) ?? []), fee]);
  }

  return (
    <div className="space-y-3">
      {DISPLAY_ORDER.filter((kind) => byKind.has(kind)).map((kind) => (
        <div key={kind}>
          <h4 className="text-sm font-semibold text-slate-700">
            {FEE_KIND_LABEL[kind]}
          </h4>
          <ul className="mt-1 space-y-1">
            {byKind.get(kind)!.map((fee, i) => (
              <li key={i} className="text-sm text-slate-600">
                {fee.amount !== null ? (
                  <span className="font-medium text-slate-900">
                    {fee.amount}円{fee.unit ? ` / ${fee.unit}` : ''}
                  </span>
                ) : (
                  <span className="text-slate-500">{fee.description}</span>
                )}
                {fee.target && <span className="ml-1 text-slate-400">（{fee.target}）</span>}
                {fee.conditions && <span className="ml-1 text-slate-400">{fee.conditions}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {feeNote && <p className="text-sm text-slate-500">{feeNote}</p>}
    </div>
  );
}
