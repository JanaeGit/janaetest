import {staff} from './staff.js'
function future(date,time){
 const now=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date())
 return date+'T'+time>easternToday()+'T'+now
}
async function schedule(db,date){
 const day=new Date(date+'T12:00Z').getUTCDay()
 const {opens,closes}=await db.prepare('SELECT * FROM hours WHERE day=?').bind(day).first()
 const busy=(await db.prepare("SELECT time FROM appointments WHERE date=? AND status!='cancelled'").bind(date).all()).results
 const blocks=(await db.prepare("SELECT starts,ends FROM blocks WHERE starts<? AND ends>?").bind(date+'T24:00',date+'T00:00').all()).results
 const slots=[]
 for(let h=opens;h<closes;h++){
 const time=pad(h)+':00'
 slots.push({time,available:future(date,time)&&!busy.some(r=>r.time===time)&&!blocks.some(b=>b.starts<date+'T'+pad(h+1)+':00'&&b.ends>date+'T'+time)})
 }
 return slots
}
const SERVICES = new Set(["Consultation","Med Spa Services","SkinPen","XERF","DAXXIFY","Weight Loss","ACCUFIT","Primary Care"]);
const CONSULTATION_TOPICS = new Set(["Med Spa Services","SkinPen","XERF","DAXXIFY","Weight Loss","ACCUFIT","Primary Care","Not sure / Multiple services"]);
const JSONHEAD={"Content-Type":"application/json","Cache-Control":"no-store"};
const reply=(body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers:{...JSONHEAD,...headers}});
const pad=x=>String(x).padStart(2,"0");
function easternToday(){const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day}
function validDay(date){if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;const d=new Date(date+"T12:00:00Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===date&&date>=easternToday()}
function originAllowed(origin,env){return !!origin&&[env.PUBLIC_ORIGIN,env.SECONDARY_PUBLIC_ORIGIN,env.PREVIEW_ORIGIN,"https://tropicwesthealth.com","https://www.tropicwesthealth.com","https://tropicwesthealthclinic.com","https://www.tropicwesthealthclinic.com"].includes(origin)}
function cors(origin,env){return originAllowed(origin,env)?{"Access-Control-Allow-Origin":origin,"Vary":"Origin","Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type"}:{}}
export default {async fetch(request,env){const u=new URL(request.url), origin=request.headers.get("Origin")||"",headers=cors(origin,env);if(u.pathname==='/staff')return staff(request,env,u,future)
if(request.method==="OPTIONS")return new Response(null,{status:204,headers});if(u.pathname==="/health")return reply({status:"ok",bookingReady:!!env.DB},200,headers);
if(u.pathname==="/api/appointments/availability"&&request.method==="GET"){headers["Access-Control-Allow-Origin"]="*";delete headers["Access-Control-Allow-Credentials"];const date=u.searchParams.get("date")||"",service=u.searchParams.get("service")||"";if(!validDay(date)||!SERVICES.has(service))return reply({error:"Invalid service or date"},400,headers);if(!env.DB)return reply({error:"Booking database unavailable"},503,headers);try{return reply({slots:await schedule(env.DB,date)},200,headers)}catch{return reply({error:'Schedule unavailable'},503,headers)}}
if(u.pathname==="/api/appointments"&&request.method==="POST"){if(!originAllowed(origin,env))return reply({error:"Origin not allowed"},403,headers);if(!env.DB)return reply({error:"Booking database unavailable"},503,headers);let b;try{b=await request.json()}catch{return reply({error:"Invalid JSON"},400,headers)}const service=String(b.service||""),date=String(b.date||""),time=String(b.time||""),name=String(b.customerName||"").trim(),email=String(b.customerEmail||"").trim(),phone=String(b.customerPhone||"").trim();const consultationTopic=String(b.consultationTopic||"").trim(),rawNotes=String(b.additionalNotes||"").trim();const notes=service==="Consultation"?"Consultation topic: "+consultationTopic+(rawNotes?"\n\n"+rawNotes:""):rawNotes;if(!SERVICES.has(service)||(service==="Consultation"&&!CONSULTATION_TOPICS.has(consultationTopic))||!validDay(date)||!/^([01]\d|2[0-3]):00$/.test(time)||!future(date,time)||name.length<2||name.length>150||!/^\S+@\S+\.\S+$/.test(email)||email.length>254||phone.length<7||phone.length>40||notes.length>1000)return reply({error:"Invalid appointment details"},400,headers);
if(!env.CLINIC_NOTIFY_URL||!env.CLINIC_NOTIFY_SECRET)return reply({error:"Confirmations are not configured; booking unavailable"},503,headers);
const id=crypto.randomUUID();try{await env.DB.prepare("INSERT INTO appointments(id,service,date,time,name,email,phone,notes,status,pending) VALUES(?,?,?,?,?,?,?, ?,'confirmed',1)").bind(id,service,date,time,name,email,phone,notes).run()}catch(e){if(/UNIQUE|constraint|conflict/i.test(String(e)))return reply({error:"This time has just been booked. Please select another."},409,headers);return reply({error:"Booking is temporarily unavailable"},503,headers)}
try{const res=await fetch(env.CLINIC_NOTIFY_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({secret:env.CLINIC_NOTIFY_SECRET,id,service,date,time,name,email,phone,additionalNotes:notes})});if(!res.ok)throw Error("notification failed");const result=await res.json();if(result.ok!==true)throw Error("notification rejected")}catch(e){await env.DB.prepare("UPDATE appointments SET status='cancelled',pending=0,actor='notification failure',revision=revision+1 WHERE id=? AND pending=1").bind(id).run();return reply({error:"Booking couldn't be completed; please try again or call the clinic."},503,headers)}
await env.DB.prepare('UPDATE appointments SET pending=0 WHERE id=?').bind(id).run()
return reply({id,status:"confirmed"},201,headers)}
return reply({error:"Not found"},404,headers)}};
