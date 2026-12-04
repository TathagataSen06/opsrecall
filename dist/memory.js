import {unknownScope} from './guards.js';
import {clock,dayStart,dateIn,todayUTC,nowUTC} from './dates.js';
import { model,scopeModels } from './model.js';

export const ranks = {deployment: 3, inventory: 3, ticket: 2, chat: 1, operator: 0};
export const sourceLabels = {deployment:'Deployment log', inventory:'Runtime inventory', ticket:'Incident ticket', chat:'Team chat', operator:'Operator report'};
export const services = ['payments', 'checkout'];
export const environments = ['production', 'staging'];
export const day = '2026-12-02';
export const time = clock;
export function minute(s) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)) return NaN;
  const [h,m] = s.split(':').map(Number);
  return h * 60 + m;
}
const identity = r => [r.service,r.env,r.from,r.until,r.value,r.source,r.stream,r.revises||'',r.challenges||'',r.confirms||''].join('|');
export function append(records, inputs, seen) {
  const result = [...records], added = [];
  for (const input of inputs) {
    const r = {...input, seen, id:'EV-'+String(result.filter(x=>!x.edge).length+1).padStart(3,'0')};
    if (!services.includes(r.service) || !environments.includes(r.env) || !Object.hasOwn(ranks,r.source) ||
        !Number.isInteger(r.from) || Math.abs(r.from)>500000000 || !Number.isInteger(seen) || Math.abs(seen)>500000000 ||
        (r.until != null && (!Number.isInteger(r.until) || r.until <= r.from || Math.abs(r.until)>500000000)) ||
        !/^\d{1,2}\.\d{1,2}(\.\d{1,3})?$/.test(r.value) || !r.note?.trim() || !r.stream?.trim()) throw new Error('Check the version, time range, source, and original note.');
    if(r.revises || r.challenges) {
      const old=result.find(x=>x.id===(r.revises||r.challenges));
      if(!old || old.edge || old.duplicate || old.challenges || old.service!==r.service || old.env!==r.env || old.seen>seen || (r.revises&&r.challenges))throw Error('Choose an active source record from the same scope.');
      if(r.reported&&result.some(x=>!x.duplicate&&x.revises===old.id))throw Error('This source already has an amendment.');
      if(r.revises && (ranks[r.source]<ranks[old.source] || (!r.reported && (r.stream!==old.stream||r.source!==old.source))))throw Error('The correcting source has insufficient authority.');
      if(r.confirms){
        const challenged=result.find(x=>x.id===r.confirms&&x.challenges===old.id&&!x.duplicate&&x.seen<=seen);
        if(!r.revises||!challenged||challenged.value!==r.value||challenged.from!==r.from||challenged.until!==r.until)throw Error('Confirm the same reported fields with a qualifying source.');
      }
    }
    const duplicate=result.find(x=>!x.duplicate && identity(x)===identity(r) && !result.some(v=>v.revises===x.id && !v.duplicate));
    if(duplicate && duplicate.seen>seen)throw new Error('This duplicate predates the original receipt. Amend its receipt history separately.');
    r.duplicate = duplicate?.id || null;
    const previous=resolve(result,r.service,r.env,r.from,seen);
    if(r.duplicate)r.decision='Reject duplicate';
    else if(r.challenges)r.decision='Hold competing correction';
    else if(r.revises)r.decision='Modify prior record';
    else if(!previous.winners.length&&!previous.conflicts.length)r.decision=result.some(x=>x.service===r.service && x.seen<=seen && x.env!==r.env)?'Coexist across environments':'Establish runtime';
    else if(previous.value===r.value)r.decision='Corroborate runtime';
    else {
      const next=resolve([...result,r],r.service,r.env,r.from,seen);
      r.decision=next.state==='disputed'?'Hold for review':next.value===r.value?'Replace effective runtime':'Retain conflicting claim';
    }
    result.push(r); added.push(r);
  }
  return {records:result, added};
}
export function resolve(records, service, env, at, known=Infinity) {
  const visible=records.filter(r=>!r.edge && r.seen<=known && r.service===service && r.env===env && !r.duplicate);
  const amended=new Set(visible.map(r=>r.revises).filter(Boolean));
  const lineage=r=>r.lineage||r.source+'|'+r.stream;
  const pending=visible.filter(r=>{
    if(!r.challenges||amended.has(r.challenges))return false;
    const target=visible.find(x=>x.id===r.challenges);
    if(!target||at<Math.min(r.from,target.from)||at>=Math.max(r.until??Infinity,target.until??Infinity))return false;
    return !visible.some(x=>!x.challenges&&!amended.has(x.id)&&lineage(x)===lineage(target)&&x.from>Math.max(r.from,target.from)&&x.from<=at);
  });
  const candidates=visible.filter(r=>!r.challenges && !amended.has(r.id) && r.from<=at && (r.until==null || at<r.until));
  // Each reporting stream describes a sequence of states. Equal-time competing claims remain visible.
  const latest = new Map();
  for(const r of candidates) latest.set(lineage(r),Math.max(latest.get(lineage(r))??-Infinity,r.from));
  const active=candidates.filter(r=>r.from===latest.get(lineage(r))).sort((a,b)=>ranks[b.source]-ranks[a.source] || b.from-a.from || a.id.localeCompare(b.id));
  if(!active.length) return {state:'unknown',value:null,winners:[],conflicts:[],confidence:'No evidence',pending};
  const head=active[0], peers=active.filter(r=>ranks[r.source]===ranks[head.source] && r.from===head.from);
  if(new Set(peers.map(r=>r.value)).size>1) return {state:'disputed',value:null,winners:[],conflicts:active,confidence:'Unresolved',pending};
  const conflicts=active.filter(r=>r.value!==head.value);
  const lastObserved=Math.max(...active.filter(r=>r.value===head.value).map(r=>r.from));
  const age=at-lastObserved;
  return {state:'resolved',lastObserved,age,stale:age>=1440||at>nowUTC(),pending,value:head.value,winners:active.filter(r=>r.value===head.value),conflicts,
    confidence:ranks[head.source]<=1?'Tentative':(conflicts.length||pending.length)?'Qualified':ranks[head.source]===3?'Strong':'Moderate'};
}
function classify(text, m) {
  const tokens=(text.toLowerCase().match(/[a-z]+/g)||[]).filter(w=>Object.hasOwn(m.vocab,w));
  if(!tokens.length) return {label:null,margin:0};
  const scores=m.priors.map((base,i)=>({label:m.labels[i],score:tokens.reduce((sum,w)=>sum+m.weights[i][m.vocab[w]],base)})).sort((a,b)=>b.score-a.score);
  return {label:scores[0].label,margin:scores[0].score-scores[1].score};
}
export function intent(text){return classify(text,model).label||'unsupported';}
export function parseQuestion(q, current) {
  const text=q.trim().toLowerCase();
  const reference=current.today??todayUTC();
  const qualifier=/\b(?:known (?:by|at|on)|(?:we |team )?(?:know|knew)(?: (?:at|by|on))?|as recorded (?:at|by)|with evidence (?:by|at)|as of)\s+((?:(?:yesterday|today|tomorrow|\d{4}-\d{2}-\d{2}|\d{1,2} [a-z]+(?: \d{4})?)(?: at)?\s*)?(?:\d{1,2}:\d{2})?|\d{1,2}:\d{2})/i;
  const knowledge=text.match(qualifier);
  const remaining=knowledge?text.replace(knowledge[0],' '):text;
  const clockOf=(m)=>minute(m.padStart(5,'0'));
  const effectiveDate=dateIn(remaining,reference);
  if(effectiveDate==null&&/\b(?:19|20)\d{2}\b/.test(remaining))throw Error('Enter a full date, such as 2027-01-10.');
  const knownDate=knowledge?dateIn(knowledge[1],reference):null;
  const knownClock=knowledge?.[1].match(/\b\d{1,2}:\d{2}\b/)?.[0];
  const explicitTime=remaining.match(/\b\d{1,2}:\d{2}\b/g)||[];
  if(explicitTime.length>1)throw Error('Use one effective time and an optional “known by” cutoff.');
  const queryDay=effectiveDate??(knownDate!=null && !explicitTime.length?knownDate:dayStart(current.at));
  const known=knowledge && (knownClock||knownDate!=null)?(knownDate??queryDay)+(knownClock?clockOf(knownClock):1439):current.known??Infinity;
  const at=explicitTime.length?queryDay+clockOf(explicitTime[0]):/\boutage|incident\b/.test(remaining)?615:effectiveDate==null&&knownDate!=null?known:effectiveDate!=null?queryDay+1439:/\b(now|currently|latest|today)\b/.test(remaining)?reference+1439:current.at;
  if(!(Number.isInteger(known)||known===Infinity)||!Number.isInteger(at))throw Error('Use a valid UTC time.');
  const relationship=text.match(/\b(checkout|payments|settlement-worker|web-store)\b.{0,35}?\b(?:depend(?:s|ed)? on|call(?:s|ed)?|use[ds]?)\s+(?:the )?(payments|checkout)\b/);
  if(/\b(?:redis|postgres(?:ql)?|nodejs|node\.js|java|mysql|kubernetes|latency|cpu)\b/.test(text))throw Error('This case covers Python runtime observations.');
  const mentions=unknownScope(text);
  if(mentions.length){const e=Error('Unrecognized wording or scope: '+mentions.join(', ')+'. Choose a supported scope or rephrase.');e.code='clarify-scope';throw e;}
  const queryServices=relationship?[relationship[2]]:services.filter(s=>s==='payments'?/\bpayments?\b/.test(text):/\bcheckout\b/.test(text));
  if(!relationship&&/\b(?:settlement-worker|web-store)\b/.test(text)){const e=Error('That service has catalog relationships only. Choose payments or checkout for a runtime.');e.code='clarify-scope';throw e;}

  if(queryServices.length>1 || (/\bprod(?:uction)?\b/.test(text) && /\bstag(?:ing|e)\b/.test(text))) throw new Error('Choose one service and one environment per question.');
  if(/\b(?:why|how).*\b(?:fail(?:ed|ure)?|crash(?:ed)?|caused?)\b|\b(?:billing|shipping|redis|mysql|kubernetes|java|nodejs|auth|postgresql|latency|cpu)\b/.test(text))throw new Error('This case covers Python runtimes and their evidence for payments and checkout.');
  const kind=relationship||/\b(?:downstream|dependents|depends on|depended on)\b/.test(text)?'dependencies':knowledge && !/depend|downstream/.test(text)?'runtime':intent(text);
  if(kind==='unsupported' || /\b(redis|postgres|nodejs|node\.js|java|mysql|inventory service|auth service)\b/.test(text)) throw new Error('Ask about the Python runtime, its evidence, or dependent services for payments or checkout.');
  return {kind,consumer:relationship?.[1]||null,known,service:queryServices[0]||current.service,env:/\bstag(?:ing|e)\b/.test(text)?'staging':/\bprod(?:uction)?\b/.test(text)?'production':current.env,at};
}
export function extract(note) {
  // Extraction only proposes fields; every assertion is explicitly reviewed before insertion.
  const versions=[...note.matchAll(/\b(\d{1,2}\.\d{1,2}(?:\.\d{1,3})?)\b/g)].map(m=>m[1]);
  const times=[...note.matchAll(/\b(\d{1,2}:\d{2})\b/g)].map(m=>minute(m[1].padStart(5,'0')));
  if(new Set(versions).size!==1 || times.length!==1 || !Number.isFinite(times[0]) || /\b(not|never|might|maybe|unconfirmed|planned)\b/i.test(note)) return null;
  const fields={value:versions[0],from:times[0]};
  for(const [field,m] of Object.entries(scopeModels)){
    const result=classify(note,m);
    if(result.label && result.label!=='unspecified' && result.margin>1.5)fields[field]=result.label;
  }
  return fields;
}
