import {DOCX_MIME,docxText,xlsxToCsv} from './office.mjs';
import {calculate,reconcile,audit,now,uid,types,money,seed} from './engine.mjs';
import {amount, batchInput, contractInput, demand, documentFields, Fault, iso, move, number, own, preview, pricingCsv, projectInput, required, sniff, str} from './records.mjs';
import {auth,cookie,eq,freshSession,getWorkspace,hash,limit,makeWorkspace,mutate,password,sessionCookie,sql,validEmail} from './store.mjs';
import {readiness,receiptForecast} from './report.mjs';
import {explain,extract,makeConfig,notify,testOpenAI} from './integrations.mjs';
import {hasWorkspaceKey,saveWorkspaceKey,readWorkspaceKey,removeWorkspaceKey,keyStorageAvailable} from './secrets.mjs';
const maxFile=3*1024*1024;
const sec={
  'content-security-policy':"default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'self'",
  'referrer-policy':'strict-origin-when-cross-origin','x-content-type-options':'nosniff',
  'permissions-policy':'camera=(), microphone=(), geolocation=()',
};
function reply(body,type='application/json; charset=utf-8',status=200,extra={}){
  return new Response(type.startsWith('application/json')?JSON.stringify(body):body,{status,headers:{...sec,'content-type':type,'cache-control':'no-store',...extra}});
}
function cookies(result,...entries){for(const c of entries)result.headers.append('set-cookie',c);return result;}
function mode(req,choice=''){return 'cf_mode='+choice+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(choice==='demo'?86400:choice?604800:0)+(new URL(req.url).protocol==='https:'?'; Secure':'');}
const passwordReady=e=>Boolean(e.CF_LOGIN_EMAIL&&/^[a-f0-9]{48}:[a-f0-9]{64}$/.test(e.CF_LOGIN_VERIFIER||''));
const redirect=(path)=>reply(null,'text/plain',303,{location:path});
const binary=(body,type,name)=>reply(body,type,200,{'content-disposition':'attachment; filename="'+name.replace(/[^a-zA-Z0-9._-]/g,'_')+'"'});
function globalKeyAllowed(e,who,r){
  const allowed=(e.AI_ALLOWED_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  return Boolean(e.OPENAI_API_KEY&&r.kind!=='demo'&&(!allowed.length||allowed.includes(who.email.toLowerCase())));
}
async function config(e,who,r){
  const mc=makeConfig(e), saved=r.kind!=='demo'&&await hasWorkspaceKey(e,who.wid);
  return {ai:saved||globalKeyAllowed(e,who,r),keySaved:saved,keyStorage:keyStorageAvailable(e),model:e.OPENAI_MODEL||'gpt-4.1-mini',make:mc.enabled,allowedRecipients:mc.enabled&&r.kind!=='demo'?[...mc.allow]:[],auth:e.LOCAL_MODE?'local':'chatgpt'};
}
async function aiEnvironment(e,who,r){
  demand(r.kind!=='demo','Use a signed-in workspace.',403);
  const key=await readWorkspaceKey(e,who.wid)||(globalKeyAllowed(e,who,r)?e.OPENAI_API_KEY:null);
  demand(key,'Connect OpenAI under Settings > Integrations.',409);
  return {...e,OPENAI_API_KEY:key};
}
async function analyzeDocument(e,who,r,docId){
  const ai=await aiEnvironment(e,who,r);
  await limit(e,'openai:'+who.wid,25,3600000);await limit(e,'ai-global',120,3600000);
  const doc=own(r.data.documents,docId,'Document');demand(doc.key,'Upload a document file first.');
  demand(doc.review==='Pending review','Analyze pending documents before accepting them.');
  await mutate(e,who.wid,w=>{
    const d=own(w.documents,docId);
    demand(d.review==='Pending review','Document has already been reviewed.');
    demand(d.processing!=='Processing'||Date.now()-Date.parse(d.processingStarted||0)>90000,'Analysis is already in progress.',409);
    d.processing='Processing';d.processingStarted=now();
  });
  try{
    const object=await e.BUCKET.get(doc.key);demand(object,'Original file is unavailable.',404);
    const extraction=await extract(ai,doc,await object.arrayBuffer());
    await mutate(e,who.wid,w=>{
      const d=own(w.documents,docId);
      if(d.review!=='Pending review')return;
      d.extraction=extraction;if(d.uploadCategory==='certificates'&&['calibration','gas','operations','worksheet','other'].includes(extraction.document_type))d.type=extraction.document_type;d.confirmed=false;d.processing='Ready for confirmation';
      audit(w,'AI extraction completed',d.name,who.actor);reconcile(w,who.actor,true);
    });
    return {extraction,message:'AI analysis complete. Review the extracted information and any flagged discrepancies.'};
  }catch(error){
    await mutate(e,who.wid,w=>{const d=own(w.documents,docId);if(d.review==='Pending review')d.processing='Failed — manual review available';
      audit(w,'Document analysis unavailable',d.name,who.actor);reconcile(w,who.actor,true);});
    throw error;
  }
}
function clientOrigin(req){
  const u=new URL(req.url), o=req.headers.get('origin'),site=req.headers.get('sec-fetch-site');
  demand(site!=='cross-site'&&(!o||o===u.origin),'This action must originate from the CarbonFlow workspace.',403);
}
function size(req,max){const raw=req.headers.get('content-length');if(raw)demand(+raw<=max,'Request is too large.',413);}
async function bounded(req,max){
  size(req,max);if(!req.body)return new Uint8Array(0);
  const reader=req.body.getReader(), parts=[];let n=0;
  while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max){await reader.cancel();throw new Fault('Request is too large.',413);}parts.push(value);}
  const result=new Uint8Array(n);let offset=0;for(const p of parts){result.set(p,offset);offset+=p.length;}return result;
}
async function json(req,max=170000){
  demand((req.headers.get('content-type')||'').toLowerCase().startsWith('application/json'),'Send JSON data.',415);
  try{const value=JSON.parse(new TextDecoder().decode(await bounded(req,max)));demand(value&&typeof value==='object'&&!Array.isArray(value),'Expected a JSON object.');return value;}
  catch(error){if(error instanceof Fault)throw error;throw new Fault('Invalid JSON body.');}
}
function ip(req){return req.headers.get('cf-connecting-ip')||'local';}
async function clearSession(e,req){const v=cookie(req,'cf_session');if(/^[a-f0-9]{64}$/.test(v))await sql(e,'DELETE FROM sessions WHERE hash=?',await hash(v)).run();}
async function authenticate(e,req,url){
  if(url.pathname==='/auth/start'&&req.method==='GET'&&!e.LOCAL_MODE)
    return cookies(redirect('/signin-with-chatgpt?returnTo=%2Fapp'),mode(req,''));
  if(url.pathname==='/auth/signout'&&req.method==='GET'&&!e.LOCAL_MODE)
    return cookies(redirect('/signout-with-chatgpt?returnTo=%2F'),mode(req,''));
  if(url.pathname==='/api/auth/mode'&&req.method==='GET')return reply({mode:e.LOCAL_MODE?'local':passwordReady(e)?'hosted-password':'chatgpt'});
  if(url.pathname==='/api/auth/demo'&&req.method==='POST'){
    demand(e.LOCAL_MODE,'Public demo access has been retired. Sign in to your private workspace.',404);
    clientOrigin(req);await limit(e,'demo:'+ip(req),20,3600000);
    const old=await auth(e,req);if(old?.kind==='demo')return reply({ok:true});
    await clearSession(e,req);
    const id=await makeWorkspace(e,'demo:'+uid(),'demo','EcoHarvest Energy');
    return cookies(reply({ok:true},undefined,201),await freshSession(e,req,id),mode(req,'demo'));
  }
  if(url.pathname==='/api/auth/logout'&&req.method==='POST'){
    clientOrigin(req);await clearSession(e,req);return cookies(reply({ok:true}),sessionCookie(req,'',0),mode(req,'signedout'));
  }
  if((url.pathname==='/api/auth/register'||url.pathname==='/api/auth/login')&&req.method==='POST'){
    clientOrigin(req);
    await limit(e,'password-auth-ip:'+ip(req),20,900000);
    const v=await json(req,12000);const email=validEmail(v.email);
    await limit(e,'password-auth-account:'+email,12,900000);
    if(!e.LOCAL_MODE){
      demand(url.pathname.endsWith('/login')&&passwordReady(e),'Password sign-in is not configured.',404);
      // Hosted sign-in supports a securely generated private owner credential only.
      // The verifier lives in deployment secrets; the plaintext password is never stored.
      const salt=e.CF_LOGIN_VERIFIER.split(':')[0];let candidate='';
      try{candidate=await password(v.password,salt,100000);}catch{}
      demand(eq(email,e.CF_LOGIN_EMAIL)&&eq(candidate,e.CF_LOGIN_VERIFIER),'Email or password is incorrect.',401);
      const ownerId='host:'+await hash(email),label=str(e.CF_LOGIN_WORKSPACE,80)||'CarbonFlow Operations';
      await sql(e,'INSERT OR IGNORE INTO accounts (id,email,password,label,created) VALUES (?,?,?,?,?)',ownerId,email,'host-managed',label,now()).run();
      const rec=await sql(e,'SELECT id,label FROM accounts WHERE email=?',email).first();
      demand(rec&&rec.id===ownerId,'Account configuration conflict.',409);
      await clearSession(e,req);const wid=await makeWorkspace(e,'local:'+ownerId,'local',rec.label);
      return cookies(reply({ok:true}),await freshSession(e,req,wid,ownerId),mode(req,'password'));
    }
    let rec=await sql(e,'SELECT * FROM accounts WHERE email=?',email).first();
    if(url.pathname.endsWith('/register')){
      demand(!rec,'This email already has an account.',409);
      const label=required(v.workspace,'Workspace name',80);const id=uid();
      const r=await sql(e,'INSERT OR IGNORE INTO accounts (id,email,password,label,created) VALUES (?,?,?,?,?)',id,email,await password(v.password),label,now()).run();
      demand(r.meta.changes===1,'This email already has an account.',409);
      rec={id,label};
    }else{
      let check='';
      try{check=await password(v.password,rec?.password.split(':')[0]||'invalid-account-salt-value');}catch{}
      demand(rec&&eq(check,rec.password),'Email or password is incorrect.',401);
    }
    await clearSession(e,req);const wid=await makeWorkspace(e,'local:'+rec.id,'local',rec.label);
    return cookies(reply({ok:true}),await freshSession(e,req,wid,rec.id),mode(req,'password'));
  }
  return null;
}
async function makeCallback(e,req){
  const secret=e.MAKE_CALLBACK_SECRET;
  demand(secret?.length>=32&&eq(req.headers.get('authorization')||'','Bearer '+secret),'Invalid callback authentication.',401);
  const v=await json(req,8000);const id=required(v.event_id,'Event ID',80);
  demand(['acknowledged','completed','failed'].includes(v.status),'Unsupported callback status.');
  const match=await sql(e,'SELECT workspace_id FROM callbacks WHERE event_id=?',id).first();
  demand(match,'Automation event not found.',404);
  const {output}=await mutate(e,match.workspace_id,w=>{
    const ev=own(w.events,id,'Automation event');
    if(['Completed','Failed'].includes(ev.status)||(ev.status==='Acknowledged'&&v.status==='acknowledged'))return {duplicate:true};
    ev.status={acknowledged:'Acknowledged',completed:'Completed',failed:'Failed'}[v.status];
    ev.updated=now();ev.executionId=str(v.external_execution_id,100);ev.message=str(v.message,220);
    audit(w,'Automation '+ev.status.toLowerCase(),ev.message||'Authenticated Make.com callback','Make.com');
    return {duplicate:false};
  });return reply({ok:true,...output});
}
async function state(e,who){
  if(who.kind==='site')await makeWorkspace(e,who.wid,'site','My carbon workspace');
  let r=await getWorkspace(e,who.wid);
  if(r.kind!=='demo'&&r.data.findings.some(f=>f.status==='Open'&&!r.data.tasks.some(t=>t.findingId===f.id))){await mutate(e,who.wid,w=>reconcile(w,who.actor,true));r=await getWorkspace(e,who.wid);}
  return reply({label:r.label,kind:r.kind,email:who.email,integrations:await config(e,who,r),workspace:r.data});
}
async function upload(e,req,who){
  const ct=req.headers.get('content-type')||'';
  demand(/^multipart\/form-data;/.test(ct),'Select a file to upload.',415);
  const body=await bounded(req,maxFile+32000);
  const data=await new Response(body,{headers:{'content-type':ct}}).formData().catch(()=>{throw new Fault('Invalid upload format.');});
  const f=data.get('file');demand(f&&typeof f!=='string'&&f.size>0&&f.size<=maxFile,'Choose a supported document under 3 MB.',413);
  await limit(e,'upload:'+who.wid,40,3600000);
  const bytes=await f.arrayBuffer(),name=String(f.name||'').toLowerCase();
  const category=String(data.get('uploadCategory')||'');
  const allowed={reports:['application/pdf',DOCX_MIME],certificates:['application/pdf','image/png','image/jpeg'],agreements:['application/pdf',DOCX_MIME]};
  const mime=name.endsWith('.docx')?(await docxText(bytes),DOCX_MIME):sniff(bytes);
  if(category)demand(allowed[category]?.includes(mime),'This format is not accepted for the selected upload category.',415);
  const digest=await hash(bytes),id=uid();
  const key=who.wid+'/'+id;
  demand(e.BUCKET,'Private upload storage is unavailable.',503);
  const r=await getWorkspace(e,who.wid);const batch=own(r.data.batches,data.get('batchId'),'Batch');
  const fields=documentFields({...Object.fromEntries(data.entries()),type:category==='reports'?'monitoring':category==='agreements'?'agreement':category==='certificates'&& !['gas','calibration','operations','worksheet','other'].includes(data.get('type'))?'calibration':data.get('type')},batch);
  demand(!r.data.documents.some(d=>d.hash===digest),'This exact document has already been uploaded in this workspace.',409);
  await e.BUCKET.put(key,bytes,{httpMetadata:{contentType:mime}});
  try{
    await mutate(e,who.wid,w=>{
      demand(w.documents.length<250,'Document capacity reached.',409);
      demand(!w.documents.some(d=>d.hash===digest),'This exact document has already been uploaded in this workspace.',409);
      const x=own(w.batches,batch.id,'Batch');
      w.documents.push({id,key,mime,hash:digest,name:str(f.name,150)||'evidence',size:f.size,projectId:x.projectId,batchId:x.id,...fields,uploadCategory:category||null,
        review:'Pending review',extraction:null,processing:'Not processed',confirmed:false,reductions:null,source:'Private upload',date:now()});
      audit(w,'Document uploaded',str(f.name,150)+' · '+x.reference,who.actor);reconcile(w,who.actor,r.kind!=='demo');
    });
  }catch(error){await e.BUCKET.delete(key).catch(()=>{});throw error;}
  if(data.get('analyze')==='yes'){
    try{const analysis=await analyzeDocument(e,who,await getWorkspace(e,who.wid),id);return reply({id,analyzed:true,message:analysis.message},undefined,201);}
    catch(error){return reply({id,analyzed:false,message:'File saved. AI analysis could not finish: '+(error instanceof Fault?error.message:'Try analysis again or review manually.')},undefined,201);}
  }
  return reply({id,message:'File saved. Review the document before accepting it.'},undefined,201);
}
async function dispatch(e,who,r,v){
  const mc=makeConfig(e);
  demand(mc.enabled,'Make.com is not configured. Your corrective task remains saved.',409);
  demand(r.kind!=='demo','External dispatch is disabled in the public demo. Use a signed-in workspace.',403);
  demand(v.authorized===true,'Explicitly authorize this notification before sending.',403);
  const t=own(r.data.tasks,v.id,'Task');demand(mc.allow.has(t.email),'The recipient is not on the authorized notification allowlist.',403);
  const p=own(r.data.projects,t.projectId,'Project'),f=own(r.data.findings,t.findingId,'Finding');
  const id=uid();await sql(e,'INSERT INTO callbacks (event_id,workspace_id) VALUES (?,?)',id,who.wid).run();
  const {output:ev}=await mutate(e,who.wid,w=>{
    const task=own(w.tasks,t.id,'Task');demand(task.status!=='Resolved','Resolved tasks cannot be dispatched.',409);
    const prev=w.events.find(x=>x.taskId===task.id&&x.status!=='Failed');
    demand(!prev,'A notification already exists for this task. Check its execution status.',409);
    const event={id,workspace:who.wid,taskId:t.id,status:'Pending',created:now(),updated:now(),message:'Recorded before calling Make.com'};
    w.events.unshift(event);audit(w,'Automation pending',t.title,who.actor);return event;
  }).catch(async error=>{await sql(e,'DELETE FROM callbacks WHERE event_id=?',id).run();throw error;});
  let error;
  try{await notify(e,mc,ev,t,p,f);}catch(err){error=err;}
  await mutate(e,who.wid,w=>{
    const saved=own(w.events,id);if(saved.status!=='Pending')return;
    // Timeouts or upstream errors are ambiguous. A human must inspect Make history before sending again.
    saved.status=error?'Delivery unconfirmed':'Dispatched';saved.updated=now();
    saved.message=error?'Webhook did not return success. Check Make execution history before retrying.':'Webhook accepted. Waiting for an authenticated execution callback.';
    audit(w,'Automation '+saved.status.toLowerCase(),t.title,who.actor);
  });
  return reply({id,message:error?'Webhook delivery could not be confirmed. Check execution history.':'Webhook accepted. Waiting for completion callback.'});
}
async function api(e,req,url,who){
  const path=url.pathname,verb=req.method;
  if(path==='/api/state'&&verb==='GET')return state(e,who);
  if(path==='/api/reset'&&verb==='POST'){
    demand(e.LOCAL_MODE,'Public demo access has been retired.',404);
    demand(who.kind==='demo','Only isolated demo workspaces can be reset.',403);await limit(e,'reset:'+ip(req),15,3600000);
    const id=await makeWorkspace(e,'demo:'+uid(),'demo','EcoHarvest Energy');
    await clearSession(e,req);return cookies(reply({ok:true}),await freshSession(e,req,id),mode(req,'demo'));
  }
  if(path==='/api/upload'&&verb==='POST')return upload(e,req,who);
  if(path==='/api/table/convert'&&verb==='POST'){
    const ct=req.headers.get('content-type')||'';demand(/^multipart\/form-data;/.test(ct),'Choose an XLSX file.',415);
    const body=await bounded(req,maxFile+32000);
    const form=await new Response(body,{headers:{'content-type':ct}}).formData().catch(()=>{throw new Fault('Invalid spreadsheet upload.');});
    const file=form.get('file');demand(file&&typeof file!=='string'&&file.size>0&&file.size<=maxFile&&/\.xlsx$/i.test(file.name),'Choose an XLSX file under 3 MB.',415);
    return reply({csv:await xlsxToCsv(await file.arrayBuffer())});
  }
  const r=await getWorkspace(e,who.wid);
  if(path.startsWith('/api/files/')&&verb==='GET'){
    const d=own(r.data.documents,path.split('/').at(-1),'Document');
    demand(d.key,'This fictional seed record is metadata only; download sample PDFs from Reports.',404);
    const object=await e.BUCKET.get(d.key);demand(object,'Original file is unavailable.',404);
    return binary(object.body,d.mime,d.name);
  }
  if(path==='/api/forecast'&&verb==='GET'){
    const project=url.searchParams.get('project')||'',period=url.searchParams.get('period')||'';
    const days=number(url.searchParams.get('delay')??45,'Delay',{integer:true,max:365});
    const unitPrice=url.searchParams.has('price')?amount(url.searchParams.get('price')):null;
    if(project)own(r.data.projects,project,'Project');
    const f=calculate(r.data,project,period,{delay:days,price:unitPrice});const receipts=receiptForecast(f,days);
    return reply({...f,receipts});
  }
  if(verb!=='POST')throw new Fault('Page or action not found.',404);
  const v=await json(req);
  if(path==='/api/seed-private'){
    demand(e.LOCAL_MODE,'Sample import has been retired.',404);
    demand(r.kind!=='demo'&&v.confirmed===true,'Use a signed-in empty workspace and confirm the import.',403);
    await mutate(e,who.wid,w=>{
      demand(!w.projects.length&&!w.documents.length&&!w.batches.length&&!w.contracts.length&&!w.tasks.length,'This workspace already has project data. It will not be overwritten.',409);
      const fixture=seed();
      Object.assign(w,fixture,{demoFixture:true,activity:[...fixture.activity,...w.activity]});
      audit(w,'Fictional sample loaded','EcoHarvest Energy sample added to private workspace',who.actor);
    });
    return reply({message:'Fictional EcoHarvest sample loaded.'});
  }
  if(path==='/api/csv/preview')return reply({rows:preview(v.csv,r.data,v.projectId)});
  if(path==='/api/pricing/preview')return reply(pricingCsv(v.csv));
  if(path==='/api/automation/dispatch')return dispatch(e,who,r,v);
  if(path==='/api/report'){
    const p=own(r.data.projects,v.projectId,'Project');
    const change=await mutate(e,who.wid,w=>audit(w,'Draft report generated',p.name,who.actor));
    return binary(readiness(change.data,p,r.kind==='demo'||change.data.demoFixture),'application/pdf','CarbonFlow_Readiness_Report.pdf');
  }
  if(path==='/api/settings/openai'){
    demand(r.kind!=='demo','Sign in to configure AI.',403);await limit(e,'openai-key:'+who.wid,8,3600000);
    if(v.remove===true){await removeWorkspaceKey(e,who.wid);return reply({message:'Saved OpenAI key removed.'});}
    demand(keyStorageAvailable(e),'Secure key storage is not configured.',503);
    const key=typeof v.apiKey==='string'?v.apiKey.trim():'';
    demand(/^sk-[A-Za-z0-9_-]{16,500}$/.test(key),'Enter a valid OpenAI API key beginning with sk-.');
    await testOpenAI({...e,OPENAI_API_KEY:key});
    await saveWorkspaceKey(e,who.wid,key);
    await mutate(e,who.wid,w=>audit(w,'OpenAI connected','Workspace API key tested and saved encrypted.',who.actor));
    return reply({message:'OpenAI connected. Key tested and saved securely.'});
  }
  if(path==='/api/extract')return reply(await analyzeDocument(e,who,r,v.id));
  if(path==='/api/finding/explain'){
    const aiEnv=await aiEnvironment(e,who,r);
    await limit(e,'openai:'+who.wid,25,3600000);await limit(e,'ai-global',120,3600000);
    const f=own(r.data.findings,v.id,'Finding'),p=own(r.data.projects,f.projectId,'Project'),b=r.data.batches.find(x=>x.id===f.batchId);
    const ai=await explain(aiEnv,f,p,b);
    await mutate(e,who.wid,w=>{own(w.findings,v.id).ai=ai;audit(w,'AI corrective brief generated',f.title,who.actor);});
    return reply({ai,message:'AI brief generated. Review before acting.'});
  }
  const {output}=await mutate(e,who.wid,(w,workspace)=>{
    const log=(event,detail)=>audit(w,event,detail,who.actor);
    let id, message;
    if(path==='/api/projects'){
      const project=projectInput(v,v.id?own(w.projects,v.id,'Project'):null);
      demand(w.projects.length<35||v.id,'Project capacity reached.',409);
      move(w.projects,project);id=project.id;message=v.id?'Project updated.':'Project created.';
      log(v.id?'Project updated':'Project created',project.name);
    }else if(path==='/api/batches'){
      own(w.projects,v.projectId,'Project');
      const b=batchInput(v,v.projectId),old=v.id?own(w.batches,v.id,'Batch'):null;
      if(old)demand(old.projectId===b.projectId,'Cannot move a batch between projects.');
      demand(!w.batches.some(x=>x.projectId===b.projectId&&x.id!==old?.id&&x.reference.toLowerCase()===b.reference.toLowerCase()),'This batch reference already exists.',409);
      demand(w.batches.length<160||old,'Monitoring batch capacity reached.',409);
      if(old)b.id=old.id;move(w.batches,b);id=b.id;message='Monitoring batch saved.';log('Monitoring batch saved',b.reference);
    }else if(path==='/api/csv/import'){
      const rows=preview(v.csv,w,v.projectId);
      demand(!rows.some(x=>x.status==='Invalid'),'Fix invalid rows before importing.');
      const valid=rows.filter(x=>x.status!=='Duplicate skipped');
      demand(w.batches.length+valid.length<=160,'Monitoring batch capacity exceeded.',409);
      w.batches.push(...valid.map(x=>x.data));message='Imported '+valid.length+'; skipped '+(rows.length-valid.length)+' duplicate row(s).';
      log('CSV import confirmed',message);
     }else if(path==='/api/pricing/apply'){
      const b=own(w.batches,v.batchId,'Reporting batch'),p=own(w.projects,b.projectId,'Project');
      p.price=amount(v.price,'Selling price');p.costs=amount(v.costs,'Project costs');b.units=number(v.units,'Expected credits',{integer:true,max:10000000});
      id=b.id;message='Revenue and pricing saved. Forecast recalculated.';log('Revenue and pricing updated',p.name+' · '+b.reference);
    }else if(path==='/api/agreements/confirm'){
      const d=own(w.documents,v.id,'Document');demand(d.type==='agreement'&&d.review==='Pending review','Choose a pending buyer agreement.');
      demand(v.authorized===true,'Confirm the agreement details from the source file.',403);
      demand(w.contracts.length<100,'Buyer commitment capacity reached.',409);
      const c=contractInput({...v,delivered:0,status:'Planning commitment'},d.projectId,null);c.documentId=d.id;w.contracts.push(c);
      Object.assign(d,{confirmed:true,processing:d.extraction?'AI fields confirmed':'Manually confirmed',review:'Accepted',reviewedAt:now(),reviewedBy:who.actor,contractId:c.id});
      id=d.id;message='Buyer agreement saved. Delivery forecast recalculated.';log('Buyer agreement confirmed',c.buyer);
    }else if(path==='/api/contracts'){
      const p=own(w.projects,v.projectId,'Project');
      const old=v.id?own(w.contracts,v.id,'Contract'):null;
      const c=contractInput(v,p.id,old);
      demand(w.contracts.length<100||old,'Buyer contract capacity reached.',409);
      move(w.contracts,c);id=c.id;message='Buyer commitment saved.';log('Buyer contract saved',c.buyer);
    }else if(path==='/api/tasks'){
      const f=own(w.findings,v.findingId,'Finding'), existing=w.tasks.find(t=>t.findingId===f.id);
      demand(f.status==='Open','This finding is resolved.');
      demand(!existing,'A task already exists for this finding.',409);
      demand(w.tasks.length<150,'Task capacity reached.',409);
      const task={id:uid(),findingId:f.id,projectId:f.projectId,batchId:f.batchId,title:required(v.title,'Task title'),email:validEmail(v.email),
        due:iso(v.due,'Target date'),notes:str(v.notes,600),status:'Open',createdAt:now()};
      w.tasks.push(task);id=task.id;message='Corrective action created.';log('Corrective action created',task.title);
    }else if(path==='/api/tasks/assign'){
      const task=own(w.tasks,v.id,'Task');demand(task.status==='Open','Only open actions can be assigned.');
      task.email=validEmail(v.email);task.due=iso(v.due,'Target date');task.notes=str(v.notes,600);
      id=task.id;message='Corrective action assigned.';log('Task assigned',task.title);
    }else if(path==='/api/automation/retry-authorization'){
      const ev=own(w.events,v.id,'Automation event');
      demand(ev.status==='Delivery unconfirmed'&&v.inspected===true,'Confirm that Make history shows this notification was not sent.',409);
      ev.status='Failed';ev.message='Owner checked Make execution and authorized a controlled retry.';ev.updated=now();
      message=ev.message;log('Automation retry authorized',ev.taskId);
    }else if(path==='/api/evidence/quick-review'){
      const d=own(w.documents,v.id,'Document'),b=own(w.batches,d.batchId,'Batch');
      demand(d.type==='calibration'&&d.review==='Pending review','Choose a pending equipment-check document.');
      demand(v.authorized===true,'Confirm that you reviewed the source document.',403);
      demand(v.start&&v.end,'Enter the actual document dates.');
      const fields=documentFields({...v,type:'calibration'},b);
      demand(fields.start<=b.start&&fields.end>=b.end,'The entered coverage dates must include the full monitoring period.');
      demand(fields.expiry&&fields.expiry>=b.end,'The equipment record must remain valid through the end of the monitoring period.');
      const previous=calculate(w).exposure;
      Object.assign(d,fields,{identifier:str(v.identifier,120),confirmed:true,processing:d.extraction?'AI fields confirmed':'Manually confirmed',review:'Accepted',reviewNote:'Equipment record dates checked by workspace owner.',reviewedBy:who.actor,reviewedAt:now()});
      id=d.id;log('Equipment-check document confirmed and accepted',d.name);
      const diff=previous-calculate(w).exposure;
      message=diff>0?money(diff)+' in projected sales no longer carries this documentation flag.':'Equipment check accepted. Other open requirements, if any, remain.';
    }else if(path==='/api/evidence/confirm'){
      const doc=own(w.documents,v.id,'Document'),b=own(w.batches,doc.batchId,'Batch');
      demand(doc.review==='Pending review','Only pending documents can be confirmed.');
      demand(v.start&&v.end,'Enter the actual document coverage dates.');
      if(doc.uploadCategory==='reports')demand(v.type==='monitoring','Project Reports must remain monitoring reports.');
      if(doc.uploadCategory==='certificates')demand(['calibration','gas','operations','worksheet','other'].includes(v.type),'Choose a supporting evidence type.');
      Object.assign(doc,documentFields(v,b));doc.identifier=str(v.identifier,120);
      doc.reductions=v.reductions===''||v.reductions==null?null:number(v.reductions,'Reported reductions');
      doc.confirmed=true;doc.processing=doc.extraction?'AI fields confirmed':'Manually confirmed';
      if(v.updateBatch===true){
        demand(doc.type==='monitoring'&&doc.reductions!==null,'Only a monitoring report with stated reductions can update a batch.');
        demand(doc.start===b.start&&doc.end===b.end,'Use a monitoring report covering the exact batch period.');
        b.reductions=doc.reductions;b.confirmed=true;
      }
      id=doc.id;message='Document fields confirmed. Evidence is still pending review.';log('Document fields confirmed',doc.name);
    }else if(path==='/api/evidence/review'){
      const d=own(w.documents,v.id,'Document');
      demand(d.review==='Pending review','This document has already been reviewed.',409);
      demand(['Accepted','Rejected'].includes(v.review),'Choose accept or reject.');
      demand(v.authorized===true,'Authorize the selected evidence decision.',403);
      demand(v.review!=='Accepted'||d.confirmed,'Confirm document fields before accepting.');
      const previous=calculate(w).exposure;
      d.review=v.review;d.reviewNote=str(v.note,500);d.reviewedBy=who.actor;d.reviewedAt=now();
      log('Evidence '+v.review.toLowerCase(),d.name);
      const diff=previous-calculate(w).exposure;
      message=diff>0?'Evidence blocker addressed. '+money(diff)+' in associated projected sales no longer carries this specific documentation flag.':'Evidence '+v.review.toLowerCase()+'.';
    }else if(path==='/api/settings'){
      workspace.label=required(v.label,'Workspace name',80);message='Workspace settings saved.';log('Workspace settings saved',workspace.label);
    }else throw new Fault('Action not found.',404);
    reconcile(w,who.actor,workspace.kind!=='demo');return {id,message};
  });
  return reply(output);
}
export function createWorker(assets={}) {
  return {async fetch(req,e){
    const u=new URL(req.url), path=u.pathname, verb=req.method;
    try{
      if(path==='/api/health'){
        await sql(e,'SELECT id FROM workspaces LIMIT 1').first();
        return reply({status:'ok',database:'available',privateStorage:Boolean(e.BUCKET)});
      }
      if(path==='/api/integrations/make/callback'&&verb==='POST')return await makeCallback(e,req);
      if(path.startsWith('/api/auth/')||path.startsWith('/auth/')){
        const res=await authenticate(e,req,u);if(res)return res;
      }
      if(path.startsWith('/api/')){
        if(!['GET','HEAD'].includes(verb))clientOrigin(req);
        const who=await auth(e,req);demand(who&&(e.LOCAL_MODE||who.kind!=='demo'),'Sign in to your private workspace.',401);
        if(who.kind==='site'&&path!=='/api/state')await makeWorkspace(e,who.wid,'site','My carbon workspace');
        return await api(e,req,u,who);
      }
      if(verb!=='GET'&&verb!=='HEAD')throw new Fault('Method not supported.',405);
      if(path==='/app'){
        const who=await auth(e,req);if(!who||(!e.LOCAL_MODE&&who.kind==='demo'))return redirect('/login');
      }
      const lookup=['/','/app','/login'].includes(path)?'/index.html':path;
      const asset=Object.hasOwn(assets,lookup)?assets[lookup]:null;
      demand(asset,'Page not found.',404);
      const [type,body]=asset;
      return reply(verb==='HEAD'?null:body,type,200,type.startsWith('text/html')?{}:{'cache-control':'public, max-age=300'});
    }catch(error){
      if(!(error instanceof Fault)){console.error('CarbonFlow request failed',path,error?.message);return reply({error:'Something went wrong. Try again or contact the workspace administrator.'},undefined,500);}
      return reply({error:error.message},undefined,error.status);
    }
  }};
}
