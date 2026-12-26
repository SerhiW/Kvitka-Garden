import { randomUUID } from 'node:crypto';

const fail=(error:string,status=400)=>Response.json({error},{status});
export async function POST(request:Request){
  try{
    const raw=await request.text();
    if(raw.length>12000)return fail('Забагато тексту в запиті.');
    const body=JSON.parse(raw);
    const text=(v:unknown)=>typeof v==='string'?v.trim():'';
    const name=text(body.name),phone=text(body.phone),address=text(body.address),comment=text(body.comment);
    const bouquet=text(body.bouquet);
    if(!name||!/^\+?[\d ()-]{7,30}$/.test(phone)||phone.replace(/\D/g,'').length<7)
      return fail('Вкажіть ім’я та коректний номер телефону.');
    if(name.length>100||address.length>452||comment.length>500||bouquet.length>290)
      return fail('Скоротіть текст запиту.');
    const id=body.id??randomUUID();
    const method=body.method??(address.startsWith('Самовивіз')?'pickup':'delivery');
    if(!['delivery','pickup'].includes(method))return fail('Оберіть спосіб отримання.');
    const details={name,phone,method,address:method==='delivery'?address:'',comment,
      bouquet:'Запит · '+(bouquet||'Підібрати мені букет'),budgetMin:body.budgetMin,budgetMax:body.budgetMax};
    const response=await fetch('https://orders.kvitka.lviv.ua'+'/api/flower-orders',{
      method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(25000),
      headers:{'Content-Type':'application/json','x-kvitka-request':'1'},
      body:JSON.stringify({action:'submit',id,channel:'website',details})
    });
    const data=await response.json().catch(()=>null);
    if(response.ok&&data?.success===true)return Response.json({success:true});
    if(response.status===400)return fail('Перевірте дані запиту.');
  }catch(e){if(e instanceof SyntaxError)return fail('Не вдалося прочитати дані. Спробуйте ще раз.');}
  return fail('Не вдалося підтвердити збереження. Спробуйте ще раз.',503);
}
