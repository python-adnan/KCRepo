import assert from 'node:assert/strict';
import test from 'node:test';
import {calculate,reconcile,seed,uid} from '../src/engine.mjs';
import {preview,batchInput,amount,sniff} from '../src/records.mjs';
import {receiptForecast} from '../src/report.mjs';
import {structure,makeConfig} from '../src/integrations.mjs';
function setup(){const w=seed(),b=w.batches.find(b=>b.reference.endsWith('11'));return {w,b};}
function doc(w,b,p){
  w.documents.push({id:uid(),projectId:b.projectId,batchId:b.id,type:'calibration',start:b.start,end:b.end,expiry:'2026-12-31',review:'Accepted',...p});
}
test('the fictional baseline reconciles exactly',()=>{
  const {w}=setup(),s=calculate(w);
  assert.equal(s.units,10000);assert.equal(s.gross,15000000);assert.equal(s.ready,8000);assert.equal(s.exposure,3000000);assert.equal(s.shortfall,1000);assert.equal(s.contracted,9000);assert.equal(s.contractedValue,13500000);assert.equal(s.contribution,10500000);
  assert.equal(w.findings.length,1);assert.equal(w.findings[0].state,'Missing');assert.equal(s.batches.filter(x=>x.ready).length,3);
});
test('multiple missing documents in one batch do not multiply commercial exposure',()=>{
  const {w,b}=setup();
  w.documents=w.documents.filter(d=>!(d.batchId===b.id&&d.type==='gas'));
  const f=calculate(w);assert.equal(f.findings.filter(x=>x.batchId===b.id).length,2);assert.equal(f.exposure,3000000);
});
test('pending uploads, rejection, wrong period and expired certificates never satisfy the checklist',()=>{
  for(const [fields,state] of [[{review:'Pending review'},'Awaiting review'],[{review:'Rejected'},'Rejected'],[{start:'2026-12-01',end:'2026-12-20'},'Wrong monitoring period'],[{expiry:'2026-11-22'},'Expired or invalid']]){
    const {w,b}=setup();doc(w,b,fields);const f=calculate(w);
    assert.equal(f.findings[0].state,state);assert.equal(f.exposure,3000000);assert.equal(f.shortfall,1000);
  }
});
test('acceptance closes the same stable finding, resolves linked task, and never changes gross forecast or actual issuance',()=>{
  const {w,b}=setup(),f=w.findings[0];
  w.tasks.push({id:uid(),findingId:f.id,title:'Get certificate',status:'Open'});
  reconcile(w,'Test');assert.equal(w.findings[0].id,f.id);
  doc(w,b,{});reconcile(w,'Test');const s=calculate(w);
  assert.equal(s.gross,15000000);assert.equal(s.exposure,0);assert.equal(s.ready,10000);assert.equal(s.shortfall,0);
  assert.equal(w.findings[0].id,f.id);assert.equal(w.findings[0].status,'Resolved');assert.equal(w.tasks[0].status,'Resolved');
  assert.ok(w.activity.some(e=>e.event==='Finding resolved'));assert.ok(!Object.hasOwn(s,'issued'));assert.ok(!Object.hasOwn(s,'payments'));
});
test('requirements absent or missing monitoring confirmation are not treated as complete',()=>{
  const {w,b}=setup();doc(w,b,{});b.confirmed=false;
  assert.equal(calculate(w).ready,8000);
  w.projects[0].requirements=[];
  assert.equal(calculate(w).ready,0);assert.equal(calculate(w).exposure,15000000);
});
test('buyer allocation is unique, deadline-aware, and distinguishes evidence and timing',()=>{
  const {w}=setup(), v=calculate(w);
  assert.deepEqual(v.contracts.map(c=>c.constrained),[5000,3000]);
  assert.ok(v.contracts.reduce((s,c)=>s+c.constrained,0)<=v.ready);
  w.contracts[0].due='2027-02-01';
  const early=calculate(w);
  assert.equal(early.contracts[0].timingShortfall,5000);assert.ok(early.findings.some(f=>f.rule==='timing'));
});
test('scenario distinguishes contract receipts from projected gross sales',()=>{
  const {w}=setup(), base=calculate(w), alt=calculate(w,'','',{delay:45,price:2000});
  assert.equal(alt.gross,20000000);
  assert.deepEqual(receiptForecast(base),receiptForecast(alt));
  const points=receiptForecast(base);
  assert.equal(points.reduce((a,p)=>a+p.base,0),13500000);assert.ok(points.some(p=>p.base!==p.delay));
});
test('validates negative quantities and prices, calendar and monitoring dates, and signatures',()=>{
  const {b}=setup();
  assert.throws(()=>batchInput({...b,units:-1},b.projectId));assert.throws(()=>amount(-1));
  assert.throws(()=>batchInput({...b,start:'2026-02-30'},b.projectId));assert.throws(()=>batchInput({...b,start:'2026-12-01'},b.projectId));assert.throws(()=>sniff(new TextEncoder().encode('<html>fake</html>')));
});
test('RFC-style CSV quoting, duplicate detection, and invalid row preview',()=>{
  const {w,b}=setup(), header='reference,start,end,reductions,units,issuance,notes\n';
  const input=header+'EH-2026-11,2026-11-01,2026-11-30,2000,2000,2027-03-15,duplicate\nNEW,2026-12-01,2026-12-31,1,1,2027-04-01,"quoted, note"\nBAD,2026-12-01,2026-12-31,1,-1,2027-04-01,no';
  const rows=preview(input,w,b.projectId);assert.deepEqual(rows.map(r=>r.status),['Duplicate skipped','Ready','Invalid']);assert.equal(rows[1].data.notes,'quoted, note');
});
test('untrusted AI output is bounded, unknown values stay null, and bad configuration is not marked ready',()=>{
  const a=structure({source_fields:[{field:'bad',page:-7,excerpt:'Not used as an instruction.'}],referenced_evidence:[],uncertainties:[],requires_human_review:false,monitoring_period_start:'2026-02-30',reported_net_reductions_tco2e:-1});
  assert.equal(a.monitoring_period_start,null);assert.equal(a.reported_net_reductions_tco2e,null);assert.equal(a.requires_human_review,true);assert.equal(a.source_fields[0].page,null);
  assert.throws(()=>structure({}));assert.equal(makeConfig({MAKE_WEBHOOK_URL:'https://evil.example'}).enabled,false);
});
