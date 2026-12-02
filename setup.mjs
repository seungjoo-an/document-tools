import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn,spawnSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import http from 'node:http';
const root=path.dirname(fileURLToPath(import.meta.url));
const previewOnly=process.argv.includes('--preview-only'), noOpen=process.argv.includes('--no-open'), buildOnly=process.argv.includes('--build-only');
const logPath=path.join(root,'setup.log');
await fs.writeFile(logPath,'Document tools administrator build\n','utf8');
async function log(s){console.log(s);await fs.appendFile(logPath,String(s)+'\n','utf8')}
async function exists(f){try{let st=await fs.stat(path.join(root,f));return st.isFile()&&st.size>0}catch{return false}}
let errors=[];
async function exec(cmd,args){let r=spawnSync(cmd,args,{cwd:root,encoding:'utf8',shell:process.platform==='win32'&&cmd==='npm',maxBuffer:16*1024*1024,timeout:600000,env:{...process.env,npm_config_fetch_retries:'1',npm_config_fetch_timeout:'60000'}});await log([r.stdout,r.stderr,r.error?.message].filter(Boolean).join('\n'));return r.status===0}
if(!previewOnly){
  await log('Preparing pinned npm dependencies (no package install scripts).');
  let ok=await exec('npm',[await exists('package-lock.json')?'ci':'install','--ignore-scripts','--no-fund']);
  if(!ok)errors.push('npm dependency download failed');
  else if(!await exec(process.execPath,['prepare-vendor.mjs']))errors.push('Some vendor files could not be copied');
  if(await exists('vendor/tesseract/tesseract.min.js')){
    const base='https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/';
    await fs.mkdir(path.join(root,'vendor/tessdata'),{recursive:true});
    for(const lang of ['kor','eng']){let name=`vendor/tessdata/${lang}.traineddata.gz`;if(await exists(name))continue;try{let r=await fetch(base+lang+'.traineddata',{signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('HTTP '+r.status);let b=Buffer.from(await r.arrayBuffer());if(b.length<100000||b.length>50000000)throw Error('Unexpected model length');await fs.writeFile(path.join(root,name),gzipSync(b));await log('OCR model: '+lang+' / SHA256 '+createHash('sha256').update(b).digest('hex'))}catch(e){errors.push('OCR '+lang+': '+e.message)}}
    try{let r=await fetch(base+'LICENSE',{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('HTTP '+r.status);await fs.writeFile(path.join(root,'vendor/tessdata/LICENSE.txt'),await r.text())}catch(e){errors.push('OCR license download failed: '+e.message)}
  }
}else errors.push('Preview-only mode: network preparation skipped');
const requirements={pdfLib:['vendor/pdf-lib.min.js'],pdfJs:['vendor/pdfjs/pdf.mjs','vendor/pdfjs/pdf.worker.mjs'],qpdf:['vendor/qpdf/qpdf.js'],rhwp:['vendor/rhwp/rhwp.js','vendor/rhwp/rhwp_bg.wasm'],tesseract:['vendor/tesseract/tesseract.min.js','vendor/tesseract/worker.min.js','vendor/tessdata/kor.traineddata.gz','vendor/tessdata/eng.traineddata.gz','vendor/tessdata/LICENSE.txt','vendor/tesseract-core/tesseract-core.wasm.js']};
let missing=[];for(const [key,paths] of Object.entries(requirements)){let absent=[];for(let f of paths)if(!await exists(f))absent.push(f);if(absent.length){missing.push(key);await log('MISSING '+key+': '+absent.join(', '))}else await log('FOUND '+key+' (presence only; functional tests required)')}
let dest=path.join(root,'publish');await fs.rm(dest,{recursive:true,force:true});await fs.mkdir(dest);for(const name of ['index.html','style.css','app.js','hwpx.js','vendor','licenses.html'])await fs.cp(path.join(root,name),path.join(dest,name),{recursive:true});let config=await fs.readFile(path.join(root,'config.js'),'utf8');config+='\n// Build checks: missing engines are disabled, not presented as available.\n';for(let k of missing)config+=`window.DOC_TOOLS_CONFIG.${k} = '';\n`;await fs.writeFile(path.join(dest,'config.js'),config);await fs.writeFile(path.join(dest,'.nojekyll'),'');
// Give every build a distinct module path. A stale app.js or nested module must not be reused.
const sha256=b=>createHash('sha256').update(b).digest('hex');
const sources={};for(const n of ['index.html','app.js','hwpx.js','config.js','style.css'])sources[n]=await fs.readFile(path.join(dest,n),'utf8');
const release=process.env.GITHUB_SHA||sha256(JSON.stringify(sources));
if(!/^[a-f0-9]{40,64}$/i.test(release))throw Error('Invalid build identifier');
const suffix=release.slice(0,12),assets={};
for(const n of ['app.js','hwpx.js','config.js','style.css']){
 const name=n.replace(/\.(js|css)$/,'-'+suffix+'.$1');
 let data=sources[n];if(n==='app.js')data=data.replace("from './hwpx.js'","from './hwpx-"+suffix+".js'");
 await fs.writeFile(path.join(dest,name),data);assets[n]={file:name,sha256:sha256(data)};
}
let html=sources['index.html'];
for(const [n,v] of Object.entries(assets))html=html.replaceAll('="'+n+'"','="'+v.file+'"');
html=html.replace('브라우저 내부 처리</span>','브라우저 내부 처리 · 버전 '+suffix+'</span>');
await fs.writeFile(path.join(dest,'index.html'),html);
await fs.writeFile(path.join(dest,'release.json'),JSON.stringify({release,version:suffix,assets,indexSha256:sha256(html)},null,2));
await log('Web release: '+release+' / '+assets['hwpx.js'].file);
let state={engineFilesPresent:Object.keys(requirements).filter(k=>!missing.includes(k)),missing,errors,oauthConfigured:/googleClientId:\s*['"][^'"]+['"]/.test(config),functionalTested:false,publicDeployment:false};await fs.writeFile(path.join(root,'build-status.json'),JSON.stringify(state,null,2));await log('Build status: '+JSON.stringify(state));await log(missing.length||errors.length?'PARTIAL BUILD - preview only, do not deploy for staff.':'ENGINE FILES PRESENT - functional and security tests still required.');await log('Static web files: '+dest);if(buildOnly)process.exit(missing.length||errors.length?2:0);
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.wasm':'application/wasm','.json':'application/json','.txt':'text/plain; charset=utf-8','.gz':'application/octet-stream','.bcmap':'application/octet-stream','.pfb':'application/octet-stream','.ttf':'font/ttf','.svg':'image/svg+xml'};
const server=http.createServer(async(req,res)=>{try{if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end()}let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(p.includes('\0')||p.includes('\\')||p.split('/').includes('..'))throw Error('bad path');let file=path.resolve(dest,'.'+(p==='/'?'/index.html':p));if(!file.startsWith(dest+path.sep))throw Error('bad path');let data=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Length':data.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Opener-Policy':'same-origin-allow-popups'});res.end(req.method==='HEAD'?undefined:data)}catch{res.writeHead(404);res.end('Not found')}});
server.on('error',async e=>{await log('Local preview error: '+e.message);process.exit(1)});
server.listen(8765,'127.0.0.1',async()=>{let url='http://localhost:8765/';await log('[3/3] Administrator preview: '+url+' (local only, NOT a staff URL).');await log('Keep this window open while testing. Close to stop.');if(!noOpen&&process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{stdio:'ignore',detached:true}).unref()});
