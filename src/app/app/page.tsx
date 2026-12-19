import type { Metadata, Viewport } from 'next';
import { StaffOrders } from '../FlowerOrders';
import Inventory from '../vitryna/page';
export const metadata: Metadata = {
 title:'Kvitka · Кабінет флориста',robots:{index:false,follow:false},manifest:'/app/manifest.webmanifest',
 appleWebApp:{capable:true,title:'Kvitka',statusBarStyle:'default'},icons:{apple:'/app/mark?size=192'}
};
export const viewport:Viewport={themeColor:'#f8f6ef',width:'device-width',initialScale:1,viewportFit:'cover'};
export default function Workspace(){return <><style>{`body:has(.kg-app){background:#f8f6ef}
.ko.kg-app{max-width:850px;padding:calc(16px + env(safe-area-inset-top)) 16px calc(32px + env(safe-area-inset-bottom));color:#263b2a}
.ko.kg-app:has(.kg-hub){max-width:580px}
.kg-app .kg-brand{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:4px 0 18px}
.kg-brand h1{font:26px Georgia,serif;color:#354b34;margin:0;letter-spacing:-1px}.kg-brand small{font-size:12px;color:#6b705f}
.kg-hub{display:grid;gap:14px}.kg-hub .kg-shoot{display:flex;justify-content:center;align-items:center;gap:13px;min-height:76px;background:#354b34;border-radius:20px;font-size:17px;font-weight:600;color:#fffef8}.kg-shoot svg{color:#ffd2bd}
.kg-list{background:#fffefa;border:1px solid #e5e1d5;padding:0 17px;border-radius:19px}.kg-list>*+*{border-top:1px solid #ece9df}
.kg-list>button,.kg-list a,.kg-copy{border-radius:0;display:flex;width:100%;align-items:center;justify-content:space-between;min-height:48px;background:transparent;color:#283b2b;padding:0;text-decoration:none;font-size:16px;font-weight:500;gap:10px}
.kg-list span{color:#74836b;font-size:19px}.kg-copy button{background:#edf2e8;color:#354b34;padding:5px 9px;font-size:12px;min-height:36px}.kg-copy a{width:auto}
.kg-app .kg-back,.kg-app .kg-exit{background:transparent;color:#4c613f;padding:6px;text-align:center}.kg-app .kg-exit{font-size:14px;color:#70665c}.kg-app .kg-back{margin-bottom:10px}
.kg-hub :is(a,button):active{opacity:.68}.kg-hub :focus-visible{outline:2px solid #788f65;outline-offset:2px}
.kg-stock .ko{padding:0}.kg-app [hidden]{display:none!important}.kg-app input,.kg-app select,.kg-app textarea{font-size:16px}
@media(max-width:380px){.ko.kg-app{padding-inline:10px}.kg-brand h1{font-size:22px}.kg-app .ko-panel{padding:12px}.kg-list{padding:0 12px}.kg-list a,.kg-list>button{font-size:15px}.kg-hub .kg-shoot{font-size:16px}}
.kg-hub .kg-mainlinks{display:grid;gap:10px;background:none;border:0;padding:0}
.kg-hub .kg-mainlinks>:is(button,a){min-height:59px;border-radius:17px;padding:0 18px;background:linear-gradient(#fffefa,#f8f6ec);border:1px solid #e3dece;box-shadow:0 3px 0 #dedbcb,0 5px 10px #4238180b;font-weight:600;text-align:left}
.kg-hub .kg-mainlinks>:active{transform:translateY(2px);box-shadow:0 1px 0 #dedbcb}
.kg-hub .kg-list a.kg-telegram{font-size:14px;color:#626b5f;min-height:45px;font-weight:400}
`}</style><StaffOrders inventory={<Inventory/>}/></>}
