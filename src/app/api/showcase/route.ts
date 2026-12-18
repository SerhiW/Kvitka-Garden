export async function GET(request: Request) {
  const cleanup = new URL(request.url).searchParams.has('cleanup');
  const secret = process.env.CRON_SECRET;
  if (cleanup && (!secret || request.headers.get('authorization') !== 'Bearer '+secret)) return new Response(null,{status:403});
  try {
    const response = await fetch('https://orders.kvitka.lviv.ua/api/showcase'+(cleanup?'?cleanup=1':''), {
      headers: cleanup ? {Authorization:'Bearer '+process.env.KVITKA_SHOWCASE_CLEANUP} : {}, redirect:'error', cache:'no-store', signal:AbortSignal.timeout(cleanup?50000:8000)
    });
    if (!response.ok) throw Error();
    const data = await response.json();
    if (!cleanup && !Array.isArray(data)) throw Error();
    return Response.json(data,{headers:{'Cache-Control':'no-store'}});
  } catch { return Response.json({error:true},{status:502}); }
}
