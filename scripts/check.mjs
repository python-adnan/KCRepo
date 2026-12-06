import {readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
let count=0;
for(const folder of ['src','public','scripts','tests'])for(const file of readdirSync(folder)){
  if(!/\.(mjs|js)$/.test(file))continue;
  const p=spawnSync(process.execPath,['--check',folder+'/'+file],{stdio:'inherit'});
  if(p.status!==0)process.exit(p.status||1);
  count++;
}
console.log('Syntax validation passed for '+count+' JavaScript files.');
