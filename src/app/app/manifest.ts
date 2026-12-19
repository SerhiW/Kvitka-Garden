import type { MetadataRoute } from 'next';
export default function manifest():MetadataRoute.Manifest {
  return {id:'/app',name:'Kvitka · Кабінет флориста',short_name:'Kvitka',lang:'uk',start_url:'/app',scope:'/',display:'standalone',background_color:'#f8f6ef',theme_color:'#f8f6ef',icons:[192,512].map(size=>({src:'/app/mark?size='+size,sizes:size+'x'+size,type:'image/png'}))};
}
