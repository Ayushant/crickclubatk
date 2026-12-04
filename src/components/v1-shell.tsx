import Link from 'next/link';
import type { ReactNode } from 'react';
import './v1-shell.css';

type Section = 'home' | 'tools' | 'explore' | 'progress' | 'profile';
const navigation: { name: string; href: string; key: Section }[] = [
  { name: 'Home', href: '/play', key: 'home' },
  { name: 'Tools', href: '/tools', key: 'tools' },
  { name: 'Explore', href: '/explore', key: 'explore' },
  { name: 'Progress', href: '/progress', key: 'progress' },
  { name: 'Profile', href: '/profile', key: 'profile' },
];

export function V1Shell({ active, children, publicPage = false }: { active: Section; children: ReactNode; publicPage?: boolean }) {
  return <div className="v1-shell">
    <aside className="v1-rail"><Link className="v1-brand" href="/play">atkind <strong>play</strong></Link><nav aria-label="Atkind Play navigation">{navigation.map(item => <Link aria-current={active === item.key ? 'page' : undefined} key={item.key} href={item.href}>{item.name}</Link>)}</nav><div className="v1-rail-end"><p>Make time to play.</p>{publicPage && <Link href="/login?next=/play">Sign in</Link>}</div></aside>
    <div className="v1-content"><header className="v1-mobile-head"><Link className="v1-brand" href="/play">atkind <strong>play</strong></Link>{publicPage && <Link href="/login?next=/play">Sign in</Link>}</header><div className="v1-main">{children}</div></div>
    <nav className="v1-bottom-nav" aria-label="Atkind Play navigation">{navigation.map(item => <Link aria-current={active === item.key ? 'page' : undefined} key={item.key} href={item.href}>{item.name}</Link>)}</nav>
  </div>;
}
