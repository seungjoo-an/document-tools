// Limited, editable HWPX to OOXML mapping. Stops on unsupported content instead of dropping it silently.
const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const escape=x=>String(x??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const kids=(n,name)=>Array.from(n?.children||[]).filter(x=>!name||x.localName===name), one=(n,k)=>kids(n,k)[0], desc=(n,k)=>Array.from(n?.getElementsByTagNameNS('*',k)||[]), a=(n,k,def='')=>n?.getAttribute(k)??def, num=(n,k,d=0)=>{let v=Number(a(n,k,d));return Number.isFinite(v)?v:d}, tw=v=>Math.round(Number(v)/5), color=v=>/^#[0-9a-f]{6}$/i.test(v)?v.slice(1).toUpperCase():null;
const xml=s=>{let d=new DOMParser().parseFromString(s,'application/xml');if(d.querySelector('parsererror'))throw Error('HWPX XML 해석 실패');return d};
const map=(doc,k)=>new Map(desc(doc,k).filter(n=>n.hasAttribute('id')).map(x=>[a(x,'id'),x]));
const tag=(name,val)=>`<w:${name} w:val="${escape(val)}"/>`;const attr=(k,v)=>` w:${k}="${escape(v)}"`;
const R='http://schemas.openxmlformats.org/officeDocument/2006/relationships', REL='http://schemas.openxmlformats.org/package/2006/relationships';
const DRAW='http://schemas.openxmlformats.org/drawingml/2006/main', WP='http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing', PIC='http://schemas.openxmlformats.org/drawingml/2006/picture';
const NS=`xmlns:w="${W}" xmlns:r="${R}" xmlns:a="${DRAW}" xmlns:wp="${WP}" xmlns:pic="${PIC}"`;
const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const DOCX_MIME='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export async function hwpxToDocx(data){
 const zip=await JSZip.loadAsync(data);const header=zip.file('Contents/header.xml');if(!header)throw Error('HWPX header.xml 없음');const hd=xml(await header.async('string'));
 const chars=map(hd,'charPr'),paras=map(hd,'paraPr'),fills=map(hd,'borderFill'),styles=map(hd,'style');
 const fonts={};for(const ff of desc(hd,'fontface')){let lang=a(ff,'lang').toUpperCase();fonts[lang]=new Map(kids(ff,'font').map(x=>[a(x,'id'),a(x,'face')]))}
 let notes=['시험 변환: 글꼴·표·줄간격·페이지 나눔을 원본과 비교하세요.','테두리 종류, 문자 폭·자간, 행 높이는 근사 변환입니다.'];let body='',secProps='',cnt=0,tableCount=0;
 // Resolve only embedded ZIP resources; never fetch a document's external links.
 const manifest=zip.file('Contents/content.hpf'), mediaRefs=new Map(), media=new Map(), outputParts=new Map(), relationParts=new Map(), overrides=new Map();
 if(manifest){for(const n of desc(xml(await manifest.async('string')),'item')){let href=a(n,'href');if(href&&a(n,'id'))mediaRefs.set(a(n,'id'),href);}}
 let partName='document.xml',drawId=0,storyId=0,headerCount=0,footerCount=0,pictureCount=0,evenOdd=false;
 function rel(type,target){let arr=relationParts.get(partName);if(!arr)relationParts.set(partName,arr=[]);let old=arr.find(x=>x.type===type&&x.target===target);if(old)return old.id;let id='rId'+(arr.length+1);arr.push({id,type,target});return id;}
 function relXML(arr){return decl+`<Relationships xmlns="${REL}">${arr.map(x=>`<Relationship Id="${x.id}" Type="${R}/${x.type}" Target="${escape(x.target)}"/>`).join('')}</Relationships>`;}
 function imagePath(id){
  const href=mediaRefs.get(id);let candidates=href?[href,href.replace(/^\.\.\//,''),'Contents/'+href]:[];
  if(!href)candidates=Object.keys(zip.files).filter(k=>/^BinData\//i.test(k)&&k.split('/').pop().replace(/\.[^.]+$/,'')===id);
  const p=candidates.find(k=>/^BinData\/[A-Za-z0-9_.-]+$/i.test(k)&&zip.file(k));
  if(!p)throw Error('그림 리소스를 확인할 수 없음: '+id);return p;
 }
 async function loadPicture(n){
  const id=a(one(n,'img'),'binaryItemIDRef');if(!id)throw Error('그림 참조 ID 없음');
  if(media.has(id))return;
  const p=imagePath(id),b=await zip.file(p).async('uint8array');
  if(!b.length||b.length>30*1024*1024)throw Error('그림 크기 제한');
  let ext=b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47?'png':b[0]===255&&b[1]===216&&b[2]===255?'jpeg':b[0]===71&&b[1]===73&&b[2]===70?'gif':b[0]===66&&b[1]===77?'bmp':'';
  if(!ext)throw Error('지원하지 않는 그림 형식: '+p.split('.').pop());
  let target='media/image'+(media.size+1)+'.'+ext;media.set(id,{target,bytes:b,ext});
 }
 function picture(n,id){
  const img=one(n,'img'),m=media.get(a(img,'binaryItemIDRef'));if(!m)throw Error('그림 데이터 누락');
  if(desc(n,'caption').length)throw Error('그림 캡션은 아직 지원하지 않습니다.');
  if(a(img,'effect','REAL_PIC')!=='REAL_PIC'||num(img,'bright')||num(img,'contrast')||num(img,'alpha'))throw Error('그림 특수 효과는 아직 지원하지 않습니다.');
  let sz=one(n,'sz')||one(n,'curSz'),w=num(sz,'width'),h=num(sz,'height');if(w<=0||h<=0||w>1000000||h>1000000)throw Error('그림 크기 확인 실패');
  let cx=Math.round(w*127),cy=Math.round(h*127),rid=rel('image',m.target),uid=++drawId;pictureCount++;
  let flip=one(n,'flip'),rot=one(n,'rotationInfo'),ang=num(rot,'angle'),tf=(num(flip,'horizontal')?' flipH="1"':'')+(num(flip,'vertical')?' flipV="1"':'')+(ang?' rot="'+Math.round(ang*60000)+'"':'');
  let clip=one(n,'imgClip'),dim=one(n,'imgDim')||one(n,'orgSz'),dw=num(dim,'dimwidth',num(dim,'width')),dh=num(dim,'dimheight',num(dim,'height')),crop='';
  if(clip&&dw>0&&dh>0){let l=num(clip,'left'),t=num(clip,'top'),rr=num(clip,'right',dw),bb=num(clip,'bottom',dh);if(l>=0&&t>=0&&rr<=dw&&bb<=dh&&rr>l&&bb>t&&(l||t||rr!==dw||bb!==dh))crop=`<a:srcRect l="${Math.round(l/dw*100000)}" t="${Math.round(t/dh*100000)}" r="${Math.round((dw-rr)/dw*100000)}" b="${Math.round((dh-bb)/dh*100000)}"/>`;}
  const graphic=`<wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>`;
  const payload=`<wp:docPr id="${uid}" name="Picture ${uid}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="${PIC}"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="Picture ${uid}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/>${crop}<a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm${tf}><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>`;
  let pos=one(n,'pos'),inline=!pos||a(pos,'treatAsChar','1')==='1',d;
  if(inline)d=`<wp:inline distT="0" distB="0" distL="0" distR="0">${graphic}${payload}</wp:inline>`;
  else{
   const hor={PAPER:'page',PAGE:'margin',COLUMN:'column',PARA:'character'},ver={PAPER:'page',PAGE:'margin',PARA:'paragraph'};
   const hr=hor[a(pos,'horzRelTo','PARA')],vr=ver[a(pos,'vertRelTo','PARA')];if(!hr||!vr)throw Error('지원하지 않는 그림 위치 기준');
   const ha={LEFT:'left',CENTER:'center',RIGHT:'right',INSIDE:'inside',OUTSIDE:'outside'},va={TOP:'top',CENTER:'center',BOTTOM:'bottom',INSIDE:'inside',OUTSIDE:'outside'};
   const coord=(axis,ref,align,offset)=>`<wp:position${axis} relativeFrom="${ref}">${align&&offset===0?`<wp:align>${align}</wp:align>`:`<wp:posOffset>${Math.round(offset*127)}</wp:posOffset>`}</wp:position${axis}>`;
   let wrap=a(n,'textWrap','SQUARE'),behind=wrap==='BEHIND_TEXT',wrapXML=wrap==='TOP_AND_BOTTOM'?'<wp:wrapTopAndBottom/>':behind||wrap==='IN_FRONT_OF_TEXT'?'<wp:wrapNone/>':'<wp:wrapSquare wrapText="bothSides"/>';
   d=`<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${Math.max(0,num(n,'zOrder',0))}" behindDoc="${behind?1:0}" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/>${coord('H',hr,ha[a(pos,'horzAlign')],num(pos,'horzOffset'))}${coord('V',vr,va[a(pos,'vertAlign')],num(pos,'vertOffset'))}${graphic}${wrapXML}${payload}</wp:anchor>`;
  }
  return '<w:r>'+rpr(id)+'<w:drawing>'+d+'</w:drawing></w:r>';
 }
 const pageFormats={DIGIT:'decimal',ARABIC:'decimal',ROMAN_CAPITAL:'upperRoman',ROMAN_SMALL:'lowerRoman',LATIN_CAPITAL:'upperLetter',LATIN_SMALL:'lowerLetter'};
 function pageFormat(n,key){let v=a(n,key,'DIGIT');if(!pageFormats[v])throw Error('지원하지 않는 쪽 번호 모양: '+v);return pageFormats[v];}
 function pageField(id,format='decimal',prefix='',suffix=''){
  let sw=({upperRoman:'ROMAN',lowerRoman:'roman',upperLetter:'ALPHABETIC',lowerLetter:'alphabetic'})[format];
  let text=v=>v?'<w:r>'+rpr(id)+'<w:t xml:space="preserve">'+escape(v)+'</w:t></w:r>':'';
  return text(prefix)+`<w:fldSimple w:instr="PAGE${sw?' \\* '+sw:''}"><w:r>${rpr(id)}<w:t>1</w:t></w:r></w:fldSimple>`+text(suffix);
 }
 function autoNum(n,id){if(a(n,'numType','PAGE')!=='PAGE')throw Error('쪽 번호 이외 자동 번호 미지원');let fmt=one(n,'autoNumFormat');return pageField(id,pageFormat(fmt,'type'),a(fmt,'prefixChar'),a(fmt,'suffixChar'));}
 function story(kind,content){
  let name=kind+(++storyId)+'.xml',prev=partName;partName=name;try{let out=content();if(!out)out='<w:p/>';outputParts.set(name,decl+`<w:${kind==='header'?'hdr':'ftr'} ${NS}>${out}</w:${kind==='header'?'hdr':'ftr'}>`);overrides.set(name,'application/vnd.openxmlformats-officedocument.wordprocessingml.'+kind+'+xml');}
  finally{partName=prev;}if(kind==='header')headerCount++;else footerCount++;return rel(kind,name);
 }
 // Repeated copies of a single header (e.g. in table cells) may differ only in object IDs.
 // Compare full visible structure, including text, sizes, styles and image content, before deduplication.
 const sameImage=(x,y)=>{if(x===y)return true;const m=media.get(x)?.bytes,k=media.get(y)?.bytes;return !!m&&!!k&&m.length===k.length&&m.every((v,i)=>v===k[i]);};
 function equivalentStory(aNode,bNode){
  const singleImage=desc(aNode,'pic').length===1&&desc(bNode,'pic').length===1;
  function same(x,y){
   if(!x||!y||x.nodeType!==y.nodeType)return false;
   if(x.nodeType!==1)return x.nodeValue===y.nodeValue;
   if(x.localName!==y.localName||x.namespaceURI!==y.namespaceURI)return false;
   const attrs=n=>Array.from(n.attributes).filter(q=>q.namespaceURI!=='http://www.w3.org/2000/xmlns/'&&!['id','instid','instId'].includes(q.localName)&&!(singleImage&&n.localName==='pic'&&q.localName==='zOrder')).sort((a,b)=>(a.namespaceURI||'').localeCompare(b.namespaceURI||'')||a.localName.localeCompare(b.localName));
   const ax=attrs(x),ay=attrs(y);if(ax.length!==ay.length)return false;
   for(let i=0;i<ax.length;i++){const a=ax[i],b=ay[i];if(a.localName!==b.localName||a.namespaceURI!==b.namespaceURI)return false;if(a.value!==b.value&&!(x.localName==='img'&&a.localName==='binaryItemIDRef'&&sameImage(a.value,b.value)))return false;}
   const children=n=>Array.from(n.childNodes).filter(c=>c.nodeType===1?c.localName!=='linesegarray':c.nodeType===3||c.nodeType===4?n.localName==='t'||c.nodeValue.trim()!=='':false);
   const cx=children(x),cy=children(y);return cx.length===cy.length&&cx.every((c,i)=>same(c,cy[i]));
  }
  return same(aNode,bNode);
 }
 function sectionStories(d){
  const refs=[],defs={header:new Map(),footer:new Map()};
  for(const kind of ['header','footer'])for(const n of desc(d,kind)){
   let t=a(n,'applyPageType','BOTH');if(!['BOTH','ODD','EVEN'].includes(t))throw Error('지원하지 않는 머리말·꼬리말 적용 방식: '+t);
   let old=defs[kind].get(t);if(old&&!equivalentStory(old,n))throw Error('동일 구역 내 서로 다른 머리말·꼬리말은 원본 보존을 위해 변환을 중단합니다.');
   if(!old||n.parentElement?.localName==='ctrl')defs[kind].set(t,n);
  }
  let nums=desc(d,'pageNum');if(nums.length>1)throw Error('한 구역의 여러 쪽 번호 설정은 아직 지원하지 않습니다.');
  const pn=nums[0],pPos=a(pn,'pos','NONE');let numKind=pPos.startsWith('TOP_')||pPos.endsWith('_TOP')?'header':pPos.startsWith('BOTTOM_')||pPos.endsWith('_BOTTOM')?'footer':'';
  if(pn&&pPos!=='NONE'&&!numKind)throw Error('지원하지 않는 쪽 번호 위치: '+pPos);
  let fmt=pn&&numKind?pageFormat(pn,'formatType'):'decimal',side=a(pn,'sideChar').trim();
  function numPara(even){let al=pPos.endsWith('_LEFT')?'left':pPos.endsWith('_RIGHT')?'right':pPos.startsWith('OUTSIDE')?(even?'left':'right'):pPos.startsWith('INSIDE')?(even?'right':'left'):'center';return '<w:p><w:pPr>'+tag('jc',al)+'</w:pPr>'+pageField('0',fmt,side?side+' ':'',side?' '+side:'')+'</w:p>'}
  for(const kind of ['header','footer']){
   const m=defs[kind],odd=m.get('ODD')||m.get('BOTH'),even=m.get('EVEN')||m.get('BOTH');
   const distinct=m.has('ODD')||m.has('EVEN')||(kind===numKind&&/^(INSIDE|OUTSIDE)/.test(pPos));if(distinct)evenOdd=true;
   const render=(n,ev)=>()=>{let sub=one(n,'subList'),paras=kids(sub,'p');if(n&&!sub)throw Error('머리말·꼬리말 본문 구조 확인 실패');let out=paras.map(paragraph).join('');if(kind===numKind&&!desc(n,'autoNum').some(x=>a(x,'numType','PAGE')==='PAGE'))out+=numPara(ev);return out||'<w:p/>'};
   let defaultId=story(kind,render(odd,false));refs.push(`<w:${kind}Reference w:type="default" r:id="${defaultId}"/>`);
   let evenId=distinct?story(kind,render(even,true)):defaultId;refs.push(`<w:${kind}Reference w:type="even" r:id="${evenId}"/>`);
  }
  let start=desc(d,'newNum').filter(n=>a(n,'numType','PAGE')==='PAGE');if(start.length>1)throw Error('한 구역의 여러 쪽 번호 시작값 미지원');
  let startValue=start.length?num(start[0],'num',1):0;
  return {refs:refs.join(''),number:pn||start.length?`<w:pgNumType w:fmt="${fmt}"${startValue>0?' w:start="'+startValue+'"':''}/>`:''};
 }
 const names=Object.keys(zip.files).filter(k=>/^Contents\/section\d+\.xml$/i.test(k)).sort((a,b)=>+a.match(/\d+/)[0]-+b.match(/\d+/)[0]);if(!names.length)throw Error('본문 section XML 없음');if(names.length>200)throw Error('한 번에 최대 200개 구역을 처리할 수 있습니다.');
 function fontFor(c,lang){let id=a(one(c,'fontRef'),lang.toLowerCase());return fonts[lang]?.get(id)||fonts.HANGUL?.get(id)||'맑은 고딕'}
 function rpr(id){let c=chars.get(id);if(!c)return '';let k=fontFor(c,'HANGUL'),l=fontFor(c,'LATIN'),sz=Math.max(2,Math.round(num(c,'height',1000)/50)),s=`<w:rFonts w:ascii="${escape(l)}" w:hAnsi="${escape(l)}" w:eastAsia="${escape(k)}" w:cs="${escape(k)}"/>`;
 if(one(c,'bold'))s+='<w:b/><w:bCs/>';if(one(c,'italic'))s+='<w:i/><w:iCs/>';let u=one(c,'underline');if(u&&a(u,'type')!=='NONE')s+=tag('u','single');if(one(c,'strikeout')&&a(one(c,'strikeout'),'shape','NONE')!=='NONE')s+='<w:strike/>';let col=color(a(c,'textColor'));if(col)s+=tag('color',col);s+=tag('sz',sz)+tag('szCs',sz);let sp=num(one(c,'spacing'),'hangul',0);if(sp)s+=tag('spacing',Math.round(sp*sz/10));let ratio=num(one(c,'ratio'),'hangul',100);if(ratio!==100)s+=tag('w',Math.max(1,Math.min(600,ratio)));return '<w:rPr>'+s+'</w:rPr>'}
 function ppr(p){let id=a(p,'paraPrIDRef'),v=paras.get(id),align=a(one(v,'align'),'horizontal','LEFT'),margin=one(v,'margin'),spacing=one(v,'lineSpacing'),s='';let type=a(spacing,'type','PERCENT'),value=num(spacing,'value',160);let line=type==='PERCENT'?Math.round(value*2.4):tw(value);let rule=type==='PERCENT'?'auto':type==='FIXED'?'exact':'atLeast';let mar=k=>tw(num(one(margin,k),'value',0));s+=`<w:spacing w:before="${Math.max(0,mar('prev'))}" w:after="${Math.max(0,mar('next'))}" w:line="${Math.max(1,line)}" w:lineRule="${rule}"/>`;let indent=mar('intent');s+=`<w:ind w:left="${Math.max(0,mar('left'))}" w:right="${Math.max(0,mar('right'))}" ${indent<0?'w:hanging="'+(-indent)+'"':'w:firstLine="'+indent+'"'}/>`;s+=tag('jc',({LEFT:'left',RIGHT:'right',CENTER:'center',JUSTIFY:'both',DISTRIBUTE:'distribute',DISTRIBUTE_SPACE:'distribute'})[align]||'left');if(a(p,'pageBreak')==='1')s+='<w:pageBreakBefore/>';return '<w:pPr>'+s+'</w:pPr>'}
 function tx(n,id){let str='';for(const k of n.childNodes){if(k.nodeType===3||k.nodeType===4)str+=`<w:t xml:space="preserve">${escape(k.nodeValue)}</w:t>`;else if(k.localName==='tab')str+='<w:tab/>';else if(['lineBreak','br'].includes(k.localName))str+='<w:br/>';else if(k.localName==='nbSpace'||k.localName==='fwSpace')str+='<w:t xml:space="preserve"> </w:t>';else throw Error('지원하지 않는 텍스트 요소: '+k.localName)}return '<w:r>'+rpr(id)+str+'</w:r>'}
 function paragraph(p){cnt++;let chunks=[],rs='',pp=ppr(p);const flush=()=>{if(rs){chunks.push('<w:p>'+pp+rs+'</w:p>');rs=''}};for(const run of kids(p,'run')){let id=a(run,'charPrIDRef','0');for(const n of kids(run)){switch(n.localName){case 't':rs+=tx(n,id);break;case 'tbl':flush();chunks.push(table(n));break;case 'pic':rs+=picture(n,id);break;case 'secPr':page(n);break;case 'ctrl':for(const k of kids(n)){if(k.localName==='autoNum')rs+=autoNum(k,id);else if(!['colPr','header','footer','pageNum','pageNumCtrl','newNum'].includes(k.localName))throw Error('지원하지 않는 제어 요소: '+k.localName)}break;default:throw Error('지원하지 않는 본문 요소: '+n.localName)}}}flush();return chunks.join('')||'<w:p>'+pp+'</w:p>'}
 function border(id){let v=fills.get(id),s='';for(let k of ['top','left','bottom','right']){let b=one(v,k+'Border');let ty=a(b,'type','SOLID');let val=({NONE:'nil',SOLID:'single',DASH:'dashed',DOT:'dotted',DOUBLE_SLIM:'double',DASH_DOT:'dotDash'})[ty]||'single';let w=parseFloat(a(b,'width','0.12'))||.12;let c=color(a(b,'color'))||'000000';s+=`<w:${k} w:val="${val}" w:sz="${Math.max(2,Math.min(96,Math.round(w*22.68)))}" w:color="${c}"/>`}return '<w:tcBorders>'+s+'</w:tcBorders>'}
 function shade(id){let f=fills.get(id),b=desc(f,'winBrush')[0],c=color(a(b,'faceColor'));return c?`<w:shd w:val="clear" w:fill="${c}"/>`:''}
 function cellWidth(tc){return tw(num(one(tc,'cellSz'),'width',0))}
 function table(t){tableCount++;let rows=kids(t,'tr'),n=num(t,'colCnt',0)||Math.max(...rows.map(r=>kids(r,'tc').reduce((n,c)=>n+num(one(c,'cellSpan'),'colSpan',1),0)));if(n<1||n>100||!rows.length)throw Error('표 열 구조 오류');let cols=Array(n).fill(0),grid=Array.from({length:rows.length},()=>Array(n).fill(null));
 for(let ri=0;ri<rows.length;ri++){let cur=0;for(const tc of kids(rows[ri],'tc')){let addr=one(tc,'cellAddr'),sp=one(tc,'cellSpan');let r=num(addr,'rowAddr',ri),c=addr?num(addr,'colAddr',cur):cur,cs=num(sp,'colSpan',1),rs=num(sp,'rowSpan',1);if(r!==ri||c<0||c+cs>n||r+rs>rows.length||cs<1||rs<1)throw Error('지원하지 않는 표 병합 구조');let width=cellWidth(tc);if(cs===1&&width>0)cols[c]=Math.max(cols[c],width);let item={tc,r,c,cs,rs,width};for(let i=r;i<r+rs;i++)for(let j=c;j<c+cs;j++){if(grid[i][j])throw Error('표 병합 겹침');grid[i][j]=item}cur=c+cs}}
 for(const row of grid)for(const item of row){if(!item)throw Error('표 내부 빈 셀 구조');if(item.width>0&&item.cs>1){let missing=[];let known=0;for(let i=item.c;i<item.c+item.cs;i++)if(cols[i])known+=cols[i];else missing.push(i);if(missing.length)missing.forEach(i=>cols[i]=Math.max(100,Math.round((item.width-known)/missing.length)))}}
 let total=tw(num(one(t,'sz'),'width',0));cols=cols.map(x=>x||Math.round((total||9000)/n));total=cols.reduce((s,x)=>s+x,0);let out=`<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${cols.map(w=>`<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`;
 for(let ri=0;ri<rows.length;ri++){let row=grid[ri],minH=0;for(const item of row)if(item.r===ri&&item.rs===1)minH=Math.max(minH,tw(num(one(item.tc,'cellSz'),'height',0)));out+='<w:tr>'+ (minH?`<w:trPr><w:trHeight w:val="${minH}" w:hRule="atLeast"/></w:trPr>`:'');for(let ci=0;ci<n;){let v=row[ci];if(v.c!==ci)throw Error('잘못된 표 열');let tc=v.tc,sub=one(tc,'subList'),margin=one(tc,'cellMargin'),width=cols.slice(ci,ci+v.cs).reduce((s,x)=>s+x,0),id=a(tc,'borderFillIDRef'),sp=v.cs>1?tag('gridSpan',v.cs):'',vm=v.rs>1?(v.r===ri?'<w:vMerge w:val="restart"/>':'<w:vMerge/>'):'';let m=margin?'<w:tcMar>'+['top','left','bottom','right'].map(k=>`<w:${k} w:w="${Math.max(0,tw(num(margin,k,0)))}" w:type="dxa"/>`).join('')+'</w:tcMar>':'';let va=({TOP:'top',CENTER:'center',BOTTOM:'bottom'})[a(sub,'vertAlign')]||'top';let pr=`<w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${sp}${vm}${border(id)}${shade(id)}${m}${tag('vAlign',va)}</w:tcPr>`;let content=v.r===ri?kids(sub,'p').map(paragraph).join(''):'';out+='<w:tc>'+pr+(content||'<w:p/>')+(content.endsWith('</w:tbl>')?'<w:p/>':'')+'</w:tc>';ci+=v.cs}out+='</w:tr>'}return out+'</w:tbl>'}
 function page(s){let p=one(s,'pagePr');if(!p)return;let m=one(p,'margin');let w=tw(num(p,'width',59528)),h=tw(num(p,'height',84189));secProps=`<w:pgSz w:w="${w}" w:h="${h}" ${w>h?'w:orient="landscape"':''}/><w:pgMar ${['top','right','bottom','left','header','footer','gutter'].map(k=>attr(k,Math.max(0,tw(num(m,k,k==='header'||k==='footer'?3600:k==='gutter'?0:7200))))).join('')}/>`;}
 // Preflight all sections before creating an output; never silently drop an unsupported object.
 const sections=[];const blocked=new Map();const unsupported=['shape','rect','ellipse','line','polygon','arc','curve','ole','equation','footNote','endNote','chart','video','container','textart','fieldBegin','fieldEnd','formObject','memo','switch'];
 const labels={pic:'그림',header:'머리말',footer:'꼬리말',pageNum:'쪽 번호',pageNumCtrl:'쪽 번호',colPr:'다단',switch:'조건부 서식'};
 function flag(k,i){if(!blocked.has(k))blocked.set(k,new Set());blocked.get(k).add(i+1)}
 for(let i=0;i<names.length;i++){let d;try{d=xml(await zip.file(names[i]).async('string'))}catch(e){throw Error(`구역 ${i+1}/${names.length}: ${e.message}`)}sections.push(d);
  for(const k of unsupported)if(desc(d,k).length)flag(k,i);
  for(const node of desc(d,'ctrl'))for(const k of kids(node)){if(!['colPr','header','footer','pageNum','pageNumCtrl','autoNum','newNum'].includes(k.localName))flag(k.localName,i);else if(k.localName==='colPr'&&num(k,'colCount',num(k,'colCnt',1))>1)flag('colPr',i);else if(k.localName==='pageNumCtrl'&&a(k,'pageStartsOn','BOTH')!=='BOTH')flag('pageNumCtrl',i);else if(['autoNum','newNum'].includes(k.localName)&&a(k,'numType','PAGE')!=='PAGE')flag(k.localName,i)}
  for(const n of desc(d,'pic'))try{await loadPicture(n)}catch(e){throw Error('구역 '+(i+1)+': '+e.message)}
 }
 if(blocked.size){const items=[...blocked].map(([k,v])=>`${labels[k]||k}: 구역 ${[...v].join(', ')}`);throw Error(`전체 ${names.length}개 구역을 확인했습니다. 다중 구역 처리는 지원하지만 다음 요소의 서식 보존은 아직 지원하지 않아 변환을 중단합니다. ${items.join(' / ')}. 원본은 변경하지 않았습니다.`)}
 let finalRefs='',finalNumber='';
 for(let i=0;i<sections.length;i++){
  const d=sections[i];secProps='';let part='';
  try{
   for(const p of kids(d.documentElement,'p'))part+=paragraph(p);
   if(!part)throw Error('본문 문단 없음');
   if(sections.length>1&&!secProps)throw Error('구역 용지 설정을 확인할 수 없음');
   const stories=sectionStories(d);finalRefs=stories.refs;finalNumber=stories.number;
   if(i<sections.length-1){
    // Attach a Word section break to a dedicated minimal paragraph. This is required when a section ends with a table.
    const sect=`<w:sectPr>${stories.refs}<w:type w:val="nextPage"/>${secProps}${stories.number}</w:sectPr>`;
    if(part.endsWith('</w:p>')){const pStart=part.lastIndexOf('<w:p>'),prEnd=part.indexOf('</w:pPr>',pStart);if(pStart>=0&&prEnd>=0)part=part.slice(0,prEnd)+sect+part.slice(prEnd);else part+=`<w:p><w:pPr>${sect}</w:pPr></w:p>`;}
    else part+=`<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/></w:rPr>${sect}</w:pPr></w:p>`;
   }
   body+=part;
  }catch(e){throw Error(`구역 ${i+1}/${sections.length}: ${e.message} (원본 유지)`)}
 }
 notes.push(`구역 ${sections.length}개 변환: 구역별 용지 크기·여백·구역 나눔 적용. 페이지 수와 실제 배치는 반드시 검토하세요.`);
 if(!cnt||!body)throw Error('본문이 비어 있거나 지원하지 않는 구조입니다.');
 let z=new JSZip();const ct={png:'image/png',jpeg:'image/jpeg',gif:'image/gif',bmp:'image/bmp'};let types=new Set();
 for(const m of media.values()){z.file('word/'+m.target,m.bytes);types.add(m.ext);}
 if(evenOdd){outputParts.set('settings.xml',decl+`<w:settings xmlns:w="${W}"><w:evenAndOddHeaders/></w:settings>`);overrides.set('settings.xml','application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml');rel('settings','settings.xml');}
 for(const [name,data] of outputParts)z.file('word/'+name,data);
 for(const [name,arr] of relationParts)if(arr.length)z.file('word/_rels/'+name+'.rels',relXML(arr));
 z.file('[Content_Types].xml',decl+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[...types].map(t=>`<Default Extension="${t}" ContentType="${ct[t]}"/>`).join('')}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>${[...overrides].map(([name,type])=>`<Override PartName="/word/${name}" ContentType="${type}"/>`).join('')}</Types>`);
 z.file('_rels/.rels',relXML([{id:'rId1',type:'officeDocument',target:'word/document.xml'}]));
 z.file('word/document.xml',decl+`<w:document ${NS}><w:body>${body}<w:sectPr>${finalRefs}${sections.length>1?'<w:type w:val="nextPage"/>':''}${secProps||'<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>'}${finalNumber}</w:sectPr></w:body></w:document>`);
 notes.push(`본문·셀 문단 ${cnt}개, 표 ${tableCount}개, 그림 ${pictureCount}개, 머리말/꼬리말 파트 ${headerCount+footerCount}개 변환`);
 notes.push('그림 위치·겹침·머리말/꼬리말의 구역별 적용 및 쪽 번호는 근사 변환입니다. Word 및 Google Docs에서 실제 페이지를 원본과 대조하세요.');
 return {bytes:await z.generateAsync({type:'uint8array',compression:'DEFLATE'}),notes};
}
