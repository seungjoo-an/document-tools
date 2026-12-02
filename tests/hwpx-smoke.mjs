import {createServer} from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
const release=JSON.parse(await fs.readFile('publish/release.json','utf8'));
const html=String.raw`<!doctype html><meta charset="utf-8"><body>RUNNING<script src="/vendor/jszip.min.js"></script><script type="module">
import {hwpxToDocx} from '/${release.assets['hwpx.js'].file}';
try {
const z=new JSZip(); const ns='xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core"';
z.file('Contents/header.xml','<header/>');
z.file('Contents/content.hpf','<package><manifest><item id="img1" href="BinData/image1.png"/></manifest></package>');
z.file('BinData/image1.png',Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aQ1sAAAAASUVORK5CYII='),x=>x.charCodeAt(0)));
const props='<hp:secPr><hp:pagePr width="59528" height="84189"><hp:margin top="7200" bottom="7200" left="7200" right="7200" header="3600" footer="3600"/></hp:pagePr></hp:secPr>';
const pic='<hp:pic><hp:sz width="7200" height="7200"/><hp:pos treatAsChar="1"/><hc:img binaryItemIDRef="img1"/></hp:pic>';
const hf='<hp:ctrl><hp:header id="1" applyPageType="BOTH"><hp:subList><hp:p><hp:run><hp:t>HEADER TEST</hp:t>'+pic+'</hp:run></hp:p></hp:subList></hp:header><hp:footer id="2" applyPageType="BOTH"><hp:subList><hp:p><hp:run><hp:t>FOOTER TEST</hp:t></hp:run></hp:p></hp:subList></hp:footer><hp:pageNum pos="BOTTOM_CENTER" formatType="DIGIT" sideChar="-"/></hp:ctrl>';
z.file('Contents/section0.xml','<hp:sec '+ns+'><hp:p><hp:run>'+props+hf+'<hp:t>BODY TEST</hp:t>'+pic+'</hp:run></hp:p></hp:sec>');
const repeat='<hp:ctrl><hp:header id="12" applyPageType="BOTH"><hp:subList><hp:p><hp:run><hp:t>HEADER TEST</hp:t>'+pic.replace('<hp:pic>','<hp:pic>')+'</hp:run></hp:p></hp:subList></hp:header></hp:ctrl>';
z.file('Contents/section0.xml','<hp:sec '+ns+'><hp:p><hp:run>'+props+hf+repeat+'<hp:t>BODY TEST</hp:t>'+pic+'</hp:run></hp:p></hp:sec>');
z.file('Contents/section1.xml','<hp:sec '+ns+'><hp:p><hp:run>'+props+'<hp:t>SECTION TWO</hp:t></hp:run></hp:p></hp:sec>');
const out=await hwpxToDocx(await z.generateAsync({type:'uint8array'}));const doc=await JSZip.loadAsync(out.bytes);
const read=async n=>doc.file(n).async('string');const assert=(b,m)=>{if(!b)throw Error(m)};
const main=await read('word/document.xml');assert(main.includes('BODY TEST')&&main.includes('SECTION TWO')&&main.includes('w:drawing'),'body/image absent');assert((main.match(/<w:sectPr>/g)||[]).length===2,'section count');
const all=Object.keys(doc.files);const stories=await Promise.all(all.filter(n=>/^word\/(header|footer)\d+\.xml$/.test(n)).map(read));assert(stories.some(s=>s.includes('HEADER TEST')&&s.includes('w:drawing')),'header content/image absent');assert(stories.some(s=>s.includes('FOOTER TEST')&&s.includes('w:instr="PAGE"')),'footer/page number absent');assert(all.some(n=>n==='word/media/image1.png'),'media absent');
for(const n of all.filter(n=>/\.(xml|rels)$/.test(n)&&doc.file(n))){const d=new DOMParser().parseFromString(await read(n),'application/xml');assert(!d.querySelector('parsererror'),'invalid XML '+n)}
const validSection=await z.file('Contents/section0.xml').async('string');
z.file('Contents/section0.xml',validSection.replace('id="12" applyPageType="BOTH"><hp:subList><hp:p><hp:run><hp:t>HEADER TEST','id="12" applyPageType="BOTH"><hp:subList><hp:p><hp:run><hp:t>DIFFERENT HEADER'));
let rejected=false;try{await hwpxToDocx(await z.generateAsync({type:'uint8array'}))}catch(e){rejected=e.message.includes('서로 다른 머리말')}assert(rejected,'different repeated header not rejected');
z.file('Contents/section0.xml',validSection);
z.remove('BinData/image1.png');let stopped=false;try{await hwpxToDocx(await z.generateAsync({type:'uint8array'}))}catch(e){stopped=true}assert(stopped,'missing image not rejected');
document.body.textContent='HWPX_SMOKE_PASS';
}catch(e){document.body.textContent='HWPX_SMOKE_FAIL '+e.stack;}
</script></body>`;
const server=createServer(async(req,res)=>{try{if(req.url==='/'){res.setHeader('Content-Type','text/html');res.end(html);return}const root=path.resolve('publish');const file=path.resolve(root,'.'+req.url);if(!file.startsWith(root+path.sep))throw Error('path');res.setHeader('Content-Type','text/javascript');res.end(await fs.readFile(file));}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{let chrome=process.env.CHROME_BIN||'google-chrome';let p=spawn(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--virtual-time-budget=15000','--dump-dom','http://127.0.0.1:'+server.address().port+'/']);let out='',err='';p.stdout.on('data',b=>out+=b);p.stderr.on('data',b=>err+=b);let code=await new Promise((resolve,reject)=>{p.on('error',reject);p.on('close',resolve);setTimeout(()=>{p.kill('SIGKILL');reject(Error('browser test timeout'))},45000).unref()});if(code!==0||!out.includes('<body>HWPX_SMOKE_PASS</body>'))throw Error('HWPX smoke failed: '+out.slice(-4000)+' '+err.slice(-1000));console.log('HWPX synthetic picture, header/footer, page fields, missing-resource check PASS');}finally{server.close();}
