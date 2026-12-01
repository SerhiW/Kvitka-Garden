export function GET() { return Response.json({ error: 'Налаштування триває.' }, { status: 503 }); }
export const POST = GET;
