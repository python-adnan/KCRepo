import {readdirSync,readFileSync} from 'node:fs';
import path from 'node:path';
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.woff':'font/woff','.pdf':'application/pdf','.csv':'text/csv; charset=utf-8'};
export function assets({encode=false}={}){
  const files={};
  for(const folder of ['public']){
    for(const item of readdirSync(folder,{withFileTypes:true})){
      const type=types[path.extname(item.name)];if(!item.isFile()||!type)continue;
      const binary=/\.(pdf|woff)$/.test(item.name);
      const buf=readFileSync(path.join(folder,item.name));
      files[(folder==='demo'?'/demo/':'/')+item.name]=[type,binary?(encode?buf.toString('base64'):Uint8Array.from(buf)):buf.toString('utf8'),binary];
    }
  }
  files['/templates/monitoring.csv']=['text/csv; charset=utf-8','reference,start,end,reductions,units,issuance,notes\n',false];
  files['/templates/pricing.csv']=['text/csv; charset=utf-8','expected_credits,sale_price,costs\n',false];
  return files;
}
