/** Flutter版 `lib/features/events/domain/personal_event.dart` の移植。 */
export interface PersonalEvent {
  id: string;
  facilityId: string;
  title: string;
  /** ISO文字列で保持する（localStorageに直接JSON化できるようにするため）。 */
  start: string;
  end: string;
  description?: string;
}

/** そのイベントが指定日にあるか（日付部分だけを比較する）。 */
export function isEventOn(event: PersonalEvent, date: Date): boolean {
  const start = new Date(event.start);
  return (
    start.getFullYear() === date.getFullYear() &&
    start.getMonth() === date.getMonth() &&
    start.getDate() === date.getDate()
  );
}
