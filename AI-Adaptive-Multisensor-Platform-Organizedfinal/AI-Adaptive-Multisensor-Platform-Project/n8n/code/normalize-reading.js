const requested=$('Validate sensor name').first().json.sensor;
const items=$input.all();
if(items.length!==1)throw new Error('The source must return one reading for the requested sensor.');
const reading=items[0].json;
const name=typeof reading.sensor==='string'?reading.sensor.trim():'';
if(name.toLowerCase()!==requested.toLowerCase())throw new Error('The source returned a different sensor.');
const value=reading.value??reading.reading;
if(!['number','boolean','string'].includes(typeof value)||
   (typeof value==='number'&&!Number.isFinite(value))||
   (typeof value==='string'&&(!value.trim()||value.length>120))){
  throw new Error('The source must return a number, boolean or short text value.');
}
const result={
  sensor:requested,
  value,
  unit:String(reading.unit??'').slice(0,24),
  type:String(reading.type??'Sensor').slice(0,48)
};
if(reading.timestamp!=null){
  const time=Date.parse(reading.timestamp);
  if(!Number.isFinite(time)||time>Date.now()+60000)throw new Error('The source timestamp is invalid.');
  result.timestamp=new Date(time).toISOString();
}
return [{json:result}];
