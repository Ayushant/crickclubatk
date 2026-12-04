import { PublicHeader,PublicFooter } from '@/components/public-header';
import { SampleActivity } from '@/components/sample-activity';
import type { Route } from '@/lib/config';
export default async function Sample({searchParams}:{searchParams:Promise<{route?:string}>}){const query=await searchParams;const route:Route=query.route==='cricket_at_home'||query.route==='matchroom'?query.route:'play_better';return <><PublicHeader/><main className="container"><div className="page-header"><span className="eyebrow">Open sample</span><h1>One useful decision.</h1><p>Try a route activity. Your notes stay in this browser; a private saved record is part of membership.</p></div><div className="section divider"><SampleActivity route={route}/></div></main><PublicFooter/></>}
