'use strict';
const byKey=k=>channels.find(c=>c.key===k);
const percent=v=>v==null?'—':fmt(v*100,1)+'%';
const exact=(k,v)=>v==null?'—':k==='u'||k==='f'?fmt(v,2)+' cm':value(k,v);
const sensorTabs=(selected,attr,all=false)=>`<div class="sensor-tabs">${(all?[{key:'all',name:'All sensors',icon:'Layers'},...channels]:channels).map(c=>`<button data-${attr}="${c.key}" aria-pressed="${c.key===selected}">${icon(c.icon,17)}${c.name}</button>`).join('')}</div>`;
function adaptivePage(){
 const x=latest(),s=sys(),k=editingSensor,c=byKey(k),tr=x?.trace,p=activeProfile(s,k),o=p.opts;
 const isHeight=k==='u'||k==='f',numeric=isHeight||k==='t';
 return `<article class="card automation-entry"><div class="inline">${pict('Workflow','violet',22)}<div><h2>Sensor automation</h2><small>Add a sensor by name and connect your n8n workflow.</small></div></div><a class="btn" href="#automation">Open n8n workspace ${icon('ArrowRight',16)}</a></article>
 <article class="card mode"><div class="row wrap"><div class="inline">${pict('SlidersHorizontal','violet',21)}<div><h2>Adaptive filtering</h2><small>${s.adaptive?'Response and fusion weights adapt to recent sensor behavior.':'Use calibrated readings and fixed weights. Cross-checks stay on.'}</small></div></div>
 <button class="inline toggle-mode" data-action="toggle-mode" role="switch" aria-checked="${s.adaptive}">${s.adaptive?'Enabled':'Disabled'} <span class="switch ${s.adaptive?'on':''}"></span></button></div></article>
 ${sensorTabs(k,'tune')}
 <section class="studio-grid"><article class="card profile-main">
 <div class="row wrap"><h2>${c.name}</h2>${badge(!o.enabled?'Disabled':x?.warnings[k]||x?.flags[k]||(x?'Online':'Waiting'),!o.enabled||!x?'gray':x?.warnings[k]||x?.flags[k]?'amber':'green')}</div>
 <p>${c.device} · GPIO ${c.pin}</p>
 <div class="reading-strip">${[['Raw input',tr?.input[k]],['Calibrated',tr?.calibrated[k]],['Filtered',tr?.filtered[k]]].map(([l,v])=>`<div><small>${l}</small><strong>${exact(k,v)}</strong></div>`).join('')}</div>
 <h3>Current contribution</h3>
 <p>${tr?.reasons[k]||'Waiting for a sensor reading.'}</p>
 ${numeric?meter('Current sample in filter',tr?.alpha[k],'#6452ed'):''}
 ${isHeight?meter('Weight in fused level',tr?.weights[k],'#16b991'):''}
 ${meter('Sensor health',x&&o.enabled&&x.ts-x.first>=15000?x.health[k]/100:null,'#428af9')}
 </article><article class="card"><div class="row wrap"><h2>Active profile</h2><a class="link" href="#library" data-go-sensor="${k}">Algorithm hub</a></div>
 <div class="profile-note"><strong>${escapeText(p.title)}</strong><p>${escapeText(p.description||c.role)}</p></div>
 <div class="detail-lines"><div>Input<b>${o.enabled?'Enabled':'Disabled'}</b></div>${numeric?`<div>Calibration offset<b>${o.offset>0?'+':''}${fmt(o.offset,2)} ${k==='t'?'°C':'cm'}</b></div><div>Baseline response<b>${percent(o.alpha)}</b></div>`:''}${isHeight?`<div>Base weight<b>${o.weight}×</b></div>`:''}<div>Role<b>${isHeight?'Height':k==='c'?'Threshold check':'Context'}</b></div></div>
 <a class="btn full" href="#explain">${icon('Workflow',16)}Inspect calculation</a></article></section>`;
}
function meter(label,v,color){
 return `<div class="meter"><div class="row"><span>${label}</span><b>${percent(v)}</b></div><div class="track"><i style="width:${bounded((v||0)*100,0,100)}%;background:${color}"></i></div></div>`;
}
function graph(x){
 const nodes=[['u',90,62,'Ultrasonic'],['f',370,62,'Float'],['c',230,217,'Contact']];
 return `<svg class="net" viewBox="0 0 460 269" role="img" aria-label="Sensor agreement graph">
 ${[['uf',0,1],['uc',0,2],['fc',1,2]].map(([k,i,j])=>{
 const [,a,b]=nodes[i],[,c,d]=nodes[j],ok=x.links[k];
 const col=ok==null?'var(--faint)':ok?'#0db388':'#ed9141';
 return `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${col}" stroke-width="2.5" stroke-dasharray="${ok?'0':'6 4'}"/><g transform="translate(${(a+c)/2},${(b+d)/2})"><circle r="14" fill="var(--card)" stroke="${col}" stroke-width="1.6"/><g transform="translate(-8,-8)" color="${col}">${icon(ok==null?'Minus':ok?'Check':'X',16)}</g></g>`
 }).join('')}
 ${nodes.map(([k,a,b,l])=>`<g transform="translate(${a},${b})"><rect x="-74" y="-37" width="148" height="74" rx="15" fill="var(--soft)" stroke="var(--stroke)"/><text text-anchor="middle" y="-7" fill="var(--sub)" font-size="15">${l}</text><text text-anchor="middle" y="18" fill="var(--text)" font-weight="650" font-size="18">${exact(k,x.trace.calibrated[k])}</text></g>`).join('')}</svg>`;
}
function explainPage(){
 const x=held||latest();
 if(!x)return `<article class="card nothing">Waiting for the first sample</article>`;
 const t=x.trace;
 return `<div class="row wrap inspector"><div class="inline">${badge(held?'Paused':source==='demo'?'Demo':lastPacket?'Live':'Offline',held?'amber':source==='demo'?'violet':lastPacket?'green':'gray')}<span>${when(x.ts)}</span></div>
 <div class="inline">${btn('Scoring guide','guide','BookOpen','link')}${btn(held?'Resume':'Freeze sample','freeze',held?'Play':'Pause')}</div></div>
 <article class="card verdict"><div class="row wrap"><div class="inline">${pict('Workflow','violet',22)}<h2>Fusion decision</h2></div>${badge(x.decision,x.tone)}</div>
 <div class="decision-line"><div><small>Fused level</small><strong>${fmt(x.level,2)} cm</strong></div><div><small>Reliability</small><strong>${fmt(x.confidence)}%</strong></div><p>${escapeText(x.note)}</p></div></article>
 <section class="studio-grid evidence-grid"><article class="card"><h2>Cross-sensor verification</h2>
 ${graph(x)}
 <div class="evidence-keys">${[['uf','Height agreement'],['uc','Ultrasonic and contact'],['fc','Float and contact']].map(([id,n])=>`<div class="row"><span>${n}</span>${badge(x.links[id]==null?'Unavailable':x.links[id]?'Agree':'Disagree',x.links[id]==null?'gray':x.links[id]?'green':'amber')}</div>`).join('')}</div></article>
 <article class="card"><div class="row"><h2>Calculation steps</h2><small>${t.adaptive?'Adaptive':'Direct'}</small></div>
 <div class="steps">${['Calibrate inputs','Verify agreement','Filter readings','Combine heights','Classify the result'].map((label,i)=>`<div class="step">${pict(['SlidersHorizontal','Waypoints','Activity','ChartColumn','ShieldCheck'][i],['blue','teal','orange','violet','teal'][i],17)}<div><strong>${label}</strong><p>${escapeText(t.steps[i])}</p></div></div>`).join('')}</div></article></section>
 <article class="card"><div class="row wrap"><h2>Sensor contributions</h2><a href="#adaptive" class="link">Adaptive sensors</a></div>
 <div class="table-wrap"><table><thead><tr><th>Input</th><th>Raw</th><th>Calibrated</th><th>Filtered</th><th>Weight</th><th>Reason</th></tr></thead><tbody>${channels.map(({key:k,name})=>`<tr><td>${name}</td><td>${exact(k,t.input[k])}</td><td>${exact(k,t.calibrated[k])}</td><td>${exact(k,t.filtered[k])}</td><td>${percent(t.weights[k])}</td><td>${t.reasons[k]}</td></tr>`).join('')}</tbody></table></div></article>`;
}
Object.assign(actions,{freeze:()=>{held=held?null:latest();redraw()},'toggle-mode':async()=>{try{await saveWorkspace(s=>{s.adaptive=!s.adaptive});refreshConfig();toast(sys().adaptive?'Adaptive filtering enabled':'Using direct readings')}catch(e){fail(e)}},tune:()=>editProfile(activeProfile(sys(),editingSensor).id)});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-tune],[data-go-sensor]');
 if(!b)return;
 if(b.dataset.tune){editingSensor=b.dataset.tune;redraw()}
 if(b.dataset.goSensor){librarySensor=b.dataset.goSensor;libraryTab='profiles'}
});
