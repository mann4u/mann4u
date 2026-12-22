const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../docs/lab.js'),'utf8');
function fixture(reduce=true){
 const elements=new Map(),images=[],frames=new Map(),downloads=[],revoked=[],clipboard=[],created=[];
 let handle=0;const timers=new Map();
 function element(id){
  if(elements.has(id))return elements.get(id)
  const e={id,value:({cols:160,contrast:100,brightness:100,gamma:20,timeline:0})[id]||0,selectedIndex:0,checked:false,disabled:false,dataset:{},textContent:'',width:1440,height:1440,style:{},
   insertAdjacentHTML(){},getBoundingClientRect(){return {left:0,top:0,width:720,height:720}},setPointerCapture(){},remove(){},click(){if(this.download)downloads.push(this.download)},
   getContext(){return this.context ||= {clearRect(){},fillRect(){},drawImage(){},beginPath(){},save(){},restore(){},clip(){},rect(){},arc(){},ellipse(){},translate(){},scale(){},rotate(){},quadraticCurveTo(){},createRadialGradient(){return {addColorStop(){}}},stroke(){},fill(){},moveTo(){},lineTo(){},putImageData(){},fillText(){},measureText(){return {width:9}},getImageData(x,y,w,h){const a=new Uint8ClampedArray(w*h*4);for(let i=0;i<a.length;i+=4){a[i]=a[i+1]=a[i+2]=Math.floor(i/4%256);a[i+3]=255}return {data:a}}}},
   toBlob(cb){cb(new Blob(['png']))}
  };elements.set(id,e);return e
 }
 const doc={getElementById:element,createElement:(name)=>element(name+'-'+ ++handle),querySelector:element,querySelectorAll:()=>['set','color','effect'].map(element),body:{append(){}}};
 const ctx=vm.createContext({document:doc,window:{},Image:class{constructor(){images.push(this)}},URL:{createObjectURL(blob){created.push(blob);return 'blob:'+created.length},revokeObjectURL(url){revoked.push(url)}},Blob,matchMedia:()=>({matches:reduce}),requestAnimationFrame:f=>{frames.set(++handle,f);return handle},cancelAnimationFrame:id=>frames.delete(id),performance:{now:()=>0},setTimeout:fn=>{timers.set(++handle,fn);return handle},clearTimeout:id=>timers.delete(id),navigator:{clipboard:{writeText:async s=>clipboard.push(s)}},console})
 vm.runInContext(source,ctx)
 return {element,images,frames,timers,downloads,revoked,clipboard,created,ctx,eval:s=>vm.runInContext(s,ctx),decode(w=640,h=640,index=images.length-1){Object.assign(images[index],{naturalWidth:w,naturalHeight:h,width:w,height:h});images[index].onload()},tick(){for(const [id,fn] of [...frames]){frames.delete(id);fn(8000)}}}
}
test('initial loading guards, then default example waits on original',()=>{const f=fixture();assert.equal(f.element('png').disabled,true);f.element('png').onclick();assert.equal(f.downloads.length,0);f.decode();assert.equal(f.element('png').disabled,false);assert.equal(f.eval('t'),0);assert.equal(f.frames.size,0);assert.equal(f.element('play').textContent,'▶ 开始');assert.equal(f.element('meta').textContent,'160 × 80 · 12,800')})
test('geometry preserves aspect ratio and limits tall grid',()=>{let f=fixture();for(const [w,h] of [[10000,100],[100,10000],[1,10000],[640,480],[480,640]]){let g=f.eval('geometry('+w+','+h+',300)');assert.ok(Math.abs(g.w/g.h-w/h)<1e-10);assert.ok(g.cols>=1&&g.cols<=300&&g.rows>=1&&g.rows<=600&&g.cols*g.rows<=60000);assert.ok(g.x0>=0&&g.y0>=0)}})
test('latest image wins; stale failure does not override success; invalid file preserves current image',()=>{const f=fixture();f.eval('load({size:40,type:"image/png"})');f.eval('load({size:80,type:"image/webp"})');f.decode(800,400,2);f.images[1].onerror();assert.equal(f.element('hint').textContent,'');assert.equal(f.eval('img.naturalWidth'),800);f.eval('load({size:1,type:"text/plain"})');assert.match(f.element('hint').textContent,/25 MB/);assert.equal(f.element('svg').disabled,false);assert.equal(f.eval('img.naturalWidth'),800)})
test('oversized decode fails without discarding previous image',()=>{const f=fixture();f.decode();f.eval('load({size:100,type:"image/png"})');f.decode(10000,10000);assert.match(f.element('hint').textContent,/4000 万/);assert.equal(f.eval('img.naturalWidth'),640)})
test('slider changes coalesce; invert, effect, replay and scrub work; reset restores defaults',()=>{const f=fixture();f.decode();f.element('cols').value=300;f.element('aside').oninput({target:f.element('cols')});f.element('invert').checked=true;f.element('aside').oninput({target:f.element('invert')});assert.equal(f.frames.size,1);f.tick();assert.equal(f.eval('cols'),300);assert.equal(f.eval('t'),0);f.element('effect').selectedIndex=2;f.element('aside').oninput({target:f.element('effect')});assert.equal(f.eval('t'),4000);assert.equal(f.element('stage').textContent,'04 字符映射');assert.equal(f.element('play').textContent,'Ⅱ 暂停');f.tick();assert.equal(f.eval('t'),8000);assert.equal(f.element('play').textContent,'↻ 重播');f.element('play').onclick();assert.equal(f.eval('t'),0);f.element('timeline').value=5000;f.element('timeline').oninput();assert.equal(f.eval('t'),5000);f.element('reset').onclick();assert.equal(f.eval('cols'),160);assert.equal(f.element('invert').checked,false);assert.equal(f.eval('t'),0);assert.equal(f.frames.size,0);assert.equal(f.element('play').textContent,'▶ 开始')})
test('exports use most recent settings and SVG has matching canvas geometry',async()=>{const f=fixture();f.decode(800,400);f.element('cols').value=40;f.element('aside').oninput({target:f.element('cols')});f.element('txt').onclick();const txt=await f.created.at(-1).text();assert.equal(txt.split('\n').length,10);assert.ok(txt.split('\n').every(l=>l.length===40));f.element('svg').onclick();const svg=await f.created.at(-1).text();assert.ok(svg.startsWith('<svg'));assert.match(svg,/viewBox="0 0 1440 1440"/);assert.match(svg,/dominant-baseline="central"/);assert.ok(svg.endsWith('</svg>'));await f.element('md').onclick();assert.equal(f.clipboard[0],'\x60\x60\x60text\n'+txt+'\n\x60\x60\x60');f.element('png').onclick();assert.deepEqual(f.downloads,['ascii-lab.txt','ascii-lab.svg','ascii-lab.png'])})
test('pointer click reveals a cell, drag updates, clearing and cancel reset pointer state',()=>{const f=fixture();f.decode();const c=f.element('screen'),e={button:0,pointerId:1,clientX:360,clientY:360};c.onpointerdown(e);assert.equal(f.eval('t'),0);f.element('timeline').value=8000;f.element('timeline').oninput();c.onpointerdown(e);assert.match(f.element('hint').textContent,/RGB/);assert.equal(f.eval('drag'),true);c.onpointermove({...e,clientX:400});assert.equal(f.eval('lastPoint[0]'),800);assert.equal(f.element('clear').disabled,false);c.onpointercancel(e);assert.equal(f.eval('drag'),false);f.element('clear').onclick();assert.match(f.element('hint').textContent,/已清除/);assert.equal(f.element('clear').disabled,true);assert.equal(c.onwheel,undefined)})

