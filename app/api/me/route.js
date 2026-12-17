import {hasSession,noStore,setupStatus} from '../../../lib/security.mjs';
export async function GET(request){return noStore({authenticated:await hasSession(request),email:'nurse@tropicwesthealth.com',...setupStatus()})}
