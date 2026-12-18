import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
type Value = { nullValue: null } | { stringValue: string } | { booleanValue: boolean } |
  { integerValue: string } | { doubleValue: number } | { mapValue: { fields: Fields } };
type Fields = Record<string, Value>;
type Document = { name: string; fields?: Fields; updateTime: string };
type Condition = { exists: boolean } | { updateTime: string };
type Write = {
  update?: { name: string; fields: Fields };
  updateMask?: { fieldPaths: string[] };
  updateTransforms?: { fieldPath: string; increment: Value }[];
  delete?: string;
  currentDocument?: Condition;
};
const datastoreScope = 'https://www.googleapis.com/auth/datastore';
const requestIdentity = new AsyncLocalStorage<string>();
let cachedToken: { identityHash: string; value: string; expiresAt: number } | undefined;

export function withFirestoreIdentity<T>(request: Request, run: () => T): T {
  return requestIdentity.run(request.headers.get('x-vercel-oidc-token') ?? '', run);
}

function value(data: unknown): Value {
  if (data === null) return { nullValue: null };
  if (typeof data === 'string') return { stringValue: data };
  if (typeof data === 'boolean') return { booleanValue: data };
  if (typeof data === 'number') return Number.isSafeInteger(data) ? { integerValue: String(data) } : { doubleValue: data };
  if (typeof data === 'object' && data) return { mapValue: { fields: encode(data) } };
  throw new Error('Unsupported Firestore value');
}

function encode(data: object): Fields {
  return Object.fromEntries(Object.entries(data).filter(([, item]) => item !== undefined).map(([key, item]) => [key, value(item)]));
}

function decode(fields: Fields = {}): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([key, item]) => {
    if ('mapValue' in item) return [key, decode(item.mapValue.fields)];
    if ('integerValue' in item) return [key, Number(item.integerValue)];
    return [key, Object.values(item)[0]];
  }));
}

function root() {
  const project = process.env.KVITKA_FIREBASE_PROJECT_ID;
  if (!project || !/^[a-z][a-z0-9-]+$/.test(project)) throw new Error('Firestore project missing');
  return 'projects/' + project + '/databases/(default)/documents';
}

async function accessToken() {
  const identity = requestIdentity.getStore() || process.env.VERCEL_OIDC_TOKEN;
  const provider = process.env.KVITKA_FIREBASE_IDENTITY_PROVIDER;
  const email = process.env.KVITKA_FIREBASE_CLIENT_EMAIL;
  if (!identity || !provider || !email) throw new Error('Firestore federation configuration missing');
  const identityHash = createHash('sha256').update(identity).digest('hex');
  if (cachedToken?.identityHash === identityHash && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  const response = await fetch('https://sts.googleapis.com/v1/token', {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({
      audience: provider,
      grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
      requested_token_type: 'urn:ietf:params:oauth:token-type:access_token',
      subject_token: identity,
      subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
      scope: 'https://www.googleapis.com/auth/cloud-platform',
    }),
  });
  if (!response.ok) throw new Error('Firestore federation exchange failed');
  const { access_token } = await response.json() as { access_token: string };
  const credentials = await fetch('https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/' + encodeURIComponent(email) + ':generateAccessToken', {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(8000),
    headers: { Authorization: 'Bearer ' + access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope: [datastoreScope], lifetime: '600s' }),
  });
  if (!credentials.ok) throw new Error('Firestore service account authorization failed');
  const token = await credentials.json() as { accessToken: string; expireTime: string };
  cachedToken = { identityHash, value: token.accessToken, expiresAt: Date.parse(token.expireTime) };
  return cachedToken.value;
}

async function request(path: string, body?: object) {
  return fetch('https://firestore.googleapis.com/v1/' + root() + path, {
    method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    headers: { Authorization: 'Bearer ' + await accessToken(), 'Content-Type': 'application/json' },
    cache: 'no-store', signal: AbortSignal.timeout(8000),
  });
}

async function get(path: string): Promise<Document | undefined> {
  const response = await request('/' + path);
  if (response.status === 404) return;
  if (!response.ok) throw new Error('Firestore read failed');
  return response.json();
}

async function commit(writes: Write[]) {
  const response = await request(':commit', { writes });
  if (response.ok) return true;
  const error = await response.json().catch(() => ({}));
  if (['ABORTED', 'FAILED_PRECONDITION', 'ALREADY_EXISTS', 'NOT_FOUND'].includes(error.error?.status)) return false;
  throw new Error('Firestore write failed');
}
const documentName = (path: string) => root() + '/' + path;
export async function shelfDocument() {
  const path = 'storefront/bouquets';
  const doc = await get(path);
  const old=decode(doc?.fields);
  return {
    items: Object.values(old) as import('../../shelf').Bouquet[],
    save: (items: import('../../shelf').Bouquet[]) => commit([{
      update: {name: documentName(path), fields: encode(Object.fromEntries(items.map(item => ['b'+item.id,item])))},
      currentDocument: doc ? {updateTime:doc.updateTime} : {exists:false}
    },...items.filter(b=>b.status==='Продано' && (old['b'+b.id] as {status?:string}|undefined)?.status!=='Продано').map(b=>({
      update:{name:documentName('bouquetReports/'+b.id),fields:encode({id:b.id,created:b.created,description:b.description,price:b.price,sold:b.changed})},
      updateMask:{fieldPaths:['id','created','description','price','sold']}
    }))])
  };
}
