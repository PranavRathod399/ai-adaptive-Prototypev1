const body=$input.first().json.body;
const sensor=typeof body?.sensor==='string'?body.sensor.trim():'';
if(!sensor||sensor.length>80)throw new Error('Provide a sensor name of 1–80 characters.');
return [{json:{sensor}}];
