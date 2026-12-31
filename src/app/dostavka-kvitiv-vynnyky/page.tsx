import Link from 'next/link';
import type { Metadata } from 'next';
import HomePage from '../HomePage';

const title = 'Доставка квітів у Винники від виробника | Kvitka.garden';
const description = 'Букети й троянди з доставкою у Винники за 200 грн. Від 1 000 грн доставка безкоштовна. Оберіть букет онлайн або заберіть на Тракті Глинянському, 1Е.';
const url = 'https://www.kvitka.lviv.ua/dostavka-kvitiv-vynnyky';
const instagram = 'https://www.instagram.com/kvitka.garden/';
const phone = 'tel:+380989238294';

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, type: 'website', locale: 'uk_UA' },
};

const faq = [
  {
    question: 'Скільки коштує доставка квітів у Винники?',
    answer: 'За замовлення до 1 000 грн доставка коштує 200 грн. Від 1 000 грн доставляємо безкоштовно.',
  },
  {
    question: 'Чи можна отримати букет сьогодні або за годину?',
    answer: 'Напишіть нам адресу й бажаний час. Перевіримо наявність квітів і чи встигне кур’єр. Доставку на точну годину узгоджуємо заздалегідь.',
  },
  {
    question: 'Чи можна побачити букет перед доставкою?',
    answer: 'На вітрині є фото готових букетів. Якщо замовляєте композицію за зразком, попросіть флориста надіслати фото готового букета в чат перед відправкою.',
  },
  {
    question: 'Як оплатити букет із-за кордону або з іншого міста?',
    answer: 'Уточніть у чаті вартість букета й доставки та отримайте реквізити для оплати. Якщо букет отримує інша людина, потрібна повна передоплата. Якщо отримуєте самі, достатньо передоплати 200 грн. Підтвердження оплати надішліть у чат.',
  },
  {
    question: 'Де забрати букет самостійно?',
    answer: 'Завітайте до Kvitka coffee & flowers у с. Лисиничі на вул. Тракт Глинянський, 1Е. Узгодьте з нами час самовивозу, щоб букет був готовий до вашого приїзду.',
  },
];

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Florist',
      '@id': 'https://www.kvitka.lviv.ua',
      name: 'Kvitka.garden',
      url: 'https://www.kvitka.lviv.ua/',
      image: 'https://www.kvitka.lviv.ua/logo.png',
      telephone: '+380989238294',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'вул. Тракт Глинянський, 1Е',
        addressLocality: 'Лисиничі', addressRegion: 'Львівська область',
        addressCountry: 'UA',
      },
      areaServed: ['Винники', 'Лисиничі', 'Підбірці', 'Тракт Глинянський', 'Львів'],
      sameAs: [instagram, 'https://t.me/Serhii_Babii'],
    },
    {
      '@type': 'FAQPage',
      '@id': url + '#faq',
      url,
      name: title,
      mainEntity: faq.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    },
  ],
};

