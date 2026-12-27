// A decoder belongs to one serial connection. Never carry a CSV header between devices.
const DeviceDecoder = (() => {
  'use strict';
  const fieldNames = {
    u: ['ultrasonic_cm','ultrasonic_level_cm','ultrasonic_height_cm','ultrasonic_water_level_cm','ultrasonic_level','ultrasonic_height','sonar_level_cm'],
    f: ['float_cm','float_level_cm','float_height_cm','float_level','float_height','mechanical_float_cm','potentiometer_cm'],
    c: ['contact','water_contact','contact_wet','water_detected','high_contact','contact_detected'],
    r: ['rain','rain_detected','rain_wet','raining','is_raining'],
    t: ['temp_c','temperature_c','temp','temperature','water_temp','water_temperature','water_temp_c','water_temperature_c','ds18b20_c'],
    distance_cm: ['distance','echo_distance','echo_distance_cm','ultrasonic_distance','ultrasonic_distance_cm','sonar_distance_cm','distance_to_water_cm'],
    float_adc: ['pot_adc','potentiometer_adc','raw_float','float_raw','float_adc_raw'],
    contact_adc: ['water_contact_adc','water_level_adc','raw_contact','contact_raw','contact_adc_raw'],
    rain_adc: ['rain_sensor_adc','raw_rain','rain_raw','rain_adc_raw']
  };
  const aliases = new Map();
  for (const [key,names] of Object.entries(fieldNames)) {
    for (const name of [key,...names]) aliases.set(name.replaceAll('_',''),key);
  }
  function keyOf(name) {
    // Reject expressions, units we do not know, and generic labels such as "level".
    const key = name.trim().toLowerCase().replace(/\(\s*°?([a-z]+)\s*\)$/,'$1')
      .replace(/[\s_-]+/g,'').replace(/°c$/,'c');
    return aliases.get(key);
  }
  const fixed = ['u','f','c','r','t'];
  const number = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*(cm|°\s*c|c|adc|counts?)?$/i;
  function invalid() { throw new Error('Unrecognized or invalid ESP32 reading. Check the format and units.'); }
  function valueOf(key,raw) {
    if (raw === null) return null;
    if (!['string','boolean','number'].includes(typeof raw)) invalid();
    const token=String(raw).trim().toLowerCase();
    if (/^(?:null|n\/?a|unavailable)$/.test(token)) return null;
    if (key==='r'||key==='c') {
      if (/^(?:true|1|yes|wet|on)$/.test(token)) return true;
      if (/^(?:false|0|no|dry|off)$/.test(token)) return false;
      invalid();
    }
    const match=number.exec(token);
    if (!match) invalid();
    const n=Number(match[1]), unit=match[2]?.replace(/\s/g,'');
    if (!Number.isFinite(n)) invalid();
    if (key.endsWith('_adc')) {
      if ((unit&&!['adc','count','counts'].includes(unit))||!Number.isInteger(n)||n<0||n>4095) invalid();
    } else if (key==='t') {
      if (unit&&unit!=='c'&&unit!=='°c') invalid();
    } else {
      if (unit&&unit!=='cm') invalid();
      if (key==='distance_cm'&&n<=0) invalid();
    }
    return n;
  }
  function assign(out,key,raw) {
    if (!key||Object.hasOwn(out,key)) invalid();
    out[key]=valueOf(key,raw);
  }
  function objectLine(line) {
    let obj;
    try { obj=JSON.parse(line); } catch { invalid(); }
    if (!obj||typeof obj!=='object'||Array.isArray(obj)) invalid();
    const entries=Object.entries(obj);
    // JSON.parse itself would silently retain only the final value of a repeated key.
    if (!entries.length||entries.length!==(line.match(/"(?:[^"\\]|\\.)*"\s*:/g)||[]).length) invalid();
    const out={};
    for (const [name,v] of entries) assign(out,keyOf(name),v);
    return out;
  }
  function labeledLine(line) {
    // Accept "Distance: 32.5 cm, Temp: 21 C", pipe delimiters and unitless key=value pairs.
    const out={};
    const pair=/([a-z][a-z0-9 _°()-]{0,63}?)\s*[:=]\s*([^\s,;|]+(?:\s+(?:cm|°\s*c|c|adc|counts?)\b(?!\s*[:=]))?)/iy;
    const separator=/(?:\s*[,;|]\s*|\s+)/y;
    let pos=0;
    while (pos<line.length) {
      pair.lastIndex=pos;
      const m=pair.exec(line);
      if (!m) invalid();
      assign(out,keyOf(m[1]),m[2]);
      pos=pair.lastIndex;
      if (pos===line.length) break;
      separator.lastIndex=pos;
      if (!separator.exec(line)||separator.lastIndex===line.length) invalid();
      pos=separator.lastIndex;
    }
    return out;
  }
  function create(mode='auto') {
    const single=Object.hasOwn(fieldNames,mode);
    if (!single&&mode!=='auto'&&mode!=='csv') invalid();
    let header=null;
    return text=>{
      if (typeof text!=='string'||text.length>4096) invalid();
      const line=text.trim();
      if (!line||/[\r\n]/.test(line)) invalid();
      if (mode==='auto'&&/^JSN-SR04T Test Started$/i.test(line)) {header=null;return null}
      if (mode==='auto'&&/^error:\s*no echo$/i.test(line)) {
        header=null;
        return {distance_cm:null,noEcho:true};
      }
      if (single) return {[mode]:valueOf(mode,line)};
      if (mode==='auto'&&(line.startsWith('{')||line.startsWith('['))) {header=null;return objectLine(line)}
      if (mode==='auto'&&/[:=]/.test(line)) {header=null;return labeledLine(line)}
      const cells=line.split(',').map(s=>s.trim().replace(/^"([^"]*)"$/,'$1').trim());
      const names=cells.map(keyOf);
      if (names.some(Boolean)) {
        header=null;
        if (mode!=='auto'||!names.every(Boolean)||new Set(names).size!==names.length) invalid();
        header=names;
        return null;
      }
      const order=mode==='csv'?fixed:header;
      if (!order||order.length!==cells.length||cells.every(s=>s==='')) invalid();
      const out={};
      for (let i=0;i<order.length;i++) assign(out,order[i],cells[i]===''?null:cells[i]);
      return out;
    };
  }

  // Calibration inputs may come directly from number inputs. Blank values must stay missing.
  function setting(v) {
    if (typeof v==='number') return Number.isFinite(v)?v:null;
    if (typeof v!=='string'||!v.trim()) return null;
    const match=number.exec(v.trim());
    return match&&!match[2]&&Number.isFinite(+match[1])?+match[1]:null;
  }
  function calibrate(fields,settings={},depth) {
    const cm=setting(depth), empty=setting(settings.emptyCm);
    const adc=v=>Number.isInteger(v)&&v>=0&&v<=4095;
    const proportion=(raw,low,high)=>{
      const a=setting(low),b=setting(high);
      return adc(raw)&&adc(a)&&adc(b)&&Math.abs(b-a)>=32?(raw-a)/(b-a):null;
    };
    const wet=(raw,a,b)=>{
      const fraction=proportion(raw,a,b);
      if (fraction===null) return null;
      if (fraction>=-.20&&fraction<=.35) return false;
      if (fraction>=.65&&fraction<=1.20) return true;
      return null;
    };
    const height=proportion(fields.float_adc,settings.floatEmpty,settings.floatFull);
    const gap=fields.distance_cm;
    // Out-of-range heights remain visible to the downstream validity checks.
    const precise=n=>Number(n.toFixed(8));
    return {
      u:Number.isFinite(fields.u)?fields.u:empty>0&&Number.isFinite(gap)&&gap>0?precise(empty-gap):null,
      f:Number.isFinite(fields.f)?fields.f:cm>0&&height!==null?precise(cm*height):null,
      c:typeof fields.c==='boolean'?fields.c:wet(fields.contact_adc,settings.contactDry,settings.contactWet),
      t:Number.isFinite(fields.t)?fields.t:null,
      r:typeof fields.r==='boolean'?fields.r:wet(fields.rain_adc,settings.rainDry,settings.rainWet)
    };
  }
  return Object.freeze({create,calibrate});
})();
