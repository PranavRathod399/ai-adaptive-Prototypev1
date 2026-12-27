'use strict';
const sizeText=n=>n<1024?n+' B':n<1048576?fmt(n/1024)+' KB':fmt(n/1048576)+' MB';
const fieldSelect=(sensor,allowAll=true)=>`<label>Sensor<select name="sensor">${(allowAll?[{key:'all',name:'All sensors'},...channels]:channels).map(c=>`<option value="${c.key}" ${c.key===sensor?'selected':''}>${c.name}</option>`).join('')}</select></label>`;
const fieldButtons=title=>`<span class="form-error" role="alert"></span><div class="dialog-foot">${btn('Cancel','close')}<button class="btn primary" type="submit">${title}</button></div>`;
const toolButton=(attr,id,name,ico)=>`<button type="button" class="mini" aria-label="${name}" title="${name}" data-${attr}="${id}">${icon(ico,17)}</button>`;
const active=p=>sys().active[p.sensor]===p.id;
function libraryPage(){
 const match=x=>librarySensor==='all'||x.sensor===librarySensor;
 const profiles=sys().profiles.filter(match),list=files.filter(match);
 return `<div class="row wrap"><div class="segments metrics"><button data-tab="profiles" aria-pressed="${libraryTab==='profiles'}">Profiles (${profiles.length})</button><button data-tab="files" aria-pressed="${libraryTab==='files'}">Files${filesReady?' ('+list.length+')':''}</button></div>${btn('Add file','add-file','Upload')}</div>
 ${sensorTabs(librarySensor,'library-sensor',true)}
 ${libraryTab==='profiles'?`<div class="profile-grid">${profiles.map(p=>{
 const c=byKey(p.sensor),o=p.opts;
 return `<article class="card profile-card"><div class="row"><div class="inline">${pict(c.icon,c.color)}<small>${c.name}</small></div>${active(p)?badge(o.enabled?'Active':'Disabled',o.enabled?'green':'gray'):badge('Saved','violet')}</div>
 <h2>${escapeText(p.title)}</h2><p>${escapeText(p.description||c.role)}</p>
 <div class="profile-props">${['u','f','t'].includes(p.sensor)?`Offset ${o.offset>0?'+':''}${fmt(o.offset,2)} ${p.sensor==='t'?'°C':'cm'} · Response ${Math.round(o.alpha*100)}%`:p.sensor==='r'?'Context only':'High threshold · '+config.limit+' cm'}</div>
 <div class="row"><div class="inline">${toolButton('profile-edit',p.id,'Edit profile','Pencil')}${toolButton('profile-copy',p.id,'Duplicate profile','Copy')}${!active(p)?toolButton('profile-remove',p.id,'Remove profile','Trash2'):''}</div>${active(p)?`<a href="#adaptive" class="link" data-go-adapt="${p.sensor}">Inspect</a>`:`<button class="link" data-profile-apply="${p.id}">Activate</button>`}</div></article>`
 }).join('')}</div>`:`<article class="card"><div class="row wrap"><h2>Sensor files</h2>${btn('Refresh','reload-files','RefreshCw','link')}</div>
 <p>Store source code, calibration files and experiment notes. Only active profiles change how readings are processed. Uploaded code stays inactive.</p>
 ${fileError?`<p class="form-error">${escapeText(fileError)}</p>`:!filesReady?'<div class="nothing">Loading files…</div>':list.length?list.map(f=>`<div class="file-row">${pict('FileText','blue')}<div class="file-info"><strong>${escapeText(f.name)}</strong><small>${byKey(f.sensor)?.name||'All sensors'} · ${sizeText(f.size)} · ${when(f.updated)}</small></div>
 <div class="inline">${toolButton('file-edit',f.id,'Edit file','Pencil')}${toolButton('file-download',f.id,'Download file','Download')}${toolButton('file-remove',f.id,'Remove file','Trash2')}</div></div>`).join(''):`<div class="nothing file-empty">${icon('FolderOpen',26)}No files for this selection</div>`}</article>`}`;
}
function ruleFields(k,o){
 return `<label class="check-line"><input type="checkbox" name="enabled" ${o.enabled?'checked':''}>Use this input in the system</label>
 ${['c','r'].includes(k)?`<p>${k==='c'?'This input checks the configured high-water threshold. Adjust the probe height in Settings.':'Rain is environmental context. It never contributes to the height estimate.'}</p>`:`<div class="form-grid">
 <label>Offset (${k==='t'?'°C':'cm'})<input name="offset" type="number" min="-500" max="500" step=".01" required value="${o.offset}"></label>
 <label>Baseline response (%)<input name="alpha" type="number" min="10" max="100" required value="${Math.round(o.alpha*100)}"></label>
 ${k!=='t'?`<label>Base weight<input name="weight" type="number" min=".1" max="2" step=".01" required value="${o.weight}"></label>`:''}</div>
 <small>A faster response follows new readings more closely. Adaptive mode reduces the response to isolated changes.</small>`}`;
}
function editProfile(id,copy=false){
 const p=sys().profiles.find(q=>q.id===id),k=p?.sensor||(librarySensor==='all'?'u':librarySensor),existing=p&&!copy;
 show(existing?'Edit profile':copy?'Duplicate profile':'Add profile',`<form id="profile-form" class="editor" data-id="${existing?id:''}">
 ${existing?`<input type="hidden" name="sensor" value="${k}"><div class="inline">${pict(byKey(k).icon,byKey(k).color)}<strong>${byKey(k).name}</strong></div>`:fieldSelect(k,false)}
 <label>Profile name<input required maxlength="60" name="title" autofocus value="${escapeText(p?p.title+(copy?' copy':''):'')}" placeholder="e.g. Wave smoothing"></label>
 <label>Description<textarea name="description" rows="2" maxlength="1500" placeholder="How this profile should be used">${escapeText(p?.description||'')}</textarea></label>
 <div id="rules">${ruleFields(k,p?.opts||basicOptions())}</div>
 ${existing&&active(p)?'<small>Saving updates the active sensor immediately.</small>':'<label class="check-line"><input type="checkbox" name="activate">Activate on save</label>'}
 ${fieldButtons(existing?'Save changes':'Save profile')}</form>`,true);
}
async function saveProfile(form){
 const id=form.dataset.id,d=new FormData(form),sensor=d.get('sensor'),title=d.get('title').trim();
 if(!title)throw Error('Enter a profile name.');
 if(sys().profiles.some(p=>p.id!==id&&p.sensor===sensor&&p.title.toLowerCase()===title.toLowerCase()))throw Error('Choose a different name for this sensor.');
 const opts={enabled:d.has('enabled'),weight:Number(d.get('weight')||1),alpha:Number(d.get('alpha')||75)/100,offset:Number(d.get('offset')||0)};
 const p={id:id||uid(),sensor,title,description:d.get('description').trim(),opts};
 await saveWorkspace(s=>{
   if(id)s.profiles[s.profiles.findIndex(a=>a.id===id)]=p;
   else s.profiles.push(p);
   if(d.has('activate'))s.active[sensor]=p.id;
 });
 dialog.close();librarySensor=sensor;libraryTab='profiles';
 if(active(p))refreshConfig();else redraw();
 toast('Profile saved');
}
async function useProfile(id){
 const p=sys().profiles.find(v=>v.id===id);
 await saveWorkspace(s=>{s.active[p.sensor]=id});
 refreshConfig();toast('Active profile updated');
}
function removeDialog(item,isFile){
 show(isFile?'Remove file?':'Remove profile?',`<p>Remove <b>${escapeText(item.name||item.title)}</b> from ${escapeText(config.name)}? This cannot be undone.</p><form class="editor" id="remove-form" data-type="${isFile?'file':'profile'}" data-id="${item.id}">${fieldButtons('Remove')}</form>`);
}
async function removeItem(form){
 const id=form.dataset.id;
 if(form.dataset.type==='file'){
  if(offline)await localFiles('delete',id);
  else await requestAPI('files/'+id,{method:'DELETE'});
  files=files.filter(f=>f.id!==id);
 }else await saveWorkspace(s=>{
   if(Object.values(s.active).includes(id))throw Error('Activate another profile for this sensor first.');
   s.profiles=s.profiles.filter(p=>p.id!==id);
 });
 dialog.close();redraw();toast('Removed');
}
let attachmentMigration;
function migrateAttachments(){
 if(attachmentMigration)return attachmentMigration;
 attachmentMigration=(async()=>{
  if(!indexedDB.databases)return;
  const oldName='hydrosense-local-attachments',newName='ai-adaptive-multisensor-platform-local-attachments';
  if(!(await indexedDB.databases()).some(d=>d.name===oldName))return;
  const open=name=>new Promise((resolve,reject)=>{
   const r=indexedDB.open(name,1);
   r.onupgradeneeded=()=>r.result.createObjectStore('files',{keyPath:'id'}).createIndex('system','system');
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const old=await open(oldName);
  let records;
  try{records=await new Promise((resolve,reject)=>{
   const r=old.transaction('files').objectStore('files').getAll();
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  })}finally{old.close()}
  const db=await open(newName);
  try{await new Promise((resolve,reject)=>{
   const tx=db.transaction('files','readwrite'),store=tx.objectStore('files');
   for(const record of records){const q=store.get(record.id);q.onsuccess=()=>{if(!q.result)store.put(record)}}
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  })}finally{db.close()}
 })().catch(()=>{});
 return attachmentMigration;
}
async function localFiles(action,arg){
 await migrateAttachments();
 return new Promise((resolve,reject)=>{
  const dbReq=indexedDB.open('ai-adaptive-multisensor-platform-local-attachments',1);
  dbReq.onupgradeneeded=()=>dbReq.result.createObjectStore('files',{keyPath:'id'}).createIndex('system','system');
  dbReq.onerror=()=>reject(Error('Browser file storage is unavailable.'));
  dbReq.onsuccess=()=>{
   const db=dbReq.result,tx=db.transaction('files',['get','list'].includes(action)?'readonly':'readwrite'),store=tx.objectStore('files');
   const query=action==='list'?store.index('system').getAll(arg):store[action](arg);
   tx.oncomplete=()=>{db.close();resolve(query.result)};
   tx.onabort=()=>{db.close();reject(Error('Unable to save this file. Check browser storage permissions and space.'))};
  };
 });
}
async function loadFiles(){
 const n=++fileEpoch,id=currentId;fileError='';
 try{
   let data=offline?(await localFiles('list',id)).map(({blob,...meta})=>meta):(await requestAPI('files?system='+id)).files;
   if(n!==fileEpoch)return;
   files=data.sort((a,b)=>b.updated-a.updated);filesReady=true;
 }catch(e){if(n===fileEpoch)fileError=e.message}
 if(n===fileEpoch&&page==='library')redraw();
}
const getBlob=async f=>offline?(await localFiles('get',f.id)).blob:await requestAPI('files/'+f.id,{},true);
async function downloadFile(f){
 const blob=await getBlob(f);const a=document.createElement('a');
 a.href=URL.createObjectURL(blob);a.download=f.name;a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
async function fileForm(f){
 const textFile=f&&/\.(txt|md|log|tsv|csv|json|html|css|js|ts|py|cpp|c|h|ino|yaml|xml|rs|go|sql|java|sh|m|toml|yml)$/i.test(f.name)&&f.size<=256*1024;
 let body=null;
 if(textFile)try{body=new TextDecoder('utf-8',{fatal:true}).decode(await (await getBlob(f)).arrayBuffer())}catch{}
 show(f?'Edit file':'Add file',`<form id="file-form" data-id="${f?.id||''}" class="editor">
 <label>${f?'Replace file (optional)':'Select a file'}<input type="file" name="upload" ${f?'':'required'}><small>Up to 5 MB per file</small></label>
 <label>File name<input name="name" required maxlength="255" value="${escapeText(f?.name||'')}"></label>${fieldSelect(f?.sensor||librarySensor)}
 ${body==null?'':`<label>File contents<textarea name="body" spellcheck="false" class="source-editor" rows="10">${escapeText(body)}</textarea></label>`}
 <small>Text files up to 256 KB can be edited here. Uploaded code is stored without execution.</small>
 ${fieldButtons(f?'Save changes':'Add file')}</form>`,body!==null);
}
async function saveFile(form){
 const d=new FormData(form),name=d.get('name').trim(),sensor=d.get('sensor'),id=form.dataset.id,f=files.find(item=>item.id===id);
 if(!name||/[\\/]/.test(name)||name==='.'||name==='..')throw Error('Provide a valid file name.');
 let blob=form.elements.upload.files[0];
 if(!blob&&form.elements.body&&form.elements.body.value!==form.elements.body.defaultValue)blob=new Blob([form.elements.body.value],{type:'text/plain'});
 if(!blob&&!f)throw Error('Choose a file to add.');
 if(blob?.size>5242880)throw Error('Files must be 5 MB or smaller.');
 let meta;
 if(offline){
   if(!blob)blob=await getBlob(f);
   meta={id:f?.id||uid(),system:currentId,name,sensor,size:blob.size,updated:Date.now()};
   await localFiles('put',{...meta,blob});
 }else{
   const params=new URLSearchParams({system:currentId,sensor,name});
   const url='files'+(id?'/'+id:'')+'?'+params;
   meta=(await requestAPI(url,{method:id?(blob?'PUT':'PATCH'):'POST',body:blob||undefined,headers:{'Content-Type':'application/octet-stream'}})).file;
 }
 files=[meta,...files.filter(i=>i.id!==meta.id)];filesReady=true;fileError='';
 libraryTab='files';librarySensor=meta.sensor;dialog.close();redraw();toast(f?'File updated':'File added');
}
Object.assign(actions,{'add-profile':()=>editProfile(),'add-file':()=>fileForm().catch(fail),'reload-files':loadFiles});
document.addEventListener('click',e=>{
 const b=e.target.closest('button,a');if(!b)return;const d=b.dataset;
 if(d.goAdapt)editingSensor=d.goAdapt;
 if(d.librarySensor){librarySensor=d.librarySensor;redraw()}
 if(d.tab){libraryTab=d.tab;redraw()}
 if(d.profileEdit)editProfile(d.profileEdit);
 if(d.profileCopy)editProfile(d.profileCopy,true);
 if(d.profileApply)useProfile(d.profileApply).catch(fail);
 if(d.profileRemove)removeDialog(sys().profiles.find(p=>p.id===d.profileRemove),false);
 const f=files.find(v=>v.id===(d.fileDownload||d.fileEdit||d.fileRemove));
 if(f&&d.fileEdit)fileForm(f).catch(fail);
 if(f&&d.fileDownload)downloadFile(f).catch(fail);
 if(f&&d.fileRemove)removeDialog(f,true);
});
document.addEventListener('change',e=>{
 const el=e.target,form=el.form;
 if(form?.id==='profile-form'&&el.name==='sensor')$('#rules').innerHTML=ruleFields(el.value,basicOptions());
 if(form?.id==='file-form'&&el.name==='upload'){
  if(el.files[0])form.elements.namedItem('name').value=el.files[0].name;
  if(form.elements.body)form.elements.body.disabled=!!el.files[0];
 }
});
document.addEventListener('submit',async e=>{
 const form=e.target,handler={'profile-form':saveProfile,'file-form':saveFile,'remove-form':removeItem}[form.id];
 if(!handler)return;
 e.preventDefault();const submit=form.querySelector('[type=submit]');submit.disabled=true;
 try{await handler(form)}catch(e){fail(e)}finally{submit.disabled=false}
});
