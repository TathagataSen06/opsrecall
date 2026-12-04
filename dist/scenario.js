import {append} from './memory.js';
export function claim(from,value,source,stream,note,extra={}) {
  return {service:'payments',env:'production',from,until:null,value,source,stream,note,...extra};
}
export function seed() {
  const rows=[
    claim(570,'3.10','deployment','release-controller','09:30 UTC · Payments production baseline confirmed on Python 3.10.'),
    claim(570,'3.10','inventory','staging-agent','09:30 UTC · Staging inventory reports payments on Python 3.10.',{env:'staging'}),
    claim(570,'3.11','inventory','checkout-agent','09:30 UTC · Checkout production reports Python 3.11.',{service:'checkout'}),
    claim(580,'3.11','deployment','release-controller','09:40 UTC · Payments production promoted to Python 3.11.'),
    claim(600,'3.12','deployment','release-controller','10:00 UTC · Release 1842 completed. Payments production promoted to Python 3.12.'),
    claim(612,'3.11','chat','incident-room','10:12 UTC · I still see Python 3.11 on payments prod. Can someone confirm?')
  ];
  return rows.reduce((all,r)=>append(all,[r],r.from).records,[]);
}
export const rollback=[
  claim(607,'3.10','deployment','release-controller','Controller recovery journal · Payments production rolled back to Python 3.10 at 10:07 UTC.'),
  claim(625,'3.12','deployment','release-controller','Controller recovery journal · Payments production redeployed Python 3.12 at 10:25 UTC.')
];
