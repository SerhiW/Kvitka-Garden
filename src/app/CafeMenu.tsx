'use client'
import {useRef,useState} from 'react'

const pages = [
 {title:'Кава',rows:[['Еспресо','55'],['Допіо','65'],['Американо','55'],['Капучино','80 / 95'],['Лате','80 / 95'],['Флет вайт','90'],['Лате з вершками Баунті','125']]},
 {title:'Чай і матча',rows:[['Чай у заварнику','85'],['Вітамінний · обліпиха й м’ята','85 / 120'],['Вітамінний · смородина й апельсин','85 / 120'],['Вітамінний · малина й цитрус','85 / 125'],['Карпатський чай','95'],['Матча','95 / 120'],['Фісташкова матча','130']]},
 {title:'Какао й напої',rows:[['Какао солодке','85 / 105'],['Какао натуральне без цукру','95 / 115'],['Дитяче какао з маршмелоу','115'],['Вершки до какао','+30'],['Ванільний коктейль','95'],['Банановий коктейль','115'],['Апельсиновий фреш','120']]},
 {title:'Круасани',rows:[['Класичний','70'],['З шинкою та сиром','155'],['З шоколадом','105'],['З шоколадом та бананом','120']]},
 {title:'Додатки',rows:[['Молоко','+20'],['Безлактозне молоко','+20'],['Сироп','+20'],['Альтернативне молоко','+25'],['Дитяче молоко','45']]}
]
export default function CafeMenu(){
 const rail=useRef<HTMLDivElement>(null)
 const [index,setIndex]=useState(0)
 function go(n:number){
  const el=rail.current
  if(el) el.scrollTo({left:((n+pages.length)%pages.length)*el.clientWidth})
 }
 return <div className="priceBook">
 <div className="bookControls">
 <button type="button" aria-label="Попередня категорія" onClick={()=>go(index-1)}>←</button>
 <span aria-live="polite">{pages[index].title}</span>
 <button type="button" aria-label="Наступна категорія" onClick={()=>go(index+1)}>→</button>
 </div>
 <div className="bookRail" ref={rail} tabIndex={0} aria-label="Категорії меню, ціни у гривнях" role="region"
 onScroll={e=>{const el=e.currentTarget;if(el.clientWidth)setIndex(Math.max(0,Math.min(pages.length-1,Math.round(el.scrollLeft/el.clientWidth))))}}
 onKeyDown={e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();go(index+(e.key==='ArrowRight'?1:-1))}}}>
 {pages.map(page=><dl key={page.title} aria-label={page.title}>{page.rows.map(([name,price])=><div key={name}><dt>{name}</dt><dd>{price}</dd></div>)}</dl>)}
 </div>
 <div className="bookFoot"><small>Ціни у грн</small><div>{pages.map((page,i)=><button type="button" key={page.title} title={page.title} aria-label={page.title} aria-current={i===index?'true':undefined} onClick={()=>go(i)}/>)}</div></div>
 </div>
}
