import {noStore,deleteCookie,sameOrigin} from '../../../lib/security.mjs';
export async function POST(request){if(!sameOrigin(request))return noStore({error:'Origin rejected'},403);const r=noStore({ok:true});r.headers.set('Set-Cookie',deleteCookie);return r}
