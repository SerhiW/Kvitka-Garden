'use client';
import '../flower-orders.css';
import {useState,useEffect,useRef} from 'react';
import type {Bouquet} from '../shelf';
type Item=Bouquet & {publishedAt?:number;visibleSince?:number;exposedMs?:number;owner?:string;reservedAt?:number;gallery?:Record<string,string>};
const ukDate=new Intl.DateTimeFormat('uk-UA',{timeZone:'Europe/Kyiv',day:'2-digit',month:'2-digit',year:'numeric'});
function ageLabel(item:Item,now:number){
 const minutes=Math.max(0,Math.floor((now-item.created)/60000));
 const n=Math.floor(minutes/1440);
 const hours=Math.floor(minutes/60)%24;
 const word=n%100>=11&&n%100<=14?'днів':n%10===1?'день':n%10>=2&&n%10<=4?'дні':'днів';
 return 'Вік · '+(n?n+' '+word+' ':'')+(hours?hours+' год ':'')+(minutes%60||!minutes?minutes%60+' хв':'').trim();
}
async function compress(file:File){
 if(navigator.userAgent.includes('KvitkaNative/3')&&file.type==='image/jpeg'&&file.size>0&&file.size<640000&&file.name.startsWith('Kvitka-'))return file;
 const img=new Image(),url=URL.createObjectURL(file);
 try{img.src=url;await img.decode();const canvas=document.createElement('canvas');
 for(const width of [1600,1300,1000,750]){
 const k=Math.min(1,width/Math.max(img.naturalWidth,img.naturalHeight));
 canvas.width=Math.round(img.naturalWidth*k);canvas.height=Math.round(img.naturalHeight*k);
 canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height);
 const blob=await new Promise<Blob|null>(done=>canvas.toBlob(done,'image/jpeg',.8));if(blob&&blob.size<640000)return blob;
 }}finally{URL.revokeObjectURL(url)}throw Error('Фото завелике');
}
function StaffGallery({item}:{item:Item}){
 const [open,expand]=useState(false);
 const photos=Object.values(item.gallery||{a:item.photo});
 return <div className="kg-preview" style={{gridColumn:open?'1 / -1':undefined}}><div className="flex overflow-x-auto snap-x snap-mandatory">{photos.slice(0,open?photos.length:1).map((url,i)=><img key={url} decoding="async" loading="lazy" className="w-full shrink-0 snap-center aspect-[4/5] object-cover rounded-xl" src={url} alt={'Фото '+(i+1)}/>)}</div>
 <button type="button" aria-expanded={open} onClick={()=>expand(!open)}>{open?'Згорнути':photos.length>1?'Усі фото · '+photos.length:'Збільшити'}</button></div>
}
function appleDevice(){return /iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}
function localPhoto<T>(mode:IDBTransactionMode,action:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 return new Promise((resolve,reject)=>{
 const open=indexedDB.open('kvitka-camera',1);
 open.onupgradeneeded=()=>open.result.createObjectStore('photos',{autoIncrement:true});
 open.onerror=()=>reject(open.error);
 open.onsuccess=()=>{const db=open.result;try{
 const tx=db.transaction('photos',mode);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
 const request=action(tx.objectStore('photos'));tx.oncomplete=()=>resolve(request.result);
 }catch(error){reject(error)}finally{db.close()}};
 })
}
function CameraRoll(){
 const [keys,setKeys]=useState<IDBValidKey[]>([]),[pos,setPos]=useState(0),[visible,show]=useState(false);
 const [photo,setPhoto]=useState<{key:IDBValidKey;file:File;url:string;time:number}>(),[error,warn]=useState('');
 useEffect(()=>{if(!appleDevice())return;function refresh(){localPhoto('readonly',s=>s.getAllKeys()).then(ids=>{setKeys(ids.reverse());setPos(0)}).catch(()=>warn('Локальне сховище недоступне.'))}refresh();window.addEventListener('kvitka-local-photo',refresh);return()=>window.removeEventListener('kvitka-local-photo',refresh)},[]);
 const key=keys[pos];
 useEffect(()=>{if(!visible||key===undefined)return;let active=true,url='';localPhoto('readonly',s=>s.get(key)).then(row=>{if(!active)return;const file=new File([row.file],row.name,{type:row.file.type});url=URL.createObjectURL(file);setPhoto({key,file,url,time:row.time})}).catch(()=>warn('Не вдалося відкрити фото.'));return()=>{active=false;if(url)URL.revokeObjectURL(url);setPhoto(undefined)}},[visible,key]);
 async function remove(){if(!confirm('Видалити цей оригінал із пам’яті застосунку? Перевірте, що він є у «Фото».'))return;try{await localPhoto('readwrite',s=>s.delete(key));window.dispatchEvent(new Event('kvitka-local-photo'))}catch{warn('Не вдалося видалити фото.')}}
 return <>{error&&<p role="alert">{error}</p>}{keys.length>0&&<details style={{margin:'12px 0'}} open={visible} onToggle={e=>show(e.currentTarget.open)}><summary>Оригінали на пристрої · {keys.length}</summary>
 <p>Ці фото зберігаються лише в цьому застосунку. Перед очищенням даних збережіть їх у «Фото».</p>
 {visible&&photo&&photo.key===key&&<><img src={photo.url} alt="Оригінал букета" style={{maxHeight:240,width:'100%',objectFit:'contain'}}/><p>{new Date(photo.time).toLocaleString('uk-UA')}</p>
 <div className="flex flex-wrap gap-2"><button type="button" disabled={pos===0} onClick={()=>setPos(pos-1)}>‹ Новіше</button><button type="button" disabled={pos+1>=keys.length} onClick={()=>setPos(pos+1)}>Старіше ›</button>
 <a href={photo.url} download={photo.file.name}>Завантажити файл</a><button type="button" onClick={()=>void remove()}>Видалити локальну копію</button></div></>}
 </details>}</>
}
 function download(file:File,url:string){const a=document.createElement('a');a.href=url;a.download='Kvitka-'+Date.now()+'-'+file.name;document.body.append(a);a.click();a.remove()}