test('grayscale changes colorful RGB into luminance but preserves alpha',()=>{const f=fixture();assert.deepEqual(Array.from(f.eval('grayscale(new Uint8ClampedArray([255,0,0,255,0,255,0,128,0,0,255,0]))')),[54,54,54,255,182,182,182,128,18,18,18,0])})
test('parameter edits, clicking canvas and export never start playback from original',()=>{const f=fixture();f.decode();f.element('brightness').value=60;f.element('aside').oninput({target:f.element('brightness')});f.element('svg').onclick();assert.equal(f.eval('t'),0);assert.equal(f.frames.size,0);f.element('screen').onpointerdown({button:0,pointerId:1,clientX:200,clientY:200});assert.equal(f.eval('t'),0);f.element('play').onclick();f.element('play').onclick();assert.equal(f.frames.size,0);assert.equal(f.element('play').textContent,'▶ 开始')})
test('new import returns to original, even after previous conversion',()=>{const f=fixture();f.decode();f.element('timeline').value=8000;f.element('timeline').oninput();f.eval('load({size:4,type:"image/png"})');f.decode(800,600);assert.equal(f.eval('t'),0);assert.equal(f.frames.size,0);assert.equal(f.element('play').textContent,'▶ 开始')})

test('default cats blink without changing animation position; imported images blink only in header',async()=>{
 const f=fixture();f.decode();await f.element('m').onclick();assert.equal(f.eval('t'),0);assert.equal(f.eval('blink'),true);assert.equal(f.element('cat-face').dataset.blink,'false')
 f.eval('load({size:4,type:"image/png"})');f.decode(800,600);assert.equal(f.eval('blink'),false);assert.equal(f.element('cat-face').dataset.blink,'false')
 await f.element('m').onclick();assert.equal(f.eval('t'),0);assert.equal(f.eval('blink'),false);assert.equal(f.element('cat-face').dataset.blink,'true')
 for(const fn of f.timers.values())fn();assert.equal(f.element('cat-face').dataset.blink,'false')
})

