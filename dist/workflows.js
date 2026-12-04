import {esc,btn,opt,sourceButton} from './views.js';
import {stampLabel,localInput} from './dates.js';
import {services,environments,sourceLabels} from './memory.js';
const dateField=(label,name,stamp)=>'<label class="fieldlabel">'+label+'<input class="field" required type="datetime-local" name="'+name+'" value="'+localInput(stamp)+'"></label>';
const textArea=(label,name,example,value='')=>'<label class="fieldlabel wide">'+label+'<textarea name="'+name+'" required maxlength="3000" rows="3" placeholder="'+esc(example)+'">'+esc(value)+'</textarea></label>';
export function correctionForm(note,seen){
 return '<form id="match-correction" class="stack">'+textArea('Correction note','note','The payments prod rollback started at 10:09, not 10:07.',note)+dateField('Received at (UTC)','seen',seen)+'<p class="detail">Include the service, event or source ID. The original stays available at earlier evidence cutoffs.</p><div class="bottom"><button class="btn primary">Find source record</button></div></form>';
}
export function matchReview(result){
 if(result.status==='duplicate')return '<p>This information is already recorded.</p>'+sourceButton(result.candidates[0])+'<div class="bottom">'+btn('Edit note','correct-back')+'</div>';
 if(result.status==='unmatched')return '<p>No active record matches this note. Check the service, event or record ID.</p><div class="bottom">'+btn('Edit note','correct-back')+'</div>';
 return '<p class="detail">Choose the intended source, or add detail to the note.</p><div class="choices">'+result.candidates.map(r=>'<button class="choice" data-pick="'+esc(r.id)+'"><strong>'+esc(r.id)+' · '+esc(r.service)+' / '+esc(r.env)+'</strong><span>'+esc(r.note)+'</span></button>').join('')+'</div><div class="bottom">'+btn('Edit note','correct-back')+'</div>';
}
export function patchForm(target,patch,draft){
 const sim=draft.mode==='what-if', direct=draft.direct;
 const report=draft.reporter||{source:'operator',stream:'manual-entry'};
 const options=Object.entries(sourceLabels).map(([k,v])=>'<option value="'+k+'" '+(k===report.source?'selected':'')+'>'+esc(v)+'</option>').join('');
 const original='<p class="micro">Original · '+esc(target.id)+' · '+esc(target.stream)+'</p><blockquote class="note">'+esc(target.note)+'</blockquote>';
 const note=direct?textArea(draft.confirms?'Confirmation note':'Correction note','note','Describe the corrected observation and where it came from.',draft.note):'<p class="detail">'+esc(draft.note)+'</p>';
 const fields=dateField('Proposed effective time (UTC)','from',patch.from??target.from)+'<label class="fieldlabel">Proposed Python version<input name="value" class="field" required value="'+esc(patch.value??target.value)+'"></label><label class="fieldlabel">Effective until (optional)<input class="field" type="datetime-local" name="until" value="'+((patch.until??target.until)!=null?localInput(patch.until??target.until):'')+'"></label>'+dateField('Evidence cutoff / receipt (UTC)','seen',draft.seen);
 const source=sim?'':'<label class="fieldlabel">Correcting source<select name="source">'+options+'</select></label><label class="fieldlabel">Reporting stream<input name="stream" class="field" required value="'+esc(report.stream)+'"></label>';
 return '<form id="patch-review">'+original+note+'<div class="formgrid resultline">'+fields+source+'</div><p class="detail resultline">'+(sim?'Explore how the timeline would change. This simulation is read-only.':'Identify who supplied the correction. A lower-ranked report stays open for confirmation.')+'</p><p class="error" id="form-msg" role="status"></p><div class="bottom"><button type="button" class="btn" data-action="close">Cancel</button><button class="btn primary">'+(sim?'Run simulation':'Preview changes')+'</button></div></form>';
}
function valueText(value){return /^\d/.test(value)?'Python '+value:value;}
export function impactPanel(diff){
 const interval=r=>stampLabel(r.start)+' – '+(r.end===Infinity?'onward':stampLabel(r.end));
 const example=(when,label)=>{const [a,b]=diff.describeAt(when);return '<tr><th>'+label+'<small>'+stampLabel(when)+' UTC</small></th><td>'+esc(valueText(a))+'</td><td>'+esc(valueText(b))+'</td></tr>';};
 return '<div class="impact"><h3>Effect on answers</h3>'+(diff.ranges.length?'<p>'+diff.ranges.map(r=>esc(interval(r))).join('<br>')+' UTC</p>':'<p>The cited evidence changes. The resolved runtime stays the same.</p>')+'<table><thead><tr><th>Inspection time</th><th>Before</th><th>After</th></tr></thead><tbody>'+(diff.ranges.length?example(diff.changed,'Changed answer'):'')+(diff.unchanged!=null?example(diff.unchanged,'Same answer'):'')+'</tbody></table></div>';
}
export function relationForm(s,seen){
 const choose=(label,name,items,value)=>'<label class="fieldlabel">'+label+'<select name="'+name+'">'+opt(items,value)+'</select></label>';
 return '<form id="relationship-form"><div class="formgrid">'+textArea('Source note','note','Checkout stopped calling Payments on 3 December.')+'<div class="wide"><button class="chip" type="button" data-action="fill-edge">Fill from note</button></div>'+choose('Consumer','consumer',['checkout','settlement-worker','web-store','payments'],'checkout')+choose('Provider','service',services,s.service)+choose('Environment','env',environments,s.env)+choose('Relationship','status',['started calling','stopped calling'],'stopped calling')+dateField('Effective at (UTC)','from',s.at)+dateField('Received at (UTC)','seen',seen)+'<label class="fieldlabel wide">Reporting stream<input class="field" name="stream" required value="service-catalog"></label></div><p class="detail resultline">A date without a time starts at 00:00 UTC. Review both endpoints before saving.</p><div class="bottom"><button class="btn primary">Save relationship</button></div></form>';
}
export function correctionScores(cases,title){
 const count=predicate=>cases.filter(predicate).length;
 const rows=cases.map(c=>'<tr><th scope="row">'+esc(c.text)+'</th><td>'+esc([c.expected,c.target].filter(Boolean).join(' · '))+'</td><td>'+esc([c.actual,c.selected].filter(Boolean).join(' · '))+'</td><td>'+ (c.pass?'Pass':'Miss')+'</td></tr>').join('');
 const recall=(type)=>{const n=count(c=>c.expected===type);return count(c=>c.expected===type&&c.pass)+'/'+n;};
 return '<section class="scores"><h2>'+esc(title)+'</h2><p>'+count(c=>c.pass)+'/'+cases.length+' exact outcomes · '+count(c=>c.wrongEdit)+' wrong edit proposals</p><p class="detail">Matched '+recall('match')+' · clarified '+recall('clarify')+' · duplicates '+recall('duplicate')+' · no match '+recall('unmatched')+'</p><details><summary>Inspect notes and decisions</summary><div class="tablewrap"><table><thead><tr><th>Note</th><th>Expected</th><th>Suggested</th><th>Outcome</th></tr></thead><tbody>'+rows+'</tbody></table></div></details></section>';
}
