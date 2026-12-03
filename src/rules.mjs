import schemas from './rule-schemas.json' with {type:'json'};
export {schemas};
export function validateRule(input, sources) {
  const errors=[];
  const schema=schemas.find(s=>s.type===Number(input.type));
  if(!schema) return {errors:['Unknown rule type.']};
  const source=sources.find(s=>s.id===Number(input.dataSourceId));
  if(!source)errors.push('Select a data source.');
  if(schema.slug==='slippage-asymmetry'&&source?.platform!=='MT5')errors.push('Slippage Asymmetry requires MT5.');
  if(typeof input.name!=='string'||!input.name.trim()||input.name.length>200)errors.push('Rule name is required (maximum 200 characters).');
  const params={};
  for(const f of schema.fields){
    let v=input.params?.[f.key];
    if(v===undefined)v=f.default;
    if(f.type==='stringList'&&typeof v==='string')v=v.split(',').map(x=>x.trim()).filter(Boolean);
    if(v===null||v===undefined||v===''){
      if(f.required&&['int','number','enum','enumMulti'].includes(f.type))errors.push(`${f.labelEn} is required.`);
      params[f.key]=v;continue;
    }
    if(['int','number'].includes(f.type)){
      if(typeof v!=='number'||!Number.isFinite(v)||(f.type==='int'&&!Number.isInteger(v)))errors.push(`${f.labelEn} must be a valid ${f.type==='int'?'integer':'number'}.`);
      else if(f.min!==null&&v<f.min)errors.push(`${f.labelEn} must be >= ${f.min}.`);
      else if(f.max!==null&&v>f.max)errors.push(`${f.labelEn} must be <= ${f.max}.`);
    }
    if(f.type==='bool'&&typeof v!=='boolean')errors.push(`${f.labelEn} must be boolean.`);
    if(f.type==='enum'&&!f.options.some(o=>o.value===v))errors.push(`${f.labelEn}: invalid option.`);
    if(f.type==='enumMulti'&&(!Array.isArray(v)||v.some(x=>!f.options.some(o=>o.value===x))||(f.required&&!v.length)))errors.push(`${f.labelEn}: select valid options.`);
    if(f.type==='string'&&typeof v!=='string')errors.push(`${f.labelEn} must be text.`);
    if(f.type==='stringList'&&(!Array.isArray(v)||v.some(x=>typeof x!=='string')))errors.push(`${f.labelEn} must be a list of strings.`);
    params[f.key]=v;
  }
  if(schema.slug==='synthetic-arbitrage'){
    const sets=params.symbolSets;
    if(!Array.isArray(sets)||!sets.length||sets.some(s=>{const parts=String(s).split('+').map(x=>x.trim());return parts.length<Math.max(3,params.minSymbols||3)||parts.some(x=>!x||/[*?]/.test(x))||new Set(parts.map(x=>x.toUpperCase())).size!==parts.length;}))errors.push('Symbol Sets: each set needs at least Min Symbols different symbols joined with +; empty items and wildcards are not allowed.');
  }
  if(params.lotMax!=null&&params.lotMax!==0&&params.lotMax<params.lotThreshold)errors.push('Maximum lots must not be below minimum lots.');
  const scopes={};
  for(const key of ['scopeGroups','scopeSymbols','scopeLogins','scopeCurrencies']){
    const v=input[key]??[];
    if(!Array.isArray(v)||v.length>2000||v.some(x=>typeof x!=='string'||x.length>256))errors.push(`${key}: invalid scope.`);
    else scopes[key]=[...new Set(v.map(x=>x.trim()).filter(Boolean))];
  }
  for(const key of ['reportIntervalSec','maxRemindCount'])if(!Number.isInteger(input[key])||input[key]<0)errors.push(`${key} must be a nonnegative integer.`);
  if(!['low','medium','high','critical'].includes(input.priority??'medium'))errors.push('Invalid priority.');
  return {errors,value:{type:schema.type,slug:schema.slug,name:input.name?.trim(),dataSourceId:source?.id,dataSourceName:source?.name,platform:source?.platform,params,...scopes,reportIntervalSec:input.reportIntervalSec,maxRemindCount:input.maxRemindCount,resetOnValueChange:Boolean(input.resetOnValueChange),priority:input.priority??'medium',ruleTypeNameEn:schema.nameEn,ruleTypeNameZh:schema.nameZh}};
}
export function meaning(row,language='en'){
  const schema=schemas.find(s=>s.type===row.type);
  return (schema?.[language==='zh'?'meaningTemplateZh':'meaningTemplateEn']||'').replace(/\{([^}]+)\}/g,(_,k)=>{
    const v=row.params?.[k]??row[k];return Array.isArray(v)?v.join(', '):v===true?(language==='zh'?'是':'yes'):v===false?(language==='zh'?'否':'no'):String(v??'—');
  });
}
