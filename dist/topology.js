import {dayStart,dateIn} from './dates.js';
import {environments,services,minute} from './memory.js';

const consumers = ['checkout','settlement-worker','web-store','payments'];
export const initialEdges = environments.flatMap((env,j)=>
 [['checkout','payments'],['settlement-worker','payments'],['web-store','checkout']].map(([consumer,service],i)=>({
  edge:true,id:'MAP-00'+(1+j*3+i),consumer,service,env,active:true,from:570,seen:570,
  note:consumer+' calls '+service+' in '+env+'.',source:'inventory',stream:'service-catalog',decision:'Initial service map'
 })));
export function appendEdge(records,input,seen){
 const {consumer,service,env,from,active,note,stream}=input;
 if(!consumers.includes(consumer)||!services.includes(service)||consumer===service||!environments.includes(env)||typeof active!=='boolean'||!Number.isSafeInteger(from)||!Number.isSafeInteger(seen)||!note?.trim()||!stream?.trim())throw Error('Check the endpoints, environment, source, and dates.');
 const existing=records.find(r=>r.edge&&r.consumer===consumer&&r.service===service&&r.env===env&&r.from===from&&r.active===active&&r.stream===stream&&r.seen===seen&&r.note===note);
 if(existing)return {records,added:[existing]};
 const row={...input,edge:true,seen,id:'REL-'+String(1+records.filter(r=>r.edge).length).padStart(3,'0'),source:'inventory',decision:active?'Start dependency':'End dependency'};
 return {records:[...records,row],added:[row]};
}
export function topology(records,service,env,at,known=Infinity){
 const history=[...initialEdges,...records.filter(r=>r.edge)].filter(r=>r.service===service&&r.env===env&&r.from<=at&&r.seen<=known);
 const groups=new Map();for(const r of history){const g=groups.get(r.consumer)||[];g.push(r);groups.set(r.consumer,g);}
 return [...groups].map(([consumer,rows])=>{
  rows.sort((a,b)=>b.from-a.from||b.seen-a.seen);const top=rows[0];
  const citations=rows.filter(r=>r.from===top.from&&r.seen===top.seen);
  const status=citations.every(r=>r.active===top.active)?(top.active?'active':'ended'):'disputed';
  return {consumer,status,citations};
 });
}
export function readRelationship(note, reference){
 const rx=/\b(checkout|payments|settlement[- ]worker|web[- ]store)\s+(stopped (?:calling|using)|no longer (?:calls|uses|depends on)|started calling|now calls|calls|depends on)\s+(?:the )?(payments|checkout)\b/i;
 const m=note.match(rx);if(!m)return null;
 const t=note.match(/\b\d{1,2}:\d{2}\b/), date=dateIn(note,reference);
 return {consumer:m[1].toLowerCase().replace(' ','-'),service:m[3].toLowerCase(),active:!/^stopped|^no longer/i.test(m[2]),from:(date??dayStart(reference))+(t?minute(t[0].padStart(5,'0')):0),env:/\bstag(?:e|ing)\b/i.test(note)?'staging':undefined};
}
