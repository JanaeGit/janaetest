const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
async function identity(req,e){
 const key=e.BOOKING_BRIDGE_SECRET
 if(!key||key.length<32||req.method!=='POST'||req.headers.has('origin'))return
 const sig=req.headers.get('x-signature'),stamp=req.headers.get('x-time'),actor=req.headers.get('x-actor')
 if(!/^[a-f0-9]{64}$/.test(sig)||!/^\d{13}$/.test(stamp)||Math.abs(Date.now()-Number(stamp))>30000||!actor)return
 const enc=new TextEncoder()
 const k=await crypto.subtle.importKey('raw',enc.encode(key),{name:'HMAC',hash:'SHA-256'},false,['verify'])
 if(await crypto.subtle.verify('HMAC',k,Uint8Array.from(sig.match(/../g),x=>parseInt(x,16)),enc.encode(stamp+'|'+actor+'|'+await req.clone().text())))return decodeURIComponent(actor)
}
const day=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)
const stamp=s=>typeof s==='string'&&s.length===16&&day(s.slice(0,10))&&/T([01]\d|2[0-3]):[0-5]\d$/.test(s)
export async function staff(req,e,url,future){
 let actor
 try{actor=await identity(req,e)}catch{}
 if(!actor)return json({error:'Access denied'},403)
 const db=e.DB,sql=(q,...args)=>args.length?db.prepare(q).bind(...args):db.prepare(q)
 const rows=async(...args)=>(await sql(...args).all()).results
 const invalid=()=>json({error:'Check dates, hours and status.'},400)
 try{
  if(req.method!=='POST'||req.headers.get('Content-Type')!=='application/json')return json({},403)
 const b=await req.json(),{action,id,status,date,time,revision,starts,ends,reason}=b
 if(action==='list'){
 if(!day(b.from)||!day(b.to)||b.from>b.to||Date.parse(b.to)-Date.parse(b.from)>366*86400000)return invalid()
 return json({actor,visits:await rows('SELECT * FROM appointments WHERE date BETWEEN ? AND ? ORDER BY date,time',b.from,b.to),
 blocks:await rows("SELECT * FROM blocks WHERE substr(starts,1,10)<=? AND substr(ends,1,10)>=? ORDER BY starts",b.to,b.from),hours:await rows('SELECT * FROM hours ORDER BY day')})
 }
 if(action==='history')return json(await rows('SELECT * FROM history WHERE appointment=? ORDER BY seq',id))
 let stmt
 if(action==='status'){
 if(!['confirmed','completed','no-show','rescheduled','cancelled'].includes(status)||!Number.isInteger(revision))return invalid()
 const old=await sql('SELECT * FROM appointments WHERE id=?',id).first()
 if(!old||old.pending||old.revision!==revision)return json({error:'Refresh this appointment.'},409)
 const move=status==='rescheduled'
 if(move&&(!day(date)||!/^([01]\d|2[0-3]):00$/.test(time)||!future(date,time)||(date===old.date&&time===old.time)))return invalid()
 if(!move&&(old.status===status||(old.status==='cancelled'&&(status!=='confirmed'||!future(old.date,old.time)))))return invalid()
 stmt=sql('UPDATE appointments SET status=?,date=?,time=?,actor=?,revision=revision+1 WHERE id=? AND revision=? AND pending=0',status,move?date:old.date,move?time:old.time,actor,id,revision)
 }else if(action==='block'){
 if(!stamp(starts)||!stamp(ends)||starts>=ends||!['Practice Fusion','Out of office'].includes(reason))return invalid()
 stmt=sql('INSERT INTO blocks VALUES(?,?,?,?,?)',crypto.randomUUID(),starts,ends,reason,actor)
 }else if(action==='remove')stmt=sql('DELETE FROM blocks WHERE id=?',id)
 else if(action==='hours'){
 if(![b.day,b.opens,b.closes].every(Number.isInteger)||b.day<0||b.day>6||b.opens<0||b.opens>b.closes||b.closes>24)return invalid()
 stmt=sql('UPDATE hours SET opens=?,closes=? WHERE day=?',b.opens,b.closes,b.day)
 }else return invalid()
 if(!(await stmt.run()).meta.changes)return json({error:'Refresh and retry.'},409)
 return json({ok:true})
 }catch(err){return /conflict|UNIQUE/.test(String(err))?json({error:'Time occupied, blocked or outside hours.'},409):json({error:'Could not complete request.'},503)}
}