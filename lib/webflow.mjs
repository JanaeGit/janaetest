export const SITE='6ad3c4a5847e64a44e31301a';
export const BLOGS='6ad3c4a5847e64a44e313015';
const BASE='https://api.webflow.com/v2';
export async function requestWebflow(path,{method='GET',body}={}){
 const token=process.env.WEBFLOW_API_TOKEN;if(!token)throw new Error('Webflow API token is not configured');
 const response=await fetch(BASE+path,{method,headers:{Authorization:`Bearer ${token}`,accept:'application/json',...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store'});
 let value;try{value=await response.json()}catch{value={}};if(!response.ok){const message=value.message||value.msg||value.error||response.statusText;throw new Error(`Webflow ${response.status}: ${message}`)}return value;
}
export function plain(v,max=10000){return typeof v==='string'?v.slice(0,max):''}
export function slug(s){return plain(s,150).trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'')}
export function safeHTML(html){
 const input=plain(html,120000).replace(/<\s*(script|iframe|object|embed|form|style|svg|math)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,'');
 const allowed=new Set(['p','br','h2','h3','h4','strong','em','u','s','ul','ol','li','blockquote','a','hr']);
 return input.replace(/<\s*(\/?)\s*([a-z0-9-]+)\b([^>]*)>/gi,(full,closing,t,attrs)=>{
  t=t.toLowerCase();if(!allowed.has(t))return '';
  if(closing)return (t==='br'||t==='hr')?'':`</${t}>`;
  if(t==='br'||t==='hr')return `<${t}>`;
  if(t==='a'){
   const hit=attrs.match(/\bhref\s*=\s*(["'])(.*?)\1/i);
   if(!hit)return '<a>';
   let url=hit[2].trim();
   if(!(url.startsWith('/')&&!url.startsWith('//'))&&!/^https?:\/\//i.test(url))return '<a>';
   return `<a href="${url.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}">`;
  }
  return `<${t}>`;
 });
}

export const CAT={'Skin & Aesthetics':'c6528e58072436f81055ab232ae28c1f','Wellness & Weight Management':'11a0786ab7a8ba58f72fa089a713961c','Injectables':'a10c323028837df816b5bee43e100ba9','Primary Care':'8c69bff921d0aaf7392df301cbe43332','Patient Education':'6c8956f9c8efb7b225f33dbc1c381fc6'};
export function fieldsFromForm(d){
 const name=plain(d.name,180).trim();if(!name)throw new Error('Article title is required');
 const tags=plain(d.tags,500).split(',').map(t=>t.trim()).filter(Boolean).slice(0,8).join(', ');
 const category=CAT[d.category]||CAT['Patient Education'];
 const f={name,slug:slug(d.slug||name),'blog-description':plain(d.description,800),'blog-content':safeHTML(d.content),'primary-category':category,'topic-tags':tags,'estimated-reading-minutes':Math.max(1,Math.min(60,Math.round(Number(d.minutes)||5))),'article-byline':plain(d.byline,120)||'Tropic West Health Editorial Team','seo-title':plain(d.seoTitle,180)||name,'seo-meta-description':plain(d.seoDescription,300)||plain(d.description,300)};
 if(d.imageUrl){const url=new URL(plain(d.imageUrl,2000));if(url.protocol!=='https:')throw new Error('Image URL must use HTTPS');f['blog-image']={url:url.href,alt:plain(d.imageAlt,220)||name};}
 if(d.publishDate)f['article-published-date']=new Date(d.publishDate).toISOString();
 return f;
}
