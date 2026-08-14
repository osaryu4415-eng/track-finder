'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { getAllFacilities } from '@/lib/data/facilities';
import { useCalendarFacilities } from '@/lib/useCalendarFacilities';
import { useFavorites } from '@/lib/useFavorites';
import { usePersonalEvents } from '@/lib/usePersonalEvents';
import { sampleAvailabilityDayFor } from '@/lib/sampleAvailability';
import { useAutoRefresh } from '@/lib/useAutoRefresh';
import { resolveFacilityDayStatus, hasData, isBookable, type AvailabilityStatus } from '@/types/availability';
import { StatusChip, StatusDot } from '@/components/StatusChip';
import type { Facility } from '@/types/facility';

const WEEKDAY_LABELS = ['日', '月', '火', '水', '木', '金', '土'];

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function isSuspendedOn(f: Facility, date: Date): boolean {
  if (!f.suspendedFrom && !f.suspendedUntil) return false;
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (f.suspendedFrom && d < new Date(f.suspendedFrom)) return false;
  if (f.suspendedUntil && d > new Date(f.suspendedUntil)) return false;
  return true;
}

function dayStatusFor(f: Facility, date: Date): AvailabilityStatus {
  return resolveFacilityDayStatus({
    suspended: isSuspendedOn(f, date),
    day: sampleAvailabilityDayFor(f.id, date),
  });
}

/** その日の代表状態。選択中の施設のうち最も良い状態を採る。unknownには寄せない。 */
function bestStatusFor(facilities: Facility[], date: Date): AvailabilityStatus {
  let best: AvailabilityStatus = 'unknown';
  for (const f of facilities) {
    const s = dayStatusFor(f, date);
    if (s === 'available') return s;
    if (s === 'partial') best = s;
    else if (best === 'unknown' && s !== 'unknown') best = s;
  }
  return best;
}

