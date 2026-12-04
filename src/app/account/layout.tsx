import { redirect } from 'next/navigation';
import { verifiedUser } from '@/lib/supabase/server';
import { MemberNav } from '@/components/member-nav';
export default async function AccountLayout({children}:{children:React.ReactNode}){const {user}=await verifiedUser();if(!user)redirect('/login?next=/account/membership');return <div className="member-shell"><MemberNav/><div className="member-main"><header className="utility"><strong>Account</strong><a href="/club">Back to club</a></header><main className="workspace">{children}</main></div></div>}
