import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
export async function staffContext(allowed:string[]){const {user}=await verifiedUser();if(!user)return null;const admin=adminDb();const {data:roles}=await admin.from('staff_roles').select('role').eq('user_id',user.id).is('revoked_at',null);return roles?.some(r=>allowed.includes(r.role))?{user,admin,roles:roles.map(r=>r.role)}:null;}
