import './farm.css'
export const metadata={
  "title": {
    "absolute": "Троянди від виробника в Підбірцях біля Львова | Kvitka.garden"
  },
  "description": "Вирощуємо троянди у власних теплицях у Підбірцях біля Львова. У сезон зрізаємо їх для букетів із доставкою у Львів і Винники.",
  "alternates": {
    "canonical": "https://www.kvitka.lviv.ua/troiandy-vid-vyrobnyka"
  },
  "openGraph": {"images":["https://www.kvitka.lviv.ua/farm/greenhouse.webp"],
    "title": "Троянди від виробника в Підбірцях біля Львова | Kvitka.garden",
    "description": "Вирощуємо троянди у власних теплицях у Підбірцях біля Львова. У сезон зрізаємо їх для букетів із доставкою у Львів і Винники.",
    "url": "https://www.kvitka.lviv.ua/troiandy-vid-vyrobnyka",
    "locale": "uk_UA",
    "type": "website"
  }
}
const schema={
  "@context": "https://schema.org",
  "@type": "AboutPage","image":"https://www.kvitka.lviv.ua/farm/greenhouse.webp",
  "name": "Троянди від виробника в Підбірцях біля Львова | Kvitka.garden",
  "url": "https://www.kvitka.lviv.ua/troiandy-vid-vyrobnyka",
  "description": "Вирощуємо троянди у власних теплицях у Підбірцях біля Львова. У сезон зрізаємо їх для букетів із доставкою у Львів і Винники.",
  "about": {
    "@type": "Place",
    "name": "Теплиці Kvitka.garden",
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "Підбірці",
      "addressRegion": "Львівська область",
      "addressCountry": "UA"
    }
  },
  "publisher": {
    "@type": "Organization",
    "name": "Kvitka.garden",
    "url": "https://www.kvitka.lviv.ua"
  }
}
export default function Farm(){return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema)}}/>
<div className="roseFarm">
<header><a href="https://www.kvitka.lviv.ua">Kvitka.garden</a><a href="https://www.kvitka.lviv.ua/bukety-v-naiavnosti">Готові букети ↗</a></header>
<main><div className="farmIntro"><div>
<h1>Наші теплиці</h1>
<p>Тут, неподалік Львова, у с. Підбірці, ми вирощуємо троянди для Kvitka.garden. У сезон зрізаємо квіти й збираємо з них букети для доставки у Львів та Винники.</p>
<svg viewBox="0 0 600 146" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
<path d="M0 139H600M70 139V90L171 42L272 90V139M171 42L353 12L484 57V139M272 90L484 57M70 90H272M171 42V139M132 139V91H210V139M116 68L296 21L407 69V139M223 67L411 32M108 90V139M236 90V139M321 82V139M365 76V139M446 63V139M281 139V129Q295 98 308 129Q321 105 338 127Q351 97 373 128Q387 100 405 126Q423 104 436 126Q453 92 477 130M30 139Q28 124 48 125Q53 112 70 123M484 132Q503 108 515 129Q539 116 544 139"/>
</svg></div><img src="/farm/greenhouse.webp" alt="Зрізання червоних троянд у теплиці Kvitka.garden у Підбірцях"/></div><div className="farmGallery"><a href="/farm/peach.webp"><img loading="lazy" src="/farm/peach.webp" alt="Персикова троянда на кущі"/></a>
<a href="/farm/ivory.webp"><img loading="lazy" src="/farm/ivory.webp" alt="Бутони кремово-білих троянд"/></a>
<a href="/farm/ruby.webp"><img loading="lazy" src="/farm/ruby.webp" alt="Букет бордових троянд із рожевою стрічкою"/></a>
<a href="/farm/red.webp"><img loading="lazy" src="/farm/red.webp" alt="Червона троянда зблизька"/></a>
<a href="/farm/white.webp"><img loading="lazy" src="/farm/white.webp" alt="Букет білих троянд"/></a>
<a href="/farm/apricot.webp"><img loading="lazy" src="/farm/apricot.webp" alt="Троянди абрикосового відтінку"/></a>
<a href="/farm/spray.webp"><img loading="lazy" src="/farm/spray.webp" alt="Рожеві та червоні кущові троянди"/></a></div><a href="/farm/exterior.webp" style={{display:"block",marginTop:"clamp(18px,3vw,36px)"}}><img loading="lazy" src="/farm/exterior.webp" width="2048" height="1536" style={{display:"block",width:"100%",height:"auto",maxHeight:"480px",objectFit:"cover",objectPosition:"50% 58%"}} alt="Теплиці Kvitka.garden у селі Підбірці, вигляд ззовні"/></a></main>
<footer><a href="https://www.kvitka.lviv.ua/kaviarnia-kvitkarnia">Самовивіз у кав’ярні · Тракт Глинянський, 1Е</a><a href="https://www.instagram.com/kvitka.garden/">@kvitka.garden ↗</a></footer></div></>}