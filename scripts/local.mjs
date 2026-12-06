import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync,readdirSync} from 'node:fs';
import {readFile,writeFile,unlink} from 'node:fs/promises';
import path from 'node:path';
import {createWorker} from '../src/worker.mjs';
import {assets} from './assets.mjs';
export function environment(dataDir, overrides={}){
  mkdirSync(dataDir,{recursive:true});mkdirSync(path.join(dataDir,'uploads'),{recursive:true});
  const db=new DatabaseSync(path.join(dataDir,'carbonflow.sqlite'));
  db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  for(const name of readdirSync('migrations').filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync(path.join('migrations',name),'utf8'));
  const DB={prepare(q){return{bind(...a){const stmt=db.prepare(q);return{
    async first(){return stmt.get(...a)||null;},async run(){const r=stmt.run(...a);return {meta:{changes:Number(r.changes)}};}
  };}};}};
  const file=(k)=>path.join(dataDir,'uploads',Buffer.from(k).toString('base64url'));
  const BUCKET={async put(k,x){await writeFile(file(k),new Uint8Array(x));},async get(k){try{const b=await readFile(file(k));return {body:b,arrayBuffer:async()=>b};}catch(e){if(e.code==='ENOENT')return null;throw e;}},async delete(k){await unlink(file(k)).catch(()=>{});}};
  return {...process.env,LOCAL_MODE:'1',DB,BUCKET,...overrides};
}
export function run({port=3000,host='0.0.0.0',directory=process.env.DATA_DIR||'.storage',overrides={}}={}){
  let worker=createWorker(assets());
  const env=environment(directory,overrides);
  const server=createServer(async(req,res)=>{
    try{
      const origin='http://'+(req.headers.host||'localhost:'+port), url=new URL(req.url,origin), headers=new Headers();
      if(!process.env.NODE_ENV||process.env.NODE_ENV==='development'){if(!url.pathname.startsWith('/api/')&&url.pathname!=='/app')worker=createWorker(assets());}
      for(const [k,v] of Object.entries(req.headers))if(v!=null)headers.set(k,Array.isArray(v)?v.join(', '):v);
      if(req.socket.remoteAddress)headers.set('cf-connecting-ip',req.socket.remoteAddress);
      const body=['GET','HEAD'].includes(req.method)?null:Readable.toWeb(req);
      const result=await worker.fetch(new Request(url,{method:req.method,headers,body,duplex:'half'}),env);
      res.statusCode=result.status;
      for(const [k,v] of result.headers)if(k!=='set-cookie')res.setHeader(k,v);
      if(result.headers.getSetCookie().length)res.setHeader('set-cookie',result.headers.getSetCookie());
      if(result.body)Readable.fromWeb(result.body).pipe(res);else res.end();
    }catch(error){console.error(error);res.statusCode=500;res.end('Server error');}
  });
  server.listen(port,host,()=>console.log('Local: http://localhost:'+server.address().port));return server;
}
if(import.meta.url==='file://'+process.argv[1]){
 const args=process.argv.slice(2);const arg=(key)=>args.includes(key)?args[args.indexOf(key)+1]:null;
 run({port:Number(arg('--port')||process.env.PORT||3000),host:arg('--host')||'0.0.0.0'});
}
