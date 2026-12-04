import { PublicHeader,PublicFooter } from '@/components/public-header';
import { OrderResult } from '@/components/order-result';
export default async function Result({searchParams}:{searchParams:Promise<{order?:string}>}){const q=await searchParams;return <><PublicHeader/><main className="container"><div className="page-header"><span className="eyebrow">Order status</span><h1>Checking your payment.</h1></div><div className="section divider content-narrow"><OrderResult orderId={q.order||''}/></div></main><PublicFooter/></>}
