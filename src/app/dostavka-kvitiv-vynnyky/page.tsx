import Link from 'next/link';
import type { Metadata } from 'next';
import HomePage from '../HomePage';

const title = 'Доставка квітів у Винники | Букети Kvitka Garden';
const description = 'Доставка квітів у Винники — 200 грн, від 1 000 грн безкоштовно. Перегляньте готові букети з цінами та замовте онлайн або заберіть на Тракті Глинянському, 1Е.';
const url = 'https://www.kvitka.lviv.ua/dostavka-kvitiv-vynnyky';
const instagram = 'https://www.instagram.com/kvitka.garden/';
const phone = 'tel:+380989238294';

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
        <Link href="/" className="font-serif text-xl font-bold">Kvitka Garden</Link>
        <nav aria-label="Навігація" className="flex flex-wrap gap-4 font-medium">
          <a href="#catalog" className="hover:underline">Букети</a>
          <a href="#delivery" className="hover:underline">Доставка</a>
          <a href="#order" className="hover:underline">Контакти</a>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-12">
        <section className="rounded-3xl bg-[#F0ECE1] p-6 text-center md:p-10">
          <h1 className="font-serif text-4xl tracking-tight text-[#683719] md:text-6xl">Доставка квітів у Винники</h1>
          <p className="mt-4 text-lg md:text-xl">
            Доставка у Винники — <strong>200 грн</strong>. Від <strong>1 000 грн</strong> за замовлення — <strong className="text-[#405424]">безкоштовно</strong>.
          </p>
          <p className="mx-auto mt-3 max-w-2xl leading-relaxed">
            Вкажіть бажану дату й час. У чаті підтвердимо, коли зможемо привезти букет. Доставку на точну годину узгоджуємо заздалегідь.
          </p>
        </section>
        <HomePage catalogOnly />
        <section className="py-12 md:py-16">
          <h2 className="mb-6 font-serif text-4xl tracking-tight">Готові букети й троянди з доставкою у Винники</h2>
          <p className="max-w-3xl text-lg leading-relaxed">Можна замовити готовий букет, монобукет із троянд або композицію за вашими побажаннями. У сезон використовуємо троянди з власних теплиць у Підбірцях. Асортимент квітів змінюється, тож перед кожним замовленням уточнюйте актуальну наявність у <a href={instagram} className="font-semibold text-[#6E3613] underline underline-offset-4">Instagram @kvitka.garden</a>.</p>
        </section>
        <section id="delivery" className="grid gap-8 border-y border-[#F0ECE1] py-10 md:grid-cols-2">
          <div>
            <h2 className="mb-3 font-serif text-3xl">Умови доставки</h2>
            <table className="w-full text-left text-sm sm:text-base">
              <thead>
                <tr className="border-b border-[#d9d4ca]">
                  <th scope="col" className="py-3 pr-2">Куди</th>
                  <th scope="col" className="px-1">До 1 000 грн</th>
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
          <div>
            <h2 className="mb-3 font-serif text-3xl">Самовивіз із кав’ярні-квіткарні</h2>
            <p>Заберіть букет у <strong>Kvitka coffee &amp; flowers</strong> за адресою <strong>Львів, вул. Тракт Глинянський, 1Е</strong>.</p>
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
        <Link href="/" className="font-semibold">Kvitka Garden</Link>
      </footer>
    </div>
  );
}
