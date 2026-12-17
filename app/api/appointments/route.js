import {hasSession,noStore,sameOrigin} from '../../../lib/security.mjs'
import {page} from '../../../lib/calendar.mjs'
export async function GET(req){
 if(!await hasSession(req))return noStore({error:'Sign in again'},401)
 if(new URL(req.url).searchParams.get('key')==='public'){
 const jwk=await crypto.subtle.exportKey('jwk',await signingKey())
 return noStore({publicKey:jwk.x})
 }
 const nonce=crypto.randomUUID()
 if(req.method==='GET')return new Response(page.replace('REPLACE',nonce),{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; connect-src 'self' https://tropic-west-booking.garinejanae.workers.dev; frame-ancestors 'self'; base-uri 'none'; form-action 'none'"}})
}
const enc=new TextEncoder()
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')
async function signingKey(){
 const secret=process.env.SESSION_SECRET
 if(!secret||secret.length<32)throw Error('Unavailable')
 const master=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const seed=await crypto.subtle.sign('HMAC',master,enc.encode('twh:appointments:ed25519:production:v2'))
 const pkcs8=new Uint8Array([48,46,2,1,0,48,5,6,3,43,101,112,4,34,4,32,...new Uint8Array(seed)])
 return crypto.subtle.importKey('pkcs8',pkcs8,'Ed25519',true,['sign'])
}
export async function POST(req){
 if(req.headers.get('content-type')!=='application/json'||!sameOrigin(req)||!await hasSession(req))return noStore({error:'Sign in again.'},403)
 try{
 const {digest}=await req.json()
 if(typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest))return noStore({},400)
 const stamp=Date.now(),nonce=crypto.randomUUID()
 const signature=hex(await crypto.subtle.sign('Ed25519',await signingKey(),enc.encode('twh:appointments:v2|'+digest+'|'+stamp+'|'+nonce)))
 return noStore({stamp,nonce,signature})
 }catch{return noStore({error:'Signing unavailable.'},503)}
}