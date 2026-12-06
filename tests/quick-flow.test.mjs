import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createWorker} from '../src/worker.mjs';
import {environment} from '../scripts/local.mjs';
import {assets} from '../scripts/assets.mjs';
test('two-file workflow validates dates and explicit acceptance and generates plain sales report',async()=>{
 const dir=mkdtempSync(path.join(os.tmpdir(),'cf-simple-'));const env=environment(dir,{OPENAI_API_KEY:'',MAKE_WEBHOOK_URL:''});
 const worker=createWorker(assets()),origin='https://carbonflow-quick-test.example';let cookie='';
 async function req(route,body){const form=body instanceof FormData;const response=await worker.fetch(new Request(origin+route,body===undefined?{headers:{cookie}}:{method:'POST',headers:{origin,cookie,...(!form?{'content-type':'application/json'}:{})},body:form?body:JSON.stringify(body)}),env);if(response.headers.getSetCookie().length)cookie=response.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ');return response;}
 async function go(route,body){const r=await req(route,body);const v=await r.json();assert.ok(r.ok,JSON.stringify(v));return v;}
 try{
  await go('/api/auth/register',{workspace:'QA simplified',email:'quick@example.com',password:'test-only-password-123'});
  const p=await go('/api/projects',{name:'Rivermill Methane Capture (fictional)',country:'Pakistan',category:'Methane recovery',status:'Monitoring',price:'18.50',costs:'6500',requirements:['calibration']});
  await go('/api/csv/import',{projectId:p.id,csv:readFileSync('tests/fixtures/Rivermill_Monitoring.csv','utf8')});
  let f=await go('/api/forecast');assert.equal(f.gross,2220000);assert.equal(f.contribution,1570000);assert.equal(f.exposure,2220000);assert.equal(f.findings.length,1);
  const w=(await go('/api/state')).workspace,b=w.batches[0];
  const form=new FormData();form.set('batchId',b.id);form.set('type','calibration');form.set('file',new Blob([readFileSync('tests/fixtures/Rivermill_Equipment_Check.pdf')],{type:'application/pdf'}),'Rivermill_Equipment_Check.pdf');
  const d=await go('/api/upload',form);
  const fields={id:d.id,start:'2026-10-15',end:'2026-12-31',expiry:'2026-12-31',identifier:'RM-CAL-2026-Q4'};
  assert.equal((await req('/api/evidence/quick-review',{...fields,authorized:false})).status,403);
  assert.equal((await req('/api/evidence/quick-review',{...fields,expiry:'2026-11-04',authorized:true})).status,400);
  assert.equal((await go('/api/forecast')).exposure,2220000);
  await go('/api/evidence/quick-review',{...fields,authorized:true});
  f=await go('/api/forecast');assert.equal(f.gross,2220000);assert.equal(f.contribution,1570000);assert.equal(f.exposure,0);assert.equal(f.ready,1200);
  const report=await req('/api/report',{projectId:p.id});assert.ok(report.ok);
  const contents=Buffer.from(await report.bytes()).toString('utf8');assert.match(contents,/Carbon sales outlook/);assert.match(contents,/\$22,200/);assert.match(contents,/\$15,700/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
