import {ic,h,q,n,usd,days,stamp,button,link,badge,select,field,hidden,fselect,check,submit,note,empty,card,records,cellTitle,go,eTypes,reqTypes,inputCategories} from './ui.js?v=8';
const money={type:'number',required:true,extra:'min="0" max="1000000" step=".01"'};
const integer={type:'number',required:true,extra:'min="0" max="10000000" step="1"'};
const date={type:'date',required:true};
const optdate={type:'date'};
const options=x=>x.map(k=>[k,k]);
const group=(action,body,label,cls='two-cols',icon='check')=>'<form class="form '+cls+'" data-form="'+action+'">'+body+'<div class="row full">'+submit(label,icon)+'</div></form>';
const prefix=(S)=>S.detail||S.project||S.data.workspace.projects[0]?.id;
const projects=(S,p)=>fselect('projectId','Project',S.data.workspace.projects.map(x=>[x.id,x.name]),p||prefix(S),'required');
const noProjects=()=>note('Create a project first.')+link('Open projects','/app?view=projects');
export function formProject(S,id){
  const p=S.data.workspace.projects.find(x=>x.id===id)||{}, requirements=p.requirements??['monitoring','calibration'];
  const simple=requirements.length===2&&requirements.includes('calibration')&&requirements.includes('monitoring');
  return group('project',hidden('id',p.id)+field('name','Project name',p.name,{required:true,full:true})+
    field('country','Country',p.country||'Pakistan',{required:true})+
    fselect('category','Project type',options(['Methane recovery','Biochar','Clean cooking','Waste management','Forestry and restoration','Other']),p.category||'Methane recovery')+
    field('price','Expected selling price per credit (USD)',p.price==null?'':p.price/100,money)+field('costs','Estimated total costs (USD)',p.costs==null?0:p.costs/100,money)+
    '<div class="full note"><strong>Document checklist: '+(simple?'Project report and certificate':'Custom requirements')+'</strong><p>Choose the required documents for your project. Add the requirements appropriate to your methodology.</p></div>'+
    '<details class="full advanced-project"><summary>Other details and document requirements</summary><div class="form two-cols">'+
    field('location','Site / Region',p.location)+fselect('status','Status',options(['Planning','Monitoring','Preparing for review','In independent review','Closed']),p.status||'Monitoring')+
    field('program','Crediting program',p.program)+field('methodology','Methodology reference',p.methodology)+field('version','Methodology version',p.version)+field('registry','Registry project ID',p.registry)+field('manager','Project manager',p.manager)+
    field('description','Project description',p.description,{full:true,type:'textarea'})+
    '<fieldset class="full"><legend>Required documents</legend>'+reqTypes.map(([k,l])=>check('req-'+k,k==='calibration'?'Equipment check / calibration record':l,requirements.includes(k))).join('')+
    button('Use basic checklist','simple-checklist',{variant:'quiet mini'})+'<p class="small">Checklist changes affect the readiness forecast. Existing files are retained.</p></fieldset></div></details>','Save project');
}
export function formBatch(S,id){
  const b=S.data.workspace.batches.find(x=>x.id===id)||{};
  if(!S.data.workspace.projects.length)return noProjects();
  return group('batch',hidden('id',b.id)+projects(S,b.projectId)+field('reference','Batch reference',b.reference,{required:true})+
    field('start','Monitoring start',b.start,date)+field('end','Monitoring end',b.end,date)+field('reductions','Reported reductions (tCO₂e)',b.reductions,{type:'number',required:true,extra:'min="0" step="any"'})+
    field('units','Forecast credit units',b.units,integer)+field('issuance','Expected issuance',b.issuance,date)+
    field('notes','Notes',b.notes,{type:'textarea',full:true})+'<div class="full">'+check('confirmed','I confirm these are the intended monitoring values',b.confirmed)+'</div>','Save batch');
}
export function formCsv(S){
  if(!S.data.workspace.projects.length)return noProjects();
  return '<p>Upload your emission reduction and measurement records. Review them before saving. Existing batch references are skipped.</p>'+group('csv',projects(S)+field('file','Carbon data file','',{type:'file',required:true,extra:'accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"'})+
    '<p class="small full">Columns: reference, start, end, reductions, units, issuance; notes optional. Dates use YYYY-MM-DD.</p>','Review data','two-cols','upload')+
    link('Download blank Carbon Data template','/templates/monitoring.csv','quiet','download');
}
export function csvReview(rows){
  const invalid=rows.some(r=>r.status==='Invalid');
  return '<p>Review results. Duplicate references are skipped; overlapping periods will raise findings.</p>'+
    records(['Line','Reference','Forecast units','Result'],rows.map(v=>[n(v.line),h(v.reference),v.data?n(v.data.units):'—',badge(v.status)+(v.message?'<span class="under">'+h(v.message)+'</span>':'')]))+
    (invalid?note('Fix the invalid rows and choose the corrected CSV before importing.','warning'):button('Confirm data import','csv-commit',{variant:'primary',icon:'check'}))+
    button('Choose another file','csv',{variant:'quiet'});
}
export function formUpload(S,id){
  const bs=S.data.workspace.batches.filter(b=>!S.detail||b.projectId===S.detail).slice().reverse();
  if(!bs.length)return note('Create a project and upload Carbon Data first. Files will be linked to the relevant reporting batch.')+button('Upload Carbon Data','upload-category',{id:'carbon',variant:'primary',icon:'upload'});
  const b=bs.find(x=>x.id===id)||bs[0];
  const category=S.uploadCategory||'certificates', item=inputCategories.find(x=>x[0]===category);
  const type=category==='reports'?'monitoring':category==='agreements'?'agreement':S.uploadType||'other';
  const accept=category==='certificates'?'.pdf,.png,.jpg,.jpeg':'.pdf,.docx';
  return '<p>'+h(item[2])+' Up to 3 MB per file.</p>'+
    (S.data.integrations.ai?note('Upload and analyze sends this file to OpenAI using your connected API key.'):note('Connect OpenAI in Settings for automatic analysis. Manual review remains available.'))+
    group('upload',hidden('uploadCategory',category)+hidden('type',type)+hidden('analyze',S.data.integrations.ai?'yes':'no')+
    fselect('batchId','Reporting batch',bs.map(b=>[b.id,(S.data.workspace.projects.find(p=>p.id===b.projectId)?.name||'')+' · '+b.reference]),b.id,'required')+
    field('file','Choose file ('+item[3]+')','',{type:'file',required:true,full:true,extra:'accept="'+accept+'"'})+
    '<p class="small full">The original filename is retained. Review the extracted details after upload.</p>',
    S.data.integrations.ai?'Upload and analyze':'Upload file','two-cols','upload');
}
export function formPricing(S,values=null){
  const bs=S.data.workspace.batches.filter(b=>!S.detail||b.projectId===S.detail).slice().reverse();
  if(!bs.length)return note('Upload Carbon Data first so this pricing can be linked to a reporting batch.')+button('Upload Carbon Data','upload-category',{id:'carbon',variant:'primary',icon:'upload'});
  const b=bs.find(b=>b.id===values?.batchId)||bs[0],p=S.data.workspace.projects.find(p=>p.id===b.projectId);
  const batches=bs.map(b=>[b.id,(S.data.workspace.projects.find(p=>p.id===b.projectId)?.name||'')+' · '+b.reference]);
  return '<p>Add expected carbon credits, selling prices and project costs.</p>'+
    (values?note('Spreadsheet parsed. Check the figures and select the reporting batch before saving.'):
    group('pricing-file',fselect('batchId','Reporting batch',batches,b.id,'required')+
    field('file','Pricing file (XLSX or CSV)','',{type:'file',required:true,extra:'accept=".xlsx,.csv"'}) ,'Review spreadsheet','two-cols','upload')+
    link('Download blank Revenue & Pricing template','/templates/pricing.csv','quiet','download')+'<hr><h3>Manual entry</h3>')+
    group('pricing-save',fselect('batchId','Reporting batch',batches,b.id,'required')+
    field('units','Expected carbon credits',values?.units??'',integer)+
    field('price','Selling price (USD per credit)',values?.price??'',money)+
    field('costs','Estimated project costs (USD)',values?.costs??'',money)+
    '<p class="small full">Price and total costs apply to the whole project; expected credits apply to the selected reporting batch. Review before saving.</p>','Save revenue and pricing');
}
export function formDocument(S,d){
  const b=S.data.workspace.batches.find(b=>b.id===d.batchId), a=d.extraction||null;
  const keyDetail='<div class="row">'+badge(d.review)+badge(d.processing||'Confirmed metadata')+(d.key?link('Download original','/api/files/'+q(d.id),'quiet mini','download'):'')+'</div>'+
    '<p>Linked to <strong>'+h(b?.reference)+'</strong> · '+h(eTypes[d.type])+' · '+h(d.source)+'</p>';
  if(d.review!=='Pending review')return keyDetail+
    (d.reviewedBy?note(d.review+' by '+d.reviewedBy+' on '+stamp(d.reviewedAt)+(d.reviewNote?': '+d.reviewNote:'')):note('Previously confirmed document metadata.'))+
    '<p class="small">Coverage '+h(days(d.start))+' to '+h(days(d.end))+(d.expiry?' · Expiry '+h(days(d.expiry)):'')+'</p>';
  if(d.type==='agreement'){
    return keyDetail+(S.data.integrations.ai?button(a?'Analyze again':'Analyze agreement','extract',{id:d.id,variant:'quiet mini'}):'')+
      (a?note('AI extracted agreement terms. Verify all values against the original file before saving.'):'')+
      (a?.source_fields?.length?'<details><summary>Source excerpts</summary><div class="source-list">'+a.source_fields.map(x=>'<p>'+h(x.field)+' · '+h(x.page?'Page '+x.page:'Page unknown')+' · '+h(x.excerpt)+'</p>').join('')+'</div></details>':'')+
      (a?.uncertainties?.length?note(a.uncertainties.join('; '),'warning'):'')+
      group('agreement-confirm',hidden('id',d.id)+field('buyer','Buyer name',a?.buyer_name??'',{required:true,full:true})+
        field('units','Committed credits',a?.contracted_units??'',integer)+field('price','Agreed price (USD per credit)',a?.contract_unit_price_usd??'',money)+
        field('due','Delivery deadline',a?.delivery_due??'',date)+field('paymentDays','Payment term (days)',a?.payment_days??'',{type:'number',required:true,extra:'min="0" max="365" step="1"'})+
        '<div class="full">'+check('authorized','I reviewed these agreement terms against the uploaded document.')+'</div>','Confirm buyer agreement')+
      button('Reject document','reject',{id:d.id,variant:'quiet danger'});
  }
  if(d.type==='calibration'){
    const proposal=(key,source)=>d.confirmed?d[key]:(a?.[source]??'');
    const extracted=a?'<div class="note"><strong>AI extracted details — review required</strong><div class="summary">'+[['Document type',eTypes[a.document_type]||'Not found'],['Project',a.project_name||'Not found'],['Batch',a.batch_reference||'Not found'],['Valid from',a.monitoring_period_start||'Not found'],['Valid until',a.monitoring_period_end||'Not found'],['Expiry',a.expiry||'Not found']].map(([k,v])=>'<div class="line"><span>'+h(k)+'</span><strong>'+h(v)+'</strong></div>').join('')+'</div>'+
      (a.uncertainties.length?'<p>Needs review: '+h(a.uncertainties.join('; '))+'</p>':'')+
      (a.source_fields.length?'<details><summary>Source excerpts</summary><div class="source-list">'+a.source_fields.map(x=>'<div>'+h(x.field)+' · '+h(x.page?'Page '+x.page:'Page unknown')+'<p>'+h(x.excerpt)+'</p></div>').join('')+'</div></details>':'')+'</div>':'';
    return keyDetail+extracted+
      '<p>An equipment check shows which period the monitoring instrument was checked for. Enter the dates written on your actual document.</p>'+
      (S.data.integrations.ai?button(a?'Extract again':'Extract dates with OpenAI','extract',{id:d.id,variant:'quiet mini'}):'')+
      group('quick-review',hidden('id',d.id)+field('identifier','Record number (optional)',proposal('identifier','document_identifier'),{full:true})+
      field('start','Valid from',proposal('start','monitoring_period_start'),date)+field('end','Valid until',proposal('end','monitoring_period_end'),date)+
      field('expiry','Expiry date',proposal('expiry','expiry'),date)+
      '<div class="full">'+check('authorized','I checked that the file belongs to this project and batch, and confirm these dates. Accept for internal readiness.')+'</div>'+
      '<p class="small full">Accepting a document clears only this documentation check. It does not certify or issue carbon credits.</p>',
      'Confirm and accept','two-cols','shield')+
      button('Reject document','reject',{id:d.id,variant:'quiet danger'});
  }
  let ai='';
  if(a){
    const fields=[['Suggested document type',eTypes[a.document_type]],['Project',a.project_name],['Batch',a.batch_reference],['Coverage start',a.monitoring_period_start],['Coverage end',a.monitoring_period_end],['Reported tCO₂e',a.reported_net_reductions_tco2e],['Certificate expiry',a.expiry],['Document identifier',a.document_identifier]];
    ai='<div class="note"><strong>OpenAI extraction · not approved</strong><div class="summary">'+fields.map(([k,v])=>'<div class="line"><span>'+h(k)+'</span><strong>'+h(v??'Not stated')+'</strong></div>').join('')+'</div>'+
      (a.source_fields.length?'<div class="source-list">'+a.source_fields.map(s=>'<div><strong>'+h(s.field)+'</strong> · '+h(s.page?'Page '+s.page:'Page unknown')+'<br>'+h(s.excerpt)+'</div>').join('')+'</div>':'')+
      (a.referenced_evidence.length?'<p class="small">Referenced, not verified as uploaded: '+h(a.referenced_evidence.map(s=>s.name+(s.reference?' ('+s.reference+')':'')).join('; '))+'</p>':'')+
      (a.uncertainties.length?'<p class="small">Uncertainties: '+h(a.uncertainties.join(' · '))+'</p>':'')+'</div>';
  }
  const pref=(key,proposal)=>d.confirmed?d[key]:(a?.[proposal]??(key==='type'?d.type:''));
  return keyDetail+
    (S.data.integrations.ai?'<div>'+button(a?'Run extraction again':'Run OpenAI extraction','extract',{id:d.id,icon:'intelligence'})+'</div>':note('Connect OpenAI in Settings for automatic analysis, or review manually.','warning'))+ai+
    '<h3 class="form-title">Confirm fields</h3>'+group('document-confirm',hidden('id',d.id)+
      (d.uploadCategory==='reports'?hidden('type','monitoring'):d.uploadCategory==='certificates'?fselect('type','Confirm evidence type',Object.entries(eTypes).filter(([k])=>['calibration','gas','operations','worksheet','other'].includes(k)),pref('type','document_type'),'required'):fselect('type','Confirm evidence type',Object.entries(eTypes),pref('type','document_type'),'required'))+
      field('identifier','Source document ID',pref('identifier','document_identifier'))+
      field('start','Evidence coverage start',pref('start','monitoring_period_start'),date)+field('end','Evidence coverage end',pref('end','monitoring_period_end'),date)+
      field('expiry','Certificate expiry',pref('expiry','expiry'),optdate)+field('reductions','Reported reductions (tCO₂e)',pref('reductions','reported_net_reductions_tco2e'),{type:'number',extra:'min="0" step="any"'})+
      (d.type==='monitoring'||a?.document_type==='monitoring'?'<div class="full">'+check('updateBatch','Apply confirmed reported reductions to the monitoring batch (does not change forecast credits)')+'</div>':'')+
      '<p class="small full">Confirmation is separate from approval.</p>','Confirm fields')+
    '<hr><h3 class="form-title">Review decision</h3>'+
    (d.confirmed?group('document-review',hidden('id',d.id)+fselect('review','Internal evidence decision',[['Accepted','Accept'],['Rejected','Reject']],undefined,'required')+
      field('note','Review note','',{placeholder:'Explain applicability or concern'})+check('authorized','I have reviewed the source file and authorize the selected decision.'),'Save review','two-cols','shield'):
      note('Confirm the fields before accepting. You can reject an unusable upload without accepting it.')+button('Reject document','reject',{id:d.id,variant:'danger quiet'}));
}
export function formTaskCreate(S,f){
  const fixed=S.data.integrations.allowedRecipients?.[0]||S.data.email||(S.data.kind==='demo'?'operations@example.com':'');
  const next=S.data.kind==='demo'?'2026-12-10':new Date(Date.now()+7*86400000).toISOString().slice(0,10);
  return group('task',hidden('findingId',f.id)+field('title','Task title',f.rule==='calibration'?'Obtain equipment calibration certificate':'Resolve '+f.title,{required:true,full:true})+
    field('email','Assignee email',fixed,{type:'email',required:true})+field('due','Target date',next,date)+
    field('notes','Corrective action',f.ai?.recommendation||'Attach the applicable source evidence, verify its coverage dates, then submit it for internal review.',{type:'textarea',full:true})+
    '<p class="small full">Creating this task will not send an email.</p>','Create corrective action');
}
export function findingDetail(S,f){
  const w=S.data.workspace,p=w.projects.find(p=>p.id===f.projectId),b=w.batches.find(b=>b.id===f.batchId),t=w.tasks.find(t=>t.findingId===f.id);
  const resolved=f.status==='Resolved';
  const docs=w.documents.filter(d=>d.batchId===f.batchId&&(d.type===f.rule||f.sources.includes(d.id)));
  const actualDoc=docs.find(d=>d.review==='Accepted')||docs.find(d=>d.review==='Pending review');
  const stages=[
    ['Finding',f.title,resolved?'Addressed':f.state,resolved?'done':'active'],
    ['Affected '+(b?'batch':'agreement'),b?.reference||w.contracts.find(c=>c.id===f.contractId)?.buyer||'Buyer commitment',n(f.units)+' forecast units','neutral'],
    ['Corrective action',t?.title||'No assignee yet',t?.status||'Not assigned',t?.status==='Resolved'?'done':t?'active':'neutral'],
    ['Evidence review',actualDoc?.name||(resolved?'Requirement satisfied':'Awaiting applicable document'),actualDoc?.review||(resolved?'Resolved':'Not supplied'),resolved?'done':actualDoc?'active':'neutral'],
    ['Financial outlook',resolved?'Specific documentation flag addressed':'Forecast remains exposed',resolved?'Resolved':'Open',resolved?'done':'active'],
  ];
  return '<div class="inspector-heading"><div class="small">'+h(p?.name)+(b?' / '+h(b.reference):'')+'</div><div>'+badge(f.status)+'</div></div>'+
    '<div class="inspector-impact"><span>'+ (resolved?'Previously associated projected sales':'Associated projected gross sales')+'</span><strong class="'+(resolved?'em':'risk-text')+'">'+usd(f.cents)+'</strong><p>Forecast value, not lost revenue, payment or issued credits.</p></div>'+
    '<h3 class="trace-title">Resolution path</h3><ol class="trace">'+stages.map(([name,value,state,style])=>'<li class="'+style+'"><i class="trace-dot"></i><div class="trace-copy"><span>'+h(name)+'</span><b>'+h(value)+'</b></div><span class="trace-state">'+h(state)+'</span></li>').join('')+'</ol>'+
    (f.sources.length?'<div class="row">'+f.sources.map(id=>go('Open source document','document',id)).join('')+'</div>':'')+
    (f.ai?'<details class="detail-note"><summary>AI-assisted brief</summary><p>'+h(f.ai.description)+'</p><p>'+h(f.ai.recommendation)+'</p></details>':'')+
    '<div class="inspector-actions">'+(f.status==='Open'?(t?button('Open task','task',{id:t.id,icon:'actions',variant:'quiet'}):button('Create corrective action','task-create',{id:f.id,variant:'primary',icon:'plus'})):'')+
    (f.status==='Open'&&f.batchId?(actualDoc?.review==='Pending review'?button('Review source file','document',{id:actualDoc.id,variant:'primary'}):button('Upload replacement','upload-finding',{id:f.id,icon:'upload',variant:t?'primary':'quiet'})):'')+
    (S.data.integrations.ai?button('Generate AI brief','explain',{id:f.id,variant:'quiet'}):'')+'</div>';
}
export function taskDetail(S,t){
  const w=S.data.workspace, f=w.findings.find(f=>f.id===t.findingId), e=w.events.find(e=>e.taskId===t.id);
  const allowed=S.data.kind!=='demo'&&S.data.integrations.make&&S.data.integrations.allowedRecipients.includes(t.email);
  return '<div class="row">'+badge(t.status)+badge(e?.status||(!S.data.integrations.make?'Not configured':'Not dispatched'))+'</div>'+
    '<p>Assigned to <strong>'+h(t.email||'Unassigned')+'</strong> · Due '+h(days(t.due))+'</p><p>'+h(t.notes)+'</p>'+
    (e?note(e.message||e.status):'')+
    (S.data.kind==='demo'?note('External email is disabled in public demos.'):'')+
    '<div class="row">'+(t.status==='Open'?button('Assign or edit action','assign-task',{id:t.id,variant:'quiet'}):'')+(f?button('Open linked finding','finding',{id:f.id}):'')+
    (allowed&&t.status!=='Resolved'&&(!e||e.status==='Failed')?button('Send task notification','dispatch',{id:t.id,icon:'integrations',variant:'primary'}):'')+
    (e?.status==='Delivery unconfirmed'?button('Authorize a checked retry','retry',{id:e.id,variant:'quiet'}):'')+'</div>';
}
export function formContract(S,id){
  const c=S.data.workspace.contracts.find(x=>x.id===id)||{};
  if(!S.data.workspace.projects.length)return noProjects();
  return group('contract',hidden('id',c.id)+projects(S,c.projectId)+field('buyer','Buyer name',c.buyer,{required:true})+
    field('units','Contracted units',c.units,integer)+field('price','Agreed price (USD / credit)',c.price==null?'':c.price/100,money)+
    field('due','Delivery deadline',c.due,date)+field('paymentDays','Payment term (days after delivery)',c.paymentDays??30,{type:'number',required:true,extra:'min="0" max="365" step="1"'})+
    field('delivered','Previously delivered units',c.delivered??0,integer)+fselect('status','Contract status',options(['Signed','Amended','Partially delivered','Delivered']),c.status)+
    field('notes','Notes',c.notes,{type:'textarea',full:true}),'Save buyer contract');
}

export function formAssign(S,t){
  return group('assign-task',hidden('id',t.id)+field('email','Responsible person email',t.email,{type:'email',required:true})+field('due','Target date',t.due,date)+field('notes','Corrective action',t.notes,{type:'textarea',full:true}),'Save assignment');
}
