import {notFound} from 'next/navigation';
import Showcase,{Purchase} from '../Showcase';
import {lookup,link,origin} from '../garden';
type Props={searchParams:Promise<{buket?:string}>};
export async function generateMetadata({searchParams}:Props){
 const {buket}=await searchParams;
 if(!buket)return {title:'Букети в наявності у Львові | Kvitka.garden',alternates:{canonical:origin+'/bukety-v-naiavnosti'}};
 const f=await lookup(buket);
 if(!f)notFound();
 const title=f.name+' | Kvitka.garden · Львів і Винники';
 return {title,description:f.description,alternates:{canonical:link(f.id)},openGraph:{title,url:link(f.id),description:f.description,images:[f.image]}};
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
 <div className="mx-auto max-w-4xl py-5"><a href="/#catalog">← Каталог букетів</a>
 <div className="grid md:grid-cols-2 gap-7 items-center mt-6">
 {/* eslint-disable-next-line @next/next/no-img-element */}
 <img src={f.image} alt={f.name} className="rounded-3xl w-full max-h-[58vh] object-contain"/>
 <section className="space-y-5"><p className="uppercase tracking-widest text-xs">Kvitka.garden · {b?'У наявності':'На замовлення'}</p>
 <h1 className="font-serif text-3xl">{f.name}</h1><p>{f.description}</p>
 <p className="text-2xl">{b||f.price>=500?(b?'':'Орієнтовно ')+f.price.toLocaleString('uk-UA')+' грн':'Ціну уточнюйте'}</p>
 {b?<Purchase b={b} label={'Вітрина №'+b.id.slice(0,8).toUpperCase()+' • '+b.price+' грн '+b.description}/>:<a className="block rounded-xl bg-[#556b2f] p-4 text-center text-white" href={'/?sample='+encodeURIComponent(f.id.slice(2))+'#catalog'}>Замовити схожий</a>}
 <p className="text-sm">Самовивіз · Львів, Тракт Глинянський, 1Е. Доставка у Винники, Лисиничі, Підбірці та на Тракт Глинянський від 1 000 грн безкоштовна, до 1 000 грн — 200 грн. Інші райони Львова — за тарифом таксі.</p>
 </section></div></div></main>;
}
