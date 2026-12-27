const trials={
  spike:['Ultrasonic obstruction','A single high reading conflicts with the float and dry contact probe.','Radio'],
  flood:['Rising water','Both height sensors rise and the contact probe gets wet.','Waves'],
  drift:['Sensor drift','The ultrasonic reading gradually moves away from the float.','TrendingUp'],
  offline:['Disconnected float','The float stops sending readings.','Unplug'],
  stuck:['Stuck sensor','The float freezes while the ultrasonic reading changes.','Pause'],
  waves:['Temporary waves','The water surface oscillates, then settles.','Activity'],
  failure:['Multiple failures','Both continuous height readings disappear.','WifiOff'],
  backup:['High water with a fault','The float and contact probe detect high water with the ultrasonic sensor offline.','TriangleAlert']
};

function demoFrame(ts){
  const h=(ts-epoch)/HOUR,s=Math.max(0,(ts-start)/1000),{depth,limit}=config;
  const hours=[13.2,12.3,13.8,13.1,16.4,17.8,15.7,15.9,12.9,11.6,13.5,12.8,15.7,17.5,16.2,19.7,20.8,18.2,16.1,16.7,14.6,16.8,16.4,18.1,19.3];
  const idx=((h%24)+24)%24;
  const i=Math.floor(idx),z=idx-i;
  const base=h<-24?16+2.25*Math.cos(h*.37)+1.42*Math.sin(2*h):h>=0?19.3+.16*Math.sin(h*9)+.18*Math.sin(h*19):hours[i]+(hours[i+1]-hours[i])*z+.21*Math.sin(h*5.9)+.15*Math.sin(h*11.8)+.08*Math.sin(h*24);
  const scale=depth/30,noise=Math.sin((ts-epoch)/7481);
  let water=base*scale, rain=h>-11&&h<-9||h>-4.1&&h<-2.8;
  if(run==='flood'||run==='backup'){water=limit+(depth-limit)*(.45+.13*Math.sin(s*.24));rain=true}
  if(run==='waves')water+=Math.cos(.72*s)*scale*3.2*Math.exp(-s/18);
  if(run==='stuck')water+=Math.min(4,.44*s)*scale;
  const bias=Math.min((.13+.05*noise+.06*Math.sin(h*12))*scale,config.tolerance*.35,(run==='flood'||run==='backup')?(depth-limit)*.2:Infinity);
  let u=bounded(water+bias,0,depth),f=bounded(water-bias,0,depth);
  if(run==='spike'){u=limit+(depth-limit)*.78;f=Math.min(f,limit*.85);water=f}
  if(run==='drift')u=Math.min(depth,u+config.tolerance*(.43+s*.12));
  if(run==='stuck')f=19.15*scale;
  if(run==='offline'||run==='failure')f=null;
  if(run==='backup'||run==='failure')u=null;
  const t=24.6+1.18*Math.sin(h*.28)+.45*Math.sin(h*1.89)+.07*noise;
  return {u:u==null?null:Math.round(u*100)/100,f:f==null?null:Math.round(f*100)/100,c:water>=limit,t:round1(t),r:rain};
}
function initialDemo(now=Date.now()){
  epoch=start=now;source='demo';run='';samples=[];previousReason='';
  for(let m=7*24*60;m>0;m-=m>360?5:1){
    const ts=now-m*60000,frame=demoFrame(ts);
    if(m===38)frame.u=config.depth*.96;
    if(m>=181&&m<=182)frame.f=null;
    record(frame,ts,false);
  }
  if(!alerts.length){
    raise('Float reconnected','The mechanical float resumed reporting after two missed samples.','green',now-180*60000,now-178*60000);
    raise('Float signal lost','The mechanical float missed two readings. The ultrasonic sensor continued reporting.','amber',now-182*60000,now-181*60000);
    raise('Ultrasonic reading flagged','A brief spike disagreed with the float and contact readings. Review the ultrasonic sensor for obstructions.','amber',now-38*60000);
    alerts.sort((a,b)=>b.ts-a.ts);
  }
  record(demoFrame(now),now);
}
function changeTrial(key){
  if(source!=='demo')return;
  run=key;start=Date.now();previousReason='';
  record(demoFrame(start),start);
}
function snapshot(){
  return {samples,alerts,epoch,previousReason};
}
function changeSource(next){
  if(next===source)return;
  if(next==='usb'){
    if(run)changeTrial('');
    demoBackup=snapshot();samples=[];alerts=[];previousReason='';source='usb';lastPacket=0;badPackets=0;
  }else{
    source='demo';
    if(!demoBackup){initialDemo();return}
    ({samples,alerts,epoch,previousReason}=demoBackup);
    demoBackup=null;record(demoFrame(Date.now()));
  }
}
function restore(){
  const batch=getStored('tail',[]),saved=getStored('epoch',0);
  alerts=getStored('alerts',[]);
  if(!batch.length||Date.now()-saved>HOUR*24||saved>Date.now()){
    alerts=[];initialDemo();return;
  }
  const now=Date.now();
  initialDemo(saved);samples.pop();
  for(const [ts,frame,mode] of batch){run=mode;record(frame,ts,false)}
  run='';record(demoFrame(now),now,false);
}

