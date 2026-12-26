'use client';
import {useState,useEffect,useRef} from 'react';
import Link from 'next/link';
import {createPortal} from 'react-dom';
async function available(){
 const r=await fetch('/api/showcase',{cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error();
 const rows=await r.json();
 if(!Array.isArray(rows))throw Error();
 return rows.filter((b:Bouquet & {status?:string})=>!b.status||b.status==='В наявності') as Bouquet[];
}
function Purchase({label,b}:{label:string;b:Bouquet}){
 const [checking,check]=useState(false);
 const [error,warn]=useState('');
 async function buy(){
   check(true);warn('');
   try{
     const row=(await available()).find(x=>x.id===b.id);
     if(!row||row.price!==b.price||row.photo!==b.photo||row.description!==b.description){
       window.dispatchEvent(new Event('kvitka-refresh'));
       alert(row?'Дані букета змінилися. Перегляньте картку ще раз.':'Цей букет уже недоступний. Оберіть інший.');
       return;
     }
     setOpen(true);
   }catch{warn('Не вдалося перевірити наявність. Спробуйте ще раз.')}
   finally{check(false)}
 }

 const ref=useRef<HTMLDialogElement>(null);
 const [open,setOpen]=useState(false);
 useEffect(()=>{if(open){ref.current?.showModal();const old=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=old}}},[open]);
 const url='https://orders.kvitka.lviv.ua/order?bouquet='+encodeURIComponent(label);
 return <><button type="button" aria-haspopup="dialog" className="buy-now" style={{display:'flex',justifyContent:'center',alignItems:'center',gap:14,width:'100%',minHeight:52,borderRadius:12,background:'#556b2f',color:'white',fontSize:17,fontWeight:600,cursor:'pointer'}} disabled={checking} onClick={buy}>{checking?'Перевіряємо…':'Придбати'} <span aria-hidden="true">→</span></button>
 {error&&<small role="alert">{error}</small>}
 {open&&createPortal(<dialog className="k-checkout" ref={ref} onClose={()=>{setOpen(false);window.dispatchEvent(new Event('kvitka-refresh'))}} aria-label="Оформлення замовлення">
 <style>{'.k-checkout{margin:auto;background:#f7f5ef;width:min(760px,96vw);height:94dvh;max-width:100vw;max-height:100dvh;padding:0;border:none;border-radius:20px;overflow:hidden}.k-checkout::backdrop{background:#182013a6}.k-checkout iframe{border:none;width:100%;height:calc(100% - 52px)}@media(max-width:600px){.k-checkout{width:100%;height:97dvh;border-radius:20px 20px 0 0;margin:auto auto 0}}'}</style>
 <button type="button" style={{height:52,width:'100%',textAlign:'left',padding:'0 20px',color:'#415425',fontWeight:600,borderBottom:'1px solid #dedfd3',cursor:'pointer'}} onClick={()=>ref.current?.close()}>← До букетів <span style={{float:'right',fontSize:22}} aria-hidden="true">×</span></button>
 <iframe title="Оформлення замовлення" allow="clipboard-write" src={url}/></dialog>,document.body)}</>
}
type Bouquet={id:string;price:number;description:string;photo:string;gallery?:Record<string,string>};
function Product({b,first,rail=false}:{b:Bouquet;first:boolean;rail?:boolean}){
 const pics=Object.values(b.gallery||{cover:b.photo});
 const [index,choose]=useState(0);
 const n=index%pics.length;
 const dialog=useRef<HTMLDialogElement>(null),start=useRef(0);
 const label='Вітрина №'+b.id.slice(0,8).toUpperCase()+' • '+b.price+' грн '+b.description;
 const step=(d:number)=>choose((n+d+pics.length)%pics.length);
 const swipe={onTouchStart:(e:React.TouchEvent)=>{start.current=e.touches[0].clientX},onTouchEnd:(e:React.TouchEvent)=>{const dx=e.changedTouches[0].clientX-start.current;if(Math.abs(dx)>48)step(dx<0?1:-1)}};
 const alt=b.description||'Готовий букет';
 return <article data-bouquet={b.id} className="stem">
 <div className="photos"><button type="button" className="cover" aria-label="Збільшити фото букета" {...(rail?{}:swipe)} onClick={()=>dialog.current?.showModal()}>
 <img src={pics[n]} alt={alt} loading={first?'eager':'lazy'}/><span className="zoom"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/></svg></span></button>
 {pics.length>1&&<div className="film">{pics.map((src,i)=><button key={src} aria-pressed={n===i} aria-label={'Фото '+(i+1)+' з '+pics.length} onClick={()=>choose(i)}><img loading="lazy" alt="" src={src}/></button>)}</div>}</div>
 <div className="choice"><span className="available">У наявності</span>
 {b.description&&<p>{b.description}</p>}
 <strong>{b.price.toLocaleString('uk-UA')} грн</strong>
 <Purchase b={b} label={label}/></div>
 <dialog ref={dialog} aria-label="Фото букета" onKeyDown={e=>{if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)}}>
 <img {...swipe} src={pics[n]} alt={alt} loading="lazy"/><button className="close" aria-label="Закрити" onClick={()=>dialog.current?.close()}>×</button>
 {pics.length>1&&<div><button aria-label="Попереднє фото" onClick={()=>step(-1)}>‹</button>{n+1} / {pics.length}<button aria-label="Наступне фото" onClick={()=>step(1)}>›</button></div>}</dialog>
 </article>
}
export default function Showcase({compact=false,onReady}:{compact?:boolean;onReady?:(ready:boolean)=>void}){
  const [items,setItems]=useState<Bouquet[]>();
  const [failed,setFailed]=useState(false);
  const track=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const key='kg-available-1';
    let current=true,seq=0;
    async function refresh(event?:Event){
      if(document.querySelector('.k-checkout[open]'))return;
      const id=++seq;
      try{
        let data:Bouquet[]|undefined;
        if(compact&&event?.type!=='kvitka-refresh'){
          try{const saved=JSON.parse(sessionStorage.getItem(key)||'null');
            if(saved?.until>Date.now()&&Array.isArray(saved.items))data=saved.items;
          }catch{}
        }
        if(!data){
          data=await available();
          if(!current||id!==seq)return;
          try{sessionStorage.setItem(key,JSON.stringify({items:data,until:Date.now()+20000}))}catch{}
        }
        setItems(data);setFailed(false);onReady?.(data.length>=4)
      }catch{if(current&&id===seq){setFailed(true);setItems([]);onReady?.(false)}}
    }
    void refresh();
    window.addEventListener('focus',refresh);
    window.addEventListener('kvitka-refresh',refresh);
    return ()=>{current=false;window.removeEventListener('kvitka-refresh',refresh);window.removeEventListener('focus',refresh)};
  },[compact,onReady]);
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
  const styles=<style>{"body:has(.garden-shop){background:#f7f5ef}.garden-shop{color:#292e22;max-width:1140px;margin:auto;padding:clamp(22px,4vw,48px) 16px 56px;text-align:center}.garden-shop header img{width:140px;height:48px;object-fit:cover;mix-blend-mode:multiply;margin:auto}.garden-shop h1{font:400 clamp(32px,5vw,54px)/1.1 Georgia,serif;letter-spacing:-.045em;margin:16px auto clamp(22px,3vw,36px)}.bouquets{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:24px}.stem{display:flex;flex-direction:column;min-width:0;background:#fffefa;border:1px solid #dedfd3;box-shadow:0 4px 16px #292e2208;border-radius:20px;padding:12px;text-align:left}.photos{min-width:0}.stem button{cursor:pointer}.stem img{display:block;width:100%;height:100%;object-fit:cover}.cover{width:100%;aspect-ratio:4/5;position:relative;display:block;border-radius:13px;overflow:hidden;background:#eeede4}.zoom,.stem dialog button{display:grid;place-items:center;border-radius:50%;background:#fffefaf2;color:#292e22;width:44px;height:44px}.zoom{position:absolute;right:12px;bottom:12px}.film{display:flex;gap:6px;overflow:auto;margin-top:10px}.film button{width:clamp(44px,14%,58px);flex-shrink:0;aspect-ratio:1;border:2px solid transparent;border-radius:10px;padding:2px}.film img{border-radius:6px}.film [aria-pressed=true]{border-color:#556b2f}.choice{padding:20px 8px 8px;display:flex;flex-direction:column;gap:12px;flex:1}.available{font-size:14px;color:#50652e;font-weight:600;display:flex;align-items:center;gap:8px}.available:before{content:'';width:8px;height:8px;background:#708747;border-radius:50%}.choice p{overflow-wrap:anywhere;line-height:1.5;white-space:pre-line}.choice strong{font:400 32px/1.2 Georgia,serif;margin-top:auto}.choice a{display:flex;align-items:center;justify-content:center;gap:14px;background:#556b2f;color:white;min-height:52px;border-radius:12px;font-size:17px;font-weight:600;text-decoration:none}.choice a:hover{background:#405324}.choice a span{font-size:22px}.stem :focus-visible{outline:3px solid #85642e;outline-offset:3px}.stem dialog{margin:auto;background:transparent;color:white;max-width:96vw;max-height:98dvh}.stem dialog::backdrop{background:#11140ef5}.stem dialog img{width:auto;max-width:95vw;height:auto;max-height:84dvh;object-fit:contain;margin:auto}.stem dialog button{font-size:29px}.stem dialog .close{position:absolute;right:8px;top:8px}.stem dialog div{display:flex;align-items:center;justify-content:center;gap:22px;padding-top:8px}body:has(.stem dialog[open]){overflow:hidden}@media(min-width:720px){.stem:only-child{display:grid;grid-template-columns:55% 45%;align-items:center;max-width:850px;width:100%;margin:auto}.stem:only-child .choice{padding:clamp(24px,4vw,48px);gap:22px}.stem:only-child strong{font-size:42px}.stem:only-child .cover{aspect-ratio:1/1.12}.stem:only-child .choice a{margin-top:6px}}@media(max-width:719px){.garden-shop{max-width:510px}.choice{display:grid;grid-template-columns:1fr auto;align-items:center;padding:14px 4px 4px}.choice strong{grid-column:2;grid-row:1;font-size:27px}.choice p,.choice a{grid-column:1/-1}.garden-shop header img{width:122px;height:40px}.garden-shop h1{margin-top:10px}.stem{padding:9px}.cover{max-height:53svh}}"}</style>;
  if(!compact)return <main className="garden-shop">{styles}<header><img src="/logo.png" alt="Kvitka Garden"/><h1>Букети в наявності</h1></header>
  <div role="status">{failed?<><p>Не вдалося завантажити букети.</p><button className="mt-4 underline" onClick={()=>location.reload()}>Спробувати ще</button></>:!items?'Завантаження…':!items.length?'Зараз на вітрині немає готових букетів.':''}</div>
  <div className="bouquets">{items?.map((b,i)=><Product key={b.id} b={b} first={i===0}/>)}</div></main>;
  if(!items||items.length<4)return null;
  function move(direction:number){
    const row=track.current;
    if(row)row.scrollBy({left:direction*((row.firstElementChild?.clientWidth||230)+16),behavior:'smooth'})
  }
  return <section className="kg-ready" aria-label="Букети в наявності">
    {styles}
    <style>{'.kg-ready{background:#f3f5ec;border:1px solid #dfe5d4;border-radius:24px;padding:clamp(12px,2vw,22px);color:#30412b}.kg-ready .kg-track{display:grid;grid-auto-flow:column;grid-auto-columns:calc((100% - 48px)/4);overflow-x:auto;gap:16px;scroll-snap-type:x mandatory;overscroll-behavior-inline:contain;padding-bottom:12px;scrollbar-color:#9eac89 transparent;scrollbar-width:thin}.kg-track article{scroll-snap-align:start;min-width:0}.kg-ready .choice{display:flex;flex-direction:column;align-items:stretch;padding:10px 0 0;gap:8px}.kg-ready .choice strong{font-size:24px}.kg-ready .choice p{font-size:14px}.kg-ready .available{display:none}.kg-ready .kg-arrow{width:42px;height:42px;border-radius:50%;background:white;font-size:26px;cursor:pointer}.kg-ready .kg-arrow:hover{background:#e2e8d8}@media(max-width:900px){.kg-ready .kg-track{grid-auto-columns:38%}}@media(max-width:580px){.kg-ready .kg-track{grid-auto-columns:76%}.kg-ready h3{font-size:21px}}@media(min-width:901px){.kg-ready:has(article:last-child:nth-child(4)) .kg-arrow{display:none}}'}</style>
    <div className="flex items-center justify-between gap-2 mb-4 text-left">
      <h3 className="text-3xl font-serif">Букети в наявності</h3>
      <div className="flex gap-2"><button className="kg-arrow" aria-label="Попередній букет" onClick={()=>move(-1)}>‹</button><button className="kg-arrow" aria-label="Наступний букет" onClick={()=>move(1)}>›</button></div>
    </div>
    <div ref={track} tabIndex={0} className="kg-track">{items.map(b=><Product b={b} first={false} rail key={b.id}/>)}</div>
    <Link prefetch={false} className="mt-2 inline-block underline underline-offset-4" href="/bukety-v-naiavnosti">Усі букети в наявності →</Link>
  </section>;
}
