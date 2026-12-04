import type { NextConfig } from 'next';
const config:NextConfig={async headers(){return [{source:'/:path*',headers:[
  {key:'X-Content-Type-Options',value:'nosniff'},
  {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
  {key:'X-Frame-Options',value:'SAMEORIGIN'},
  {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'},
]} ,{source:'/club/:path*',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'}]},{source:'/account/:path*',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'}]},{source:'/checkout/:path*',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'}]},{source:'/admin/:path*',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'}]}]}};
export default config;
