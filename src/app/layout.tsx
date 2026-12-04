import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata={title:'Atkind Play Cricket Club',description:'A useful cricket activity, guidance and people to participate with every week.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
