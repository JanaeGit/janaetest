import {requireStaff,noStore} from '../../../lib/security.mjs';
// Nonclinical staff tasks and notes only. Patient records and private clinical information must not be entered here.
export async function GET(request){const bad=await requireStaff(request);if(bad)return bad;return noStore({message:'Team task storage is not configured; Webflow CMS blog editing is separate. Do not enter patient records.'})}
