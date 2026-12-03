import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {schemas,validateRule} from '../src/rules.mjs';
const sources=[{id:1,name:'MT5',platform:'MT5'},{id:2,name:'MT4',platform:'MT4'}];
const fixture=s=>({type:s.type,dataSourceId:1,name:'test-'+s.slug,params:Object.fromEntries(s.fields.map(f=>[f.key,f.default])),scopeGroups:['test-only'],scopeSymbols:[],scopeLogins:['999999999999999'],scopeCurrencies:[],priority:'medium',...s.throttle});
test('all 34 rule schemas validate their valid forms; synthetic arbitrage requires a symbol set',()=>{
 for(const schema of schemas){const value=fixture(schema);if(schema.slug==='synthetic-arbitrage'){assert.ok(validateRule(value,sources).errors.length);value.params.symbolSets=['XAUUSD+XAUEUR+EURUSD'];}assert.deepEqual(validateRule(value,sources).errors,[],schema.slug);}
 const lots=fixture(schemas[0]);lots.params.lotThreshold=-1;assert.ok(validateRule(lots,sources).errors.length);lots.params.lotThreshold=10;lots.params.lotMax=5;assert.ok(validateRule(lots,sources).errors.length);
 const synth=fixture(schemas.find(s=>s.slug==='synthetic-arbitrage'));for(const set of ['A+A+B','A+B','A+*+B','A++B']){synth.params.symbolSets=[set];assert.ok(validateRule(synth,sources).errors.length,set);}
 const slippage=fixture(schemas.find(s=>s.slug==='slippage-asymmetry'));slippage.dataSourceId=2;assert.ok(validateRule(slippage,sources).errors.length);
});
test('local API protects configuration, persists rules and cleans cloned data',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'finctra-test-'));const password=randomBytes(20).toString('hex');
 const child=spawn(process.execPath,['server.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,PORT:'0',FINCTRA_DATA_DIR:dir,FINCTRA_USERNAME:'test@finctra.local',FINCTRA_PASSWORD:password},stdio:['ignore','pipe','pipe']});
 let cookie='';
 try{
  const base=await new Promise((resolve,reject)=>{let out='';const timer=setTimeout(()=>reject(Error('Server start timeout')),10000);child.once('exit',code=>{clearTimeout(timer);reject(Error('Server exited '+code));});child.stdout.on('data',chunk=>{out+=chunk;const m=out.match(/http:\/\/127\.0\.0\.1:\d+/);if(m){clearTimeout(timer);resolve(m[0]);}});});
  const call=async(path,method='GET',data)=>{const res=await fetch(base+path,{method,headers:{'Content-Type':'application/json',Cookie:cookie},body:data===undefined?undefined:JSON.stringify(data)});return {status:res.status,json:await res.json(),res};};
  assert.equal((await call('/api/rule/page')).status,401);
  const login=await call('/api/auth/login','POST',{email:'test@finctra.local',password});assert.equal(login.status,200);cookie=login.res.headers.get('set-cookie').split(';')[0];
  const baseline=(await call('/api/rule/page?pageSize=2000')).json.total;
  const created=await call('/api/rule','POST',fixture(schemas[0]));assert.equal(created.status,200);assert.equal(created.json.statusText,'Pending');assert.equal(created.json.appliedVersion,null);const id=created.json.id;
  assert.equal((await call('/api/rule/'+id,'PUT',{...created.json,dataSourceId:2})).status,400);
  const edited=await call('/api/rule/'+id,'PUT',{...created.json,params:{...created.json.params,lotThreshold:9}});assert.equal(edited.json.params.lotThreshold,9);assert.equal(edited.json.version,2);
  assert.equal((await call('/api/rule/'+id+'/disable','POST')).json.status,2);
  assert.equal((await call('/api/rule/'+id+'/enable','POST')).json.status,0);
  assert.equal((await call('/api/rule/'+id+'/clone','POST',{name:'wrong-platform',dataSourceId:2})).status,400);
  const clone=await call('/api/rule/'+id+'/clone','POST',{name:'clone',dataSourceId:1});assert.equal(clone.status,200);assert.notEqual(clone.json.id,id);assert.deepEqual(clone.json.scopeLogins,['999999999999999']);
  for(const row of [created.json,clone.json])assert.equal((await call('/api/rule/'+row.id,'DELETE')).status,200);
  assert.equal((await call('/api/rule/page?pageSize=2000')).json.total,baseline);
  const mapping=await call('/api/symbol-category','POST',{pattern:'AUDIT*',category:'audit',priority:1});assert.equal(mapping.status,200);assert.equal((await call('/api/symbol-category/resolve?symbol=auditabc')).json.category,'AUDIT');assert.equal((await call('/api/symbol-category/'+mapping.json.row.id,'DELETE')).status,200);
  const profile=await call('/api/hub/group-profiles','POST',{name:'Audit',groups:['test-only']});assert.equal(profile.status,200);assert.equal((await call('/api/hub/group-profiles')).json.rows.length,1);assert.equal((await call('/api/hub/group-profiles/'+profile.json.row.id,'DELETE')).status,200);
  assert.equal((await call('/api/auth/logout','POST')).status,200);assert.equal((await call('/api/rule/page')).status,401);
 }finally{child.kill();await new Promise(resolve=>child.once('exit',resolve));await rm(dir,{recursive:true,force:true});}
});
