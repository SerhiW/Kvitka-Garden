import {createHmac,timingSafeEqual,createHash} from 'node:crypto';
import {claimDirect} from './firestore';

function equal(a:string,b:string){
 const x=Buffer.from(a),y=Buffer.from(b);
 return x.length===y.length&&timingSafeEqual(x,y);
}
const reply=(status:number,body='')=>new Response(body,{status,headers:{'Cache-Control':'no-store','Content-Type':'text/plain'}});
type Event={sender?:{id:string};recipient?:{id:string};timestamp?:number;message?:{mid?:string;text?:string;is_echo?:boolean;is_deleted?:boolean;is_self_reply?:boolean;attachments?:unknown[]}};
type Packet={object?:string;entry?:{id:string;messaging?:Event[]}[]};

export async function direct(request:Request){
 const {IG_VERIFY_TOKEN:verify,IG_APP_SECRET:secret,IG_ACCESS_TOKEN:access,IG_ACCOUNT_ID:account,IG_ENABLED:enabled}=process.env;
 if(!verify)return reply(404);
 if(request.method==='GET'){
  const q=new URL(request.url).searchParams;
  const challenge=q.get('hub.challenge')||'';
  return q.get('hub.mode')==='subscribe'&&equal(verify,q.get('hub.verify_token')||'')&&/^\d{1,128}$/.test(challenge)?reply(200,challenge):reply(403);
 }
 if(!secret||!access||!account||!/^\d+$/.test(account))return reply(503);
 if(Number(request.headers.get('content-length'))>1048576)return reply(413);
 const bytes=Buffer.from(await request.arrayBuffer());
 if(bytes.length>1048576)return reply(413);
 const sig='sha256='+createHmac('sha256',secret).update(bytes).digest('hex');
 if(!equal(sig,request.headers.get('x-hub-signature-256')||''))return reply(403);
 if(enabled!=='true')return reply(200,'OK');
 let data:Packet;
 try{data=JSON.parse(bytes.toString())}catch{return reply(400)}
 if(data?.object!=='instagram'||!Array.isArray(data.entry))return reply(200,'OK');
 const headers={Authorization:'Bearer '+access,'Content-Type':'application/json'};
 const base='https://graph.instagram.com/v24.0/';
 try{
  for(const entry of data.entry){
   if(entry?.id!==account||!Array.isArray(entry.messaging))continue;
   for(const e of entry.messaging as Event[]){
    const id:string|undefined=e?.sender?.id;const m=e?.message;
    if(!id||!/^\d+$/.test(id)||id===account||e.recipient?.id!==account||!m?.mid||m.is_echo||m.is_deleted||m.is_self_reply||m.attachments?.length)continue;
    if(typeof m.text!=='string'||m.text.trim().toLowerCase()!=='замовити')continue;
    if(!e.timestamp||!Number.isFinite(e.timestamp)||Math.abs(Date.now()-e.timestamp)>900000)continue;
    const key=createHash('sha256').update(account+':'+m.mid).digest('hex');
    const profile=await fetch(base+id+'?fields=username',{headers,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(4500)});
    if(!profile.ok)throw Error();
    const {username}=await profile.json();
    if(typeof username!=='string'||!/^[a-zA-Z0-9._]{1,30}$/.test(username))throw Error();
    const url='https://orders.kvitka.lviv.ua/order?source=instagram&ig='+encodeURIComponent(username);
    if(!await claimDirect(key))continue;
    const payload={template_type:'button',text:'Дякуємо, що обрали Kvitka.garden 🌷 Ваш нікнейм уже у формі. Перевірте його та заповніть деталі замовлення.',buttons:[{type:'web_url',url,title:'Оформити замовлення'}]};
    const sent=await fetch(base+account+'/messages',{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(5500),body:JSON.stringify({recipient:{id},message:{attachment:{type:'template',payload}}})});
    if(!sent.ok){console.error('Direct send rejected',sent.status);return reply(502)}
   }
  }
  return reply(200,'OK');
 }catch{console.error('Direct webhook processing failed');return reply(503)}
}
