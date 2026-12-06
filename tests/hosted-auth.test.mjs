import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createWorker} from '../src/worker.mjs';
import {environment} from '../scripts/local.mjs';
import {assets} from '../scripts/assets.mjs';
import {password} from '../src/store.mjs';
test('hosted owner password sign-in is isolated, protected and persists',async()=>{
 const dir=mkdtempSync(path.join(os.tmpdir(),'cf-host-auth-'));
 const email='fixture@carbonflow.test',pw='integration-test-only-password';
 const env=environment(dir,{LOCAL_MODE:'',CF_LOGIN_EMAIL:email,CF_LOGIN_VERIFIER:await password(pw,'c'.repeat(48),100000),CF_LOGIN_WORKSPACE:'QA private'});
 const server=createWorker(assets()),origin='https://carbonflow-hosted-fixture.example';
 const jar={};async function req(p,v,extra={}){
   const r=await server.fetch(new Request(origin+p,{method:v===undefined?'GET':'POST',headers:{cookie:Object.entries(jar).map(x=>x.join('=')).join('; '),origin,'content-type':'application/json',...extra},body:v===undefined?undefined:JSON.stringify(v)}),env);
   for(const v of r.headers.getSetCookie()){const pair=v.split(';')[0],i=pair.indexOf('=');jar[pair.slice(0,i)]=pair.slice(i+1);}return r;
 }
 try{
  assert.equal((await (await req('/api/auth/mode')).json()).mode,'hosted-password');
  assert.equal((await req('/api/state')).status,401);
  assert.equal((await req('/api/auth/login',{email,password:'wrong-password'})).status,401);
  assert.equal((await req('/api/auth/register',{email,password:pw,workspace:'Unauthorized'})).status,404);
  const good=await req('/api/auth/login',{email,password:pw});assert.equal(good.status,200);
  assert.ok(good.headers.getSetCookie().every(s=>s.includes('Secure')&&s.includes('HttpOnly')));
  const s=await (await req('/api/state',undefined,{'oai-authenticated-user-id':'qa-provider-id'})).json();
  assert.equal(s.label,'QA private');assert.equal(s.workspace.projects.length,0);assert.equal(s.email,email);
  const p=await req('/api/projects',{name:'Persistent project',country:'Pakistan',category:'Methane recovery',status:'Monitoring',price:'18.50',costs:'2000'});
  assert.equal(p.status,200);
  assert.equal((await req('/api/auth/logout',{})).status,200);
  assert.equal((await req('/api/state',undefined,{'oai-authenticated-user-id':'qa-provider-id'})).status,401);
  assert.equal((await req('/api/auth/login',{email,password:pw})).status,200);
  assert.equal((await (await req('/api/state')).json()).workspace.projects[0].name,'Persistent project');
  assert.equal((await req('/demo/DEMO_Monitoring_Template.csv')).status,404);
  assert.equal((await req('/templates/monitoring.csv')).status,200);
  assert.equal((await req('/api/auth/demo',{})).status,404);
  assert.equal((await req('/demo/EcoHarvest_Calibration_Certificate_DEMO.pdf')).status,404);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
