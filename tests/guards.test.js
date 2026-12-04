import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,rollback} from '../dist/scenario.js';
import {append,resolve,parseQuestion} from '../dist/memory.js';
import {matchCorrection,amend,simulate,impact,reportedBy} from '../dist/corrections.js';
import {evaluateGuards} from '../dist/guardbench.js';
import {fromInput,nowUTC} from '../dist/dates.js';
const rows=append(seed(),rollback,640).records;
const ctx={service:'payments',env:'production',at:615};
const note='Slack says the payments prod rollback started at 10:09.';
const report=reportedBy(note);
const controller={source:'deployment',stream:'release-controller'};
const answer=(list,at,cutoff=Infinity)=>resolve(list,'payments','production',at,cutoff);
test('Unrecognized names and partial matches require clarification, implicit scope is preserved',()=>{
 for(const q of ['What Python was search using at 10:15?','What runtime was in QA at 10:15?','What ran in checkout2?', 'Which Python version was inventory using?']){
  assert.throws(()=>parseQuestion(q,ctx),{code:'clarify-scope'});
 }
 assert.equal(parseQuestion('What was running at 10:15?',{...ctx,service:'checkout'}).service,'checkout');
 assert.equal(parseQuestion('Which Python version was running in staging?',ctx).env,'staging');
});
test('Manual and lower-authority amendments remain competing and preserve the timeline',()=>{
 assert.deepEqual(report,{source:'chat',stream:'incident-room'});
 for(const [text,reporter,expected] of [[note,report,'chat'],['The rollback was at 10:09.',undefined,'operator']]){
  const r=amend(rows,'EV-007',{from:609},text,1980,reporter);
  const pending=r.added[0];assert.equal(pending.source,expected);assert.equal(pending.challenges,'EV-007');assert.equal(pending.revises,undefined);
  assert.equal(answer(r.records,608).value,'3.10');assert.equal(answer(r.records,608).pending.length,1);
  assert.deepEqual(answer(r.records,608,1979).pending,[]);assert.deepEqual(answer(r.records,630).pending,[]);
  assert.equal(impact(rows,r.records,pending).ranges.length,0);
 }
 assert.throws(()=>amend(rows,'EV-007',{from:609},note,1980,controller),/stated source/);
});
test('Confirmation binds a separately attributed matching report to the original and replays correctly',()=>{
 const first=amend(rows,'EV-007',{from:609},note,1980,report);
 const id=first.added[0].id;
 const confirm=(fields,source)=>amend(first.records,'EV-007',fields,'Journal verification',1981,source,id);
 assert.throws(()=>confirm({from:610},controller),/same reported/);
 assert.throws(()=>confirm({from:609},report),/authority|authoritative/);
 const accepted=confirm({from:609},{source:'inventory',stream:'separate-probe'});
 assert.equal(accepted.added[0].confirms,id);assert.equal(accepted.added[0].source,'inventory');
 assert.equal(answer(accepted.records,608,1980).value,'3.10');assert.equal(answer(accepted.records,608,1981).value,'3.12');
 assert.equal(answer(accepted.records,615).pending.length,0);assert.equal(answer(accepted.records,625).value,'3.12');
 const replay=accepted.records.reduce((all,r)=>append(all,[r],r.seen).records,[]);assert.deepEqual(replay,accepted.records);
 assert.throws(()=>amend(accepted.records,'EV-007',{from:609},'Second click',1982,controller,id));
});
test('Hypotheticals preview real differences without mutating or allowing a commit',()=>{
 const snapshot=JSON.stringify(rows);
 for(const q of ['Could the payments prod rollback have started at 10:09?', 'If the payments prod rollback had started at 10:09, what would change?']){
  const r=matchCorrection(rows,q);assert.equal(r.status,'what-if');assert.equal(r.target,'EV-007');
  const simulation=simulate(rows,r.target,r.patch,1980);
  assert.deepEqual(impact(rows,simulation.records,simulation.added[0]).ranges,[{start:607,end:609,old:'3.10',next:'3.12'}]);
  assert.throws(()=>amend(rows,r.target,r.patch,q,1980,controller),/simulated/);
 }
 assert.equal(JSON.stringify(rows),snapshot);
});
test('Freshness uses supporting effective time and still respects an explicit end and knowledge cutoff',()=>{
 const distant=fromInput('2027-01-10T10:15'),forecast=answer(rows,distant);
 assert.equal(forecast.value,'3.12');assert.equal(forecast.lastObserved,625);assert.equal(forecast.age,distant-625);assert.equal(forecast.stale,true);
 assert.equal(answer(rows,615,639).lastObserved,600);
 assert.equal(answer(rows,625+1439).stale,625+1439>nowUTC());assert.equal(answer(rows,625+1440).stale,true);
 const expiring=append([],[{...rows[0],until:600}],570).records;assert.equal(answer(expiring,610).state,'unknown');
});
test('Independent scope and authority checks report separate denominators and decisions',()=>{
 const tested=evaluateGuards();assert.equal(tested.length,10);
 assert.equal(tested.filter(c=>c.kind==='query').length,5);assert.ok(tested.every(c=>c.pass));
 assert.equal(tested.filter(c=>c.wrongScope||c.wrongEdit).length,0);
});

test('A verb before the environment preserves duplicate recognition, while an unknown service stays unmatched',()=>{
 const duplicate=matchCorrection(rows,'Reposting EV-005: the release moved production payments to Python 3.12 at 10:00.');
 assert.equal(duplicate.status,'duplicate');assert.equal(duplicate.target,'EV-005');
 assert.equal(matchCorrection(rows,'Amend the warehouse production rollback to 10:11.').status,'unmatched');
});
