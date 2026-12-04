import {evaluateGuards} from './guardbench.js';
import {dateIn,dayStart,dateISO,localInput,fromInput,stampLabel,todayUTC} from './dates.js';
import {initialEdges,appendEdge,readRelationship,topology} from './topology.js';
import {speculative,unknownScope} from './guards.js';
import {matchCorrection,correctionFields,amend,simulate,reportedBy,impact} from './corrections.js';
import {evaluateCorrections} from './correctionbench.js';
import {freshCases} from './fresh.js';
import {correctionForm,matchReview,patchForm,relationForm,impactPanel,correctionScores} from './workflows.js';
import {append,resolve,time,minute,parseQuestion,extract,services,environments,sourceLabels} from './memory.js';
import {seed,rollback} from './scenario.js';
import {evaluate} from './evaluation.js';
import {esc,ico,logo,btn,opt,chart,graph,inspector,ledger,contextForm,sourceButton} from './views.js';
const key='opsrecall.incident.v1', app=document.querySelector('#app'), dialog=document.querySelector('#dialog');
const s={page:'Investigation',view:'Timeline',at:615,known:Infinity,service:'payments',env:'production',kind:'runtime',question:'',filter:'',term:''};
function read(){
 const raw=localStorage.getItem(key);
 if(!raw)return seed();
 const stored=JSON.parse(raw); if(!Array.isArray(stored))throw Error('Unreadable case data.');
 return stored.reduce((all,r)=>r.edge?appendEdge(all,r,r.seen).records:append(all,[r],r.seen).records,[]);
}
let records=seed(),persistence=true,recovery='';
try{records=read();}catch(e){persistence=false;recovery='Stored case data could not be loaded. This session uses a temporary case.';}
let clock,focusBefore;
function toast(msg){const el=document.querySelector('#toast');el.textContent=msg;clearTimeout(clock);clock=setTimeout(()=>el.textContent='',5000);}
const answer=()=>resolve(records,s.service,s.env,s.at,s.known);
const corrected=()=>rollback.every(c=>records.some(r=>!r.duplicate&&r.note===c.note));
let draft={};
const nextReceipt=()=>Math.max(1440+540,...records.map(r=>r.seen+1));
const links=()=>topology(records,s.service,s.env,s.at,s.known);
function historicalImpact(item){
 const i=records.findIndex(r=>r.id===item.id);
 return impact(records.slice(0,i),records.slice(0,i+1),item);
}
function pickTarget(id){
 const target=draft.result.candidates.find(r=>r.id===id);
 if(!target)throw Error('Choose a record from the matching sources.');
 draft.target=id;
 return modal((draft.mode==='what-if'?'Simulate change · ':'Review source · ')+id,patchForm(target,draft.patch||correctionFields(target,draft.result.fields),draft));
}
function startReview(note,seen){
 const result=matchCorrection(records,note,seen);
 draft={note,seen,result,reporter:reportedBy(note),mode:result.status==='what-if'?'what-if':'report'};
 const status=result.matchStatus||result.status;
 if(status==='match')return pickTarget(result.target);
 return modal(draft.mode==='what-if'?'What-if scenario':status==='clarify'?'Clarify the correction':'Source match',matchReview({...result,status}));
}
function directReview(record){
 const target=record.challenges?records.find(r=>r.id===record.challenges):record;
 draft={note:'',seen:nextReceipt(),mode:'report',direct:true,confirms:record.challenges?record.id:null,
  patch:record.challenges?{from:record.from,value:record.value,until:record.until}:{},result:{candidates:[target]}};
 return pickTarget(target.id);
}
function draw(){
 const investigation = s.page === 'Investigation';
 const sections = [
  ['Investigation', 'trace', 'Investigation'],
  ['Evidence', 'doc', 'Evidence log'],
  ['Evaluation', 'flask', 'Test results']
 ];
 const nav = sections.map(([page, icon, label]) => '<button data-nav="'+page+'" '+(s.page===page?'aria-current="page"':'')+'>'+ico(icon)+label+'</button>').join('');
 const rail = '<aside class="rail"><div class="brand">'+logo+'OpsRecall</div><nav class="nav" aria-label="Workspace">'+nav+'</nav><div class="railfoot"><button data-action="about">'+ico('box')+'Case notes</button><button data-action="reset">'+ico('clock')+'Reset case</button></div></aside>';
 let body;
 if(investigation){
  const r = answer();
  const related=links();
  const lastAmendment=records.findLast(row=>row.revises&&!row.duplicate&&row.service===s.service&&row.env===s.env&&row.seen<=s.known);
  s.impactId=lastAmendment?.id;
  const lastImpact=lastAmendment?historicalImpact(lastAmendment):null;
  const tabs = ['Timeline','Memory graph'].map(n=>'<button data-view="'+n+'" aria-pressed="'+(s.view===n)+'">'+n+'</button>').join('');
  const activeQuery = [s.question, Number.isFinite(s.known)?'Evidence received by '+stampLabel(s.known)+' UTC':''].filter(Boolean).join(' · ');
  const journalApplied = corrected();
  body = '<div class="viewbar"><div class="tabs" aria-label="Investigation view">'+tabs+'</div><button class="scopebtn" data-action="context">'+ico('sliders')+esc(s.service)+' / '+esc(s.env)+'</button></div>'
   +(activeQuery?'<div class="queryline">'+esc(activeQuery)+' <button class="textbtn" data-action="clear">Clear</button></div>':'')
   +'<div class="spread">'+(s.view==='Timeline'?chart(s,records,lastImpact?.ranges||[]):graph(s,r,related))+inspector(s,r,related)+'</div>'
   +'<section class="arrival"><time>10:40 <small>UTC</small></time><div><strong>Rollback journal</strong><span>'+ (journalApplied?'Two controller entries added.':'Two recovered entries from the release controller.')+'</span></div>'+btn(journalApplied?'Compare answers':'Review journal',journalApplied?'compare':'journal')+'</section>'
   +(lastImpact?'<div class="impactlink">'+btn('Inspect correction '+lastAmendment.id,'view-impact')+'</div>':'')+ledger(records,false,s);
 }else{
  body=s.page==='Evidence'?ledger(records,true,s):evaluationView();
 }
 const titles = {Investigation:'Payments API outage', Evidence:'Evidence log', Evaluation:'Retrieval tests'};
 const subtitles = {Investigation:'Inspecting '+s.service+' / '+s.env+' · '+stampLabel(s.at)+' UTC',Evidence:'Source records for the payments incident',Evaluation:'Runtime retrieval and correction matching on synthetic incident records'};
 app.innerHTML = rail+'<main class="desk" id="main"><header class="mast"><div class="crumb">Incident desk <span>/</span> <b>INC-024</b></div><div class="heading"><div><h1>'+titles[s.page]+'</h1><p>'+subtitles[s.page]+'</p></div>'+(s.page==='Evaluation'?btn('Run tests','rerun'):'<div class="buttons">'+btn('Correct a record','correct')+btn('Add evidence','new','primary','plus')+'</div>')+'</div></header>'+body+'<footer class="footer"><span>Synthetic case. '+(persistence?'Saved in this browser.':'Temporary session.')+'</span><a href="./OpsRecall-source.zip" download>Download source</a></footer></main>';
 if(s.page==='Evaluation' && !bench)runBench();
}
let bench=null;
function runBench(){bench=evaluate();draw();}
function evaluationView(){
 if(!bench)return '<p>Running tests…</p>';
 const count=key=>bench.filter(r=>r[key]).length;
 const uncertain=bench.filter(r=>['unknown','disputed'].includes(r.expected));
 const asserted=key=>uncertain.filter(r=>!['unknown','disputed'].includes(r[key])).length;
 const scores=[
  ['Correct answers',count('pass'),count('basePass'),bench.length],
  ['Exact source matches',count('citation'),count('baseCitation'),bench.length],
  ['Definite answers when evidence was insufficient',asserted('actual'),asserted('baseline'),uncertain.length]
 ];
 const summary=scores.map(([label,actual,baseline,n])=>'<tr><th scope="row">'+label+'</th><td>'+actual+' / '+n+'</td><td>'+baseline+' / '+n+'</td></tr>').join('');
 const rows=bench.map((r,i)=>'<tr><th scope="row"><button class="rowbutton" data-case="'+i+'">'+esc(r.label)+'</button></th><td>'+esc(r.expected)+'</td><td>'+esc(r.actual)+'</td><td>'+esc(r.baseline)+'</td></tr>').join('');
 const guard=evaluateGuards(), countGuard=k=>guard.filter(r=>r[k]).length;
 const guardRows=guard.map(c=>'<tr><th scope="row">'+esc(c.text)+'</th><td>'+esc(c.expected)+'</td><td>'+esc(c.actual)+'</td><td>'+esc(c.serviceRead?c.serviceRead+' / '+c.envRead:c.source?sourceLabels[c.source]:'—')+'</td></tr>').join('');
 const safety='<section class="scores"><h2>Scope and correction checks</h2><p>'+countGuard('pass')+' / '+guard.length+' expected outcomes</p><table><tbody><tr><th>Wrong-scope answers</th><td>'+countGuard('wrongScope')+' / '+guard.filter(c=>c.kind==='query').length+' questions</td></tr><tr><th>Wrong authoritative edits proposed</th><td>'+countGuard('wrongEdit')+' / '+guard.filter(c=>c.kind==='correction').length+' correction prompts</td></tr></tbody></table><details><summary>Inspect the ten independent examples</summary><p class="detail">The initial view is payments production. For attributed reports, the test supplies the source type as an operator would in the review form.</p><div class="tablewrap"><table><thead><tr><th>Input</th><th>Expected</th><th>Observed</th><th>Scope or source</th></tr></thead><tbody>'+guardRows+'</tbody></table></div></details></section>';
 return safety+correctionScores(evaluateCorrections(freshCases),'Fresh wording replay')+correctionScores(evaluateCorrections(),'Development replay')+'<p class="detail resultline">The first blind run scored 20/22 with one wrong proposal. The development replay includes two matcher repairs. The separate 12-note set originally scored 11/12. Its replay includes a repair for a duplicate phrased as “put production payments on Python”.</p><section class="scores"><h2>Runtime retrieval</h2><div class="tablewrap"><table><thead><tr><th>Measure</th><th>OpsRecall</th><th>Document retrieval</th></tr></thead><tbody>'+summary+'</tbody></table></div><p class="detail">Document retrieval returns the closest matching note by TF-IDF. Both systems see the same records at each cutoff.</p></section><section class="ledger"><h2>Test cases</h2><div class="tablewrap"><table><thead><tr><th>Case</th><th>Expected</th><th>OpsRecall</th><th>Document retrieval</th></tr></thead><tbody>'+rows+'</tbody></table></div></section>';
}
function modal(label,html){
 if(!dialog.open)focusBefore=document.activeElement;
 dialog.innerHTML='<div class="dhead"><h2 id="dialog-title">'+esc(label)+'</h2><button class="x" data-action="close" aria-label="Close dialog">×</button></div><div class="dbody">'+html+'</div>';
 dialog.setAttribute('aria-labelledby','dialog-title');if(!dialog.open)dialog.showModal();
}
function close(){dialog.close();}
dialog.addEventListener('close',()=>{if(focusBefore?.isConnected)focusBefore.focus();else document.querySelector('.nav [aria-current="page"]')?.focus();});
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
function recordDetail(id){
 const r=records.find(x=>x.id===id)||initialEdges.find(x=>x.id===id);if(!r)return;
 if(r.edge)return modal(r.id+' · Service catalog','<blockquote class="note">'+esc(r.note)+'</blockquote><dl class="dl"><dt>Relationship</dt><dd>'+esc(r.consumer)+(r.active?' calls ':' stopped calling ')+esc(r.service)+'</dd><dt>Environment</dt><dd>'+esc(r.env)+'</dd><dt>Effective</dt><dd>'+stampLabel(r.from)+' UTC</dd><dt>Received</dt><dd>'+stampLabel(r.seen)+' UTC</dd><dt>Source</dt><dd>'+esc(r.stream)+'</dd></dl>');
 const replacement=records.filter(x=>x.revises===r.id&&!x.duplicate).map(x=>x.id);
 const meta=[['Service',r.service+' / '+r.env],['Claim','Python '+r.value],['Effective',stampLabel(r.from)+' UTC'+(r.until!=null?' until '+stampLabel(r.until)+' UTC':' onward')],['Received',stampLabel(r.seen)+' UTC'],['Source',sourceLabels[r.source]+' · '+r.stream],['Decision on receipt',r.decision],['Audit',r.duplicate?'Duplicate of '+r.duplicate:r.challenges?'Challenges '+r.challenges:r.revises?'Amends '+r.revises:replacement.length?'Amended by '+replacement.join(', '):'Original assertion']];
 const prior=records.find(o=>o.id===(r.challenges||r.revises));
 if(prior){meta.push(['Original source',prior.id+' · '+sourceLabels[prior.source]+' · '+prior.stream],['Correcting source',r.reported?sourceLabels[r.source]+' · '+r.stream:'Unrecorded in this earlier amendment']);}
 const pending=records.filter(x=>x.challenges===r.id&&!x.duplicate);
 if(r.challenges)meta.push(['Challenges',r.challenges],['Status',records.some(x=>x.confirms===r.id)?'Confirmed':records.some(x=>x.revises===r.challenges)?'Original since amended':'Awaiting confirmation']);
 if(r.confirms)meta.push(['Confirmed report',r.confirms]);
 const canEdit=!r.duplicate&&!replacement.length&&(!r.challenges||!records.some(x=>x.revises===r.challenges));
 modal(r.id+' · Source record','<p class="micro">Evidence note</p><blockquote class="note">'+esc(r.note)+'</blockquote><dl class="dl">'+meta.map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>'+(pending.length?'<p>Competing reports '+pending.map(sourceButton).join(' ')+'</p>':'')+(canEdit?'<div class="bottom"><button class="btn" data-amend="'+esc(r.id)+'">'+(r.challenges?'Confirm with a source':'Amend record')+'</button></div>':''));

}
function evidenceForm(){
 const n={}, f=(label,name,val,type,req=true)=>'<label class="fieldlabel">'+label+'<input class="field" name="'+name+'" type="'+type+'" '+(req?'required':'')+' value="'+esc(val)+'"></label>';
 modal('Add evidence','<form id="evidence-form"><div class="formgrid"><label class="fieldlabel wide">Original note<textarea name="note" required maxlength="3000" rows="3" placeholder="At 10:07, payments production rolled back to Python 3.10.">'+esc(n.note)+'</textarea></label><div class="wide"><button type="button" class="chip" data-action="extract">Fill from note</button></div><label class="fieldlabel">Service<select name="service">'+opt(services,n.service||s.service)+'</select></label><label class="fieldlabel">Environment<select name="env">'+opt(environments,n.env||s.env)+'</select></label><label class="fieldlabel">Source type<select name="source">'+Object.entries(sourceLabels).map(([k,v])=>'<option value="'+k+'" '+(k===(n.source||'deployment')?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'+f('Reporting stream','stream',n.stream||'release-controller','text')+f('Python version','value',n.value||'','text')+f('Effective from (UTC)','from',localInput(n.from??s.at),'datetime-local')+f('Effective until (optional)','until',n.until!=null?localInput(n.until):'','datetime-local',false)+f('Received at (UTC)','seen',localInput(Math.max(640,n.seen||0,...records.map(r=>r.seen))),'datetime-local')+'</div><p class="smalltext resultline">Use the same stream name for successive records from one source.</p><p class="error" role="status" id="form-msg"></p><div class="bottom">'+btn('Cancel','close')+'<button class="btn primary">Save evidence</button></div></form>');
 const form=dialog.querySelector('form');form.querySelector('.bottom').insertAdjacentHTML('beforebegin','<button type="button" class="chip" data-action="relationship">Record a service relationship</button>');
 form.querySelector('[data-action="close"]').type='button';
}
async function change(fn){
 const work=()=>{let current=persistence?read():records;const next=fn(current);if(persistence)localStorage.setItem(key,JSON.stringify(next));records=next;};
 if(navigator.locks && persistence)await navigator.locks.request(key,work);else work();
}
function journal(){
 modal('Recovered rollback journal','<p class="micro">Release controller · Received 10:40 UTC</p>'+rollback.map(r=>'<div class="note"><strong>'+time(r.from)+' UTC · Python '+esc(r.value)+'</strong><p class="smalltext">'+esc(r.note)+'</p></div>').join('')+'<div class="bottom">'+btn('Cancel','close')+btn('Apply both records','apply','primary')+'</div>');
}
function compare(){
 const one=(k,label)=>{const r=resolve(records,'payments','production',615,k);return '<section class="note"><span class="micro">'+label+' · '+time(k)+' UTC</span><h3>Python '+esc(r.value||r.state)+'</h3>'+r.winners.slice(0,1).map(sourceButton).join('')+'</section>';};
 modal('What changed at the outage?','<p class="smalltext">Payments production at 10:15 UTC, using the records available at each cutoff.</p>'+one(639,'Before journal')+one(640,'After journal')+'<p class="smalltext">The redeployment took effect at 10:25 UTC.</p><div class="bottom">'+btn('Inspect 10:25','recover')+'</div>');
}
function about(){
 modal('Case notes','<div class="stack"><h3>INC-024 · Payments API outage</h3><p class="smalltext">The incident and service catalog are synthetic. Records persist in this browser. Dates use UTC. “Yesterday” means the previous real UTC day. Use an explicit date to replay the December 2 outage.</p><h3>Source order</h3><p class="smalltext">Deployment logs and runtime inventories have the highest rank, followed by incident tickets and team chat. At the same rank, the newest effective record wins. Conflicting records with the same rank and time stay disputed.</p><h3>Reading the timeline</h3><p class="smalltext">The line shows the selected runtime. A cross marks a conflicting report at its effective time. Change the evidence cutoff to reconstruct what the team knew earlier.</p><h3>Text models</h3><p class="smalltext">Three local Naive Bayes classifiers identify the question type, service and environment. The note parser extracts the version and time for review.</p></div>');
}
function graphClick(id){if(id.startsWith('record:'))return recordDetail(id.slice(7));if(id==='scope')return modal('Scope and time',contextForm(s));if(id==='fact'){const r=answer();return modal('Runtime evidence','<div class="stack"><p class="detail">Resolution · '+esc(r.state)+' · '+esc(r.confidence)+'</p>'+[...r.winners,...r.conflicts].map(sourceButton).join('')+'</div>');}modal(s.service,'<p class="detail">Service map at '+stampLabel(s.at)+' UTC</p>'+links().map(l=>'<p>'+esc(l.consumer)+' · '+l.status+' '+l.citations.map(sourceButton).join(' ')+'</p>').join(''));}
async function act(a){
 if(a==='correct' || a==='correct-back'){
  if(a==='correct')draft={note:'',seen:nextReceipt()};
  return modal('Correct a record',correctionForm(draft.note,draft.seen));
 }
 if(a==='relationship')return modal('Record a service relationship',relationForm(s,nextReceipt()));
 if(a==='fill-edge'){
  const f=dialog.querySelector('form'),info=readRelationship(f.note.value,s.at);
  if(!info)return toast('Use “Checkout stopped calling Payments on 3 December”, or set the fields directly.');
  for(const k of ['consumer','service','env'])if(info[k])f.elements[k].value=info[k];
  f.elements.status.value=info.active?'started calling':'stopped calling';f.elements.from.value=localInput(info.from);return;
 }
 if(a==='commit-correction'){
  if(draft.mode!=='report'||!draft.snapshot)throw Error('Review a reported correction before saving.');
  let added;
  await change(rows=>{
   if(JSON.stringify(rows)!==draft.snapshot)throw Error('The evidence changed since preview. Reopen the correction to review it.');
   const res=amend(rows,draft.target,draft.patch,draft.note,draft.seen,draft.reporter,draft.confirms);added=res.added[0];return res.records;
  });
  if(added.challenges||added.duplicate){close();draw();recordDetail(added.id);return toast(added.duplicate?'Duplicate report recorded.':'Competing report saved. The current answer is unchanged.');}
  const d=historicalImpact(added);
  Object.assign(s,{service:added.service,env:added.env,at:d.changed,known:Infinity,page:'Investigation',view:'Timeline',kind:'runtime',question:'',impactId:added.id});
  close();draw();return toast('Saved '+added.id+'. The shaded interval shows the changed answer.');
 }
 if(a==='view-impact'){
  const item=records.find(r=>r.id===s.impactId);
  if(item)return modal('Correction impact · '+item.id,impactPanel(historicalImpact(item)));
 }

 if(a==='rephrase'){close();const input=document.querySelector('#ask [name=question]');if(input){input.value=draft.question;input.focus();}return;}
 if(a==='close')return close();
 if(a==='new')return evidenceForm();
 if(a==='context')return modal('Scope and time',contextForm(s));
 if(a==='journal')return journal();
 if(a==='compare')return compare();
 if(a==='about')return about();
 if(a==='rerun'){runBench();return toast('Tests complete · '+bench.length+' cases');}
 if(a==='reset')return modal('Reset this case?','<p class="smalltext">Restore the six original records. This removes evidence you added in this browser.</p><div class="bottom">'+btn('Keep evidence','close')+btn('Reset case','confirm-reset','primary')+'</div>');
 if(a==='confirm-reset'){await change(()=>seed());Object.assign(s,{at:615,known:Infinity,service:'payments',env:'production',view:'Timeline',page:'Investigation',kind:'runtime',question:'',term:'',filter:''});close();draw();return toast('Original case restored.');}
 if(a==='apply'){await change(rows=>rollback.every(c=>rows.some(r=>r.note===c.note&&!r.duplicate))?rows:append(rows,rollback,640).records);Object.assign(s,{at:615,known:Infinity,service:'payments',env:'production',kind:'runtime',question:''});close();draw();return compare();}
 if(a==='recover'){Object.assign(s,{at:625,service:'payments',env:'production',known:Infinity,kind:'runtime',question:''});close();return draw();}
 if(a==='clear'){s.question='';s.kind='runtime';s.known=Infinity;return draw();}
 if(a==='extract'){const f=dialog.querySelector('form'),data=extract(f.note.value),msg=document.querySelector('#form-msg');if(!data){msg.textContent='Enter one definite runtime and one time, or fill in the fields manually.';return;}for(const k of ['value','from','service','env'])if(data[k]!=null&&!f.elements[k].disabled)f.elements[k].value=k==='from'?localInput((dateIn(f.note.value,fromInput(f.elements.from.value))??dayStart(fromInput(f.elements.from.value)))+data[k]):data[k];msg.textContent='Fields filled. Check the version, scope and time.';}
}
function err(e){const box=dialog.open&&dialog.querySelector('#form-msg');if(box)box.textContent=e.message;else toast(e.message);}
document.addEventListener('click',async e=>{
 const t=e.target.closest('[data-action],[data-id],[data-view],[data-nav],[data-case],[data-pick],[data-amend],[data-node],.hit');if(!t)return;
 try{if(t.dataset.pick)return pickTarget(t.dataset.pick);if(t.dataset.action)return await act(t.dataset.action);if(t.dataset.id)return recordDetail(t.dataset.id);
 if(t.dataset.amend)return directReview(records.find(r=>r.id===t.dataset.amend));if(t.dataset.node)return graphClick(t.dataset.node);
 if(t.dataset.case!==undefined){const r=bench[Number(t.dataset.case)],refs=a=>esc(a.join(', ')||'None');return modal(r.label,'<p class="note">'+esc(r.question)+'</p><p class="smalltext">Evidence known by '+time(r.known)+' UTC. Source IDs below refer to the evaluation corpus.</p><dl class="dl"><dt>Expected</dt><dd>'+esc(r.expected)+' · '+refs(r.refs)+'</dd><dt>OpsRecall</dt><dd>'+esc(r.actual)+' · '+refs(r.citations)+'</dd><dt>Document retrieval</dt><dd>'+esc(r.baseline)+' · '+refs(r.baselineRefs)+'</dd></dl>');}
 if(t.dataset.nav){s.page=t.dataset.nav;draw();window.scrollTo(0,0);document.querySelector('.nav [aria-current="page"]')?.focus({preventScroll:true});return;}
 if(t.dataset.view){s.view=t.dataset.view;draw();return;}
 if(t.classList.contains('hit')){const rect=t.getBoundingClientRect(),frac=Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width));s.at=Math.round(+t.dataset.min+(+t.dataset.max-t.dataset.min)*frac);s.question='';s.kind='runtime';draw();}
 }catch(e){err(e);}
});
document.addEventListener('keydown',e=>{const node=e.target.closest('[data-node]');if(node&&['Enter',' '].includes(e.key)){e.preventDefault();graphClick(node.dataset.node);}});
document.addEventListener('change',e=>{const el=e.target;if(el.id==='scrub'){s.at=+el.value;s.kind='runtime';s.question='';draw();document.querySelector('#scrub')?.focus();}if(el.id==='typefilter'){s.filter=el.value;draw();}if(el.name==='source'&&['patch-review','evidence-form'].includes(el.form?.id)){el.form.elements.stream.value={deployment:'release-controller',inventory:'runtime-agent',ticket:'incident-ticket',chat:'incident-room',operator:'manual-entry'}[el.value];}});
document.addEventListener('input',e=>{if(e.target.id==='ledger-search'){s.term=e.target.value;const list=document.querySelector('.ledger');const tmp=document.createElement('div');tmp.innerHTML=ledger(records,true,s);list.querySelector('.tablewrap').replaceWith(tmp.querySelector('.tablewrap'));}});
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target;
 try{
 if(f.id==='match-correction'){
  return startReview(f.elements.note.value.trim(),fromInput(f.elements.seen.value));
 }
 if(f.id==='patch-review'){
  const target=records.find(r=>r.id===draft.target);
  const proposed=fromInput(f.elements.from.value),value=f.elements.value.value.trim(),until=f.elements.until.value?fromInput(f.elements.until.value):null;
  draft.seen=fromInput(f.elements.seen.value);
  if(draft.direct)draft.note=f.elements.note.value.trim();
  if(speculative(draft.note))draft.mode='what-if';
  const sim=draft.mode==='what-if';
  draft.patch={};if(proposed!==target.from)draft.patch.from=proposed;if(value!==target.value)draft.patch.value=value;if(until!==target.until)draft.patch.until=until;
  if(!sim)draft.reporter={source:f.elements.source.value,stream:f.elements.stream.value.trim()};
  const res=sim?simulate(records,target.id,draft.patch,draft.seen):amend(records,target.id,draft.patch,draft.note,draft.seen,draft.reporter,draft.confirms);
  const change=res.added[0],delta=impact(records,res.records,change);draft.snapshot=sim?null:JSON.stringify(records);
  const status=sim?'Read-only simulation':change.challenges?'Competing correction':'Review correction';
  const sources=sim?'':'<dt>Original source</dt><dd>'+esc(sourceLabels[target.source]+' · '+target.stream)+'</dd><dt>Correcting source</dt><dd>'+esc(sourceLabels[change.source]+' · '+change.stream)+'</dd>';
  const detail=change.challenges?'<p class="note">The original record remains in effect. This report will be available for independent confirmation.</p>':impactPanel(delta);
  return modal(status+' · '+target.id,'<p class="detail">'+esc(draft.note)+'</p><dl class="dl"><dt>Effective time</dt><dd>'+stampLabel(target.from)+' → '+stampLabel(proposed)+' UTC</dd><dt>Python version</dt><dd>'+esc(target.value)+' → '+esc(value)+'</dd>'+sources+'</dl>'+detail+'<div class="bottom">'+btn(sim?'Close simulation':'Cancel','close')+(sim?'':btn(change.challenges?'Save competing report':'Apply correction','commit-correction','primary'))+'</div>');
 }
 if(f.id==='relationship-form'){
  const v=k=>f.elements[k].value.trim();
  const data={edge:true,consumer:v('consumer'),service:v('service'),env:v('env'),active:v('status')==='started calling',from:fromInput(v('from')),note:v('note'),stream:v('stream')};
  let id;await change(rows=>{const res=appendEdge(rows,data,fromInput(v('seen')));id=res.added[0].id;return res.records;});
  Object.assign(s,{service:data.service,env:data.env,at:data.from,known:Infinity,page:'Investigation',view:'Memory graph',kind:'dependencies',consumer:data.consumer,question:''});close();draw();recordDetail(id);return;
 }

 if(f.id==='ask'){const q=f.elements.question.value;if(speculative(q))return startReview(q,nextReceipt());
  let parsed;
  try{parsed=parseQuestion(q,s);}catch(error){
   if(error.code!=='clarify-scope')throw error;
   draft={question:q};return modal('Choose the scope','<p class="detail">'+esc(error.message)+'</p><blockquote class="note">'+esc(q)+'</blockquote><form id="scope-clarification"><div class="formgrid"><label class="fieldlabel">Service<select name="service" required><option value="">Select service</option>'+opt(services,'')+'</select></label><label class="fieldlabel">Environment<select name="env" required><option value="">Select environment</option>'+opt(environments,'')+'</select></label></div><div class="bottom">'+btn('Rephrase','rephrase')+'<button class="btn primary">Use selected scope</button></div></form>');
  }Object.assign(s,parsed,{question:q});draw();toast('Showing records for '+time(s.at)+' UTC');}
 if(f.id==='scope-clarification'){
  const service=f.elements.service.value,env=f.elements.env.value;
  const original=draft.question,remove=new Set([...unknownScope(original),'payments','payment','checkout','settlement-worker','web-store','production','prod','staging','stage']);
  const cleaned=original.replace(/[a-z][a-z0-9_-]*/gi,w=>remove.has(w.toLowerCase())?' ':w);
  const parsed=parseQuestion(cleaned,{...s,service,env});Object.assign(s,parsed,{service,env,question:'Selected scope · '+service+' / '+env});close();draw();return;
 }
 if(f.id==='context-form'){Object.assign(s,{service:f.service.value,env:f.env.value,at:fromInput(f.at.value),known:f.known.value?fromInput(f.known.value):Infinity,kind:'runtime',question:''});close();draw();}
 if(f.id==='evidence-form'){
 const get=k=>f.elements[k].value.trim();const input={note:get('note'),source:get('source'),stream:get('stream'),service:get('service'),env:get('env'),from:fromInput(get('from')),until:get('until')?fromInput(get('until')):null,value:get('value')};
 const seen=fromInput(get('seen'));let added;
 await change(rows=>{if(speculative(input.note))throw Error('Use the investigation question field to simulate this scenario.');const res=append(rows,[input],seen);added=res.added[0];return res.records;});
 close();draw();recordDetail(added.id);toast(added.duplicate?'Duplicate retained in audit history.':'Added '+added.id+' to incident memory.');
 }}catch(e){err(e);}
});
window.addEventListener('storage',e=>{if(e.key===key&&persistence){try{records=read();draw();}catch(e){err(e);}}});
draw();if(recovery)toast(recovery);
