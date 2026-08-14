-- RLS（Row Level Security）
--
-- このアプリはログイン機構を持たない公開の検索サービス。
-- 想定するアクセスパターンは「anonキーでの読み取り専用」のみ。
-- 書き込み（データ投入・更新）は npm run import-to-supabase が使う
-- service role key 経由でのみ行う（service roleはRLSを無視するため、
-- 明示的なポリシーが無くても書き込める）。

alter table facilities enable row level security;
alter table tracks enable row level security;
alter table usage enable row level security;
alter table fees enable row level security;
alter table sources enable row level security;
alter table facility_aliases enable row level security;
alter table facility_verifications enable row level security;
alter table prefectures enable row level security;

create policy "anon can read facilities" on facilities for select to anon using (true);
create policy "anon can read tracks" on tracks for select to anon using (true);
create policy "anon can read usage" on usage for select to anon using (true);
create policy "anon can read fees" on fees for select to anon using (true);
create policy "anon can read sources" on sources for select to anon using (true);
create policy "anon can read facility_aliases" on facility_aliases for select to anon using (true);
create policy "anon can read prefectures" on prefectures for select to anon using (true);

-- facility_verifications は内部の調査状況管理用。将来の管理画面に認証を
-- 付けるまでは、anonからの読み取りも許可しない（一般ユーザーに見せる情報ではない）。
-- ポリシーを作らないことで、anon/authenticatedからは一切アクセスできない
-- （service roleのみアクセス可能）。
