import { VERIFICATION_LEVEL_LABEL, type VerificationLevel } from '@/types/facility';

const STYLE: Record<VerificationLevel, string> = {
  officialVerified: 'bg-emerald-100 text-emerald-800',
  officialPdf: 'bg-sky-100 text-sky-800',
  governmentVerified: 'bg-teal-100 text-teal-800',
  officialSearchResult: 'bg-amber-100 text-amber-800',
  unverified: 'bg-slate-200 text-slate-600',
};

export function VerificationBadge({ level }: { level: VerificationLevel }) {
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STYLE[level]}`}
    >
      {VERIFICATION_LEVEL_LABEL[level]}
    </span>
  );
}
