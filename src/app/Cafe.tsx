import './cafe.css'
const base='https://www.kvitka.lviv.ua'
const route='https://maps.app.goo.gl/KiLECHBoyt9Ef3bs6'
const shelf=base+'/bukety-v-naiavnosti'
const title='Kvitka coffee & flowers — кав’ярня-квіткарня на Тракті Глинянському'
const description='Маленька сімейна кав’ярня-квіткарня на Тракті Глинянському, 1Е. Свіжа кава, коробки з десертами й букети з троянд із власних теплиць. Поруч безкоштовне паркування.'
const url=base+'/kaviarnia-kvitkarnia'
const images=[base+'/cafe-11.webp']
export const metadata={title:{absolute:title},description,alternates:{canonical:url},openGraph:{title,description,url,images,locale:'uk_UA',type:'website'},twitter:{card:'summary_large_image',title,description,images}}
const schema={'@context':'https://schema.org','@type':'CafeOrCoffeeShop',name:'Kvitka coffee & flowers',url,description,image:images,telephone:'+380989238294',address:{'@type':'PostalAddress',addressCountry:'UA',addressRegion:'Львівська область',streetAddress:'Тракт Глинянський, 1Е'},hasMap:route,servesCuisine:'Кава та десерти',sameAs:['https://www.instagram.com/kvitka.coffee/']}
export default function Cafe(){
 return <div className="coffeePage">
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema)}}/>
 <header><a href={base} aria-label="Kvitka.garden — на головну"><img width="64" height="64" src="/coffee-logo.png" alt="Kvitka coffee & flowers"/></a><nav><a href={shelf}>Букети</a><a href="#visit">Контакти</a></nav></header>
 <main>
 <section className="coffeeHero">
 <img fetchPriority="high" src="/cafe-11.webp" alt="Столик на двох біля оливкової лави та полиці з рослинами"/>
 <div><small>Маленька сімейна кав’ярня-квіткарня</small>
 <h1>Kvitka <br/><i>coffee &amp; flowers</i></h1>
 <p>Свіжа кава, десерти й букети з троянд із наших власних теплиць.</p>
 <address>Тракт Глинянський, 1Е<br/><a href={route}>Графік на сьогодні</a></address>
 <div className="coffeeActions"><a href={route}>Прокласти маршрут ↗</a><a href="#instagram">Instagram ↓</a></div>
 </div></section>
 <section className="reasons"><h2>Сюди приходять, <i>щоб…</i></h2>
<div className="moments">{[
 ['takeaway-cups-gnome','Випити ранкову каву біля дому','Забігайте дорогою на роботу. Приготуємо улюблену каву з собою.'],
 ['kid-cocoa-chair','Прийти з дитиною','Для малечі є дитячий куточок і какао без цукру. Для вас — час на каву.'],
 ['laptop-coffee-table','Попрацювати з ноутбуком','Знайдіть затишний столик, під’єднайтеся до Wi-Fi й працюйте за чашкою кави.'],
 ['guest-bouquet-coffee','Обрати букет','Поки готуємо каву, придивіться до квітів на вітрині. Допоможемо з вибором.']
 ].map(([photo,name,text])=><article key={photo}><img loading="lazy" src={'/'+photo+'-600.webp'} alt=""/><h3>{name}</h3><p>{text}</p></article>)}</div></section>
 <section className="coffeeRoses"><img loading="lazy" src="/20fc.webp" alt="Букет кремових троянд у руках флористки"/><div>
 <small>Квіти в кав’ярні</small><h2>Зайти на каву.<br/><i>Вийти з букетом.</i></h2>
 <p>Виберіть готовий букет у кав’ярні або замовте онлайн і заберіть, коли зайдете на каву.</p>
 <a href={shelf}>Готові букети й ціни ↗</a></div></section>
 <section className="cafeNotes">
 <div><h2>Коробки з десертами</h2><p>Для себе, на подарунок або до букета. Наповнення щоразу свіже.</p></div>
 <div><h2>Безкоштовне паркування</h2><p>Поруч є паркувальний майданчик — заїхати на каву зручно.</p></div>
 </section>
 <section className="cafeFeed" id="instagram" aria-labelledby="igheading"><div><h2 id="igheading">Кав’ярня в Instagram</h2><a href={schema.sameAs[0]} target="_blank" rel="noopener noreferrer">@kvitka.coffee ↗</a></div><ul><li><a href="https://www.instagram.com/kvitka.coffee/reel/DeTamkiNWZ5/" target="_blank" rel="noopener noreferrer"><img src="/DeTamkiNWZ5.webp" alt="Кавомашина в теплому світлі барної стійки" loading="lazy" decoding="async"/></a></li>
<li><a href="https://www.instagram.com/kvitka.coffee/p/DfwbvAtjcD1/" target="_blank" rel="noopener noreferrer"><img src="/DfwbvAtjcD1.webp" alt="Червоні троянди з атласною стрічкою" loading="lazy" decoding="async"/></a></li>
<li><a href="https://www.instagram.com/kvitka.coffee/reel/DhGMtDttixY/" target="_blank" rel="noopener noreferrer"><img src="/DhGMtDttixY.webp" alt="Лате з вершками та шоколадним печивом" loading="lazy" decoding="async"/></a></li>
<li><a href="https://www.instagram.com/kvitka.coffee/p/DgHdLK7N-WI/" target="_blank" rel="noopener noreferrer"><img src="/DgHdLK7N-WI.webp" alt="Шоколадні десерти у формі подарунків" loading="lazy" decoding="async"/></a></li>
<li><a href="https://www.instagram.com/kvitka.garden/reel/Dd-x5bUiBak/" target="_blank" rel="noopener noreferrer"><img src="/Dd-x5bUiBak.webp" alt="Столик біля вікна в кав’ярні" loading="lazy" decoding="async"/></a></li>
<li><a href="https://www.instagram.com/kvitka.coffee/p/DfByuOUNtYy/" target="_blank" rel="noopener noreferrer"><img src="/DfByuOUNtYy.webp" alt="Капучино з малюнком на пінці серед осінніх квітів" loading="lazy" decoding="async"/></a></li></ul></section>
 </main><footer id="visit"><div><small>Kvitka coffee &amp; flowers</small><h2>Завітайте до нас</h2></div><div><a href={route}>Тракт Глинянський, 1Е ↗</a><a href="tel:+380989238294">+380 98 923 82 94</a><a href={schema.sameAs[0]}>@kvitka.coffee ↗</a></div></footer></div>
}
