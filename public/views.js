import {ic,h,q,n,usd,days,stamp,brand,button,link,tag,badge,select,option,field,hidden,submit,note,empty,page,card,records,cellTitle,go,metric,plot,chart,inputCards} from './ui.js?v=8';
const mainNav=[
  ['dashboard','Overview'],['projects','Projects'],['intelligence','Evidence'],['forecast','Forecast'],['reports','Reports'],
];
const areas={
  dashboard:['dashboard','Overview'],projects:['projects','Projects'],monitoring:['projects','Projects'],
  intelligence:['intelligence','Evidence'],evidence:['intelligence','Evidence'],actions:['intelligence','Evidence'],
  forecast:['forecast','Forecast'],contracts:['forecast','Forecast'],reports:['reports','Reports'],
  settings:['settings','Settings'],activity:['settings','Settings'],integrations:['settings','Settings'],
};
export const labels=Object.fromEntries(Object.entries(areas).map(([view,[,label]])=>[view,label]));
const tabs={
  projects:[['projects','Projects'],['monitoring','Monitoring']],
  intelligence:[['intelligence','Findings'],['evidence','Documents'],['actions','Tasks']],
  forecast:[['forecast','Forecast'],['contracts','Buyer contracts']],
  settings:[['settings','Preferences'],['integrations','Integrations'],['activity','Activity']],
};
function areaTabs(view){
  const group=areas[view]?.[0],items=tabs[group];
  if(!items)return '';
  return '<nav class="area-tabs" aria-label="'+h(areas[view][1])+' sections">'+items.map(([k,l])=>'<a href="/app?view='+k+'"'+(k===view?' aria-current="page"':'')+'>'+h(l)+'</a>').join('')+'</nav>';
}
function appPage(S,title,desc='',actions=''){return page(title,desc,actions)+areaTabs(S.view);}
const kpi=(f)=>'<div class="metrics">'+metric('Projected gross sales',usd(f.gross),'','dollar','','Forecast units × assumed sale price. Not earned revenue.')+
metric('Sales flagged',usd(f.exposure),'','warning',f.exposure?'flag':'','Projected sales tied to unresolved evidence gaps. Not a confirmed loss.')+
metric('Forecast credits',n(f.units),'','chart','','Forecast units are not issued credits.')+
metric('Evidence-complete units',n(f.ready),'','shield','','Forecast units whose batches meet the internal evidence checklist.')+'</div>';

