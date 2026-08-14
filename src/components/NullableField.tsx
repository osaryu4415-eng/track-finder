/**
 * true/false/null の3値を「可能」「不可」「公式サイトに記載なし」で表示する。
 *
 * null を「不可」と混同しないことが設計書の最重要ルール。この表示分岐を
 * 通さずに boolean|null を直接文言化するコードは書かないこと。
 */
export function BooleanField({
  value,
  trueLabel = '可能',
  falseLabel = '不可',
}: {
  value: boolean | null;
  trueLabel?: string;
  falseLabel?: string;
}) {
  if (value === null) {
    return <span className="text-slate-400">公式サイトに記載なし</span>;
  }
  return (
    <span className={value ? 'text-emerald-700' : 'text-slate-600'}>
      {value ? trueLabel : falseLabel}
    </span>
  );
}

export function TextField({ value }: { value: string | null }) {
  if (value === null || value === '') {
    return <span className="text-slate-400">公式サイトに記載なし</span>;
  }
  return <span>{value}</span>;
}
