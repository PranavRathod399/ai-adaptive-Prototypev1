'use strict';
const $=s=>document.querySelector(s), content=$('#content'), dialog=$('#modal');
const escapeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const routes={device:['ESP32 USB','Usb'],overview:['Overview','LayoutDashboard'],live:['Live monitoring','Activity'],health:['Sensor health','HeartPulse'],alerts:['Alerts','Bell'],analytics:['Analytics','ChartColumn'],settings:['Settings','Settings'],adaptive:['Adaptive sensors','SlidersHorizontal'],automation:['Sensor automation','Workflow'],library:['Algorithm hub','Library'],explain:['How it works','Workflow']};
let page='overview',filter='all',lastText='',noticeTimeout,connecting=false,errMessage='';
let dark=getStored('dark',false);
const badge=(label,color='green')=>`<span class="status ${color}"><i></i>${label}</span>`;
const btn=(label,action,symbol,cls='btn')=>`<button class="${cls}" type="button" data-action="${action}">${symbol?icon(symbol,17):''}${label}</button>`;
const mini=(label,action,symbol,cls='mini')=>`<button type="button" class="${cls}" title="${label}" aria-label="${label}" data-action="${action}">${icon(symbol,20)}</button>`;
const navLink=k=>`<a href="#${k}"${page===k?' aria-current="page"':''}>${icon(routes[k][1])}<span>${routes[k][0]}</span>${k==='alerts'?'<b class="count"></b>':''}</a>`;
const dataSource=()=>source==='demo'?'Demo mode':SerialInput.connected?'USB serial':'USB offline';
function sidebar(){
 document.documentElement.classList.toggle('dark',dark);
 $('#nav').innerHTML=`<div class="brand-row"><a class="brand" href="#overview"><img src="assets/icons/platform-mark.svg" alt="" width="34" height="38">AI Adaptive Multisensor Platform</a>${mini('Close menu','close-nav','X','mini mobile')}</div>
 <button class="system-switch" data-action="systems">${icon('Layers',17)}<span>${escapeText(config.name)}</span>${icon('ChevronsUpDown',15)}</button>
 <nav aria-label="Main"><div class="group">Monitoring</div>${['overview','device','live','health','alerts','analytics'].map(navLink).join('')}
 <div class="group">Algorithms</div>${['adaptive','automation','library','explain'].map(navLink).join('')}</nav>
 <div class="side-foot"><nav>${navLink('settings')}</nav>
 <button data-action="dark" class="sidebutton">${icon(dark?'Sun':'Moon',19)}Dark mode<span class="switch ${dark?'on':''}"></span></button>
 <button class="user" data-action="systems">${pict('Layers','violet')}<div><strong>All reservoirs</strong><small>Reservoir dashboard</small></div>${icon('ChevronDown',15)}</button></div>`;
 updateCount();
}
const updateCount=()=>{
 const pending=alerts.filter(a=>!a.ack).length;
 const counter=$('.count');if(counter){counter.textContent=pending||'';counter.hidden=!pending}
};
function header(){
 if(page==='device'){deviceHeader();return}
 const demo=source==='demo';
 $('#head').innerHTML=`<div class="heading">${mini('Open navigation','menu','Menu','mini mobile')}<div><div class="title"><h1>${routes[page][0]}</h1><div id="status"></div></div>
 <div class="subtitle"><span>${escapeText(config.name)}</span><span id="updated"></span></div></div></div>
 <div class="actions"><button type="button" class="btn datasource" data-action="source">${icon(demo?'FlaskConical':'Usb',17)}${dataSource()}${icon('ChevronDown',15)}</button>
 ${page==='automation'?'':page==='library'?btn('Add profile','add-profile','Plus','btn primary'):page==='adaptive'?btn('Edit profile','tune','SlidersHorizontal','btn primary'):page==='analytics'?btn('Export CSV','export','Download','btn primary'):page==='alerts'?btn('Acknowledge all','ackall','CheckCheck','btn primary'):page==='settings'?btn('Save changes','save','Check','btn primary'):demo?btn(run?'Stop simulation':'Run simulation',run?'stop':'simulate',run?'Square':'Play','btn primary'):!SerialInput.connected?btn('Connect ESP32','source','Usb','btn primary'):btn('Export CSV','export','Download','btn primary')}</div>`;
 updateHeading();
}
function updateHeading(){
 if(!currentId||!$('#status'))return;
 if(page==='device'){paintDevice();updateCount();return}
 const x=latest();
 $('#status').innerHTML=page==='overview'||page==='live'?x?badge(x.decision,x.tone):badge('Waiting','gray'):'';
 $('#updated').textContent=source==='usb'&&!lastPacket?'Waiting for readings':x?'Updated at '+clock(x.ts,true):'Waiting for data';
 const alertButton=$('[data-action="ackall"]');if(alertButton)alertButton.disabled=!alerts.some(a=>!a.ack);
 const exportButton=$('[data-action="export"]');if(exportButton)exportButton.disabled=!samples.length;
 updateCount();
 const html=run?`<div class="notice violet">${icon('FlaskConical')}<div><b>${trials[run][0]}</b> · Simulation running<br><span>${x.note}</span></div>${btn('End test','stop','','link')}</div>`:source==='usb'?usbBanner():'';
 if($('#banner').innerHTML!==html)$('#banner').innerHTML=html;
}
function hero(x){
 if(source==='usb'&&x?.device?.distance_cm!=null&&x.raw.u==null&&x.level==null){
  return `<article class="reservoir"><div class="reservoir-copy"><div class="eyebrow">${icon('Radio',20)}Ultrasonic distance</div>
  <div class="hero-num">${fmt(x.device.distance_cm,2)}<span> cm</span></div>
  <div class="hero-desc">Sensor to surface</div>
  <a class="hero-change" href="#device">${icon('SlidersHorizontal',18)}Calibrate water height</a></div>${tank(null)}</article>`;
 }
 const pct=x?.level==null?null:x.level/config.depth*100,delta=changeOver(HOUR);
 return `<article class="reservoir"><div class="reservoir-copy"><div class="eyebrow">${icon('Droplet',20)}Water level</div>
 <div class="hero-num">${fmt(pct)}<span>%</span></div>
 <div class="hero-desc">${fmt(x?.level)} cm <span>of ${config.depth} cm</span></div>
 <div class="hero-change">${icon(delta>0?'TrendingUp':delta<0?'TrendingDown':'Minus',18)}${delta==null?'Waiting for history':signed(delta)+' cm in the last hour'}</div></div>
 ${tank(pct)}</article>`;
}
function stat(iconName,color,title,num,suffix,graphic){
 return `<article class="card stat"><div class="stat-label">${pict(iconName,color,18)}<h3>${title}</h3></div><div class="stat-bottom"><div class="number">${num}<span>${suffix}</span></div>${graphic}</div></article>`;
}
function metrics(x){
 const view=rangeSamples(6),arr=Array.from({length:20},(_,i)=>view[Math.round((view.length-1)*i/19)]).filter(Boolean);
 const online=keys.filter(k=>x?.valid[k]).length,d=changeOver(HOUR);
 const bars=`<span class="sensor-bars">${keys.map(k=>`<i class="${x?.valid[k]?'ok':''}"></i>`).join('')}</span>`;
 return `<div class="stats">
 ${stat('ShieldCheck','violet','Reading reliability',fmt(x?.confidence,0),'%',spark('rel',arr.map(s=>s.confidence),'#7862f9'))}
 ${stat('Radio','teal','Active sensors',online,'<span class="of"> / 5</span>',bars)}
 ${stat('TrendingUp','blue','Rate of rise',signed(d),' cm/h',spark('rise',arr.slice(3).map((s,i)=>s.level!=null&&arr[i].level!=null?s.level-arr[i].level:null),'#3989ff'))}
 ${stat('Thermometer','orange','Water temperature',fmt(x?.valid.t?x.raw.t:null),' °C',spark('temp',arr.map(s=>s.valid.t?s.raw.t:null),'#ff943d'))}
 </div>`;
}
function statusCard(x){
 return `<article class="card statuslist"><div class="row"><h2>Sensor status</h2><a href="#health" class="link">View all</a></div>
 <div class="sensor-rows">${channels.map(({key:k,name,icon:ic,color,device})=>`<button class="sensor" data-channel="${k}">${pict(ic,color)}<span class="sensor-name">${name}</span><b>${value(k,x?.raw[k])}</b><i class="led ${x?.trace.enabled[k]===false?'gray':!x?.valid[k]?'red':x.warnings[k]||x.flags[k]?'amber':'green'}" title="${x?.trace.enabled[k]===false?'Disabled':x?.warnings[k]||x?.flags[k]||(x?'Online':'Waiting')}"></i></button>`).join('')}</div></article>`;
}
function alertRows(list){
 return list.map(a=>`<div class="alert-row">${pict(a.tone==='red'?'BellRing':a.tone==='green'?'CircleCheck':'TriangleAlert',a.tone)}
 <button type="button" data-alert="${a.id}" class="alert-label"><strong>${escapeText(a.title)}</strong><span>${escapeText(a.description)}</span></button>
 <time>${when(a.ts)}</time>${a.ack?`<span class="done">${icon('CheckCheck',16)}Acknowledged</span>`:`<button class="btn smallbtn" data-ack="${a.id}">Acknowledge</button>`}</div>`).join('')||`<div class="nothing">${icon('CircleCheck')}No alerts in this view</div>`;
}
function overview(){
 const x=latest();
 return `<section class="top-grid">${hero(x)}${metrics(x)}</section>
 ${externalSection()}
 <section class="main-grid">${trendBlock()}${statusCard(x)}</section>
 <article class="card recent"><div class="row"><h2>Recent alerts</h2><a class="link" href="#alerts">View all</a></div>${alertRows(alerts.slice(0,3))}</article>`;
}
function summary(x){
 return `<article class="card evidence"><div class="row wrap"><h2>Fusion decision</h2>${badge(x?.decision||'Waiting',x?.tone||'gray')}</div>
 <p>${x?.note||'Waiting for a valid ESP32 sample.'}</p>
 <div class="summary-data"><div>Fused level<strong>${fmt(x?.level)} cm</strong></div><div>Reading reliability<strong>${fmt(x?.confidence,0)}%</strong></div><div>Sensor difference<strong>${fmt(x?.gap,2)} cm</strong></div><div>High threshold<strong>${config.limit} cm</strong></div></div></article>`;
}
function live(){
 const x=latest();
 return `${summary(x)}${externalSection()}<div class="channel-grid">${channels.map(({key:k,name,device,pin,icon:ic,color})=>`<button class="card channel" data-channel="${k}"><div class="row">${pict(ic,color,22)}${badge(x?.trace.enabled[k]===false?'Disabled':x?.warnings[k]||x?.flags[k]||(x?'Online':'Waiting'),!x||!x.trace.enabled[k]?'gray':!x.valid[k]?'red':x.warnings[k]||x.flags[k]?'amber':'green')}</div><h3>${name}</h3><strong>${value(k,x?.raw[k])}</strong><small>${device} · GPIO ${pin}</small></button>`).join('')}
 <button class="card channel" data-action="source"><div class="row">${pict('Cpu','violet',22)}${badge(dataSource(),source==='demo'?'violet':SerialInput.connected?'green':'gray')}</div><h3>Input source</h3><strong>${source==='demo'?'Simulator':'ESP32'}</strong><small>${source==='demo'?'Sample every 3 seconds':'USB · '+usbPrefs.baud+' baud'}</small></button></div>
 ${sampleTable(samples.slice(-8),'Latest samples')}`;
}
function sensorDetail(k){
 const o=channels.find(c=>c.key===k),x=latest();
 show(o.name,`<div class="textblock"><div class="row">${pict(o.icon,o.color,22)}<strong>${value(k,x?.raw[k])}</strong></div><p>${o.role}.</p>
 <div class="detail-lines"><div>Hardware<b>${o.device}</b></div><div>ESP32 GPIO<b>${o.pin}</b></div><div>Status<b>${x?.trace.enabled[k]===false?'Disabled':x?.warnings[k]||x?.flags[k]||(x?'Online':'Waiting')}</b></div><div>Health score<b>${healthValue(x,k)}</b></div><div>Reading reliability<b>${fmt(x?.quality[k],0)}%</b></div></div>
 <p>${x?when(x.ts):'Awaiting the first frame'}</p><a class="btn primary" href="#health" data-action="close">Sensor health</a></div>`);
}
function healthValue(x,k){return x?.trace.enabled[k]===false?'—':x&&x.ts-x.first>=15000?fmt(x.health[k],1)+'%':'Learning'}
function health(){
 const x=latest();
 return `${summary(x)}<article class="card"><div class="row wrap"><h2>Sensor diagnostics</h2>${btn('How scores work','guide','CircleHelp','link')}</div>
 <div class="table-wrap"><table><thead><tr><th>Input</th><th>Reading</th><th>Sensor health</th><th>Reading reliability</th><th>Condition</th></tr></thead><tbody>
 ${channels.map(({key:k,name,icon:ic,color})=>`<tr><td><button class="inline" data-channel="${k}">${pict(ic,color)}${name}</button></td><td>${value(k,x?.raw[k])}</td><td>${healthValue(x,k)}</td><td>${fmt(x?.quality[k],0)}%</td><td>${badge(x?.trace.enabled[k]===false?'Disabled':x?.warnings[k]||x?.flags[k]||(x?'Healthy':'Waiting'),!x||!x.trace.enabled[k]?'gray':!x.valid[k]?'red':x.warnings[k]||x.flags[k]?'amber':'green')}</td></tr>`).join('')}</tbody></table></div></article>
 <article class="card"><div class="row wrap"><h2>Cross-verification</h2><span class="muted">Tolerance ±${config.tolerance} cm</span></div>
 <div class="pairs">${[['uf','Ultrasonic and float','Height difference'],['uc','Ultrasonic and contact','High-water check'],['fc','Float and contact','High-water check']].map(([k,n,s])=>`<div>${icon('Waypoints',22)}<strong>${n}</strong><small>${s}${k==='uf'?' · '+fmt(x?.gap,2)+' cm':''}</small>${badge(x?.links[k]==null?'No comparison':x.links[k]?'Agree':'Disagree',x?.links[k]==null?'gray':x.links[k]?'green':'amber')}</div>`).join('')}</div><p>Rain and temperature describe the surroundings. Only the ultrasonic sensor, float and contact probe contribute to the level decision.</p></article>`;
}
function alertsPage(){
 let list=alerts.filter(a=>filter==='all'||(filter==='pending'?!a.ack:!!a.ack));
 return `<article class="card"><div class="row wrap"><h2>Alert history</h2><div class="segments filters">${[['all','All'],['pending','Pending'],['ack','Acknowledged']].map(([k,v])=>`<button data-filter="${k}" aria-pressed="${filter===k}">${v}</button>`).join('')}</div></div>${alertRows(list)}</article>`;
}
function sampleTable(items,title){
 return `<article class="card"><div class="row wrap"><h2>${title}</h2><small>${source==='demo'?'Demo readings':'USB readings'}</small></div>
 <div class="table-wrap"><table><thead><tr><th>Timestamp</th><th>Fused level</th><th>Ultrasonic</th><th>Float</th><th>Contact</th><th>Temp.</th><th>Rain</th><th>Reliability</th></tr></thead>
 <tbody>${items.slice().reverse().map(s=>`<tr><td>${when(s.ts)}</td><td><b>${fmt(s.level)} cm</b></td>${keys.map(k=>`<td>${value(k,s.raw[k])}</td>`).join('')}<td>${fmt(s.confidence,0)}%</td></tr>`).join('')}</tbody></table>${items.length?'':'<div class="nothing">Waiting for readings</div>'}</div></article>`;
}
function analytics(){
 const data=rangeSamples(duration),levels=data.map(s=>s.level).filter(Number.isFinite);
 return `<div class="chart-tools"><div class="segments metrics">${[['level','Water level'],['compare','Compare sensors'],['confidence','Reliability'],['t','Temperature']].map(([k,v])=>`<button data-metric="${k}" aria-pressed="${metric===k}">${v}</button>`).join('')}</div></div>
 <section class="analytics">${trendBlock(true)}</section>
 <article class="card summary-data"><div>Average level<strong>${fmt(average(levels))} cm</strong></div><div>Highest level<strong>${fmt(Math.max(...levels))} cm</strong></div><div>Lowest level<strong>${fmt(Math.min(...levels))} cm</strong></div><div>Samples in range<strong>${data.length.toLocaleString()}</strong></div></article>
 ${sampleTable(data.slice(-12),'Most recent readings')}`;
}
function settings(){
 return `<form id="settings-form" class="card">
 <div class="row"><h2>Reservoir settings</h2>${btn('Use defaults','defaults','RotateCcw','link')}</div>
 <div class="form-grid">
 <label>Reservoir name<input required maxlength="32" name="name" value="${escapeText(config.name)}"></label>
 <label>Reservoir depth (cm)<input type="number" name="depth" required min="1" max="500" step="0.1" value="${config.depth}"></label>
 <label>High-water threshold (cm)<input type="number" name="limit" required min=".1" max="499.9" step=".1" value="${config.limit}"><small>Match the height of the contact probe.</small></label>
 <label>Sensor tolerance (cm)<input type="number" name="tolerance" required min=".1" max="499.9" step=".1" value="${config.tolerance}"><small>Largest allowed difference between height readings.</small></label>
 </div>
 <p>Dimensions and thresholds are prototype settings. Saving a calibration change starts a new sample history. Export existing readings first if you need them.</p>
 <button hidden type="submit">Save changes</button></form>
 <article class="card"><div class="row wrap"><h2>Data source</h2>${btn('Change source','source','Cable')}</div><p>${source==='demo'?'Demo mode uses synthetic data. Connect a compatible ESP32 to display physical sensor readings.':'USB mode reads the ESP32 serial stream. Data stays in this browser session.'}</p>
 ${serialGuide()}</article>
 <article class="card"><div class="row wrap"><h2>Local data</h2>${btn('Export CSV','export','Download')}</div><p>The dashboard keeps up to 12,000 readings in memory. Recent demo samples and alert acknowledgements are saved in this browser. USB history is session-only.</p></article>`;
}
function serialGuide(){ return setupLinks() }
function show(title,body,wide=false){
 dialog.classList.toggle('wide',wide);dialog.innerHTML=`<div class="row"><h2 id="dialog-title">${title}</h2>${mini('Close dialog','close','X')}</div>${body}`;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
function guide(){
 show('Dashboard guide',`<div class="textblock"><p>AI Adaptive Multisensor Platform is a Group 12 EDI research prototype. Use it to compare sensor faults with actual changes in a test reservoir. Scores are illustrative, with no field validation.</p>
 <h3>Run a test</h3><p>Choose <b>Run simulation</b> in Overview. An obstruction raises only the ultrasonic reading. Rising water changes both heights and wets the contact probe. Stop the test to return to ordinary demo readings.</p>
 <h3>How the level is chosen</h3><p>The dashboard checks calibrated heights against each other, filters small changes and combines accepted heights using their profile weights. Adaptive mode adjusts weights using sensor health and reading quality. When they disagree, a matching contact state can support one reading. If neither one can be selected, the level is unavailable. A high-water decision requires two consistent high readings or a supported high reading and wet contact.</p>
 <h3>Reading reliability</h3><p>Two agreeing heights start at 100 points with a consistent contact check or 86 without it. A pair straddling the high threshold starts at 55. Their difference costs up to 15 points. A single height starts at 76 with contact support or 40 without it. Each result is scaled by the contributing readings’ quality. These scores are experimental indicators.</p>
 <h3>Sensor health</h3><p>Each sample has a quality target. A valid reading earns 100, unresolved disagreement earns 48, a suspected fault earns 12 and missing or invalid data earns zero. Health moves 10% toward a lower target or 2.5% toward a higher one at each sample. It appears after 15 seconds. Current quality uses that target scaled by a health factor between 0.85 and 1.</p>
 <h3>History and alerts</h3><p>Rate of rise is the level change over the last hour. Alerts stay pending until reviewed, even after the condition clears. Acknowledgement records review without changing sensor state. Demo and USB history are separate. Export a USB session before switching modes or closing the page.</p>
 <p>Monitoring only. This dashboard sends no actuator commands or external notifications.</p></div>`,true);
}
function simulate(){
 if(source!=='demo')return;
 show('Run simulation',`<p>Choose a scenario to replace the incoming demo readings. The test continues until you stop it.</p><div class="trials">${Object.entries(trials).map(([k,[title,detail,ic]])=>`<button data-scenario="${k}">${pict(ic,'violet')}<div><strong>${title}</strong><small>${detail}</small></div></button>`).join('')}</div>`,true);
}
function sourceDialog(){dialog.close();go('device')}
function toast(s){
 clearTimeout(noticeTimeout);const el=$('#toast');el.textContent=s;el.classList.add('visible');
 noticeTimeout=setTimeout(()=>el.classList.remove('visible'),3500);
}
function redraw(){
 const runner={device:devicePage,overview,live,health,analytics,alerts:alertsPage,settings,adaptive:adaptivePage,automation:automationPage,explain:explainPage,library:libraryPage};
 content.innerHTML=runner[page]();if(page==='device')paintDevice();else plot();
}
function update(){
 if(!currentId)return;
 updateHeading();
 if(page==='device'||page==='library'||page==='automation'||(page==='explain'&&held))return;
 if(page==='settings'||dialog.open||document.body.classList.contains('open')||content.querySelector('button:active'))return;
 const inspecting=content.querySelector('.plot:hover,.plot:focus-visible');
 let scroll=$('.table-wrap')?.scrollLeft;
 if(page==='overview'){
  $('.top-grid').innerHTML=hero(latest())+metrics(latest());
  refreshAutomationViews();
  $('.sensor-rows').innerHTML=(()=>{let d=document.createElement('div');d.innerHTML=statusCard(latest());return d.querySelector('.sensor-rows').innerHTML})();
  if(!inspecting)plot();
  if(alerts[0]?.id!==lastText){$('.recent').innerHTML=`<div class="row"><h2>Recent alerts</h2><a class="link" href="#alerts">View all</a></div>`+alertRows(alerts.slice(0,3));lastText=alerts[0]?.id}
 }else if(!inspecting&&(page!=='alerts'||alerts[0]?.id!==lastText)){redraw();lastText=alerts[0]?.id}
 if(scroll&&$('.table-wrap'))$('.table-wrap').scrollLeft=scroll;
}
function route(){
 const k=location.hash.slice(1);
 if(!workspace)return;
 if(k==='systems'){backToSystems().catch(fail);return}
 if(!currentId){systemPicker();return}
 page=Object.hasOwn(routes,k)?k:'overview';
 held=null; dialog.close();document.body.classList.remove('open');document.title=routes[page][0]+' · AI Adaptive Multisensor Platform';
 sidebar();header();redraw();window.scrollTo(0,0);
 if(page==='library')loadFiles();
}
function download(){
 const rows=page==='analytics'?rangeSamples(duration):samples;
 if(!rows.length){toast('No samples to export yet');return}
 const csv=[['timestamp_iso','source','simulation','ultrasonic_cm','float_cm','contact','temperature_c','rain','fused_cm','reading_reliability_pct','decision','ultrasonic_health_pct','float_health_pct','contact_health_pct','temperature_health_pct','rain_health_pct','distance_cm','float_adc','contact_adc','rain_adc','usb_state'],...rows.map(s=>[new Date(s.ts).toISOString(),source,s.mode,...keys.map(k=>s.raw[k]),s.level==null?'':s.level.toFixed(2),s.confidence,s.decision,...keys.map(k=>s.ts-s.first>=15000?round1(s.health[k]):''),...rawFields.map(k=>s.device?.[k]??''),s.usbState||''])];
 const blob=new Blob([csv.map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'});
 const a=document.createElement('a');a.download='AI-Adaptive-Multisensor-Platform-'+source+'-'+new Date().toISOString().slice(0,10)+'.csv';a.href=URL.createObjectURL(blob);a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),1500);toast('Exported '+rows.length.toLocaleString()+' samples');
}
function ack(id){
 const now=Date.now();alerts.forEach(a=>{if(!a.ack&&(!id||a.id===id))a.ack=now});
 saveHistory();dialog.close();updateHeading();redraw();toast(id?'Alert acknowledged':'All alerts acknowledged');
}
function alertDetail(id){
 const a=alerts.find(a=>a.id===id);if(!a)return;
 show(escapeText(a.title),`<div class="textblock"><p>${when(a.ts)} · ${a.tag?'Simulation':dataSource()}</p><p>${escapeText(a.description)}</p>${a.ack?`<p>Reviewed on ${when(a.ack)}</p>`:`<button class="btn primary" data-ack="${id}">Acknowledge</button>`}</div>`);
}
async function configSave(form){
 const values=cleanValues(form);uniqueName(values,currentId);
 const reset=['limit','depth','tolerance'].some(k=>values[k]!==config[k]);
 await saveWorkspace(s=>Object.assign(s,values));
 scope=(offline?'offline':identity.email)+'.'+currentId+'.'+[values.depth,values.limit,values.tolerance].join('-')+'.';
 refreshConfig(reset);toast('Settings saved');
}
const actions={
  simulate,guide,source:sourceDialog,export:download,
  ackall:()=>show('Acknowledge all alerts?',`<p>This marks all pending alerts in the current data source as reviewed.</p><div class="dialog-foot">${btn('Cancel','close')}${btn('Acknowledge all','confirm-ack','CheckCheck','btn primary')}</div>`),
  'confirm-ack':()=>ack(),menu:()=>{document.body.classList.add('open');$('#nav a').focus()},
  'close-nav':()=>document.body.classList.remove('open'),
  close:()=>dialog.close(),dark:()=>{dark=!dark;persist('dark',dark);sidebar();plot()},
  stop:()=>{held=null;changeTrial('');saveHistory();header();redraw();toast('Standard demo readings resumed')},
  save:()=>$('#settings-form')?.requestSubmit(),
  defaults:()=>{for(const [k,v] of Object.entries(defaults)){let el=$('#settings-form').elements.namedItem(k);el.value=v;el.setCustomValidity('')}toast('Select Save changes to apply defaults')}
};
document.addEventListener('click',e=>{
 const el=e.target.closest('button,a,[data-action]');if(!el)return;
 const d=el.dataset;
 if(el.tagName==='A')document.body.classList.remove('open');
 if(d.action&&Object.hasOwn(actions,d.action))actions[d.action]();
 if(d.channel)sensorDetail(d.channel);
 if(d.range){duration=+d.range;redraw()}
 if(d.metric){metric=d.metric;redraw()}
 if(d.filter){filter=d.filter;redraw()}
 if(d.alert)alertDetail(d.alert);
 if(d.ack)ack(d.ack);
 if(d.scenario&&source==='demo'){
  held=null;dialog.close();changeTrial(d.scenario);saveHistory();header();redraw();window.scrollTo(0,0);
 }
});
document.addEventListener('input',e=>{if(e.target.form?.id==='settings-form'){for(let el of e.target.form.elements)el.setCustomValidity('')}});
document.addEventListener('submit',e=>{if(e.target.id==='settings-form'){e.preventDefault();configSave(e.target).catch(fail)}});
dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.body.classList.remove('open')});
window.addEventListener('hashchange',route);
window.addEventListener('resize',plot);
window.addEventListener('pagehide',saveHistory);
setInterval(()=>{
 const now=Date.now();
 if(!currentId)return;
 if(source==='demo'){record(demoFrame(now),now);update()}

},3000);
setInterval(saveHistory,30000);
setInterval(()=>{if(currentId&&source==='usb')checkUSB()},500);

