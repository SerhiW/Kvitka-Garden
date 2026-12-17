'use client';
import {useState,useEffect,useCallback} from 'react';
import {states,type Bouquet} from './shelf';

async function compress(file:File){
  const image=await createImageBitmap(file);
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,1440/Math.max(image.width,image.height));
  canvas.width=Math.round(image.width*scale);
  canvas.height=Math.round(image.height*scale);
  canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height);
  image.close();
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(),'image/jpeg',0.82));
}

export default function Showcase({admin=false,compact=false}){
  const [items,setItems]=useState<Bouquet[]>();
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const load=useCallback(async()=>{
    const response=await fetch('/api/showcase'+(admin?'?admin=1':''));
    if(!response.ok) throw Error();
    setItems(await response.json());
  },[admin]);
  useEffect(()=>{
    const refresh=()=>{load().catch(()=>setMessage('Не вдалося оновити вітрину. Спробуйте пізніше.'))};
    refresh();
    window.addEventListener('focus',refresh);
    return ()=>window.removeEventListener('focus',refresh);
  },[load]);
  async function submit(body:FormData,form?:HTMLFormElement){
    setBusy(true);
    setMessage('');
    try{
      const file=body.get('photo');
      if(file instanceof File) body.set('photo',await compress(file),'bouquet.jpg');
      const response=await fetch('/api/showcase',{method:'POST',headers:{'x-showcase':'1'},body});
      if(response.ok) {form?.reset();setMessage('Збережено');}
      else setMessage(response.status===409?'Дані змінилися. Перевірте статус.':'Не збережено. Перевірте доступ і дані.');
      await load();
    }catch{setMessage('Перевірте з’єднання та оновіть сторінку перед повторною спробою.');}
    finally{setBusy(false);}
  }
  if(compact&&!items?.length) return null;
  const action='inline-block rounded-full bg-[#384630] px-5 py-3 text-white';
  return <section className="mx-auto max-w-5xl px-4 py-8 text-[#384630]">
    {compact&&<h2 className="mb-6 text-center font-serif text-3xl">Букети в наявності</h2>}
    {admin&&<form className="grid gap-3 mb-6" onSubmit={event=>{
      event.preventDefault();
      void submit(new FormData(event.currentTarget),event.currentTarget);
    }}>
      <label>Фото букета<input required type="file" accept="image/*" name="photo"/></label>
      <label>Ціна, грн<input required type="number" inputMode="numeric" min="1" max="999999" name="price"/></label>
      <label>Короткий опис (за бажанням)<input maxLength={160} name="description"/></label>
      <label className="ko-check"><input type="checkbox" name="hidden"/> Спершу зберегти прихованим</label>
      <button disabled={busy}>{busy?'Зберігаємо…':'Додати на вітрину'}</button>
      <small>Фото проданих букетів видаляються через 7 днів.</small>
    </form>}
    <p role="status">{message||(!items?'Завантаження…':items.length===0?'На вітрині поки немає букетів.':'')}</p>
    <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3">
      {items?.slice(0,compact?3:undefined).map(b=>{
        const code=b.id.slice(0,8).toUpperCase();
        const label='Вітрина №'+code+' • '+b.price+' грн '+b.description;
        return <article key={b.id} className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img loading="lazy" className="aspect-[4/5] w-full rounded-2xl object-cover" src={b.photo} alt={b.description||'Букет №'+code}/>
          <p className="text-xl">{b.price} грн <small className="text-sm opacity-70">№{code}</small></p>
          <p className="break-words">{b.description}</p>
          {admin?<select aria-label={'Статус №'+code} disabled={busy} value={b.status} onChange={e=>{
            const data=new FormData();
            data.set('id',b.id);data.set('changed',String(b.changed));data.set('status',e.target.value);
            void submit(data);
          }}>{states.map(s=><option key={s}>{s}</option>)}</select>:
          <a className={action} href={'https://orders.kvitka.lviv.ua/order?bouquet='+encodeURIComponent(label)}>Замовити цей букет</a>}
        </article>;
      })}
    </div>
    {compact&&<a className="mt-6 block text-center underline" href="/bukety-v-naiavnosti">Усі букети в наявності →</a>}
  </section>;
}
