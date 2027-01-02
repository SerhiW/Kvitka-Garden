// A catalog number may be reused. Only match the original photo if the title also agrees.
const photos:Record<string,[string,string]> = {
  "1": [
    "Троянди з яскраво-рожевою облямівкою",
    "1W-OZRzqROGN1eOiR8f2DPYn7Hx8o9bet"
  ],
  "2": [
    "Мікс троянд від кремового до фуксії",
    "1uU8gmBqTz6ZhJ9roTv2xJwPyIC4vP32z"
  ],
  "3": [
    "Бордові та білі троянди в пудровій обгортці",
    "10lIoS4xvizZDgxU4pw25VmT3MecsRHqC"
  ],
  "4": [
    "Червоні троянди з персиковою стрічкою",
    "15nMqvv-sV3k4i4M2dUMX4mqw0Wfi1WPX"
  ],
  "5": [
    "Пудрові троянди в білій коробці",
    "1Ei8yIfB6XUnAFUVCqfKdn6ZrOxcPQVOj"
  ],
  "6": [
    "Букет довгостеблових червоних троянд",
    "1yFSR3iQgbJOTyf8WDb2O_3YhNDfOtnR4"
  ],
  "7": [
    "Біло-рожеві троянди з малиновими стрічками",
    "1EtTB5PkXgYVSGoeD93lMCJr6VY1Amk08"
  ],
  "8": [
    "Молочно-білі троянди з атласним бантом",
    "1JR5q8Ye77Ewdzc25RSr4MeXPa7BgEv1m"
  ],
  "9": [
    "Кошик біло-рожевих троянд",
    "1EIVaDsouEYhCaNHQz9drWhZa0m1e4vVl"
  ]
};
export function catalogSample(value?:string){
  const match=value?.match(/^Запит · Замовити схожий · зразок №([a-zA-Z0-9_-]{1,64})(?: · |$)/);
  if(!match)return;
  const id=match[1];
  const pair=Object.hasOwn(photos,id)?photos[id]:undefined;
  const photo=pair && value?.slice(match[0].length).startsWith(pair[0]+' (')
    ? 'https://lh3.googleusercontent.com/d/'+pair[1]+'=w800' : undefined;
  return {id,photo,url:'https://www.kvitka.lviv.ua/bukety-v-naiavnosti?buket=s-'+id};
}

// New catalog entries come from the same published sheet as the storefront.
export async function samplePhoto(sample:ReturnType<typeof catalogSample>){
  if(!sample||sample.photo)return sample?.photo;
  try{
    const response=await fetch("https://docs.google.com/spreadsheets/d/e/2PACX-1vQcGPGOtmlRgyVajZgGY_SWey4H-HCs_qQ47g54R58IoqubAwgdAryVO0d-ztov_ZlgePbk7ZNejleq/pub?output=csv",{signal:AbortSignal.timeout(3000),referrerPolicy:'no-referrer'});
    if(!response.ok)return;
    const Papa=(await import('papaparse')).default;
    const rows=Papa.parse<{id:string,image:string}>(await response.text(),{header:true,skipEmptyLines:true}).data;
    const image=rows.find((r,i)=>(r.id||'prod-'+i)===sample.id)?.image;
    const key=image?.match(/^https:\/\/(?:drive\.google\.com\/file|lh3\.googleusercontent\.com)\/d\/([a-zA-Z0-9_-]{10,100})(?:[/?=]|$)/)?.[1];
    if(key)return 'https://lh3.googleusercontent.com/d/'+key+'=w800';
  }catch{ /* The sample link and title remain available. */ }
}
