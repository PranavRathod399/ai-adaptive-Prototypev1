'use strict';
// All sensor acquisition and calibration take place in this tab. No serial data is uploaded.
const rawFields=['distance_cm','float_adc','contact_adc','rain_adc'];
const formats={auto:'Auto · JSON / labels / CSV header',csv:'CSV · five columns',distance_cm:'One value · distance (cm)',u:'One value · ultrasonic height (cm)',f:'One value · float height (cm)',float_adc:'One value · float ADC',contact_adc:'One value · water contact ADC',rain_adc:'One value · rain ADC',c:'One value · contact (0/1)',r:'One value · rain (0/1)',t:'One value · temperature (°C)'};
const calFields=[
 ['emptyCm','Empty distance (cm)','distance_cm'],
 ['floatEmpty','Float at empty','float_adc'],['floatFull','Float at full','float_adc'],
 ['contactDry','Contact dry','contact_adc'],['contactWet','Contact wet','contact_adc'],
 ['rainDry','Rain plate dry','rain_adc'],['rainWet','Rain plate wet','rain_adc']
];
const wirePins=swap=>({u:'18 / 19',f:swap?'32':'34',c:swap?'34':'32',t:'4',r:'35'});
const usbKey=()=> 'serial.v3.'+(offline?'local':identity.email)+'.'+currentId;
const defaultSerial=()=>({baud:115200,mode:'auto',swap:false,cal:{}});
let usbPrefs=defaultSerial(),usbResetHistory=true,lastFields=null,received=0,portSince=0,lastGood=0,paintTimer;
let serialLine='';
const rawKeys={u:'distance_cm',f:'float_adc',c:'contact_adc',r:'rain_adc'};
function assignPins(){
 const pins=wirePins(usbPrefs.swap);for(const ch of channels)ch.pin=pins[ch.key];
}
function resetUSBWindow(){
 usbResetHistory=true;lastPacket=0;lastFields=null;lastGood=0;held=null;errMessage='';
}
function resetUSB(){
 clearTimeout(paintTimer);paintTimer=null;
 usbPrefs={...defaultSerial(),...getStored(usbKey(),{})};assignPins();
 resetUSBWindow();received=0;badPackets=0;portSince=0;serialLine='';
}
function saveUSBLimits(){
 assignPins();
 if(!persist(usbKey(),usbPrefs))toast('USB preferences will only last for this session.');
}
function signalState(){
 if(source==='demo')return ['Demo mode','violet'];
 if(connecting)return ['Opening port','gray'];
 if(!SerialInput.connected)return [received?'Disconnected':'Not connected','gray'];
 if(!lastPacket)return [errMessage?'No signal':'Listening','amber'];
 if(lastFields?.noEcho)return ['No echo','amber'];
 if(!latest()||!keys.some(k=>latest().valid[k]))return [rawFields.some(k=>lastFields?.[k]!=null)?'Raw data':'No measurement','amber'];
 return ['Receiving data','green'];
}
function usbBanner(){
 const [state,color]=signalState();
 const hint=errMessage||(!SerialInput.connected?'Connect a USB serial port to start reading your ESP32.':!lastPacket?'Port open. Waiting for a recognized sensor line.':color==='amber'?'No usable measurements yet. Inspect the raw values and calibration.':badPackets?'Skipped '+badPackets+' unreadable lines.':'');
 return hint?`<div class="notice ${color==='gray'?'violet':'amber'}">${icon('Usb')}<div>${escapeText(hint)}</div>${btn('ESP32 USB','source','','link')}</div>`:'';
}
function deviceHeader(){
 $('#banner').innerHTML='';
 $('#head').innerHTML=`<div class="heading">${mini('Open navigation','menu','Menu','mini mobile')}<div><div class="title"><h1>ESP32 USB</h1><div id="status"></div></div><div class="subtitle"><span>${escapeText(config.name)}</span><span id="updated">Serial connection</span></div></div></div>
 <div class="actions">${btn('Board sketch','firmware','FileDown')}${source==='demo'?btn('Back to demo','return-demo','FlaskConical','btn primary'):btn('Export CSV','export','Download','btn primary')}</div>`;
}
function options(items,v){
 return Object.entries(items).map(([key,label])=>`<option value="${key}" ${key==v?'selected':''}>${label}</option>`).join('');
}
function boardPic(){
 const pins=Array.from({length:19},(_,i)=>[6,100].map(x=>`<rect x="${x}" y="${19+i*8}" width="10" height="5.7" rx="1.1" fill="#c0a369"/><circle cx="${x+5}" cy="${21.8+i*8}" r="1.9" fill="#24254c"/>`).join('')).join('');
 return `<svg class="esp-art" viewBox="0 0 174 210" aria-hidden="true"><g transform="translate(29 8)">
 <rect x="0" y="6" width="116" height="178" rx="10" fill="#19184b"/>
 <rect y="1" width="116" height="178" rx="10" fill="#262846" stroke="#898ab8" stroke-width="1.5"/>
 <rect x="21" y="-5" width="74" height="109" rx="4" fill="#182037"/>
 <path d="M26 4h9v11h10V4h10v11h10V4h10v11h12V3" stroke="#d7b77b" stroke-width="3" fill="none"/>
 <rect x="23" y="22" width="70" height="80" fill="#c7d2eb" rx="3" stroke="#f0f1fd" stroke-width="2"/>
 <path d="M24 24h68v14L24 83Z" fill="#dfe6f4"/>
 <g fill="#565f84" text-anchor="middle" font-family="Inter, sans-serif"><text x="58" y="60" font-weight="750" font-size="15">ESP32</text><text x="58" y="72" font-size="7" letter-spacing="1">DEVKIT</text></g>
 ${pins}<path d="M57 104v56M33 106v14h51v-14M32 130h53M75 137v12H40v-12" stroke="#656891" stroke-width="1" fill="none"/>
 <rect x="47" y="118" width="22" height="21" rx="2" fill="#0c122b" stroke="#9aa2cb"/>
 <g fill="#adb5d7"><rect x="25" y="151" width="13" height="16" rx="2"/><rect x="78" y="151" width="13" height="16" rx="2"/><rect x="44" y="159" width="28" height="23" rx="2" fill="#cdd5ec"/></g>
 <g fill="#191e37"><circle cx="31.5" cy="159" r="4.7"/><circle cx="84.5" cy="159" r="4.7"/><rect x="47" y="176" width="22" height="4" rx="1"/></g>
 <circle cx="33" cy="113" r="3.2" fill="#66f6d4"/><circle cx="33" cy="113" r="7.5" fill="#66f6d4" opacity=".2"/>
 </g></svg>`
}
function setupLinks(){
 return `<details class="usb-guide"><summary>Compatible serial formats</summary><p>Send a line every 1–3 seconds with a newline at the end. Use a single line for each set of readings. Missing channels stay unavailable. JSON accepts a subset of the fields below.</p>
 <pre>{"ultrasonic_cm":19.3,"float_cm":19.1,"contact":false,"rain":false,"temp_c":24.6}</pre>
 <p>For raw data, use distance_cm, float_adc, contact_adc and rain_adc. Auto also accepts a labeled line such as <code>Distance: 32.5 cm</code>. An unlabelled number requires the matching one-value format.</p>
 <p>Five-column CSV uses ultrasonic height in cm, float height in cm, water contact, rain and temperature in °C. Use 0 for dry and 1 for wet. A distance is measured down from the sensor. A height is measured up from the bottom.</p></details>`;
}
function calEntry([id,name,key]){
 const dist=key==='distance_cm';
 return `<label>${name}<span class="cal-control"><input type="number" name="${id}" min="${dist?'.01':'0'}" max="${dist?'1000':'4095'}" step="${dist?'.01':'1'}" value="${usbPrefs.cal[id]??''}" placeholder="${dist?'cm':'ADC'}"><button type="button" data-capture="${id}" title="Capture current value for ${name}" aria-label="Capture current value for ${name}" disabled>${icon('ScanLine',16)}Use now</button></span></label>`;
}
function devicePage(){
 const streaming=SerialInput.connected;
 return `<div class="usb-layout"><section class="usb-link"><div class="usb-grid"></div><div class="usb-copy">
 <span class="eyebrow">${icon('Usb',19)}USB serial</span>
 <h2 id="usb-title"></h2><p id="usb-help"></p></div>${boardPic()}
 <div class="usb-numbers"><div>Sensor frames<strong id="usb-count">0</strong></div><div>Skipped lines<strong id="usb-skips">0</strong></div><div>Last frame<strong id="usb-clock">—</strong></div></div>
 </section>
 <article class="card port-settings"><div class="row"><h2>Connection settings</h2>${icon('Settings2',20)}</div>
 <div class="usb-selects"><label>Baud rate<select id="usb-baud" ${streaming?'disabled':''}>${options(Object.fromEntries([4800,9600,19200,38400,57600,115200,230400,460800,921600].map(n=>[n,n])),usbPrefs.baud)}</select></label>
 <label>Data format<select id="usb-mode" ${streaming?'disabled':''}>${options(formats,usbPrefs.mode)}</select></label></div>
 <div class="usb-call">${streaming?btn('Disconnect','disconnect','Unplug'):`<button type="button" class="btn primary" data-action="connect" ${connecting||!SerialInput.supported?'disabled':''}>${icon('Usb',18)}${connecting?'Choosing port…':'Connect ESP32'}</button>`}
 ${!streaming&&source!=='demo'?btn('Use demo','demo','FlaskConical','link'):streaming?`<a href="#live" class="link">Live monitoring</a>`:''}</div>
 <small>${streaming?'Readings stay in this tab. Export a CSV before leaving this system. Disconnect to change the port settings.':SerialInput.supported?'Close Arduino Serial Monitor first. Select the port that appears when you plug the ESP32 in.':'USB serial is unavailable in this browser. Open AI Adaptive Multisensor Platform directly in desktop Chrome or Edge.'}${!SerialInput.supported&&!offline?' <a class="link" href="/AI-Adaptive-Multisensor-Platform.html" download>Download offline dashboard</a>':''}</small>
 </article></div>
 <div id="usb-message" role="status" hidden></div>
 <article class="card usb-monitor"><div class="row wrap"><h2>Sensor readings</h2><span class="muted">Raw input and calibrated values</span></div><div id="usb-readings"></div>
 <details id="usb-inspector"><summary>Inspect serial output</summary><p>The last text line from the board appears here, including unrecognized formats. It stays in this tab. Check for private information before sharing it.</p><pre id="usb-line"></pre></details></article>
 <article class="card"><div class="row wrap"><h2>Sensor calibration</h2><a href="#settings" class="link">Depth · ${config.depth} cm</a></div>
 <p>Use a raw reading at each reference point, or type the measured value. If the board sends calibrated values, those take priority. These settings stay in this browser for this system.</p>
 <form id="usb-cal"><div class="cal-rows">
 ${[[0,1],[1,3],[3,5],[5,7]].map(([a,b],i)=>`<div class="cal-row"><div class="inline">${pict(['Radio','Waves','Droplet','CloudRain'][i],['violet','blue','teal','sky'][i])}<div><strong>${['Ultrasonic','Float','Water contact','Rain sensor'][i]}</strong><small>${i?'ADC · 0–4095':'Sensor face to empty bottom'}</small></div></div>${calFields.slice(a,b).map(calEntry).join('')}${!i?'<small>Height equals the empty distance minus the measured distance.</small>':''}</div>`).join('')}
 </div>
 <div class="cal-row wire-select"><label>Analog pin layout<select name="swap">${options({edi:'Float 34 · Contact 32',checked:'Float 32 · Contact 34'},usbPrefs.swap?'checked':'edi')}</select></label>
 <small>Choose the layout that matches the board sketch. To change GPIO assignments on the ESP32, upload the matching sketch.</small></div>
 <div id="cal-error" class="form-error" role="alert"></div>
 <div class="row wrap"><small>Changes apply to incoming frames.</small><button type="submit" class="btn primary">${icon('Check',16)}Save calibration</button></div></form></article>
 <article class="card"><div class="row wrap"><h2>Board setup</h2>${btn('Board sketch','firmware','FileDown','link')}</div>
 <p>Use the current sketch if it already sends compatible readings. For a new board, choose the wired sensors in Board sketch. The dashboard never writes to the ESP32.</p>
 ${setupLinks()}
 <details><summary>Port missing or no readings?</summary><p>Use a data-capable cable, try another USB socket and check Device Manager → Ports. Avoid ports marked Bluetooth. Check that the baud rate matches Serial.begin in the sketch and that no other app has the port open. If the board prints only numbers, choose the corresponding one-value format.</p></details></article>`;
}
function readings(){
 const x=source==='usb'&&lastPacket?latest():null;
 return channels.map(({key:k,name,device,pin,icon:ic,color})=>{
  const rawKey=rawKeys[k],v=x?.device?.[rawKey],out=x?.raw[k];
  const direct=x?.device?.[k];
  const original=v!=null?(rawKey==='distance_cm'?fmt(v,2)+' cm gap':v+' ADC'):exact(k,direct);
 const state=!x?'Waiting':!x.trace.enabled[k]?'Disabled':k==='u'&&x.device?.noEcho?'No echo':out==null&&v!=null?'Check calibration':x.warnings[k]||x.flags[k]||'Receiving';
  return `<div class="usb-row"><div class="inline">${pict(ic,color)}<div><strong>${name}</strong><small>${device} · GPIO ${pin}</small></div></div><div><small>Board input</small><b>${original}</b></div><div><small>Calibrated</small><b>${exact(k,x?.trace.calibrated[k])}</b></div>${badge(state,state==='Receiving'?'green':!x||state==='Disabled'?'gray':'amber')}</div>`;
 }).join('');
}
function paintDevice(){
 if(page!=='device'||!currentId||!$('#usb-title'))return;
 const [state,tone]=signalState(),isOpen=SerialInput.connected,any=!!lastPacket,good=state==='Receiving data';
 $('#status').innerHTML=badge(state,tone);
 $('#updated').textContent=usbPrefs.baud+' baud';
 const gap=lastFields?.distance_cm;
 $('#usb-title').textContent=gap!=null?fmt(gap,2)+' cm':good?'Reading your ESP32':any?'Check sensor inputs':isOpen?'Listening for data':'Connect your ESP32';
 $('#usb-help').textContent=gap!=null?'Measured distance from the ultrasonic sensor to the reflecting surface.':good?'Readings are coming directly from your board.':any?'Inspect the values below and calibrate any raw inputs.':isOpen?'Waiting for a valid line from the board.':'Use a USB data cable to connect your board to this computer.';
 $('#usb-count').textContent=received.toLocaleString();$('#usb-skips').textContent=badPackets.toLocaleString();
 $('#usb-clock').textContent=lastGood?clock(lastGood,true):'—';
 $('#usb-readings').innerHTML=readings();
 $('#usb-line').textContent=serialLine||'Waiting for a line of text…';
 const message=errMessage||(!SerialInput.supported?'Use the standalone HTML in desktop Chrome or Edge to connect a USB device.':source==='demo'?'This panel only shows physical inputs. Connecting the ESP32 pauses the demo and opens a separate USB session.':isOpen&&!any&&badPackets?'Lines are arriving but the format is unrecognized. Disconnect and check the baud rate and data format.':isOpen&&!any&&Date.now()-portSince>10000?'No complete sensor line received. Check the board sketch and USB connection.':any&&!good?'USB frames are arriving. No enabled channel has a usable reading yet. Check the sensor wiring, sketch and calibration.':'');
 const m=$('#usb-message');m.hidden=!message;m.className='notice '+(source==='demo'&&!errMessage?'violet':'amber');m.textContent=message;
 for(const [id,,key] of calFields){
  const b=$('[data-capture="'+id+'"]');if(b)b.disabled=!any||lastFields?.[key]==null;
 }
 const exportBtn=$('[data-action=export]');if(exportBtn)exportBtn.disabled=!received;
}
function scheduleUSB(){
 if(paintTimer)return;
 paintTimer=setTimeout(()=>{paintTimer=null;if(currentId&&source==='usb')update()},160);
}
function onFields(fields){
 if(source!=='usb'||!SerialInput.connected||!currentId)return;
 const now=Date.now();
 if(lastPacket&&now-lastPacket>10000)markMissing('Sensor stream paused for over 10 seconds.',true);
 const cal=DeviceDecoder.calibrate(fields,usbPrefs.cal,config.depth);
 lastGood=lastPacket=now;lastFields=fields;received++;errMessage='';
 if(fields.noEcho)errMessage='JSN-SR04T reports no echo. Check the sensor position, range and connection. Distance is unavailable.';
 else if(fields.distance_cm!=null&&cal.u==null)errMessage='Receiving distance. Enter the distance from the sensor face to the empty bottom under Sensor calibration to calculate water height.';
 const sample=record(cal,now);
 sample.device=fields;sample.usbState=fields.noEcho?'no_echo':'frame';
 scheduleUSB();
}
function markMissing(message,timeout=false){
 if(source!=='usb'||!currentId)return;
 errMessage=message;
 if(lastPacket){
   const ts=Date.now(),x=record(empty(),ts,false);
   x.usbState=timeout?'timeout':'disconnect';
   if(timeout)raise('ESP32 data paused',message,'amber',ts);
 }
 lastPacket=0;lastFields=null;previousReason='';usbResetHistory=true;
 if(!timeout)refreshPort();else update();
}
function refreshPort(){
 // Opening or closing a port must not erase calibration entries in progress.
 if(page==='device'){
   const card=document.querySelector('.port-settings');
   if(card){
     const tmp=document.createElement('div');tmp.innerHTML=devicePage();
     card.replaceWith(tmp.querySelector('.port-settings'));
     header();paintDevice();return;
   }
 }
 header();update();
}
function checkUSB(){
 if(lastPacket&&Date.now()-lastPacket>10000)markMissing('No valid frame for 10 seconds. Readings have been cleared until the stream resumes.',true);
 if(page==='device'&&SerialInput.connected&&!lastPacket)paintDevice();
}
async function connectUSB(){
 if(connecting||SerialInput.connected||!currentId)return;
 const token=currentId;
 try{
  connecting=true;errMessage='';
  const pending=SerialInput.connect(onFields,m=>{serialLine='';markMissing(m)},()=>{badPackets++;scheduleUSB()},usbPrefs,line=>{
    serialLine=line;scheduleUSB();
  });
  const button=$('[data-action=connect]');if(button)button.disabled=true;
  await pending;
  if(token!==currentId||!SerialInput.connected){await SerialInput.disconnect();return}
  if(source==='demo'){
    saveHistory();changeSource('usb');received=0;lastGood=0;
  }
  badPackets=0;held=null;lastPacket=0;lastFields=null;usbResetHistory=true;portSince=Date.now();previousReason='';
  saveUSBLimits();toast('USB port open. Waiting for data.');
 }catch(e){errMessage=e.message}
 finally{
  connecting=false;
  if(token===currentId)refreshPort();
 }
}
async function disconnectUSB(){
 serialLine='';
 try{await SerialInput.disconnect();markMissing('USB disconnected. You can export this session or reconnect the board.')}
 catch(e){errMessage=e.message;header();redraw()}
}
function startDemo(){
 if(SerialInput.connected||connecting)return;
 dialog.close();
 if(source!=='demo'){
  resetUSB();
  if(demoBackup)changeSource('demo');
  else {samples=[];alerts=[];source='demo';restore()}
 }
 go('overview');
}
function useDemo(){
 if(SerialInput.connected||connecting)return;
 if(source==='usb'&&received)show('Switch to demo?',`<p>Export your USB readings first if you need them. Switching clears the current USB session.</p><div class="dialog-foot">${btn('Export CSV','export','Download')}${btn('Switch to demo','confirm-demo','','btn primary')}</div>`);
 else startDemo();
}
function saveCalibration(form){
 const values={};const inputs=new FormData(form);
 const error=$('#cal-error');error.textContent='';
 for(const [id] of calFields){const v=inputs.get(id);if(v!==''&&v!=null)values[id]=Number(v)}
 for(const [a,b] of [['floatEmpty','floatFull'],['contactDry','contactWet'],['rainDry','rainWet']]){
   if(values[a]!=null&&values[b]!=null&&Math.abs(values[a]-values[b])<32){error.textContent='Each pair of ADC references must differ by at least 32 counts.';return}
 }
 if(values.emptyCm!=null&&values.emptyCm<config.depth){error.textContent='The distance from the sensor face to the empty bottom is less than the configured depth. Check your measurement or adjust the depth in Settings.';return}
 usbPrefs.cal=values;usbPrefs.swap=inputs.get('swap')==='checked';
 assignPins();usbResetHistory=true;
 toast(persist(usbKey(),usbPrefs)?'Calibration saved for incoming readings':'Calibration applies until you close this system');
 paintDevice();
}
document.addEventListener('submit',e=>{if(e.target.id==='usb-cal'){e.preventDefault();saveCalibration(e.target)}});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-capture]');if(!b)return;
 const [id,,key]=calFields.find(c=>c[0]===b.dataset.capture);
 if(lastFields?.[key]!=null&&lastPacket&&Date.now()-lastPacket<10000){$('#usb-cal').elements.namedItem(id).value=lastFields[key];toast('Reference captured. Save calibration to apply it.')}
});
document.addEventListener('change',e=>{
 if(e.target.id==='usb-baud'||e.target.id==='usb-mode'){
   usbPrefs.baud=Number($('#usb-baud').value);usbPrefs.mode=$('#usb-mode').value;saveUSBLimits();paintDevice();
 }
});
Object.assign(actions,{connect:connectUSB,disconnect:disconnectUSB,demo:useDemo,'confirm-demo':startDemo,'return-demo':()=>go('overview'),firmware:firmwareDialog});