test('effect changes always restart fourth stage, cancel prior playback, and keep only one animation',()=>{const f=fixture();f.decode();for(let i=0;i<3;i++){f.element('effect').selectedIndex=i;f.element('aside').oninput({target:f.element('effect')});assert.equal(f.eval('t'),4000);assert.equal(f.element('stage').textContent,'04 字符映射');assert.equal(f.frames.size,1)}f.tick();assert.equal(f.eval('t'),8000);assert.equal(f.element('play').textContent,'↻ 重播')})
test('photo blink moves local eye pixels while preserving pixels outside the eye region',()=>{const f=fixture(),n=460;const src=new Uint8ClampedArray(n*n*4);for(let i=0;i<src.length;i+=4){src[i]=src[i+1]=src[i+2]=200;src[i+3]=255}
 for(let y=109;y<=139;y++)for(let x=68;x<=108;x++){const i=(y*n+x)*4;src[i]=src[i+1]=src[i+2]=20}
 f.ctx.input=src;f.ctx.output=src.slice();f.eval('eyeWarp(input,output,1)');const out=f.ctx.output;const center=(124*n+88)*4;assert.ok(out[center]>150);assert.equal(out[0],200);assert.equal(out[(400*n+400)*4],200);assert.equal(out[center+3],255)
})

test('playful wink synchronizes both cats and glints, and restores the unmodified image',()=>{
 const f=fixture(false);f.decode();const before=f.eval('txt()');f.eval('blinkCat()')
 const observed=[];while(f.timers.size){observed.push(Array.from(f.eval('blinkFrame.sparks')));assert.equal(f.eval('blinkFrame.eyes[1]'),f.eval('blinkFrame.eyes[2]'));const [id,fn]=f.timers.entries().next().value;f.timers.delete(id);fn()}
 assert.deepEqual(observed,[[.55,.55],[1,1],[.55,.55],[.15,.15]])
 assert.equal(f.eval('blink'),false);assert.equal(f.eval('blinkFrame'),null);assert.equal(f.eval('t'),0);assert.equal(f.eval('txt()'),before)
})
test('independent eye warp leaves the non-winking eye unchanged',()=>{
 const f=fixture(),n=460,src=new Uint8ClampedArray(n*n*4);for(let i=0;i<src.length;i+=4){src[i]=src[i+1]=src[i+2]=200;src[i+3]=255}
 for(const [cx,cy] of [[88,124],[185,140]])for(let y=cy-15;y<=cy+15;y++)for(let x=cx-20;x<=cx+20;x++){const i=(y*n+x)*4;src[i]=src[i+1]=src[i+2]=20}
 f.ctx.input=src;f.ctx.output=src.slice();f.eval('eyeWarp(input,output,[0,1,0,0])')
 assert.equal(f.ctx.output[(124*n+88)*4],20);assert.ok(f.ctx.output[(140*n+185)*4]>150)
})
