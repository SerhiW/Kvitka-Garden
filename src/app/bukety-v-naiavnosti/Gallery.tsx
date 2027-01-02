'use client';
import {useState} from 'react';
export default function Gallery({photos,name}:{photos:string[];name:string}){
 const [selected,set]=useState(0);
 const original=photos[selected]||photos[0];
 const resized=/^https:\/\/lh3\.googleusercontent\.com\/d\/[\w-]+$/.test(original)?original+"=w800":original;
 return <div className="min-w-0">
   {/* eslint-disable-next-line @next/next/no-img-element */}
   <img className="w-full h-[42svh] md:h-[58svh] object-contain bg-[#f0ede6] rounded-3xl" fetchPriority="high" src={resized} onError={e=>{if(e.currentTarget.getAttribute("src")!==original)e.currentTarget.src=original}} alt={name}/>
   {photos.length>1&&<div className="flex gap-2 overflow-x-auto p-1 mt-2">{photos.map((src,i)=>
    <button type="button" key={src} onClick={()=>set(i)} aria-pressed={i===selected} aria-label={'Фото '+(i+1)} className="shrink-0 rounded-xl aria-pressed:ring-2 ring-[#556b2f]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="size-16 object-cover rounded-xl" loading="lazy" src={src} alt=""/>
    </button>)}</div>}
 </div>
}
