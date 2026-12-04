import 'server-only';
import { createHmac,timingSafeEqual } from 'node:crypto';
function credentials(){const id=process.env.RAZORPAY_KEY_ID;const secret=process.env.RAZORPAY_KEY_SECRET;if(!id||!secret)throw new Error('Payment provider unavailable');return {id,secret};}
export function paymentReady(){return process.env.PAYMENTS_ENABLED==='true'&&!!(process.env.RAZORPAY_KEY_ID&&process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID===process.env.RAZORPAY_KEY_ID&&process.env.RAZORPAY_KEY_SECRET&&process.env.RAZORPAY_WEBHOOK_SECRET);}
export function verifyHmac(message:string,signature:string,secret:string){const expected=createHmac('sha256',secret).update(message).digest('hex');const a=Buffer.from(expected,'hex');const b=Buffer.from(signature,'hex');return a.length===b.length&&timingSafeEqual(a,b);}
export function verifyCheckout(orderId:string,paymentId:string,signature:string){const {secret}=credentials();return verifyHmac(`${orderId}|${paymentId}`,signature,secret);}
export function verifyWebhook(raw:string,signature:string){const secret=process.env.RAZORPAY_WEBHOOK_SECRET;if(!secret)return false;return verifyHmac(raw,signature,secret);}
export async function razorpayApi(path:string,init?:RequestInit){const {id,secret}=credentials();const response=await fetch(`https://api.razorpay.com/v1${path}`,{...init,headers:{authorization:`Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,'content-type':'application/json',...init?.headers},cache:'no-store'});const body=await response.json();if(!response.ok)throw new Error(`Razorpay HTTP ${response.status}`);return body;}
