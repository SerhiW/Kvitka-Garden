import Link from 'next/link';
import Related from './Related';
export default function Unavailable(){
 return <main className="bg-[#faf8f5] min-h-screen text-[#344322] px-5 py-10"><div className="mx-auto max-w-5xl">
  <Link prefetch={false} className="font-serif text-xl" href="/">Kvitka.garden</Link>
  <h1 className="font-serif text-3xl mt-10 mb-3">Цей букет зараз недоступний</h1>
  <p className="mb-6">Оберіть інший готовий букет або замовте схожий за фото з каталогу.</p>
  <a href="/bukety-v-naiavnosti" className="inline-block px-6 py-4 rounded-xl text-white bg-[#556b2f]">Букети в наявності →</a>
  <Related/>
 </div></main>
}
