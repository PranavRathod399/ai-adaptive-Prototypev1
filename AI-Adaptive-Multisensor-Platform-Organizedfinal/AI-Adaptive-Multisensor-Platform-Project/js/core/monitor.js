'use strict';
// Copy prior workspace preferences without removing the original browser data.
try{
  for(const k of Object.keys(localStorage)){
    if(k.startsWith('hs.2.')){
      const next='aamp.2.'+k.slice(5);
      if(localStorage.getItem(next)==null)localStorage.setItem(next,localStorage.getItem(k));
    }
  }
  for(const k of Object.keys(sessionStorage)){
    if(k.startsWith('hydro.')){
      const next='aamp.'+k.slice(6);
      if(sessionStorage.getItem(next)==null)sessionStorage.setItem(next,sessionStorage.getItem(k));
    }
  }
}catch{/* Storage may be disabled for local files. */}
const HOUR=3600000, SECOND=1000;
const bounded=(n,a,b)=>Math.min(b,Math.max(a,n));
const round1=x=>Math.round(10*x)/10;
const average=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const good=(v,max)=>Number.isFinite(v)&&v>=0&&v<=max;
const keys=channels.map(x=>x.key);
let scope='';
const scoped=k=>['epoch','tail','alerts'].includes(k)?scope+k:k;
const getStored=(k,fallback)=>{try{return JSON.parse(localStorage.getItem('aamp.2.'+scoped(k)))??fallback}catch{return fallback}};
const persist=(k,v)=>{try{localStorage.setItem('aamp.2.'+scoped(k),JSON.stringify(v));return true}catch{return false}};
let config={...defaults,...getStored('settings',{})};
let source='demo', run='', start=Date.now(), epoch=start, samples=[], alerts=[], lastPacket=0, badPackets=0;
let previousReason='', demoBackup=null;
const latest=()=>samples.at(-1);
const empty=()=>({u:null,f:null,c:null,t:null,r:null});
function raise(title,description,tone,ts=Date.now(),ack=false,tag=run){
  const id=ts.toString(36)+'-'+Math.random().toString(36).slice(2,8);
  alerts.unshift({id,title,description,tone,ts,ack,tag});
  alerts.length=Math.min(200,alerts.length);return id;
}
function record(frame,ts=Date.now(),notify=true){
  let x=measure(frame,ts,source==='usb'&&usbResetHistory?null:latest(),run);
  if(source==='usb')usbResetHistory=false;
  samples.push(x);
  if(samples.length>12000)samples.splice(0,500);
  const reason=x.issue+Object.keys(x.warnings).join('');
  if(notify&&reason!==previousReason){
    if(x.issue){
      const label=run?trials[run][0]:x.issue;
      raise(label,x.decision+'. '+x.note,x.tone,ts);
    }
    previousReason=reason;
  }
  return x;
}
function rangeSamples(hours){const cutoff=Date.now()-hours*HOUR;return samples.filter(s=>s.ts>=cutoff)}
function changeOver(ms){
  const cur=latest();
  if(cur?.level==null)return null;
  const then=samples.findLast(s=>s.ts<=cur.ts-ms&&s.level!=null);
  return then&&cur.ts-ms-then.ts<ms*.25?round1(cur.level-then.level):null;
}
function saveHistory(){
  if(!scope)return;
  if(source==='demo'){
    persist('alerts',alerts);
    persist('epoch',epoch);
    persist('tail',samples.slice(-450).filter(s=>s.ts>=epoch).map(x=>[x.ts,x.raw,x.mode]));
  }
}
