import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,rollback} from '../dist/scenario.js';
import {append,resolve,parseQuestion} from '../dist/memory.js';
import {matchCorrection,amend,impact} from '../dist/corrections.js';
import {fromInput,dateIn,localInput} from '../dist/dates.js';
import {readRelationship,appendEdge,topology} from '../dist/topology.js';
import {evaluateCorrections} from '../dist/correctionbench.js';
import {freshCases} from '../dist/fresh.js';
const records=append(seed(),rollback,640).records;
const q='Correction to the payments prod rollback: it started at 10:09, not 10:07.';
const receipt=1980,ctx={service:'payments',env:'production',at:615,known:Infinity,today:1440};
test('A natural correction moves exactly two minutes and leaves previous knowledge intact',()=>{
 const result=matchCorrection(records,q);
 assert.equal(result.target,'EV-007');assert.deepEqual(result.patch,{from:609});
 const a=amend(records,result.target,result.patch,q,receipt,{source:'deployment',stream:'release-controller'});
 const d=impact(records,a.records,a.added[0]);
 assert.deepEqual(d.ranges,[{start:607,end:609,old:'3.10',next:'3.12'}]);
 assert.deepEqual(d.describeAt(608),['3.10','3.12']);assert.deepEqual(d.describeAt(615),['3.10','3.10']);
 for(const [cutoff,value] of [['2026-12-02 at 23:59','3.10'],['2026-12-03 at 09:00','3.12']]){
  const p=parseQuestion('What ran on 2026-12-02 at 10:08, known by '+cutoff+'?',ctx);
  assert.equal(p.at,608);assert.equal(resolve(a.records,p.service,p.env,p.at,p.known).value,value);
 }
 assert.throws(()=>amend(a.records,result.target,result.patch,q,receipt));
});
test('Relative effective and knowledge dates use separate clocks',()=>{
 const factual=parseQuestion('What was running yesterday?',ctx), past=parseQuestion('What did we know yesterday?',ctx);
 assert.equal(factual.at,1439);assert.equal(factual.known,Infinity);assert.equal(past.at,1439);assert.equal(past.known,1439);
 assert.equal(dateIn('on 3 December',0),1440);assert.equal(localInput(-1),'2026-12-01T23:59');
 assert.throws(()=>fromInput('2026-02-31T00:00'));
});
test('Dated relationships retain evidence across effective and receipt cutoffs',()=>{
 const note='Checkout stopped calling Payments on 3 December';
 const facts=readRelationship(note,615);
 const a=appendEdge(records,{...facts,note,env:'production',stream:'service-catalog'},receipt);
 const get=(t,k,env='production')=>topology(a.records,'payments',env,t,k).find(e=>e.consumer==='checkout');
 assert.equal(get(1439,Infinity).status,'active');assert.equal(get(1440,1979).status,'active');
 assert.equal(get(1440,receipt).status,'ended');assert.equal(get(1500,receipt,'staging').status,'active');
 assert.equal(get(1440,receipt).citations[0].id,'REL-001');
 assert.equal(parseQuestion('Did checkout depend on payments on 3 December?',ctx).consumer,'checkout');
 assert.equal(append(a.records,[{...rollback[0],from:2000}],2000).added[0].id,'EV-009');
});
test('Runtime and catalog records replay with stable identifiers',()=>{
 const a=appendEdge(records,{consumer:'checkout',service:'payments',env:'production',active:false,from:1440,note:'cutover',stream:'catalog'},receipt);
 const all=amend(a.records,'EV-007',{from:609},q,receipt+1).records;
 const replay=all.reduce((rows,r)=>r.edge?appendEdge(rows,r,r.seen).records:append(rows,[r],r.seen).records,[]);
 assert.deepEqual(all,replay);
});
test('An ambiguous correction offers candidates without applying an edit',()=>{
 const r=matchCorrection(records,'Change the payments prod deployment time to 10:18.');
 assert.equal(r.status,'clarify');assert.ok(r.candidates.length>1);assert.equal(r.target,null);
});
test('Both correction cohorts score action, target and proposed field changes',()=>{
 assert.equal(evaluateCorrections().length,22);const fresh=evaluateCorrections(freshCases);assert.equal(fresh.length,12);assert.ok(fresh.every(r=>typeof r.wrongEdit==='boolean'));
});
