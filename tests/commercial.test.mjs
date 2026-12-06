import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {deflateRawSync} from 'node:zlib';
import {createWorker} from '../src/worker.mjs';
import {environment} from '../scripts/local.mjs';
import {assets} from '../scripts/assets.mjs';
import {sql,password} from '../src/store.mjs';
import {docxText,xlsxToCsv} from '../src/office.mjs';
// Small in-memory Office archives; these are test fixtures only, never published.
function officeZip(entries){
 let offset=0;const locals=[],central=[];
 for(const [filename,text] of Object.entries(entries)){
   const n=Buffer.from(filename), raw=Buffer.from(text),body=deflateRawSync(raw),h=Buffer.alloc(30),c=Buffer.alloc(46);
   h.writeUInt32LE(0x04034b50);h.writeUInt16LE(8,8);h.writeUInt32LE(body.length,18);h.writeUInt32LE(raw.length,22);h.writeUInt16LE(n.length,26);
   c.writeUInt32LE(0x02014b50);c.writeUInt16LE(8,10);c.writeUInt32LE(body.length,20);c.writeUInt32LE(raw.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
   const local=Buffer.concat([h,n,body]);locals.push(local);central.push(Buffer.concat([c,n]));offset+=local.length;
 }
 const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(central.length,8);end.writeUInt16LE(central.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...locals,directory,end]);
}
const docx=officeZip({'word/document.xml':'<w:document><w:body><w:p><w:r><w:t>Monitoring &amp; evidence</w:t></w:r></w:p><w:p><w:r><w:t>2026-11-01</w:t></w:r></w:p></w:body></w:document>'});
const sheet=(headers,values)=>officeZip({'xl/worksheets/sheet1.xml':'<worksheet><sheetData>'+[headers,values].map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>'<c r="'+String.fromCharCode(65+j)+(i+1)+'" t="inlineStr"><is><t>'+v+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>'});
const pricing=sheet(['expected_credits','sale_price','costs'],['1500','20','300']);
test('Office format parser reads DOCX and XLSX and rejects invalid archives',async()=>{
 assert.equal(await docxText(docx),'Monitoring & evidence\n2026-11-01');
 assert.equal(await xlsxToCsv(pricing),'"expected_credits","sale_price","costs"\n"1500","20","300"');
 await assert.rejects(docxText(pricing),/missing word\/document/);
 await assert.rejects(xlsxToCsv(Buffer.from('invalid')),/Invalid Office/);
});
test('commercial workflow: private key encryption, five categories, mocked OpenAI response, financial impact and actions',async()=>{
 const dir=mkdtempSync(path.join(os.tmpdir(),'cf-commercial-'));
 const email='fixture@carbonflow.test',pw='commercial-test-password',key='sk-fixture-not-a-real-key-1234567890';
 const env=environment(dir,{LOCAL_MODE:'',OPENAI_API_KEY:'',CF_SECRET_KEY:'ab'.repeat(32),CF_LOGIN_EMAIL:email,CF_LOGIN_VERIFIER:await password(pw,'c'.repeat(48),100000),CF_LOGIN_WORKSPACE:'Commercial QA'});
 const server=createWorker(assets()),origin='https://carbonflow-test.example';
 const jar={};const oldFetch=globalThis.fetch;let extractionCount=0;
 globalThis.fetch=async(url,opts)=>{
   assert.equal(url,'https://api.openai.com/v1/responses');assert.equal(opts.headers.authorization,'Bearer '+key);const req=JSON.parse(opts.body);assert.equal(req.store,false);
   if(!req.text)return Response.json({status:'completed'});
   extractionCount++;
   const data={document_type:'monitoring',project_name:'Different Project',batch_reference:'B1',monitoring_period_start:'2026-11-01',monitoring_period_end:'2026-11-30',reported_net_reductions_tco2e:900,expiry:null,document_identifier:'R1',referenced_evidence:[],source_fields:[{field:'project_name',page:null,excerpt:'Different Project'}],uncertainties:[],requires_human_review:true};
   return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(data)}]}]});
 };
 async function req(p,v){
   const form=v instanceof FormData;const r=await server.fetch(new Request(origin+p,{method:v===undefined?'GET':'POST',headers:{cookie:Object.entries(jar).map(x=>x.join('=')).join('; '),origin,...(!form?{'content-type':'application/json'}:{})},body:v===undefined?undefined:form?v:JSON.stringify(v)}),env);
   for(const v of r.headers.getSetCookie()){const pair=v.split(';')[0],i=pair.indexOf('=');jar[pair.slice(0,i)]=pair.slice(i+1);}return r;
 }
 async function ok(p,v,status=200){const r=await req(p,v);const a=await r.json();assert.equal(r.status,status,JSON.stringify(a));return a;}
 try{
   await ok('/api/auth/login',{email,password:pw});
   assert.equal((await ok('/api/state')).integrations.ai,false);
   await ok('/api/settings/openai',{apiKey:key});
   const s=await ok('/api/state');assert.equal(s.integrations.ai,true);assert.ok(!JSON.stringify(s).includes(key));
   const row=await sql(env,'SELECT cipher,nonce FROM workspace_secrets').first();assert.ok(row.cipher&&!row.cipher.includes(key));assert.equal(row.nonce.length,24);
   const {id:projectId}=await ok('/api/projects',{name:'Real Project',country:'Pakistan',category:'Methane recovery',status:'Monitoring',price:15,costs:100,requirements:['monitoring','calibration']});
   const csv='reference,start,end,reductions,units,issuance\nB1,2026-11-01,2026-11-30,1000,1000,2027-01-01';
   await ok('/api/csv/import',{projectId,csv});let st=await ok('/api/state');const batchId=st.workspace.batches[0].id;
   assert.equal(st.workspace.tasks.length,2);
   const fd=new FormData();fd.set('file',new Blob([pricing]),'pricing.xlsx');
   const {csv:pricingCSV}=await ok('/api/table/convert',fd);
   const prices=await ok('/api/pricing/preview',{csv:pricingCSV});await ok('/api/pricing/apply',{batchId,...prices});
   assert.equal((await ok('/api/forecast')).gross,3000000);
   const upload=(file,name,type,category,analyze='no')=>{const d=new FormData();d.set('file',new Blob([file]),name);d.set('batchId',batchId);d.set('type',type);d.set('uploadCategory',category);d.set('analyze',analyze);return d;};
   const rep=await ok('/api/upload',upload(docx,'report.docx','monitoring','reports','yes'),201);assert.equal(rep.analyzed,true);assert.equal(extractionCount,1);
   st=await ok('/api/state');assert.ok(st.workspace.documents[0].extraction);assert.ok(st.workspace.findings.some(f=>f.rule==='ai-project'&&f.status==='Open'));assert.ok(st.workspace.findings.some(f=>f.rule==='ai-quantity'&&f.status==='Open'));assert.equal((await ok('/api/forecast')).exposure,3000000);
   assert.ok(st.workspace.findings.filter(f=>f.status==='Open').every(f=>st.workspace.tasks.some(t=>t.findingId===f.id)));
   await ok('/api/evidence/confirm',{id:rep.id,type:'monitoring',start:'2026-11-01',end:'2026-11-30',reductions:1000,updateBatch:true});
   await ok('/api/evidence/review',{id:rep.id,review:'Accepted',authorized:true});
   assert.equal((await req('/api/upload',upload(officeZip({'word/document.xml':'<w:p><w:r><w:t>Certificate</w:t></w:r></w:p>'}),'wrong.docx','calibration','certificates'))).status,415);
   const cert=await ok('/api/upload',upload('%PDF-1.4 certificate','certificate.pdf','calibration','certificates'),201);
   await ok('/api/evidence/quick-review',{id:cert.id,start:'2026-11-01',end:'2026-11-30',expiry:'2027-01-01',authorized:true});
   assert.equal((await ok('/api/forecast')).exposure,0);
   const agree=await ok('/api/upload',upload('%PDF-1.4 buyer agreement','agreement.pdf','agreement','agreements'),201);
   await ok('/api/agreements/confirm',{id:agree.id,buyer:'Buyer A',units:100,price:25,due:'2027-02-01',paymentDays:30,authorized:true});
   const result=await ok('/api/forecast');assert.equal(result.contracted,100);assert.equal(result.contractedValue,250000);
   await ok('/api/settings/openai',{remove:true});assert.equal((await ok('/api/state')).integrations.ai,false);
   assert.equal((await req('/api/files/'+rep.id,undefined)).status,200);
 }finally{globalThis.fetch=oldFetch;rmSync(dir,{recursive:true,force:true});}
});
