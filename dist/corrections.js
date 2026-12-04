import {speculative} from './guards.js';
import {append,resolve,minute,ranks} from './memory.js';
import {dayStart,dateIn,clock} from './dates.js';

const normalize = s => s.toLowerCase().replace(/[^\w:.]+/g,' ').trim();
const triggers = [
 [/\b(?:rollback|rolled back|roll back|revert(?:ed)?|backout|backed out)\b/i, /\b(?:rollback|rolled back|revert)/i],
 [/\b(?:redeploy\w*|re-deploy\w*|restor\w*|recovery deployment)\b/i, /\b(?:redeploy|restor)/i],
 [/\b(?:promot\w*|rollout)\b/i, /promot/i],
 [/\bbaseline\b/i, /baseline/i]
];
function fieldPair(text, regex, convert){
 const tokens=[...text.matchAll(regex)].map(m=>({v:convert(m[0]),start:m.index,end:m.index+m[0].length}));
 if(tokens.some(t=>typeof t.v==='number'&&!Number.isFinite(t.v)))return {ambiguous:true};
 if(tokens.length===0)return {};
 if(tokens.length===1)return {single:tokens[0].v};
 if(tokens.length!==2)return {ambiguous:true};
 const [a,b]=tokens,between=text.slice(a.end,b.start).toLowerCase(),before=text.slice(0,a.start).toLowerCase();
 if(/\b(?:not|instead of|rather than|not at|was listed as|incorrectly recorded as)\b/.test(between))return {old:b.v,next:a.v};
 if(/\b(?:to|actually|instead|should|correct|really|was wrong|meant|now|make that|use)\b|[→>]/.test(between)||/\b(?:not|from|wrong|originally)\s*$/.test(before))return {old:a.v,next:b.v};
 if(/\breplace\s*$/i.test(before)&&/\bwith\b/i.test(between))return {old:a.v,next:b.v};
 return {ambiguous:true};
}
export function reportedBy(note){
 const attribution=note.toLowerCase();
 const sources=[
  ['chat','incident-room',/\b(?:slack|team chat|chat|on[- ]call channel|message)\b/],
  ['ticket','incident-ticket',/\b(?:ticket|jira)\b/],
  ['inventory','runtime-agent',/\b(?:inventory|probe|runtime scan)\b/],
  ['deployment','release-controller',/\b(?:release[- ]controller|deployment log|controller journal)\b/]
 ];
 for(const [source,stream,pattern] of sources){
  const match=attribution.match(pattern);
  if(!match)continue;
  const before=attribution.slice(0,match.index),after=attribution.slice(match.index+match[0].length);
  if(/(?:according to|reported (?:by|via|in)|(?:report|correction|note|message) from|(?:read|saw|heard) (?:in|on)|from|via|per)\s+(?:the |our |a )?$/.test(before))return {source,stream};
  if(/^\s*(?:[:–-]|(?:message |thread |note |report |entry )?(?:says?|said|reports?|confirms?|indicates?|shows?|claims?|suggests?)\b)/.test(after))return {source,stream};
 }
 return null;
}
export function matchCorrection(rows,note,seen=Infinity){
 const result=findCorrection(rows,note,seen);
 return speculative(note)?{...result,status:'what-if',matchStatus:result.status}:result;
}
function findCorrection(rows,note,seen=Infinity){
 const text=note.trim(),lower=text.toLowerCase(),empty={status:'unmatched',candidates:[],target:null,patch:{}};
 if(!text)return empty;
 const revised=new Set(rows.filter(r=>!r.duplicate&&r.seen<=seen).map(r=>r.revises));
 const active=rows.filter(r=>!r.edge&&!r.challenges&&!r.duplicate&&!revised.has(r.id)&&r.seen<=seen);
 const literal=active.find(r=>normalize(r.note)===normalize(text));
 if(literal)return {...empty,status:'duplicate',target:literal.id,candidates:[literal]};
 const ids=[...new Set((text.match(/\bEV[- ]?\d+\b/ig)||[]).map(id=>'EV-'+id.match(/\d+/)[0].padStart(3,'0')))];
 const times=fieldPair(text,/\b\d{1,2}:\d{2}\b/g,v=>minute(v.padStart(5,'0')));
 const versions=fieldPair(text,/\b\d{1,2}\.\d{1,2}(?:\.\d{1,3})?\b/g,v=>v);
 const env=/\b(?:stage|staging|preprod)\b/.test(lower)?'staging':/\b(?:prod|production|live)\b/.test(lower)?'production':null;
 const service=/\b(?:payments?|payment processor)\b/.test(lower)?'payments':/\bcheckout\b/.test(lower)?'checkout':null;
 const source=reportedBy(note)||ids.length?null:/\b(?:chat|slack|message|on.call channel)\b/.test(lower)?'chat':/\b(?:inventory|scan|probe)\b/.test(lower)?'inventory':/\b(?:controller|deployment log|release log)\b/.test(lower)?'deployment':null;
 const anchor=triggers.find(([pattern])=>pattern.test(text));
 const duplicateWords=/\b(?:same|duplicate|copy|already|repeat|resend|repost|retransmi|forwarded|again|re-sent|resent|re-send)\w*\b/i.test(text);
 if(/\b(?:billing|shipping|redis|mysql|auth|orders|catalog service)\b/i.test(text)||ids.some(id=>!active.some(r=>r.id===id)))return empty;
 // Refuse an unknown named service instead of choosing a similar event in another service.
 const qualifiers=[...lower.matchAll(/\b([a-z][a-z-]*)\s+(?:production|prod|staging)\b/g)].map(m=>m[1]);
 const grammar=new Set('a an the in on for from to of our their this that at correct amend update fix my its is has and or with previous original new reported by running put puts placed moved moves switched deployed restored returned'.split(' '));
 if(qualifiers.some(w=>!grammar.has(w)&&!['payments','payment','checkout'].includes(w)))return empty;
 const candidates=active.filter(r=>(!ids.length||ids.includes(r.id))&&(!env||r.env===env)&&(!service||r.service===service)&&(!source||r.source===source)&&(!anchor||anchor[1].test(r.note)||anchor[1].test(r.originNote||''))&&(times.old==null||clock(r.from)===clock(times.old))&&(!versions.old||r.value===versions.old));
 if(!candidates.length)return empty;
 const scoped=candidates.filter(r=>(times.single==null||clock(r.from)===clock(times.single))&&(!versions.single||r.value===versions.single));
 if(duplicateWords && scoped.length===1 && (ids.length || source || anchor) && !times.next && !versions.next)return {...empty,status:'duplicate',target:scoped[0].id,candidates:scoped};
 let pool=candidates;
 // A single time can identify the original when the version is what changed, and vice versa.
 if(!ids.length && times.single!=null && (versions.next||versions.single) && candidates.some(r=>clock(r.from)===clock(times.single)))pool=candidates.filter(r=>clock(r.from)===clock(times.single));
 if(!ids.length && versions.single && (times.next!=null||times.single!=null) && pool.some(r=>r.value===versions.single))pool=pool.filter(r=>r.value===versions.single);
 const ambiguous=ids.length>1||times.ambiguous||versions.ambiguous||/\b(?:maybe|either|might|unsure|not sure|possibly|or)\b/i.test(text);
 const nextClock=times.next??times.single, nextValue=versions.next??versions.single;
 const date=dateIn(text,rows.length?Math.max(...rows.map(r=>r.seen)):0);
 const fieldValues={clock:nextClock,value:nextValue,date};
 if(ambiguous || pool.length!==1 || (!ids.length&&!anchor&&!source&&times.old==null&&!service)){
   return {...empty,status:'clarify',candidates:pool,fields:ambiguous?{}:fieldValues};
 }
 const target=pool[0], patch=correctionFields(target,fieldValues);
 if(!Object.keys(patch).length){
  if((ids.length||source||anchor) && (duplicateWords||nextValue||nextClock!=null))return {...empty,status:'duplicate',target:target.id,candidates:pool};
  return {...empty,status:'clarify',candidates:pool,fields:fieldValues};
 }
 return {...empty,status:'match',target:target.id,candidates:pool,patch,fields:fieldValues};
}
export function correctionFields(target,fields={}){
 const out={};
 if(Number.isInteger(fields.clock)||Number.isInteger(fields.date)){
  const from=(fields.date??dayStart(target.from))+(fields.clock??(target.from-dayStart(target.from)));
  if(from!==target.from)out.from=from;
 }
 if(fields.value&&fields.value!==target.value)out.value=fields.value;
 return out;
}
export function amend(rows,id,patch,note,seen,reporter={source:'operator',stream:'manual-entry'},confirms=null){
 const old=rows.find(r=>r.id===id);
 if(!old||old.edge||old.duplicate||old.challenges||old.seen>seen||rows.some(r=>r.revises===id&&!r.duplicate))throw Error('This source has changed. Match your note against the latest evidence.');
 if(speculative(note))throw Error('A hypothetical can only be simulated.');
 if(!Object.keys(patch).length||Object.keys(patch).some(k=>!['from','value','until'].includes(k)))throw Error('Choose a different effective interval or Python version.');
 const {source,stream}=reporter;
 const attributed=reportedBy(note);
 if(attributed&&ranks[source]>ranks[attributed.source])throw Error('Record this report under its stated source. A separate source can confirm it afterward.');
 if(!Object.hasOwn(ranks,source)||!stream?.trim())throw Error('Identify the source of this correction.');
 const qualifies=ranks[source]>=ranks[old.source] && source!=='operator';
 if(confirms&&!qualifies)throw Error('Confirmation needs a source at least as authoritative as the original.');
 return append(rows,[{service:old.service,env:old.env,from:old.from,until:old.until,value:old.value,...patch,
   source,stream:stream.trim(),reported:true,originNote:old.originNote||old.note,note,
   lineage:old.lineage||old.source+'|'+old.stream,...(qualifies?{revises:id}:{challenges:id}),...(confirms?{confirms}:{})}],seen);
}
export function simulate(rows,id,patch,seen){
 const old=rows.find(r=>r.id===id);
 if(!old)throw Error('Choose a source to simulate.');
 return amend(rows,id,patch,'Simulation of '+id,seen,{source:old.source==='operator'?'ticket':old.source,stream:old.stream});
}
export function impact(before,after,record){
 const {service,env,seen}=record;
 const scope=[...before,...after].filter(r=>!r.edge&&r.service===service&&r.env===env&&r.seen<=seen);
 const marks=[...new Set(scope.flatMap(r=>[r.from,r.until].filter(Number.isInteger)))].sort((a,b)=>a-b);
 const describe=(rows,t)=>{const a=resolve(rows,service,env,t,seen);return a.value||a.state;};
 const ranges=[];
 for(let i=0;i<marks.length;i++){
  const start=marks[i],end=marks[i+1]??Infinity,old=describe(before,start),next=describe(after,start);
  if(old===next)continue;
  const last=ranges.at(-1);
  if(last&&last.end===start&&last.old===old&&last.next===next)last.end=end;
  else ranges.push({start,end,old,next});
 }
 const first=ranges[0], changed=first?first.start+(first.end-first.start>1?1:0):record.from;
 const unchanged=[615,...marks,marks[0]-1].find(t=>Number.isFinite(t)&&describe(before,t)===describe(after,t)&&describe(after,t)!=='unknown');
 return {ranges,changed,unchanged,describeAt:t=>[describe(before,t),describe(after,t)]};
}
