import {createHmac,timingSafeEqual} from 'node:crypto';
export const cookieName = '__Host-kvitka-admin';
export function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function sign(expiry: string, secret: string) {
  return createHmac('sha256', secret).update('kvitka-admin:' + expiry).digest('hex');
}

export function isAdmin(request: Request) {
  const secret = process.env.KVITKA_ADMIN_SECRET;
  const cookie = request.headers.get('cookie')?.split(/;\s*/).find(value => value.startsWith(cookieName + '='));
  const [expiry, signature] = cookie?.slice(cookieName.length + 1).split('.') ?? [];
  return Boolean(secret && secret.length >= 32 && expiry && signature &&
    Number(expiry) > Date.now() && safeEqual(signature, sign(expiry, secret)));
}
