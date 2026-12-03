const round=(n,d=2)=>Number(n.toFixed(d));
const tokens=s=>String(s||'').split(/[,，]/).map(x=>x.trim()).filter(Boolean);
const mask=(value,pattern)=>new RegExp('^'+pattern.replace(/[.+^${}()|[\]\\]/g,'\\$&').replaceAll('*','.*').replaceAll('?','.')+'$','i').test(value);
export const coreSymbol=(symbol,suffixes=['r','m','n','j','b'])=>{const parts=String(symbol).split('.');return parts.length>1&&suffixes.includes(parts.at(-1).toLowerCase())?parts.slice(0,-1).join('.'):symbol;};
// These are the frozen demonstration dataset's group classifications. Live routing
// must use the configured group rules, not infer routing from account exceptions.
export const demoGroupBook=group=>/\\A$/i.test(group)?'a':/\\(?:H|VIP)$/i.test(group)?'hybrid':'b';
export function queryOpenReport(base,params){
 const get=k=>params.get(k)||'';const includes=(v,q)=>String(v??'').toLowerCase().includes(q.toLowerCase());
 let rows=base.positions.filter(r=>{
  if(get('server')&&r.server!==get('server'))return false;
  if(get('group')&&!mask(r.group,get('group')))return false;
  if(get('groups')&&!tokens(get('groups')).includes(r.group))return false;
  if(get('book')&&demoGroupBook(r.group)!==get('book'))return false;
  if(get('direction')&&!includes(r.direction,get('direction')))return false;
  if(get('name')&&!includes(r.name,get('name')))return false;
  if(get('currency')&&!tokens(get('currency').toUpperCase()).includes(r.currency.toUpperCase()))return false;
  if(get('symbol')&&!tokens(get('symbol')).some(p=>/[*?]/.test(p)?mask(r.symbol,p):includes(r.symbol,p)))return false;
  if(get('login')&&!tokens(get('login')).includes(String(r.login)))return false;
  if(get('comment')&&!tokens(get('comment')).some(p=>includes(r.comment,p)))return false;
  if(get('commentNot')&&tokens(get('commentNot')).some(p=>includes(r.comment,p)))return false;
  if(get('openFrom')&&r.openTimeUtc.slice(0,get('openFrom').length)<get('openFrom'))return false;
  if(get('openTo')&&r.openTimeUtc.slice(0,get('openTo').length)>get('openTo'))return false;
  return true;
 });
 const filtered=rows.length!==base.positions.length;
 let bySymbol=base.bySymbol,byAccount=base.byAccount;
 if(filtered){
  const symbolMap=new Map(),accountMap=new Map();const metadata=new Map(base.byAccount.map(r=>[`${r.symbol}|${r.server}|${r.login}`,r]));
  for(const r of rows){
   const symbol=r.symbol;const buy=r.direction.toLowerCase()==='buy';const s=symbolMap.get(symbol)||{symbol,positions:0,buyVolume:0,buyValue:0,sellVolume:0,sellValue:0,profitUsd:0};s.positions++;s[buy?'buyVolume':'sellVolume']+=r.volume;s[buy?'buyValue':'sellValue']+=r.volume*r.priceOpen;s.profitUsd+=r.profitUsd;symbolMap.set(symbol,s);
   const key=`${symbol}|${r.server}|${r.login}`;const a=accountMap.get(key)||{symbol,server:r.server,login:r.login,name:r.name,group:r.group,longLots:0,shortLots:0,netLots:0,floating:0,floatingUsd:0,currency:r.currency,fractionA:metadata.get(key)?.fractionA??0};a[buy?'longLots':'shortLots']+=r.volume;a.floating+=r.profit;a.floatingUsd+=r.profitUsd;accountMap.set(key,a);
  }
  bySymbol=[...symbolMap.values()].map(s=>({symbol:s.symbol,positions:s.positions,buyVolume:round(s.buyVolume),buyAvgPrice:s.buyVolume?round(s.buyValue/s.buyVolume,5):0,sellVolume:round(s.sellVolume),sellAvgPrice:s.sellVolume?round(s.sellValue/s.sellVolume,5):0,netVolume:round(s.buyVolume-s.sellVolume),profitUsd:round(s.profitUsd)})).sort((a,b)=>Math.abs(b.profitUsd)-Math.abs(a.profitUsd));
  byAccount=[...accountMap.values()].map(a=>({...a,longLots:round(a.longLots),shortLots:round(a.shortLots),netLots:round(a.longLots-a.shortLots),floating:round(a.floating),floatingUsd:round(a.floatingUsd)})).sort((a,b)=>a.symbol.localeCompare(b.symbol)||Math.abs(b.netLots)-Math.abs(a.netLots)||Number(a.login)-Number(b.login));
 }
 const result={positions:rows,bySymbol,totalCount:rows.length,totalFloatingUsd:round(rows.reduce((s,r)=>s+r.profitUsd,0)),truncated:false,error:null,byAccount};
 const sort=get('sort')||'profitUsd',dir=get('dir')==='asc'?'asc':'desc';
 if(get('page')||get('pageSize')){
  const size=Math.min(2000,Math.max(1,Number(get('pageSize'))||1000)),pageCount=Math.max(1,Math.ceil(rows.length/size)),page=Math.min(pageCount,Math.max(1,Number(get('page'))||1));
  rows=[...rows].sort((a,b)=>{const av=a[sort],bv=b[sort];return (typeof av==='number'&&typeof bv==='number'?av-bv:String(av??'').localeCompare(String(bv??'')))*(dir==='asc'?1:-1);});
  result.positions=rows.slice((page-1)*size,page*size);result.paging={page,pageSize:size,totalRows:rows.length,pageCount,sort,dir};
 }
 return result;
}
