'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const storage=()=>{
  const data=new Map();
  return {
    getItem:key=>data.get(key)??null,
    setItem:(key,value)=>data.set(key,String(value)),
    removeItem:key=>data.delete(key)
  };
};
const classes={add(){},remove(){},toggle(){},contains(){return false}};
const elements=new Map();
const element=()=>({classList:classes,innerHTML:'',hidden:false,close(){},addEventListener(){}});
const document={
  body:element(),documentElement:element(),permissionsPolicy:{allowsFeature:()=>true},
  addEventListener(){},
  querySelector(selector){
    if(!elements.has(selector))elements.set(selector,element());
    return elements.get(selector);
  }
};
const location={protocol:'file:',hash:'',pathname:'/index.html'};
const context=vm.createContext({
  document,location,console,URL,TextDecoder,TextEncoder,AbortSignal,
  crypto:require('node:crypto'),navigator:{},localStorage:storage(),sessionStorage:storage(),
  history:{replaceState:(_state,_title,url)=>{location.hash=url}},
  setInterval(){},clearInterval(){},setTimeout(){},clearTimeout(){},
  addEventListener(){},scrollTo(){}
});
context.window=context;
(async()=>{
  for(const [,file] of html.matchAll(/<script src="([^"]+)"><\/script>/g)){
    vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context,{filename:file});
  }
  await vm.runInContext('boot()',context);
  assert.match(document.querySelector('#portal').innerHTML,/Reservoir dashboard/);
  console.log('Dashboard entry scripts and local workspace startup passed.');
})().catch(error=>{console.error(error);process.exitCode=1});