function Photos({edit}:{edit:boolean}){
 const [files,update]=useState<{file:File,url:string,camera:boolean}[]>([]);
 const [error,note]=useState('');
 const gallery=useRef<HTMLInputElement>(null),wrap=useRef<HTMLDivElement>(null),video=useRef<HTMLVideoElement>(null),modal=useRef<HTMLDialogElement>(null),native=useRef<HTMLInputElement>(null);
 const previews=useRef(new Set<string>());
 function preview(file:File){const url=URL.createObjectURL(file);previews.current.add(url);return url}
 useEffect(()=>{const urls=previews.current;return()=>{urls.forEach(url=>URL.revokeObjectURL(url));urls.clear()}},[]);
 const stream=useRef<MediaStream|null>(null);
 const [android,setAndroid]=useState(false),[shooting,setShooting]=useState(false);
 function stop(){stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;if(video.current)video.current.srcObject=null}
 useEffect(()=>{const device=/Android/i.test(navigator.userAgent)&&!navigator.userAgent.includes('KvitkaNative/');queueMicrotask(()=>setAndroid(device));window.addEventListener('pagehide',stop);return()=>{stop();window.removeEventListener('pagehide',stop)}},[]);
 useEffect(()=>{const form=wrap.current?.closest('form');function attach(ev:FormDataEvent){files.forEach(x=>ev.formData.append('photo',x.file))}form?.addEventListener('formdata',attach);return()=>form?.removeEventListener('formdata',attach)},[files]);
 useEffect(()=>{
 const box=wrap.current;if(!box||!navigator.userAgent.includes('KvitkaNative/3'))return;
 async function recover(ev:Event){
 const {key,total}=(ev as CustomEvent).detail;
 if(!/^[0-9a-f-]{36}$/.test(key)||!Number.isInteger(total)||total<1||total>6)return;
 const start=Number(box?.dataset.kvStart||0);
 try{
 const recovered=await Promise.all(Array.from({length:total},async(_,i)=>{
 const response=await fetch('/app/_camera/'+key+'-'+i,{cache:'no-store'});if(!response.ok)throw Error();
 const blob=await response.blob();if(!blob.size||blob.type!=='image/jpeg')throw Error();
 return new File([blob],'Kvitka-'+key+'-'+i+'.jpg',{type:'image/jpeg'});
 }));
 if(!box?.isConnected||Number(box.dataset.kvCount)!==start)return;
 const recoveredFiles=recovered.slice(0,6-start).map(file=>({file,camera:false,url:preview(file)}));
 update(previous=>previous.length!==start?previous:[...previous,...recoveredFiles]);
 note('');box.scrollIntoView({block:'start'});
 }catch{note('Не вдалося відновити знімок. Виберіть його з альбому Kvitka.')}
 }
 box.addEventListener('kv-recover',recover);return()=>box.removeEventListener('kv-recover',recover);
 },[]);
 function targetAndroid(){
 if(!/KvitkaNative\/[23]/.test(navigator.userAgent))return;
 if(wrap.current){wrap.current.dataset.kvStart=String(files.length);delete wrap.current.dataset.kvRetry}
 document.querySelectorAll('[data-kv-target]').forEach(el=>el.removeAttribute('data-kv-target'));
 wrap.current?.setAttribute('data-kv-target','yes');
 }
 async function launch(){targetAndroid();if(!android||!navigator.mediaDevices?.getUserMedia){native.current?.click();return}
 try{note('');const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:4096},height:{ideal:3072}}});if(!video.current||!modal.current){s.getTracks().forEach(t=>t.stop());return}stream.current=s;video.current.srcObject=s;modal.current.showModal();await video.current.play()}
 catch{stop();modal.current?.close();note('Дозвольте камеру в браузері або натисніть «Системна камера».')}}
 async function shoot(){const track=stream.current?.getVideoTracks()[0];if(!track||shooting)return;setShooting(true);
 try{const Capture=(window as unknown as {ImageCapture?:new(t:MediaStreamTrack)=>{takePhoto:()=>Promise<Blob>}}).ImageCapture;
 if(!Capture)throw Error();const blob=await new Capture(track).takePhoto();if(!blob.size||!track.enabled||track.readyState!=='live')throw Error();const file=new File([blob],'photo.'+(blob.type.split('/')[1]||'jpg'),{type:blob.type||'image/jpeg'});acceptFiles([file],true)}catch{note('Спробуйте кнопку «Системна камера» для знімка в повній якості.')}finally{stop();modal.current?.close();setShooting(false)}}

 async function share(file:File,url:string){try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return}}catch(e){if(e instanceof Error&&e.name==='AbortError')return}download(file,url)}
 function add(input:HTMLInputElement){const picked=Array.from(input.files||[]);if(!picked.length)return;input.value='';acceptFiles(picked,input.hasAttribute('capture')&&!navigator.userAgent.includes('KvitkaNative/'))}
 function acceptFiles(picked:File[],camera:boolean){camera=camera&&!appleDevice();if(camera&&!navigator.userAgent.includes('KvitkaNative/'))for(const file of picked){const original=URL.createObjectURL(file);download(file,original);setTimeout(()=>URL.revokeObjectURL(original),120000)}if(files.length+picked.length>6){note('Максимум 6 фото');return}note('');update([...files,...picked.map(file=>({file,camera,url:preview(file)}))])}
 return <div ref={wrap} data-kv-count={files.length} className="mb-4">
 {files.length>0&&<p role="status" style={{padding:'8px 0'}}>Додано фото · {files.length} із 6</p>}
 <button type="button" aria-label={edit?undefined:"Вибрати фото букета"} data-new-camera={edit?undefined:'yes'} onClick={()=>gallery.current?.click()} style={{width:'100%',color:'#292e22',marginBottom:12,display:'flex',position:'relative',aspectRatio:edit?'auto':'4/5',alignItems:'center',justifyContent:'center',flexDirection:'column',background:'#f9f6ef',border:'1px dashed #ad9f89',borderRadius:16,overflow:'hidden',cursor:'pointer',padding:edit?12:0}}>
 {files.length>0&&!edit&&<img className="absolute inset-0 h-full w-full object-cover" src={files[files.length-1].url} alt="Попередній перегляд" onError={()=>note("Не вдалося відкрити знімок. Виберіть його з альбому Kvitka.")}/>}
 <span className="relative flex flex-col items-center gap-2 rounded-xl bg-[#f9f6ef]/95 p-3"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M3 17l5-5 4 4 3-3 6 6M19 2v6m-3-3h6"/><circle cx="9" cy="8.5" r="1.5"/></svg>{edit&&(files.length?'Додати ще з галереї':'Вибрати з галереї')}</span>
 </button>
 {!edit&&<div className="kg-add-info"><small>До 6 фото</small><h2>Додати букет</h2><p>{files.length?'Вкажіть ціну й додайте опис за бажанням.':'Виберіть фото з галереї або зробіть знімок.'}</p></div>}
 <input ref={native} hidden style={{display:'none'}} aria-label="Камера телефону" type="file" accept="image/*" capture="environment" onChange={e=>add(e.currentTarget)}/>
 <div className={edit?undefined:"kg-capture"}>
 {android&&<button style={{width:'100%',marginBottom:12}} type="button" onClick={()=>native.current?.click()}>Системна камера</button>}
 <dialog ref={modal} onClose={stop} aria-label="Камера" style={{margin:'auto',background:'#111',width:'96vw',borderRadius:16,padding:10}}><video ref={video} muted autoPlay playsInline style={{width:'100%',maxHeight:'72dvh',objectFit:'contain'}}/><div className="flex justify-center gap-3 mt-2"><button type="button" onClick={()=>modal.current?.close()}>Закрити</button><button type="button" disabled={shooting} onClick={shoot}>Зняти</button></div></dialog>
 <input hidden ref={gallery} onClick={targetAndroid} aria-label="Вибрати з галереї" style={{display:'none'}} type="file" multiple accept="image/*" onChange={e=>add(e.currentTarget)}/>
 <button type="button" onClick={launch} style={{display:'flex',alignItems:'center',justifyContent:'center',gap:7,margin:'0 auto 12px',fontSize:14,background:'transparent',color:'#415425',border:'1px solid #d9d9cc'}}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/></svg>Зробити фото</button></div>
 {!edit&&<button type="button" className="kg-pick" onClick={()=>gallery.current?.click()}>{files.length?"Додати ще з галереї":"Вибрати з галереї"}</button>}
 <div className="flex flex-wrap gap-2">{files.map((item,i)=><button type="button" key={item.url} aria-label={'Прибрати фото '+(i+1)} style={{padding:0,position:'relative'}} onClick={()=>{URL.revokeObjectURL(item.url);previews.current.delete(item.url);update(files.filter(f=>f!==item))}}><img src={item.url} alt="" className="h-16 w-16 rounded-lg object-cover"/><span className="absolute right-0 top-0 bg-black/60 px-1 text-white">×</span></button>)}</div>
 {files.some(item=>item.camera)&&<div className="my-3 space-y-2"><p className="text-sm">Перевірте «Завантаження» або поширте оригінал. На вітрину піде лише стиснена копія.</p>{files.map(({camera,file,url},i)=>camera&&<div key={url} className="flex flex-wrap gap-2"><button type="button" onClick={()=>void share(file,url)}>Поширити оригінал {i+1}</button><button type="button" onClick={()=>download(file,url)}>Завантажити оригінал</button></div>)}</div>}
 {error?<p role="alert">{error}</p>:edit&&<small>До 6 фото</small>}
 </div>
}
export default function Page(){
 const [list,set]=useState<Item[]>(),[login,auth]=useState(false),[busy,lock]=useState(false),[msg,say]=useState(''),[version,bump]=useState(0);
 const [clock,tick]=useState(()=>Date.now());
 const root=useRef<HTMLElement>(null),generation=useRef(0),saving=useRef(false);
 const edits=useRef(new Set<string>());
 const [stale,warnStale]=useState(false);
 function accept(rows:Item[]){
   const dirty=edits.current;
   if(!dirty.size){set(rows);warnStale(false);return}
   const byId=new Map(rows.map(x=>[x.id,x]));
   const conflicts=(list??[]).filter(x=>dirty.has(x.id)&&byId.get(x.id)?.changed!==x.changed);
   warnStale(conflicts.length>0);
   for(const x of conflicts)byId.set(x.id,x);
   set([...byId.values()]);
 }
 async function load(){
   const id=++generation.current;
   const res=await fetch('/api/showcase?admin=1',{cache:'no-store'});
   if(id!==generation.current)return;
   if(res.status===403){auth(true);set(undefined);return}
   if(!res.ok)throw Error();
   const rows=await res.json();
   if(id===generation.current){accept(rows);auth(false);tick(Date.now())}
 }
 const latest=useRef(load);
 useEffect(()=>{latest.current=load});
 useEffect(()=>{
   const panel=root.current?.closest('[data-inventory-panel]')||root.current?.parentElement;
   let last=0;
   function refresh(){
     if(saving.current)return;
     last=Date.now();
     latest.current().catch(()=>say('Не вдалося оновити вітрину. Повторіть спробу.'));
   }
   function visible(){
     if(!document.hidden&&root.current?.getClientRects().length){
       tick(Date.now());
       if(Date.now()-last>1500)refresh();
     }
   }
   refresh();
   const wake=()=>{if(Date.now()-last>60000)visible()};
   window.addEventListener('pointerdown',wake,{passive:true});
   window.addEventListener('scroll',wake,{passive:true});
   const watch=new MutationObserver(visible);
   if(panel)watch.observe(panel,{attributes:true,attributeFilter:['hidden']});
   const minute=window.setInterval(()=>{if(!document.hidden&&root.current?.getClientRects().length)tick(Date.now())},60000);
   window.addEventListener('focus',visible);
   document.addEventListener('visibilitychange',visible);
   window.addEventListener('kvitka-stock-changed',refresh);
   return()=>{generation.current++;watch.disconnect();clearInterval(minute);window.removeEventListener('pointerdown',wake);window.removeEventListener('scroll',wake);window.removeEventListener('focus',visible);document.removeEventListener('visibilitychange',visible);window.removeEventListener('kvitka-stock-changed',refresh)}
 },[]);
 async function send(f:FormData,b?:Item){
 if(saving.current)return;
 saving.current=true;generation.current++;
 lock(true);say('Зберігаємо…');try{
 if(login){const res=await fetch('/api/flower-orders',{method:'POST',headers:{'content-type':'application/json','x-kvitka-request':'1'},body:JSON.stringify({action:'login',password:f.get('password'),remember:f.has('remember')})});if(!res.ok){say('Перевірте ключ доступу');return}await load();say('');return}
 if(b){f.set('id',b.id);f.set('changed',String(b.changed))}
 const files=f.getAll('photo').filter((x):x is File=>typeof x!=='string'&&x.size>0);f.delete('photo');
 if(f.has('price')){const count=files.length+(b?Object.keys(b.gallery||{a:1}).length:0)-f.getAll('remove').length;if(count<1||count>6){say('Залиште від 1 до 6 фото.');return}}
 for(const file of files){try{f.append('photo',await compress(file),'bouquet.jpg')}catch{say('Не вдалося стиснути фото. Виберіть JPEG або PNG.');return}}
 const res=await fetch('/api/showcase',{method:'POST',headers:{'x-showcase':'1','x-return-stock':'1'},body:f});
 if(!res.ok){const info=await res.json().catch(()=>({}));say(res.status===403?'Увійдіть повторно':res.status===409?'Букет змінився. Оновіть сторінку.':res.status===413?'Фото завеликі':res.status===400?'Перевірте ціну й кількість фото.':info.error==='Cloudinary 403 permissions'?'Cloudinary заборонив додавати фото. Перевірте права ключа Kvitka Showcase.':'Помилка збереження · '+(info.error||res.status));if(res.status===403)auth(true);if(res.status===409)await load();return}
 if(b)edits.current.delete(b.id);
 say(res.headers.get('X-Cleanup')==='queued'?'Збережено. Видалення старих фото буде повторено автоматично.':'Збережено');if(!b)bump(x=>x+1);
 const saved=await res.json().catch(()=>null);
 if(Array.isArray(saved)){accept(saved);tick(Date.now())}else await load();
 window.dispatchEvent(new Event('kvitka-stock-changed'));
 }catch{say('Перевірте зв’язок і оновіть сторінку перед повтором.')}finally{saving.current=false;lock(false)}}
 function form(b?:Item){return <form onChange={()=>{if(b)edits.current.add(b.id)}} key={b?.changed||version} onSubmit={e=>{e.preventDefault();void send(new FormData(e.currentTarget),b)}}>
 <Photos edit={!!b}/>
 {!b&&<CameraRoll/>}
 {b&&Object.keys(b.gallery||{[b.id]:b.photo}).map((id,i)=><label className="ko-check" key={id}><input type="checkbox" name="remove" value={id}/>Прибрати фото {i+1}</label>)}
 <label>Ціна, грн<input name="price" type="number" inputMode="numeric" min="1" max="999999" required defaultValue={b?.price}/></label>
 <label>Опис · за бажанням<input name="description" maxLength={160} defaultValue={b?.description}/></label>
 {!b&&<label className="ko-check"><input type="checkbox" name="hidden"/>Зберегти прихованим</label>}
 <button disabled={busy}>{b?'Зберегти зміни':'Додати на вітрину'}</button></form>}
 return <main ref={root} className="ko ko-client"><div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8}}><h1>Вітрина</h1>
 {!login&&<button type="button" disabled={busy} style={{background:'transparent',color:'#415425',textDecoration:'underline'}} onClick={()=>{say('');window.dispatchEvent(new Event('kvitka-stock-changed'))}}>Оновити</button>}</div>
 {stale&&<p role="alert">Інший флорист змінив букет, який ви редагуєте. Чернетку залишено для порівняння. <button type="button" onClick={()=>{if(confirm('Скинути незбережені зміни редагування?')){edits.current.clear();window.dispatchEvent(new Event('kvitka-stock-changed'))}}}>Завантажити актуальні дані</button></p>}
 {msg&&<p role="status" className="sticky top-0 z-10 rounded-xl bg-[#faf5eb] p-3">{msg}</p>}
 {login?<form className="ko-panel" onSubmit={e=>{e.preventDefault();void send(new FormData(e.currentTarget))}}><label>Ключ доступу<input type="password" name="password" autoComplete="current-password" required/></label><label className="ko-check" style={{margin:'14px 0'}}><input type="checkbox" name="remember"/>Запам’ятати мене на цьому пристрої</label><p style={{fontSize:13,marginBottom:14}}>Лише для особистих пристроїв. Вхід діє до 180 днів без відкриття замовлень.</p><button disabled={busy}>Увійти</button><a style={{display:'block',marginTop:14,textDecoration:'underline'}} href="/app?recover=1">Забули ключ доступу?</a></form>:list?<>
 <a href="https://www.kvitka.lviv.ua/bukety-v-naiavnosti" target="_blank" rel="noopener">Відкрити вітрину покупця ↗</a>
 <style>{`
.ko .kg-stock{display:grid;gap:14px;margin-top:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));align-items:start}
.ko .kg-stock>.ko-panel{margin:0;min-width:0}
.ko .kg-add{padding:12px;box-shadow:0 3px 12px #48341e09}
.ko .kg-add [data-kv-count]{display:grid;grid-template-columns:40% minmax(0,1fr);gap:12px;margin:0}
.ko .kg-add [data-kv-count]>*{grid-column:1/-1;min-width:0}
.ko .kg-add [data-kv-count]>[data-new-camera]{grid-area:1/1;margin:0!important;align-self:start}
.ko .kg-add [data-kv-count]>.kg-add-info{grid-area:1/2;align-self:center}
.ko .kg-add-info h2{font-size:clamp(19px,5.6vw,24px);margin:8px 0 5px;color:#354b34}
.ko .kg-add-info small{font-size:12px;background:#f5f0e7;border-radius:20px;padding:4px 9px;color:#705c43}
.ko .kg-add-info p{font-size:14px;line-height:1.4;color:#665e54}
.ko .kg-add .kg-capture{display:flex;gap:6px;border-block:1px solid #eee8dd}
.ko .kg-add .kg-capture>button{width:auto!important;flex:1;margin:0!important;background:transparent!important;color:#415425!important;border:none!important;font-size:14px;text-align:center;padding:5px}
.ko .kg-add .kg-pick{width:100%;text-align:center;font-weight:600;font-size:14px;background:#387044}
.ko .kg-add [data-kv-count]>.flex:empty,.ko .kg-add form:has([data-kv-count="0"])>label,.ko .kg-add form:has([data-kv-count="0"])>button{display:none!important}
.ko .kg-add .kg-capture{min-height:45px}
.ko .kg-add .kg-capture>button{min-height:43px!important}
.ko .kg-add [data-kv-count]:not([data-kv-count="0"]){margin-bottom:12px}
.ko .kg-add [data-kv-count]:not([data-kv-count="0"]) [data-new-camera] span{display:none}
.ko .kg-add form>button{width:100%;text-align:center}
.ko .kg-card{display:grid;grid-template-columns:40% minmax(0,1fr);padding:12px;gap:12px;box-shadow:0 3px 12px #48341e09;overflow-wrap:anywhere}
.ko .kg-card>*{grid-column:1/-1;min-width:0}
.ko .kg-card .kg-preview{grid-column:1;position:relative;align-self:start}
.ko .kg-preview button{position:absolute;bottom:5px;left:5px;width:calc(100% - 10px);background:#201f1bc9;font-size:12px;padding:5px 1px;min-height:34px;text-align:center;border-radius:9px}
.ko .kg-preview:has([aria-expanded=true]) button{position:static;width:100%;margin-top:6px}
.ko .kg-card .kg-info{grid-column:auto;align-self:center}
.ko .kg-preview:has([aria-expanded=true])+.kg-info{grid-column:1/-1}
.ko .kg-info span{display:inline-block;border-radius:20px;padding:4px 9px;font-size:12px;font-weight:600}
.ko .kg-info h2{margin:9px 0 5px;font-size:1.55rem}
.ko .kg-info p{font-size:14px;line-height:1.4;color:#665e54;white-space:pre-wrap}
.ko .kg-card summary{padding:11px 0;border-block:1px solid #eee8dd;color:#415425;font-size:14px;font-weight:600}
.ko .kg-card details[open] form{margin-top:12px}
.ko .kg-actions{display:flex;gap:6px;flex-wrap:wrap}
.ko .kg-actions button{flex:1 0 auto;text-align:center;padding:8px 6px;font-size:13px}
.ko .kg-actions button:nth-child(2){background:#f2efe7;color:#463f34}
`}</style><div className="kg-stock"><section className="ko-panel kg-add">{form()}</section>{list.filter(b=>b.status!=='Продано').map(b=>{
 function act(remove=false){const f=new FormData();if(remove){if(!confirm('Зняти букет з вітрини? Фото буде видалено під час найближчого очищення.'))return;f.set('action','delete')}else f.set('status',b.status==='В наявності'?'Резерв':'В наявності');void send(f,b)}
 return <article key={b.id} className="ko-panel kg-card"><StaffGallery item={b}/>
 <div className="kg-info"><span style={b.status==='В наявності'?{background:'#edf4e9',color:'#365634'}:{background:'#faf0dc',color:'#815215'}}>{b.status}</span><h2>{b.price} грн</h2>{b.description&&<p>{b.description}</p>}
 <div style={{fontSize:13,lineHeight:1.45,color:'#716857',marginTop:8}}>Додано {ukDate.format(b.created)}<br/><strong style={{color:'#415425',fontWeight:500}}>{ageLabel(b,clock)}</strong></div></div>
 <details><summary className="cursor-pointer">Редагувати фото й ціну</summary>{form(b)}</details>
 {b.status==='Резерв'&&<p>Автоматично «Продано» · {new Date((b.reservedAt??b.changed)+432000000).toLocaleString('uk-UA',{timeZone:'Europe/Kyiv',dateStyle:'short',timeStyle:'short'})}</p>}
 {b.owner?<a className="underline" href={'/admin?order='+b.owner+'&do=details'}>Відкрити замовлення для завершення або скасування →</a>:<div className="kg-actions"><button disabled={busy} style={{background:'#387044',color:'white'}} onClick={()=>act()}>{b.status==='В наявності'?'Зарезервувати':'Повернути на вітрину'}</button><button disabled={busy} onClick={()=>{if(confirm('Букет продано? Фото буде видалено через 7 днів.')){const data=new FormData();data.set('status','Продано');void send(data,b)}}}>Продано</button><button disabled={busy} style={{background:'#b53835',color:'white'}} onClick={()=>act(true)}>Видалити</button></div>}</article>})}</div></>:<p>Завантаження…</p>}</main>
}
