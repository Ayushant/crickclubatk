export type Role = 'batter' | 'bowler' | 'fielder';
export type Goal = 'technique' | 'consistency' | 'match-ready';
export type Drill = { id: string; title: string; minutes: number; instructions: string; safety: string };
export const catalogueVersion = 'editorial-draft-2026-12-04';

const catalogue: Record<Role, Drill[]> = {
  batter: [
    { id: 'bat-stance', title: 'Set your stance', minutes: 5, instructions: 'Mark a crease, settle into a comfortable balanced stance, and check that you can move either foot without falling forward.', safety: 'Use a clear practice area and stop if movement hurts.' },
    { id: 'bat-shadow', title: 'Shadow the front foot drive', minutes: 10, instructions: 'Without a ball, step towards a marked line and swing through slowly. Reset your balance after each repetition.', safety: 'Keep others outside the bat swing area.' },
    { id: 'bat-feed', title: 'Controlled underarm feeds', minutes: 15, instructions: 'Ask an adult partner to feed soft balls underarm. Focus on watching the ball and landing in balance, then swap roles.', safety: 'Wear suitable protection for the ball and distance used.' },
  ],
  bowler: [
    { id: 'bowl-target', title: 'Choose a landing target', minutes: 5, instructions: 'Place a flat marker on a safe practice pitch and identify the length you want to hit.', safety: 'Check the run-up and landing area for obstacles.' },
    { id: 'bowl-walk', title: 'Walk-through alignment', minutes: 10, instructions: 'Walk through your approach at low effort and finish facing the target. Rest between sets.', safety: 'Do not bowl through pain or increase workload suddenly.' },
    { id: 'bowl-sets', title: 'Measured target sets', minutes: 15, instructions: 'Bowl a short set at comfortable effort. Record how many deliveries land near your marker, then take a break.', safety: 'Stop for pain, dizziness or unusual fatigue.' },
  ],
  fielder: [
    { id: 'field-ready', title: 'Ready position', minutes: 5, instructions: 'Practise a low, balanced ready position with your eyes on a partner, then relax and reset.', safety: 'Use a dry, even surface.' },
    { id: 'field-roll', title: 'Ground ball pickup', minutes: 10, instructions: 'Have a partner roll a soft ball slowly. Move behind its path, gather with two hands and return underarm.', safety: 'Keep throws away from bystanders.' },
    { id: 'field-throw', title: 'Accuracy throws', minutes: 15, instructions: 'Throw at a broad safe target from a comfortable distance. Count accurate returns and rest between sets.', safety: 'Avoid forceful throws if your shoulder or elbow hurts.' },
  ],
};

export function practicePlan(role: Role, goal: Goal, availableMinutes: 15 | 25 | 40) {
  const options = catalogue[role];
  const review: Drill = { id: `${role}-review`, title: 'Review and reset', minutes: 10, instructions: 'Write down one thing that felt reliable and one cue for your next practice or match. Leave time to cool down.', safety: 'Rest if you feel tired or unwell.' };
  const drills = availableMinutes === 15 ? options.slice(0, 2) : availableMinutes === 25 ? [...options.slice(0, 2), review] : [...options, review];
  const cues: Record<Goal, string> = { technique: 'Choose one technique cue for your next match', consistency: 'Record a repeatable cue for your next match', 'match-ready': 'Choose one match decision to practise next time' };
  const checklist = ['Check the space and your kit', 'Warm up at a comfortable pace', cues[goal]];
  return { drills, checklist };
}
