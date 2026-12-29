import {recordViews,clearOrderPhotos,expireStock,withFirestoreIdentity as runStock} from '../flower-orders/firestore';
import {createHash,randomUUID} from 'node:crypto';
import {isAdmin} from './auth';
import {queuedRemovals,queueRemoval,finishRemoval,shelfDocument,withFirestoreIdentity} from './storage';
import {states} from '../../shelf';

async function media(id:string,file?:File){
  const cloud=process.env.CLOUDINARY_CLOUD_NAME?.trim(),key=process.env.CLOUDINARY_API_KEY?.trim(),secret=process.env.CLOUDINARY_API_SECRET?.trim();
  if(!cloud||!key||!secret) throw Error('Missing configuration');
  const fields={...(file?{asset_folder:'kvitka'}:{}),public_id:'kvitka/'+id,timestamp:String(Math.floor(Date.now()/1000))};
  const signature=createHash('sha256').update((file?'asset_folder=kvitka&':'')+'public_id='+fields.public_id+'&timestamp='+fields.timestamp+secret).digest('hex');
  const body=new FormData();
  for(const [k,v] of Object.entries({...fields,signature,api_key:key})) body.set(k,v);
  if(file) body.set('file',file);
  const res=await fetch('https://api.cloudinary.com/v1_1/'+cloud+'/image/'+(file?'upload':'destroy'),{method:'POST',body,signal:AbortSignal.timeout(file?20000:6000)});
  const data=await res.json();
  if(!res.ok || (file ? !data.secure_url : !['ok','not found'].includes(data.result))) {const reason=String(data.error?.message||'');throw Error('Cloudinary '+res.status+' '+(/missing permissions/i.test(reason)?'permissions':/signature/i.test(reason)?'signature':/api.key/i.test(reason)?'key':/cloud.name/i.test(reason)?'cloud':/preset/i.test(reason)?'preset':'upload'))}
  return data.secure_url as string;
}
async function destroy(keys:string[]){
  const results=await Promise.allSettled(keys.map(key=>media(key)));
  return keys.filter((_,i)=>results[i].status==='rejected');
}
async function discardUploads(keys:string[]){
  const failed=await destroy(keys);
  if(failed.length)await queueRemoval(randomUUID(),failed);
}
async function drain(job:{id:string;keys:string[]}){
  if((await destroy(job.keys)).length)return false;
  return finishRemoval(job.id);
}
type Managed=import('../../shelf').Bouquet & {owner?:string;reservedAt?:number;soldAt?:number};
type Item={publishedAt?:number;visibleSince?:number;exposedMs?:number}&import('../../shelf').Bouquet & {gallery?:Record<string,string>};
function images(b:Item){return b.gallery||{[b.id]:b.photo}}
const fail=(status:number)=>Response.json({error:true},{status});
export async function GET(req:Request){
  const cleanup=new URL(req.url).searchParams.has('cleanup');
  if(cleanup && createHash('sha256').update((req.headers.get('authorization')||'').replace(/^Bearer /,'')).digest('hex')!=='7e329c3625a11e86a70d1f29ca421c27a3cddab8e5bd1162d54df21023f6dd23')return fail(403);
  const admin=new URL(req.url).searchParams.has('admin');
  if(admin&&!isAdmin(req)) return fail(403);
  return withFirestoreIdentity(req,async()=>{
    let {items}=await shelfDocument();
    if(items.some((b:Managed)=>b.status==='Резерв'&&Date.now()-(b.reservedAt??b.changed)>=432000000)){
      await runStock(req,expireStock);items=(await shelfDocument()).items;
    }
    if(cleanup){
      const until=Date.now()+34000;
      const photosRemoved=await runStock(req,()=>clearOrderPhotos()).catch(()=>-1);
      const batch=await shelfDocument();
      const expired=batch.items.filter(x=>x.status==='Продано'&&Date.now()-x.changed>=604800000);
      for(const b of expired)b.status='deleting';
      if(expired.length&&!await batch.save(batch.items))return fail(409);
      const pending=await shelfDocument();
      const live=new Set(pending.items.filter(b=>b.status!=='deleting').flatMap(b=>Object.keys(images(b))));
      const cleared=new Set<string>();
      let failed=photosRemoved<0?1:0;
      for(const job of await queuedRemovals()){
        if(Date.now()>until)break;
        if(job.keys.some(k=>live.has(k))||!await drain(job).catch(()=>false))failed++;
      }
      for(const b of pending.items.filter(x=>x.status==='deleting')){
        if(Date.now()>until)break;
        const keys=Object.keys(images(b));
        if(keys.some(k=>live.has(k))||(await destroy(keys)).length){failed++;continue}
        cleared.add(b.id);
      }
      if(cleared.size&&!await pending.save(pending.items.filter(x=>!cleared.has(x.id))))return fail(409);
      if(failed)console.error('Cloudinary cleanup pending',failed);
      return Response.json({removed:cleared.size,photosRemoved,failed},{status:failed?502:200});
    }
    const visible=items.filter(b=>admin?b.status!=='deleting':b.status===states[0]).sort((a,b)=>b.created-a.created);
    return Response.json(admin?visible:visible.map((b:Item)=>({id:b.id,price:b.price,description:b.description,photo:b.photo,gallery:b.gallery,status:b.status})),
      {headers:{'Cache-Control':'private, no-store'}});
  });
}
export async function POST(req:Request){
  if(new URL(req.url).searchParams.has('views')){
    if(!['https://www.kvitka.lviv.ua','https://kvitka.lviv.ua'].includes(req.headers.get('origin')||''))return fail(403);
    const raw=await req.text();if(raw.length>1600)return fail(400);
    const ids=raw.split(',').filter(id=>/^[a-f0-9-]{36}$/i.test(id)).slice(0,40);
    if(ids.length)await runStock(req,()=>recordViews(ids));
    return new Response(null,{status:204});
  }
  if(!isAdmin(req)||req.headers.get('x-showcase')!=='1')return fail(403);
  return withFirestoreIdentity(req,async()=>{
    const uploads:string[]=[];
    let writing=false;
    try{
      const f=await req.formData(), id=String(f.get('id')||'');
      const {items,save}=await shelfDocument();
      const b:(Item & Managed)|undefined=items.find(x=>x.id===id);
      if(id&&(!b||b.status==='deleting'||b.status==='Продано'||b.changed!==Number(f.get('changed'))))return fail(409);
      const now=Date.now(), action=f.get('action');
      if(action==='removeAvailable'){
        const ids=f.getAll('bouquet'),versions=f.getAll('version');
        if(id||!ids.length||ids.length>items.length||ids.length!==versions.length||new Set(ids).size!==ids.length)return fail(400);
        const byId=new Map(items.map(item=>[item.id,item] as const));
        for(const [i,key] of ids.entries()){
          if(typeof key!=='string'||typeof versions[i]!=='string')return fail(400);
          const item=byId.get(key) as Managed|undefined;
          if(!item||item.status!==states[0]||item.owner||String(item.changed)!==versions[i])return fail(409);
          item.status='deleting';item.changed=now;
        }
        writing=true;
        if(!await save(items))return fail(409);
        return Response.json({ok:true,removed:ids.length});
      }
      if(b?.status==='Резерв'){
        b.reservedAt??=b.changed;
        if(b.owner&&(action==='delete'||f.has('status')))return Response.json({error:'linked'},{status:409});
      }
      const remove:string[]=[];
      if(b&&action==='delete'){
        b.status='deleting';b.changed=now;
      }else if(b&&f.has('status')){
        const status=String(f.get('status'));if(!states.includes(status))return fail(400);
        if(b.status===states[0]&&status!==states[0]){
          b.exposedMs=(b.exposedMs??0)+Math.max(0,now-(b.visibleSince??b.publishedAt??b.created));
          delete b.visibleSince;
        }
        if(b.status===states[1])b.exposedMs??=Math.max(0,(b.reservedAt??b.changed)-(b.publishedAt??b.created));
        if(b.status===states[3]&&!b.publishedAt)b.exposedMs??=0;
        if(status===states[0]&&b.status!==states[0]){
          b.publishedAt??=b.status===states[3]?now:b.created;
          b.visibleSince=now;
        }
        if(status==='Резерв')b.reservedAt??=now;else delete b.reservedAt;
        if(status==='Продано')b.soldAt=now;
        b.status=status;b.changed=now;
      }else{
        const price=Number(f.get('price')),description=String(f.get('description')||'').trim();
        const files=f.getAll('photo').filter((x):x is File=>typeof x!=='string'&&x.size>0);
        const gallery:Record<string,string>=b?{...images(b)}:{};
        for(const k of Object.keys(gallery))if(f.getAll('remove').includes(k)){delete gallery[k];remove.push(k)}
        const total=files.length+Object.keys(gallery).length;
        if(!total||total>6||(!b&&items.length>=450)||price<1||!Number.isInteger(price)||price>999999||description.length>160)return fail(400);
        for(const file of files)if(file.size>650000||Buffer.from(await file.slice(0,3).arrayBuffer()).toString('hex')!=='ffd8ff')return fail(400);
        for(const file of files){const k=randomUUID();uploads.push(k);gallery[k]=await media(k,file)}
        const fields={price,description,changed:now,gallery,photo:Object.values(gallery)[0]};
        if(b)Object.assign(b,fields);else{const item:Item={...fields,id:randomUUID(),created:now,exposedMs:0,...(f.has('hidden')?{}:{publishedAt:now,visibleSince:now}),status:f.has('hidden')?states[3]:states[0]};items.unshift(item)}
      }
      const job=remove.length?{id:randomUUID(),keys:remove}:undefined;
      writing=true;
      if(!await save(items,job)){await discardUploads(uploads);return fail(409)}
      const delayed=job&&!await drain(job).catch(()=>false);
      if(delayed)console.error('Cloudinary removal queued',job.id);
      if(req.headers.get('x-return-stock')==='1' && !items.some((b:Managed)=>b.status==='Резерв'&&Date.now()-(b.reservedAt??b.changed)>=432000000)){
        return Response.json(items.filter(b=>b.status!=='deleting').sort((a,b)=>b.created-a.created),{headers:{'Cache-Control':'private, no-store','X-Cleanup':delayed?'queued':'ok'}});
      }
      return Response.json({ok:true},{headers:{'X-Cleanup':delayed?'queued':'ok'}});
    }catch(e){
      if(!writing)await discardUploads(uploads).catch(()=>console.error('Media cleanup queue unavailable'));
      const reason=e instanceof Error&&/^(Cloudinary \d+ \w+|Missing configuration|Firestore write failed)$/.test(e.message)?e.message:'storage';
      console.error('Showcase',reason);return Response.json({error:reason},{status:502});
    }
  });
}
