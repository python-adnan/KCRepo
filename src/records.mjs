import {dateOK,types,standard,uid} from './engine.mjs';
export class Fault extends Error {
  constructor(message,status=400){super(message);this.status=status;}
}
export function demand(ok,message,status){if(!ok)throw new Fault(message,status);}
export function str(value,max=180){return typeof value==='string'?value.trim().slice(0,max):'';}
export function required(value,label,max=180){const v=str(value,max);demand(v,label+' is required.');return v;}
export function number(value,label,{integer=false,max=100000000}={}){
  const n=typeof value==='number'?value: typeof value==='string'&&value.trim()?Number(value):NaN;
  demand(Number.isFinite(n)&&n>=0&&n<=max&&(!integer||Number.isInteger(n)),label+' is invalid.');return n;
}
export function amount(value,label='Price'){
  const n=number(value,label,{max:1e6}); demand(Math.abs(n*100-Math.round(n*100))<.000001,label+' can have at most two decimals.');return Math.round(n*100);
}
export function iso(value,label='Date'){demand(dateOK(value),label+' must be a real date (YYYY-MM-DD).');return value;}
export function own(items,id,label='Record'){const x=items.find(x=>x.id===id);demand(x,label+' was not found.',404);return x;}
export function move(items,obj){const i=items.findIndex(a=>a.id===obj.id);if(i<0)items.push(obj);else items[i]=obj;}
export function projectInput(v,existing){
  return {id:existing?.id||uid(), name:required(v.name,'Project name'),country:required(v.country,'Country',100),
    location:str(v.location),description:str(v.description,1200),category:required(v.category,'Category',70),program:str(v.program),
    methodology:str(v.methodology),version:str(v.version,45),registry:str(v.registry,90),status:required(v.status,'Lifecycle status',50),
    manager:str(v.manager),price:amount(v.price,'Assumed unit price'),costs:amount(v.costs??0,'Estimated total costs'),
    requirements:Array.isArray(v.requirements)?[...new Set(v.requirements.filter(t=>standard.includes(t)))]:[...standard]};
}
export function batchInput(v,projectId){
  const start=iso(v.start,'Period start'),end=iso(v.end,'Period end'),issuance=iso(v.issuance,'Expected issuance');
  demand(end>=start,'Monitoring end must not precede start.');demand(issuance>=end,'Expected issuance must not precede the monitoring end.');
  demand(!v.unit||v.unit==='tCO2e','Reported reductions must be in tCO2e.');
  return {id:uid(),projectId,reference:required(v.reference,'Batch reference',80),start,end,issuance,
    units:number(v.units,'Forecast units',{integer:true,max:10000000}),reductions:number(v.reductions,'Reported reductions'),confirmed:v.confirmed===true, notes:str(v.notes,500)};
}
export function contractInput(v,projectId,existing){
  const units=number(v.units,'Contracted units',{integer:true,max:10000000});
  const delivered=number(v.delivered??0,'Previously delivered units',{integer:true,max:units});
  return {id:existing?.id||uid(),projectId,buyer:required(v.buyer,'Buyer'),due:iso(v.due,'Delivery due date'),
    price:amount(v.price,'Contract unit price'),units,delivered,status:str(v.status,70)||'Signed',
    paymentDays:number(v.paymentDays??30,'Payment term in days',{integer:true,max:365}), notes:str(v.notes,700)};
}
export function csvRows(s) {
  demand(typeof s==='string'&&s.length>0&&s.length<=128000,'Choose a UTF-8 CSV smaller than 128 KB.');
  s=s.replace(/^\uFEFF/,'');let value='',quoted=false,closed=false,current=[],rows=[];
  const field=()=>{current.push(value);value='';closed=false;};
  const row=()=>{field();if(current.some(s=>s.trim()))rows.push(current);current=[];};
  for(let i=0;i<s.length;i++){
    const ch=s[i];
    if(quoted){if(ch==='"'){if(s[i+1]==='"'){value+='"';i++;}else{quoted=false;closed=true;}}else{value+=ch;}continue;}
    if(ch===','){field();continue;}
    if(ch==='\n'||ch==='\r'){row();if(ch==='\r'&&s[i+1]==='\n')i++;continue;}
    demand(!closed,'Unexpected text after quoted CSV cell.');
    if(ch==='"'){demand(!value,'Unexpected quote in CSV cell.');quoted=true;continue;}
    value+=ch;
  }
  demand(!quoted,'An unterminated quoted CSV cell was found.');row();
  demand(rows.length>1&&rows.length<=151,'CSV must contain between 1 and 150 data rows.');
  return rows;
}
export function parseCsv(s){
  const rows=csvRows(s);
  const aliases={batch_reference:'reference',monitoring_start:'start',monitoring_end:'end',reported_net_reductions_tco2e:'reductions',forecast_credit_units:'units',expected_issuance_date:'issuance',reduction_unit:'unit'};
  const headers=rows.shift().map(x=>x.trim().toLowerCase()).map(x=>aliases[x]||x);
  demand(new Set(headers).size===headers.length,'CSV headers must be unique.');
  demand(['reference','start','end','reductions','units','issuance'].every(x=>headers.includes(x)),'Required CSV columns: reference,start,end,reductions,units,issuance.');
  return rows.map((r,i)=>({line:i+2, raw:Object.fromEntries(headers.map((h,j)=>[h,r[j]??''])), malformed:r.length!==headers.length}));
}
export function preview(s,w,pid) {
  own(w.projects,pid,'Project');
  const old=w.batches.filter(b=>b.projectId===pid);
  const seen=new Set(old.map(b=>b.reference.toLowerCase())), staged=[];
  return parseCsv(s).map(({line,raw,malformed})=>{
    try{
      demand(!malformed,'Column count does not match header.');
      const b=batchInput({...raw,confirmed:true},pid);
      if(seen.has(b.reference.toLowerCase()))return {line,reference:b.reference,status:'Duplicate skipped',data:b};
      seen.add(b.reference.toLowerCase());
      const overlap=[...staged,...old].some(x=>x.start<=b.end&&x.end>=b.start);staged.push(b);
      return {line,reference:b.reference,status:overlap?'Warning: overlapping period':'Ready',data:b};
    }catch(error){return {line,reference:str(raw.reference,80),status:'Invalid',message:error.message};}
  });
}
export function sniff(bytes){
  const a=new Uint8Array(bytes);
  if(a.length>8&&String.fromCharCode(...a.slice(0,5))==='%PDF-')return 'application/pdf';
  if(a.length>24&&[137,80,78,71,13,10,26,10].every((v,i)=>a[i]===v))return 'image/png';
  if(a.length>12&&[255,216,255].every((v,i)=>a[i]===v)&&a.at(-2)===255&&a.at(-1)===217)return 'image/jpeg';
  throw new Fault('Unsupported or invalid file signature. Use PDF, PNG or JPEG.');
}
export function documentFields(v,batch) {
  demand(types[v.type],'Choose a document category.');
  const start=iso(v.start||batch.start,'Evidence start'),end=iso(v.end||batch.end,'Evidence end');
  demand(end>=start,'Evidence end must not precede start.');
  return {type:v.type,start,end,expiry:v.expiry?iso(v.expiry,'Expiry date'):null};
}

export function pricingCsv(s){
  const rows=csvRows(s);demand(rows.length===2,'Pricing files must contain one header and one data row.');
  const aliases={units:'expected_credits',forecast_credit_units:'expected_credits',price:'sale_price',price_per_credit:'sale_price',estimated_total_costs:'costs'};
  const headers=rows[0].map(x=>x.trim().toLowerCase()).map(x=>aliases[x]||x);
  demand(headers.length===rows[1].length&&new Set(headers).size===headers.length,'Invalid pricing headers or row.');
  const r=Object.fromEntries(headers.map((h,i)=>[h,rows[1][i]]));
  return {units:number(r.expected_credits,'Expected credits',{integer:true,max:10000000}),price:amount(r.sale_price,'Selling price')/100,costs:amount(r.costs,'Project costs')/100};
}
