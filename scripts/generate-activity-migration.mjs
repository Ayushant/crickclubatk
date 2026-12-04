import fs from 'node:fs';
import { activities } from './activities-data.mjs';
if(activities.length!==42)throw new Error('Expected 42 activities');
const esc=s=>`'${String(s).replaceAll("'","''")}'`;
const rows=activities.map(a=>`  (${a.map((v,i)=>i===1||i===2||i===8?String(v):esc(v)).join(',')},'draft')`).join(',\n');
const sql=`-- Original content starts as draft. Publication requires an authorised human review.\ninsert into public.activities(route,week,position,title,purpose,action,observation,next_step,minutes,status) values\n${rows}\non conflict(route,week,position) do nothing;\n`;
fs.writeFileSync('supabase/migrations/20261203212224_draft_activities.sql',sql);
