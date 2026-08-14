import { SiteHeader } from '@/components/SiteHeader';
import { CalendarView } from '@/components/CalendarView';

export const metadata = {
  title: 'カレンダー',
  description: 'お気に入り施設の空き状況（サンプル）と自分の練習予定を確認できます。',
};

export default function CalendarPage() {
  return (
    <>
      <SiteHeader />
      <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <h1 className="mb-4 text-xl font-bold text-slate-900">📅 カレンダー</h1>
        <CalendarView />
      </div>
    </>
  );
}
