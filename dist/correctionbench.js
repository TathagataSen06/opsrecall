import {blindCases} from './blind.js';
import {seed,rollback} from './scenario.js';
import {append} from './memory.js';
import {matchCorrection} from './corrections.js';
export function evaluateCorrections(cases=blindCases){
 const rows=append(seed(),rollback,640).records;
 return cases.map(c=>{
  const r=matchCorrection(rows,c.text);
  const target=r.target||null;
  const patch=r.patch||{};
  const pass=r.status===c.expected && target===c.target &&
    (c.expected!=='match'||(patch.from===c.from && patch.value===c.value));
  return {...c,actual:r.status,selected:target,pass,patch,
   wrongEdit:r.status==='match'&&(c.expected!=='match'||target!==c.target||!pass)};
 });
}
