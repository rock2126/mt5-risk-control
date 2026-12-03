const quote=value=>'"'+String(value??'').replaceAll('"','""')+'"';
export const openKeys=['server','login','name','group','country','ticket','direction','volume','symbol','openTimeUtc','priceOpen','priceSL','priceTP','priceCurrent','commission','fee','swap','profit','currency','comment'];
export const openHeaders=['Server','Account','Name','Group','Country','Ticket','Type','Lots','Symbol','Open Time','Open Price','S/L','T/P','Current Price','Commission','Fee','Swap','Floating P&L','Currency','Comment'];
export function openCsv(report,byAccount=false){
 if(byAccount){
  const headers=['Symbol','Server','Account','Name','Group','Long (lots)','Short (lots)','Net (lots)','Floating P&L','Floating P&L (USD)','Currency','A % (MAX upper bound per core symbol, shared by same-core variants)'];
  const keys=['symbol','server','login','name','group','longLots','shortLots','netLots','floating','floatingUsd','currency'];
  return '\ufeff'+[headers.map(quote).join(','),...report.byAccount.map(r=>[...keys.map(k=>r[k]),(r.fractionA*100).toFixed(2)].map(quote).join(','))].join('\r\n');
 }
 return '\ufeff'+[openHeaders.join(','),...report.positions.map(r=>openKeys.map(k=>quote(k==='openTimeUtc'?r[k].replace('T',' ').slice(0,19):r[k])).join(','))].join('\r\n');
}
