import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {queryOpenReport} from '../src/open-report.mjs';
import {openCsv} from '../src/open-csv.mjs';
const fixture=JSON.parse(fs.readFileSync(new URL('../reference/parity-baseline/responses.json',import.meta.url)))['/api/serving/open-positions?maxRows=5000000'].body;
test('both full CSV exports are byte-identical to the original downloads',()=>{
 for(const [account,file] of [[false,'open-all.csv'],[true,'open-by-account-all.csv']]){
  const source=fs.readFileSync(new URL('../reference/parity-baseline/'+file,import.meta.url),'utf8');
  assert.equal(openCsv(fixture,account),source,file);
 }
});
test('unfiltered open report preserves every source row and both aggregate collections',()=>{
 const result=queryOpenReport(fixture,new URLSearchParams());assert.deepEqual(result,fixture);assert.equal(result.totalCount,2591);
 const paged=queryOpenReport(fixture,new URLSearchParams('page=2&pageSize=200&sort=profitUsd&dir=desc'));assert.deepEqual(paged.positions,fixture.positions.slice(200,400));assert.equal(paged.paging.pageCount,13);
});
test('source-observed filters produce exact row counts and lot totals',()=>{
 const cases=[['groups=real%5CUSD%5CA',94,544.79],['book=a',200,867.17],['book=b',2099,9749.06],['book=hybrid',292,791.15],['server=MT5-Live-01&symbol=XAU&commentNot=copy,test',207,127.66]];
 for(const [query,count,lots] of cases){const result=queryOpenReport(fixture,new URLSearchParams(query));assert.equal(result.totalCount,count,query);assert.equal(Number(result.positions.reduce((s,r)=>s+r.volume,0).toFixed(2)),lots,query);}
 const empty=queryOpenReport(fixture,new URLSearchParams('login=999999999999999'));assert.equal(empty.totalCount,0);assert.equal(empty.totalFloatingUsd,0);assert.deepEqual(empty.bySymbol,[]);
 const selected=queryOpenReport(fixture,new URLSearchParams('server=MT5-Live-01&symbol=XAU&commentNot=copy,test'));assert.equal(selected.byAccount.length,199);assert.equal(Number(selected.byAccount.reduce((s,r)=>s+r.floatingUsd,0).toFixed(2)),3925.51);
});

test("A-book filtered exports preserve source values and equal-volume account ordering",()=>{
 const report=queryOpenReport(fixture,new URLSearchParams("book=a"));
 for(const [account,file] of [[false,"open-a-book.csv"],[true,"open-a-book-accounts.csv"]])assert.equal(openCsv(report,account),fs.readFileSync(new URL("../reference/parity-baseline/"+file,import.meta.url),"utf8"));
});
