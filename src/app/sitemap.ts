import type {MetadataRoute} from 'next';
import {origin,stock,samples,link} from './garden';
export const dynamic='force-dynamic';
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const results=await Promise.allSettled([stock(true),samples()]);
 return [{url:origin,changeFrequency:'daily',priority:1},{url:origin+'/dostavka-kvitiv-vynnyky'},{url:origin+'/bukety-v-naiavnosti'},{url:origin+'/kaviarnia-kvitkarnia'},{url:origin+'/troiandy-vid-vyrobnyka',images:[origin+'/farm/greenhouse.webp']},
 ...results.flatMap(r=>r.status==='fulfilled'?r.value.map(f=>({url:link(f.id),images:[f.image]})):[])];
}
