-- Editorial working samples only. These rows have no approval or publication time.
-- A qualified editor must verify sources, rights, Hindi copy and scoring before launch.
insert into public.v1_iq_lessons(slug,version,title,summary,body,questions,source_url,is_starter)
values
('the-over',1,'What makes an over','Recognise which deliveries count.','An over normally has six valid deliveries. A Wide or No ball does not count as one of those six. The umpire calls Over after six valid balls and the ball is dead.',
 '[{"prompt":"How many valid balls normally complete an over?","options":["Six","Five","Eight"],"correct":0,"explanation":"An over is completed after six valid balls."},{"prompt":"Does a Wide count as one of those six valid balls?","options":["No","Yes"],"correct":0,"explanation":"A Wide is not a valid ball for the over count."}]'::jsonb,
 'https://www.lords.org/getmedia/a4ef9f77-2a25-4f5b-a286-4601f08e6334/Laws-of-Cricket-2017-Code-4th-Edition-%282026%29_5.pdf',true),
('boundary-basics',1,'Four or six','Learn how a boundary is scored.','A boundary six needs a ball struck by the bat to first land beyond the boundary without touching the ground inside. A boundary four includes a ball that reaches beyond after grounding within the field. Check the match playing conditions too.',
 '[{"prompt":"A ball struck by the bat first lands beyond the boundary. What is the usual boundary award?","options":["Six","Four","One"],"correct":0,"explanation":"A ball first grounded beyond the boundary can be a boundary six."},{"prompt":"A struck ball rolls along the ground to the boundary. What is the usual boundary award?","options":["Four","Six"],"correct":0,"explanation":"A grounded ball reaching the boundary is normally a four."}]'::jsonb,
 'https://www.lords.org/getmedia/a4ef9f77-2a25-4f5b-a286-4601f08e6334/Laws-of-Cricket-2017-Code-4th-Edition-%282026%29_5.pdf',true),
('calling-runs',1,'Call and respond','Practise clear communication between wickets.','Before running, both batters should watch the ball and communicate. A clear call helps the pair make one decision. This is a practice tip, not a rule of dismissal.',
 '[{"prompt":"What helps a pair decide whether to run?","options":["A clear call and watching the ball","Both batters guessing silently"],"correct":0,"explanation":"Clear communication helps the pair agree quickly."},{"prompt":"What is a good way to practise running calls?","options":["Repeat a short drill with a partner","Only read the scoreboard"],"correct":0,"explanation":"Repetition with a partner makes the call easier to use in play."}]'::jsonb,
 null,true)
on conflict(slug,version) do nothing;

-- A fictional scenario for the day the draft seed is installed. It remains invisible.
insert into public.v1_match_challenges(challenge_day,version,title,scenario,captain_options,captain_correct,captain_explanation,trivia,squad_pool,squad_budget)
values((now() at time zone 'Asia/Kolkata')::date,1,'Defend the final ball',
 'Fictional practice match: the other side needs four from the last ball. Your scouting note says the striker has repeatedly hit to deep square leg. Where do you put your spare boundary fielder?',
 '["Deep square leg","Short third"]'::jsonb,0,
 'The given scouting note points to deep square leg. In a real match, other factors may change the call.',
 '[{"prompt":"How many runs does the fictional side need?","options":["Four","Two"],"correct":0,"explanation":"The scenario says four."},{"prompt":"Where has this fictional striker repeatedly hit?","options":["Deep square leg","Short third"],"correct":0,"explanation":"The scouting note says deep square leg."}]'::jsonb,
 '[{"id":"p1","name":"Asha","role":"keeper","cost":3},{"id":"p2","name":"Dev","role":"bat","cost":3},{"id":"p3","name":"Kiran","role":"bowl","cost":3},{"id":"p4","name":"Mina","role":"allround","cost":3},{"id":"p5","name":"Ravi","role":"bat","cost":2},{"id":"p6","name":"Sana","role":"bowl","cost":2},{"id":"p7","name":"Tara","role":"bat","cost":4}]'::jsonb,15)
on conflict(challenge_day,version) do nothing;
