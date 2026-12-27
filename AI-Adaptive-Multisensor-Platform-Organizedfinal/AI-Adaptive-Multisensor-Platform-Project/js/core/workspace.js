'use strict';
let offline=true;
const portal=$('#portal');
let identity=null,workspace=null,version=0,currentId='',saving=false,locked=false,files=[],filesReady=false,fileError='',fileEpoch=0,held=null,editingSensor='u',librarySensor='all',libraryTab='profiles';
const uid=()=>crypto.randomUUID();
const basicOptions=()=>({enabled:true,offset:0,weight:1,alpha:.75});
const standardRules={
 u:['Ultrasonic height','Smooth small changes in water height. Compare the calibrated height with the float before accepting an outlier.'],
 f:['Float tracking','Verify the float position against the ultrasonic reading and contact probe. Watch for a fixed reading when the water moves.'],
 c:['High-water contact','Check that the probe is wet when a height crosses the configured high-water mark.'],
 t:['Temperature smoothing','Apply the temperature offset and filter short variations. Use this reading for environmental context only.'],
 r:['Rain detection','Record wet or dry surface conditions independently of the water-level decision.']
};
const profile=(sensor,opts=basicOptions())=>({id:uid(),sensor,title:standardRules[sensor][0],description:standardRules[sensor][1],opts});
function system(id,name,depth,limit,tolerance){
 const profiles=keys.map(k=>profile(k));
 return {id,name,depth,limit,tolerance,adaptive:true,profiles,active:Object.fromEntries(profiles.map(p=>[p.sensor,p.id]))};
}
function defaultWorkspace(){
 const prior=getStored('settings',defaults);
 return {systems:[system('reservoir',prior.name||defaults.name,prior.depth||30,prior.limit||24,prior.tolerance||1.5),system('bench','Test bench',15,12,.8)]};
}
const sys=()=>workspace?.systems.find(s=>s.id===currentId);
const activeProfile=(s,k)=>s.profiles.find(p=>p.id===s.active[k]&&p.sensor===k);
const getConfig=s=>({name:s.name,depth:s.depth,limit:s.limit,tolerance:s.tolerance,adaptive:s.adaptive,sensors:Object.fromEntries(keys.map(k=>[k,structuredClone(activeProfile(s,k)?.opts||basicOptions())]))});
const sessionKey=()=>offline?'aamp.offline.current':'aamp.current.'+identity?.email;
async function requestAPI(path,opt={},binary=false){
 const r=await fetch('/api/'+path,{cache:'no-store',...opt});
 if(r.status===401){if(!locked){locked=true;location.replace('/')}throw Error('Sign in again to continue.')}
 if(!(r.headers.get('content-type')||'').includes('application/json')&&!binary)throw Error('Your session may have expired. Reload and sign in again.');
 if(r.ok&&binary)return r.blob();
 const data=await r.json();
 if(!r.ok)throw Error(r.status===409?'The workspace changed in another tab. Reload before editing.':data.error||'Please try again.');
 return data;
}
async function saveWorkspace(change){
 if(saving)throw Error('A change is still saving. Try again in a moment.');
 saving=true;
 try{
  const next=structuredClone(workspace);
  const target=next.systems.find(x=>x.id===currentId);
  change(target,next);
  if(offline){
   if(!persist('localWorkspace',next))throw Error('Browser storage is full or disabled. Unable to save.');
  }else{
    const r=await requestAPI('workspace',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:next,version})});
    version=r.version;
  }
  workspace=next;
 }finally{saving=false}
}
function fail(e){
 const box=dialog.open?dialog.querySelector('.form-error'):$('#inline-error');
 if(box)box.textContent=e.message||'An error occurred.';
 else toast(e.message||'An error occurred.');
}
function go(k){
 if(location.hash==='#'+k)route();else location.hash=k
}
function gate(on){
 document.body.classList.toggle('gate',on);
 document.body.classList.remove('open');
 portal.hidden=!on;
 window.scrollTo(0,0);
}
const brand=()=>`<div class="brand"><img src="assets/icons/platform-mark.svg" alt="">AI Adaptive Multisensor Platform</div>`;
const accountIcon=()=>`<span class="avatar">${escapeText((identity?.name||'Local workspace').split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase())}</span>`;
const signOut=()=>btn('Exit workspace','logout','LogOut','sidebutton');
function login(message='Workspace unavailable.'){
 gate(true);document.title='Workspace status · AI Adaptive Multisensor Platform';
 portal.innerHTML=`<div class="fleet-shell"><div class="fleet-main"><h1>Unable to open workspace</h1><p>${escapeText(message)}</p><button class="btn primary" data-action="retry">Retry</button></div></div>`;
}
function systemPicker(){
 gate(true);page='systems';dialog.close();document.title='Select system · AI Adaptive Multisensor Platform';
 portal.innerHTML=`<div class="select-shell"><div class="select-top"><div class="row">${brand()}<button class="inline" data-action="account">${accountIcon()}<span>${escapeText(identity.name)}</span>${icon('ChevronDown',16)}</button></div></div>
 <section class="select-body"><div class="row wrap"><div><h1>Select a system</h1><p>Each system has its own calibration, sensor profiles and files.</p></div>${btn('New system','new-system','Plus','btn primary')}</div>
 <div class="system-grid">${workspace.systems.map((s,i)=>`<article class="card system-card">
 <div class="system-top">${pict(i%2?'FlaskConical':'Waves',i%2?'blue':'violet',25)}
 <button class="mini" title="Edit system" aria-label="Edit ${escapeText(s.name)}" data-edit-system="${s.id}">${icon('Pencil',18)}</button></div>
 <h2>${escapeText(s.name)}</h2><small>${keys.filter(k=>activeProfile(s,k)?.opts.enabled).length} sensors enabled · ${s.adaptive?'Adaptive':'Direct'} mode</small>
 <div class="system-data"><span>Depth<strong>${s.depth} cm</strong></span><span>High threshold<strong>${s.limit} cm</strong></span></div>
 <button class="btn ${!i?'primary':''}" data-system="${s.id}">Open system</button><button class="link demo-entry" data-demo-system="${s.id}">${icon('FlaskConical',16)}Open demo</button></article>`).join('')}</div>
 <div class="select-note">${icon(offline?'Laptop':'ShieldCheck',16)}${offline?'Offline workspace · Stored in this browser':'Private workspace'}</div></section></div>`;
}
function systemForm(id){
 const s=workspace.systems.find(x=>x.id===id);
 const values=s||defaults;
 show(s?'Edit system':'New system',`<form id="system-form" data-id="${id||''}" class="editor"><label>System name<input name="name" autofocus maxlength="32" required placeholder="e.g. Field tank" value="${escapeText(s?.name||'')}"></label>
 <div class="form-grid">${['depth','limit','tolerance'].map((k,i)=>`<label>${['Depth','High threshold','Tolerance'][i]} (cm)<input required type="number" step="0.1" name="${k}" min="${i===0?'1':'0.1'}" max="500" value="${values[k]}"></label>`).join('')}</div>
 <span class="form-error" role="alert"></span><div class="dialog-foot">${btn('Cancel','close')}<button class="btn primary" type="submit">${s?'Save changes':'Create system'}</button></div></form>`);
}
function cleanValues(form){
 const {name,depth,limit,tolerance}=Object.fromEntries(new FormData(form));
 if(!name.trim())throw Error('Enter a name.');
 if(+limit>=+depth||+tolerance>=+depth)throw Error('Both threshold and tolerance must be below the system depth.');
 return {name:name.trim(),depth:+depth,limit:+limit,tolerance:+tolerance};
}
function uniqueName(v,id){if(workspace.systems.some(s=>s.name.toLowerCase()===v.name.toLowerCase()&&s.id!==id))throw Error('Choose a unique system name.')}
async function saveSystem(form){
 const id=form.dataset.id,v=cleanValues(form);uniqueName(v,id);
 await saveWorkspace((_,w)=>{
  if(id)Object.assign(w.systems.find(s=>s.id===id),v);
  else w.systems.push(system(uid(),v.name,v.depth,v.limit,v.tolerance));
 });
 dialog.close();systemPicker();toast(id?'System updated':'System created');
}
function refreshConfig(clear=false){
 config=getConfig(sys());held=null;
 if(clear){
   if(source==='demo'){initialDemo();saveHistory()}
   else {demoBackup=null;samples=[];previousReason='';resetUSBWindow();received=0;badPackets=0;portSince=Date.now();persist('tail',[])}
 }else if(source==='demo')record(demoFrame(Date.now()));
 else if(source==='usb')usbResetHistory=true;
 sidebar();header();redraw();
}
async function openSystem(id,dest='overview',demo=false){
 const target=workspace.systems.find(s=>s.id===id);
 if(!target){systemPicker();return}
 if(currentId&&currentId!==id)saveHistory();
 currentId=id;scope=(offline?'offline':identity.email)+'.'+id+'.'+[target.depth,target.limit,target.tolerance].join('-')+'.';
 automationInit(id);
 sessionStorage.setItem(sessionKey(),id);
 config=getConfig(target);run='';held=null;filter='all';duration=24;metric='level';files=[];filesReady=false;fileError='';fileEpoch++;
 source='demo';demoBackup=null;lastPacket=0;errMessage='';previousReason='';samples=[];alerts=[];editingSensor='u';librarySensor='all';libraryTab='profiles';
 resetUSB();
 if(demo){restore()}else source='usb';
 gate(false);
 if(!Object.hasOwn(routes,dest))dest='overview';
 go(dest);
}
function leaveAccount(){
 if(currentId)saveHistory();
 sessionStorage.removeItem(sessionKey());currentId='';workspace=null;scope='';held=null;files=[];samples=[];alerts=[];run='';source='demo';
 if(SerialInput.connected)SerialInput.disconnect().catch(()=>{});
}
function account(){
 show('Workspace account',`<div class="identity">${accountIcon()}<div><strong>${escapeText(identity.name)}</strong><small>${escapeText(offline?'Offline access':identity.email)}</small></div></div><div class="account-menu">${currentId?btn('Switch system','systems','Layers','sidebutton'):''}${signOut()}</div>`);
}
async function backToSystems(force=false){
 if(source==='usb'&&(SerialInput.connected||samples.length)&&!force){
  show('Leave USB session?',`<p>Switching systems closes the serial connection and clears the current USB readings. Export them first if needed.</p><div class="dialog-foot">${btn('Export CSV','export','Download')}${btn('Switch system','force-systems','','btn primary')}</div>`);
  history.replaceState(null,'','#'+page);return;
 }
 if(SerialInput.connected||connecting)await SerialInput.disconnect();
 if(currentId){saveHistory();sessionStorage.removeItem(sessionKey())}
 automationStop();currentId='';run='';held=null;fileEpoch++;scope='';source='demo';samples=[];alerts=[];history.replaceState(null,'','#systems');systemPicker();
}
async function enter(){
 try{
   if(offline)workspace=getStored('localWorkspace',null)||defaultWorkspace();
   else{
    const res=await requestAPI('workspace');version=res.version;workspace=res.data||defaultWorkspace();
    if(!res.data)await saveWorkspace(()=>{});
   }
   const fromHash=location.hash.slice(1),id=sessionStorage.getItem(sessionKey());
   if(id&&Object.hasOwn(routes,fromHash))await openSystem(id,fromHash);
   else {history.replaceState(null,'','#systems');systemPicker()}
 }catch(e){login(e.message)}
}
async function boot(){
 gate(true);document.documentElement.classList.toggle('dark',dark);
 identity={name:'Local workspace'};
 await enter();
}
Object.assign(actions,{enter,retry:()=>location.reload(),account,leave:leaveAccount,logout:()=>{dialog.close();leaveAccount();history.replaceState(null,'',location.pathname);login()},systems:()=>backToSystems().catch(fail),'force-systems':()=>backToSystems(true).catch(fail),'new-system':()=>systemForm('')});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.system)openSystem(b.dataset.system).catch(fail);
 if(b.dataset.demoSystem)openSystem(b.dataset.demoSystem,'overview',true).catch(fail);
 if(b.dataset.editSystem)systemForm(b.dataset.editSystem);
});
document.addEventListener('submit',e=>{if(e.target.id==='system-form'){e.preventDefault();saveSystem(e.target).catch(fail)}});
