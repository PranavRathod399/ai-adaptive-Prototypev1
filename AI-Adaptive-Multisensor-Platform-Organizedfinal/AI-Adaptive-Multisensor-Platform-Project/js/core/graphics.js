'use strict';
const icon=(name,size=20)=>`<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]||ICONS.Info}</svg>`;
const pict=(name,tone='violet',size=19)=>`<span class="pict ${tone}">${icon(name,size)}</span>`;
const fmt=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):'—';
const clock=(ts,seconds=false)=>new Date(ts).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',...(seconds?{second:'2-digit'}:{})});
const day=ts=>new Date(ts).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
const when=ts=>day(ts)+' · '+clock(ts,true);
const signed=n=>n==null?'—':(n>0?'+':'')+fmt(n);
const value=(k,v)=>v==null?'—':k==='c'?(v?'Wet':'Dry'):k==='r'?(v?'Rain':'Dry'):fmt(v)+(k==='t'?' °C':' cm');
const rangeLabels={1:'1H',6:'6H',24:'24H',168:'7D'};
let duration=24, metric='level';
const styleSet={level:['Water level','cm','#6254f6'],u:['Ultrasonic','cm','#6356ed'],f:['Float','cm','#0db999'],t:['Temperature','°C','#f48c36'],confidence:['Reliability','%','#6356ed']};
function tank(pct){
  const p=bounded(pct||0,0,100),y=192-p*1.51;
  const ticks=Array.from({length:17},(_,i)=>`<path d="M172 ${61+i*9.3}l${i%4?7:14} -1.8" opacity="${i%4?.5:.96}"/>`).join('');
  const bubbles=Array.from({length:25},(_,i)=>`<circle cx="${76+i*43%110}" cy="${y+13+(i*19%81)}" r="${.8+i%4*.47}" opacity="${.24+i%5*.075}"/>`).join('');
  return `<svg viewBox="0 0 260 248" class="tank" aria-hidden="true">
  <defs>
    <linearGradient id="glass"><stop stop-color="#e3faff" stop-opacity=".4"/><stop offset=".05" stop-color="#bfe8ff" stop-opacity=".12"/><stop offset=".16" stop-color="white" stop-opacity=".22"/><stop offset=".4" stop-color="white" stop-opacity=".035"/><stop offset=".78" stop-color="#b7dcff" stop-opacity=".1"/><stop offset=".98" stop-color="white" stop-opacity=".29"/><stop offset="1" stop-color="white" stop-opacity=".6"/></linearGradient>
    <linearGradient id="water" x1="0" x2=".2" y1="0" y2="1"><stop stop-color="#42e8ff"/><stop offset=".46" stop-color="#22adff"/><stop offset=".92" stop-color="#1874fb"/><stop offset="1" stop-color="#3386ff"/></linearGradient>
    <linearGradient id="shine"><stop stop-color="#cfedff"/><stop offset=".12" stop-color="#92ffff" stop-opacity=".5"/><stop offset=".45" stop-color="#008de7" stop-opacity="0"/><stop offset=".8" stop-color="#1735ea" stop-opacity=".32"/><stop offset="1" stop-color="#59ffff" stop-opacity=".42"/></linearGradient>
    <linearGradient id="foam" x1="0" x2=".9" y2=".6"><stop stop-color="#c3ffff"/><stop offset=".58" stop-color="#56e9fc"/><stop offset="1" stop-color="#36c7fb"/></linearGradient>
    <radialGradient id="halo"><stop stop-color="#3eeaff" stop-opacity=".55"/><stop offset="1" stop-color="#3eeaff" stop-opacity="0"/></radialGradient>
    <clipPath id="liquid"><path d="M60 ${y} C60 ${y-25} 196 ${y-25} 196 ${y}V192 C196 219 60 219 60 192Z"/></clipPath>
  </defs>
  <ellipse cx="128" cy="201" rx="125" ry="45" fill="url(#halo)"/>
  <g fill="none" stroke="#b5daff"><ellipse cx="128" cy="201" rx="118" ry="35" opacity=".2"/><ellipse cx="128" cy="200" rx="96" ry="28" opacity=".41"/><ellipse cx="128" cy="199" rx="81" ry="23" opacity=".45"/></g>
  <ellipse cx="128" cy="195" rx="73" ry="23" fill="#3d41d7" stroke="#bcefff" stroke-width="1.6" opacity=".8"/>
  <path d="M55 40C55 11 201 11 201 40V193C201 224 55 224 55 193Z" fill="url(#glass)" stroke="#deecff" stroke-width="1.6" stroke-opacity=".88"/>
  <ellipse cx="128" cy="193" rx="69" ry="21" fill="#65aeff" opacity=".38"/>
  ${p>0?`<g clip-path="url(#liquid)">
  <rect x="60" y="${y-20}" width="136" height="${232-y}" fill="url(#water)"/>
  <rect x="60" y="${y-20}" width="136" height="${232-y}" fill="url(#shine)" opacity=".8"/>
  <g fill="#d5ffff">${bubbles}</g>
  <path d="M60 ${y} C62 ${y-22} 194 ${y-24} 196 ${y} C176 ${y+28} 82 ${y+20} 60 ${y}Z" fill="url(#foam)"/>
  <path d="M60 ${y} C91 ${y+27} 140 ${y-10} 196 ${y+1} Q190 ${y+16} 149 ${y+20} Q69 ${y+23} 60 ${y}" fill="#a7fcff" opacity=".52"/>
  <path d="M60 ${y} C90 ${y-14} 171 ${y+25} 196 ${y} C195 ${y+29} 63 ${y+25} 60 ${y}Z" fill="#14bfff" opacity=".62"/>
  <path d="M60 ${y}C70 ${y+24} 177 ${y+27} 196 ${y}" fill="none" stroke="#dbffff" stroke-width="1.6"/>
  </g>`:''}
  <path d="M55 40C55 70 201 70 201 40V193C201 225 55 225 55 193Z" fill="url(#glass)" opacity=".8"/>
  <path d="M60 50V192 Q61 202 89 207 M196 52V192" fill="none" stroke="#efffff" stroke-width="2" opacity=".6"/>
  <path d="M75 61V182" stroke="white" stroke-width="7" stroke-linecap="round" opacity=".17"/>
  <path d="M84 67V132" stroke="white" stroke-width="2" stroke-linecap="round" opacity=".28"/>
  <ellipse cx="128" cy="40" rx="73" ry="22" stroke="#f1fbff" stroke-width="2" fill="#dceaff" fill-opacity=".11"/>
  <ellipse cx="128" cy="40" rx="68" ry="18" stroke="#d8f1ff" stroke-width="1" opacity=".65" fill="none"/>
  <g stroke="#fff" stroke-width="1.45" stroke-linecap="round">${ticks}</g>
  <path d="M57 195C64 223 195 223 200 195" stroke="#d8fcff" stroke-width="2" fill="none" opacity=".8"/>
  </svg>`;
}
function linePath(points){
  let d='';
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i],p=points[i-1];
    if(!p){d+='M'+x+','+y;continue}
    const b=points[i-2]||p,a=points[i+1]||points[i];
    d+='C'+(p[0]+(x-b[0])/6)+','+(p[1]+(y-b[1])/6)+' '+(x-(a[0]-p[0])/6)+','+(y-(a[1]-p[1])/6)+' '+x+','+y;
  }
  return d;
}
function spark(key,arr,color){
  const values=arr.filter(Number.isFinite);
  if(values.length<2)return '';
  const min=Math.min(...values),scale=Math.max(.01,Math.max(...values)-min);
  const d=linePath(values.map((a,i)=>[1+i*104/(values.length-1),30-(a-min)*25/scale]));
  return `<svg class="spark" viewBox="0 0 106 42" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="s-${key}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".23"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${d}V42H1Z" fill="url(#s-${key})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2.15" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`;
}
function trendBlock(analytic=false){
  const fields=analytic&&metric==='compare'?['u','f']:[analytic?metric:'level'];
  const withLimit=['u','level'].includes(fields[0]);
  return `<article class="card plotcard">
    <div class="row wrap"><h2>${analytic?'Historical readings':'Water level history'}</h2>
    <div class="segments ranges" aria-label="History range">${Object.entries(rangeLabels).map(([n,s])=>`<button type="button" data-range="${n}" aria-pressed="${duration==n}">${s}</button>`).join('')}</div></div>
    <div class="legend">${fields.map(k=>`<span><i style="--color:${styleSet[k][2]}"></i>${styleSet[k][0]} (${styleSet[k][1]})</span>`).join('')}${withLimit?'<span><i class="dashed"></i>High threshold</span>':''}</div>
    <div class="plot" data-fields="${fields}" tabindex="0" role="group" aria-label="Historical chart. Use the left or right key to inspect samples."></div></article>`;
}
function plot(){
 const el=document.querySelector('.plot');if(!el)return;
 const fields=el.dataset.fields.split(','), key=fields[0],showLimit=['u','level'].includes(key);
 const data=rangeSamples(duration),n=data.length;
 if(!n){el.innerHTML='<div class="nothing">Waiting for readings</div>';return}
 const w=el.clientWidth,h=el.clientHeight;
 if(!w||!h)return;
 const last=data.at(-1).ts,first=last-duration*HOUR;
 const max=showLimit?config.depth:key==='confidence'?100:Math.ceil(Math.max(26,...data.map(s=>s.valid.t?s.raw.t:0))+1);
 const min=key==='t'?Math.floor(Math.min(24,...data.map(s=>s.valid.t?s.raw.t:24))-1):0;
 const x=t=>38+(t-first)/(last-first)*(w-61),y=v=>12+(max-v)/(max-min)*(h-45);
 const val=(s,k)=>k==='level'||k==='confidence'?s[k]:s.valid[k]?s.raw[k]:null;
 const time=t=>duration===168?day(t):clock(t);
 let grid='', lines='';
 const count=showLimit&&max%6===0?6:5;
 for(let i=0;i<=count;i++){
   let v=min+i*(max-min)/count,yy=y(v);
   grid+=`<line x1="38" y1="${yy}" x2="${w-23}" y2="${yy}" stroke="var(--stroke)" stroke-dasharray="${i?'4 4':'0'}"/><text x="26" y="${yy+4}" text-anchor="end">${round1(v)}</text>`;
 }
 const stepCount=w<380?4:w<500?5:duration===168?7:6;
 for(let i=0;i<=stepCount;i++){
   let ts=first+i*(last-first)/stepCount;
   grid+=`<text x="${x(ts)}" y="${h-4}" text-anchor="middle">${time(ts)}</text>`;
 }
 if(showLimit)grid+=`<path d="M38 ${y(config.limit)} H${w-23}" fill="none" stroke="#f1a143" stroke-width="1.6" stroke-dasharray="6 5"/>`;
 fields.forEach(k=>{
   const color=styleSet[k][2],stride=Math.max(1,Math.floor(n/Math.max(55,w/6)));
   let pts=[];
   const flush=(end)=>{
    if(!pts.length)return;
    const d=linePath(pts),[a,b]=pts.at(-1);
    if(fields.length===1)lines+=`<path d="${d} L${a} ${h-33}H${pts[0][0]}Z" fill="url(#chartFill)"/>`;
    lines+=`<path d="${d}" stroke="${color}" fill="none" stroke-width="2.65" stroke-linejoin="round" stroke-linecap="round"/>`;
    if(end||pts.length===1)lines+=`<circle cx="${a}" cy="${b}" r="8" fill="${color}" opacity=".15"/><circle cx="${a}" cy="${b}" r="4.6" fill="${color}" stroke="var(--card)" stroke-width="2"/>`;
    pts=[];
   };
   for(let i=0;i<n;i++){
     let s=data[i],v=val(s,k);
     if(v==null||i&&s.ts-data[i-1].ts>(source==='demo'?361000:15000))flush(false);
     if(v!=null&&(!pts.length||i%stride===0||i===n-1||s.mode!==data[i-1]?.mode||s.issue!==data[i-1]?.issue))pts.push([round1(x(s.ts)),round1(y(v))]);
   }
   flush(true);
 });
 el.innerHTML=`<svg width="${w}" height="${h}" aria-hidden="true"><defs><linearGradient id="chartFill" x2="0" y2="1"><stop stop-color="${styleSet[key][2]}" stop-opacity=".24"/><stop offset="1" stop-color="${styleSet[key][2]}" stop-opacity=".015"/></linearGradient></defs>${grid}${lines}<g id="cursor"></g></svg><div class="tip" role="status" hidden></div>`;
 let index=n-1;
 const tip=el.querySelector('.tip'),cursor=el.querySelector('#cursor');
 const display=i=>{
   index=bounded(i,0,n-1);const s=data[index],xx=x(s.ts);
   tip.innerHTML=`<small>${when(s.ts)}</small>`+fields.map(k=>`<div>${styleSet[k][0]} <b>${fmt(val(s,k))} ${styleSet[k][1]}</b></div>`).join('');
   tip.hidden=false;tip.style.left=bounded(xx-86,0,w-tip.offsetWidth)+'px';
   cursor.innerHTML=`<path d="M${xx} 11 V${h-33}" stroke="var(--faint)" stroke-dasharray="3 3"/>`+fields.filter(k=>val(s,k)!=null).map(k=>`<circle cx="${xx}" cy="${y(val(s,k))}" r="5" fill="${styleSet[k][2]}" stroke="var(--card)" stroke-width="2"/>`).join('');
 };
 el.onpointermove=el.onpointerdown=e=>{
   const px=e.clientX-el.getBoundingClientRect().left;
   const at=first+(px-38)/(w-61)*(last-first);
   let j=data.findIndex(s=>s.ts>=at);if(j<0)j=n-1;
   display(j&&Math.abs(data[j-1].ts-at)<Math.abs(data[j].ts-at)?j-1:j);
 };
 el.onblur=el.onpointerleave=()=>{tip.hidden=true;cursor.innerHTML=''};
 el.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();display(index+(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1))}else if(e.key==='Escape')el.onblur()};
}
