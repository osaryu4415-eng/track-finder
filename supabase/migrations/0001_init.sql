-- Track Finder 初期スキーマ
--
-- 設計書（全国陸上競技場検索 Webアプリ 設計書）の facilities/tracks/usage/fees
-- モデルをそのままDDLにしたもの。Flutter版 lib/features/facilities/domain/facility.dart
-- の enum・不変条件と1対1で対応させている。
--
-- 最重要ルール：確認できない値は必ず NULL。false や「不可」で埋めない。
-- このスキーマは「未接続のSupabaseプロジェクトに後で適用する」ためのファイルであり、
-- 今回のセッションではまだ流し込んでいない（接続情報が無いため）。

create extension if not exists "pgcrypto";

create type facility_type as enum ('certified', 'nonCertified');

create type certification_class as enum (
  'class1', 'class2', 'class3', 'class4', 'class4L', 'certifiedClassUnknown'
);

create type facility_ownership as enum (
  'publicSector', 'university', 'school', 'corporate', 'unknown'
);

create type facility_status as enum (
  'active', 'temporarilyClosed', 'permanentlyClosed', 'privateOnly', 'schoolOnly', 'unknown'
);

create type verification_level as enum (
  'officialVerified', 'officialPdf', 'governmentVerified', 'officialSearchResult', 'unverified'
);

create type fee_kind as enum (
  'individual', 'general', 'rental', 'organization', 'school', 'night',
  'fieldOnly', 'trackOnly', 'indoor', 'trainingRoom', 'auxiliaryTrack'
);

create type source_type as enum (
  'officialFacility', 'officialAvailability', 'reservationSystem',
  'officialPdf', 'governmentOpenData', 'otherOfficial'
);

-- ── facilities ──────────────────────────────────────────────
create table facilities (
  id text primary key,
  name text not null,
  official_name text,
  aliases text[] not null default '{}',

  prefecture_code text not null,
  prefecture_name text not null,
  city text not null default '',
  address text not null,
  postal_code text,
  phone text,

  latitude double precision,
  longitude double precision,
  coordinates_approximate boolean not null default true,

  facility_type facility_type not null,
  certification_class certification_class,
  certification_text text,
  -- 公認番号は「確実に一致していない施設に推測で付けない」という運用ルールを
  -- DBレベルでも保証する。null は何個あってもよいが、値が入るなら一意。
  jaaf_number text unique,
  jaaf_valid_from date,
  jaaf_valid_until date,

  ownership facility_ownership not null default 'unknown',
  university_related boolean not null default false,
  needs_ownership_review boolean not null default false,

  status facility_status not null default 'unknown',
  suspended_from date,
  suspended_until date,
  suspension_reason text,

  operator text,
  official_url text,
  official_availability_url text,

  verification verification_level not null default 'unverified',
  last_checked_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- 緯度経度は「両方確定」か「両方null」のみ許す。片方だけの中途半端な
  -- 状態はピンを立てる/立てないの判定を誤らせるため禁止する。
  constraint coordinates_both_or_neither check (
    (latitude is null) = (longitude is null)
  ),
  -- 非公認施設は公認番号・公認種別を持たない。
  constraint non_certified_has_no_jaaf check (
    facility_type = 'certified' or (jaaf_number is null and certification_class is null)
  )
);

create index facilities_prefecture_idx on facilities (prefecture_code);
create index facilities_facility_type_idx on facilities (facility_type);
create index facilities_university_idx on facilities (university_related);

-- 通常検索からの除外可否。university_related かつ general_use が
-- 確認済みtrueでない、という Flutter版 filteredFacilitiesProvider と同じ式を
-- 生成列にする。固定フラグとして書き込まず、usage.general_use の更新に
-- 自動追従させるため generated column ではなく view 側で算出する（下記）。

-- ── tracks（施設1件につき1行） ─────────────────────────────
create table tracks (
  facility_id text primary key references facilities (id) on delete cascade,
  has_400m_track boolean not null,
  track_length integer,
  lanes integer,
  surface text,
  lighting boolean
);

-- ── usage（施設1件につき1行） ──────────────────────────────
create table usage (
  facility_id text primary key references facilities (id) on delete cascade,
  individual_use boolean,
  general_use boolean,
  opening_hours text,
  closed_days text,
  reservation_url text,
  reservation_required boolean
);

-- ── fees（施設1件につき複数行、kindで種別を分離） ────────────
create table fees (
  id uuid primary key default gen_random_uuid(),
  facility_id text not null references facilities (id) on delete cascade,
  kind fee_kind not null,
  amount integer,
  unit text,
  target text,
  conditions text,
  description text not null,
  source_url text not null,
  verification verification_level not null,
  checked_at timestamptz
);

create index fees_facility_idx on fees (facility_id);
create index fees_kind_idx on fees (kind);

-- ── sources（施設1件につき複数行） ────────────────────────────
create table sources (
  id uuid primary key default gen_random_uuid(),
  facility_id text not null references facilities (id) on delete cascade,
  type source_type not null,
  name text not null,
  url text not null,
  checked_at timestamptz not null,
  is_primary boolean not null default false
);

create index sources_facility_idx on sources (facility_id);

-- ── 検索用ビュー：excludeFromDefaultSearch を都度算出 ─────────
create view facilities_search as
select
  f.*,
  (f.university_related and coalesce(u.general_use, false) is not true) as exclude_from_default_search
from facilities f
left join usage u on u.facility_id = f.id;

comment on view facilities_search is
  '大学施設の除外可否は固定値で保存せず、usage.general_use から都度算出する。'
  '一般開放が確認できれば自動的に検索対象へ戻る。';