export function CalendarView() {
  const [all, setAll] = useState<Facility[] | null>(null);
  useEffect(() => {
    getAllFacilities().then(setAll);
  }, []);

  const { ids: calendarIds, ready: calendarReady, isSelected, toggle } = useCalendarFacilities();
  const { ids: favoriteIds } = useFavorites();
  const { onDate, add, remove } = usePersonalEvents();
  // サンプル空き状況を定期的に再取得したように見せる（値そのものは日付から
  // 決定的に決まるため変わらないが、fetchedAtが更新され続けることを
  // 「最終更新」表示で可視化する。実データCollector導入後も同じ仕組みで
  // ポーリングできる）。
  const lastUpdated = useAutoRefresh(60_000);

  const [monthSpan, setMonthSpan] = useState<1 | 2>(1);
  const [anchor, setAnchor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selected, setSelected] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [addingEvent, setAddingEvent] = useState(false);

  const calendarFacilities = useMemo(
    () => (all ?? []).filter((f) => calendarIds.includes(f.id)),
    [all, calendarIds],
  );

  if (all === null || !calendarReady) {
    return <p className="text-sm text-slate-400">読み込み中…</p>;
  }

  const shownFacilities = onlyAvailable
    ? calendarFacilities.filter((f) => isBookable(dayStatusFor(f, selected)))
    : calendarFacilities;

  const eventsToday = onDate(selected);

  return (
    <div>
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
        <div className="flex items-center justify-between gap-2">
          <span>
            ⚠ 空き状況は<strong>サンプルデータ</strong>です。公式の空き状況ページ（施設詳細から確認できます）で
            実際の空き状況をご確認ください。
          </span>
          <span
            className="flex shrink-0 items-center gap-1 text-amber-600"
            title="1分ごとに自動更新しています"
          >
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500 opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-amber-500" />
            </span>
            最終更新 {lastUpdated.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-sm font-semibold text-emerald-700"
        >
          🏟{' '}
          <span className="truncate">
            {calendarFacilities.length === 0
              ? '表示する競技場を選択'
              : calendarFacilities.map((f) => f.name).join('・')}
          </span>
          <span className="shrink-0">{pickerOpen ? '▲' : '▼'}</span>
        </button>
      </div>

      {pickerOpen && (
        <div className="mt-2 max-h-72 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3">
          <p className="mb-2 text-xs text-slate-500">
            お気に入り（{favoriteIds.length}件）とは別に管理されます。お気に入りに入れたまま、カレンダーには出さないこともできます。
          </p>
          <ul className="space-y-1">
            {all.map((f) => (
              <li key={f.id}>
                <label className="flex items-start gap-2 py-1 text-sm">
                  <input
                    type="checkbox"
                    checked={isSelected(f.id)}
                    onChange={() => toggle(f.id)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300"
                  />
                  <span>
                    {f.name}
                    {favoriteIds.includes(f.id) && <span className="ml-1">★</span>}
                    <span className="block text-xs text-slate-400">
                      {f.prefectureName}
                      {f.city}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}

      {calendarFacilities.length === 0 ? (
        <p className="mt-4 rounded-lg bg-slate-100 p-3 text-sm text-slate-500">
          カレンダーに表示する競技場が選択されていません。上の「表示する競技場を選択」から選んでください。
        </p>
      ) : (
        <>
          <div className="mt-4 flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm">
              {([1, 2] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setMonthSpan(n)}
                  className={`rounded-md px-3 py-1 ${monthSpan === n ? 'bg-emerald-600 text-white' : 'text-slate-600'}`}
                >
                  {n}ヶ月
                </button>
              ))}
            </div>
            <div className="ml-auto flex gap-1">
              <button
                type="button"
                onClick={() => setAnchor((a) => new Date(a.getFullYear(), a.getMonth() - 1, 1))}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-sm text-slate-600"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => setAnchor((a) => new Date(a.getFullYear(), a.getMonth() + 1, 1))}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-sm text-slate-600"
              >
                →
              </button>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-6 sm:grid-cols-2">
            {Array.from({ length: monthSpan }).map((_, i) => (
              <MonthGrid
                key={i}
                month={new Date(anchor.getFullYear(), anchor.getMonth() + i, 1)}
                selected={selected}
                onSelect={setSelected}
                statusFor={(d) => bestStatusFor(calendarFacilities, d)}
              />
            ))}
          </div>

          <hr className="mt-6 border-slate-200" />

          <div className="mt-4 flex items-center justify-between">
            <p className="text-base font-bold">
              {selected.getMonth() + 1}月{selected.getDate()}日({WEEKDAY_LABELS[selected.getDay()]})
            </p>
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              空きのみ
            </label>
          </div>

          <div className="mt-3">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-bold text-slate-500">自分の予定</p>
              <button
                type="button"
                onClick={() => setAddingEvent((v) => !v)}
                className="text-xs text-emerald-600 hover:underline"
              >
                {addingEvent ? '閉じる' : '+ 予定を追加'}
              </button>
            </div>

            {addingEvent && (
              <AddEventForm
                date={selected}
                facilities={calendarFacilities.length > 0 ? calendarFacilities : all}
                onAdd={(event) => {
                  add(event);
                  setAddingEvent(false);
                }}
              />
            )}

            {eventsToday.map((e) => (
              <div key={e.id} className="mb-2 rounded-lg bg-emerald-50 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-emerald-800">🏃 自分の予定</p>
                    <p className="mt-1 text-sm font-semibold text-emerald-900">
                      {new Date(e.start).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}〜
                      {new Date(e.end).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}{' '}
                      {e.title}
                    </p>
                    {e.description && (
                      <p className="mt-1 whitespace-pre-line text-xs text-emerald-800">{e.description}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(e.id)}
                    className="shrink-0 text-xs text-emerald-700 hover:underline"
                  >
                    削除
                  </button>
                </div>
              </div>
            ))}

            {shownFacilities.length === 0 ? (
              <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-500">
                {onlyAvailable
                  ? 'この日に「空き」と確認できている競技場はありません（空き状況を取得できていない競技場が含まれている可能性があります）。'
                  : '表示する競技場がありません。'}
              </p>
            ) : (
              shownFacilities.map((f) => (
                <FacilityDaySection key={f.id} facility={f} date={selected} />
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}

function MonthGrid({
  month,
  selected,
  onSelect,
  statusFor,
}: {
  month: Date;
  selected: Date;
  onSelect: (d: Date) => void;
  statusFor: (d: Date) => AvailabilityStatus;
}) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const leading = first.getDay();
  const today = new Date();
  const todayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  const cells: (Date | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1)),
  ];

  return (
    <div>
      <p className="text-sm font-bold">
        {month.getFullYear()}年{month.getMonth() + 1}月
      </p>
      <div className="mt-2 grid grid-cols-7 text-center text-[11px] font-bold">
        {WEEKDAY_LABELS.map((label, i) => (
          <div key={label} className={i === 0 ? 'text-rose-600' : i === 6 ? 'text-sky-600' : 'text-slate-500'}>
            {label}
          </div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-0.5">
        {cells.map((date, i) => {
          if (!date) return <div key={i} />;
          const isSelected = sameDay(date, selected);
          const isToday = sameDay(date, todayDate);
          const status = statusFor(date);
          return (
            <button
              key={i}
              type="button"
              onClick={() => onSelect(date)}
              className={`flex flex-col items-center rounded-lg py-1.5 ${
                isSelected ? 'bg-emerald-100' : 'hover:bg-slate-50'
              } ${isToday && !isSelected ? 'ring-1 ring-emerald-400' : ''}`}
            >
              <span
                className={`text-xs ${isSelected ? 'font-bold' : 'font-medium'} ${
                  date.getDay() === 0 ? 'text-rose-600' : date.getDay() === 6 ? 'text-sky-600' : 'text-slate-800'
                }`}
              >
                {date.getDate()}
              </span>
              <span className="mt-0.5">
                <StatusDot status={status} size={7} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FacilityDaySection({ facility, date }: { facility: Facility; date: Date }) {
  const suspended = isSuspendedOn(facility, date);
  const day = sampleAvailabilityDayFor(facility.id, date);

  return (
    <div className="mb-3 rounded-lg border border-slate-200 p-3">
      <Link href={`/facilities/${facility.id}`} className="text-sm font-bold text-slate-900 hover:underline">
        {facility.name}
      </Link>
      <div className="mt-2">
        {suspended ? (
          <div className="flex items-start gap-2">
            <StatusChip status="closed" compact />
            <p className="text-xs text-slate-500">{facility.suspensionReason ?? 'この期間は利用できません。'}</p>
          </div>
        ) : !hasData(day) ? (
          <div className="flex items-start gap-2">
            <StatusChip status="unknown" compact />
            <p className="text-xs text-slate-500">空き状況は未取得です。公式の空き状況をご確認ください。</p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {day.slots.map((slot, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-28 shrink-0 text-xs tabular-nums text-slate-600">
                  {slot.start.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}〜
                  {slot.end.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}
                </span>
                <StatusChip status={slot.status} compact />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function AddEventForm({
  date,
  facilities,
  onAdd,
}: {
  date: Date;
  facilities: Facility[];
  onAdd: (event: { id: string; facilityId: string; title: string; start: string; end: string; description?: string }) => void;
}) {
  const [facilityId, setFacilityId] = useState(facilities[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('20:00');
  const [description, setDescription] = useState('');

  function toDateTime(time: string): string {
    const [h, m] = time.split(':').map(Number);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, m).toISOString();
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim() || !facilityId) return;
        onAdd({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          facilityId,
          title: title.trim(),
          start: toDateTime(startTime),
          end: toDateTime(endTime),
          description: description.trim() || undefined,
        });
      }}
      className="mb-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
    >
      <select
        value={facilityId}
        onChange={(e) => setFacilityId(e.target.value)}
        className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
      >
        {facilities.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="予定のタイトル（例: 400mポイント練習）"
        className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
        required
      />
      <div className="flex items-center gap-2">
        <input
          type="time"
          value={startTime}
          onChange={(e) => setStartTime(e.target.value)}
          className="rounded border border-slate-300 px-2 py-1.5 text-sm"
        />
        <span className="text-sm text-slate-400">〜</span>
        <input
          type="time"
          value={endTime}
          onChange={(e) => setEndTime(e.target.value)}
          className="rounded border border-slate-300 px-2 py-1.5 text-sm"
        />
      </div>
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="メモ（任意）"
        rows={2}
        className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
      />
      <button
        type="submit"
        className="rounded bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
      >
        追加
      </button>
    </form>
  );
}
