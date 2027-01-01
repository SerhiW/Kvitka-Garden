import './cafe.css'
const base='https://www.kvitka.lviv.ua'
const route='https://maps.app.goo.gl/KiLECHBoyt9Ef3bs6'
const shelf=base+'/bukety-v-naiavnosti'
const title='Kvitka coffee & flowers — кав’ярня-квіткарня на Тракті Глинянському'
const description='Кава, сирники, десерти та готові букети на Тракті Глинянському, 1Е. Подивіться меню, оберіть квіти для самовивозу та прокладіть маршрут.'
const url=base+'/kaviarnia-kvitkarnia'
const images=[base+'/cafe-11.webp']
export const metadata={title:{absolute:title},description,alternates:{canonical:url},openGraph:{title,description,url,images,locale:'uk_UA',type:'website'},twitter:{card:'summary_large_image',title,description,images}}
const schema={'@context':'https://schema.org','@type':'CafeOrCoffeeShop',name:'Kvitka coffee & flowers',url,description,image:images,telephone:'+380989238294',address:{'@type':'PostalAddress',addressCountry:'UA',addressRegion:'Львівська область',streetAddress:'Тракт Глинянський, 1Е'},hasMap:route,servesCuisine:'Кава та десерти',sameAs:['https://www.instagram.com/kvitka.coffee/']}
export default function Cafe(){
 return <div className="coffeePage">
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema)}}/>
 <header><a href={base}>Kvitka.garden</a><nav><a href="#menu">Меню</a><a href={shelf}>Букети</a><a href="#visit">Контакти</a></nav></header>
 <main>
 <section className="coffeeHero">
 <img fetchPriority="high" src="/cafe-11.webp" alt="Столик на двох біля оливкової лави та полиці з рослинами"/>
 <div><small>Кав’ярня-квіткарня</small>
 <h1>Kvitka <br/><i>coffee &amp; flowers</i></h1>
 <p>Кава. Квіти. Час для себе.</p>
 <address>Тракт Глинянський, 1Е<br/><a href={route}>Графік на сьогодні</a></address>
 <div className="coffeeActions"><a href={route}>Прокласти маршрут ↗</a><a href="#menu">До меню ↓</a></div>
 </div></section>
 <section id="menu"><div><small>За столиком або з собою</small><h2>Кава й сніданки</h2>
 <p>Сирники до капучино, шоколадні млинці до чаю. Залишайтеся за столиком або беріть каву з собою.</p></div>
 <div>{[['Кава','Еспресо, допіо, американо, капучино, лате, флет-вайт і раф.'],['Чай і какао','Чорний та зелений чай, обліпиховий чай, класичне какао й какао з вершками.'],['Сніданки та десерти','Солодкі та солоні сирники, млинці з яблуком і корицею, шоколадні млинці з сиром та бананом.']].map(([name,items])=><details key={name}><summary>{name}</summary><p>{items}</p><div className="menuShots">{name==='Кава'?<><img loading="lazy" decoding="async" src="/cafe-5.webp" alt="Десерт і кава поруч із ноутбуком"/><img loading="lazy" decoding="async" src="/cafe-12.webp" alt="Еспресо й троянди на сонячному столику"/></>:name==='Чай і какао'?<><img loading="lazy" decoding="async" src="/cafe-0.webp" alt="Біла троянда на столі у вечірній кав’ярні"/><img loading="lazy" decoding="async" src="/cafe-8.webp" alt="Десерти у вітрині кав’ярні"/></>:<><img loading="lazy" decoding="async" src="/cafe-1.webp" alt="Тарталетки з горіхами"/><img loading="lazy" decoding="async" src="/cafe-7.webp" alt="Тістечка з кремом та свіжими ягодами"/><img loading="lazy" decoding="async" src="/cafe-3.webp" alt="Випічка з кунжутом"/><img loading="lazy" decoding="async" src="/cafe-6.webp" alt="Десерт біля вази з червоними квітами"/></>}</div></details>)}</div></section>
 <div className="coffeeTriptych"><img loading="lazy" decoding="async" src="/cafe-2.webp" alt="Кава з молочною пінкою та жовті троянди"/><img loading="lazy" decoding="async" src="/cafe-9.webp" alt="Білі тістечка у формі серця з ягодами"/><img loading="lazy" decoding="async" src="/cafe-4.webp" alt="Бариста подає каву біля стійки"/></div>
 <section className="coffeeRoses"><img loading="lazy" src="/20fc.webp" alt="Букет кремових троянд у руках флористки"/><div>
 <small>Квіти в кав’ярні</small><h2>Зайти на каву.<br/><i>Вийти з букетом.</i></h2>
 <p>Виберіть готовий букет у кав’ярні або замовте онлайн і заберіть, коли зайдете на каву.</p>
 <a href={shelf}>Готові букети й ціни ↗</a></div></section>
 <section className="coffeeFarm"><div><small>Підбірці · Львівщина</small><h2>Наші теплиці</h2><p>У сезон ми привозимо до кав’ярні троянди, які вирощуємо у власних теплицях у Підбірцях.</p></div><img loading="lazy" decoding="async" src="/cafe-10.webp" alt="Рожева троянда на столику біля вікна"/></section>
 <section className="cafeFeed" id="instagram" aria-labelledby="igheading"><div><h2 id="igheading">Кав’ярня в Instagram</h2><a href={schema.sameAs[0]} target="_blank" rel="noopener noreferrer">@kvitka.coffee ↗</a></div><ul><li><a href="https://www.instagram.com/kvitka.coffee/reel/DeTamkiNWZ5/" target="_blank" rel="noopener noreferrer"><img src="/DeTamkiNWZ5.webp" alt="Кавомашина в теплому світлі барної стійки" loading="lazy" decoding="async"/></a></li>
<li><a href="https://www.instagram.com/kvitka.coffee/p/DfwbvAtjcD1/" target="_blank" rel="noopener noreferrer"><img src="/DfwbvAtjcD1.webp" alt="Червоні троянди з атласною стрічкою" loading="lazy" decoding="async"/></a></li>
<li><a href="https://www.instagram.com/kvitka.coffee/reel/DhGMtDttixY/" target="_blank" rel="noopener noreferrer"><img src="/DhGMtDttixY.webp" alt="Лате з вершками та шоколадним печивом" loading="lazy" decoding="async"/></a></li>
<li><a href="https://www.instagram.com/kvitka.coffee/p/DgHdLK7N-WI/" target="_blank" rel="noopener noreferrer"><img src="/DgHdLK7N-WI.webp" alt="Шоколадні десерти у формі подарунків" loading="lazy" decoding="async"/></a></li>
<li><a href="https://www.instagram.com/kvitka.garden/reel/Dd-x5bUiBak/" target="_blank" rel="noopener noreferrer"><img src="/Dd-x5bUiBak.webp" alt="Столик біля вікна в кав’ярні" loading="lazy" decoding="async"/></a></li>
<li><a href="https://www.instagram.com/kvitka.coffee/p/DfByuOUNtYy/" target="_blank" rel="noopener noreferrer"><img src="/DfByuOUNtYy.webp" alt="Капучино з малюнком на пінці серед осінніх квітів" loading="lazy" decoding="async"/></a></li></ul></section>
 </main><footer id="visit"><div><small>Kvitka coffee &amp; flowers</small><h2>Завітайте до нас</h2></div><div><a href={route}>Тракт Глинянський, 1Е ↗</a><a href="tel:+380989238294">+380 98 923 82 94</a><a href={schema.sameAs[0]}>@kvitka.coffee ↗</a></div></footer></div>
}
