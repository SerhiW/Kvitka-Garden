'use client';
import '../flower-orders.css';
import {useState,useEffect,useRef} from 'react';
import type {Bouquet} from '../shelf';
type Item=Bouquet & {owner?:string;reservedAt?:number;gallery?:Record<string,string>};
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
function Photos({edit}:{edit:boolean}){
 const [files,update]=useState<{file:File,url:string,camera:boolean}[]>([]);
 const [error,note]=useState('');
 const wrap=useRef<HTMLDivElement>(null),video=useRef<HTMLVideoElement>(null),modal=useRef<HTMLDialogElement>(null),native=useRef<HTMLInputElement>(null);
 const stream=useRef<MediaStream|null>(null);
 const [android,setAndroid]=useState(false),[shooting,setShooting]=useState(false);
 function stop(){stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;if(video.current)video.current.srcObject=null}
 useEffect(()=>{setAndroid(/Android/i.test(navigator.userAgent)&&!navigator.userAgent.includes('KvitkaNative/'));window.addEventListener('pagehide',stop);return()=>{stop();window.removeEventListener('pagehide',stop)}},[]);
 useEffect(()=>{const form=wrap.current?.closest('form');function attach(ev:FormDataEvent){files.forEach(x=>ev.formData.append('photo',x.file))}form?.addEventListener('formdata',attach);return()=>form?.removeEventListener('formdata',attach)},[files]);
 async function launch(){if(!android||!navigator.mediaDevices?.getUserMedia){native.current?.click();return}
 try{note('');const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:4096},height:{ideal:3072}}});if(!video.current||!modal.current){s.getTracks().forEach(t=>t.stop());return}stream.current=s;video.current.srcObject=s;modal.current.showModal();await video.current.play()}
 catch{stop();modal.current?.close();note('Дозвольте камеру в браузері або натисніть «Системна камера».')}}
 async function shoot(){const track=stream.current?.getVideoTracks()[0];if(!track||shooting)return;setShooting(true);
 try{const Capture=(window as unknown as {ImageCapture?:new(t:MediaStreamTrack)=>{takePhoto:()=>Promise<Blob>}}).ImageCapture;
 if(!Capture)throw Error();const blob=await new Capture(track).takePhoto();if(!blob.size||!track.enabled||track.readyState!=='live')throw Error();const file=new File([blob],'photo.'+(blob.type.split('/')[1]||'jpg'),{type:blob.type||'image/jpeg'});acceptFiles([file],true)}catch{note('Спробуйте кнопку «Системна камера» для знімка в повній якості.')}finally{stop();modal.current?.close();setShooting(false)}}
 function download(file:File,url:string){const a=document.createElement('a');a.href=url;a.download='Kvitka-'+Date.now()+'-'+file.name;document.body.append(a);a.click();a.remove()}
 async function share(file:File,url:string){try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return}}catch(e){if(e instanceof Error&&e.name==='AbortError')return}download(file,url)}
 function add(input:HTMLInputElement){const picked=Array.from(input.files||[]);input.value='';acceptFiles(picked,input.hasAttribute('capture')&&!navigator.userAgent.includes('KvitkaNative/'))}
 function acceptFiles(picked:File[],camera:boolean){if(camera&&!navigator.userAgent.includes('KvitkaNative/'))for(const file of picked){const original=URL.createObjectURL(file);download(file,original);setTimeout(()=>URL.revokeObjectURL(original),120000)}if(files.length+picked.length>6){note('Максимум 6 фото');return}note('');update([...files,...picked.map(file=>({file,camera,url:URL.createObjectURL(file)}))])}
 return <div ref={wrap} className="mb-4">
 <button type="button" data-new-camera={edit?undefined:'yes'} onClick={launch} style={{width:'100%',color:'#292e22',marginBottom:12,display:'flex',position:'relative',aspectRatio:edit?'auto':'4/5',alignItems:'center',justifyContent:'center',flexDirection:'column',background:'#f9f6ef',border:'1px dashed #ad9f89',borderRadius:16,overflow:'hidden',cursor:'pointer',padding:edit?12:0}}>
 {files.length>0&&!edit&&<img className="absolute inset-0 h-full w-full object-cover" src={files[0].url} alt="Попередній перегляд"/>}
 <span className="relative flex flex-col items-center gap-2 rounded-xl bg-[#f9f6ef]/95 p-3"><svg width="34" height="30" viewBox="0 0 34 30" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 7h6l3-4h8l3 4h6a2 2 0 012 2v16a2 2 0 01-2 2H4a2 2 0 01-2-2V9a2 2 0 012-2Z"/><circle cx="17" cy="16" r="6"/></svg>{!edit&&!files.length&&<strong>Додати букет</strong>}Зробити фото</span>
 </button>
 <input ref={native} hidden style={{display:'none'}} aria-label="Камера телефону" type="file" accept="image/*" capture="environment" onChange={e=>add(e.currentTarget)}/>
 {android&&<button style={{width:'100%',marginBottom:12}} type="button" onClick={()=>native.current?.click()}>Системна камера</button>}
 <dialog ref={modal} onClose={stop} aria-label="Камера" style={{margin:'auto',background:'#111',width:'96vw',borderRadius:16,padding:10}}><video ref={video} muted autoPlay playsInline style={{width:'100%',maxHeight:'72dvh',objectFit:'contain'}}/><div className="flex justify-center gap-3 mt-2"><button type="button" onClick={()=>modal.current?.close()}>Закрити</button><button type="button" disabled={shooting} onClick={shoot}>Зняти</button></div></dialog>
 <label style={{position:'relative',cursor:'pointer',textAlign:'center',padding:12,border:'1px solid #bcb4a6',borderRadius:10}}>Завантажити з галереї<input aria-label="Завантажити з галереї" style={{position:'absolute',inset:0,height:'100%',opacity:0,cursor:'pointer'}} type="file" multiple accept="image/*" onChange={e=>add(e.currentTarget)}/></label>
 <div className="flex flex-wrap gap-2">{files.map((item,i)=><button type="button" key={item.url} aria-label={'Прибрати фото '+(i+1)} style={{padding:0,position:'relative'}} onClick={()=>{URL.revokeObjectURL(item.url);update(files.filter(f=>f!==item))}}><img src={item.url} alt="" className="h-16 w-16 rounded-lg object-cover"/><span className="absolute right-0 top-0 bg-black/60 px-1 text-white">×</span></button>)}</div>
 {files.some(item=>item.camera)&&<div className="my-3 space-y-2"><p className="text-sm">Для оригіналу запитано завантаження на телефон. Перевірте «Завантаження» або натисніть «Поширити оригінал» і виберіть доступний застосунок для фото. На вітрину піде лише стиснена копія.</p>{files.map(({camera,file,url},i)=>camera&&<div key={url} className="flex flex-wrap gap-2"><button type="button" onClick={()=>void share(file,url)}>Поширити оригінал {i+1}</button><button type="button" onClick={()=>download(file,url)}>Завантажити оригінал</button></div>)}</div>}
 <small>{error||'До 6 фото'}</small>
 </div>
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
 if(!res.ok){const info=await res.json().catch(()=>({}));say(res.status===403?'Увійдіть повторно':res.status===409?'Букет змінився. Оновіть сторінку.':res.status===413?'Фото завеликі':res.status===400?'Перевірте ціну й кількість фото.':info.error==='Cloudinary 403 permissions'?'Cloudinary заборонив додавати фото. Перевірте права ключа Kvitka Showcase.':'Помилка збереження · '+(info.error||res.status));if(res.status===403)auth(true);return}
 say('Збережено');if(!b)bump(x=>x+1);await load();
 }catch{say('Перевірте зв’язок і оновіть сторінку перед повтором.')}finally{lock(false)}}
 function form(b?:Item){return <form key={b?.changed||version} onSubmit={e=>{e.preventDefault();void send(new FormData(e.currentTarget),b)}}>
 <Photos edit={!!b}/>
 {b&&Object.keys(b.gallery||{[b.id]:b.photo}).map((id,i)=><label className="ko-check" key={id}><input type="checkbox" name="remove" value={id}/>Прибрати фото {i+1}</label>)}
 <label>Ціна, грн<input name="price" type="number" inputMode="numeric" min="1" max="999999" required defaultValue={b?.price}/></label>
 <label>Опис · за бажанням<input name="description" maxLength={160} defaultValue={b?.description}/></label>
 {!b&&<label className="ko-check"><input type="checkbox" name="hidden"/>Зберегти прихованим</label>}
 <button disabled={busy}>{b?'Зберегти зміни':'Додати на вітрину'}</button></form>}
 return <main className="ko ko-client"><h1>Вітрина</h1>
 {msg&&<p role="status" className="sticky top-0 z-10 rounded-xl bg-[#faf5eb] p-3">{msg}</p>}
 {login?<form className="ko-panel" onSubmit={e=>{e.preventDefault();void send(new FormData(e.currentTarget))}}><label>Ключ доступу<input type="password" name="password" autoComplete="current-password" required/></label><button disabled={busy}>Увійти</button></form>:list?<>
 <a href="https://www.kvitka.lviv.ua/bukety-v-naiavnosti" target="_blank" rel="noopener">Відкрити вітрину покупця ↗</a>
 <div className="grid gap-4 sm:grid-cols-2 items-start"><section className="ko-panel">{form()}</section>{list.filter(b=>b.status!=='Продано').map(b=>{
 function act(remove=false){const f=new FormData();if(remove){if(!confirm('Зняти букет з вітрини? Фото буде видалено під час найближчого очищення.'))return;f.set('action','delete')}else f.set('status',b.status==='В наявності'?'Резерв':'В наявності');void send(f,b)}
 return <article key={b.id} className="ko-panel"><div className="flex overflow-x-auto snap-x snap-mandatory">{Object.values(b.gallery||{a:b.photo}).map((url,i)=><img key={url} loading="lazy" className="w-full shrink-0 snap-center aspect-[4/5] object-cover rounded-xl" src={url} alt={'Фото '+(i+1)}/>)}</div>
 <p className="mt-3">{b.status}</p><h2>{b.price} грн</h2><p>{b.description}</p>
 <details className="my-3"><summary className="cursor-pointer">Редагувати фото й ціну</summary>{form(b)}</details>
 {b.status==='Резерв'&&<p>Автоматично «Продано» · {new Date((b.reservedAt??b.changed)+432000000).toLocaleString('uk-UA',{timeZone:'Europe/Kyiv',dateStyle:'short',timeStyle:'short'})}</p>}
 {b.owner?<a className="underline" href={'/admin?order='+b.owner+'&do=details'}>Відкрити замовлення для завершення або скасування →</a>:<div className="flex flex-wrap gap-2"><button disabled={busy} style={{background:'#387044',color:'white'}} onClick={()=>act()}>{b.status==='В наявності'?'Зарезервувати':'Повернути на вітрину'}</button><button disabled={busy} onClick={()=>{if(confirm('Букет продано? Фото буде видалено через 7 днів.')){const data=new FormData();data.set('status','Продано');void send(data,b)}}}>Продано</button><button disabled={busy} style={{background:'#b53835',color:'white'}} onClick={()=>act(true)}>Видалити</button></div>}</article>})}</div></>:<p>Завантаження…</p>}</main>
}
