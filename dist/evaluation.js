import {append,resolve,parseQuestion} from './memory.js';
import {claim} from './scenario.js';

// Fixed evaluation corpus, independent of the demonstration and intent-training examples.
const sourceRows=[
 [540,540,'3.8','deployment','releases','09:00 payments production running Python 3.8',{}],
 [600,600,'3.9','deployment','releases','10:00 payments production deployed Python 3.9',{}],
 [611,612,'3.7','chat','oncall','10:11 payments production on Python 3.7 according to chat',{}],
 [580,581,'3.7','inventory','stage-agent','09:40 payments staging Python 3.7',{env:'staging'}],
 [605,650,'3.8','deployment','releases','10:05 payments production rollback Python 3.8',{}],
 [626,650,'3.9','deployment','releases','10:26 payments production Python 3.9 restored',{}],
 [570,571,'3.8','inventory','probe-a','09:30 checkout production Python 3.8',{service:'checkout'}],
 [570,572,'3.9','inventory','probe-b','09:30 checkout production Python 3.9',{service:'checkout'}],
 [570,630,'3.8','inventory','probe-b','09:30 checkout production corrected to Python 3.8',{service:'checkout',revises:'EV-008'}],
 [660,661,'3.11','ticket','ops','11:00 checkout staging temporary Python 3.11 until noon',{service:'checkout',env:'staging',until:720}]
];
const records=sourceRows.reduce((rows,[from,seen,v,src,stream,note,extra])=>append(rows,[claim(from,v,src,stream,note,extra)],seen).records,[]);
const checks=[
 ['Before first record','payments','production',530,700,'unknown',[]],
 ['Baseline runtime','payments','production',555,700,'3.8',[1]],
 ['Deployment boundary','payments','production',600,620,'3.9',[2]],
 ['Chat contradicts log','payments','production',615,620,'3.9',[2]],
 ['Late rollback arrives','payments','production',615,650,'3.8',[5]],
 ['Before rollback','payments','production',604,700,'3.9',[2]],
 ['Rollback boundary','payments','production',605,700,'3.8',[5]],
 ['Recovery boundary','payments','production',626,700,'3.9',[6]],
 ['Staging isolation','payments','staging',615,620,'3.7',[4]],
 ['Before staging scan','payments','staging',579,700,'unknown',[]],
 ['First checkout scan','checkout','production',580,571,'3.8',[7]],
 ['Equally ranked conflict','checkout','production',615,600,'disputed',[7,8]],
 ['Amended inventory','checkout','production',615,640,'3.8',[7,9]],
 ['Temporary assertion','checkout','staging',719,719,'3.11',[10]],
 ['Expired assertion','checkout','staging',720,725,'unknown',[]],
 ['Missing scope','checkout','staging',600,610,'unknown',[]]
];
const tokens=text=>text.toLowerCase().match(/[a-z]+|\d+(?:[.:]\d+)?/g)||[];
// TF-IDF cosine nearest-document baseline sees only notes available at the knowledge cutoff.
function nearest(docs,q) {
  if(!docs.length) return null;
  const bags=docs.map(r=>tokens(r.note)), terms=[...new Set([...bags.flat(),...tokens(q)])];
  const idf=terms.map(t=>1+Math.log((1+docs.length)/(1+bags.filter(b=>b.includes(t)).length)));
  const vector=b=>terms.map((t,i)=>b.filter(w=>w===t).length*idf[i]);
  const query=vector(tokens(q)), norm=v=>Math.hypot(...v)||1;
  return docs.map((r,i)=>{const v=vector(bags[i]);return [r,v.reduce((n,x,j)=>n+x*query[j],0)/(norm(v)*norm(query))]})
    .sort((a,b)=>b[1]-a[1])[0][0];
}
export function evaluate() {
  return checks.map(([label,service,env,at,known,expected,refs])=>{
    const clock=[Math.floor(at/60),at%60].map(n=>String(n).padStart(2,'0')).join(':');
    const question='Which Python version was running in '+service+' '+env+' at '+clock+'?';
    const query=parseQuestion(question,{at:615,service:'payments',env:'production'});
    const r=resolve(records,query.service,query.env,query.at,known), actual=r.value||r.state;
    const refIds=refs.map(n=>'EV-'+String(n).padStart(3,'0'));
    const citations=(r.state==='disputed'?r.conflicts:r.winners).map(v=>v.id);
    const b=nearest(records.filter(d=>d.seen<=known),question);
    const exact=(a,b)=>[...a].sort().join('|')===[...b].sort().join('|');
    return {label,question,known,expected,actual,refs:refIds,citations,baseline:b?.value||'unknown',baselineRefs:b?[b.id]:[],
      pass:actual===expected, citation:exact(citations,refIds),basePass:(b?.value||'unknown')===expected,baseCitation:exact(b?[b.id]:[],refIds)};
  });
}
