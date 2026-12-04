export const brand = {
  parent: 'Atkind Play',
  programme: 'Cricket Club',
  assistant: 'CricBuddy',
  supportEmail: 'support@example.invalid',
} as const;

export const plans = {
  club: { name: 'Club', paise: 19900, programme: 0, flexible: 3 },
  player: { name: 'Player', paise: 49900, programme: 10, flexible: 20 },
  circle: { name: 'Coach Circle', paise: 149900, programme: 10, flexible: 50 },
} as const;
export type Plan = keyof typeof plans;
export type Route = 'play_better' | 'cricket_at_home' | 'matchroom';
export const routes: Record<Route, { label: string; summary: string }> = {
  play_better: { label: 'Play Better', summary: 'Practise with a purpose, then carry one clear idea into your next game.' },
  cricket_at_home: { label: 'Cricket at Home', summary: 'Build a simple cricket routine as an adult parent, at home and on your terms.' },
  matchroom: { label: 'Matchroom', summary: 'See the game more clearly through decisions, rules and discussion.' },
};
export function rupees(paise: number) { return `₹${(paise / 100).toLocaleString('en-IN')}`; }
