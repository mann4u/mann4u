const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let createCanvas;
try{({createCanvas}=require('@napi-rs/canvas'))}catch{}
const source=fs.readFileSync(require('node:path').join(__dirname,'../docs/lab.js'),'utf8');
function fixture(){
 const elements=new Map(),images=[],screen=createCanvas(1440,1440);
 screen.getBoundingClientRect=()=>({left:0,top:0,width:720,height:720});
 screen.setPointerCapture=()=>{};
 function element(id){
  if(id==='screen')return screen
  if(!elements.has(id))elements.set(id,{value:({cols:160,contrast:100,brightness:100,gamma:20,timeline:0})[id]||0,selectedIndex:0,checked:false,disabled:false,dataset:{},textContent:'',insertAdjacentHTML(){}})
  return elements.get(id)
 }
 const document={getElementById:element,createElement:()=>createCanvas(1,1),querySelector:element,querySelectorAll:()=>['set','color','effect'].map(element)}
 const context=vm.createContext({document,window:{},Image:class{constructor(){
  const image=createCanvas(1440,1440),ctx=image.getContext('2d');
  ctx.fillStyle='#fa2814';ctx.fillRect(0,0,720,1440);
  ctx.fillStyle='#126ec8';ctx.fillRect(720,0,720,1440);
  image.naturalWidth=1440;image.naturalHeight=1440;images.push(image);return image
 }},URL,Blob,matchMedia:()=>({matches:false}),requestAnimationFrame:()=>1,cancelAnimationFrame(){},performance:{now:()=>0},setTimeout,clearTimeout,navigator:{}})
 vm.runInContext(source,context);images[0].onload()
 const go=t=>{element('timeline').value=t;element('timeline').oninput()}
 const rgba=(x,y)=>Array.from(screen.getContext('2d').getImageData(x,y,1,1).data);
 return {context,screen,element,go,rgba}
}
test('real canvas: original stays colorful, grayscale and sampling output equal RGB channels',{skip:!createCanvas},()=>{
 const f=fixture();assert.deepEqual(f.rgba(400,400),[250,40,20,255]);assert.deepEqual(f.rgba(1000,400),[18,110,200,255]);
 f.go(1600);assert.deepEqual(f.rgba(400,400),[83,83,83,255]);assert.deepEqual(f.rgba(1000,400),[97,97,97,255]);
 f.go(3000);assert.deepEqual(f.rgba(400,400),[83,83,83,255]);assert.deepEqual(f.rgba(1000,400),[97,97,97,255]);
 f.element('reset').onclick();assert.deepEqual(f.rgba(400,400),[250,40,20,255])
})
test('real canvas: overlapping brush coverage has no internal seams and clear restores artwork',{skip:!createCanvas},()=>{
 const f=fixture();f.go(8000);
 const before=f.rgba(440,720);
 const e={button:0,pointerId:1,clientX:100,clientY:360};
 f.screen.onpointerdown(e);
 for(let x=110;x<=650;x+=10)f.screen.onpointermove({...e,clientX:x});
 f.screen.onpointerup(e);
 // Every pixel in the interior of the painted path must exactly match original.
 const pixels=f.screen.getContext('2d').getImageData(210,680,1080,80).data;
 for(let i=0;i<pixels.length;i+=4){
  const x=210+(i/4)%1080;
  const expected=x<720?[250,40,20,255]:[18,110,200,255];
  assert.deepEqual(Array.from(pixels.subarray(i,i+4)),expected,'interior seam at x='+x)
 }
 f.element('clear').onclick();assert.deepEqual(f.rgba(440,720),before)
})
