'use strict';
// n8n connection point. Incoming readings are separate from the built-in fusion model.
let autoConfig={endpoint:'',sensors:[]},autoReadings=new Map(),autoRunning=false;
let autoTimer=null,autoGeneration=0,autoBusy=false,autoOwner='',autoPreview='';
const autoKey=id=>'automation.v1.'+(offline?'local':identity.email)+'.'+id;
function automationStop(){
 autoRunning=false;clearInterval(autoTimer);autoTimer=null;autoGeneration++;autoBusy=false;
}
function automationInit(id){
 automationStop();autoOwner=id;autoReadings=new Map();autoPreview='';
 autoConfig=getStored(autoKey(id),{endpoint:'',sensors:[]});
}
function saveAutomation(){
 if(!persist(autoKey(autoOwner),autoConfig))toast('Automation settings could not be saved in this browser.');
}
function autoEndpoint(v){
 if(!v)return '';
 let u;try{u=new URL(v)}catch{throw Error('Enter a complete n8n webhook URL.')}
 if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.hash||u.search)throw Error('Use an HTTP or HTTPS webhook URL without credentials, query parameters or a fragment.');
 return u.href;
}
function parseAutoReading(data,name){
 if(Array.isArray(data)){if(data.length!==1)throw Error('Return one reading for each requested sensor.');data=data[0]}
 if(data&&typeof data==='object'&&data.json&&typeof data.json==='object')data=data.json;
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Response must be a JSON object.');
 const sensor=String(data.sensor??data.name??'').trim();
 if(sensor.toLowerCase()!==name.toLowerCase())throw Error('Response sensor must match the requested sensor name.');
 const v=data.value??data.reading;
 if(!(['number','boolean','string'].includes(typeof v))||typeof v==='number'&&!Number.isFinite(v)||typeof v==='string'&&(!v.trim()||v.length>120))throw Error('Response needs a number, boolean or short text value.');
 const unit=String(data.unit??'').slice(0,24),type=String(data.type??'Sensor').slice(0,48);
 const timestamp=data.timestamp==null?Date.now():Date.parse(data.timestamp);
 if(!Number.isFinite(timestamp))throw Error('Timestamp must be an ISO date or omitted.');
 if(timestamp>Date.now()+60000)throw Error('Reading timestamp is in the future.');
 return {value:v,unit,type,timestamp,received:Date.now()};
}
function autoState(sensor){
 const r=autoReadings.get(sensor.id);
 if(r?.error)return ['Error','amber'];
 if(!r||r.value==null)return [autoRunning?'Waiting':'Not connected','gray'];
 if(Date.now()-r.timestamp>30000)return ['Stale','amber'];
 return [autoRunning?'Live':'Paused','green'];
}
function autoValue(r){
 if(!r||r.value==null)return '—';
 return typeof r.value==='boolean'?(r.value?'True':'False'):escapeText(r.value);
}
function autoCards(edit=false){
 if(!autoConfig.sensors.length)return `<div class="nothing">No sensors added yet.</div>`;
 return autoConfig.sensors.map(s=>{
  const r=autoReadings.get(s.id),[state,tone]=autoState(s);
  return `<article class="card auto-sensor">
   <div class="row wrap"><div class="inline">${pict('Activity','violet',19)}<strong>${escapeText(s.name)}</strong></div>${badge(state,tone)}</div>
   <div class="auto-number">${autoValue(r)} <small>${escapeText(r?.unit||'')}</small></div>
   <small>${escapeText(r?.type||'Type from n8n')} · ${r?.timestamp?'Sample '+escapeText(new Date(r.timestamp).toLocaleString()):'Waiting for n8n'}</small>
   ${r?.error?`<p class="auto-error">${escapeText(r.error)}</p>`:''}
   ${edit?`<div class="auto-card-actions"><button class="link" data-auto-read="${s.id}" ${!autoConfig.endpoint||!autoRunning?'disabled':''}>Refresh reading</button><button class="link" data-auto-remove="${s.id}">Remove</button></div>`:''}
  </article>`;
 }).join('');
}
function externalSection(){
 return `<section id="external-sensors" class="auto-external" ${autoConfig.sensors.length?'':'hidden'}>
 <div class="row wrap"><h2>Automated sensors</h2><a class="link" href="#automation">Manage sensor automation ${icon('ArrowRight',16)}</a></div>
 <div class="auto-grid">${autoCards()}</div>
 </section>`;
}
function refreshAutomationViews(){
 const external=$('#external-sensors');
 if(external)external.outerHTML=externalSection();
 const cards=$('#auto-cards');if(cards)cards.innerHTML=autoCards(true);
 const status=$('#auto-sync-status');if(status)status.textContent=autoRunning?'Sync running':'Sync stopped';
 const toggle=$('#auto-toggle');if(toggle){toggle.textContent=autoRunning?'Stop sync':'Start sync';toggle.disabled=!autoConfig.endpoint||!autoConfig.sensors.length}
}
async function fetchAuto(sensor,endpoint,generation){
 try{
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sensor:sensor.name}),signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('Webhook returned HTTP '+response.status+'.');
  const reading=parseAutoReading(await response.json(),sensor.name);
  if(generation===autoGeneration)autoReadings.set(sensor.id,reading);
 }catch(e){
  if(generation===autoGeneration)autoReadings.set(sensor.id,{...autoReadings.get(sensor.id),error:e.message||'Unable to reach n8n.'});
 }
}
async function automationPoll(only){
 if(!autoRunning||autoBusy||!autoConfig.endpoint||currentId!==autoOwner)return;
 const generation=autoGeneration;autoBusy=true;
 try{
  const sensors=only?autoConfig.sensors.filter(s=>s.id===only):autoConfig.sensors;
  for(const sensor of sensors){if(generation!==autoGeneration)break;await fetchAuto(sensor,autoConfig.endpoint,generation)}
 }finally{if(generation===autoGeneration){autoBusy=false;refreshAutomationViews()}}
}
function automationStart(){
 if(!autoConfig.endpoint||!autoConfig.sensors.length)return;
 automationStop();autoRunning=true;
 void automationPoll();autoTimer=setInterval(()=>void automationPoll(),10000);refreshAutomationViews();
}
function automationPage(){
 const example=JSON.stringify({sensor:'Reservoir temperature',value:24.6,unit:'°C',type:'temperature',timestamp:'2026-12-21T10:00:00Z'},null,2);
 return `<div class="auto-intro card"><div class="inline">${pict('Workflow','violet',24)}<div><h2>n8n sensor workspace</h2><p>Add a sensor name. Your workflow can return its reading, unit and type to create a dashboard card automatically.</p></div></div></div>
 <div class="auto-layout">
 <article class="card"><h2>Add a sensor</h2><p>Use the same name your n8n workflow recognizes.</p>
 <form id="auto-add" class="editor"><label>Sensor name<input name="sensor" required maxlength="80" placeholder="e.g. Reservoir temperature"></label>
 <button class="btn primary" type="submit">${icon('Plus',17)} Add sensor</button><p class="form-error" role="alert"></p></form></article>
 <article class="card"><h2>n8n connection</h2><p>Paste your workflow’s webhook URL here when it is ready.</p>
 <form id="auto-config" class="editor"><label>Webhook URL<input name="endpoint" type="url" value="${escapeText(autoConfig.endpoint)}" placeholder="https://your-n8n.example/webhook/sensor"></label>
 <button class="btn" type="submit">Save connection</button><p class="form-error" role="alert"></p></form>
 <div class="auto-card-actions"><button id="auto-toggle" class="btn primary" data-auto-toggle>${autoRunning?'Stop sync':'Start sync'}</button><span id="auto-sync-status">${autoRunning?'Sync running':'Sync stopped'}</span></div>
 <small>Sync sends each sensor name every 10 seconds while this dashboard is open. Browser access to the webhook must be enabled for this dashboard’s origin.</small></article>
 </div>
 <article class="card"><div class="row wrap"><h2>Added sensors</h2><a class="link" href="#overview">View overview ${icon('ArrowRight',16)}</a></div>
 <div id="auto-cards" class="auto-grid">${autoCards(true)}</div></article>
 <article class="card"><h2>Workflow data format</h2><p>The dashboard sends a POST with a JSON body containing the sensor name.</p>
 <pre class="auto-code">{"sensor":"Reservoir temperature"}</pre>
 <p>Return one JSON object with the matching sensor name and its reading. Your workflow supplies the unit and type.</p>
 <pre class="auto-code">${escapeText(example)}</pre>
 <p class="muted">The example is illustrative. Custom readings appear in Overview and Live monitoring. They stay separate from the built-in water-level fusion algorithm.</p>
 <details><summary>Test a response without connecting</summary>
 <form id="auto-test" class="editor"><label>Expected sensor name<input name="sensor" required maxlength="80" placeholder="Reservoir temperature"></label>
 <label>Response JSON<textarea name="response" rows="6" required placeholder="Paste a response from n8n"></textarea></label>
 <button type="submit" class="btn">Preview response</button><p id="auto-preview" role="status">${escapeText(autoPreview)}</p></form></details></article>`;
}
document.addEventListener('submit',e=>{
 const form=e.target;
 if(!['auto-add','auto-config','auto-test'].includes(form.id))return;
 e.preventDefault();const d=new FormData(form),error=form.querySelector('.form-error')||$('#auto-preview');
 try{
  if(form.id==='auto-add'){
   const name=String(d.get('sensor')).trim();
   if(!name)throw Error('Enter a sensor name.');
   if(autoConfig.sensors.some(s=>s.name.toLowerCase()===name.toLowerCase()))throw Error('This sensor is already added.');
   if(autoConfig.sensors.length>=50)throw Error('This workspace supports up to 50 added sensors.');
   const sensor={id:uid(),name};autoConfig.sensors.push(sensor);saveAutomation();form.reset();error.textContent='';
   refreshAutomationViews();if(autoRunning)void fetchAuto(sensor,autoConfig.endpoint,autoGeneration).then(refreshAutomationViews);
  }else if(form.id==='auto-config'){
   const endpoint=autoEndpoint(String(d.get('endpoint')).trim());
   automationStop();autoConfig.endpoint=endpoint;saveAutomation();error.textContent='';refreshAutomationViews();toast('Connection saved. Start sync when ready.');
  }else{
   const r=parseAutoReading(JSON.parse(d.get('response')),String(d.get('sensor')).trim());
   autoPreview='Valid response · '+String(r.value)+' '+r.unit+' · '+r.type;error.textContent=autoPreview;
  }
 }catch(err){error.textContent=err.message}
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-auto-toggle],[data-auto-remove],[data-auto-read]');if(!b)return;
 if(b.hasAttribute('data-auto-toggle')){if(autoRunning){automationStop();refreshAutomationViews()}else automationStart()}
 if(b.dataset.autoRemove){autoConfig.sensors=autoConfig.sensors.filter(s=>s.id!==b.dataset.autoRemove);autoReadings.delete(b.dataset.autoRemove);saveAutomation();if(!autoConfig.sensors.length)automationStop();refreshAutomationViews()}
 if(b.dataset.autoRead)void automationPoll(b.dataset.autoRead);
});
setInterval(()=>{if(autoOwner&&currentId===autoOwner)refreshAutomationViews()},15000);
