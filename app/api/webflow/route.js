import {requireStaff,noStore} from '../../../lib/security.mjs';
import {requestWebflow,SITE,BLOGS,fieldsFromForm,plain} from '../../../lib/webflow.mjs';
const ID=/^[0-9a-f]{24}$/;
export async function GET(request){const bad=await requireStaff(request);if(bad)return bad;const query=new URL(request.url).searchParams;const type=query.get('type');try{
 if(type==='blogs'){const data=await requestWebflow(`/collections/${BLOGS}/items?limit=100`);return noStore({items:data.items||[]})}
 if(type==='pages'){const data=await requestWebflow(`/sites/${SITE}/pages?limit=100`);return noStore({pages:data.pages||[]})}
 if(type==='assets'){const data=await requestWebflow(`/sites/${SITE}/assets?limit=100`);return noStore({assets:data.assets||[]})}
 return noStore({error:'Unknown resource'},400);
 }catch(e){return noStore({error:e.message},502)}}
export async function POST(request){const bad=await requireStaff(request,true);if(bad)return bad;let d;try{d=await request.json()}catch{return noStore({error:'Invalid JSON'},400)};try{
 if(d.action==='save-blog'){const fieldData=fieldsFromForm(d);if(d.id&&!ID.test(d.id))return noStore({error:'Invalid article ID'},400);let item;
  if(d.id){item=await requestWebflow(`/collections/${BLOGS}/items/${d.id}`,{method:'PATCH',body:{fieldData,isDraft:true}})}
  else item=await requestWebflow(`/collections/${BLOGS}/items`,{method:'POST',body:{fieldData,isDraft:true}});
  return noStore({ok:true,item,mode:'draft'});
 }
 if(d.action==='publish-blog'){if(!ID.test(d.id||''))return noStore({error:'Invalid article ID'},400);const published=await requestWebflow(`/collections/${BLOGS}/items/publish`,{method:'POST',body:{itemIds:[d.id]}});return noStore({ok:true,published})}
 if(d.action==='unpublish-blog'){if(!ID.test(d.id||''))return noStore({error:'Invalid article ID'},400);const result=await requestWebflow(`/collections/${BLOGS}/items/live`,{method:'DELETE',body:{itemIds:[d.id]}});return noStore({ok:true,result})}
 if(d.action==='save-seo'){if(!ID.test(d.id||''))return noStore({error:'Invalid page ID'},400);const data=await requestWebflow(`/pages/${d.id}`,{method:'PUT',body:{seo:{title:plain(d.title,180),description:plain(d.description,350)},openGraph:{titleCopied:true,descriptionCopied:true}}});return noStore({ok:true,page:data})}
 if(d.action==='publish-site'){const published=await requestWebflow(`/sites/${SITE}/publish`,{method:'POST',body:{customDomains:['6b05baee081765dff1404235','6b05baee081765dff1404223'],publishToWebflowSubdomain:true}});return noStore({ok:true,published})}
 return noStore({error:'Unknown action'},400);
 }catch(e){return noStore({error:e.message},502)}}
