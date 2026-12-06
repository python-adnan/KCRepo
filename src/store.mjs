import {empty,seed,uid,now,audit} from './engine.mjs';
import {Fault,demand,str} from './records.mjs';
const enc=new TextEncoder();
const hex=(bytes)=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
export const random=(n=32)=>hex(crypto.getRandomValues(new Uint8Array(n)));
export const hash=async(v)=>hex(await crypto.subtle.digest('SHA-256',typeof v==='string'?enc.encode(v):v));
export const sql=(e,q,...args)=>e.DB.prepare(q).bind(...args);
export const eq=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let result=0;for(let i=0;i<a.length;i++)result|=a.charCodeAt(i)^b.charCodeAt(i);return result===0;};
const days=86400000;
export async function limit(e,key,max,window) {
  const timestamp=Date.now(), bucket=Math.floor(timestamp/window), id=await hash(key+':'+bucket);
  const row=await sql(e,'INSERT INTO limits (key, count, expiry) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count',id,(bucket+1)*window).first();
  if(row.count>max)throw new Fault('Too many requests. Wait before trying again.',429);
  if(crypto.getRandomValues(new Uint8Array(1))[0]<5)await sql(e,'DELETE FROM limits WHERE expiry<?',timestamp).run();
}
export function validEmail(s){const v=str(s,254).toLowerCase();demand(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),'Enter a valid email address.');return v;}
export async function password(v,salt=random(18),iterations=600000){
  if(typeof v!=='string'||v.length<12||v.length>128)throw new Fault('Password must be 12–128 characters.');
  const p=await crypto.subtle.importKey('raw',enc.encode(v),'PBKDF2',false,['deriveBits']);
  const bytes=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations,hash:'SHA-256'},p,256);
  return salt+':'+hex(bytes);
}
export async function makeWorkspace(e,id,kind,label){
  const data=kind==='demo'?seed():empty();
  if(kind!=='demo')audit(data,'Workspace created',label,'Workspace owner');
  await sql(e,'INSERT OR IGNORE INTO workspaces (id,label,kind,data,created) VALUES (?,?,?,?,?)',id,label,kind,JSON.stringify(data),now()).run();
  return id;
}
export async function getWorkspace(e,id){
  const r=await sql(e,'SELECT id,label,kind,data,rev FROM workspaces WHERE id=?',id).first();
  demand(r,'Workspace not found.',404);return {...r,data:JSON.parse(r.data)};
}
export async function mutate(e,id,cb){
  for(let i=0;i<6;i++){
    const r=await getWorkspace(e,id);const output=await cb(r.data,r);
    const serialized=JSON.stringify(r.data);
    demand(serialized.length<=650000,'Workspace record capacity reached.',409);
    const changed=await sql(e,'UPDATE workspaces SET data=?,label=?,rev=rev+1 WHERE id=? AND rev=?',serialized,r.label,id,r.rev).run();
    if(changed.meta.changes===1)return {data:r.data,output};
  }
  throw new Fault('Another change was saved at the same time. Please try again.',409);
}
export function cookie(req,key){return (req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(key+'='))?.slice(key.length+1)||'';}
export function sessionCookie(req,value,max=604800){return 'cf_session='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+max+(new URL(req.url).protocol==='https:'?'; Secure':'');}
export async function freshSession(e,req,wid,account=null){
  const value=random(), expires=Date.now()+(account?7:1)*days;
  await sql(e,'INSERT INTO sessions (hash,workspace_id,account_id,expires,created) VALUES (?,?,?,?,?)',await hash(value),wid,account,expires,now()).run();
  return sessionCookie(req,value,account?604800:86400);
}
export async function auth(e,req){
  if(!e.LOCAL_MODE&&!['demo','password','signedout'].includes(cookie(req,'cf_mode'))){
    const id=req.headers.get('oai-authenticated-user-id');
    if(id&&id.length<200){
      const wid='site:'+await hash(id), email=req.headers.get('oai-authenticated-user-email')||'';
      return {wid,kind:'site',email,actor:email||'Workspace owner'};
    }
  }
  const v=cookie(req,'cf_session');
  if(!/^[a-f0-9]{64}$/.test(v))return null;
  const r=await sql(e,'SELECT sessions.workspace_id,sessions.account_id,accounts.email FROM sessions LEFT JOIN accounts ON accounts.id=sessions.account_id WHERE hash=? AND expires>?',await hash(v),Date.now()).first();
  if(r?.account_id&&!e.LOCAL_MODE&&(!e.CF_LOGIN_VERIFIER||r.email!==e.CF_LOGIN_EMAIL))return null;
  return r?{wid:r.workspace_id,kind:r.account_id?'local':'demo',email:r.email||'',actor:r.email||'Demo owner'}:null;
}
