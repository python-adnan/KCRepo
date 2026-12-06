export const types = {
  monitoring: 'Monitoring report', gas: 'Gas measurement record',
  calibration: 'Equipment calibration certificate', operations: 'Operational log',
  worksheet: 'Supporting calculation worksheet', agreement: 'Buyer agreement', other: 'Other evidence',
};
export const standard = ['monitoring','gas','calibration','operations','worksheet'];
export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export const dateOK = (s) => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = new Date(s);
  return Number.isFinite(+t) && t.toISOString().slice(0,10) === s;
};
export const money = (c) => (c/100).toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:c%100?2:0,minimumFractionDigits:c%100?2:0});
export const dateShift = (s, delta) => {
  if (!dateOK(s)) return '';
  const d = new Date(s); d.setUTCDate(d.getUTCDate()+delta); return d.toISOString().slice(0,10);
};
export function audit(w, event, detail, actor = 'Workspace member') {
  w.activity.unshift({id:uid(),date:now(),event,detail,actor});
  w.activity = w.activity.slice(0,350);
}
export function empty() {
  return {projects:[],batches:[],documents:[],contracts:[],findings:[],tasks:[],events:[],activity:[],calculatedAt:null};
}
function requirementState(batch, list, req) {
  const candidates = list.filter(d => d.batchId===batch.id && d.type===req);
  if (!candidates.length) return {state:'Missing',source:[]};
  const accepted = candidates.filter(d=>d.review==='Accepted');
  const applicable = accepted.filter(d=>dateOK(d.start)&&dateOK(d.end)&&d.start<=batch.start&&d.end>=batch.end);
  const valid = applicable.filter(d=> req!=='calibration'||(dateOK(d.expiry)&&d.expiry>=batch.end));
  if (valid.length) return {state:'Accepted',source:valid.map(d=>d.id)};
  if (candidates.some(d=>d.review==='Pending review')) return {state:'Awaiting review',source:candidates.filter(d=>d.review==='Pending review').map(d=>d.id)};
  if (applicable.length) return {state:'Expired or invalid',source:applicable.map(d=>d.id)};
  if (accepted.length) return {state:'Wrong monitoring period',source:accepted.map(d=>d.id)};
  return {state:'Rejected',source:candidates.map(d=>d.id)};
}
export function calculate(w, projectId='', period='', {delay=45, price=null}={}) {
  const projects = w.projects.filter(p=>!projectId||p.id===projectId);
  const batches = w.batches.filter(b=>projects.some(p=>p.id===b.projectId)&&(!period||b.start.slice(0,7)===period));
  const contracts = w.contracts.filter(c=>projects.some(p=>p.id===c.projectId));
  const findings=[], batchStates=[];
  for (const b of batches) {
    const p=projects.find(v=>v.id===b.projectId);
    const cents = b.units*(price??p.price);
    const checks = p.requirements.map(type=>({type,...requirementState(b,w.documents,type)}));
    const add = (rule,title,state,sources=[])=>findings.push({id:b.id+':'+rule,rule,title,state,sources,projectId:p.id,batchId:b.id,units:b.units,cents});
    if (!checks.length) add('checklist','Evidence checklist not configured','Not configured');
    for (const r of checks) if (r.state!=='Accepted') add(r.type,types[r.type],r.state,r.source);
    if (!b.confirmed) add('data','Monitoring values not confirmed','Needs confirmation');
    if (b.confirmed && w.documents.some(d=>d.batchId===b.id&&d.type==='monitoring'&&d.confirmed&&d.reductions!==null&&d.reductions!==b.reductions)){
      add('conflict','Confirmed monitoring quantities disagree','Data conflict');
    }
    // AI output is provisional source data. Compare it with saved project records
    // until an owner confirms/corrects or rejects the document.
    for(const d of w.documents.filter(d=>d.batchId===b.id&&d.extraction&&d.review==='Pending review'&&!d.confirmed)){
      const a=d.extraction, norm=v=>String(v||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
      const aiFlag=(kind,title,state)=>findings.push({id:b.id+':ai:'+d.id+':'+kind,rule:'ai-'+kind,title,state,sources:[d.id],projectId:p.id,batchId:b.id,units:b.units,cents});
      if(a.document_type&&a.document_type!==d.type)aiFlag('type','Document type differs from the selected category','AI discrepancy');
      if(a.batch_reference&&norm(a.batch_reference)!==norm(b.reference))aiFlag('batch','Document refers to a different batch','AI discrepancy');
      if(a.project_name&&norm(a.project_name)!==norm(p.name))aiFlag('project','Document project name differs from this project','AI discrepancy');
      const dated=['monitoring','gas','calibration','operations','worksheet'].includes(d.type);
      if(dated){
        if(!a.monitoring_period_start||!a.monitoring_period_end)aiFlag('dates','Document is missing readable coverage dates','AI incomplete record');
        else if(a.monitoring_period_start>b.start||a.monitoring_period_end<b.end)aiFlag('coverage','Document dates do not cover the monitoring period','AI discrepancy');
      }
      if(d.type==='calibration'){
        if(!a.expiry)aiFlag('expiry','Equipment check expiry was not found','AI incomplete record');
        else if(a.expiry<b.end)aiFlag('expiry','Equipment check expires before the monitoring period ends','AI discrepancy');
      }
      if(d.type==='agreement'&&(!a.buyer_name||a.contracted_units==null||a.contract_unit_price_usd==null||!a.delivery_due||a.payment_days==null))aiFlag('agreement','Buyer agreement is missing commercial terms','AI incomplete record');
      if(d.type==='monitoring'&&a.reported_net_reductions_tco2e===null)aiFlag('quantity','Reported emission reductions were not found','AI incomplete record');
      if(d.type==='monitoring'&&a.reported_net_reductions_tco2e!==null&&a.reported_net_reductions_tco2e!==b.reductions)aiFlag('quantity','Report quantity differs from the monitoring record','AI discrepancy');
    }
    if (w.batches.some(other=>other.projectId===b.projectId&&other.id!==b.id&&other.start<=b.end&&other.end>=b.start)){
      add('overlap','Monitoring periods overlap','Data conflict');
    }
    if (!dateOK(b.issuance)||b.issuance<b.end) add('issuance','Expected issuance date needs review','Invalid date');
    const done=checks.filter(v=>v.state==='Accepted').length;
    batchStates.push({...b,checks,accepted:done,required:checks.length,cents,ready:!findings.some(f=>f.batchId===b.id)});
  }
  const allocate=(mode)=>{
    const supply=batchStates.filter(b=>mode!=='ready'||b.ready).map(b=>({...b,left:b.units,date:dateShift(b.issuance, mode==='delay'?delay:0)}))
      .filter(b=>b.date&&b.date>=b.end).sort((a,b)=>a.date.localeCompare(b.date)||a.reference.localeCompare(b.reference));
    const rows=[];
    for (const c of [...contracts].sort((a,b)=>a.due.localeCompare(b.due)||a.id.localeCompare(b.id))) {
      const outstanding=c.units-c.delivered;
      let remain=outstanding;
      for (const b of supply.filter(b=>b.projectId===c.projectId&&b.date<=c.due)) {
        const used=Math.min(b.left,remain); b.left-=used;remain-=used;
        if(!remain)break;
      }
      rows.push({id:c.id,allocated:outstanding-remain,shortfall:remain});
    }
    return rows;
  };
  const a=allocate('all'), e=allocate('ready'), l=allocate('delay');
  const schedules=contracts.map(c=>({...c, full:a.find(x=>x.id===c.id).allocated, constrained:e.find(x=>x.id===c.id).allocated, delayed:l.find(x=>x.id===c.id).allocated, shortfall:e.find(x=>x.id===c.id).shortfall, timingShortfall:a.find(x=>x.id===c.id).shortfall, delayShortfall:l.find(x=>x.id===c.id).shortfall}));
  for(const c of schedules.filter(c=>c.timingShortfall)){
    findings.push({id:c.id+':timing',rule:'timing',title:'Forecast supply insufficient by delivery',state:'Delivery timing',sources:[],projectId:c.projectId,batchId:null,contractId:c.id,units:c.timingShortfall,cents:c.timingShortfall*c.price});
  }
  const chart={};
  const bucket = (month)=> chart[month]??=( {month,base:0,delay:0} );
  for (const b of batchStates) {
    const month=b.issuance.slice(0,7), later=dateShift(b.issuance,delay).slice(0,7);
    if(month&&later){bucket(month).base+=b.cents;bucket(later).delay+=b.cents;}
  }
  const keys=Object.keys(chart).sort();
  if(keys.length>1) {
    let cursor=keys[0]; const end=keys.at(-1);
    for(let i=0;i<36&&cursor<end;i++){bucket(cursor);const d=new Date(cursor+'-01');d.setUTCMonth(d.getUTCMonth()+1);cursor=d.toISOString().slice(0,7);}
  }
  const sum=(items, get)=>items.reduce((total,x)=>total+get(x),0);
  const risk=batchStates.filter(p=>!p.ready);
  const gross=sum(batchStates,b=>b.cents);
  return {
    gross, exposure:sum(risk,b=>b.cents), units:sum(batchStates,b=>b.units), ready:sum(batchStates.filter(b=>b.ready),b=>b.units),
    contracted:sum(contracts,c=>c.units), contractedValue:sum(contracts,c=>c.units*c.price), shortfall:sum(schedules,c=>c.shortfall),
    timingShortfall:sum(schedules,c=>c.timingShortfall), delayShortfall:sum(schedules,c=>c.delayShortfall),
    costs:sum(projects,p=>p.costs), contribution:gross-sum(projects,p=>p.costs),
    chart:Object.values(chart).sort((p,q)=>p.month.localeCompare(q.month)), findings:findings.sort((a,b)=>b.cents-a.cents||a.title.localeCompare(b.title)), batches:batchStates,contracts:schedules,
  };
}
export function reconcile(w, actor,auto=false) {
  const current=calculate(w).findings, old=new Map(w.findings.map(f=>[f.id,f]));
  const open=new Set(current.map(f=>f.id));
  for(const f of current) {
    const previous=old.get(f.id);
    if(!previous||previous.status==='Resolved') audit(w,previous?'Finding reopened':'Finding detected',f.title+' · '+f.state,actor);
    old.set(f.id,{...previous,...f,status:'Open',createdAt:previous?.createdAt||now(),resolvedAt:null});
  }
  for(const [id,f] of old) if(f.status==='Open'&&!open.has(id)){
    old.set(id,{...f,status:'Resolved',resolvedAt:now()});
    audit(w,'Finding resolved',f.title,actor);
  }
  for(const t of w.tasks){
    if (!open.has(t.findingId)&&t.status!=='Resolved'){
      t.status='Resolved'; audit(w,'Corrective action resolved',t.title,actor);
    }else if(open.has(t.findingId)&&t.status==='Resolved'){
      t.status='Open'; audit(w,'Corrective action reopened',t.title,actor);
    }
  }
  if(auto){
    for(const f of current){
      const existing=w.tasks.find(t=>t.findingId===f.id);
      if(existing)continue;
      const title=f.rule==='calibration'?'Obtain and review a valid equipment check':f.rule.startsWith('ai-')?'Check and correct: '+f.title:f.rule==='data'?'Confirm monitoring figures':f.rule==='timing'?'Review buyer delivery dates':'Resolve: '+f.title;
      const notes=f.rule.startsWith('ai-')?'Review the AI extraction against the original file. Confirm correct details or reject and replace the document.':f.rule==='timing'?'Review the issuance forecast and buyer delivery commitment.':f.rule==='data'?'Review and confirm the monitoring figures.':'Obtain or correct the supporting record, then review it against this batch.';
      w.tasks.push({id:uid(),findingId:f.id,projectId:f.projectId,batchId:f.batchId,title,email:'',due:dateShift(now().slice(0,10),7),notes,status:'Open',createdAt:now(),auto:true});
      audit(w,'Corrective action created automatically',title,actor);
    }
  }
  w.findings=[...old.values()].slice(-500);
  w.calculatedAt=now();
}
export function seed() {
  const w=empty();
  const p={id:uid(),name:'EcoHarvest Methane Recovery',country:'Pakistan',location:'Punjab',category:'Methane recovery',status:'Monitoring',price:1500,costs:4500000,program:'Illustrative / no registry',methodology:'Internal demo checklist',version:'1.0',registry:'',manager:'EcoHarvest Operations',description:'Fictional organic waste treatment and methane recovery program in Punjab.',requirements:[...standard]};
  w.projects.push(p);
  [[8,31,2500,'2027-02-15'],[9,30,2500,'2027-02-15'],[10,31,3000,'2027-03-15'],[11,30,2000,'2027-03-15']].forEach(([m,day,units,issuance])=>{
    const month=String(m).padStart(2,'0'), id=uid(), reference='EH-2026-'+month, start='2026-'+month+'-01',end='2026-'+month+'-'+day;
    w.batches.push({id,projectId:p.id,reference,start,end,reductions:units,units,issuance,confirmed:true,notes:'Fictional demonstration data.'});
    for(const type of standard.filter(t=>m!==11||t!=='calibration')){
      w.documents.push({id:uid(),projectId:p.id,batchId:id,type,name:types[type]+' – '+reference,review:'Accepted',start,end,expiry:'2026-12-31',date:now(),source:'Fictional seed record',confirmed:true,reductions:type==='monitoring'?units:null});
    }
  });
  w.contracts.push({id:uid(),projectId:p.id,buyer:'Meridian Climate Partners',units:5000,price:1500,due:'2027-03-31',paymentDays:30,delivered:0,status:'Signed',notes:'Fictional agreement.'},{id:uid(),projectId:p.id,buyer:'Northstar Sustainability Group',units:4000,price:1500,due:'2027-04-30',paymentDays:30,delivered:0,status:'Signed',notes:'Fictional agreement.'});
  audit(w,'Demo workspace initialized','Fictional project, four monitoring batches and two buyer commitments','CarbonFlow');
  reconcile(w,'Evidence engine');
  return w;
}
