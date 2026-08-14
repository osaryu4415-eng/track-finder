import {
  AVAILABILITY_COLOR,
  AVAILABILITY_LABEL,
  AVAILABILITY_SHORT_LABEL,
  type AvailabilityStatus,
} from '@/types/availability';

export function StatusDot({ status, size = 10 }: { status: AvailabilityStatus; size?: number }) {
  const color = AVAILABILITY_COLOR[status];
  const isUnknown = status === 'unknown';
  return (
    <span
      className="inline-block rounded-full"
      style={{
        width: size,
        height: size,
        background: isUnknown ? 'transparent' : color,
        border: isUnknown ? `2px solid ${color}` : undefined,
      }}
    />
  );
}

export function StatusChip({ status, compact = false }: { status: AvailabilityStatus; compact?: boolean }) {
  const color = AVAILABILITY_COLOR[status];
  return (
    <span
      className="inline-flex items-center rounded-full border"
      style={{
        padding: compact ? '3px 7px' : '5px 10px',
        background: `${color}1a`,
        borderColor: `${color}73`,
      }}
    >
      <StatusDot status={status} size={compact ? 7 : 9} />
      <span
        className="ml-1.5 font-bold"
        style={{ color, fontSize: compact ? 11.5 : 13 }}
      >
        {compact ? AVAILABILITY_SHORT_LABEL[status] : AVAILABILITY_LABEL[status]}
      </span>
    </span>
  );
}
