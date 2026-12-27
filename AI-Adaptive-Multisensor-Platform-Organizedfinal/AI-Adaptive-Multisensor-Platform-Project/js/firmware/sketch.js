'use strict';
const toggles={u:'ENABLE_ULTRASONIC',f:'ENABLE_FLOAT',c:'ENABLE_CONTACT',r:'ENABLE_RAIN',t:'ENABLE_DS18B20'};
function saveLocalFile(text,name,type){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
function firmwareDialog(){
 const last=getStored(usbKey()+'.pins',['u']);
 show('ESP32 board sketch',`<form id="sketch-form" class="editor">
 <p>Use this sketch if the board needs firmware. Downloading it leaves the ESP32 unchanged. Uploading from Arduino IDE replaces the program on the board.</p>
 <label>Pin layout<select name="swap">${options({edi:'EDI · Float 34, contact 32',checked:'Checked circuit · Float 32, contact 34'},usbPrefs.swap?'checked':'edi')}</select></label>
 <div class="sketch-channels"><h3>Physically connected inputs</h3>
 ${channels.map(c=>`<label class="check-line"><input name="input" type="checkbox" value="${c.key}" ${last.includes(c.key)?'checked':''}>${pict(c.icon,c.color,16)}<span>${c.name}<small>${c.device}</small></span><small>GPIO <span data-io="${c.key}">${c.pin}</span></small></label>`).join('')}</div>
 <small>Only enable wired channels. Install OneWire and DallasTemperature in Arduino IDE if you enable the DS18B20. Read the wiring guide before uploading.</small>
 <small>Choose ESP32 Dev Module for a classic ESP32 DevKit. Close other serial readers during upload, then connect at 115200 baud in Auto mode.</small>
 <div class="form-error" role="alert"></div>
 <div class="row wrap">${btn('Wiring guide','guide-download','BookOpen','link')}<button class="btn primary" type="submit">${icon('Download',16)}Download .ino</button></div></form>`);
}
actions['guide-download']=()=>saveLocalFile(guideSource,'Sketch-guide.md','text/markdown');
document.addEventListener('change',e=>{
 if(e.target.form?.id!=='sketch-form'||e.target.name!=='swap')return;
 const pins=wirePins(e.target.value==='checked');
 for(const k of keys)$('[data-io="'+k+'"]').textContent=pins[k];
});
document.addEventListener('submit',e=>{
 const form=e.target;
 if(form.id!=='sketch-form')return;
 e.preventDefault();
 const d=new FormData(form),enabled=d.getAll('input'),swap=d.get('swap')==='checked';
 if(!enabled.length){form.querySelector('.form-error').textContent='Choose at least one connected sensor.';return}
 let sketch=firmwareSource.replace('#define USE_CHECKED_CIRCUIT 0','#define USE_CHECKED_CIRCUIT '+Number(swap));
 for(const k of keys)sketch=sketch.replace(new RegExp('#define '+toggles[k]+' +[01]'),'#define '+toggles[k]+' '+Number(enabled.includes(k)));
 persist(usbKey()+'.pins',enabled);
 saveLocalFile(sketch,'AIAdaptiveMultisensorESP32.ino','text/plain');
 dialog.close();toast('Sketch prepared. Upload it through Arduino IDE.');
});
