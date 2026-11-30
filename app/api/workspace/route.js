import {getCloudflareContext} from '@opennextjs/cloudflare';
import {requireStaff,noStore} from '../../../lib/security.mjs';
const TYPES=new Set(['tasks','notes','documents']);
async function kv(){const {env}=await getCloudflareContext({async:true});if(!env?.PORTAL_KV)throw Error('Shared staff workspace storage is not configured');return env.PORTAL_KV}
async function records(type){const store=await kv();let rows=await store.get('nonclinical:'+type,'json');return Array.isArray(rows)?rows:[]}
function text(v,max=1500){return typeof v==='string'?v.trim().slice(0,max):''}
export async function GET(request){const bad=await requireStaff(request);if(bad)return bad;const type=new URL(request.url).searchParams.get('type');if(!TYPES.has(type))return noStore({error:'Unknown workspace section'},400);try{return noStore({items:await records(type)})}catch(e){return noStore({error:e.message},503)}}
export async function POST(request){const bad=await requireStaff(request,true);if(bad)return bad;let body;try{body=await request.json()}catch{return noStore({error:'Invalid JSON'},400)}const {type,action,id}=body||{};if(!TYPES.has(type))return noStore({error:'Unknown workspace section'},400);if(!['add','edit','delete','complete'].includes(action))return noStore({error:'Invalid action'},400);try{
 const store=await kv(),data=await records(type);if(data.length>300&&action==='add')return noStore({error:'This section has reached its record limit'},413);
 if(action==='add'){let title=text(body.title,160),description=text(body.description,4000);if(!title)return noStore({error:'Title required'},400);data.unshift({id:crypto.randomUUID(),title,description,priority:['high','medium','low'].includes(body.priority)?body.priority:'medium',completed:false,createdAt:new Date().toISOString()})}
 else{const index=data.findIndex(v=>v.id===id);if(index<0)return noStore({error:'Item not found'},404);if(action==='delete')data.splice(index,1);if(action==='complete')data[index].completed=!data[index].completed;if(action==='edit'){data[index].title=text(body.title,160)||data[index].title;data[index].description=text(body.description,4000);data[index].updatedAt=new Date().toISOString()}}
 await store.put('nonclinical:'+type,JSON.stringify(data));return noStore({ok:true,items:data});
 }catch(e){return noStore({error:e.message},503)}}
