// 관리자 1회용. 웹앱은 이 도구나 Node.js 없이 정적 호스팅에서 실행됩니다.
import fs from 'node:fs/promises';import path from 'node:path';import {fileURLToPath} from 'node:url';
const base=path.dirname(fileURLToPath(import.meta.url));
async function copy(src,dest){let a=path.join(base,'node_modules',src),b=path.join(base,'vendor',dest);await fs.mkdir(path.dirname(b),{recursive:true});await fs.cp(a,b,{recursive:true,force:true});console.log('준비:',dest)}
const jobs=[['pdf-lib/dist/pdf-lib.min.js','pdf-lib.min.js'],['pdfjs-dist/build/pdf.mjs','pdfjs/pdf.mjs'],['pdfjs-dist/build/pdf.worker.mjs','pdfjs/pdf.worker.mjs'],['pdfjs-dist/cmaps','pdfjs/cmaps'],['pdfjs-dist/standard_fonts','pdfjs/standard_fonts'],['@rhwp/core','rhwp'],['qpdf-wasm-esm-embedded/qpdf.mjs','qpdf/qpdf.js'],['tesseract.js/dist/tesseract.min.js','tesseract/tesseract.min.js'],['tesseract.js/dist/worker.min.js','tesseract/worker.min.js'],['tesseract.js-core','tesseract-core']];
await fs.rm(path.join(base,'vendor','heic2any.min.js'),{force:true});
await fs.rm(path.join(base,'vendor','licenses','heic2any'),{recursive:true,force:true});
await fs.rm(path.join(base,'vendor','heic-to'),{recursive:true,force:true});
await fs.rm(path.join(base,'vendor','licenses','heic-to'),{recursive:true,force:true});
let failures=[];for(const [src,dst] of jobs){try{await copy(src,dst)}catch(e){failures.push(dst);console.error('실패:',src,e.message)}}
// Preserve upstream license/notice files alongside each distributed dependency.
for(const pkg of ['pdf-lib','pdfjs-dist','@rhwp/core','qpdf-wasm-esm-embedded','jszip','tesseract.js','tesseract.js-core']){try{let p=path.join(base,'node_modules',pkg);const names=(await fs.readdir(p)).filter(n=>/^(license|licence|notice|copying)/i.test(n));if(!names.length)throw Error('No upstream license file');for(const n of names)await copy(pkg+'/'+n,'licenses/'+pkg.replaceAll('/','_')+'/'+n)}catch(e){failures.push('license:'+pkg);console.error('라이선스 확인 필요:',pkg,e.message)}}
await fs.mkdir(path.join(base,'vendor/tessdata'),{recursive:true});console.log('OCR: kor.traineddata.gz, eng.traineddata.gz 파일은 기관 검토 후 vendor/tessdata/에 추가해야 합니다.');if(failures.length){console.error('미완료:',failures.join(', '));process.exitCode=1}
