import {sql} from './store.mjs';
import {Fault,demand} from './records.mjs';
import {now} from './engine.mjs';
const encSecret=new TextEncoder(),decSecret=new TextDecoder();
const toHex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const fromHex=s=>Uint8Array.from(s.match(/.{2}/g)||[],v=>parseInt(v,16));
const available=e=>/^[a-f0-9]{64}$/i.test(e.CF_SECRET_KEY||'');
async function master(e){
 demand(available(e),'Secure key storage is not configured on this server. Contact the administrator.',503);
 return crypto.subtle.importKey('raw',fromHex(e.CF_SECRET_KEY),{name:'AES-GCM'},false,['encrypt','decrypt']);
}
const aad=wid=>encSecret.encode('carbonflow:openai:v1:'+wid);
export async function hasWorkspaceKey(e,wid){
 if(!available(e))return false;
 return Boolean(await sql(e,'SELECT workspace_id FROM workspace_secrets WHERE workspace_id=?',wid).first());
}
export async function saveWorkspaceKey(e,wid,value){
 const key=await master(e), iv=crypto.getRandomValues(new Uint8Array(12));
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(wid)},key,encSecret.encode(value));
 await sql(e,'INSERT INTO workspace_secrets (workspace_id,cipher,nonce,updated) VALUES (?,?,?,?) ON CONFLICT(workspace_id) DO UPDATE SET cipher=excluded.cipher,nonce=excluded.nonce,updated=excluded.updated',wid,toHex(data),toHex(iv),now()).run();
}
export async function readWorkspaceKey(e,wid){
 if(!available(e))return null;
 const row=await sql(e,'SELECT cipher,nonce FROM workspace_secrets WHERE workspace_id=?',wid).first();
 if(!row)return null;
 try{return decSecret.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:fromHex(row.nonce),additionalData:aad(wid)},await master(e),fromHex(row.cipher)));}
 catch{throw new Fault('The stored API key cannot be decrypted. Remove it and save a replacement.',409);}
}
export async function removeWorkspaceKey(e,wid){await sql(e,'DELETE FROM workspace_secrets WHERE workspace_id=?',wid).run();}
export function keyStorageAvailable(e){return available(e);}
