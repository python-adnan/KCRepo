import {calculate,money,types,now,dateShift} from './engine.mjs';
import {reportFonts} from './pdf-fonts.mjs';
const esc = (s) => String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[–—]/g,'-').replace(/[^ -~]/g,'?').replace(/[\\()]/g,c=>'\\'+c);
function wrap(text, max) {
  const out=[];
  for(const paragraph of String(text).split('\n')){
    let line='';
    for(const word of paragraph.split(/\s+/)){
      if(line&&line.length+word.length+1>max){out.push(line);line='';}
      line+=(line?' ':'')+word;
    }out.push(line);
  }return out;
}
export function pdf(title,subtitle,rows){
  const objects=['','<< /Type /Catalog /Pages 2 0 R >>','','',''];
  reportFonts.forEach((f,i)=>{
    const descriptor=objects.length,file=descriptor+1;
    objects[i+3]='<< /Type /Font /Subtype /TrueType /BaseFont /'+f.name+' /FirstChar 32 /LastChar 126 /Widths ['+f.widths.join(' ')+'] /Encoding /WinAnsiEncoding /FontDescriptor '+descriptor+' 0 R >>';
    objects.push('<< /Type /FontDescriptor /FontName /'+f.name+' /Flags 32 /FontBBox ['+f.bbox.join(' ')+'] /ItalicAngle 0 /Ascent '+f.ascent+' /Descent '+f.descent+' /CapHeight '+f.cap+' /StemV 85 /FontFile2 '+file+' 0 R >>');
    const stream=f.data+'>';
    objects.push('<< /Length '+stream.length+' /Length1 '+f.size+' /Filter /ASCIIHexDecode >>\nstream\n'+stream+'\nendstream');
  });
  const pages=[];let content='',cursor=0;
  function text(x,y,s,size=10,bold=false,ink='0.13 0.20 0.16'){
    content+=ink+' rg BT /F'+(bold?2:1)+' '+size+' Tf '+x+' '+y+' Td ('+esc(s)+') Tj ET\n';
  }
  function open(){
    content='0.06 0.12 0.08 rg 0 705 612 87 re f\n';
    text(44,762,'carbonflow  /  SALES OUTLOOK',10,true,'0.78 0.91 0.84');
    text(44,726,title,23,true,'1 1 1');text(44,681,subtitle,10,true);
    cursor=650;
  }
  function close(){
    text(44,36,'DRAFT  /  INTERNAL READINESS ONLY',8,true);
    text(522,36,'PAGE '+(pages.length+1),8,true);
    const page=objects.length, stream=page+1;pages.push(page);
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+stream+' 0 R >>');
    objects.push('<< /Length '+content.length+' >>\nstream\n'+content+'endstream');
  }
  open();for(const item of rows){
    const [s,heading]=Array.isArray(item)?item:[item,false];
    if(heading&&cursor<105){close();open();}
    if(heading)cursor-=12;
    for(const line of wrap(s,heading?72:94)){
      if(cursor<63){close();open();}
      text(44,cursor,line,heading?13:10,heading);cursor-=heading?20:15;
    }
  }close();
  objects[2]='<< /Type /Pages /Kids ['+pages.map(p=>p+' 0 R').join(' ')+'] /Count '+pages.length+' >>';
  let result='%PDF-1.4\n';const offsets=[0];
  objects.slice(1).forEach((o,i)=>{offsets.push(result.length);result+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});
  const start=result.length;
  result+='xref\n0 '+objects.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';
  return new TextEncoder().encode(result);
}
export function readiness(w,p,demo) {
  const f=calculate(w,p.id), rows=[
    ...(demo?[['FICTIONAL SAMPLE - NOT OFFICIAL CERTIFICATION',true]]:[]),
    ['1. What do we expect to sell?',true],
    'Forecast credits: '+f.units.toLocaleString()+' at '+money(p.price)+' each.',
    'Projected gross sales: '+money(f.gross),
    'Estimated costs: '+money(f.costs),
    'Projected contribution (sales minus entered costs): '+money(f.contribution),
    ['2. What could delay those sales?',true],
    'Sales linked to unresolved documentation or data checks: '+money(f.exposure)+'.',
    'Forecast units meeting the internal checklist: '+f.ready.toLocaleString()+' of '+f.units.toLocaleString()+'.',
    ...(f.findings.filter(x=>x.batchId).length?f.findings.filter(x=>x.batchId).map(x=>x.title+' - '+x.state):[f.units?'No open monitoring or supporting-document issues.':'No monitoring data uploaded.']),
    ['3. What has been checked?',true],
    ...f.batches.flatMap(b=>[b.reference+' | '+b.start+' to '+b.end+' | '+b.units.toLocaleString()+' forecast units',
      'Reported reduction: '+b.reductions+' tCO2e. Internal checklist: '+b.accepted+' of '+b.required+' approved.',
      ...b.checks.map(c=>(c.type==='calibration'?'Equipment check':types[c.type])+': '+c.state)]),
    ['4. What should we do next?',true],
    f.findings.some(x=>x.batchId)?'Resolve the open monitoring or document issues above, then review the forecast again.':f.units?'Prepare the project for external verification and issuance.':'Upload the CSV containing your monitoring figures.',
    ...(f.contracts.length?['Buyer commitments: '+money(f.contractedValue)+' | Modeled delivery shortfall: '+f.shortfall+' credit units.']:['No buyer commitments recorded; buyer delivery risk is not assessed.']),
    'Estimated sales are not cash received. This report only records internal readiness. It does not certify, verify or issue credits.',
  ];
  return pdf('Carbon sales outlook',p.name+'  /  '+now().slice(0,10),rows);
}
export function receiptForecast(result,delay=45){
  // Allocate on-time AND late supply distinctly, then forecast cash at delivery + buyer terms.
  const buckets={};const add=(m,k,c)=>(buckets[m]??={month:m,base:0,delay:0})[k]+=c;
  for(const [kind,d] of [['base',0],['delay',delay]]){
    const supply=result.batches.map(b=>({...b,left:b.units,day:dateShift(b.issuance,d)})).filter(b=>b.day&&b.day>=b.end).sort((a,b)=>a.day.localeCompare(b.day)||a.reference.localeCompare(b.reference));
    for(const c of [...result.contracts].sort((a,b)=>a.due.localeCompare(b.due)||a.id.localeCompare(b.id))){
      let need=c.units-c.delivered;
      for(const b of supply.filter(b=>b.projectId===c.projectId&&b.left>0)){
        const qty=Math.min(need,b.left);
        if(qty){const delivery=b.day>c.due?b.day:c.due;add(dateShift(delivery,c.paymentDays).slice(0,7),kind,qty*c.price);need-=qty;b.left-=qty;}
        if(!need)break;
      }
    }
  }
  const keys=Object.keys(buckets).sort();
  if(keys.length){
    let current=keys[0]; const last=keys.at(-1);
    for(let i=0;i<36&&current<last;i++){buckets[current]??={month:current,base:0,delay:0};const t=new Date(current+'-01');t.setUTCMonth(t.getUTCMonth()+1);current=t.toISOString().slice(0,7);}
  }
  return Object.values(buckets).sort((a,b)=>a.month.localeCompare(b.month));
}
