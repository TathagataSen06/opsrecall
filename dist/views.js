import {ageText} from './guards.js';
import {dateISO,dayStart,localInput,stampLabel} from './dates.js';
import {resolve,time,ranks,sourceLabels,environments,services} from './memory.js';
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
 clock:'M12 5v7l4 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
 trace:'M2 16h5v-5h5V6h9',graph:'M6 7l6 5 6-7 M12 12l6 6 M6 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M21 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M21 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 plus:'M12 5v14 M5 12h14',doc:'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h5',
 console:'M4 7l5 5-5 5 M12 17h7',layers:'M3 8l9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
 sliders:'M4 7h10m4 0h2M4 17h2m4 0h10 M14 4v6 M8 14v6',
 chat:'M3 4h18v13H9l-5 4v-4H3z M7 8h10 M7 12h6', flask:'M9 3h6 M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3',
 box:'M3 7l9-5 9 5v11l-9 5-9-5z M3 7l9 5 9-5 M12 12v10', check:'M4 12l5 5L20 6',search:'M15.5 15.5L21 21 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0'
};
export const ico=n=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[n]+'"/></svg>';
export const logo='<span class="logo"><svg aria-hidden="true" viewBox="0 0 28 28"><path d="M3 23V12l8-6v11zm10 0V12l10-7v11z" fill="#fff"/></svg></span>';
export const btn=(label,act,cl='',icon='')=>'<button type="button" class="btn '+cl+'" data-action="'+act+'">'+(icon?ico(icon):'')+esc(label)+'</button>';
export const opt=(items,v)=>items.map(i=>'<option value="'+esc(i)+'" '+(i===v?'selected':'')+'>'+esc(i)+'</option>').join('');
export function sourceButton(r) {
 return '<button class="sourcebtn" data-id="'+esc(r.id)+'">'+ico('doc')+'<span class="sourceid">'+esc(r.id)+'</span>'+esc(sourceLabels[r.source])+'</button>';
}
export function chart(s, records, changes=[]) {
 const visible=records.filter(r=>!r.edge && r.seen<=s.known && !r.duplicate && r.service===s.service && r.env===s.env);
 const day=dayStart(s.at);
 const boundaries=visible.flatMap(r=>r.until==null?[r.from]:[r.from,r.until]).filter(t=>t>=day && t<day+1440);
 const start=Math.max(day,Math.floor(Math.min(day+570,s.at,...boundaries)/15)*15);
 const end=Math.min(day+1439,Math.ceil(Math.max(day+645,s.at,...boundaries)/15)*15);
 const minutes=[...new Set([start,end,...boundaries])].sort((a,b)=>a-b);
 const samples=minutes.map(t=>({t,value:resolve(records,s.service,s.env,t,s.known).value}));
 const disagreements=visible.filter(r=>r.from>=start && r.from<=end && resolve(records,s.service,s.env,r.from,s.known).conflicts.some(c=>c.id===r.id));
 const values=[...new Set([...samples.map(p=>p.value),...disagreements.map(r=>r.value)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 const compact=window.matchMedia('(max-width: 580px)').matches;
 const width=compact?370:700,height=198,left=48,right=width-25;
 const x=t=>left+(t-start)/(end-start)*(right-left);
 const y=v=>values.length===1?93:142-values.indexOf(v)*100/Math.max(1,values.length-1);
 let drawing=changes.filter(r=>r.start<end&&r.end>start).map(r=>'<rect class="delta-band" x="'+x(Math.max(start,r.start))+'" y="26" width="'+(x(Math.min(end,r.end))-x(Math.max(start,r.start)))+'" height="133"><title>Answer changed from '+esc(r.old)+' to '+esc(r.next)+'</title></rect>').join('');
 for(const v of values.filter((_,i)=>values.length<=5 || i%Math.ceil(values.length/5)===0)){
  drawing+='<path class="guide" d="M'+left+' '+y(v)+'H'+right+'"/><text class="axis" x="'+(left-12)+'" y="'+(y(v)+4)+'" text-anchor="end">'+esc(v)+'</text>';
 }
 const ticks=compact?3:5;
 for(let i=0;i<=ticks;i++){
  const t=Math.round(start+(end-start)*i/ticks);
  drawing+='<text class="axis" x="'+x(t)+'" y="185" text-anchor="middle">'+time(t)+'</text>';
 }
 let trace='',previous=null;
 for(const sample of samples){
  if(previous?.value)trace+='H'+x(sample.t);
  if(sample.value)trace+=previous?.value?'V'+y(sample.value):'M'+x(sample.t)+' '+y(sample.value);
  previous=sample;
 }
 drawing+='<path class="trace" d="'+trace+'"/>';
 for(const [i,p] of samples.entries()){
  if(p.value && p.value!==samples[i-1]?.value)drawing+='<circle class="step" cx="'+x(p.t)+'" cy="'+y(p.value)+'" r="3"/>';
 }
 for(const r of disagreements){
  const xx=x(r.from),yy=y(r.value);
  drawing+='<path class="disagree" d="M'+(xx-4)+' '+(yy-4)+'l8 8m0-8l-8 8"><title>'+esc(r.id+' reports '+r.value+' at '+time(r.from))+'</title></path>';
 }
 const cursor=x(s.at),current=resolve(records,s.service,s.env,s.at,s.known);
 const flag=Math.max(left+28,Math.min(right-28,cursor));
 drawing+='<path class="cursor" d="M'+cursor+' 28V159"/><text class="callout" text-anchor="middle" x="'+flag+'" y="19">'+time(s.at)+'</text>';
 if(current.value)drawing+='<circle class="point" cx="'+cursor+'" cy="'+y(current.value)+'" r="5"/>';
 if(!values.length)drawing+='<text class="axis" x="'+(width/2)+'" y="99" text-anchor="middle">No evidence in this window</text>';
 const plot='<svg class="plot" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="Python runtime by effective time. Use the time slider to inspect the trace.">'+drawing+'<rect class="hit" data-min="'+start+'" data-max="'+end+'" x="'+left+'" y="24" width="'+(right-left)+'" height="140" fill="transparent"/></svg>';
 return '<section class="chartpanel"><div class="cardhead"><h2>Runtime history</h2><span class="stamp">'+dateISO(s.at)+' UTC</span></div><div class="plotwrap">'+plot+'</div><div class="chartfoot"><div class="legend"><span><i class="linekey"></i>Python version</span>'+(disagreements.length?'<span><i class="crosskey">×</i>Conflicting record</span>':'')+'</div><label>Inspect time <input id="scrub" type="range" aria-label="Inspection time" min="'+start+'" max="'+end+'" value="'+s.at+'"></label></div><form id="ask" class="askrow">'+ico('search')+'<input name="question" aria-label="Ask about a runtime or source" placeholder="Which version ran in staging at 10:15?" required autocomplete="off" maxlength="240"><button class="btn">Ask</button></form></section>';
}
export function inspector(s,r,links){
 const dep=s.kind==='dependencies', relation=s.consumer?links.find(l=>l.consumer===s.consumer):null, title=dep?(s.consumer?s.consumer+' → '+s.service:'Downstream services'):(r.stale?'Last recorded runtime':'Runtime at '+time(s.at)+' UTC');
 const value=dep&&s.consumer?(relation?{active:'Active',ended:'Ended',disputed:'Disputed'}[relation.status]:'Unknown'):dep?(links.filter(l=>l.status==='active').map(l=>l.consumer).join(', ')||'None recorded'):r.value?'Python '+r.value:r.state==='disputed'?'Disputed':'Unknown';
 const claims=(list,kind)=>list.map(c=>'<button class="claim '+kind+'" data-id="'+esc(c.id)+'"><span class="claimhead"><span>'+esc(sourceLabels[c.source])+'</span><span class="sourceid">'+esc(c.id)+'</span></span><span class="claimfact">'+stampLabel(c.from)+' UTC <i>/</i> Python '+esc(c.value)+'</span></button>').join('');
 let rationale='';
 if(dep&&s.consumer)rationale='<p class="detail">'+stampLabel(s.at)+' UTC · '+esc(s.env)+'</p>'+(relation?relation.citations.map(sourceButton).join(''):'No catalog entry at this cutoff.');
 else if(dep)rationale='<p class="detail">Direct consumers of '+esc(s.service)+' at '+stampLabel(s.at)+' UTC.</p>'+links.filter(l=>l.status==='active').flatMap(l=>l.citations).map(sourceButton).join('');
 else if(r.state==='unknown')rationale='<p class="detail">No record covers this scope and time.</p>';
 else if(r.state==='disputed')rationale='<p class="detail">The highest-ranked sources disagree at the same effective time.</p>';
 else if(s.kind==='evidence' || r.conflicts.length){
  const top=r.winners[0],other=r.conflicts[0];
  let reason='The latest active '+sourceLabels[top.source].toLowerCase()+' supports this version.';
  if(other && top.from===other.from && top.source===other.source)reason='The records disagree on the runtime.';
  else if(other && ranks[top.source]===ranks[other.source])reason='The newer '+sourceLabels[top.source].toLowerCase()+' takes precedence.';
  else if(other)reason='The '+sourceLabels[top.source].toLowerCase()+' carries more weight than the '+sourceLabels[other.source].toLowerCase()+' report.';
  rationale='<p class="detail">'+esc(reason)+'</p>';
 }
 if(!dep&&r.state==='resolved')rationale+='<p class="detail freshness">Last observed '+stampLabel(r.lastObserved)+' UTC · '+ageText(r.age)+' before the requested time.'+(r.stale?' Continued operation at the requested time is unverified.':'')+'</p>';
 if(!dep&&r.pending?.length)rationale+='<div class="conflicts"><h3>Awaiting confirmation</h3>'+r.pending.map(sourceButton).join(' ')+'</div>';
 return '<aside class="inspector"><div class="inspecttitle">'+esc(title)+'</div><h2 class="answer">'+esc(value)+'</h2>'+(!dep && r.state!=='unknown'?'<div class="strength">Confidence <span>'+esc(r.confidence)+'</span></div>':'')+rationale+(r.winners.length&&!dep?'<div class="claimlist">'+claims(r.winners,'support')+'</div>':'')+(r.conflicts.length&&!dep?'<div class="conflicts"><h3>Conflicting '+(r.conflicts.length===1?'record':'records')+'</h3>'+claims(r.conflicts,'conflict')+'</div>':'')+'</aside>';
}
export function ledger(records,full,s){
 const matches=r=>(!s.filter||r.source===s.filter)&&(!s.term||[r.id,r.note,r.stream,r.service,r.env,r.value,r.consumer].join(' ').toLowerCase().includes(s.term.toLowerCase()));
 const sorted=records.slice().sort((a,b)=>b.seen-a.seen||b.id.localeCompare(a.id));
 const rows=full?sorted.filter(matches):sorted.slice(0,4);
 const filters='<div class="filters"><input id="ledger-search" class="filter" aria-label="Search evidence" placeholder="Search records" value="'+esc(s.term)+'"><select id="typefilter" aria-label="Filter source type"><option value="">All sources</option>'+Object.entries(sourceLabels).map(([k,v])=>'<option value="'+k+'" '+(s.filter===k?'selected':'')+'>'+v+'</option>').join('')+'</select></div>';
 const heading=full?filters:'<div class="cardhead"><h2>Recent evidence</h2><button class="textbtn" data-nav="Evidence">All '+records.length+' records</button></div>';
 const body=rows.map(r=>{
  const excerpt=r.note.replace(/^\d\d:\d\d UTC\s*[·–-]\s*/,'');
  return '<tr><td class="numeric">'+stampLabel(r.seen)+'</td><td class="note-cell"><button class="rowbutton" data-id="'+esc(r.id)+'">'+esc(excerpt)+'</button><small>'+esc(r.service)+' / '+esc(r.env)+(r.duplicate?' · Duplicate':r.revises?' · Amendment':r.challenges?' · Competing report':'')+'</small></td><td class="sourcecell">'+esc(sourceLabels[r.source])+'<small>'+esc(r.id)+'</small></td></tr>';
 }).join('');
 return '<section class="ledger">'+heading+'<div class="tablewrap"><table><thead><tr><th>Received (UTC)</th><th>Source note</th><th>Source</th></tr></thead><tbody>'+body+'</tbody></table>'+(!rows.length?'<p class="empty">No matching records.</p>':'')+'</div></section>';
}
export function graph(s,r,links){
 const nodes=[],edges=[];
 const add=(id,label,sub,col,row,act,focus=false)=>{nodes.push({id,label,sub,x:16+col*194,y:16+row*66,act,focus});};
 add('service',s.service,'Service',0,1,'service',true);add('scope',s.env,'Environment',1,1,'scope');add('fact',r.value?'Python '+r.value:r.state,'Runtime at '+time(s.at),2,1,'fact');
 edges.push(['service','scope'],['scope','fact']);
 links.filter(l=>l.status==='active').forEach((l,i)=>{add('dep-'+l.consumer,l.consumer,'Depends on '+s.service,0,3+i,'record:'+l.citations[0].id);edges.push(['dep-'+l.consumer,'service']);});
 [...r.winners,...r.conflicts,...(r.pending||[])].forEach((v,i)=>{add(v.id,v.id,(v.challenges?'Challenges':r.conflicts.includes(v)?'Conflict':'Supports')+' · '+v.source,3,i,'record:'+v.id);edges.push(['fact',v.id]);});
 const h=Math.max(335,...nodes.map(n=>n.y+62));const node=id=>nodes.find(n=>n.id===id);
 const lines=edges.map(([a,b])=>{const aa=node(a),bb=node(b);if(aa.x===bb.x)return '<path d="M'+(aa.x+5)+' '+(aa.y+25)+'H7V'+(bb.y+25)+'H'+bb.x+'" />';const x=aa.x+156,y=aa.y+25,xx=bb.x,yy=bb.y+25;return '<path d="M'+x+' '+y+'C'+(x+20)+' '+y+' '+(xx-20)+' '+yy+' '+xx+' '+yy+'"/>';}).join('');
 return '<section class="graphpanel"><div class="cardhead"><h2>Service relationships</h2>'+btn('Record change','relationship')+'</div><div class="graphbox"><svg class="graphsvg" viewBox="0 0 764 '+h+'" aria-label="Interactive graph of service dependencies, environment, runtime, and supporting or conflicting evidence"><g fill="none" stroke="#879b8e" stroke-width="1.6">'+lines+'</g>'+nodes.map(n=>'<g class="node" tabindex="0" role="button" aria-label="'+esc(n.label+' '+n.sub)+'" data-node="'+esc(n.act)+'"><rect class="graphnode '+(n.focus?'focus':'')+'" x="'+n.x+'" y="'+n.y+'" width="156" height="50" rx="6"/><text x="'+(n.x+10)+'" y="'+(n.y+21)+'" fill="'+(n.focus?'#fff':'#293b32')+'" font-size="15" font-weight="600">'+esc(n.label)+'</text><text x="'+(n.x+10)+'" y="'+(n.y+38)+'" fill="'+(n.focus?'#cedcd3':'#536459')+'" font-size="12">'+esc(n.sub)+'</text></g>') .join('')+'</svg></div><div class="relations"><h3>Relationship history at '+stampLabel(s.at)+' UTC</h3>'+links.map(l=>'<div>'+esc(l.consumer)+' · '+esc(l.status)+' '+l.citations.map(sourceButton).join(' ')+'</div>').join('')+(!links.length?'No catalog records at this cutoff.':'')+'</div></section>';
}
export function contextForm(s) {
 return '<form id="context-form"><div class="formgrid"><label class="fieldlabel">Service<select name="service">'+opt(services,s.service)+'</select></label><label class="fieldlabel">Environment<select name="env">'+opt(environments,s.env)+'</select></label><label class="fieldlabel">Effective at (UTC)<input class="field" type="datetime-local" name="at" value="'+localInput(s.at)+'" required></label><label class="fieldlabel">Evidence known by (UTC, optional)<input class="field" type="datetime-local" name="known" value="'+(Number.isFinite(s.known)?localInput(s.known):'')+'" ></label></div><p class="smalltext resultline">Leave the cutoff empty to include all received records. Dates and times are UTC.</p><div class="bottom"><button class="btn primary">Update view</button></div></form>';
}
