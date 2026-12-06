import {demand,Fault} from './records.mjs';
const officeDecoder=new TextDecoder();
const OFFICE_LIMIT=4*1024*1024;
export const DOCX_MIME='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const XLSX_MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function xmlDecode(s){return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(_,k)=>{
  if(k[0]==='#'){const v=k[1]==='x'?parseInt(k.slice(2),16):Number(k.slice(1));return v>0&&v<=0x10ffff?String.fromCodePoint(v):'';}
  return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[k]||'';
});}
function xmlText(s,tag='t'){return [...s.matchAll(new RegExp('<(?:[\\w-]+:)?'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[\\w-]+:)?'+tag+'>','g'))].map(m=>xmlDecode(m[1])).join('');}
function zipDirectory(bytes){
  const a=new Uint8Array(bytes),d=new DataView(a.buffer,a.byteOffset,a.byteLength);
  let end=-1;for(let i=a.length-22;i>=Math.max(0,a.length-65557);i--)if(d.getUint32(i,true)===0x06054b50){end=i;break;}
  demand(end>=0,'Invalid Office file. Save it as a standard DOCX or XLSX.');
  const count=d.getUint16(end+10,true);let p=d.getUint32(end+16,true);const list=new Map();
  demand(count<=1000&&p<=end,'Unsupported Office archive.');
  for(let i=0;i<count;i++){
    demand(p+46<=end&&d.getUint32(p,true)===0x02014b50,'Invalid Office archive directory.');
    const len=d.getUint16(p+28,true),extra=d.getUint16(p+30,true),comment=d.getUint16(p+32,true);
    demand(p+46+len+extra+comment<=end,'Invalid Office archive entry.');
    const name=officeDecoder.decode(a.slice(p+46,p+46+len));
    list.set(name,{flags:d.getUint16(p+8,true),method:d.getUint16(p+10,true),size:d.getUint32(p+24,true),compressed:d.getUint32(p+20,true),offset:d.getUint32(p+42,true)});
    p+=46+len+extra+comment;
  }
  return {list,async read(name){
    const e=list.get(name);demand(e,'Office file is missing '+name+'.');
    demand(!(e.flags&1)&&e.size<=OFFICE_LIMIT&&[0,8].includes(e.method),'Encrypted or oversized Office file is not supported.');
    const p=e.offset;demand(p+30<=a.length&&d.getUint32(p,true)===0x04034b50,'Invalid Office entry.');
    const start=p+30+d.getUint16(p+26,true)+d.getUint16(p+28,true);
    demand(start+e.compressed<=a.length,'Truncated Office file.');
    const data=a.slice(start,start+e.compressed);
    if(e.method===0){demand(data.length===e.size,'Invalid Office entry size.');return officeDecoder.decode(data);}
    const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const out=new Uint8Array(e.size);let n=0;
    try{while(true){const {done,value}=await reader.read();if(done)break;demand(n+value.length<=out.length,'Office file expands beyond allowed size.');out.set(value,n);n+=value.length;}demand(n===e.size,'Invalid Office file size.');}
    catch(err){await reader.cancel().catch(()=>{});throw err instanceof Fault?err:new Fault('Office file could not be decompressed.');}
    return officeDecoder.decode(out);
  }};
}
export async function docxText(bytes){
  const zip=zipDirectory(bytes);const xml=await zip.read('word/document.xml');
  const text=[...xml.matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)].map(m=>xmlText(m[0])).filter(Boolean).join('\n');
  demand(text.trim()&&text.length<=120000,'DOCX must contain readable text under 120,000 characters. For scanned pages, use PDF.');
  return text;
}
function colIndex(s){let n=0;for(const ch of s)n=n*26+ch.charCodeAt(0)-64;return n-1;}
function attr(s,k){return s.match(new RegExp('(?:^|\\s)'+k+'="([^"]*)"'))?.[1]||'';}
function csvQuote(s){return '"'+String(s??'').replaceAll('"','""')+'"';}
export async function xlsxToCsv(bytes){
  const z=zipDirectory(bytes);
  // The default worksheet is sheet1; spreadsheets with unusual internal paths are rejected.
  const sheet=[...z.list.keys()].filter(k=>/^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}))[0];
  demand(sheet,'No worksheet was found in the XLSX file.');
  const shared=z.list.has('xl/sharedStrings.xml')?[...(await z.read('xl/sharedStrings.xml')).matchAll(/<si(?:\s[^>]*)?>[\s\S]*?<\/si>/g)].map(m=>xmlText(m[0])):[];
  const xml=await z.read(sheet),rows=[];
  for(const row of xml.matchAll(/<row(?:\s[^>]*)?>[\s\S]*?<\/row>/g)){
    const cells=[];
    for(const c of row[0].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
      const ref=attr(c[1],'r'),type=attr(c[1],'t'),body=c[2]||'';
      const col=ref.match(/^[A-Z]+/)?.[0];if(!col)continue;
      const index=colIndex(col);demand(index>=0&&index<80,'Use at most 80 spreadsheet columns.');
      const v=xmlText(body,'v');
      cells[index]=type==='s'?(shared[Number(v)]??''):type==='inlineStr'?xmlText(body):v;
    }
    if(cells.some(v=>String(v||'').trim()))rows.push(cells);
    demand(rows.length<=151,'Use at most 150 data rows per import.');
  }
  demand(rows.length>1,'The worksheet must have headers and at least one data row.');
  const headers=rows[0],width=headers.length;
  for(const r of rows.slice(1)){
    for(let i=0;i<width;i++){
      const header=String(headers[i]||'').toLowerCase(),val=r[i];
      if(/^(start|end|issuance|monitoring_start|monitoring_end|expected_issuance_date|delivery_due|due|.*_date)$/.test(header)&&/^\d{5}$/.test(val||'')){
        const n=Number(val);if(n>20000&&n<80000)r[i]=new Date(Date.UTC(1899,11,30)+n*86400000).toISOString().slice(0,10);
      }
    }
  }
  const out=rows.map(r=>Array.from({length:width},(_,i)=>csvQuote(r[i])).join(',')).join('\n');
  demand(out.length<=128000,'Spreadsheet text exceeds the 128 KB import limit.');
  return out;
}
