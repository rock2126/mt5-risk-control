import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {Mt5Sidecar} from './src/mt5.mjs';
import {validateRule,meaning,schemas} from './src/rules.mjs';
import reportData from './src/report-data.json' with {type:'json'};
import seedRules from './src/seed-rules.json' with {type:'json'};
import {queryOpenReport} from './src/open-report.mjs';
import {openCsv} from './src/open-csv.mjs';
import {queryAlerts} from './src/alerts.mjs';
const root=import.meta.dirname;
const snapshot={...JSON.parse(fs.readFileSync(path.join(root,'reference/api-snapshots.json'))),...JSON.parse(fs.readFileSync(path.join(root,'reference/browser-api.json'))),...JSON.parse(fs.readFileSync(path.join(root,'src/reference-contracts.json')))};
const canonical=s=>{const u=new URL(s,'http://localhost');u.searchParams.delete('_');u.searchParams.sort();return u.pathname+u.search;};
const exact=new Map(Object.entries(snapshot).map(([k,v])=>[canonical(k),v]));
const baselineFile=path.join(root,'reference/parity-baseline/responses.json');
const baseline=fs.existsSync(baselineFile)?JSON.parse(fs.readFileSync(baselineFile)):{};
const baselineExact=new Map(Object.entries(baseline).filter(([,v])=>v.status===200).map(([k,v])=>[canonical(k),v.body]));
const dataDir=process.env.FINCTRA_DATA_DIR||path.join(root,'data');
fs.mkdirSync(dataDir,{recursive:true});
const db=new DatabaseSync(path.join(dataDir,'finctra.sqlite'));
db.exec('CREATE TABLE IF NOT EXISTS rules(id INTEGER PRIMARY KEY, body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, createdAt TEXT, method TEXT, target TEXT);');
db.exec('CREATE TABLE IF NOT EXISTS state(key TEXT PRIMARY KEY, body TEXT NOT NULL);');
const getState=(key,fallback)=>{const row=db.prepare('SELECT body FROM state WHERE key=?').get(key);return row?JSON.parse(row.body):structuredClone(fallback);};
const putState=(key,value)=>db.prepare('INSERT OR REPLACE INTO state VALUES(?,?)').run(key,JSON.stringify(value));
const frozenAlertsFile=path.join(root,'reference/parity-baseline/alerts.json');
if(fs.existsSync(frozenAlertsFile)){
 const bytes=fs.readFileSync(frozenAlertsFile);const hash=crypto.createHash('sha256').update(bytes).digest('hex');
 if(getState('alertBaselineHash','')!==hash){
  const previous=new Map(getState('alerts',[]).map(r=>[r.id,r]));
  const merged=JSON.parse(bytes).map(row=>db.prepare('SELECT 1 FROM audit WHERE target=? LIMIT 1').get('/api/alert/'+row.id+'/status')?(previous.get(row.id)||row):row);
  putState('alerts',merged);putState('alertBaselineHash',hash);
 }
}
if(!getState('ruleSeedV2',false)){
 for(const row of seedRules)db.prepare('INSERT OR IGNORE INTO rules VALUES(?,?)').run(row.id,JSON.stringify(row));
 putState('ruleSeedV2',true);
}
const frozenRulesFile=path.join(root,'reference/parity-baseline/rules.json');
if(fs.existsSync(frozenRulesFile)){
 const frozenBytes=fs.readFileSync(frozenRulesFile);const hash=crypto.createHash('sha256').update(frozenBytes).digest('hex');
 if(getState('ruleBaselineHash','')!==hash){
  for(const row of JSON.parse(frozenBytes)){
   const touched=db.prepare('SELECT 1 FROM audit WHERE target=? OR target LIKE ? LIMIT 1').get('/api/rule/'+row.id,'/api/rule/'+row.id+'/%');
   if(!touched)db.prepare('INSERT OR REPLACE INTO rules VALUES(?,?)').run(row.id,JSON.stringify(row));
  }
  putState('ruleBaselineHash',hash);
 }
}
const sessions=new Map();const localToken=crypto.randomBytes(24).toString('hex');
const sources=snapshot['/api/data-source/options'].rows;
const allRules=()=>db.prepare('SELECT body FROM rules ORDER BY id DESC').all().map(x=>JSON.parse(x.body));
const saveRule=row=>db.prepare('INSERT OR REPLACE INTO rules VALUES(?,?)').run(row.id,JSON.stringify(row));
const audit=(method,target)=>db.prepare('INSERT INTO audit(createdAt,method,target) VALUES(?,?,?)').run(new Date().toISOString(),method,target);
const mt5=new Mt5Sidecar(process.env.MT5_SIDECAR_URL,(process.env.FINCTRA_MT5_LOGINS||'').split(',').filter(Boolean));
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Finctra-Data-Mode':'reference-snapshot'});res.end(JSON.stringify(data));};
const body=async req=>{let s='';for await(const c of req){s+=c;if(s.length>1048576)throw Object.assign(new Error('Request too large'),{status:413});}return s?JSON.parse(s):{};};
function paged(rows, u){let result=rows;for(const key of ['type','ruleType','dataSourceId','status','platform','login','symbol']){const val=u.searchParams.get(key);if(val)result=result.filter(r=>String(r[key==='ruleType'?'type':key]??r[key])===val);}const q=u.searchParams.get('keyword')||u.searchParams.get('q')||u.searchParams.get('search');if(q)result=result.filter(r=>JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));const total=result.length,size=Math.min(2000,Math.max(1,Number(u.searchParams.get('pageSize'))||200)),page=Math.max(1,Number(u.searchParams.get('pageNum'))||1);return {rows:result.slice((page-1)*size,page*size),total,pageNum:page,pageSize:size};}
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost');const p=u.pathname;
 const cookie=(req.headers.cookie||'').match(/(?:^|; )finctra_session=([^;]+)/)?.[1];
 const authenticated=sessions.has(cookie);
 if(p==='/api/auth/login'&&req.method==='POST'){
  const input=await body(req);const expected=process.env.FINCTRA_PASSWORD||localToken;
  const valid=String(input.password||'');
  if(Buffer.byteLength(valid)!==Buffer.byteLength(expected)||!crypto.timingSafeEqual(Buffer.from(valid),Buffer.from(expected))||input.email!==(process.env.FINCTRA_USERNAME||'admin@finctra.local'))return json(res,401,{message:'Incorrect email or password.'});
  const token=crypto.randomBytes(32).toString('hex');sessions.set(token,Date.now());res.setHeader('Set-Cookie',`finctra_session=${token}; HttpOnly; SameSite=Strict; Path=/`);return json(res,200,{ok:true});
 }
 if(p.startsWith('/api/')&&!authenticated)return json(res,401,{message:'Login required'});
 if(p==='/api/auth/logout'){sessions.delete(cookie);res.setHeader('Set-Cookie','finctra_session=; Max-Age=0; Path=/');return json(res,200,{ok:true});}
 if(req.method!=='GET'&&req.headers.origin&&!new Set([`http://${req.headers.host}`,'http://127.0.0.1:5173','http://localhost:5173']).has(req.headers.origin))return json(res,403,{message:'Origin rejected'});
 if(p==='/api/auth/info')return json(res,200,{...snapshot[p],local:true});
 if(p==='/api/local/status')return json(res,200,{mode:'reference-snapshot',mt5Configured:!!process.env.MT5_SIDECAR_URL,engine:'not-implemented',baselineCapturedAt:baseline['/api/serving/risk']?.capturedAt??null});
 if(p==='/api/alert/stream'){
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'});res.write(': connected\n\n');
  const heartbeat=setInterval(()=>res.write(': heartbeat\n\n'),15000);req.on('close',()=>clearInterval(heartbeat));return;
 }
 if(p.startsWith('/api/local/report/')){const report=reportData[p.split('/').at(-1)];return json(res,report?200:404,report?{...report,mode:'reference-snapshot'}:{message:'Report not found'});}
 if(p==='/api/local/mt5/health')return json(res,200,await mt5.health());
 if(p==='/api/local/mt5/symbols')return json(res,200,await mt5.symbols());
 if(p==='/api/local/mt5/query'&&req.method==='POST')return json(res,200,await mt5.query(await body(req)));
 if(p==='/api/serving/open-positions'){
  const full=baselineExact.get('/api/serving/open-positions?maxRows=5000000')||reportData['hub-open'].data;
  if(u.searchParams.has('export')){
   const params=new URLSearchParams(u.searchParams);params.delete('page');params.delete('pageSize');
   const report=queryOpenReport(full,params);const account=params.get('export')==='account';
   res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="open-${account?'by-account':'positions'}-${account?report.byAccount.length:report.totalCount}rows.csv"`});return res.end(openCsv(report,account));
  }
  return json(res,200,queryOpenReport(full,u.searchParams));
 }
 if(p==='/api/symbol-category/list')return json(res,200,{...snapshot[p],rows:getState('mappings',snapshot[p].rows)});
 if(p==='/api/symbol-category/resolve'){
  const symbol=u.searchParams.get('symbol')||'';const mappings=getState('mappings',snapshot['/api/symbol-category/list'].rows);
  const match=mappings.sort((a,b)=>a.priority-b.priority||a.id-b.id).find(r=>new RegExp('^'+r.pattern.replace(/[.+^${}()|[\]\\]/g,'\\$&').replaceAll('*','.*').replaceAll('?','.')+'$','i').test(symbol));
  return json(res,200,{symbol,category:match?.category??null,matchedRule:match??null,matched:Boolean(match)});
 }
 const mapping=p.match(/^\/api\/symbol-category(?:\/(\d+))?$/);
 const profile=p.match(/^\/api\/hub\/group-profiles(?:\/(\d+))?$/);
 if((mapping||profile)&&['GET','POST','PUT','DELETE'].includes(req.method)){
  const kind=mapping?'mappings':'profiles';const match=mapping||profile;const rows=getState(kind,mapping?snapshot['/api/symbol-category/list'].rows:[]);let id=Number(match[1]);
  if(req.method==='GET')return json(res,200,{rows,limits:{maxProfiles:50,maxNameChars:64,maxGroups:2000,maxGroupChars:128}});
  const input=await body(req);const previous=rows.find(r=>r.id===id);if(id&&!previous)return json(res,404,{message:'Record not found'});
  if(req.method==='DELETE'){putState(kind,rows.filter(r=>r.id!==id));audit(req.method,p);return json(res,200,{ok:true});}
  let value;
  if(mapping){if(typeof input.pattern!=='string'||!input.pattern.trim()||input.pattern.length>64||typeof input.category!=='string'||!input.category.trim()||input.category.length>64||!Number.isInteger(input.priority))return json(res,400,{message:'Pattern, category and an integer priority are required.'});value={pattern:input.pattern.trim(),category:input.category.trim().toUpperCase(),priority:input.priority};}
  else{if(typeof input.name!=='string'||!input.name.trim()||input.name.length>64||!Array.isArray(input.groups)||input.groups.length>2000||input.groups.some(g=>typeof g!=='string'||g.length>128))return json(res,400,{message:'A profile name and valid groups are required.'});if(!id&&rows.length>=50)return json(res,400,{message:'Maximum 50 profiles.'});value={name:input.name.trim(),groups:[...new Set(input.groups)]};}
  if(!id)id=Math.max(0,...rows.map(r=>r.id))+1;const now=new Date().toISOString();const row={...previous,...value,id,createdAt:previous?.createdAt||now,updatedAt:now};putState(kind,[...rows.filter(r=>r.id!==id),row]);audit(req.method,p);return json(res,200,{row});
 }
 if(p==='/api/alert/page'){
  return json(res,200,queryAlerts(getState('alerts',snapshot['/api/alert/page'].rows),u.searchParams));
 }
 const alertStatus=p.match(/^\/api\/alert\/(\d+)\/status$/);
 if(alertStatus&&req.method==='POST'){const input=await body(req);if(!['pending','viewed','handled','ignored'].includes(input.status))return json(res,400,{message:'Invalid alert status'});const rows=getState('alerts',snapshot['/api/alert/page'].rows);const row=rows.find(r=>r.id===Number(alertStatus[1]));if(!row)return json(res,404,{message:'Alert not found'});Object.assign(row,{status:input.status,note:input.note||null,handledAt:new Date().toISOString(),handledByName:'Finctra'});putState('alerts',rows);audit(req.method,p);return json(res,200,row);}
 if(p==='/api/rule/schemas')return json(res,200,schemas);
 if(p==='/api/rule/page'){const rows=allRules();return json(res,200,{...paged(rows,u),countByType:Object.fromEntries(schemas.map(s=>[s.type,rows.filter(r=>r.type===s.type).length]))});}
 const rule=p.match(/^\/api\/rule(?:\/(\d+))?(?:\/(status|enable|disable|clone))?$/);
 if(rule&&['POST','PUT','PATCH','DELETE'].includes(req.method)){
  const input=await body(req);let id=Number(rule[1]||input.id);let old=id?db.prepare('SELECT body FROM rules WHERE id=?').get(id):null;
  if(req.method==='DELETE'){if(!old)return json(res,404,{message:'Rule not found'});db.prepare('DELETE FROM rules WHERE id=?').run(id);audit(req.method,p);return json(res,200,{ok:true,id});}
  if(id&&!old)return json(res,404,{message:'Rule not found'});
  let previous=old?JSON.parse(old.body):{};
  if(rule[2]==='clone'){
   const target=sources.find(s=>s.id===Number(input.dataSourceId));
   if(!target||target.platform!==previous.platform)return json(res,400,{message:'Clone target must use the same MT platform.'});
   Object.assign(input,{...previous,...input,id:undefined});id=0;previous={};
  }else if(old&&input.dataSourceId!==undefined&&Number(input.dataSourceId)!==previous.dataSourceId)return json(res,400,{message:'An existing rule cannot change data source. Use Clone.'});
  const check=validateRule({...previous,...input},sources);if(check.errors.length)return json(res,400,{error:'invalid',errors:check.errors});
  if(!id)id=Number(db.prepare('SELECT COALESCE(MAX(id),0)+1 n FROM rules').get().n);
  const now=new Date().toISOString();const disabled=rule[2]==='disable'||(previous.status===2&&rule[2]!=='enable');
  const row={...previous,...check.value,id,companyId:1,version:(previous.version||0)+1,status:disabled?2:0,statusText:disabled?'Disabled':'Pending',appliedVersion:null,appliedAt:null,applyError:null,localEngineState:'not-connected',triggerCount:previous.triggerCount||0,createdAt:previous.createdAt||now,updatedAt:now};
  row.meaningEn=meaning(row,'en');row.meaningZh=meaning(row,'zh');saveRule(row);audit(req.method,p);return json(res,200,row);
 }
 if(p.startsWith('/api/')){
  if(req.method!=='GET')return json(res,501,{message:'This operation is not implemented in the local reference build.'});
  let data=baselineExact.get(canonical(req.url))??exact.get(canonical(req.url))??snapshot[p];
  if(data===undefined){const hit=Object.entries(snapshot).find(([k,v])=>k.split('?')[0]===p&&!v?.error);data=hit?.[1];}
  if(data===undefined)return json(res,501,{message:'Reference response unavailable for this request.',path:p});
  return json(res,data.error==='forbidden'?403:200,data);
 }
 const built=fs.existsSync(path.join(root,'web/dist/index.html'));
 const staticRoot=built&&!p.startsWith('/img/')?path.join(root,'web/dist'):path.join(root,'public');
 const requested=(p==='/'||p==='/index.html')?(built?'index.html':authenticated?'index.html':'login.html'):decodeURIComponent(p).replace(/^\/+/, '');
 const file=path.resolve(staticRoot,requested);if(!file.startsWith(staticRoot+path.sep))return json(res,403,{message:'Forbidden'});
 if(!fs.existsSync(file)||!fs.statSync(file).isFile())return json(res,404,{message:'Not found'});
 const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png'}[path.extname(file)]||'application/octet-stream';
 res.writeHead(200,{'Content-Type':mime,'X-Content-Type-Options':'nosniff'});fs.createReadStream(file).pipe(res);
 }catch(error){json(res,error.status||500,{message:error.message});}});
server.listen(Number(process.env.PORT??4173),'127.0.0.1',()=>{console.log('Finctra local: http://127.0.0.1:'+server.address().port);console.log('Data: captured demo snapshots. Live risk engine not implemented.');if(!process.env.FINCTRA_PASSWORD)console.log('Temporary local login: admin@finctra.local / '+localToken);});
