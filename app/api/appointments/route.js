import {hasSession,noStore,sameOrigin} from '../../../lib/security.mjs'
import {page} from '../../../lib/calendar.mjs'
export async function GET(req){
 if(!await hasSession(req))return noStore({error:'Sign in again'},401)
 const nonce=crypto.randomUUID()
 if(req.method==='GET')return new Response(page.replace('REPLACE',nonce),{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; connect-src 'self' https://tropic-west-booking.garinejanae.workers.dev; frame-ancestors 'self'; base-uri 'none'; form-action 'none'"}})
}
const enc=new TextEncoder()
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')
export async function POST(req){
 const secret=process.env.SESSION_SECRET
 if(!secret||secret.length<32||req.headers.get('content-type')!=='application/json')return noStore({},403)
 try{
 const {digest,stamp,nonce,signature}=await req.json()
 if(!/^[a-f0-9]{64}$/.test(digest)||typeof digest!=='string')return noStore({},400)
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
 const msg=(time,id)=>enc.encode('twh:appointments:v1|'+digest+'|'+time+'|'+id)
 if(signature!==undefined){
 if(typeof signature!=='string'||!/^[a-f0-9]{64}$/.test(signature)||!Number.isSafeInteger(stamp)||Math.abs(Date.now()-stamp)>30000||typeof nonce!=='string'||!/^[-a-f0-9]{36}$/.test(nonce))return noStore({},403)
 const ok=await crypto.subtle.verify('HMAC',key,Uint8Array.from(signature.match(/../g),x=>parseInt(x,16)),msg(stamp,nonce))
 return ok?noStore({verified:signature}):noStore({},403)
 }
 if(!sameOrigin(req)||!await hasSession(req))return noStore({error:'Sign in again.'},403)
 const time=Date.now(),id=crypto.randomUUID()
 return noStore({stamp:time,nonce:id,signature:hex(await crypto.subtle.sign('HMAC',key,msg(time,id)))})
 }catch{return noStore({},400)}
}