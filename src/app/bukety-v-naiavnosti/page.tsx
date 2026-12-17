import Showcase from '../Showcase';
import Link from 'next/link';
export const metadata={title:'Букети в наявності у Львові | Kvitka.garden',alternates:{canonical:'https://www.kvitka.lviv.ua/bukety-v-naiavnosti'}};
export default function Page(){
  return <main className="min-h-screen bg-[#FAF8F5] py-10 text-center text-[#384630]">
    <Link href="/">← Kvitka.garden</Link>
    <h1 className="my-6 font-serif text-4xl">Букети в наявності</h1>
    <p className="px-5">Самовивіз на Тракті Глинянському, 1Е або доставка. Наявність підтвердить флорист.</p>
    <Showcase/>
    <a className="underline" href="https://www.instagram.com/kvitka.garden/">Уточнити наявність в Instagram</a>
  </main>;
}
