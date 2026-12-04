import { V1Shell } from '@/components/v1-shell';
import ExploreFeed from './explore-feed';
import { verifiedUser } from '@/lib/supabase/server';
import './explore.css';

export default async function ExplorePage(){const {user}=await verifiedUser();return <V1Shell active="explore" publicPage={!user}><main><p className="v1-kicker">Public cricket space</p><h1 className="v1-page-title">Explore</h1><p className="v1-lede">Reviewed cricket stories and learning from sources with documented rights. Open each item at its original source.</p><hr className="v1-divider"/><ExploreFeed/></main></V1Shell>;}
