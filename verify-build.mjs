import fs from 'node:fs/promises';
import path from 'node:path';
const state = JSON.parse(await fs.readFile('build-status.json','utf8'));
const engines = ['pdfLib','pdfJs','qpdf','rhwp','heic','tesseract'];
if(!Array.isArray(state.engineFilesPresent) || engines.some(x=>!state.engineFilesPresent.includes(x)) || state.missing?.length || state.errors?.length) throw Error('Incomplete engine build; deployment stopped.');
for(const name of ['index.html','app.js','style.css','hwpx.js','config.js','vendor/jszip.min.js','.nojekyll']){
 const p=path.join('publish',name); const s=await fs.stat(p); if(!s.isFile() || (name!=='.nojekyll' && !s.size))throw Error('Missing or empty file: '+name);
}
const forbidden = /\.(hwp|hwpx|docx?|xlsx?|pptx?|pdf|zip)$/i;
async function scan(dir){for(const item of await fs.readdir(dir,{withFileTypes:true})){
 const p=path.join(dir,item.name);if(item.isSymbolicLink())throw Error('Symbolic link not allowed: '+p);if(item.isDirectory())await scan(p);else if(forbidden.test(item.name)||/^(client_secret|credentials|\.env)/i.test(item.name))throw Error('Unexpected document or credential file: '+p);
}}
await scan('publish');
console.log('File structure verified. Functional, privacy and OAuth tests are still required.');
