import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const read=file=>fs.readFileSync(file,'utf8');
const data=(file,mime)=>'data:'+mime+';base64,'+fs.readFileSync(file).toString('base64');
const sketch=read('firmware/AIAdaptiveMultisensorESP32/AIAdaptiveMultisensorESP32.ino');
const guide=read('docs/Sketch-guide.md');
fs.writeFileSync('js/firmware/sketch-data.js','const firmwareSource='+JSON.stringify(sketch)+',guideSource='+JSON.stringify(guide)+';');

const mark=data('assets/icons/platform-mark.svg','image/svg+xml');
const font=data('assets/fonts/inter.woff2','font/woff2');
let html=read('index.html');
html=html.replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>
  '<style>'+read(file).replaceAll('../assets/fonts/inter.woff2',font)+'</style>');
html=html.replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'\n</script>');
html=html.replaceAll('assets/icons/platform-mark.svg',mark);
const licenses=['Inter-license.txt','Lucide-license.txt'].map(file=>
  read('licenses/'+file).replaceAll('&','&amp;').replaceAll('<','&lt;')).join('\n');
html=html.replace('</body>',()=>'<template id="licenses">'+licenses+'</template>\n</body>');
const output=process.argv[2]||'dist/AI-Adaptive-Multisensor-Platform.html';
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,html);
console.log('Built '+output);