export default function VynnykyDeliveryPage() {
  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1A1A1A]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\u003c') }} />
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5">
        <Link href="/" className="font-serif text-xl font-bold">Kvitka.garden</Link>
        <nav aria-label="Навігація" className="flex flex-wrap gap-4 font-medium">
          <a href="#catalog" className="hover:underline">Букети</a>
          <a href="#delivery" className="hover:underline">Доставка</a>
          <a href="#order" className="hover:underline">Контакти</a>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-12">
        <section className="rounded-3xl bg-[#F0ECE1] p-6 text-center md:p-10">
          <h1 className="font-serif text-4xl tracking-tight text-[#683719] md:text-6xl">Доставка свіжих квітів та букетів у Винники від виробника</h1>
          <p className="mx-auto mt-4 max-w-2xl leading-relaxed">
            Виберіть готовий букет або замовте схожий за фото. У сезон збираємо букети з троянд, які вирощуємо у власних теплицях у Підбірцях.
          </p>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-[#645f55]">
            До 1 000 грн доставка коштує 200 грн. Від 1 000 грн доставляємо безкоштовно.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-4 font-semibold">
            <a href="#catalog" className="rounded-full bg-[#556B2F] px-5 py-3 text-white hover:bg-[#435525]">Обрати букет</a>
            <a href={instagram} className="underline underline-offset-4">Instagram</a>
            <a href={phone} className="underline underline-offset-4">+380 98 923 82 94</a>
          </div>
        </section>
        <HomePage catalogOnly />
        <section className="py-8">
          <h2 className="mb-3 font-serif text-3xl">Коли привеземо букет?</h2>
          <p className="max-w-3xl leading-relaxed">Оберіть готовий букет і натисніть «Придбати». Вкажіть адресу, бажану дату й час доставки. У чаті підтвердимо, коли привеземо букет. Доставку на точну годину узгоджуємо заздалегідь.</p>
        </section>
        <section id="delivery" className="grid gap-6 py-6 lg:grid-cols-2">
          <div className="min-w-0 rounded-2xl border border-[#ded8cc] bg-white p-4 sm:p-7">
            <h2 className="mb-5 font-serif text-2xl leading-tight sm:text-3xl">Умови доставки</h2>
            <table className="w-full text-left text-sm sm:text-base">
              <thead>
                <tr className="border-b border-[#d9d4ca]">
                  <th scope="col" className="py-3 pr-2">Куди</th>
                  <th scope="col" className="px-1">Менше 1 000 грн</th>
                  <th scope="col" className="pl-1">Від 1 000 грн</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d9d4ca]">
                <tr>
                  <th scope="row" className="py-3 pr-2 font-medium">Винники, Лисиничі, Підбірці, Тракт Глинянський</th>
                  <td className="px-1">200 грн</td>
                  <td className="pl-1 font-semibold text-[#405424]">Безкоштовно</td>
                </tr>
                <tr>
                  <th scope="row" className="py-3 pr-2 font-medium">Інші райони Львова</th>
                  <td colSpan={2} className="px-1">За тарифом таксі</td>
                </tr>
                <tr>
                  <th scope="row" className="py-3 pr-2 font-medium">Інші населені пункти</th>
                  <td colSpan={2} className="px-1">Уточнюємо в чаті</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="min-w-0 rounded-2xl border border-[#ded8cc] bg-white p-4 sm:p-7">
            <h2 className="mb-5 font-serif text-2xl leading-tight sm:text-3xl">Самовивіз із кав’ярні-квіткарні</h2>
            <p>Заберіть букет у <strong>Kvitka coffee &amp; flowers</strong> за адресою <strong>с. Лисиничі, вул. Тракт Глинянський, 1Е</strong>.</p>
            <a href="https://maps.app.goo.gl/zsJRBTYbdnb8UMhWA" className="mt-3 inline-block underline underline-offset-4">Прокласти маршрут</a>
          </div>
        </section>
        <section id="faq" className="mt-10">
          <h2 className="mb-4 font-serif text-3xl">Часті запитання</h2>
          {faq.map(({ question, answer }) => (
            <details key={question} className="border-b border-[#d9d4ca] py-4">
              <summary className="cursor-pointer font-semibold">{question}</summary>
              <p className="mt-3 max-w-3xl leading-relaxed">{answer}</p>
            </details>
          ))}
        </section>
        <section id="order" className="mt-10 rounded-3xl bg-[#556B2F] p-7 text-white md:p-12">
          <h2 className="mb-3 font-serif text-4xl">Замовити букет у Винники</h2>
          <p className="mb-5">Напишіть нам, які квіти й відтінки вам подобаються та на яку суму ви орієнтуєтеся. Підберемо букет під ваш бюджет і вподобання та узгодимо доставку.</p>
          <div className="flex flex-wrap items-center gap-4">
            <a href={instagram} className="rounded-full bg-white px-5 py-3 font-semibold text-[#556B2F] hover:bg-[#F0ECE1]">Написати в Instagram</a>
            <a href="https://t.me/Serhii_Babii" className="font-semibold underline underline-offset-4">Telegram</a>
            <a href="viber://chat?number=%2B380989238294" className="font-semibold underline underline-offset-4">Viber</a>
            <a href={phone} className="font-semibold underline underline-offset-4">+380 98 923 82 94</a>
          </div>
        </section>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-4 pb-6 text-sm">
        <Link href="/" className="font-semibold">Kvitka.garden</Link>
      </footer>
    </div>
  );
}
