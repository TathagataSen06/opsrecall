import test from 'node:test';
import assert from 'node:assert/strict';
import {append,resolve,parseQuestion,extract,intent,minute} from '../dist/memory.js';
import {claim,seed,rollback} from '../dist/scenario.js';
import {evaluate} from '../dist/evaluation.js';
const rows=seed(), corrected=append(rows,rollback,640).records;
const at=(when,known=1439,env='production')=>resolve(corrected,'payments',env,when,known);
test('Receipt-time replay, effective-time replay, and environment isolation',()=>{
  assert.equal(at(615,639).value,'3.12');assert.equal(at(615,640).value,'3.10');assert.equal(at(625).value,'3.12');assert.equal(at(615,640,'staging').value,'3.10');
});
test('Resolution cites the winning source and keeps the conflicting report',()=>{
  const a=at(615);assert.deepEqual(a.winners.map(r=>r.id),['EV-007']);assert.deepEqual(a.conflicts.map(r=>r.id),['EV-006']);assert.equal(a.confidence,'Qualified');
});
test('Reapplying a batch retains duplicates in the audit and does not change the answer',()=>{
  const r=append(corrected,rollback,641);assert.deepEqual(r.added.map(v=>v.duplicate),['EV-007','EV-008']);assert.equal(r.added[0].decision,'Reject duplicate');assert.deepEqual(resolve(r.records,'payments','production',615),at(615));
});
test('An invalid batch has no partial effect',()=>{
  assert.throws(()=>append(rows,[rollback[0],{...rollback[1],until:600}],640));assert.equal(rows.length,6);
});
test('Receipt cutoff preserves the superseded version of an amended assertion',()=>{
 const old=rows[4],inputs=[{...old,value:'3.13',revises:old.id,note:'Corrected build field.'}];const v=append(rows,inputs,630);
 assert.equal(v.added[0].decision,'Modify prior record');assert.equal(resolve(v.records,'payments','production',615,629).value,'3.12');assert.equal(resolve(v.records,'payments','production',615,630).value,'3.13');
});
test('A same-time and same-rank disagreement requires review',()=>{
 const v=append(rows,[claim(600,'3.8','inventory','probe','An independent scan reports 3.8.')],620);
 assert.equal(resolve(v.records,'payments','production',615).state,'disputed');assert.equal(v.added[0].decision,'Hold for review');
});
test('One stream name can appear at different source authorities',()=>{
 const v=append(rows,[claim(612,'3.7','chat','release-controller','Operator posted to chat.')],620);
 assert.equal(resolve(v.records,'payments','production',615).value,'3.12');
});
test('Check visible decisions for replacements, environment coexistence, and competing claims',()=>{
 assert.equal(rows[1].decision,'Coexist across environments');assert.equal(rows[4].decision,'Replace effective runtime');assert.equal(rows[5].decision,'Retain conflicting claim');
});
test('The note parser proposes scope for real wording variants and requests review for ambiguous versions',()=>{
 const a=extract('10:07 — payment processor in the live cluster rolled back to Python 3.10.');assert.deepEqual(a,{value:'3.10',from:607,service:'payments',env:'production'});
 assert.equal(extract('At 10:07 Python 3.10 might replace 3.12'),null);
});
test('Historical questions support both clocks in either order',()=>{
 const ctx={at:615,service:'payments',env:'production'};
 for(const q of ['What did we know at 10:39 about production at 10:15?','Which Python runtime at 10:15, known by 10:39?']){
 const parsed=parseQuestion(q,ctx);assert.equal(parsed.at,615);assert.equal(parsed.known,639);}
 assert.throws(()=>parseQuestion('Why did the service fail?',ctx));assert.throws(()=>parseQuestion('What ran at 25:01?',ctx));assert.throws(()=>parseQuestion('Compare 10:00 and 10:30',ctx));assert.ok(Number.isNaN(minute('11:61')));
});
test('Intent model distinguishes evidence and dependencies',()=>{
 assert.equal(intent('Where is the proof for this?'),'evidence');assert.equal(intent('Who depends on payments?'),'dependencies');
});
test('Evaluation labels and citations agree for the full independent fixture',()=>{
 const checks=evaluate();assert.equal(checks.length,16);assert.ok(checks.every(r=>r.pass&&r.citation));assert.ok(checks.some(r=>!r.basePass));assert.ok(checks.some(r=>r.basePass));
});
