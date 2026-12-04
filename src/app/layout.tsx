import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata={title:'Atkind Play',description:'Cricket, fitness, food, focus and learning in one place.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
