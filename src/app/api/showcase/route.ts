import {createHash,randomUUID} from 'node:crypto';
import {isAdmin} from './auth';
import {shelfDocument,withFirestoreIdentity} from './storage';
import {states} from '../../shelf';

async function media(id:string,file?:File){
  const {CLOUDINARY_CLOUD_NAME:cloud,CLOUDINARY_API_KEY:key,CLOUDINARY_API_SECRET:secret}=process.env;
  if(!cloud||!key||!secret) throw Error('Missing configuration');
  const fields={public_id:'kvitka/'+id,timestamp:String(Math.floor(Date.now()/1000))};
  const signature=createHash('sha256').update('public_id='+fields.public_id+'&timestamp='+fields.timestamp+secret).digest('hex');
  const body=new FormData();
  for(const [k,v] of Object.entries({...fields,signature,api_key:key})) body.set(k,v);
  if(file) body.set('file',file);
  const res=await fetch('https://api.cloudinary.com/v1_1/'+cloud+'/image/'+(file?'upload':'destroy'),{method:'POST',body});
  const data=await res.json();
  if(!res.ok || (file ? !data.secure_url : !['ok','not found'].includes(data.result))) throw Error('Media error');
  return data.secure_url as string;
}
const fail=(status:number)=>Response.json({error:true},{status});
export async function GET(req:Request){
  const cleanup=new URL(req.url).searchParams.has('cleanup');
  if(cleanup && (!process.env.CRON_SECRET || req.headers.get('authorization')!=='Bearer '+process.env.CRON_SECRET)) return fail(403);
  const admin=new URL(req.url).searchParams.has('admin');
  if(admin&&!isAdmin(req)) return fail(403);
  return withFirestoreIdentity(req,async()=>{
    const {items}=await shelfDocument();
    if(cleanup){
      for(const b of items.filter(b=>b.status==='Продано'&&Date.now()-b.changed>=604800000)){
        const fresh=await shelfDocument();
        if(!fresh.items.some(x=>x.id===b.id&&x.changed===b.changed&&x.status==='Продано')) continue;
        if(!await fresh.save(fresh.items.map(x=>x.id===b.id?{...x,status:'deleting'}:x))) return fail(409);
      }
      const pending=await shelfDocument();
      const deleted=pending.items.filter(x=>x.status==='deleting');
      for(const b of deleted) await media(b.id);
      if(deleted.length&&!await pending.save(pending.items.filter(x=>x.status!=='deleting'))) return fail(409);
      return Response.json({removed:deleted.length});
    }
    return Response.json(items.filter(b=>admin?b.status!=='deleting':b.status===states[0]).sort((a,b)=>b.created-a.created),
      {headers:{'Cache-Control':'private, no-store'}});
  });
}
export async function POST(req:Request){
  if(!isAdmin(req)||req.headers.get('x-showcase')!=='1') return fail(403);
  return withFirestoreIdentity(req,async()=>{
    const form=await req.formData();
    const {items,save}=await shelfDocument();
    const id=form.get('id');
    const now=Date.now();
    if(id){
      const b=items.find(x=>x.id===id);
      const status=String(form.get('status'));
      if(!b||b.status==='deleting'||!states.includes(status)||b.changed!==Number(form.get('changed'))) return fail(409);
      b.status=status;
      b.changed=now;
    }else{
      const price=Number(form.get('price'));
      const description=String(form.get('description')||'').trim();
      const file=form.get('photo');
      if(items.length>=500||!Number.isInteger(price)||price<1||price>999999||description.length>160||
        !(file instanceof File)||file.size>2000000||Buffer.from(await file.slice(0,3).arrayBuffer()).toString('hex')!=='ffd8ff') return fail(400);
      const uid=randomUUID();
      const photo=await media(uid,file);
      items.unshift({id:uid,photo,price,description,status:form.get('hidden')==='on'?states[3]:states[0],created:now,changed:now});
    }
    if(!await save(items)){
      if(!id) await media(items[0].id);
      return fail(409);
    }
    return Response.json({ok:true});
  });
}
