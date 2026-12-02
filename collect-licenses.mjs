import fs from 'node:fs/promises';
import path from 'node:path';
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
await fs.writeFile(path.join(dest,'manifest.json'),JSON.stringify(report,null,2));
await fs.writeFile('publish/vendor/licenses/review-status.json',JSON.stringify({noticeFiles:report.length,noticeCollectionComplete:true,legalReviewComplete:false,remaining:['heic-to exact compiled corresponding source and toolchain','HEVC patent rights','all embedded dependencies/fonts and license obligations','organization authorization']},null,2));
console.log('Third-party notice files collected:',report.length,'(not legal clearance).');