function exposureBar(f,interactive=false,findings=[]){
  if(!f?.units)return '<div class="exposure-empty">No forecast batches yet.</div>';
  const batches=f.batches||[], valueTotal=f.gross||0, denominator=valueTotal||f.units;
  const pts=batches.length?batches:[{reference:'Forecast without flags',cents:Math.max(0,f.gross-f.exposure),units:f.ready,ready:true},{reference:'Forecast with flags',cents:f.exposure,units:f.units-f.ready,ready:false}];
  return '<div class="exposure-bar" role="group" aria-label="Forecast sales by monitoring batch">'+pts.filter(b=>valueTotal?b.cents>0:b.units>0).map(b=>{
    const weight=valueTotal?b.cents:b.units,pct=weight/denominator*100, desc=b.reference+' · '+n(b.units)+' forecast units · '+usd(b.cents)+(b.ready?' · internally evidence-complete':' · evidence flag');
    const finding=findings.find(x=>x.batchId===b.id);
    const cls='exposure-segment '+(b.ready?'ready':'flagged');
    return interactive&&finding?'<button class="'+cls+'" style="flex-basis:'+pct+'%" type="button" data-action="finding" data-id="'+h(finding.id)+'" aria-label="'+h(desc)+'" title="'+h(desc)+'"><span></span></button>':
      '<span class="'+cls+'" style="flex-basis:'+pct+'%" title="'+h(desc)+'" role="img" aria-label="'+h(desc)+'"></span>';
  }).join('')+'</div>';
}
export function landing(){
  return '<div class="landing"><nav class="site-nav">'+brand()+'<div class="links"><a href="#workflow">How it works</a></div><a class="site-signin" href="/login">Sign in '+ic('arrow')+'</a></nav>'+
    '<main><section class="editorial-hero wrap"><div class="hero-intro"><span class="hero-category">Carbon revenue operations</span><h1>From impact<br>to <em>income.</em></h1><div class="hero-lower"><p>Understand your carbon project records, resolve documentation issues and forecast revenue.</p>'+link('Open your workspace','/login','primary','arrow')+'</div></div>'+
      '<div class="real-flow" id="workflow">'+[['Upload','Your monitoring figures and supporting documents.'],['Analyze','AI extracts facts and flags details that need review.'],['Resolve','Corrective actions show what to fix and the sales affected.'],['Report','A clear sales outlook, not a certification.']].map(([t,d])=>'<div><h3>'+t+'</h3><p>'+d+'</p></div>').join('')+'</div></section></main><footer class="site-foot wrap">'+brand()+'<p>Internal readiness and revenue forecasts. Does not issue or independently verify credits.</p></footer></div>';
}
export function login(mode,register){
  const local=mode==='local',passwordMode=local||mode==='hosted-password';
  return '<main class="login-wrap"><section class="card login">'+brand()+'<h1>'+(register?'Create your workspace':'Sign in to CarbonFlow')+'</h1>'+
    '<p>Enter your workspace credentials.</p>'+
    (passwordMode?'<form class="form" data-form="'+(register?'register':'login')+'">'+
      (register?field('workspace','Workspace name','',{required:true}):'')+field('email','Email address','',{type:'email',required:true,extra:'autocomplete="username"'})+field('password','Password','',{type:'password',required:true,extra:'autocomplete="'+(register?'new-password':'current-password')+'"'})+'<div class="row">'+submit(register?'Create workspace':'Sign in','')+(local?button(register?'Back to sign in':'Create account','toggle-registration',{variant:'quiet'}):'')+'</div></form>':mode==='chatgpt'?link('Continue with ChatGPT','/auth/start','primary'):'<p>Checking sign-in options…</p>')+
    (mode==='hosted-password'?'<a href="/auth/start" class="small">Sign in with ChatGPT instead</a>':'')+'<a href="/" class="small">Back to CarbonFlow home</a></section></main>';
}
function filterBar(S,period=false){
  const selected=S.project, list=S.data.workspace.projects;
  const periods=[...new Set(S.data.workspace.batches.filter(b=>!selected||b.projectId===selected).map(x=>x.start.slice(0,7)))].sort();
  const projectControl=list.length>1?'<label class="row"><span class="filter-label">Project</span>'+select('filter-project',[['','All projects'],...list.map(p=>[p.id,p.name])],selected)+'</label>':'';
  const periodControl=period&&periods.length>1?'<label class="row"><span class="filter-label">Period</span>'+select('filter-period',[['','All periods'],...periods.map(v=>[v,v])],S.period)+'</label>':'';
  if(S.view!=='dashboard'&&!projectControl&&!periodControl)return '';
  return '<div class="row filters bar scope">'+projectControl+periodControl+
    (S.view==='dashboard'?'<span class="small push">'+(S.data.workspace.calculatedAt?'Updated '+h(stamp(S.data.workspace.calculatedAt)):'No calculations yet')+'</span>':'')+'</div>';
}

