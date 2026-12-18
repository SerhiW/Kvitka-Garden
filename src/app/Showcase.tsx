'use client';
import {useState,useEffect,useRef} from 'react';
import Link from 'next/link';
import {createPortal} from 'react-dom';
function Purchase({label}:{label:string}){
 const ref=useRef<HTMLDialogElement>(null);
 const [open,setOpen]=useState(false);
 useEffect(()=>{if(open){ref.current?.showModal();const old=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=old}}},[open]);
 const url='https://orders.kvitka.lviv.ua/order?bouquet='+encodeURIComponent(label);
 return <><button type="button" aria-haspopup="dialog" className="buy-now" style={{display:'flex',justifyContent:'center',alignItems:'center',gap:14,width:'100%',minHeight:52,borderRadius:12,background:'#556b2f',color:'white',fontSize:17,fontWeight:600,cursor:'pointer'}} onClick={()=>setOpen(true)}>Придбати <span aria-hidden="true">→</span></button>
 {open&&createPortal(<dialog className="k-checkout" ref={ref} onClose={()=>{setOpen(false);window.dispatchEvent(new Event('kvitka-refresh'))}} aria-label="Оформлення замовлення">
 <style>{'.k-checkout{margin:auto;background:#f7f5ef;width:min(760px,96vw);height:94dvh;max-width:100vw;max-height:100dvh;padding:0;border:none;border-radius:20px;overflow:hidden}.k-checkout::backdrop{background:#182013a6}.k-checkout iframe{border:none;width:100%;height:calc(100% - 52px)}@media(max-width:600px){.k-checkout{width:100%;height:97dvh;border-radius:20px 20px 0 0;margin:auto auto 0}}'}</style>
 <button type="button" style={{height:52,width:'100%',textAlign:'left',padding:'0 20px',color:'#415425',fontWeight:600,borderBottom:'1px solid #dedfd3',cursor:'pointer'}} onClick={()=>ref.current?.close()}>← До букетів <span style={{float:'right',fontSize:22}} aria-hidden="true">×</span></button>
 <iframe title="Оформлення замовлення" allow="clipboard-write" src={url}/></dialog>,document.body)}</>
}
type Bouquet={id:string;price:number;description:string;photo:string;gallery?:Record<string,string>};
function Product({b,first}:{b:Bouquet;first:boolean}){
 const pics=Object.values(b.gallery||{cover:b.photo});
 const [index,choose]=useState(0);
 const n=index%pics.length;
 const dialog=useRef<HTMLDialogElement>(null),start=useRef(0);
 const label='Вітрина №'+b.id.slice(0,8).toUpperCase()+' • '+b.price+' грн '+b.description;
 const step=(d:number)=>choose((n+d+pics.length)%pics.length);
 const swipe={onTouchStart:(e:React.TouchEvent)=>{start.current=e.touches[0].clientX},onTouchEnd:(e:React.TouchEvent)=>{const dx=e.changedTouches[0].clientX-start.current;if(Math.abs(dx)>48)step(dx<0?1:-1)}};
 const alt=b.description||'Готовий букет';
 return <article data-bouquet={b.id} className="stem">
 <div className="photos"><button type="button" className="cover" aria-label="Збільшити фото букета" {...swipe} onClick={()=>dialog.current?.showModal()}>
 <img src={pics[n]} alt={alt} loading={first?'eager':'lazy'}/><span className="zoom"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/></svg></span></button>
 {pics.length>1&&<div className="film">{pics.map((src,i)=><button key={src} aria-pressed={n===i} aria-label={'Фото '+(i+1)+' з '+pics.length} onClick={()=>choose(i)}><img loading="lazy" alt="" src={src}/></button>)}</div>}</div>
 <div className="choice"><span className="available">У наявності</span>
 {b.description&&<p>{b.description}</p>}
 <strong>{b.price.toLocaleString('uk-UA')} грн</strong>
 <Purchase label={label}/></div>
 <dialog ref={dialog} aria-label="Фото букета" onKeyDown={e=>{if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)}}>
 <img {...swipe} src={pics[n]} alt={alt} loading="lazy"/><button className="close" aria-label="Закрити" onClick={()=>dialog.current?.close()}>×</button>
 {pics.length>1&&<div><button aria-label="Попереднє фото" onClick={()=>step(-1)}>‹</button>{n+1} / {pics.length}<button aria-label="Наступне фото" onClick={()=>step(1)}>›</button></div>}</dialog>
 </article>
}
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
    window.addEventListener('kvitka-refresh',refresh);
    return ()=>{current=false;window.removeEventListener('kvitka-refresh',refresh);window.removeEventListener('focus',refresh)};
  },[]);
  const counted=useRef(new Set<string>());
  useEffect(()=>{
    if(!items?.length||!('IntersectionObserver' in window))return;
    const observer=new IntersectionObserver(entries=>{
      const ids:string[]=[];
      for(const entry of entries){
        const id=entry.target.getAttribute('data-bouquet');
        if(!id||entry.intersectionRatio<0.4||counted.current.has(id))continue;
        counted.current.add(id);observer.unobserve(entry.target);ids.push(id);
      }
      for(let i=0;i<ids.length;i+=40)void fetch('https://orders.kvitka.lviv.ua/api/showcase?views=1',{
        method:'POST',mode:'no-cors',credentials:'omit',body:ids.slice(i,i+40).join(','),keepalive:true,
      }).catch(()=>{});
    },{threshold:0.4});
    document.querySelectorAll('[data-bouquet]').forEach(el=>observer.observe(el));
    return ()=>observer.disconnect();
  },[items]);
  if(!compact)return <main className="garden-shop"><style>{"body:has(.garden-shop){background:#f7f5ef}.garden-shop{color:#292e22;max-width:1140px;margin:auto;padding:clamp(22px,4vw,48px) 16px 56px;text-align:center}.garden-shop header img{width:140px;height:48px;object-fit:cover;mix-blend-mode:multiply;margin:auto}.garden-shop h1{font:400 clamp(32px,5vw,54px)/1.1 Georgia,serif;letter-spacing:-.045em;margin:16px auto clamp(22px,3vw,36px)}.bouquets{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:24px}.stem{display:flex;flex-direction:column;min-width:0;background:#fffefa;border:1px solid #dedfd3;box-shadow:0 4px 16px #292e2208;border-radius:20px;padding:12px;text-align:left}.photos{min-width:0}.stem button{cursor:pointer}.stem img{display:block;width:100%;height:100%;object-fit:cover}.cover{width:100%;aspect-ratio:4/5;position:relative;display:block;border-radius:13px;overflow:hidden;background:#eeede4}.zoom,.stem dialog button{display:grid;place-items:center;border-radius:50%;background:#fffefaf2;color:#292e22;width:44px;height:44px}.zoom{position:absolute;right:12px;bottom:12px}.film{display:flex;gap:6px;overflow:auto;margin-top:10px}.film button{width:clamp(44px,14%,58px);flex-shrink:0;aspect-ratio:1;border:2px solid transparent;border-radius:10px;padding:2px}.film img{border-radius:6px}.film [aria-pressed=true]{border-color:#556b2f}.choice{padding:20px 8px 8px;display:flex;flex-direction:column;gap:12px;flex:1}.available{font-size:14px;color:#50652e;font-weight:600;display:flex;align-items:center;gap:8px}.available:before{content:'';width:8px;height:8px;background:#708747;border-radius:50%}.choice p{overflow-wrap:anywhere;line-height:1.5;white-space:pre-line}.choice strong{font:400 32px/1.2 Georgia,serif;margin-top:auto}.choice a{display:flex;align-items:center;justify-content:center;gap:14px;background:#556b2f;color:white;min-height:52px;border-radius:12px;font-size:17px;font-weight:600;text-decoration:none}.choice a:hover{background:#405324}.choice a span{font-size:22px}.stem :focus-visible{outline:3px solid #85642e;outline-offset:3px}.stem dialog{margin:auto;background:transparent;color:white;max-width:96vw;max-height:98dvh}.stem dialog::backdrop{background:#11140ef5}.stem dialog img{width:auto;max-width:95vw;height:auto;max-height:84dvh;object-fit:contain;margin:auto}.stem dialog button{font-size:29px}.stem dialog .close{position:absolute;right:8px;top:8px}.stem dialog div{display:flex;align-items:center;justify-content:center;gap:22px;padding-top:8px}body:has(.stem dialog[open]){overflow:hidden}@media(min-width:720px){.stem:only-child{display:grid;grid-template-columns:55% 45%;align-items:center;max-width:850px;width:100%;margin:auto}.stem:only-child .choice{padding:clamp(24px,4vw,48px);gap:22px}.stem:only-child strong{font-size:42px}.stem:only-child .cover{aspect-ratio:1/1.12}.stem:only-child .choice a{margin-top:6px}}@media(max-width:719px){.garden-shop{max-width:510px}.choice{display:grid;grid-template-columns:1fr auto;align-items:center;padding:14px 4px 4px}.choice strong{grid-column:2;grid-row:1;font-size:27px}.choice p,.choice a{grid-column:1/-1}.garden-shop header img{width:122px;height:40px}.garden-shop h1{margin-top:10px}.stem{padding:9px}.cover{max-height:53svh}}"}</style><header><img src="/logo.png" alt="Kvitka Garden"/><h1>Букети в наявності</h1></header>
  <div role="status">{failed?<><p>Не вдалося завантажити букети.</p><button className="mt-4 underline" onClick={()=>location.reload()}>Спробувати ще</button></>:!items?'Завантаження…':!items.length?'Зараз на вітрині немає готових букетів.':''}</div>
  <div className="bouquets">{items?.map((b,i)=><Product key={b.id} b={b} first={i===0}/>)}</div></main>;
  if(compact&&!items?.length)return null;
  return <section className="mx-auto max-w-5xl px-4 py-8 text-center text-[#384630]">
    {compact&&<h2 className="mb-6 font-serif text-3xl">Букети в наявності</h2>}
    <p role="status">{failed?'Не вдалося завантажити вітрину. Уточніть наявність в Instagram.':!items?'Завантаження…':items.length?'':'На вітрині поки немає букетів.'}</p>
    <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3">
      {items?.slice(0,compact?3:undefined).map(b=>{
        const code=b.id.slice(0,8).toUpperCase();
        const label='Вітрина №'+code+' • '+b.price+' грн '+b.description;
        return <article data-bouquet={b.id} key={b.id} className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="flex overflow-x-auto snap-x snap-mandatory rounded-2xl">{Object.values(b.gallery||{a:b.photo}).map((url,i)=><img key={url} loading="lazy" className="aspect-[4/5] w-full shrink-0 snap-center object-cover" src={url} alt={(b.description||'Готовий букет')+' · фото '+(i+1)}/>)}</div>
          {b.gallery&&Object.keys(b.gallery).length>1&&<small>Гортайте фото · {Object.keys(b.gallery).length}</small>}
          <p className="text-xl">{b.price} грн</p>
          <p className="break-words">{b.description}</p>
          <Purchase label={label}/>
        </article>;
      })}
    </div>
    {compact&&<Link className="mt-6 block underline" href="/bukety-v-naiavnosti">Усі букети в наявності →</Link>}
  </section>;
}
