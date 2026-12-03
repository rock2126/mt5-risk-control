import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {Mt5Sidecar} from '../src/mt5.mjs';
test('MT5 rejects unapproved accounts and write operations before sending a request',()=>{
 const mt5=new Mt5Sidecar('http://127.0.0.1:1',['100']);
 assert.throws(()=>mt5.query({operation:'ACCOUNT',login:'101'}),{status:403});
 assert.throws(()=>mt5.query({operation:'TRADE',login:'100'}),{status:400});
 assert.throws(()=>mt5.query({operation:'DEALS',login:'100',fromSeconds:20,toSeconds:10}),{status:400});
});
test('MT5 uses the existing flat Manager read protocol and preserves decimal strings',async()=>{
 let observed;
 const server=http.createServer(async(req,res)=>{let raw='';for await(const c of req)raw+=c;observed={path:req.url,body:JSON.parse(raw)};res.setHeader('Content-Type','application/json');res.end(JSON.stringify({data:{Balance:'123.456789'}}));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{const mt5=new Mt5Sidecar(`http://127.0.0.1:${server.address().port}`,['100']);const result=await mt5.query({operation:'ACCOUNT',login:'100'});assert.deepEqual(observed,{path:'/api/v1/manager/queries',body:{operation:'ACCOUNT',login:'100'}});assert.equal(result.data.Balance,'123.456789');}finally{await new Promise(r=>server.close(r));}
});