function openFindings(S){return S.data.workspace.findings.filter(f=>f.status==='Open'&&(!S.project||f.projectId===S.project)&&(!S.period||S.data.workspace.batches.find(b=>b.id===f.batchId)?.start.slice(0,7)===S.period)).sort((a,b)=>b.cents-a.cents);}
function recoveryBoard(S){
  const f=S.f,w=S.data.workspace;
  const findings=openFindings(S).filter(x=>x.batchId), blocked=f.batches.filter(b=>!b.ready);
  const flagShare=f.gross?Math.round(f.exposure/f.gross*100):0;
  const riskRows=blocked.map(b=>{
    const related=findings.filter(x=>x.batchId===b.id);
    if(!related.length)return '';
    const finding=related[0],p=w.projects.find(x=>x.id===b.projectId),task=w.tasks.find(t=>related.some(g=>g.id===t.findingId));
    const detail=related.length>1?' + '+(related.length-1)+' more':'';
    return '<button class="recovery-row" data-action="finding" data-id="'+h(finding.id)+'" type="button"><span class="recovery-row-title"><b>'+h(finding.rule==='calibration'?'Equipment check needed':finding.title)+h(detail)+'</b><small>'+h(p?.name)+' · '+h(b.reference)+'</small></span><span class="recovery-qty">'+n(b.units)+'<small> forecast units</small></span><span class="recovery-money">'+usd(b.cents)+'</span><span class="recovery-status">'+h(task?(task.status==='Resolved'?'Task resolved':'Task assigned'):finding.state)+'</span>'+ic('arrow')+'</button>';
  }).join('');
  return '<section class="recovery-board'+(S.exposureChanged?' updated':'')+'"><div class="board-header"><div><span class="board-label">Revenue recovery</span><div class="exposure-amount '+(f.exposure?'has-risk':'')+'">'+usd(f.exposure)+'</div><p>'+(!f.units?'No monitoring batches yet.':f.exposure?'Projected gross sales associated with unresolved evidence.':'No forecast sales carry an unresolved evidence flag.')+'</p></div><div class="board-aside"><span>Share of projected gross sales</span><strong>'+flagShare+'%</strong><a class="subtle-link" href="/app?view=intelligence">View findings '+ic('arrow')+'</a></div></div>'+
    '<div class="board-flow">'+exposureBar(f,true,findings)+'<div class="exposure-legend"><span><i></i>'+usd(Math.max(0,f.gross-f.exposure))+' not evidence-flagged</span><span><i class="risk"></i>'+usd(f.exposure)+' evidence-flagged</span></div></div>'+
    '<div class="board-rows"><div class="board-row-heading"><h2>Needs attention</h2><span>'+blocked.length+' '+(blocked.length===1?'affected batch':'affected batches')+'</span></div>'+
    (riskRows?riskRows:empty('No unresolved evidence flags.','shield'))+'</div><div class="board-bottom"><span>Forecast only · not lost revenue or issued credits.</span><a href="/app?view=contracts" class="subtle-link">'+n(f.shortfall)+' modeled delivery shortfall '+ic('arrow')+'</a></div></section>';
}
function panelFindings(S){
  const list=openFindings(S).slice(0,3);
  return card('Needs attention','',list.length?'<div class="flag-list">'+list.map(f=>{
    const batch=S.data.workspace.batches.find(x=>x.id===f.batchId);
    return '<button type="button" class="flag-row" data-action="finding" data-id="'+h(f.id)+'"><span><b>'+h(f.title)+'</b><small>'+h(batch?.reference||'Buyer commitment')+' · '+h(f.state)+'</small></span><strong>'+h(usd(f.cents))+'</strong></button>';
  }).join('')+'</div><div class="summary"><div class="line"><span>Modeled delivery shortfall</span><strong>'+n(S.f.shortfall)+' units</strong></div></div>':empty('No open blockers.','shield'),'<a class="subtle-link" href="/app?view=intelligence">View findings</a>');
}

