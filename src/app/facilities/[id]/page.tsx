import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFacilityById } from '@/lib/data/facilities';
import {
  CERTIFICATION_CLASS_LABEL,
  FACILITY_STATUS_LABEL,
  FACILITY_TYPE_LABEL,
  displayOfficialName,
  fullAddress,
} from '@/types/facility';
import { BooleanField, TextField } from '@/components/NullableField';
import { VerificationBadge } from '@/components/VerificationBadge';
import { FeeTable } from '@/components/FeeTable';
import { FavoriteButton } from '@/components/FavoriteButton';
import { FacilityMap } from '@/components/FacilityMap';

export async function generateMetadata(
  props: PageProps<'/facilities/[id]'>,
): Promise<Metadata> {
  const { id } = await props.params;
  const f = await getFacilityById(id);
  if (!f) return { title: '施設が見つかりません' };

  const name = displayOfficialName(f);
  const type = FACILITY_TYPE_LABEL[f.facilityType];
  const cls = f.certificationClass ? `・${CERTIFICATION_CLASS_LABEL[f.certificationClass]}` : '';
  const description =
    `${f.prefectureName}${f.city}の陸上競技場（${type}${cls}）。` +
    `個人利用の可否・料金・利用時間・予約方法を公式情報の確認状況とあわせて掲載しています。`;

  return {
    title: name,
    description,
    // metadataBase により本番URLの絶対URLへ解決される。
    alternates: { canonical: `/facilities/${f.id}` },
    openGraph: {
      title: `${name} | Track Finder`,
      description,
      type: 'article',
      url: `/facilities/${f.id}`,
    },
  };
}

