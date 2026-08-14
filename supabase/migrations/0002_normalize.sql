-- 正規化の追加: prefectures / facility_aliases / facility_verifications
--
-- 0001_init.sql に対する追加分。0001と同様、まだどのSupabaseプロジェクトにも
-- 適用していない（接続情報が無いため）。適用するときは 0001 → 0002 の順に流す。

-- ── prefectures（都道府県マスタ） ──────────────────────────
create table prefectures (
  code text primary key,
  name text not null,
  region text not null
);

insert into prefectures (code, name, region) values
  ('01','北海道','北海道'),('02','青森県','東北'),('03','岩手県','東北'),('04','宮城県','東北'),
  ('05','秋田県','東北'),('06','山形県','東北'),('07','福島県','東北'),('08','茨城県','関東'),
  ('09','栃木県','関東'),('10','群馬県','関東'),('11','埼玉県','関東'),('12','千葉県','関東'),
  ('13','東京都','関東'),('14','神奈川県','関東'),('15','新潟県','中部'),('16','富山県','中部'),
  ('17','石川県','中部'),('18','福井県','中部'),('19','山梨県','中部'),('20','長野県','中部'),
  ('21','岐阜県','中部'),('22','静岡県','中部'),('23','愛知県','中部'),('24','三重県','近畿'),
  ('25','滋賀県','近畿'),('26','京都府','近畿'),('27','大阪府','近畿'),('28','兵庫県','近畿'),
  ('29','奈良県','近畿'),('30','和歌山県','近畿'),('31','鳥取県','中国'),('32','島根県','中国'),
  ('33','岡山県','中国'),('34','広島県','中国'),('35','山口県','中国'),('36','徳島県','四国'),
  ('37','香川県','四国'),('38','愛媛県','四国'),('39','高知県','四国'),('40','福岡県','九州'),
  ('41','佐賀県','九州'),('42','長崎県','九州'),('43','熊本県','九州'),('44','大分県','九州'),
  ('45','宮崎県','九州'),('46','鹿児島県','九州'),('47','沖縄県','沖縄');

alter table facilities
  add constraint facilities_prefecture_fk foreign key (prefecture_code) references prefectures (code);

-- 0001時点で facilities.fee_note カラムが漏れていた（TypeScript側の
-- Facility.feeNote / 移行データには存在するのにDDLに無かった）ため追加する。
alter table facilities add column fee_note text;

-- ── facility_aliases（愛称・旧名称・命名権名称） ────────────
-- facilities.aliases (text[]) をやめてこちらに一本化する。
alter table facilities drop column if exists aliases;

create table facility_aliases (
  id uuid primary key default gen_random_uuid(),
  facility_id text not null references facilities (id) on delete cascade,
  alias text not null,
  unique (facility_id, alias)
);

create index facility_aliases_facility_idx on facility_aliases (facility_id);

-- ── facility_verifications（項目別の調査状況） ──────────────
-- Web版 src/lib/completeness.ts が算出する状態を、Supabase運用時は
-- ここに永続化できるようにする（値そのものではなく「確認状況」を管理する表）。
-- ローカルJSON運用中はこの表を使わず、都度その場で算出する。
create type field_verification_status as enum (
  'confirmed', 'unavailable', 'unlisted', 'needsReview'
);

create table facility_verifications (
  id uuid primary key default gen_random_uuid(),
  facility_id text not null references facilities (id) on delete cascade,
  field_name text not null,
  status field_verification_status not null,
  confirmed_at timestamptz,
  source_url text,
  unique (facility_id, field_name)
);

create index facility_verifications_facility_idx on facility_verifications (facility_id);