function portfolio(S,search=false){
  const all=S.data.workspace.projects.filter(p=>(!S.project||S.project===p.id)&&(!search||!S.search||(p.name+' '+p.category+' '+p.country+' '+p.status).toLowerCase().includes(S.search.toLowerCase())));
  const fAll=S.f.batches;
  return card('Projects','',records(['Project','Forecast units','Projected sales','Evidence items','Open findings','Next issuance'],all.map(p=>{
    const bs=fAll.filter(v=>v.projectId===p.id), acc=bs.reduce((a,b)=>a+b.accepted,0),req=bs.reduce((a,b)=>a+b.required,0),pct=req?Math.round(acc/req*100):0;
    return [go(p.name,'project-details',p.id)+'<span class="under">'+h(p.category)+' · '+h(p.country)+'</span>',n(bs.reduce((a,b)=>a+b.units,0)),usd(bs.reduce((a,b)=>a+b.cents,0)),
      req?h(pct)+'% <span class="under">'+acc+'/'+req+' accepted</span><div class="progress" aria-hidden="true"><span style="width:'+pct+'%"></span></div>':'Not configured',
      tag(String(openFindings(S).filter(f=>f.projectId===p.id).length),openFindings(S).some(f=>f.projectId===p.id)?'warn':'good'),
      days(bs.map(b=>b.issuance).sort()[0])];
  }),'No projects match this view.'),search?'<label class="row filters"><span class="filter-label">Search</span><input type="search" name="project-search" value="'+h(S.search)+'" placeholder="Name, category or country"></label>':'<a class="subtle-link" href="/app?view=projects">All projects</a>');
}
function logTable(events){
  return records(['Event','Details','Actor','Time'],events.map(v=>[cellTitle(v.event),h(v.detail),h(v.actor),h(stamp(v.date))]),'No activity has been recorded.');
}
function batchTable(batches,S){
  return records(['Batch','Monitoring period','Reported tCO₂e','Forecast credits','Evidence','Issuance forecast','Action'],batches.map(b=>[
    cellTitle(b.reference,S.data.workspace.projects.find(p=>p.id===b.projectId)?.name),h(days(b.start)+' – '+days(b.end)),n(b.reductions)+(b.confirmed?'':' <span class="under">Unconfirmed</span>'),n(b.units),
    badge(b.ready?'Internal ready':b.required?b.accepted+'/'+b.required+' accepted':'Not configured'),h(days(b.issuance)),go('Edit','batch',b.id)]),'No monitoring batches in this scope.');
}
function docsTable(list,S){
  return records(['Evidence','Batch','Processing','Review status'],list.map(d=>[go(d.name,'document',d.id),
    h(S.data.workspace.batches.find(b=>b.id===d.batchId)?.reference||'—'),h(d.processing||(d.key?'Uploaded':'Metadata record')),badge(d.review)]),'No evidence documents match this view.');
}
function contractTable(cs,S){
  return records(['Buyer / Project','Delivery due','Contracted','Contract value','All forecast allocated','Ready allocation','Modeled shortfall','Action'],cs.map(c=>[
    cellTitle(c.buyer,S.data.workspace.projects.find(p=>p.id===c.projectId)?.name),h(days(c.due)),n(c.units)+(c.delivered?'<span class="under">'+n(c.delivered)+' already delivered</span>':''),usd(c.units*c.price),
    n(c.full),n(c.constrained),c.shortfall?tag(n(c.shortfall)+' units','bad'):tag('0 units','good'),go('Edit','contract',c.id)]),'No buyer commitments in this scope.');
}
function tasksTable(tasks,S){
  return records(['Task','Assigned to','Due','Resolution','Automation'],tasks.map(t=>{
    const ev=S.data.workspace.events.find(x=>x.taskId===t.id);
    return [go(t.title,'task',t.id),h(t.email||'Unassigned'),h(days(t.due)),badge(t.status),badge(ev?.status||(!S.data.integrations.make?'Not configured':'Not dispatched'))];
  }),'No corrective actions yet. Actions appear when an issue is found.');
}
export const files=[['monitoring.csv','Blank Carbon Data template'],['pricing.csv','Blank Revenue & Pricing template']];
export function assetList(){return '<ul class="demo-files">'+files.map(([f,l])=>'<li><a href="/templates/'+q(f)+'" download>'+h(l)+ic('download')+'</a></li>').join('')+'</ul>';}
function projectView(S,w,p){
  if(!p)return page('Project not found','',link('Back to projects','/app?view=projects'));
  const head='<a class="back-link" href="/app?view=projects">Projects</a>'+page(p.name,[p.category,p.country,p.status].filter(Boolean).join(' · '),button('Edit project','project',{variant:'quiet',icon:'edit',id:p.id}));
  const tabLinks=[['overview','Overview'],['monitoring','Monitoring'],['evidence','Evidence'],['buyers','Buyers']];
  const tabsHtml='<nav class="area-tabs" aria-label="Project sections">'+tabLinks.map(([k,l])=>'<a href="/app?view=projects&detail='+q(p.id)+'&tab='+k+'"'+(S.tab===k?' aria-current="page"':'')+'>'+l+'</a>').join('')+'</nav>';
  if(S.tab==='monitoring')return head+tabsHtml+card('Monitoring batches','',batchTable(S.f.batches,S),button('Add batch','batch',{icon:'plus',variant:'mini'}));
  if(S.tab==='evidence')return head+tabsHtml+card('Evidence documents','',docsTable(w.documents.filter(d=>d.projectId===p.id),S),button('Upload document','upload',{icon:'upload',variant:'mini'}));
  if(S.tab==='buyers')return head+tabsHtml+card('Buyer commitments','',contractTable(S.f.contracts,S),button('Add contract','contract',{icon:'plus',variant:'mini'}));
  if(S.tab==='finance')return head+tabsHtml+'<div class="stack">'+kpi(S.f)+chart(S.f.receipts,'Contracted receipts.')+'</div>';
  if(S.tab==='tasks')return head+tabsHtml+card('Corrective actions','',tasksTable(w.tasks.filter(t=>t.projectId===p.id),S));
  if(S.tab==='reports')return head+tabsHtml+card('Revenue readiness report','Draft PDF','<div class="pad">'+button('Download draft PDF','report',{icon:'download',id:p.id,variant:'primary'})+'</div>');
  if(S.tab==='activity')return head+tabsHtml+card('Recent decisions','',logTable(w.activity.slice(0,15)));
  return head+tabsHtml+'<div class="stack">'+kpi(S.f)+'<div class="two">'+card('Project details','','<div class="pad stack">'+(p.description?'<p>'+h(p.description)+'</p>':'')+'<div class="summary"><div class="line"><span>Program</span><strong>'+h(p.program||'—')+'</strong></div><div class="line"><span>Methodology</span><strong>'+h(p.methodology||'—')+'</strong></div><div class="line"><span>Assumed price per credit</span><strong>'+usd(p.price)+'</strong></div><div class="line"><span>Estimated costs</span><strong>'+usd(p.costs)+'</strong></div><div class="line"><span>Project manager</span><strong>'+h(p.manager||'—')+'</strong></div></div></div>')+panelFindings(S)+'</div></div>';
}