export default async function FacilityDetailPage(
  props: PageProps<'/facilities/[id]'>,
) {
  const { id } = await props.params;
  const facility = await getFacilityById(id);
  if (!facility) notFound();
  const f = facility;

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
      <Link href="/" className="text-sm text-emerald-600 hover:underline">
        ← 検索に戻る
      </Link>

      <header className="mt-3 mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-slate-900">
            {displayOfficialName(f)}
          </h1>
          <FavoriteButton facilityId={f.id} />
          <VerificationBadge level={f.verification} />
          {f.universityRelated && (
            <span className="rounded bg-violet-100 px-2 py-0.5 text-xs text-violet-700">
              大学施設{f.excludeFromDefaultSearch ? '（通常検索では非表示）' : '（一般開放確認済み）'}
            </span>
          )}
        </div>

        {/* 優先度1: 利用可能か */}
        <p
          className={`mt-2 rounded px-3 py-2 text-sm ${
            f.status === 'active'
              ? 'bg-emerald-50 text-emerald-800'
              : f.status === 'unknown'
                ? 'bg-slate-50 text-slate-500'
                : 'bg-amber-50 text-amber-800'
          }`}
        >
          {f.status === 'active'
            ? '✓ 現在の状態：利用可'
            : f.status === 'unknown'
              ? '状態は未確認です。利用前に公式サイトをご確認ください'
              : `⚠ 現在の状態：${FACILITY_STATUS_LABEL[f.status]}${f.suspensionReason ? `（${f.suspensionReason}）` : ''}`}
        </p>
      </header>

      {/* 優先度2: 個人利用できるか */}
      <Section title="個人利用">
        <Row label="個人利用">
          {f.usage.individualUse === null ? (
            <span className="text-slate-400">公式サイトに記載なし</span>
          ) : f.usage.individualUse ? (
            <span className="font-medium text-emerald-700">個人利用可</span>
          ) : (
            <span className="font-medium text-slate-600">公式確認：利用不可</span>
          )}
        </Row>
        <Row label="一般利用"><BooleanField value={f.usage.generalUse} /></Row>
        <Row label="ナイター"><BooleanField value={f.track.lighting} trueLabel="あり" falseLabel="なし" /></Row>
      </Section>

      {/* 優先度3: 料金 */}
      <Section title="料金">
        <FeeTable fees={f.fees} feeNote={f.feeNote} />
      </Section>

      {/* 優先度4: 利用時間 */}
      <Section title="利用時間・休場日">
        <Row label="利用時間"><TextField value={f.usage.openingHours} /></Row>
        <Row label="休場日"><TextField value={f.usage.closedDays} /></Row>
      </Section>

      {/* 優先度5: 予約方法・空き状況 */}
      <Section title="予約・空き状況">
        <Row label="予約">
          {f.usage.reservationUrl ? (
            <a href={f.usage.reservationUrl} target="_blank" rel="noreferrer" className="text-emerald-600 hover:underline">
              予約ページへ
            </a>
          ) : (
            <span className="text-slate-400">公式サイトに記載なし</span>
          )}
        </Row>
        <Row label="空き状況">
          {f.officialAvailabilityUrl ? (
            <a href={f.officialAvailabilityUrl} target="_blank" rel="noreferrer" className="text-emerald-600 hover:underline">
              公式の空き状況を見る →
            </a>
          ) : (
            <span className="text-slate-400">
              公式サイトに記載なし（空き状況ページの有無と、実際に空いているかは別の情報です）
            </span>
          )}
        </Row>
      </Section>

      {/* 優先度6: 公式サイト */}
      <Section title="公式サイト">
        {f.officialUrl ? (
          <a href={f.officialUrl} target="_blank" rel="noreferrer" className="text-emerald-600 hover:underline">
            公式サイトを見る →
          </a>
        ) : (
          <p className="text-slate-400">公式サイトに記載なし</p>
        )}
        <p className="mt-2 text-xs text-slate-400">
          料金・利用条件は変更される場合があります。最新情報は必ず公式サイトでご確認ください。
        </p>
      </Section>

      {/* 優先度7: 住所 */}
      <Section title="所在地">
        <Row label="都道府県"><TextField value={f.prefectureName} /></Row>
        <Row label="所在地"><TextField value={fullAddress(f)} /></Row>
        <Row label="住所"><TextField value={f.address} /></Row>
        <Row label="電話番号"><TextField value={f.phone} /></Row>
      </Section>

      {/* 優先度8: 地図 */}
      <Section title="地図">
        <FacilityMap facilities={[f]} />
      </Section>

      {/* 優先度9: 公認情報 */}
      <Section title="公認情報">
        <Row label="区分">{FACILITY_TYPE_LABEL[f.facilityType]}</Row>
        <Row label="JAAF公認種別">
          <TextField value={f.certificationClass ? CERTIFICATION_CLASS_LABEL[f.certificationClass] : null} />
        </Row>
        <Row label="公認番号"><TextField value={f.jaafNumber} /></Row>
        <Row label="公認期間">
          {f.jaafValidFrom && f.jaafValidUntil ? (
            `${f.jaafValidFrom.slice(0, 10)} 〜 ${f.jaafValidUntil.slice(0, 10)}`
          ) : (
            <span className="text-slate-400">公式サイトに記載なし</span>
          )}
        </Row>
        <Row label="トラック長">
          <TextField value={f.track.trackLength ? `${f.track.trackLength}m` : null} />
        </Row>
        <Row label="レーン数"><TextField value={f.track.lanes ? `${f.track.lanes}レーン` : null} /></Row>
        <Row label="路面"><TextField value={f.track.surface} /></Row>
      </Section>

      <Section title="施設情報">
        <Row label="正式名称"><TextField value={f.officialName ?? f.name} /></Row>
        <Row label="愛称・旧名称">
          {f.aliases.length > 0 ? (
            <span>{f.aliases.join(' / ')}</span>
          ) : (
            <span className="text-slate-400">公式サイトに記載なし</span>
          )}
        </Row>
      </Section>

      <Section title="情報源・確認日">
        <ul className="space-y-1 text-sm">
          {f.sources.map((s, i) => (
            <li key={i}>
              <a href={s.url} target="_blank" rel="noreferrer" className="text-emerald-600 hover:underline">
                {s.name}
              </a>
              <span className="ml-2 text-xs text-slate-400">
                {s.checkedAt.slice(0, 10)} 確認
              </span>
            </li>
          ))}
        </ul>
        {f.lastCheckedAt ? (
          <p className="mt-2 text-xs text-slate-400">最終確認日：{f.lastCheckedAt.slice(0, 10)}</p>
        ) : (
          <p className="mt-2 text-xs text-slate-400">最終確認日：公式サイトに記載なし</p>
        )}
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6 rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="mb-3 text-sm font-bold text-slate-500">{title}</h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-2 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="col-span-2">{children}</dd>
    </div>
  );
}
