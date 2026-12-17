const encoder=new TextEncoder();
export const ADMIN_EMAIL='nurse@tropicwesthealth.com';
const COOKIE='twh_staff_auth';
const LIMIT=12*60*60;
function env(name){return process.env[name]||''}
function isConfigured(){return !!(env('ADMIN_PASSWORD')&&env('SESSION_SECRET').length>=32&&env('WEBFLOW_API_TOKEN'))}
async function mac(message){let key=await crypto.subtle.importKey('raw',encoder.encode(env('SESSION_SECRET')),{name:'HMAC',hash:'SHA-256'},false,['sign']);return new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(message)))}
function hex(bytes){return Array.from(bytes).map(b=>b.toString(16).padStart(2,'0')).join('')}
function equal(a,b){if(typeof a!=='string'||typeof b!=='string')return false;let mismatch=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)mismatch|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return mismatch===0}
async function fingerprint(s){const digest=await crypto.subtle.digest('SHA-256',encoder.encode(s));return hex(new Uint8Array(digest))}
export async function verifyLogin(email,password){if(!isConfigured())return {ok:false,reason:'Portal setup incomplete. Configure server secrets in Webflow Cloud.'};if(String(email).trim().toLowerCase()!==ADMIN_EMAIL)return {ok:false,reason:'Invalid email or password'};if(!equal(await fingerprint(String(password)),await fingerprint(env('ADMIN_PASSWORD'))))return {ok:false,reason:'Invalid email or password'};return {ok:true}}
export async function createCookie(){const exp=Math.floor(Date.now()/1000)+LIMIT;const payload=`${ADMIN_EMAIL}|${exp}`;const sig=hex(await mac(payload));return `${COOKIE}=${encodeURIComponent(payload+'.'+sig)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${LIMIT}`}
export const deleteCookie=`${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
export async function hasSession(request){if(!env('SESSION_SECRET')||env('SESSION_SECRET').length<32)return false;const cookies=request.headers.get('cookie')||'';const match=cookies.match(new RegExp('(?:^|;\\s*)'+COOKIE+'=([^;]+)'));if(!match)return false;let raw;try{raw=decodeURIComponent(match[1])}catch{return false}const sep=raw.lastIndexOf('.');if(sep===-1)return false;const payload=raw.slice(0,sep),signature=raw.slice(sep+1);const parts=payload.split('|');if(parts.length!==2||parts[0]!==ADMIN_EMAIL||!/^[0-9]+$/.test(parts[1])||Number(parts[1])<Date.now()/1000)return false;return equal(signature,hex(await mac(payload)))}
export function sameOrigin(request){const origin=request.headers.get('origin');if(!origin)return false;try{const u=new URL(origin);const me=new URL(request.url);return u.host===me.host&&u.protocol===me.protocol}catch{return false}}
export function noStore(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
export async function requireStaff(request,mutation=false){if(!(await hasSession(request)))return noStore({error:'Not authenticated'},401);if(mutation&&!sameOrigin(request))return noStore({error:'Origin rejected'},403);return null}
export function setupStatus(){return {configured:isConfigured(),hasApi:!!env('WEBFLOW_API_TOKEN'),hasAuth:!!env('ADMIN_PASSWORD')&&env('SESSION_SECRET').length>=32}}
