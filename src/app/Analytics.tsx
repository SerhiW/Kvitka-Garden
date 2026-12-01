'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';

const id = 'G-P0ZSB3GYB5';

export default function Analytics() {
  const pathname = usePathname();
  if (pathname === '/order' || pathname === '/admin') return null;
  return <>
    <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
    <Script id="google-analytics" strategy="afterInteractive">
      {`
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', '${id}');
      `}
    </Script>
  </>;
}
