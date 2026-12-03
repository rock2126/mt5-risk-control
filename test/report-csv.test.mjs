import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {riskCsv,alertCsv} from '../web/src/data/reportCsv.ts';
const source=JSON.parse(fs.readFileSync(new URL('../reference/parity-baseline/responses.json',import.meta.url)));
test('risk export matches both original CSV sections byte for byte',()=>{
 const csv=riskCsv(source['/api/serving/risk'].body.exposure,source['/api/serving/lp-breakdown'].body.rows);
 assert.equal(csv,fs.readFileSync(new URL('../reference/live-audit/risk-exposure-lp.csv',import.meta.url),'utf8'));
});
test('alert CSV reproduces original fields, dates, case and formula escaping',()=>{
 const rows=JSON.parse(fs.readFileSync(new URL('../reference/parity-baseline/alerts.json',import.meta.url)));
 const expected=fs.readFileSync(new URL('../reference/parity-baseline/alerts-export.csv',import.meta.url),'utf8').split('\r\n');
 const actual=new Map(alertCsv(rows).split('\r\n').slice(1).map(line=>[line.split(',')[0],line]));
 assert.equal(alertCsv([]),expected[0]);let compared=0;
 for(const line of expected.slice(1)){const id=line.split(',')[0];if(actual.has(id)){assert.equal(actual.get(id),line,id);compared++;}}
 assert.ok(compared>2800,`Expected over 2800 overlapping frozen/live rows, got ${compared}`);
});
