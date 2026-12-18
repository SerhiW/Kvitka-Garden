'use client';
import {useState,useEffect} from 'react';
import Link from 'next/link';
type Bouquet={id:string;price:number;description:string;photo:string;gallery?:Record<string,string>};
export default function Showcase({compact=false}){
  const [items,setItems]=useState<Bouquet[]>();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let current=true;
    async function refresh(){
      try{
        const response=await fetch('/api/showcase',{cache:'no-store'});
        if(!response.ok) throw Error();
        const data=await response.json();
        if(!Array.isArray(data)) throw Error();
        if(current){setItems(data);setFailed(false)}
      }catch{if(current){setFailed(true);setItems([])}}
    }
    void refresh();
    window.addEventListener('focus',refresh);
    return ()=>{current=false;window.removeEventListener('focus',refresh)};
  },[]);
  if(compact&&!items?.length)return null;
  return <section className="mx-auto max-w-5xl px-4 py-8 text-center text-[#384630]">
    {compact&&<h2 className="mb-6 font-serif text-3xl">Букети в наявності</h2>}
    <p role="status">{failed?'Не вдалося завантажити вітрину. Уточніть наявність в Instagram.':!items?'Завантаження…':items.length?'':'На вітрині поки немає букетів.'}</p>
    <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3">
      {items?.slice(0,compact?3:undefined).map(b=>{
        const code=b.id.slice(0,8).toUpperCase();
        const label='Вітрина №'+code+' • '+b.price+' грн '+b.description;
        return <article key={b.id} className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="flex overflow-x-auto snap-x snap-mandatory rounded-2xl">{Object.values(b.gallery||{a:b.photo}).map((url,i)=><img key={url} loading="lazy" className="aspect-[4/5] w-full shrink-0 snap-center object-cover" src={url} alt={(b.description||'Букет №'+code)+' · фото '+(i+1)}/>)}</div>
          {b.gallery&&Object.keys(b.gallery).length>1&&<small>Гортайте фото · {Object.keys(b.gallery).length}</small>}
          <p className="text-xl">{b.price} грн <small className="text-sm opacity-70">№{code}</small></p>
          <p className="break-words">{b.description}</p>
          <a className="inline-block rounded-full bg-[#384630] px-5 py-3 text-white" href={'https://orders.kvitka.lviv.ua/order?bouquet='+encodeURIComponent(label)} target="_blank" rel="noopener noreferrer">Придбати</a>
        </article>;
      })}
    </div>
    {compact&&<Link className="mt-6 block underline" href="/bukety-v-naiavnosti">Усі букети в наявності →</Link>}
  </section>;
}
