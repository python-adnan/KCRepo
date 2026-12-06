const paths={
  dashboard:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  projects:'<path d="M3 7h6l2 2h10v10H3zM3 7V5h6l2 2h7"/>',
  monitoring:'<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  evidence:'<rect x="4" y="7" width="16" height="14" rx="2"/><path d="M3 3h18v4H3zM9 12h6"/>',
  intelligence:'<path d="M5 3h10l4 4v14H5zM14 3v5h5M8 14l2 2 5-5"/>',
  actions:'<path d="M9 5H5v16h14V5h-4M9 3h6v4H9zM8 13l2 2 5-5"/>',
  forecast:'<path d="M3 3v17h18M6 15l5-5 4 2 6-7"/>',
  contracts:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7"/>',
  reports:'<path d="M6 3h12v18H6zM9 15h6M9 18h6M9 6h6v5H9z"/>',
  activity:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  integrations:'<path d="M8 3v6m8-6v6m-9 0h10v3c0 3-2 4-5 4s-5-1-5-4zM12 16v5"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="m9 3-1 3-3 1 1 3-2 2 2 2-1 3 3 1 1 3h5l1-3 3-1-1-3 2-2-2-2 1-3-3-1-1-3z"/>',
  upload:'<path d="M12 15V4m-4 4 4-4 4 4M4 15v5h16v-5"/>', plus:'<path d="M12 5v14M5 12h14"/>',
  chart:'<path d="M4 3v17h16M8 16v-4m4 4V8m4 8V5"/>', dollar:'<path d="M12 2v20m5-15c-1-2-3-2-5-2s-4 1-4 3c0 4 9 2 9 6 0 2-2 4-5 4-2 0-4-1-5-2"/>',
  shield:'<path d="M12 3 4 6v6c0 5 4 8 8 10 4-2 8-5 8-10V6zM9 12l2 2 4-4"/>',
  warning:'<path d="M12 3 2 20h20zM12 9v5m0 3v.1"/>',
  arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.1"/>',
  check:'<path d="m5 12 4 4L19 6"/>',download:'<path d="M12 4v11m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  theme:'<path d="M20 15A8.7 8.7 0 0 1 9 4 8 8 0 1 0 20 15z"/>', logout:'<path d="M11 4H4v16h7m-2-8h12m-5-5 5 5-5 5"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18Z"/>',
  edit:'<path d="m15 5 4 4M4 20l4-1L20 7l-4-4L4 15Z"/>',
};
export const ic=(name)=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+(paths[name]||paths.info)+'</svg>';
export const h=(x)=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const q=(x)=>encodeURIComponent(x);
export const n=(x)=>Math.round(x||0).toLocaleString('en-US');
export const $=(x)=>document.querySelector(x);
export const eTypes={monitoring:'Monitoring report',gas:'Gas measurement record',calibration:'Equipment calibration certificate',operations:'Operational log',worksheet:'Supporting calculation worksheet',agreement:'Buyer agreement',other:'Other evidence'};
export const reqTypes=Object.entries(eTypes).slice(0,5);
export const usd=(v)=>((v||0)/100).toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:v%100?2:0,maximumFractionDigits:v%100?2:0});
export const days=(v)=>v?new Date(v).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}):'—';
export const stamp=(v)=>v?new Date(v).toLocaleString('en-GB',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'}):'Not calculated';
export const month=(v)=>v?new Date(v+'-01T00:00:00Z').toLocaleDateString('en-US',{month:'short',year:'2-digit',timeZone:'UTC'}):'—';
export const brand=()=>'<a class="brand" href="/" aria-label="CarbonFlow home"><img src="/mark.svg?v=8" alt="">carbonflow</a>';
export function button(label,action,{variant='',icon='',id='',disabled=false,type='button'}={}){
  return '<button class="btn '+h(variant)+'" type="'+type+'"'+(action?' data-action="'+h(action)+'"':'')+(id?' data-id="'+h(id)+'"':'')+(disabled?' disabled':'')+'>'+(icon?ic(icon):'')+h(label)+'</button>';
}
export const submit=(label,icon='check')=>button(label,'',{variant:'primary',icon,type:'submit'});
export function link(label,url,variant='',icon=''){
  return '<a class="btn '+h(variant)+'" href="'+h(url)+'">'+(icon?ic(icon):'')+h(label)+'</a>';
}
export function tag(label,kind=''){return '<span class="tag '+kind+'">'+h(label)+'</span>';}
export function badge(status){
  const s=String(status||'');
  return tag(s,/^(Accepted|Resolved|Completed|Ready|Signed|Internal ready)$/.test(s)?'good':/^(Missing|Rejected|Expired|Delivery unconfirmed|Failed|Data conflict|Wrong)/.test(s)?'bad':/review|Warning|pending|Open|Needs|Not configured|timing/i.test(s)?'warn':/Dispatched|Acknowledged/.test(s)?'info':'');
}
export function option(value,label,selected){return '<option value="'+h(value)+'"'+(String(value)===String(selected)?' selected':'')+'>'+h(label)+'</option>';}
export function select(name,items,current='',extra=''){
  return '<select name="'+h(name)+'" '+extra+'>'+items.map(([v,l])=>option(v,l,current)).join('')+'</select>';
}
export function fselect(name,label,items,value,extra=''){return '<label class="field">'+h(label)+select(name,items,value,extra)+'</label>';}
export function field(name,label,value='',options={}){
  const {type='text',required=false,placeholder='',full=false,extra=''}=options;
  return '<label class="field'+(full?' full':'')+'">'+h(label)+(type==='textarea'?'<textarea name="'+h(name)+'" '+extra+' '+(required?'required':'')+' placeholder="'+h(placeholder)+'">'+h(value)+'</textarea>':
  '<input name="'+h(name)+'" type="'+h(type)+'" '+(type==='file'?'':'value="'+h(value)+'" ')+'placeholder="'+h(placeholder)+'" '+(required?'required ':'')+extra+'>')+'</label>';
}
export function check(name,label,on=false){return '<label class="check"><input type="checkbox" name="'+h(name)+'" '+(on?'checked':'')+'>'+h(label)+'</label>';}
export const hidden=(name,value)=>'<input type="hidden" name="'+h(name)+'" value="'+h(value)+'">';
export const note=(value,style='')=>'<div class="note '+style+'">'+h(value)+'</div>';
export const empty=(value,icon='evidence')=>'<div class="empty">'+ic(icon)+'<p>'+h(value)+'</p></div>';
export function page(title,desc,actions='',kicker='WORKSPACE'){
  return '<header class="page-head"><div><h1>'+h(title)+'</h1>'+(desc?'<p>'+h(desc)+'</p>':'')+'</div>'+(actions?'<div class="page-actions">'+actions+'</div>':'')+'</header>';
}
export function card(title,desc,body,actions=''){
  return '<section class="card"><div class="section-head"><div><h2>'+h(title)+'</h2>'+(desc?'<p>'+h(desc)+'</p>':'')+'</div>'+actions+'</div>'+body+'</section>';
}
export function records(headers,rows,emptyText='No records yet.'){
  return rows.length?'<div class="table-scroll"><table><thead><tr>'+headers.map(v=>'<th scope="col">'+h(v)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':empty(emptyText);
}
export function cellTitle(first,second=''){return '<b>'+h(first)+'</b>'+(second?'<span class="under">'+h(second)+'</span>':'');}
export function go(label,view,id){return '<button type="button" class="link" data-action="'+h(view)+'" data-id="'+h(id)+'">'+h(label)+'</button>';}
export function metric(label,value,desc,icon,variant='',help=''){
  return '<article class="metric '+variant+'"><div class="m-label">'+ic(icon)+h(label)+(help?'<span class="help" tabindex="0" title="'+h(help)+'" aria-label="'+h(help)+'">'+ic('info')+'</span>':'')+'</div><strong'+(variant?' class="risk-text"':'')+'>'+h(value)+'</strong>'+(desc?'<div class="m-note">'+h(desc)+'</div>':'')+'</article>';
}
export function plot(points,{compact=false}={}){
  if(!points?.length)return empty('Add forecast batches and buyer commitments to build a chart.','chart');
  const W=680,H=compact?170:214,L=64,R=20,T=17,B=29,span=W-L-R;
  const ceiling=Math.max(1,Math.ceil(Math.max(...points.flatMap(p=>[p.base,p.delay]))/2500000)*2500000);
  const y=v=>H-B-v*(H-B-T)/ceiling, spacing=span/points.length;
  const barWidth=Math.min(52,spacing*.30),center=i=>L+spacing*(i+.5);
  const abbreviated=c=>c===0?'$0':'$'+(c/100000).toLocaleString('en-US',{maximumFractionDigits:1})+'k';
  const grid=Array.from({length:4},(_,i)=>{const v=ceiling*i/3;return '<path class="baseline" d="M'+L+' '+y(v)+'H'+(W-R)+'"/><text x="'+(L-7)+'" y="'+(y(v)+4)+'" text-anchor="end">'+abbreviated(v)+'</text>';}).join('');
  const bars=points.map((p,i)=>{
    const value=(type,x)=>{const v=p[type];return '<g tabindex="0" role="img" aria-label="'+h(month(p.month)+' · '+(type==='base'?'Base forecast':'Delayed')+' · '+usd(v))+'"><rect class="receipt-bar '+type+'" x="'+x+'" y="'+y(v)+'" width="'+barWidth+'" height="'+Math.max(0,H-B-y(v))+'"><title>'+h(month(p.month)+': '+usd(v))+'</title></rect>'+(points.length<=5&&v?'<text class="bar-value" x="'+(x+barWidth/2)+'" y="'+Math.max(10,y(v)-5)+'" text-anchor="middle">'+abbreviated(v)+'</text>':'')+'</g>';};
    return value('base',center(i)-barWidth-3)+value('delay',center(i)+3)+
      (points.length<=8||i%Math.ceil(points.length/8)===0||i===points.length-1?'<text x="'+center(i)+'" y="'+(H-4)+'" text-anchor="middle">'+h(month(p.month))+'</text>':'');
  }).join('');
  return '<svg class="plot" role="img" aria-label="Forecast monthly receipts, base and delayed scenario" viewBox="0 0 '+W+' '+H+'">'+grid+bars+'</svg>';
}
export function chart(points,description,action='',delay=45){
  return card('Expected receipts by month',description,'<div class="chart-wrap">'+plot(points)+'</div><div class="chart-legend"><span><i class="legend-line"></i>Base forecast</span><span><i class="legend-line delay"></i>'+n(delay)+'-day issuance delay</span></div>',action);
}

export const inputCategories=[
  ['reports','01. Project Reports','Upload your environmental monitoring reports.','PDF, DOCX'],
  ['carbon','02. Carbon Data','Upload your emission reduction and measurement records.','XLSX, CSV'],
  ['certificates','03. Certificates & Evidence','Upload supporting certificates and verification documents.','PDF, JPG, PNG'],
  ['revenue','04. Revenue & Pricing','Add expected carbon credits, selling prices and project costs.','XLSX, CSV, Manual Entry'],
  ['agreements','05. Buyer Agreements','Upload customer contracts and delivery commitments.','PDF, DOCX'],
];
export function inputCards(){return '<section class="input-section"><div class="input-heading"><h2>Upload your files</h2><span>Choose the matching category</span></div><div class="input-grid">'+inputCategories.map(([id,title,desc,formats])=>'<button type="button" class="input-card" data-action="upload-category" data-id="'+id+'"><span class="input-icon">'+ic('upload')+'</span><strong>'+h(title)+'</strong><span class="input-desc">'+h(desc)+'</span><small>'+h(formats)+'</small><span class="input-arrow">'+ic('arrow')+'</span></button>').join('')+'</div></section>';}