function nextWorkflow(S){
  const w=S.data.workspace, f=S.f, projects=w.projects.filter(p=>!S.project||p.id===S.project);
  const open=openFindings(S), pending=w.documents.find(d=>d.review==='Pending review'&&projects.some(p=>p.id===d.projectId));
  const cal=open.find(x=>x.rule==='calibration'&&x.batchId);
  let step='Create project',copy='Start by entering your selling price and costs.',action=button('New project','project',{variant:'primary',icon:'plus'}),at=0;
  if(projects.length&&!f.batches.length){step='Upload carbon data';copy='Add your measurement records and forecast credits.';action=button('Upload carbon data','csv',{variant:'primary',icon:'upload'});at=1;}
  else if(f.batches.length&&open.some(x=>x.batchId)){
    step='Resolve the document check';at=2;
    if(pending){copy='Check the uploaded document and confirm its dates.';action=button('Review document','document',{id:pending.id,variant:'primary'});}
    else if(cal){copy='Upload an equipment check that covers the monitoring period.';action=button('Upload equipment check','upload-finding',{id:cal.id,variant:'primary',icon:'upload'});}
    else{copy='There are additional document or data checks for this project.';action=link('Review open issues','/app?view=intelligence','primary');}
  }else if(f.batches.length){step='Download your sales outlook';copy='See expected sales, costs and remaining delivery risks.';action=projects.length===1?button('Download report','report',{id:projects[0].id,variant:'primary',icon:'download'}):link('Choose project report','/app?view=reports','primary');at=3;}
  return '<section class="workflow-next"><div><div class="workflow-steps">'+['Project','Carbon data','Document check','Sales report'].map((x,i)=>'<span class="'+(i===at?'current':i<at?'finished':'')+'">'+h(x)+'</span>').join('')+'</div><h2>'+step+'</h2><p>'+copy+'</p></div><div>'+action+'</div></section>';
}
export function screen(S){
  const w=S.data.workspace, f=S.f, view=S.view;
  const listProjects=w.projects;
  const scoped=(list)=>list.filter(x=>!S.project||x.projectId===S.project);
  if(view==='dashboard'){
    if(!listProjects.length)return page('Revenue overview','')+(!S.data.integrations.ai?'<div class="note ai-connection">Connect OpenAI for automatic document analysis. <a class="subtle-link" href="/app?view=integrations">Open AI settings</a></div>':'')+nextWorkflow(S)+inputCards();
    return page('Revenue overview','')+(!S.data.integrations.ai?'<div class="note ai-connection">Connect OpenAI for automatic document analysis. <a class="subtle-link" href="/app?view=integrations">Open AI settings</a></div>':'')+filterBar(S,true)+nextWorkflow(S)+inputCards()+
      '<div class="stack overview-stack"><div class="ledger-metrics">'+metric('Projected gross sales',usd(f.gross),'Forecast, not receipts','dollar','','Forecast units × assumed price; not revenue earned.')+
      metric('Forecast credits',n(f.units),'Not issued','chart','','Estimated credit units.')+metric('Evidence-complete',n(f.ready),'Internally ready forecast units','shield','','Not verification or issuance.')+
      metric('Buyer commitments',usd(f.contractedValue),n(f.contracted)+' contracted units','contracts','','Contracted quantity × agreed unit price.')+'</div>'+recoveryBoard(S)+
      '<div class="portfolio-forecast">'+portfolio(S)+'<div class="forecast-link"><div><b>Monthly receipts forecast</b><p>Buyer commitments and payment terms.</p></div><a class="subtle-link" href="/app?view=forecast">Open forecast '+ic('arrow')+'</a></div></div></div>';
  }
  if(view==='projects'){
    if(S.detail)return projectView(S,w,listProjects.find(p=>p.id===S.detail));
    return appPage(S,'Projects','',button('New project','project',{variant:'primary',icon:'plus'}))+filterBar(S)+portfolio(S,true);
  }
  if(view==='monitoring')return appPage(S,'Monitoring','',button('Upload carbon data','csv',{variant:'primary',icon:'upload'})+button('Add batch','batch',{icon:'plus',variant:'quiet'}))+filterBar(S,true)+card('Monitoring batches','',batchTable(f.batches,S),link('Blank CSV template','/templates/monitoring.csv','quiet mini','download'));
  if(view==='evidence')return appPage(S,'Evidence','',button('Upload files','upload',{variant:'primary',icon:'upload'}))+inputCards()+filterBar(S)+card('Documents','Uploaded files remain private.',docsTable(scoped(w.documents).filter(d=>!S.evidenceFilter||d.review===S.evidenceFilter).slice().reverse(),S),'<label class="row filters"><span class="filter-label">Status</span>'+select('filter-evidence',[['','All statuses'],['Pending review','Pending review'],['Accepted','Accepted'],['Rejected','Rejected']],S.evidenceFilter)+'</label>');
  if(view==='intelligence'){
    const findings=scoped(w.findings).filter(f=>!S.findingFilter||f.status===S.findingFilter).sort((a,b)=>b.cents-a.cents);
    return appPage(S,'Evidence','',button('Upload files','upload',{variant:'primary',icon:'upload'}))+filterBar(S)+
      '<div class="evidence-intro"><div><span>Evidence-flagged projected sales</span><strong class="'+(f.exposure?'risk-text':'')+'">'+usd(f.exposure)+'</strong></div><div><span>Evidence-complete units</span><strong>'+n(f.ready)+' <small>/ '+n(f.units)+'</small></strong></div></div>'+
      card('Findings','',records(['Finding','Batch / Contract','Condition','Forecast units','Associated sales','Resolution'],findings.map(f=>[
      go(f.title,'finding',f.id),h(w.batches.find(b=>b.id===f.batchId)?.reference||w.contracts.find(c=>c.id===f.contractId)?.buyer||'—'),badge(f.state),n(f.units),usd(f.cents),badge(f.status)
      ]),'No findings in this scope.'),'<label class="row filters"><span class="filter-label">Resolution</span>'+select('filter-finding',[['','All'],['Open','Open'],['Resolved','Resolved']],S.findingFilter)+'</label>');
  }
  if(view==='actions')return appPage(S,'Evidence')+filterBar(S)+card('Tasks','',tasksTable(scoped(w.tasks),S));
  if(view==='forecast')return appPage(S,'Forecast','USD · Forecast only')+
    filterBar(S,true)+'<div class="stack">'+kpi(f)+
    '<form class="scenario-bar row filters" data-form="scenario"><span class="scenario-caption">Scenario</span><label class="row"><span class="filter-label">Issuance delay (days)</span><input name="delay" type="number" min="0" max="365" value="'+h(S.delay)+'" required></label><label class="row"><span class="filter-label">Test USD price / credit</span><input name="price" type="number" min="0" step=".01" max="1000000" placeholder="Project price" value="'+h(S.price)+'"></label>'+submit('Apply','')+button('Reset','scenario-reset',{variant:'quiet mini'})+'</form>'+
    chart(f.receipts,'Contracted forecast receipts only; no actual cash receipts.','',S.delay)+
    card('Commercial summary','Scenario assumptions do not change saved records.','<div class="summary"><div class="line"><span>Estimated configured costs</span><strong>'+usd(f.costs)+'</strong></div><div class="line"><span>Projected contribution before unmodeled costs</span><strong>'+usd(f.contribution)+'</strong></div><div class="line"><span>Total contracted units</span><strong>'+n(f.contracted)+'</strong></div><div class="line"><span>Base evidence-constrained shortfall</span><strong>'+n(f.shortfall)+' forecast units</strong></div><div class="line"><span>Delayed scenario shortfall at deadlines</span><strong>'+n(f.delayShortfall)+' forecast units</strong></div><div class="line"><span>Actual credits issued / payments recorded</span><strong>Not tracked in this MVP</strong></div></div>')+'</div>';
  if(view==='contracts')return appPage(S,'Buyer contracts','',button('Upload buyer agreement','upload-category',{id:'agreements',variant:'primary',icon:'upload'})+button('Add commitment','contract',{variant:'quiet',icon:'plus'}))+filterBar(S)+
    '<div class="stack"><div class="metrics">'+metric('Contracted units',n(f.contracted),'Across saved commitments','contracts')+metric('Contracted sales value',usd(f.contractedValue),'Quantity × agreed unit price','dollar')+metric('Evidence-constrained shortfall',n(f.shortfall),'Modeled, not a confirmed default','warning',f.shortfall?'flag':'')+metric('Issuance timing shortfall',n(f.timingShortfall),'Using all forecast inventory','activity')+'</div>'+
    card('Delivery schedule','Ready allocation counts only evidence-complete batches available by the deadline.',contractTable(f.contracts,S))+'</div>';
  if(view==='reports')return appPage(S,'Reports')+
    '<div class="two">'+card('Sales outlook report','Expected sales, document issues and next steps.',
    listProjects.length?'<form class="pad form" data-form="report"><label class="field">Project'+select('projectId',listProjects.map(p=>[p.id,p.name]),S.project)+'</label><div>'+submit('Download sales report','download')+'</div></form>':empty('Create a project before generating a report.','reports'))+
    card('Upload templates','Blank column headings for your actual records.','<div class="pad">'+assetList()+'</div>')+'</div>';
  if(view==='activity')return appPage(S,'Settings')+card('Activity log','',logTable(w.activity));
  if(view==='integrations')return appPage(S,'Settings')+
    '<div class="stack"><div class="grid2">'+card('OpenAI document analysis','Extract information from your uploaded documents.','<div class="pad stack">'+
    (S.data.integrations.ai?tag('Connected','good'):tag('Not connected','warn'))+
    '<form class="form" data-form="openai-key">'+field('apiKey','OpenAI API key (sk-...)','',{type:'password',required:true,extra:'autocomplete="off"'})+
    '<p class="small">Your key is tested, encrypted and never shown again. Upload and analyze sends the selected file to OpenAI using your account. API charges may apply.</p><div class="row">'+submit('Save and test key')+'</div></form>'+
    (S.data.integrations.keySaved?button('Remove stored key','remove-openai',{variant:'quiet danger'}):'')+
    '</div>')+
    card('Make.com','Optional notification delivery.','<div class="pad stack">'+(S.data.integrations.make?tag('Configured','good'):tag('Not configured','warn'))+'<p>Corrective actions are created automatically. Notifications require your explicit authorization.</p></div>')+'</div>'+
    card('Execution history','',records(['Event ID','Task','State','Updated','Execution / Detail'],w.events.map(e=>[cellTitle(e.id.slice(0,8)),h(w.tasks.find(t=>t.id===e.taskId)?.title||''),badge(e.status),stamp(e.updated),cellTitle(e.executionId||'—',e.message)]),'No automation attempts have been recorded.'))+'</div>';
  return appPage(S,'Settings')+
    '<div class="two">'+card('Workspace','','<form class="pad form" data-form="settings">'+field('label','Workspace name',S.data.label,{required:true})+
    (S.data.email?'<p class="small">Signed in as '+h(S.data.email)+'</p>':'')+'<div>'+submit('Save settings')+'</div></form>')+
    card('Account','', '<div class="pad stack">'+button('Switch theme','theme',{icon:'theme',variant:'quiet'})+button('Sign out','logout',{variant:'quiet',icon:'logout'})+'</div>')+'</div>';
}
export function shell(S,main){
  const [area,label]=areas[S.view]||areas.dashboard;
  const identity=(S.data.email||'CF').slice(0,2).toUpperCase();
  return '<div class="app"><button type="button" class="nav-scrim" data-action="menu" aria-label="Close menu"></button><a href="#main" class="skip">Skip to content</a><aside class="side" id="workspace-nav" aria-label="Workspace navigation">'+brand()+
    
    '<nav class="main-nav" aria-label="Main">'+mainNav.map(([k,l])=>'<a class="nav-link" href="/app?view='+k+'"'+(area===k?' aria-current="page"':'')+'>'+ic(k)+h(l)+'</a>').join('')+'</nav>'+
    '<div class="side-foot"><a class="nav-link" href="/app?view=settings"'+(area==='settings'?' aria-current="page"':'')+'>'+ic('settings')+'Settings</a></div></aside>'+
    '<div class="app-body"><header class="topbar"><div class="row"><button class="btn quiet menu" type="button" data-action="menu" aria-controls="workspace-nav" aria-expanded="false">'+ic('menu')+'<span class="sr-only">Menu</span></button><span class="workspace-label">'+h(S.data.label)+'</span></div>'+
    '<div class="row top-right">'+''+'<a class="account-avatar" href="/app?view=settings" aria-label="Account settings">'+h(identity)+'</a></div></header><main id="main" class="content" tabindex="-1">'+main+'</main></div></div>';
}
