import fs from 'node:fs';
const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
const workflow={
  name:'Reservoir sensor reading',
  active:false,
  nodes:[
    {
      id:'c358166e-e973-4da4-84fb-3e51b032ff01',
      name:'Sensor webhook',type:'n8n-nodes-base.webhook',typeVersion:2,
      position:[240,300],webhookId:'44e6961e-5ad0-4ee6-9a2b-7649e91b2501',
      parameters:{httpMethod:'POST',path:'reservoir-sensor',responseMode:'responseNode',options:{}}
    },
    {
      id:'c358166e-e973-4da4-84fb-3e51b032ff02',
      name:'Validate sensor name',type:'n8n-nodes-base.code',typeVersion:2,
      position:[480,300],
      parameters:{mode:'runOnceForAllItems',jsCode:read('n8n/code/validate-request.js')}
    },
    {
      id:'c358166e-e973-4da4-84fb-3e51b032ff03',
      name:'Read sensor source',type:'n8n-nodes-base.httpRequest',typeVersion:4.2,
      position:[720,300],
      parameters:{
        method:'GET',url:'https://sensor-source.example.invalid/readings',
        sendQuery:true,queryParameters:{parameters:[{name:'sensor',value:'={{ $json.sensor }}'}]},
        options:{}
      }
    },
    {
      id:'c358166e-e973-4da4-84fb-3e51b032ff04',
      name:'Format reading',type:'n8n-nodes-base.code',typeVersion:2,
      position:[960,300],
      parameters:{mode:'runOnceForAllItems',jsCode:read('n8n/code/normalize-reading.js')}
    },
    {
      id:'c358166e-e973-4da4-84fb-3e51b032ff05',
      name:'Return reading',type:'n8n-nodes-base.respondToWebhook',typeVersion:1.4,
      position:[1200,300],
      parameters:{respondWith:'json',responseBody:'={{ $json }}',options:{}}
    }
  ],
  connections:{
    'Sensor webhook':{main:[[{node:'Validate sensor name',type:'main',index:0}]]},
    'Validate sensor name':{main:[[{node:'Read sensor source',type:'main',index:0}]]},
    'Read sensor source':{main:[[{node:'Format reading',type:'main',index:0}]]},
    'Format reading':{main:[[{node:'Return reading',type:'main',index:0}]]}
  },
  settings:{executionOrder:'v1'},
  pinData:{}
};
const output=new URL('../n8n/workflows/reservoir-sensor-reading.json',import.meta.url);
const json=JSON.stringify(workflow,null,2)+'\n';
if(process.argv.includes('--check')){
  if(fs.readFileSync(output,'utf8')!==json)throw Error('Rebuild the n8n workflow with npm run build:n8n.');
  console.log('n8n workflow is up to date.');
}else{
  fs.mkdirSync(new URL('../n8n/workflows/',import.meta.url),{recursive:true});
  fs.writeFileSync(output,json);
  console.log('Built n8n/workflows/reservoir-sensor-reading.json');
}
