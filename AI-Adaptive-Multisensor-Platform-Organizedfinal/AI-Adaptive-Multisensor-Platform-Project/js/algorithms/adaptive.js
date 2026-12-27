// Pure sample computation. State comes only from the last sample and the active system.
function measure(frame,ts,prev,mode=''){
  const {depth,limit,tolerance}=config;
  const adaptive=config.adaptive!==false, rules=config.sensors||{};
  const setting=(k,key,fallback,lo,hi)=>{
    const v=rules[k]?.[key];
    return Number.isFinite(v)?bounded(v,lo,hi):fallback;
  };
  const raw={},calibrated={},filtered={},enabled={},valid={},flat={};
  const warnings={},flags={},health={},quality={},reasons={},alpha={},weights={u:0,f:0};
  const first=prev?.first??ts, previous=prev?.trace;
  const heights=['u','f'], name=k=>k==='u'?'Ultrasonic':'Float';
  const sameStream=previous&&ts>=prev.ts&&ts-prev.ts<=300000&&prev.mode===mode;
  const cm=n=>n.toFixed(2)+' cm', pct=n=>(100*n).toFixed(1)+'%';

  // Preserve the physical readings even when their channels are intentionally off.
  for(const k of keys){
    raw[k]=frame?.[k]??null;
    enabled[k]=rules[k]?.enabled!==false;
    const binary=k==='c'||k==='r',v=raw[k];
    const offset=Number.isFinite(rules[k]?.offset)?rules[k].offset:0;
    const adjusted=Number.isFinite(v)?Number((v+offset).toFixed(8)):null;
    const inRange=binary?typeof v==='boolean':
      k==='t'?Number.isFinite(adjusted)&&v>=-55&&v<=125&&adjusted>=-55&&adjusted<=125:good(adjusted,depth);
    valid[k]=enabled[k]&&inRange;
    if(enabled[k]&&!valid[k])warnings[k]=v==null?'Offline':'Out of range';
    calibrated[k]=valid[k]?(binary?v:adjusted):null;
    flat[k]=sameStream&&valid[k]&&previous.calibrated[k]===calibrated[k]?(prev.flat[k]||0)+1:0;
  }

  // Verify the calibrated snapshot before smoothing so an obstruction cannot be hidden.
  const {u,f,c}=calibrated;
  const gap=valid.u&&valid.f?Number(Math.abs(u-f).toFixed(8)):null;
  const links={uf:gap==null?null:gap<=tolerance,
    uc:valid.u&&valid.c?(u>=limit)===c:null,
    fc:valid.f&&valid.c?(f>=limit)===c:null};
  let accepted=heights.filter(k=>valid[k]);
  if(links.uf===false){
    if(links.uc!==links.fc){
      // The contact probe can break a threshold tie, never provide a height in cm.
      const winner=links.uc?'u':'f',loser=links.uc?'f':'u';
      accepted=[winner];
      warnings[loser]='Disagreement';
    }else{
      // A first outlier must not immediately discredit a previously stable peer.
      const still=prev?.links?.uf===false&&heights.find(k=>flat[k]>=4&&flat[k==='u'?'f':'u']<3);
      if(still){
        warnings[still]='Possibly stuck';
        accepted=heights.filter(k=>k!==still);
      }else{
        flags.u=flags.f='Check readings';
        accepted=[];
      }
    }
  }
  if(links.uf===true&&links.uc===false&&links.fc===false)warnings.c='Disagreement';
  const split=links.uf===true&&((u>=limit)!==(f>=limit));
  const supported=accepted.length===1&&links[accepted[0]+'c']===true;
  for(const k of keys){
    const target=!valid[k]?0:warnings[k]?12:flags[k]?48:100;
    const old=prev?.health?.[k]??100;
    health[k]=enabled[k]?bounded(old+(target-old)*(target<old ? .10 : .025),0,100):old;
    quality[k]=Math.round(target*(.85+.15*health[k]/100));
  }

  // Bypass inertia on a threshold crossing, a joint step, or reacquisition.
  const hasPrior=k=>sameStream&&Number.isFinite(previous.filtered[k])&&
    Math.abs((previous.calibrated[k]-prev.raw[k])-(calibrated[k]-raw[k]))<1e-6;
  const step=k=>hasPrior(k)?calibrated[k]-previous.calibrated[k]:0;
  const crossed=accepted.some(k=>hasPrior(k)&&(calibrated[k]>=limit)!==(previous.calibrated[k]>=limit));
  const joint=accepted.length===2&&step('u')*step('f')>0&&
    Math.min(Math.abs(step('u')),Math.abs(step('f')))>=tolerance*.5;
  const sharp=accepted.length===1&&Math.abs(step(accepted[0]))>tolerance;
  const passThrough=crossed||joint||sharp||split;
  for(const k of ['u','f','t']){
    if(!valid[k]){alpha[k]=null;filtered[k]=null;continue}
    const levelChannel=k!=='t',moving=levelChannel&&accepted.includes(k);
    const reset=!adaptive||!hasPrior(k)||(moving&&(passThrough||!prev.accepted.includes(k)));
    let a=1;
    if(!reset){
      // A change seen by just one height sensor gets less influence. Temperature
      // adapts only to its own recent changes and never enters either height vote.
      const deviation=!levelChannel?Math.abs(step(k))/5:
        gap==null?0:Math.abs(step('u')-step('f'))/tolerance;
      const trust=.6+.4*health[k]/100;
      const reject=levelChannel&&!moving;
      a=bounded(setting(k,'alpha',.75,.1,1)*trust/(1+bounded(deviation,0,5)*.5)*(reject ? .2 : 1),.05,1);
    }
    alpha[k]=a;
    filtered[k]=a===1?calibrated[k]:a*calibrated[k]+(1-a)*previous.filtered[k];
  }
  filtered.c=c;filtered.r=calibrated.r;

  // Normalize across accepted height channels only. Static mode retains manual weights.
  let mass=0;
  for(const k of accepted){
    const learned=adaptive?Math.max(.1,health[k]/100)*quality[k]/100:1;
    weights[k]=setting(k,'weight',1,.1,2)*learned;
    mass+=weights[k];
  }
  for(const k of accepted)weights[k]/=mass;
  const level=accepted.length?Number(accepted.reduce((v,k)=>v+weights[k]*filtered[k],0).toFixed(8)):null;
  const high=level!=null&&level>=limit;
  const corroborated=accepted.length===2&&u>=limit&&f>=limit||supported&&high;
  const certainty=accepted.length===2?(split?55:valid.c&&!warnings.c?100:86)-15*gap/tolerance:
    accepted.length===1?(supported?76:40):0;
  const confidence=round1(certainty*accepted.reduce((v,k)=>v+weights[k]*quality[k]/100,0));
  const faults=Object.keys(warnings).map(k=>channels.find(x=>x.key===k).name.toLowerCase()+' · '+warnings[k].toLowerCase()).join(', ');
  let decision='Normal',tone='green',issue='',note='';
  if(corroborated){
    decision='Likely event';tone='red';issue='High water detected';
    note=accepted.length===2?'Both heights reach the high-water mark.':'The available height reading and wet contact probe agree on high water.';
  }else if(!accepted.length||accepted.length===1&&!supported||split||high){
    decision='Uncertain';tone='amber';
    // A deliberately limited system may have no independent check by design.
    if(faults||gap!=null||high||valid.c&&c)issue='Insufficient agreement';
    note=split?'The heights fall on opposite sides of the high-water mark.':
      gap!=null?'The heights disagree and no independent check resolves the difference.':
      'There is too little independent evidence to confirm the level.';
    if(gap>tolerance&&prev?.gap!=null&&gap>prev.gap+.1)note+=' The gap is growing. Check for sensor drift.';
  }else if(faults){
    decision='Suspected sensor fault';tone='amber';issue='Sensor check needed';
    note=accepted.length===1?name(accepted[0])+' and the contact probe agree on the threshold state.':'Both heights agree. Review the flagged channels.';
  }else{
    note=accepted.length===2?'The heights agree within '+tolerance+' cm.':name(accepted[0])+' is the only enabled height input.';
    if(valid.c)note+=' The contact probe agrees with the level.';
  }
  if(faults)note+=' Flagged channels include '+faults+'.';

  // Store the values that actually drove this decision. Never recompute a historic
  // explanation from a newer sample or an edited system configuration.
  for(const k of keys){
    reasons[k]=!enabled[k]?'Disabled for this system.':warnings[k]||flags[k]||
      (k==='t'||k==='r'?'Environmental context only.':k==='c'?
        (c?'Wet':'Dry')+' at the '+limit+' cm threshold.':
        accepted.includes(k)?pct(weights[k])+' of the level estimate.':'Excluded from this estimate.');
  }
  const formula=level==null?'No verified height available.':
    accepted.map(k=>cm(filtered[k])+' × '+pct(weights[k])).join(' + ')+' ≈ '+cm(level);
  const pairText=gap==null?'No height pair available.':
    'Height gap '+cm(gap)+(links.uf?' ≤ ':' > ')+cm(tolerance)+'.';
  const contactVotes=[links.uc,links.fc].filter(v=>v!==null);
  const contactText=contactVotes.length?contactVotes.filter(Boolean).length+' of '+contactVotes.length+
    ' contact checks agree.':'No contact check available.';
  const steps=[
    keys.filter(k=>valid[k]).length+' of '+keys.filter(k=>enabled[k]).length+' enabled inputs passed calibration and range checks.',
    pairText+' '+contactText,
    !adaptive?'Direct calibrated readings and fixed weights.':
      !accepted.length?'No height input passed verification.':
      passThrough?'Immediate update to preserve a rapid change or threshold crossing.':
      accepted.map(k=>name(k)+' uses '+pct(alpha[k])+' of this sample').join('. ')+'.',
    formula,
    decision+' · '+confidence.toFixed(1)+'% reading reliability.'
  ];
  const verification=Object.freeze({gap,tolerance,limit,links:Object.freeze(links)});
  const trace=Object.freeze({input:Object.freeze(raw),calibrated:Object.freeze(calibrated),
    filtered:Object.freeze(filtered),enabled:Object.freeze(enabled),adaptive,
    alpha:Object.freeze(alpha),weights:Object.freeze(weights),reasons:Object.freeze(reasons),
    steps:Object.freeze(steps),formula,verification});
  return {ts,first,raw,gap,flat,quality,health,warnings,flags,links,accepted,valid,level,confidence,decision,tone,issue,note,mode,trace};
}
