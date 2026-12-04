import { redirect } from 'next/navigation';
import { MemberNav } from '@/components/member-nav';
import { verifiedUser } from '@/lib/supabase/server';
export default async function ClubLayout({children}:{children:React.ReactNode}){const {user}=await verifiedUser();if(!user)redirect('/login?next=/club');return <div className="member-shell"><MemberNav/><div className="member-main"><header className="utility"><strong>Cricket Club</strong><a href="/account/membership">Account</a></header><main className="workspace">{children}</main></div></div>}
