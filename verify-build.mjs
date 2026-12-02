import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const state = JSON.parse(await fs.readFile('build-status.json','utf8'));
const engines = ['pdfLib','pdfJs','qpdf','rhwp','tesseract'];
if(!Array.isArray(state.engineFilesPresent) || engines.some(x=>!state.engineFilesPresent.includes(x)) || state.missing?.length || state.errors?.length) throw Error('Incomplete engine build; deployment stopped.');
for(const name of ['index.html','app.js','style.css','hwpx.js','config.js','vendor/jszip.min.js','licenses.html','.nojekyll']){
 const p=path.join('publish',name); const s=await fs.stat(p); if(!s.isFile() || (name!=='.nojekyll' && !s.size))throw Error('Missing or empty file: '+name);
}
const release=JSON.parse(await fs.readFile('publish/release.json','utf8'));
const digest=b=>createHash('sha256').update(b).digest('hex');
if(process.env.GITHUB_SHA&&release.release!==process.env.GITHUB_SHA)throw Error('Wrong release SHA');
const html=await fs.readFile('publish/index.html','utf8');
if(digest(html)!==release.indexSha256||!html.includes('버전 '+release.version))throw Error('Missing version marker');
for(const [name,v] of Object.entries(release.assets)){
 if(v.file!==name.replace(/\.(js|css)$/,'-'+release.version+'.$1'))throw Error('Wrong versioned filename');
 const b=await fs.readFile(path.join('publish',v.file));if(digest(b)!==v.sha256)throw Error('Versioned asset hash mismatch');
 if(name!=='hwpx.js'&&!html.includes('="'+v.file+'"'))throw Error('Versioned HTML reference missing: '+name);
}
const app=await fs.readFile(path.join('publish',release.assets['app.js'].file),'utf8');
if(!app.includes("from './"+release.assets['hwpx.js'].file+"'")||app.includes("from './hwpx.js'"))throw Error('Stale HWPX module reference');
console.log('Versioned release verified: '+release.version);
const forbidden = /\.(hwp|hwpx|docx?|xlsx?|pptx?|pdf|zip)$/i;
// Only upstream font license PDFs copied from the installed, pinned rhwp package are allowed.
async function isUpstreamFontLicense(p){
 const rel=path.relative('publish',p).split(path.sep).join('/');
 const match=rel.match(/^vendor\/(?:licenses\/@rhwp_core\/|rhwp\/)(notices\/assets\/fonts\/licenses\/[A-Za-z0-9_. -]+\.pdf)$/i);
 if(!match || !/license/i.test(path.basename(match[1])))return false;
 const source=path.join('node_modules','@rhwp','core',match[1]);
 try{
  const st=await fs.lstat(source);
  if(!st.isFile()||st.isSymbolicLink())return false;
  const [expected,actual]=await Promise.all([fs.readFile(source),fs.readFile(p)]);
  return expected.equals(actual);
 }catch{return false;}
}
async function scan(dir){for(const item of await fs.readdir(dir,{withFileTypes:true})){
 const p=path.join(dir,item.name);
 if(item.isSymbolicLink())throw Error('Symbolic link not allowed: '+p);
 if(/^(heic-to|heic2any(?:\.min\.js)?|libheif|libde265)$/i.test(item.name))throw Error('Excluded HEIC engine: '+p);
 if(item.isDirectory())await scan(p);
 else if(/^(client_secret|credentials|\.env)/i.test(item.name)||(forbidden.test(item.name)&&!await isUpstreamFontLicense(p)))throw Error('Unexpected document or credential file: '+p);
}}
await scan('publish');
console.log('File structure verified. Functional, privacy and OAuth tests are still required.');
