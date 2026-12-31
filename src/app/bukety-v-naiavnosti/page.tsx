import Link from 'next/link';
import Gallery from './Gallery';
import Related from './Related';
import {notFound} from 'next/navigation';
import Showcase,{Purchase} from '../Showcase';
import {lookup,link,origin} from '../garden';
type Props={searchParams:Promise<{buket?:string}>};
export async function generateMetadata({searchParams}:Props){
 const {buket}=await searchParams;
 if(!buket)return {title:'Букети в наявності у Львові | Kvitka.garden',alternates:{canonical:origin+'/bukety-v-naiavnosti'}};
 const f=await lookup(buket);
 if(!f)return {title:'Букет недоступний | Kvitka.garden',robots:{index:false}};
 const name=f.item&&f.name==='Авторський букет від Kvitka.garden'?'Купити авторський букет за '+f.price.toLocaleString('uk-UA')+' грн':f.name;
 const title=name+' | Kvitka.garden · Львів і Винники';
 const description=f.description+(f.item?'':' Зберемо схожий на замовлення. Ціну узгодимо перед оплатою.');
 return {title,description,alternates:{canonical:link(f.id)},openGraph:{title,url:link(f.id),description:f.description,images:[f.image]}};
}
export default async function Page({searchParams}:Props){
 const {buket}=await searchParams;
 if(!buket)return <Showcase/>;
 const f=await lookup(buket);
 if(!f)notFound();
 const b=f.item;
 const json={'@context':'https://schema.org','@type':'Product',name:f.name,sku:f.id,image:[f.image],description:f.description,brand:{'@type':'Brand',name:'Kvitka.garden'},offers:{'@type':'Offer',url:link(f.id),price:f.price,priceCurrency:'UAH',availability:'https://schema.org/InStock',itemCondition:'https://schema.org/NewCondition'}};
 return <main className="min-h-screen bg-[#faf8f5] text-[#344322] p-5">
 {b&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(json).replace(/</g,'\\u003c')}}/>}
 <div className="mx-auto max-w-5xl pb-8">
 <nav className="flex justify-between items-center mb-6 gap-2">
  <Link prefetch={false} href="/" className="font-serif text-xl">Kvitka.garden</Link>
  <Link prefetch={false} className="text-sm py-3" href="/#catalog">← Каталог букетів</Link>
 </nav>
 <div className="grid md:grid-cols-2 gap-6 md:gap-10 items-center">
 <Gallery key={f.id} name={f.name} photos={[...new Set([f.image,...Object.values(b?.gallery||{})])]}/>
 <section className="space-y-4">
  <p className="inline-block text-sm rounded-full px-3 py-1 bg-[#e7ecde]">{b?'У наявності':'На замовлення'}</p>
  <h1 className="font-serif text-3xl md:text-4xl leading-tight">{f.name}</h1>
  <p className="leading-relaxed">{f.description}</p>
  {b?<p className="font-serif text-3xl">{f.price.toLocaleString('uk-UA')} грн</p>:
    <div data-nosnippet=""><p className="font-serif text-2xl">{f.price>=500?'Орієнтовно '+f.price.toLocaleString('uk-UA')+' грн':'Ціну уточнюйте'}</p>
    <p className="mt-1 text-sm">Зберемо схожий букет із сезонних квітів. Склад і точну вартість погодимо з вами до оплати.</p></div>}
 {b?<Purchase b={b} label={'Вітрина №'+b.id.slice(0,8).toUpperCase()+' • '+b.price+' грн '+b.description}/>:<a className="block rounded-xl bg-[#556b2f] p-4 text-center text-white" href={'/?sample='+encodeURIComponent(f.id.slice(2))+'#catalog'}>Замовити схожий</a>}
 <div className="border-t border-[#dedfd3] pt-4 text-sm space-y-2">
  <p><b>Самовивіз</b> · с. Лисиничі, Тракт Глинянський, 1Е</p>
  <p><b>Доставка</b> · Винники, Лисиничі, Підбірці та Тракт Глинянський — безкоштовно від 1 000 грн, до 1 000 грн — 200 грн. По Львову — за тарифом таксі.</p>
 </div>
 </section></div>
 <Related exclude={f.id}/>
 </div></main>;
}
