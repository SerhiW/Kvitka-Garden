'use client';
import {flowerCopy} from './flowers';
import Showcase from './Showcase';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Papa from 'papaparse';

interface Product {
  id: string;
  name: string;
  price: string;
  image: string;
  tag: string;
}

const GOOGLE_SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQcGPGOtmlRgyVajZgGY_SWey4H-HCs_qQ47g54R58IoqubAwgdAryVO0d-ztov_ZlgePbk7ZNejleq/pub?output=csv";
const REAL_MAPS_LINK = "https://maps.app.goo.gl/zsJRBTYbdnb8UMhWA";

export default function HomePage({ catalogOnly = false }: { catalogOnly?: boolean }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogError,setCatalogError]=useState(false);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string>('');

  const [activeRange, setActiveRange] = useState<string>('ALL');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [deliveryType, setDeliveryType] = useState('delivery');

  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formComment, setFormComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fixGoogleDriveUrl = (url: string) => {
    if (!url) return '';
    if (url.includes('drive.google.com')) {
      const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
      if (match && match[1]) {
        return `https://lh3.googleusercontent.com/d/${match[1]}`;
      }
    }
    return url;
  };

  useEffect(() => {
    async function fetchProducts() {
      try {
        const response = await fetch(GOOGLE_SHEET_CSV_URL);
        if(!response.ok) throw Error();
        const csv = await response.text();

        Papa.parse<Product>(csv, {
          header: true,
          skipEmptyLines: true,
          complete: (results) => {
            const formattedProducts = results.data.map((item, index) => ({
              ...item,
              id: item.id || `prod-${index}`,
              image: fixGoogleDriveUrl(item.image),
              name: flowerCopy(fixGoogleDriveUrl(item.image))?.title || item.name,
            }));
            setProducts(formattedProducts);
            setLoading(false);
          },
        });
      } catch (error) {
        setCatalogError(true);console.error('Помилка завантаження товарів:', error);
        setLoading(false);
      }
    }

    void fetchProducts();
  }, []);

  useEffect(() => {
    document.body.style.overflow = (isModalOpen || isMobileMenuOpen) ? 'hidden' : 'unset';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isModalOpen, isMobileMenuOpen]);

  const [onlyReady,setOnlyReady]=useState(false);
  const [low,setLow]=useState(500);
  const [high,setHigh]=useState(700);
  const openOrderModal = (productId = '') => {
    const price=parsePrice(products.find(p=>p.id===productId)?.price||'');
    const start=Math.max(500,500+200*Math.floor((price-500)/200));
    setLow(start);setHigh(start+200);
    setSelectedProductId(productId);
    setIsModalOpen(true);
    setIsMobileMenuOpen(false);
  };

  const parsePrice = (priceStr: string) => {
    if (!priceStr) return 0;
    const cleaned = priceStr.replace(/[^0-9]/g, '');
    return parseInt(cleaned, 10) || 0;
  };

  const openedSample=useRef(false);
  useEffect(()=>{
    const id=new URLSearchParams(location.search).get('sample');
    if(!id||openedSample.current||!products.some(p=>p.id===id))return;
    openedSample.current=true;
    openOrderModal(id);
  },[products,openOrderModal]);

  const fits = (p:number) => {
    if (activeRange === 'UP_TO_1000') return p < 1000;
    if (activeRange === '1000_2000') return p >= 1000 && p < 2000;
    if (activeRange === '2000_3000') return p >= 2000 && p < 3000;
    if (activeRange === '3000_4000') return p >= 3000 && p < 4000;
    if (activeRange === '4000_6000') return p >= 4000 && p < 6000;
    if (activeRange === 'FROM_6000') return p >= 6000;
    return true;
  };
  const samplePrice=(item:Product)=>parsePrice(item.price)>=500?item.price.trim():'Ціну уточнюйте';
  const [showSamplesOnSlowStock,allowSamples]=useState(false);
  useEffect(()=>{
    const timer=setTimeout(()=>allowSamples(true),2500);
    return ()=>clearTimeout(timer);
  },[]);
  const filteredProducts = onlyReady ? [] : products.filter(item=>activeRange==='ALL'||(parsePrice(item.price)>=500&&fits(parsePrice(item.price))));

  const currentProductObj = products.find(
    (p) => p.id === selectedProductId || p.name === selectedProductId
  );

  const retry=useRef<{key:string;id:string}|null>(null);
  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if(isSubmitting)return;
    setIsSubmitting(true);

    const selectedProduct = products.find(p => p.id === selectedProductId || p.name === selectedProductId);
    const bouquetTitle = (selectedProduct ? 'Замовити схожий · зразок №'+selectedProduct.id+' · '+selectedProduct.name.trim()+' ('+samplePrice(selectedProduct)+')' : 'Підібрати мені букет');
    const addressInfo = deliveryType === 'delivery' ? (formAddress || 'Адресу не вказано') : 'Самовивіз з кав’ярні (Тракт Глинянський, 1Е)';

    try {
      const key=JSON.stringify([formName,formPhone,bouquetTitle,deliveryType,addressInfo,formComment,low,high]);
      if(retry.current?.key!==key)retry.current={key,id:crypto.randomUUID()};
      const response = await fetch('/api/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id:retry.current.id,method:deliveryType,budgetMin:String(low),budgetMax:String(high),
          name: formName,
          phone: formPhone,
          bouquet: bouquetTitle,
          address: addressInfo,
          comment: formComment,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        retry.current=null;
        alert('Дякуємо! Запит надіслано. Ми зв’яжемося з вами найближчим часом.');
        setIsModalOpen(false);
        setFormName('');
        setFormPhone('');
        setFormAddress('');
        setFormComment('');
      } else {
        alert(data.error || 'Щось пішло не так. Спробуйте ще раз.');
      }
    } catch (error) {
      console.error('Помилка при відправці:', error);
      alert('Помилка мережі. Перевірте з’єднання та спробуйте ще раз.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const priceRanges = [
    { id: 'ALL', label: 'Усі ціни' },
    { id: 'UP_TO_1000', label: 'Менше 1 000 ₴' },
    { id: '1000_2000', label: '1000–1999 ₴' },
    { id: '2000_3000', label: '2000–2999 ₴' },
    { id: '3000_4000', label: '3000–3999 ₴' },
    { id: '4000_6000', label: '4000–5999 ₴' },
    { id: 'FROM_6000', label: 'Від 6000 ₴' },
  ];

  const faqItems = [
    {
      q: "У яких випадках букет може бути замінений?",
      a: "Оскільки квіти — живий сезонний товар, у разі відсутності певного сорту флорист обов'язково узгоджує з вами рівноцінну заміну за стилем та вартістю."
    },
    {
      q: "Чи обов’язково робити передоплату?",
      a: "Так, замовлення береться в роботу після часткової або повної передоплати, оскільки квіти зрізаються та збираються індивідуально під вас."
    },
    {
      q: "Який графік роботи вашої служби доставки?",
      a: "Приймаємо та доставляємо замовлення щодня з 08:00 до 20:00."
    },
    {
      q: "Скільки коштує доставка і що впливає на вартість?",
      a: "Безкоштовна доставка при замовленні від 1000 грн по передмістю (Підбірці, Лисиничі, Винники, Чишки, Тракт Глинянський). Доставка по Львову — за тарифом таксі."
    }
  ];

  return (
    <div className={catalogOnly ? "font-sans antialiased" : "min-h-screen bg-[#FDFDFD] text-[#1A1A1A] font-sans antialiased"}>
      {!catalogOnly && <>
      
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#F0ECE1]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 sm:gap-4 group">
            <img 
              src="/logo.png" width={1206} height={1280} 
              alt="Kvitka.garden Logo" 
              className="h-10 sm:h-16 w-auto object-contain"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
            <div className="flex flex-col">
              <span className="font-['Bodoni_Moda'] text-lg sm:text-2xl font-bold tracking-tight text-[#6E3613]">
                Kvitka.garden
              </span>
              <span className="text-[8px] sm:text-[9px] text-gray-500 uppercase tracking-[0.2em] -mt-0.5 font-medium">
                ТРОЯНДИ ВІД ВИРОБНИКА
              </span>
            </div>
          </Link>

          
          <nav className="hidden md:flex items-center gap-8 text-xs font-semibold uppercase tracking-[0.15em] text-gray-700">
            <a href="#catalog" className="hover:text-[#556B2F] transition-colors">Каталог</a>
            <a href="#why-us" className="hover:text-[#556B2F] transition-colors">Чому ми?</a>
            <a href="#faq" className="hover:text-[#556B2F] transition-colors">FAQ</a>
            <a href="#contacts" className="hover:text-[#556B2F] transition-colors">Контакти</a>
            <a href="#location" className="hover:text-[#556B2F] transition-colors">Локація</a>
          </nav>

          
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => openOrderModal()}
              className="bg-[#556B2F] hover:bg-[#435525] text-white px-4 sm:px-7 py-2.5 sm:py-3 rounded-full text-[11px] sm:text-xs font-semibold transition-all tracking-[0.1em] sm:tracking-[0.15em] uppercase shadow-md cursor-pointer"
            >
              Замовити
            </button>

            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden p-2 rounded-xl text-gray-700 hover:bg-gray-100 transition-colors"
              aria-label="Перемикач меню"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {isMobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-[#F0ECE1] bg-white px-6 py-5 space-y-4 shadow-xl">
            <nav className="flex flex-col gap-4 text-sm font-semibold uppercase tracking-wider text-gray-800">
              <a href="#catalog" onClick={() => setIsMobileMenuOpen(false)} className="hover:text-[#556B2F]">Каталог</a>
              <a href="#why-us" onClick={() => setIsMobileMenuOpen(false)} className="hover:text-[#556B2F]">Чому ми?</a>
              <a href="#faq" onClick={() => setIsMobileMenuOpen(false)} className="hover:text-[#556B2F]">FAQ</a>
              <a href="#contacts" onClick={() => setIsMobileMenuOpen(false)} className="hover:text-[#556B2F]">Контакти</a>
              <a href="#location" onClick={() => setIsMobileMenuOpen(false)} className="hover:text-[#556B2F]">Локація</a>
            </nav>
          </div>
        )}
      </header>
      </>}
      <div role={catalogOnly ? undefined : "main"}>
      {!catalogOnly && <>

      <section className="relative py-12 md:py-28 px-4 sm:px-6 bg-[#FAF8F5]">
        <div className="max-w-4xl mx-auto text-center space-y-6 sm:space-y-8">
          <div className="inline-flex items-center gap-2 bg-white px-4 py-2 rounded-full shadow-sm border border-[#F0ECE1]">
            <span className="text-sm">🌿</span>
            <span className="text-[10px] sm:text-xs font-semibold text-[#556B2F] tracking-[0.15em] sm:tracking-[0.2em] uppercase">
              ВЛАСНІ ТЕПЛИЦІ • ЗАВЖДИ СВІЖИЙ ЗРІЗ
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-['Bodoni_Moda'] text-[#6E3613] leading-[1.2] font-bold tracking-tight max-w-3xl mx-auto">
            Троянди від виробника
          </h1>

          <p className="text-sm sm:text-base md:text-lg text-gray-600 leading-relaxed max-w-2xl mx-auto font-light">
           Доставка квітів у Винники, Лисиничі, Підбірці, прилеглі райони та Львів. У сезон збираємо букети з троянд із наших теплиць у Підбірцях. Завітайте до нашої кав’ярні-квіткарні або замовляйте онлайн.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
            <button
              onClick={() => openOrderModal()}
              className="w-full sm:w-auto bg-[#556B2F] hover:bg-[#435525] text-white px-8 py-3.5 rounded-full font-semibold transition-all shadow-lg uppercase tracking-[0.15em] text-xs cursor-pointer"
            >
              Підібрати мені букет
            </button>
            <a
              href="#catalog"
              className="w-full sm:w-auto border border-[#6E3613] text-[#6E3613] px-8 py-3.5 rounded-full font-semibold hover:bg-[#6E3613] hover:text-white transition-all uppercase tracking-[0.15em] text-xs text-center"
            >
              Переглянути каталог
            </a>
          </div>
        </div>
      </section>

      </>}

      <div id="catalog" className="scroll-mt-24 bg-[#FAF8F5] px-4 sm:px-6 py-9 sm:py-14">
        <div className="max-w-6xl mx-auto space-y-10 sm:space-y-14">
          <style>{`#catalog .kg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 10px}
#catalog .kg-grid article{display:flex;position:relative;flex-direction:column;background:white;border:none;border-radius:18px;padding:0;box-shadow:none;min-width:0;width:100%;margin:0}
#catalog .kg-grid article.stem{background:#e8eddf}
#catalog .cover{border-radius:17px;aspect-ratio:4/5;max-height:none}
#catalog .zoom{width:34px;height:34px;right:8px;bottom:8px}
#catalog .available{position:absolute;top:9px;left:8px;max-width:calc(100% - 16px);background:#fffffff2;font:500 11px/1.25 Arial;padding:6px 10px;border-radius:16px;pointer-events:none;color:#334522;text-align:center;text-wrap:balance;gap:5px}
#catalog .available:before{flex:none}
#catalog .kg-grid .choice{display:flex;flex-direction:column;align-items:center;padding:10px 5px;gap:8px;flex:1;color:#303921;text-align:center}
#catalog .choice p{font:14px/1.4 Arial}
#catalog .kg-grid .choice strong{font:400 21px/1.1 Georgia;white-space:nowrap;margin-top:auto}
#catalog .choice button{background:white!important;color:#405424!important;border:1px solid #40542477;border-radius:40px!important;font:500 13px Arial!important;min-height:44px!important;width:100%;cursor:pointer;padding:5px}
#catalog .choice .buy-now,#catalog .choice button:hover{background:#405424!important;color:white!important}
#catalog .buy-now span{display:none}
@media(min-width:760px){#catalog .kg-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:24px 18px}#catalog .available{font-size:12px}#catalog .kg-grid .choice{padding:12px}}
@media(min-width:1024px){#catalog .kg-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media(min-width:1200px){#catalog .kg-grid .choice{flex-direction:row;flex-wrap:wrap;justify-content:space-between;align-content:end;padding:12px 9px}#catalog .choice p,#catalog .choice small{width:100%}#catalog .kg-grid .choice strong{margin:0}#catalog .choice button{width:auto!important;padding:6px 12px}}
`}</style>
          <Showcase compact range={activeRange} fits={fits} renderGrid={(cards,count,failed)=>(
            <section aria-labelledby="made-title">
              <h2 id="made-title" className="font-serif text-center text-[32px] sm:text-5xl text-[#683719] tracking-tight">Каталог <i>букетів</i></h2>
              <div className="flex items-center justify-between gap-2 flex-wrap mt-5 mb-5 pb-4 border-b border-[#dedacf] text-[#354723] text-sm">
                <label className="min-h-11 flex items-center gap-2 cursor-pointer border border-[#40542444] rounded-full px-3 bg-white has-checked:bg-[#e7ecdc]">
                  <input type="checkbox" className="accent-[#405424] size-4" checked={onlyReady} onChange={e=>setOnlyReady(e.target.checked)}/>
                  Є в наявності
                  <span className="bg-[#e7ecdc] rounded-full px-2 min-w-7 text-center" style={{visibility:failed||count===undefined?'hidden':'visible'}}>{count}</span>
                </label>
                <select aria-label="Ціна" className="bg-white border border-[#40542444] px-2 min-h-11 rounded-full cursor-pointer" value={activeRange} onChange={e=>setActiveRange(e.target.value)}>
                  {priceRanges.map(btn=><option key={btn.id} value={btn.id}>{btn.label}</option>)}
                </select>
              </div>
              {failed&&<p role="status">Не вдалося перевірити наявність. <button className="underline" onClick={()=>window.dispatchEvent(new Event('kvitka-refresh'))}>Повторити</button></p>}
              {!onlyReady&&catalogError&&<p role="status">Зразки тимчасово недоступні. <button className="underline" onClick={()=>location.reload()}>Оновити</button></p>}
              <div className="kg-grid">
                {cards}
                {(count===undefined&&!showSamplesOnSlowStock) || (loading&&!onlyReady&&!count)
                  ? Array.from({length:4},(_,i)=><div key={i} aria-hidden="true" className="aspect-[4/5] rounded-2xl bg-[#e8eddf] mb-28"/>)
                  : filteredProducts.map(item=>(
                  <article key={'sample-'+item.id}>
                    <a className="cover block" href={'/bukety-v-naiavnosti?buket=s-'+encodeURIComponent(item.id)}>
                      {item.image?<img loading="lazy" decoding="async" src={/^https:\/\/lh3\.googleusercontent\.com\/d\/[\w-]+$/.test(item.image)?item.image+"=w800":item.image} onError={e=>{if(e.currentTarget.getAttribute("src")!==item.image)e.currentTarget.src=item.image}} alt={item.name} className="size-full object-cover"/>:'Без фото'}
                    </a>
                    <div className="choice">
                      <p className="font-medium">{item.name}</p>
                      <span data-nosnippet="" style={{marginTop:"auto"}}><strong style={parsePrice(item.price)<500?{fontSize:15,whiteSpace:"normal"}:undefined}>{parsePrice(item.price)>=500?<> <small style={{font:'12px Arial',display:'block'}}>Орієнтовно</small>{parsePrice(item.price).toLocaleString('uk-UA')+' ₴'}</>:samplePrice(item)}</strong></span>
                      <button onClick={()=>openOrderModal(item.id)}>Замовити схожий</button>
                    </div>
                  </article>
                ))}
              </div>
              {(count===undefined||(!onlyReady&&loading))&&<p role="status" className="sr-only">Завантаження букетів…</p>}
              {!count&&!filteredProducts.length&&(onlyReady||!loading)&&count!==undefined&&<div role="status" className="text-center py-8">
                {!failed&&(onlyReady?'Готових букетів за цими умовами немає.':'Букетів за цими умовами немає.')}
                <button className="block mx-auto underline mt-3" onClick={()=>{setActiveRange('ALL');setOnlyReady(false)}}>Показати всі ціни</button>
              </div>}
              {(count!==undefined||showSamplesOnSlowStock)&&!!filteredProducts.length&&<p className="max-w-2xl mx-auto text-sm text-gray-500 mt-6 text-center">Букети на замовлення збираємо за зразком. Склад і ціна залежать від сезону та наявності квітів.</p>}
            </section>
          )}/>
        </div>
      </div>

      {!catalogOnly && <>
      <section id="why-us" className="py-16 sm:py-24 px-4 sm:px-6 bg-white overflow-hidden">
        <div className="max-w-3xl mx-auto text-center space-y-12">
          <h2 className="text-3xl sm:text-5xl font-['Bodoni_Moda'] font-bold text-[#6E3613]">
            Чому Kvitka.garden?
          </h2>

          <div className="relative py-8 sm:py-12 px-2 flex items-center justify-center">
            <div className="absolute w-[260px] h-[440px] sm:w-[360px] sm:h-[520px] border-2 border-dashed border-[#6E3613]/30 rounded-[50%] rotate-[-12deg]"></div>

            <div className="relative z-10 space-y-8 sm:space-y-12 w-full max-w-lg mx-auto">
              {[
                { title: "Власні троянди з теплиць", desc: "у сезон працюємо з трояндами, які вирощуємо у власних теплицях. Як виробник, пропонуємо максимально свіжі квіти, великий вибір букетів і чесні ціни без зайвих націнок." },
                { title: "Свіжі квіти та готові букети", desc: "Підбираємо квіти та букети за вашими вподобаннями й бюджетом." },
                { title: "Доставка у Винники та прилеглі райони", desc: "Підбірці, Лисиничі, Тракт Глинянський та навколишні райони." },
                { title: "Також доставляємо Львовом", desc: "коли потрібно відправити букет у будь-який район міста (у межах міста доставка завжди платна та здійснюється службою таксі)." },
                { title: "Можна замовити індивідуальний букет", desc: "врахуємо побажання щодо квітів, кольорів, розміру та бюджету." },
                { title: "Готові букети", desc: "Готові букети можна забрати в Kvitka coffee & flowers (Тракт Глинянський, 1Е). Асортимент змінюється, тож перед візитом або замовленням уточніть наявність в Instagram @kvitka.garden." },
                { title: "Чесні ціни", desc: "власне вирощування дозволяє пропонувати свіжі троянди за приємною ціною." },
              ].map((item, index) => (
                <div key={index} className="flex items-center gap-4 text-left group">
                  <div className="w-3.5 h-3.5 rounded-full bg-[#6E3613] ring-4 ring-white shadow-md flex-shrink-0"></div>
                  <div>
                    <h3 className="font-['Bodoni_Moda'] text-base sm:text-xl font-bold text-[#1A1A1A]">
                      {item.title}
                    </h3>
                    <p className="text-xs text-gray-500 font-light mt-0.5">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="faq" className="py-16 px-4 sm:px-6 bg-[#FAF8F5]">
        <div className="max-w-3xl mx-auto space-y-10">
          <h2 className="text-2xl sm:text-4xl font-['Bodoni_Moda'] font-bold text-[#6E3613] text-center uppercase tracking-[0.15em]">
            Часті питання
          </h2>

          <div className="space-y-3">
            {faqItems.map((item, idx) => (
              <div key={idx} className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm transition-all">
                <button
                  onClick={() => setOpenFaqIndex(openFaqIndex === idx ? null : idx)}
                  className="w-full p-5 text-left flex justify-between items-center gap-4 cursor-pointer font-semibold text-xs sm:text-sm text-[#1A1A1A] uppercase tracking-wide"
                >
                  <span>{item.q}</span>
                  <span className="text-lg font-bold text-[#6E3613]">
                    {openFaqIndex === idx ? '−' : '+'}
                  </span>
                </button>
                {openFaqIndex === idx && (
                  <div className="px-5 pb-5 text-xs sm:text-sm text-gray-600 font-light leading-relaxed border-t border-gray-50 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CONTACTS */}
      <section id="contacts" className="py-16 px-4 sm:px-6 bg-white border-t border-[#F0ECE1]">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <span className="text-[#556B2F] font-bold text-xs tracking-[0.2em] uppercase">Зв’язок з нами</span>
          <h2 className="text-3xl sm:text-5xl font-['Bodoni_Moda'] font-bold text-[#6E3613]">
            Контакти
          </h2>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-6 pt-2">
            <a 
              href="tel:+380989238294" 
              className="p-4 sm:p-6 bg-[#FAF8F5] rounded-2xl border border-[#F0ECE1] hover:border-[#556B2F] transition-all flex flex-col items-center gap-2 shadow-sm group"
            >
              <img src="/phone.png" alt="Телефон" className="w-7 h-7 object-contain" />
              <span className="text-[10px] text-gray-600 font-medium uppercase tracking-wider">Телефон</span>
              <span className="font-bold text-xs sm:text-sm text-[#6E3613] group-hover:text-[#556B2F] transition-colors">+380 98 923 82 94</span>
            </a>

            <a 
              href="https://t.me/Serhii_Babii" 
              target="_blank" 
              rel="noreferrer" 
              className="p-4 sm:p-6 bg-[#FAF8F5] rounded-2xl border border-[#F0ECE1] hover:border-[#556B2F] transition-all flex flex-col items-center gap-2 shadow-sm group"
            >
              <img src="/telegram.png" alt="Telegram" className="w-7 h-7 object-contain" />
              <span className="text-[10px] text-gray-600 font-medium uppercase tracking-wider">Telegram</span>
              <span className="font-bold text-xs sm:text-sm text-[#6E3613] group-hover:text-[#556B2F] transition-colors">@Serhii_Babii</span>
            </a>

            <a 
              href="viber://chat?number=%2B380989238294" 
              target="_blank" 
              rel="noreferrer" 
              className="p-4 sm:p-6 bg-[#FAF8F5] rounded-2xl border border-[#F0ECE1] hover:border-[#556B2F] transition-all flex flex-col items-center gap-2 shadow-sm group"
            >
              <img src="/viber.png" alt="Viber" className="w-7 h-7 object-contain" />
              <span className="text-[10px] text-gray-600 font-medium uppercase tracking-wider">Viber</span>
              <span className="font-bold text-xs sm:text-sm text-[#6E3613] group-hover:text-[#556B2F] transition-colors">+380 98 923 82 94</span>
            </a>

            <a 
              href="https://www.instagram.com/kvitka.garden" 
              target="_blank" 
              rel="noreferrer" 
              className="p-4 sm:p-6 bg-[#FAF8F5] rounded-2xl border border-[#F0ECE1] hover:border-[#556B2F] transition-all flex flex-col items-center gap-2 shadow-sm group"
            >
              <img src="/instagram.png" alt="Instagram" className="w-7 h-7 object-contain" />
              <span className="text-[10px] text-gray-600 font-medium uppercase tracking-wider">Instagram</span>
              <span className="font-bold text-xs sm:text-sm text-[#6E3613] group-hover:text-[#556B2F] transition-colors">@kvitka.garden</span>
            </a>
          </div>
        </div>
      </section>

      
      <section id="location" className="py-16 px-4 sm:px-6 bg-[#FAF8F5]">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <span className="text-[#556B2F] font-bold text-xs tracking-[0.2em] uppercase">Локація</span>
            <h2 className="text-2xl sm:text-4xl font-['Bodoni_Moda'] font-bold text-[#6E3613]">
              <a href="/kaviarnia-kvitkarnia" className="hover:underline underline-offset-4">Kvitka coffee &amp; flowers</a>
            </h2>
            <p className="text-gray-600 font-light text-sm sm:text-base leading-relaxed">
              Завітайте на каву та свіжі троянди за адресою: <br />
              <strong className="font-semibold text-[#6E3613]">с. Лисиничі, вул. Тракт Глинянський, 1Е</strong>.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a href="/kaviarnia-kvitkarnia" className="inline-block border border-[#556B2F] text-[#435525] hover:bg-[#556B2F] hover:text-white px-6 py-3.5 rounded-full text-xs font-semibold uppercase tracking-[0.15em] transition-colors">Про кав’ярню →</a>
              <a
                href={REAL_MAPS_LINK}
                target="_blank"
                rel="noreferrer"
                className="inline-block bg-[#556B2F] hover:bg-[#435525] text-white px-6 py-3.5 rounded-full text-xs font-semibold uppercase tracking-[0.15em] transition-all shadow-md"
              >
                Відкрити в Google Maps ➔
              </a>
            </div>
          </div>

          <div className="h-72 sm:h-96 rounded-3xl overflow-hidden shadow-xl border border-gray-100">
            <iframe
              title="Kvitka.garden Location Map"
              src="https://maps.google.com/maps?q=49.8432776,24.1081737&t=&z=16&ie=UTF8&iwloc=&output=embed"
              className="w-full h-full border-0"
              allowFullScreen={false}
              loading="lazy"
            ></iframe>
          </div>
        </div>
      </section>

      </>}
      </div>
      {!catalogOnly && <>
      <footer className="bg-[#1A1A1A] text-white py-8 px-6">
        <div className="max-w-[1440px] mx-auto flex flex-col md:flex-row justify-between items-center gap-4 text-center md:text-left">
          <div>
            <h3 className="font-['Bodoni_Moda'] text-xl font-bold text-white">Kvitka.garden</h3>
            <p className="text-xs text-gray-400 mt-0.5">Троянди від виробника у Львові</p>
          </div>
          <div className="text-[11px] text-gray-300 font-light">
            © Kvitka.garden. Усі права захищено.
          </div>
        </div>
        <div className="mx-auto mt-4 max-w-[1440px] text-center">
          <nav aria-label="Про нас і доставку" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3"><a href="/dostavka-kvitiv-vynnyky" className="text-xs text-gray-400 hover:underline focus-visible:underline">
            Доставка квітів у Винники
          </a>
<a className="text-xs text-gray-400 hover:underline focus-visible:underline" href="/kaviarnia-kvitkarnia">Кав’ярня-квіткарня</a>
<a className="text-xs text-gray-400 hover:underline focus-visible:underline" href="/troiandy-vid-vyrobnyka">Наші теплиці</a></nav>
        </div>
      </footer>
      </>}

     
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] flex flex-col relative shadow-2xl overflow-hidden border border-gray-100 animate-in fade-in zoom-in duration-200">
            
            
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
              <div>
                <span className="text-[9px] font-bold tracking-[0.2em] text-[#556B2F] uppercase block">Запит флористу</span>
                <h3 className="text-base sm:text-lg font-['Bodoni_Moda'] font-bold text-[#6E3613]">
                  {currentProductObj?'Замовити схожий':'Підібрати мені букет'}
                </h3>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)} 
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center text-xs transition-all cursor-pointer"
              >
                ✕
              </button>
            </div>

            
            <div className="p-4 overflow-y-auto space-y-3 flex-1 text-left">
              {currentProductObj && (
                <div className="flex items-center gap-3 p-2.5 bg-[#FAF8F5] rounded-xl border border-[#F0ECE1]">
                  {currentProductObj.image ? (
                    <img src={currentProductObj.image} alt={currentProductObj.name} className="w-10 h-10 object-cover rounded-lg shrink-0" />
                  ) : (
                    <div className="w-10 h-10 bg-gray-200 rounded-lg flex items-center justify-center text-[9px] text-gray-400 shrink-0">Фото</div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-xs text-[#1A1A1A] truncate">{currentProductObj.name}</h4>
                    <p className="text-xs text-[#6E3613] font-semibold">{parsePrice(currentProductObj.price)>=500?'Орієнтовно ':''}{samplePrice(currentProductObj)}</p>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmitOrder} className="space-y-3">
                <fieldset className="rounded-xl bg-[#f6f7ef] p-3 text-[#344520]">
                  <legend className="font-semibold text-sm">Бюджет букета, грн</legend>
                  <div className="grid grid-cols-2 gap-3">
                    {(['Від','До'] as const).map((label,i)=>{
                      const v=i?high:low, min=i?low+200:500;
                      function change(n:number){
                        if(i)setHigh(n);else{setLow(n);setHigh(Math.max(high,n+200))}
                      }
                      return <div key={label}><label htmlFor={'budget'+i} className="text-xs">{label}</label>
                      <div className="flex items-center rounded-xl bg-white border border-[#dedfd3]">
                      <button type="button" aria-label={'Зменшити «'+label+'»'} disabled={v<=min} className="w-10 h-11 text-xl disabled:opacity-30" onClick={()=>change(v-200)}>−</button>
                      <input id={'budget'+i} className="min-w-0 w-full text-center font-semibold text-base [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" type="number" inputMode="numeric" required min={min} step={200} value={v||''} onChange={e=>change(Number(e.target.value))}/>
                      <button type="button" aria-label={'Збільшити «'+label+'»'} className="w-10 h-11 text-xl" onClick={()=>change(v+200)}>+</button>
                      </div></div>
                    })}
                  </div>
                  <p className="mt-1 text-xs">Від 500 грн · крок 200 грн</p>
                </fieldset>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block">Ім’я</label>
                    <input 
                      required 
                      type="text" 
                      maxLength={100} value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Іванна" 
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs focus:outline-none focus:border-[#556B2F]" 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block">Телефон</label>
                    <input 
                      required 
                      type="tel" 
                      maxLength={30} value={formPhone}
                      onChange={(e) => setFormPhone(e.target.value)}
                      placeholder="+380..." 
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs focus:outline-none focus:border-[#556B2F]" 
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block">Отримання</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDeliveryType('delivery')}
                      className={`py-2 rounded-lg text-[10px] font-semibold uppercase tracking-wider border transition-all cursor-pointer ${
                        deliveryType === 'delivery'
                          ? 'bg-[#556B2F] text-white border-[#556B2F]'
                          : 'bg-white text-gray-600 border-gray-200'
                      }`}
                    >
                      Доставка
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeliveryType('pickup')}
                      className={`py-2 rounded-lg text-[10px] font-semibold uppercase tracking-wider border transition-all cursor-pointer ${
                        deliveryType === 'pickup'
                          ? 'bg-[#556B2F] text-white border-[#556B2F]'
                          : 'bg-white text-gray-600 border-gray-200'
                      }`}
                    >
                      Самовивіз
                    </button>
                  </div>
                </div>

                {deliveryType === 'delivery' && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block">Адреса доставки</label>
                    <input 
                      type="text" 
                      maxLength={452} value={formAddress}
                      onChange={(e) => setFormAddress(e.target.value)}
                      placeholder="м. Львів, вул. ..." 
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs focus:outline-none focus:border-[#556B2F]" 
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block">Коментар / Листівка</label>
                  <textarea 
                    rows={2} 
                    maxLength={500} value={formComment}
                    onChange={(e) => setFormComment(e.target.value)}
                    placeholder="Текст для листівки чи час..." 
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs focus:outline-none focus:border-[#556B2F] resize-none"
                  ></textarea>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-[#556B2F] hover:bg-[#435525] text-white py-3 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed mt-2"
                >
                  {isSubmitting ? 'Надсилання...' : 'Надіслати запит'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
