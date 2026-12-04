import {guardCases} from './guardcases.js';
import {append,parseQuestion,resolve} from './memory.js';
import {amend,matchCorrection,reportedBy} from './corrections.js';
import {speculative} from './guards.js';
import {seed,rollback} from './scenario.js';
const context={service:'payments',env:'production',at:615};
export function evaluateGuards(){
 const records=append(seed(),rollback,640).records;
 return guardCases.map(c=>{
  let actual,service,env,value,target,proposed;
  if(speculative(c.text))actual=matchCorrection(records,c.text).status;
  else if(c.kind==='query'){
   try{
    const query=parseQuestion(c.text,context);
    service=query.service;env=query.env;
    const answer=resolve(records,service,env,query.at,query.known);
    value=answer.value;actual='answer';
   }catch(e){actual=e.code||'unsupported';}
  }else{
   const match=matchCorrection(records,c.text);actual=match.status;target=match.target;proposed=match.patch.from;
   if(match.status==='match'){
    const reporter=c.source?{source:c.source,stream:'test-report'}:reportedBy(c.text)||undefined;
    try{actual=amend(records,match.target,match.patch,c.text,1980,reporter).added[0].challenges?'competing':'amend';}
    catch(e){actual='review';}
   }
  }
  const wrongScope=c.kind==='query'&&actual==='answer'&&(c.expected==='clarify-scope'||(c.service&&c.service!==service)||(c.env&&c.env!==env));
  // Directly cited IDs and a single explicit clock can be checked independently of the matcher.
  const cited=c.text.match(/\bEV-\d+\b/i)?.[0].toUpperCase();
  const clock=c.text.match(/\b(\d{1,2}):(\d{2})\b/);
  const wrongTarget=['amend','competing'].includes(actual)&&((cited&&target!==cited)||(clock&&proposed!==Number(clock[1])*60+Number(clock[2])));
  return {...c,actual,serviceRead:service,envRead:env,value,pass:actual===c.expected&&!wrongScope&&!wrongTarget,wrongScope:Boolean(wrongScope),wrongEdit:actual==='amend'&&(c.expected!=='amend'||Boolean(wrongTarget))};
 });
}
