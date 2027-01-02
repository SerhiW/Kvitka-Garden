import Link from 'next/link';
import {stock,link} from '../garden';

export default async function Related({exclude}:{exclude?:string}){
 const items=(await stock(Boolean(exclude?.startsWith("v-"))).catch(()=>[])).filter(item=>item.id!==exclude).slice(0,6);
 return <section className="mt-10 border-t border-[#dedfd3] pt-7">
   {items.length>0&&<>
    <h2 className="font-serif text-2xl mb-4">Інші букети в наявності</h2>
    <div className="flex gap-4 overflow-x-auto snap-x pb-4">
     {items.map(item=><article key={item.id} className="w-[44%] sm:w-[29%] lg:w-[22%] flex-none snap-start">
       {/* eslint-disable-next-line @next/next/no-img-element */}
       <a href={link(item.id)}><img src={item.image} loading="lazy" alt="" className="w-full aspect-[4/5] rounded-2xl object-cover mb-3"/>
       <span className="block text-sm leading-snug">{item.name}</span></a>
       <span className="block mt-1 font-serif text-lg">{item.price.toLocaleString('uk-UA')} грн</span>
     </article>)}
    </div>
   </>}
   <Link prefetch={false} className="block py-3 text-center rounded-xl border border-[#879379]" href="/#catalog">Переглянути весь каталог →</Link>
 </section>;
}
