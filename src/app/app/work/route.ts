import {createHash} from 'node:crypto';
import {isAdmin} from '../../api/showcase/auth';

// Only serve the reviewed calendar document under the staff origin.
const digest='91806a69bb726efb4570ed07fb37131bc65add30202ce3c710be3737dc9abd03';
const origin='https://kvitka-work.netlify.app/';
export async function GET(req:Request){
  if(!isAdmin(req))return Response.redirect(new URL('/app',req.url));
  const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
  const home='<a href="/app" id="staff-home" style="display:inline-block;padding:14px 0;color:#354b34;text-decoration:none">← На головну</a><script>if(document.referrer.startsWith(location.origin+"/app"))document.getElementById("staff-home").onclick=function(e){e.preventDefault();history.back()}</script>';
  try{
    const response=await fetch(origin,{next:{revalidate:3600},signal:AbortSignal.timeout(9000)});
    const html=(await response.text()).replace(/<!-- This site is hosted on Netlify[^]*?-->\n/,'').trim();
    if(response.ok&&createHash('sha256').update(html).digest('hex')===digest){
      return new Response(html.replace('src="kvitka-logo.jpeg"','src="'+origin+'kvitka-logo.jpeg"').replace('<main class="app">','<main class="app" style="padding-top:env(safe-area-inset-top,0px)">'+home),{headers});
    }
  }catch{/* Keep direct calendar access during outages or version changes. */}
  return new Response('<meta name="viewport" content="width=device-width,initial-scale=1">'+home+'<p><a href="'+origin+'">Відкрити робочий календар на основному сайті →</a></p>',{headers,status:503});
}
