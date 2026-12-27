'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const json=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
const workflow=json('n8n/workflows/reservoir-sensor-reading.json');
const nodes=Object.fromEntries(workflow.nodes.map(node=>[node.name,node]));
const run=(name,input,requested)=>new Function('$input','$',nodes[name].parameters.jsCode)(
  {first:()=>({json:input}),all:()=>[{json:input}]},
  ()=>({first:()=>({json:{sensor:requested}})})
);
assert.equal(workflow.active,false);
assert.equal(nodes['Sensor webhook'].parameters.httpMethod,'POST');
assert.equal(nodes['Sensor webhook'].parameters.responseMode,'responseNode');
assert.equal(nodes['Return reading'].parameters.respondWith,'json');
const request=json('n8n/examples/request.json');
const validated=run('Validate sensor name',{body:request});
assert.equal(validated[0].json.sensor,request.sensor);
assert.throws(()=>run('Validate sensor name',{body:{}}));
const reading={...json('n8n/examples/response.json')};
delete reading.timestamp;
assert.equal(run('Format reading',reading,request.sensor)[0].json.value,reading.value);
assert.equal(run('Format reading',{sensor:request.sensor,value:false},request.sensor)[0].json.value,false);
assert.equal(run('Format reading',{sensor:request.sensor,value:0},request.sensor)[0].json.value,0);
assert.throws(()=>run('Format reading',{sensor:'Other',value:1},request.sensor));
assert.throws(()=>run('Format reading',{sensor:request.sensor,value:null},request.sensor));
assert.ok(nodes['Read sensor source'].parameters.url.endsWith('.invalid/readings'));
console.log('n8n workflow structure and reading conversion passed.');
