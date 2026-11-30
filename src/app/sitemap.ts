import type { MetadataRoute } from 'next';

const siteUrl = 'https://www.kvitka.lviv.ua';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: siteUrl, changeFrequency: 'daily', priority: 1 },
    { url: siteUrl + '/dostavka-kvitiv-vynnyky' },
  ];
}
