import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';

const file=fileURLToPath(new URL('../dist/AI-Adaptive-Multisensor-Platform.html',import.meta.url));
const html=fs.readFileSync(file,'utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.ok(scripts.length>0,'The dashboard must contain scripts.');
for(const [,source] of scripts)new Script(source);
console.log('Standalone dashboard scripts are valid.');
