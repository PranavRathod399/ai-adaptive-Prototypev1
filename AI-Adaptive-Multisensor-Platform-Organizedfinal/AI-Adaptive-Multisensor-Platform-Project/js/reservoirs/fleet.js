'use strict';
// The reservoir workspace is the landing view.
systemPicker=function(){
 gate(true);page='systems';dialog.close();document.title='Reservoir dashboard · AI Adaptive Multisensor Platform';
 const systems=workspace.systems;
 portal.innerHTML=`<div class="fleet-shell">
 <header class="fleet-nav">${brand()}<div class="row"><span class="fleet-local">${icon('Database',16)} ${offline?'Local workspace':'Private workspace'}</span><button class="mini" data-action="fleet-dark" aria-label="Toggle dark mode">${icon(dark?'Sun':'Moon',19)}</button></div></header>
 <div class="fleet-main">
 <div class="fleet-heading"><div><div class="fleet-eyebrow">${icon('Waves',17)} Reservoir operations</div><h1>Reservoir dashboard</h1><p>Manage your reservoirs, connect sensors and review water levels.</p></div>${btn('Add reservoir','new-system','Plus','btn primary')}</div>
 <div class="fleet-summary">
 ${[['Layers',systems.length,'Reservoir systems'],['Ruler',systems.length?Math.max(...systems.map(s=>s.depth))+' cm':'—','Maximum configured depth'],['Usb','0','USB connections'],['Bell','0','Active alerts']].map(([ic,v,label])=>`<div class="fleet-stat">${pict(ic,'violet',19)}<div><small>${label}</small><strong>${v}</strong></div></div>`).join('')}
 </div>
 <div class="fleet-section"><div><h2>Reservoir systems</h2><p>Open a system to monitor its live sensor readings.</p></div><span class="fleet-count">${systems.length} systems</span></div>
 <div class="fleet-grid">${systems.map((s,i)=>`<article class="fleet-card">
 <div class="fleet-card-art"><div class="fleet-art-grid"></div><div><span class="fleet-tag">${icon('Waves',15)} Reservoir ${String(i+1).padStart(2,'0')}</span><h3>${escapeText(s.name)}</h3></div><div class="fleet-tank">${tank(null)}</div></div>
 <div class="fleet-card-body"><div class="fleet-card-status"><span class="status gray"><i></i>USB offline</span><button class="mini" title="Edit reservoir" aria-label="Edit ${escapeText(s.name)}" data-edit-system="${s.id}">${icon('Pencil',17)}</button></div>
 <div class="fleet-specs"><div><small>Water depth</small><strong>${s.depth} cm</strong></div><div><small>High level</small><strong>${s.limit} cm</strong></div><div><small>Tolerance</small><strong>${s.tolerance} cm</strong></div></div>
 <p class="fleet-sensors">${icon('Activity',16)} ${keys.filter(k=>activeProfile(s,k)?.opts.enabled).length} sensor channels enabled · ${s.adaptive?'Adaptive':'Direct'} filtering</p>
 <div class="fleet-actions"><button class="btn primary" data-system="${s.id}">${icon('LayoutDashboard',17)} Open dashboard</button><button class="btn" data-connect-system="${s.id}">${icon('Usb',17)} USB setup</button></div>
 <button class="link" data-demo-system="${s.id}">${icon('FlaskConical',15)} Preview simulation</button></div></article>`).join('')}</div>
 <div class="fleet-note">${icon('ShieldCheck',18)} Live measurements appear after connecting an ESP32. Each reservoir keeps its own calibration and algorithm profiles.</div>
 </div></div>`;
};
actions['fleet-dark']=()=>{dark=!dark;persist('dark',dark);document.documentElement.classList.toggle('dark',dark);systemPicker()};
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-connect-system]');
 if(b)openSystem(b.dataset.connectSystem,'device').catch(fail);
});
