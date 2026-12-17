const portalKey='fvg7bXtGIxgr-1-N1nrl9C_qHMM1jNYyUyo1d1gC__c'
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
const day=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)
const stamp=s=>typeof s==='string'&&s.length===16&&day(s.slice(0,10))&&/T([01]\d|2[0-3]):[0-5]\d$/.test(s)
export async function staff(req,e,url,future){
 const origin=req.headers.get('Origin')
 if(!['https://tropicwesthealth.com','https://www.tropicwesthealth.com'].includes(origin))return json({},403)
 const headers={'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store'}
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
 const r=await authorized(req,e,future)
 for(const [key,value] of Object.entries(headers))r.headers.set(key,value)
 return r
}
async function authorized(req,e,future){
 const deny=()=>json({error:'Request expired or not authorized. Refresh and retry.'},403)
 if(req.method!=='POST'||req.headers.get('Content-Type')!=='application/json')return deny()
 let b,actor
 try{
 const {raw,proof}=await req.json()
 if(typeof raw!=='string'||raw.length>4096||typeof proof?.signature!=='string'||!/^[a-f0-9]{128}$/.test(proof.signature)||!Number.isSafeInteger(proof.stamp)||Math.abs(Date.now()-proof.stamp)>30000||typeof proof.nonce!=='string'||!/^[-a-f0-9]{36}$/.test(proof.nonce))return deny()
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),v=>v.toString(16).padStart(2,'0')).join('')
 const {nonce,stamp,signature}=proof
 const key=await crypto.subtle.importKey('jwk',{kty:'OKP',crv:'Ed25519',x:portalKey},'Ed25519',false,['verify'])
 const bytes=Uint8Array.from(signature.match(/../g),v=>parseInt(v,16))
 if(!await crypto.subtle.verify('Ed25519',key,bytes,new TextEncoder().encode('twh:appointments:v2|'+digest+'|'+stamp+'|'+nonce)))return deny()
 b=JSON.parse(raw)
 if(b.action==='status'&&!['Janae','Monica'].includes(b.staff))return json({error:'Choose your name.'},400)
 actor=b.action==='status'?b.staff+' (self-reported, shared login)':'Shared clinic account'
 await e.DB.prepare('DELETE FROM used_grants WHERE expires < ?').bind(Date.now()-60000).run()
 const used=await e.DB.prepare('INSERT OR IGNORE INTO used_grants VALUES(?,?)').bind(nonce,stamp+30000).run()
 if(!used.meta.changes)return deny()
 }catch{return deny()}
 const db=e.DB,sql=(q,...args)=>args.length?db.prepare(q).bind(...args):db.prepare(q)
 const rows=async(...args)=>(await sql(...args).all()).results
 const invalid=()=>json({error:'Check dates, hours and status.'},400)
 try{
 const {action,id,status,date,time,revision,starts,ends,reason}=b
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