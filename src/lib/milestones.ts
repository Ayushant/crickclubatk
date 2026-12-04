export const milestones=[
  {key:'baseline',label:'Adult baseline',week:0,prompt:'Write a short baseline summary from this adult member’s goal and selected route. Include one observation to track, not a performance score.'},
  {key:'week_1_card',label:'Week 1 card',week:1,prompt:'Write a Next Match Card for week one with goal, action, observation, reflection and next step.'},
  {key:'week_1_reflection',label:'Week 1 reflection',week:1,prompt:'Summarise the adult member’s first week and ask one useful reflection question.'},
  {key:'week_2_card',label:'Week 2 card',week:2,prompt:'Write a Next Match Card for week two with goal, action, observation, reflection and next step.'},
  {key:'week_2_reflection',label:'Week 2 reflection',week:2,prompt:'Summarise the adult member’s second week and ask one useful reflection question.'},
  {key:'week_3_card',label:'Week 3 card',week:3,prompt:'Write a Next Match Card for week three with goal, action, observation, reflection and next step.'},
  {key:'week_3_reflection',label:'Week 3 reflection',week:3,prompt:'Summarise the adult member’s third week and ask one useful reflection question.'},
  {key:'week_4_card',label:'Week 4 card',week:4,prompt:'Write a Next Match Card for week four with goal, action, observation, reflection and next step.'},
  {key:'week_4_reflection',label:'Week 4 reflection',week:4,prompt:'Summarise the adult member’s fourth week and ask one useful reflection question.'},
  {key:'final_summary',label:'Final summary',week:5,prompt:'Summarise the four-week adult activity record, name actual completed work, uncertainty and one realistic next step. Do not invent improvement metrics.'},
] as const;
export type MilestoneKey=typeof milestones[number]['key'];
