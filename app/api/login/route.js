import {getCloudflareContext} from '@opennextjs/cloudflare';
import {verifyLogin,createCookie,noStore,sameOrigin,setupStatus} from '../../../lib/security.mjs';
const MAX_ATTEMPTS=5,WINDOW=15*60;
async function guard(request){
 try{
  const {env}=await getCloudflareContext({async:true});const store=env?.PORTAL_KV;if(!store)return {error:'Staff security storage is unavailable',status:503};
  const ip=(request.headers.get('cf-connecting-ip')||'unknown').slice(0,80);
  const key='login-fail:'+ip;
  const count=Number(await store.get(key)||0);
  if(count>=MAX_ATTEMPTS)return {error:'Too many login attempts. Try again later.',status:429};
  return {store,key,count};
 }catch{return {error:'Staff login security service unavailable',status:503}}
}
export async function POST(request){
 if(!sameOrigin(request))return noStore({error:'Origin rejected'},403);
 if(!setupStatus().configured)return noStore({error:'Portal setup incomplete. Server secrets are required.'},503);
 const check=await guard(request);if(check.error)return noStore({error:check.error},check.status);
 let data;try{data=await request.json()}catch{return noStore({error:'Invalid request'},400)}
 const result=await verifyLogin(data.email,data.password);
 if(!result.ok){await check.store.put(check.key,String(check.count+1),{expirationTtl:WINDOW});return noStore({error:result.reason},401)}
 await check.store.delete(check.key);
 const response=noStore({ok:true,email:'nurse@tropicwesthealth.com'});response.headers.append('Set-Cookie',await createCookie());return response;
}
