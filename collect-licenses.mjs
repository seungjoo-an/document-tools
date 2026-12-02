import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const specs=JSON.parse(await fs.readFile('license-notices/manifest.json','utf8'));
const dest='publish/vendor/licenses/compiled-components';
await fs.mkdir(dest,{recursive:true});
const report=[];
for(const s of specs){
 let content;
 try{content=await fs.readFile(path.join('license-notices',s.file));}
 catch(e){if(e.code!=='ENOENT')throw e;const r=await fetch(s.url,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error(s.name+' license: HTTP '+r.status);content=Buffer.from(await r.arrayBuffer());}
 const str=content.toString('utf8');if(content.length<200||/^\s*</.test(str)||!/(copyright|license|licence|permission|redistribution|patent)/i.test(str))throw Error('Invalid notice: '+s.name);
 await fs.writeFile(path.join(dest,s.file),content);
 report.push({...s,sha256:createHash('sha256').update(content).digest('hex')});
}
const pkg=JSON.parse(await fs.readFile('package.json','utf8'));
for(const [name,version] of Object.entries(pkg.dependencies)){
 const p=path.join('publish/vendor/licenses',name.replaceAll('/','_'));
 const entries=await fs.readdir(p);if(!entries.some(x=>/^(license|licence|notice|copying)/i.test(x)))throw Error('Missing package notice: '+name);
}
// Copy licenses of the npm dependency trees used in browser bundles. Keep the bundled JSZip unchanged.
const npmDir=path.resolve('node_modules');
const jszipA=await fs.readFile('publish/vendor/jszip.min.js');
const jszipB=await fs.readFile('node_modules/jszip/dist/jszip.min.js');
if(!jszipA.equals(jszipB))throw Error('Existing JSZip differs from official pinned npm release');
const seen=new Set(), npmReport=[], missingNotices=[];
async function locate(name,from){
 let d=from;
 while(true){let p=path.join(d,'node_modules',name,'package.json');try{await fs.access(p);return path.dirname(p)}catch{}
 const up=path.dirname(d);if(up===d)throw Error('Missing dependency: '+name);d=up;}
}
async function visit(name,from){
 const dir=await locate(name,from);if(seen.has(dir))return;seen.add(dir);
 const meta=JSON.parse(await fs.readFile(path.join(dir,'package.json'),'utf8'));
 const license=meta.license||'unspecified';
 const dirEntries=await fs.readdir(dir,{withFileTypes:true});
 const candidates=dirEntries.filter(n=>n.isFile()&&/^(license|licence|notice|copying)([._ -]|$)/i.test(n.name));
 if(!candidates.length){for(const n of dirEntries.filter(n=>n.isFile()&&/^readme(\.|$)/i.test(n.name))){const c=await fs.readFile(path.join(dir,n.name),'utf8');if(/copyright/i.test(c)&&/permission is hereby granted/i.test(c)&&/without warranty/i.test(c))candidates.push(n);}}
 if(!candidates.length)missingNotices.push(name+' '+meta.version);
 const out=path.join('publish/vendor/licenses/npm',name.replaceAll('/','_')+'@'+meta.version);
 await fs.mkdir(out,{recursive:true});
 for(const n of candidates)await fs.copyFile(path.join(dir,n.name),path.join(out,n.name));
 npmReport.push({name,version:meta.version,license,files:candidates.map(n=>path.relative('publish',path.join(out,n.name)).split(path.sep).join('/'))});
 for(const dep of Object.keys(meta.dependencies||{})){
  // The upstream v5.1.1 browser entry redirects the Node worker to the browser worker.
  // node-fetch and the npm postinstall helper are not part of the browser bundle.
  if(name==='tesseract.js'&&['node-fetch','opencollective-postinstall'].includes(dep))continue;
  await visit(dep,dir);
 }
}
for(const name of ['pdf-lib','jszip','tesseract.js','tesseract.js-core'])await visit(name,path.resolve('.'));
await fs.writeFile('publish/vendor/licenses/npm-manifest.json',JSON.stringify(npmReport,null,2));
if(missingNotices.length)throw Error('Missing npm licenses: '+missingNotices.join(', '));
// Preserve notices extracted by the upstream browser build, in addition to package notices.
for(const [pkg,dir] of [['tesseract.js','tesseract'],['pdf-lib','.']]){
 const from=path.join('node_modules',pkg,'dist');
 for(const n of await fs.readdir(from))if(/\.LICENSE\.txt$/i.test(n)){
  await fs.copyFile(path.join(from,n),path.join('publish/vendor',dir,n));
  console.log('Browser bundle notice:',pkg,n);
 }
}
const provenance=spawnSync('npm',['view','qpdf-wasm-esm-embedded@1.1.1','gitHead','--json'],{encoding:'utf8',timeout:30000});
console.log('QPDF npm gitHead:',provenance.status===0?provenance.stdout.trim():'unavailable');
console.log('npm license inventory:',npmReport.map(x=>x.name+'@'+x.version+' '+x.license).join('; '));
for(const file of ['vendor/pdfjs/cmaps/LICENSE','vendor/pdfjs/standard_fonts/LICENSE_FOXIT','vendor/pdfjs/standard_fonts/LICENSE_LIBERATION','vendor/licenses/@rhwp_core/notices/THIRD_PARTY_LICENSES.md']){
 const p=path.join('publish',file);if(!(await fs.stat(p)).size)throw Error('Missing resource notice: '+file);
}
await fs.writeFile(path.join(dest,'manifest.json'),JSON.stringify(report,null,2));
console.log('npm dependency notices collected:',npmReport.length);
await fs.writeFile('publish/vendor/licenses/review-status.json',JSON.stringify({noticeFiles:report.length,noticeCollectionComplete:true,legalReviewComplete:false,heicDecoderDistributed:false,remaining:['confirm npm bundle dependency versions and exact QPDF compiled provenance','review individual RHWP and WASM notices','organization authorization and privacy/security testing']},null,2));
console.log('Third-party notice files collected:',report.length,'(not legal clearance).');
