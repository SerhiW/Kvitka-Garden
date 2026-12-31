import {flowerCopy} from './flowers';
import Papa from 'papaparse';
import {cache} from 'react';

export const origin='https://www.kvitka.lviv.ua';
const source=process.env.KVITKA_ORIGIN||'https://orders.kvitka.lviv.ua';
type Ready={id:string;photo:string;gallery?:Record<string,string>;price:number;description:string;status?:string};
type Sample={description?:string;id:string;name:string;image:string;price:string};
export type Flower={id:string;name:string;image:string;price:number;description:string;item?:Ready};
export const link=(id:string)=>origin+'/bukety-v-naiavnosti?buket='+encodeURIComponent(id);
const valid=(id:string)=>/^[a-zA-Z0-9_-]{1,64}$/.test(id);
async function read(url:string,seconds:number){
 const response=await fetch(url,{next:{revalidate:seconds},signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('Catalog unavailable');
 return response;
}
export const stock=cache(async(fresh=false):Promise<Flower[]>=>{
 const rows:Ready[]=await (await read(source+'/api/showcase',fresh?0:60)).json();
 return rows.filter(b=>valid(b.id)&&(!b.status||b.status==='В наявності')&&b.price>0&&Number.isFinite(b.price)&&/^https:\/\//.test(b.photo)&&!/^коробка з десертами/i.test(b.description?.trim()||'')).map(item=>{
 const copy=flowerCopy(item.photo);
 const text=item.description?.trim()||'';
 return {id:'v-'+item.id,name:copy?.title||(text.split(/[.\n]/)[0]?.slice(0,85)||'Авторський букет від Kvitka.garden'),
 description:text||copy?.description||'Букет на фото вже готовий і доступний для замовлення. Доставимо у Винники, Лисиничі, Підбірці та Львів. Самовивіз із кав’ярні-квіткарні за адресою Тракт Глинянський, 1Е.',
 image:item.photo,price:item.price,item};
 });
});
export const samples=cache(async():Promise<Flower[]>=>{
 const rows:Sample[]=process.env.KVITKA_ORIGIN ? await (await read(source+'/api/catalog',600)).json()
 : Papa.parse<Sample>(await (await read(SHEET,600)).text(),{header:true,skipEmptyLines:true}).data;
 return rows.filter(b=>b.id&&valid(b.id)&&b.name&&/^https:\/\//.test(b.image)).map(b=>{
 const image=b.image.replace(/^https:\/\/drive\.google\.com\/file\/d\/([\w-]+).*/,'https://lh3.googleusercontent.com/d/$1');
 const copy=flowerCopy(image);
 return {id:'s-'+b.id,name:copy?.title||b.name.trim(),image,
 price:Number(String(b.price).replace(/\D/g,'')),description:b.description?.trim()||copy?.description||'Зберемо схожий букет на замовлення. Склад і вартість узгодимо з вами залежно від сезону та наявності квітів.'};});
});
export const lookup=cache(async(id:string)=>{
 if(typeof id!=='string'||!valid(id)||!/^([vs])-/.test(id))return;
 if(id.startsWith('s-'))return (await samples()).find(f=>f.id===id);
 const cached=(await stock()).find(f=>f.id===id);
 // The live Merchant feed may already contain a newly listed bouquet.
 return cached??(await stock(true)).find(f=>f.id===id);
});
const xml=(s:string)=>s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function feed(rows:Flower[]){
 return '<?xml version="1.0" encoding="UTF-8"?><rss xmlns:g="http://base.google.com/ns/1.0" version="2.0"><channel><title>Kvitka.garden</title><link>'+origin+'</link><description>Букети в наявності</description>'+
 rows.map(f=>'<item>'+Object.entries({id:f.id,title:f.name,description:f.description.slice(0,5000),link:link(f.id),image_link:f.image,price:f.price.toFixed(2)+' UAH',availability:'in_stock',condition:'new',brand:'Kvitka.garden',identifier_exists:'no',product_type:'Квіти > Букети'}).map(([k,v])=>'<g:'+k+'>'+xml(v)+'</g:'+k+'>').join('')+'</item>').join('')+'</channel></rss>';
}
const SHEET = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQcGPGOtmlRgyVajZgGY_SWey4H-HCs_qQ47g54R58IoqubAwgdAryVO0d-ztov_ZlgePbk7ZNejleq/pub?output=csv";
