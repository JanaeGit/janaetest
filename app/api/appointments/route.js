import {hasSession,noStore,sameOrigin} from '../../../lib/security.mjs'
import {page} from '../../../lib/calendar.mjs'
export async function GET(req){
 if(!await hasSession(req))return noStore({error:'Sign in again'},401)
 const nonce=crypto.randomUUID()
 if(req.method==='GET')return new Response(page.replace('REPLACE',nonce),{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'"}})
}
export async function POST(req){
 if(!await hasSession(req)||!sameOrigin(req)||req.headers.get('content-type')!=='application/json')return noStore({error:'Sign in again'},403)
 const secret=process.env.BOOKING_BRIDGE_SECRET
 if(!secret||secret.length<32)return noStore({error:'Appointments are not connected.'},503)
 try{
 const body=await req.text(),stamp=String(Date.now()),enc=new TextEncoder()
 if(body.length>4096)return noStore({},413)
 const {action,staff}=JSON.parse(body)
 const edit=action==='status'
 if(edit&&!['Janae','Monica'].includes(staff))return noStore({error:'Select your name.'},400)
 const actor=encodeURIComponent(edit?staff+' (self-reported, shared login)':'Shared clinic account')
 const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const sig=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(stamp+'|'+actor+'|'+body))),v=>v.toString(16).padStart(2,'0')).join('')
 const r=await fetch('https://tropic-west-booking.garinejanae.workers.dev/staff',{method:'POST',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json','x-actor':actor,'x-time':stamp,'x-signature':sig},body})
 return noStore(await r.json(),r.status)
 }catch{return noStore({error:'Schedule unavailable'},503)}
}