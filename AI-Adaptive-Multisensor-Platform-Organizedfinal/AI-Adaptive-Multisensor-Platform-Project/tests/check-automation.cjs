'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../js/automation/automation.js'),'utf8');
const events={},saved={};
let requests=[];
const context=vm.createContext({
 URL,Date,Map,Promise,AbortSignal,console,
 document:{addEventListener:(name,fn)=>{events[name]=fn}},
 setInterval:()=>1,clearInterval:()=>{},
 offline:true,identity:{email:'local'},currentId:'reservoir',
 getStored:(k,d)=>saved[k]??d,persist:(k,v)=>{saved[k]=structuredClone(v);return true},
 fetch:async(url,opt)=>{requests.push([url,JSON.parse(opt.body)]);return {ok:true,json:async()=>({sensor:JSON.parse(opt.body).sensor,value:24.6,unit:'°C',type:'temperature'})}},
 $:()=>null,escapeText:String,uid:()=>String(Math.random()),toast:()=>{},
 icon:()=>'',pict:()=>'',badge:()=>''
});
vm.runInContext(source,context);
const run=s=>vm.runInContext(s,context);
(async()=>{
 assert.equal(run("autoEndpoint('')"),'');
 assert.throws(()=>run("autoEndpoint('not a URL')"));
 assert.throws(()=>run("parseAutoReading({sensor:'Other',value:1},'Temperature')"));
 assert.throws(()=>run("parseAutoReading({sensor:'Temperature'},'Temperature')"));
 assert.equal(run("parseAutoReading([{json:{sensor:'Temperature',value:0,unit:'°C'}}],'Temperature').value"),0);
 assert.equal(run("parseAutoReading({sensor:'Rain',value:false},'Rain').value"),false);
 run("automationInit('reservoir');autoConfig={endpoint:'https://example.test/webhook/sensor',sensors:[{id:'1',name:'Temperature'}]};saveAutomation();");
 await run('automationStart();automationPoll()');
 await new Promise(r=>setImmediate(r));
 assert.equal(requests[0][1].sensor,'Temperature');
 assert.equal(run("autoReadings.get('1').value"),24.6);
 run('automationStop()');
 assert.equal(run('autoRunning'),false);
 console.log('Automation contract, sensor matching, persistence and polling passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
