'use client';
import '../flower-orders.css';
import {useState,useEffect} from 'react';
import type {Bouquet} from '../shelf';
type Item=Bouquet & {gallery?:Record<string,string>};
async function compress(file:File){
 const img=new Image(),url=URL.createObjectURL(file);
 try{img.src=url;await img.decode();const canvas=document.createElement('canvas');
 for(const width of [1600,1300,1000,750]){
 const k=Math.min(1,width/Math.max(img.naturalWidth,img.naturalHeight));
 canvas.width=Math.round(img.naturalWidth*k);canvas.height=Math.round(img.naturalHeight*k);
 canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height);
 const blob=await new Promise<Blob|null>(done=>canvas.toBlob(done,'image/jpeg',.8));if(blob&&blob.size<640000)return blob;
 }}finally{URL.revokeObjectURL(url)}throw Error('Фото завелике');
}
export default function Page(){
 const [list,set]=useState<Item[]>(),[login,auth]=useState(false),[busy,lock]=useState(false),[msg,say]=useState(''),[version,bump]=useState(0);
 async function load(){const res=await fetch('/api/showcase?admin=1',{cache:'no-store'});if(res.status===403){auth(true);set(undefined);return}if(!res.ok)throw Error();set(await res.json());auth(false)}
 useEffect(()=>{load().catch(()=>say('Помилка завантаження. Оновіть сторінку.'))},[]);
 async function send(f:FormData,b?:Item){
 lock(true);say('Зберігаємо…');try{
 if(login){const res=await fetch('/api/flower-orders',{method:'POST',headers:{'content-type':'application/json','x-kvitka-request':'1'},body:JSON.stringify({action:'login',password:f.get('password')})});if(!res.ok){say('Перевірте ключ доступу');return}await load();say('');return}
 if(b){f.set('id',b.id);f.set('changed',String(b.changed))}
 const files=f.getAll('photo').filter((x):x is File=>typeof x!=='string'&&x.size>0);f.delete('photo');
 if(f.has('price')){const count=files.length+(b?Object.keys(b.gallery||{a:1}).length:0)-f.getAll('remove').length;if(count<1||count>6){say('Залиште від 1 до 6 фото.');return}}
 for(const file of files){try{f.append('photo',await compress(file),'bouquet.jpg')}catch{say('Не вдалося стиснути фото. Виберіть JPEG або PNG.');return}}
 const res=await fetch('/api/showcase',{method:'POST',headers:{'x-showcase':'1'},body:f});
 if(!res.ok){const info=await res.json().catch(()=>({}));say(res.status===403?'Увійдіть повторно':res.status===409?'Букет змінився. Оновіть сторінку.':res.status===413?'Фото завеликі':res.status===400?'Перевірте ціну й кількість фото.':'Помилка збереження · '+(info.error||res.status));if(res.status===403)auth(true);return}
 say('Збережено');if(!b)bump(x=>x+1);await load();
 }catch{say('Перевірте зв’язок і оновіть сторінку перед повтором.')}finally{lock(false)}}
 function form(b?:Item){return <form key={b?.changed||version} onSubmit={e=>{e.preventDefault();void send(new FormData(e.currentTarget),b)}}>
 <label>{b?'Додати фото':'Фото букета'} · до 6<input name="photo" type="file" multiple accept="image/*" required={!b}/></label>
 {b&&Object.keys(b.gallery||{[b.id]:b.photo}).map((id,i)=><label className="ko-check" key={id}><input type="checkbox" name="remove" value={id}/>Прибрати фото {i+1}</label>)}
 <label>Ціна, грн<input name="price" type="number" inputMode="numeric" min="1" max="999999" required defaultValue={b?.price}/></label>
 <label>Опис · за бажанням<input name="description" maxLength={160} defaultValue={b?.description}/></label>
 {!b&&<label className="ko-check"><input type="checkbox" name="hidden"/>Зберегти прихованим</label>}
 <button disabled={busy}>{b?'Зберегти зміни':'Додати на вітрину'}</button></form>}
 return <main className="ko ko-client"><h1>Вітрина</h1>
 {msg&&<p role="status" className="sticky top-0 z-10 rounded-xl bg-[#faf5eb] p-3">{msg}</p>}
 {login?<form className="ko-panel" onSubmit={e=>{e.preventDefault();void send(new FormData(e.currentTarget))}}><label>Ключ доступу<input type="password" name="password" autoComplete="current-password" required/></label><button disabled={busy}>Увійти</button></form>:list?<>
 <a href="https://www.kvitka.lviv.ua/bukety-v-naiavnosti" target="_blank" rel="noopener">Відкрити вітрину покупця ↗</a>
 <button disabled={busy} onClick={async()=>{const f=new FormData();f.set('hidden','on');f.set('description','Тест Kvitka · приховано');f.set('price','1');for(const path of ['/opengraph-image.jpg','/order/opengraph-image.jpg']){const response=await fetch(path);if(!response.ok){say('Перевірте зображення');return}f.append('photo',await response.blob(),'test.jpg')}void send(f)}}>Перевірити 2 фото приховано</button>
 <details className="ko-panel" open={!list.length}><summary className="cursor-pointer">Додати букет</summary><p className="my-3 text-sm">Виберіть фото з галереї. На сайт підуть стиснені копії.</p>{form()}</details>
 <div className="grid gap-4 sm:grid-cols-2">{list.filter(b=>b.status!=='Продано').map(b=>{
 function act(remove=false){const f=new FormData();if(remove){if(!confirm('Зняти букет з вітрини? Фото буде видалено через 7 днів.'))return;f.set('action','delete')}else f.set('status',b.status==='В наявності'?'Резерв':'В наявності');void send(f,b)}
 return <article key={b.id} className="ko-panel"><div className="flex overflow-x-auto snap-x snap-mandatory">{Object.values(b.gallery||{a:b.photo}).map((url,i)=><img key={url} className="w-full shrink-0 snap-center aspect-[4/5] object-cover rounded-xl" src={url} alt={'Фото '+(i+1)}/>)}</div>
 <p className="mt-3">№{b.id.slice(0,8).toUpperCase()} · {b.status} · {Object.keys(b.gallery||{a:1}).length} фото</p><h2>{b.price} грн</h2><p>{b.description}</p>
 <details className="my-3"><summary className="cursor-pointer">Редагувати фото й ціну</summary>{form(b)}</details>
 <div className="flex flex-wrap gap-2"><button disabled={busy} style={{background:'#387044',color:'white'}} onClick={()=>act()}>{b.status==='В наявності'?'Зарезервувати':'Повернути на вітрину'}</button><button disabled={busy} style={{background:'#b53835',color:'white'}} onClick={()=>act(true)}>Видалити</button></div></article>})}</div></>:<p>Завантаження…</p>}</main>
}
