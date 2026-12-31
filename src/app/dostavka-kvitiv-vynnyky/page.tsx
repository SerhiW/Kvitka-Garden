import Link from 'next/link';
import type { Metadata } from 'next';
import Image from 'next/image';

const title = 'Доставка квітів у Винники | Букети Kvitka.garden';
const description = 'Готові букети й троянди з доставкою у Винники. Замовлення в Instagram або за телефоном, самовивіз у Kvitka coffee & flowers на Тракті Глинянському, 1Е.';
const url = 'https://www.kvitka.lviv.ua/dostavka-kvitiv-vynnyky';
const instagram = 'https://www.instagram.com/kvitka.garden/';
const phone = 'tel:+380989238294';
const orderButton = 'inline-flex rounded-full bg-[#556B2F] px-5 py-3 font-semibold text-white hover:bg-[#435525] focus-visible:outline-2 focus-visible:outline-offset-4';

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, type: 'website', locale: 'uk_UA' },
};

export default function VynnykyDeliveryPage() {
  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1A1A1A]">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5">
        <Link href="/" className="font-serif text-xl font-bold">Kvitka.garden</Link>
        <nav aria-label="Навігація" className="flex flex-wrap gap-4 font-medium">
          <a href="#delivery" className="hover:underline">Доставка</a>
          <a href="#order" className="hover:underline">Контакти</a>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-12">
        <section className="grid overflow-hidden rounded-3xl bg-[#F0ECE1] md:grid-cols-2">
          <div className="self-center p-7 md:p-12">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest">Букети від Kvitka.garden</p>
            <h1 className="font-serif text-5xl leading-none tracking-tight md:text-6xl">Доставка квітів у Винники</h1>
            <p className="my-5 max-w-lg text-lg">Напишіть нам в Instagram, щоб уточнити, які квіти зараз у наявності, та домовитися про доставку букета.</p>
            <div className="flex flex-wrap items-center gap-4">
              <a href={instagram} className={orderButton}>Замовити в Instagram</a>
            </div>
          </div>
          <div className="relative min-h-72 md:min-h-96">
            <Image src="/PXL_20261109_110041649.PORTRAIT_Original.jpeg" alt="Букет кремових і рожевих троянд Kvitka.garden" fill sizes="(max-width: 767px) 100vw, 560px" className="object-cover object-[center_45%]" />
          </div>
        </section>
        <section className="py-12 md:py-16">
          <h2 className="mb-6 font-serif text-4xl tracking-tight">Готові букети й троянди з доставкою у Винники</h2>
          <p className="max-w-3xl text-lg leading-relaxed">Можна замовити готовий букет, монобукет із троянд або композицію за вашими побажаннями. У сезон використовуємо троянди з власних теплиць у Підбірцях. Асортимент квітів змінюється, тож перед кожним замовленням уточнюйте актуальну наявність у <a href={instagram} className="font-semibold text-[#6E3613] underline underline-offset-4">Instagram @kvitka.garden</a>.</p>
        </section>
        <section id="delivery" className="grid gap-8 border-y border-[#F0ECE1] py-10 md:grid-cols-2">
          <div>
            <h2 className="mb-3 font-serif text-3xl">Умови доставки</h2>
            <p>Доставляємо квіти за адресою у Винниках. Також привозимо букети в Лисиничі, Підбірці, на Тракт Глинянський та до Львова.</p>
            <p className="mt-3">Напишіть адресу, бажану дату й час. Підтвердимо, коли зможемо привезти букет і скільки коштуватиме доставка.</p>
          </div>
          <div>
            <h2 className="mb-3 font-serif text-3xl">Самовивіз із кав’ярні-квіткарні</h2>
            <p>Заберіть букет у <strong>Kvitka coffee &amp; flowers</strong> за адресою <strong>с. Лисиничі, вул. Тракт Глинянський, 1Е</strong>.</p>
            <a href="https://maps.app.goo.gl/zsJRBTYbdnb8UMhWA" className="mt-3 inline-block underline underline-offset-4">Прокласти маршрут</a>
          </div>
        </section>
        <section id="order" className="mt-10 rounded-3xl bg-[#556B2F] p-7 text-white md:p-12">
          <h2 className="mb-3 font-serif text-4xl">Замовити букет у Винники</h2>
          <p className="mb-5">Розкажіть нам в Instagram, які квіти й відтінки вам подобаються та на яку суму ви орієнтуєтеся. Підберемо букет під ваш бюджет і вподобання та узгодимо доставку.</p>
          <div className="flex flex-wrap items-center gap-4">
            <a href={instagram} className="rounded-full bg-white px-5 py-3 font-semibold text-[#556B2F] hover:bg-[#F0ECE1]">Написати в Instagram</a>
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
