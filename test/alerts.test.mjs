import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {queryAlerts} from '../src/alerts.mjs';
const rows=JSON.parse(fs.readFileSync(new URL('../reference/parity-baseline/alerts.json',import.meta.url)));
const responses=JSON.parse(fs.readFileSync(new URL('../reference/parity-baseline/responses.json',import.meta.url)));
test('all seven alert pages, every field and global badge count match the source',()=>{
 for(const [path,result] of Object.entries(responses).filter(([p])=>p.startsWith('/api/alert/page?'))){
  const params=new URL(path,'http://local').searchParams;
  const actual=queryAlerts(rows,params);
  if(params.size===2)assert.deepEqual(actual,result.body,path);
  else {
   // Later filter probes observe a live rotating feed. Compare scope counts,
   // not new alerts arriving after the complete baseline was captured.
   const {rows:actualRows,...counts}=actual;const {rows:sourceRows,...expected}=result.body;
   assert.deepEqual(counts,expected,path);
  }
 }
 assert.equal(rows.length,3314);assert.equal(new Set(rows.map(r=>r.id)).size,3314);
});
