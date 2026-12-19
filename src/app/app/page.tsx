import type { Metadata, Viewport } from 'next';
import { StaffOrders } from '../FlowerOrders';
import Inventory from '../vitryna/page';
export const metadata: Metadata = {
 title:'Kvitka · Кабінет флориста',robots:{index:false,follow:false},manifest:'/app/manifest.webmanifest',
 appleWebApp:{capable:true,title:'Kvitka',statusBarStyle:'default'},icons:{apple:'/app/mark?size=192'}
};
export const viewport:Viewport={themeColor:'#f8f6ef',width:'device-width',initialScale:1,viewportFit:'cover'};
export default function Workspace(){return <><style>{`body:has(.kg-app){background:#f8f6ef}
.ko.kg-app{max-width:850px;padding:calc(16px + env(safe-area-inset-top)) 16px calc(108px + env(safe-area-inset-bottom));color:#263b2a}
.kg-app .kg-brand,.kg-app .kg-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:4px 0 18px}
.kg-brand h1{font:26px Georgia,serif;color:#354b34;margin:0;letter-spacing:-1px}.kg-brand small{font-size:12px;color:#6b705f}
.kg-hero{position:relative;overflow:hidden;border-radius:24px;padding:22px;background:#354b34;color:#fffdf4}
.kg-hero:after{content:'';position:absolute;right:-24px;bottom:-18px;width:146px;height:146px;background:url('/app/mark?size=192') center/cover;transform:rotate(21deg);pointer-events:none}
.kg-hero small{letter-spacing:1.7px;font-size:11px;color:#e2ebce}.kg-hero h2{font:clamp(29px,6vw,40px) Georgia,serif;margin:6px 0 18px}.kg-hero button{position:relative;z-index:1;background:#f8f6ef;color:#243d28;border-radius:28px;padding:8px 15px;font-size:14px}
.kg-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0 22px}
.kg-metrics button,.kg-app button.kg-job{background:white;border:1px solid #e5e3d9;color:#344530;font-size:14px;border-radius:17px;padding:14px;line-height:1.35}
.kg-metrics button:nth-child(2){background:#edf3e7}.kg-metrics button:nth-child(4){background:#f9eadd}.kg-metrics button[aria-pressed=true]{box-shadow:inset 0 0 0 2px #557144}
.kg-metrics strong{display:block;font:30px Georgia,serif;margin-bottom:5px}.kg-app .kg-row{margin:0 0 6px}.kg-row h2{margin:0;font:22px Georgia,serif}.kg-row button{background:transparent;color:#455f35;font-size:14px;padding:6px}
.kg-app button.kg-job{display:grid;align-items:center;grid-template-columns:auto 1fr auto;width:100%;gap:14px;margin-bottom:8px;overflow-wrap:anywhere}.kg-job small{display:block;color:#656a60;margin-top:3px}.kg-job strong{font-size:17px}.kg-job strong small{font-size:11px;font-weight:400}
.kg-app .kg-dock{position:fixed;z-index:35;bottom:0;left:50%;transform:translateX(-50%);display:grid;grid-template-columns:repeat(5,minmax(0,1fr));width:min(100%,820px);padding:7px 3px calc(7px + env(safe-area-inset-bottom));background:#fffef9;border:1px solid #e7e4d9;border-radius:22px 22px 0 0;box-shadow:0 -6px 26px #3039200b}
.kg-dock button{background:transparent;color:#62695b;padding:4px 0;text-align:center;font-size:clamp(10px,2.7vw,13px);display:grid;justify-items:center;align-content:center;gap:5px;min-height:56px}.kg-dock button[aria-current]{background:#e8efde;color:#354b34;font-weight:600;border-radius:15px}.kg-dock button:nth-child(3) svg{background:#354b34;color:white;border-radius:50%;padding:7px;width:40px;height:40px;margin-top:-13px}
.kg-links{display:grid;gap:15px}.kg-links button{text-align:center}.kg-stock .ko{padding:0}.kg-app [hidden]{display:none!important}.kg-app input,.kg-app select,.kg-app textarea{font-size:16px}
@media(min-width:650px){.kg-metrics{grid-template-columns:repeat(4,1fr)}}@media(max-width:380px){.ko.kg-app{padding-inline:10px}.kg-brand h1{font-size:22px}.kg-hero:after{right:-43px}.kg-app .ko-panel{padding:12px}}`}</style><StaffOrders inventory={<Inventory/>}/></>}
