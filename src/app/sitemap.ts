import type { MetadataRoute } from 'next';
import { getAllFacilities } from '@/lib/data/facilities';
import { siteUrl } from '@/lib/site';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const facilities = await getAllFacilities();

  return [
    { url: siteUrl, changeFrequency: 'weekly', priority: 1 },
    { url: `${siteUrl}/favorites`, changeFrequency: 'monthly', priority: 0.3 },
    ...facilities.map((f) => ({
      url: `${siteUrl}/facilities/${f.id}`,
      // 施設情報を最後に確認した日。公式サイト側の更新日ではない。
      lastModified: f.lastCheckedAt ? new Date(f.lastCheckedAt) : undefined,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ];
}
