import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async headers() {
    return [{
      source: '/:path*',
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
    }];
  },
  async redirects() {
    return [
      { source: '/', destination: '/order', permanent: false },
      { source: '/dostavka-kvitiv-vynnyky', destination: 'https://www.kvitka.lviv.ua/dostavka-kvitiv-vynnyky', permanent: false },
      { source: '/sitemap.xml', destination: 'https://www.kvitka.lviv.ua/sitemap.xml', permanent: false },
    ];
  },
};

export default nextConfig;
