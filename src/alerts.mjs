export function queryAlerts(rows,params){
 const get=k=>params.get(k)||'';
 const contains=(a,b)=>String(a??'').toLowerCase().includes(b.toLowerCase());
 const scoped=rows.filter(r=>{
  for(const key of ['product','dataSourceId','platform','priority','ruleType','ruleId','login','companyId'])if(get(key)&&String(r[key])!==get(key))return false;
  if(get('alertId')&&String(r.id)!==get('alertId'))return false;
  for(const key of ['symbol','ruleName'])if(get(key)&&!contains(r[key],get(key)))return false;
  const time=r.triggerTimeUtc?.replace('T',' ').slice(0,19)||'';
  if(get('from')&&time<get('from').replace('T',' '))return false;
  if(get('to')&&time>get('to').replace('T',' ')+ (get('to').length===16?':59':''))return false;
  return true;
 });
 const filtered=scoped.filter(r=>!get('status')||r.status===get('status'));
 const pageNum=Math.max(1,Number(get('pageNum'))||1),pageSize=Math.min(500,Math.max(1,Number(get('pageSize'))||20));
 // Badges apply every filter except status; switching tabs preserves this scope.
 return {rows:filtered.slice((pageNum-1)*pageSize,pageNum*pageSize),total:filtered.length,pageNum,pageSize,pendingCount:scoped.filter(r=>r.status==='pending').length,allCount:scoped.length,viewedCount:scoped.filter(r=>r.status==='viewed').length,handledCount:scoped.filter(r=>r.status==='handled').length};
}
