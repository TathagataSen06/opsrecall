// Written before inspecting the matcher. The selected view is payments / production.
export const guardCases = [
  {kind:'query', text:'Which Python version did recommendations use at 10:08?', expected:'clarify-scope'},
  {kind:'query', text:'What was the payments runtime in the sandbox environment at the time of the outage?', expected:'clarify-scope'},
  {kind:'query', text:'For checkout in UAT, show me the active Python version.', expected:'clarify-scope'},
  {kind:'query', text:'What runtime did we have at 10:08?', expected:'answer', service:'payments', env:'production'},
  {kind:'query', text:'Which Python was checkout using in staging at 10:15?', expected:'answer', service:'checkout', env:'staging'},
  {kind:'correction', text:'Suppose the rollback in EV-007 began at 10:11 instead. Which answers would that affect?', expected:'what-if'},
  {kind:'correction', text:'Would the timeline change if EV-007 took effect at 10:06?', expected:'what-if'},
  {kind:'correction', text:'A message in the incident channel says EV-007 began at 10:09.', expected:'competing', source:'chat'},
  {kind:'correction', text:'The support ticket disputes the timestamp for EV-007. It gives 10:05 as the rollback time.', expected:'competing', source:'ticket'},
  {kind:'correction', text:'The release controller issued a correction for EV-007. The rollback began at 10:09.', expected:'amend', source:'deployment'}
];
