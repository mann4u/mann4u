const $=id=>document.getElementById(id),c=$('screen'),ctx=c.getContext('2d'), layer=()=>document.createElement('canvas'), art=layer(), grid=layer(), grayGrid=layer(), mask=layer(), reveal=layer(), original=layer(), gray=layer(), base=layer(),N=c.width,bg='#1e1e2e'
for(const x of [art,mask,reveal,original,gray,base])x.width=x.height=N
let img,w,h,x0,y0,cols,rows,chars,pix,lum,colors,raf,t=0,start,drag=false,pt,blink=false,cats=true,seq=0
let revealScores,columnScores
let lastPoint,blinkTimer,hasPaint=false,loading=false,buildFrame=0,activePointer=null,audio
const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const exportIds=['png','svg','txt','md'], controlIds=['timeline','play','reset','clear','m','cols','contrast','brightness','gamma','set','color','effect','invert',...exportIds]
function updateControls(){for(const id of controlIds)$(id).disabled=!img||loading;$('clear').disabled=!img||loading||!hasPaint}
function status(message){$('hint').textContent=message}
const opts=[['cols','列数',20,300,160],['contrast','对比度',0,200,100],['brightness','亮度',0,200,100],['gamma','Gamma',1,30,20]]
for(const [id,name,min,max,v] of opts){
 $('sliders').insertAdjacentHTML('beforeend','<label for="'+id+'">'+name+'<output id="'+id+'Out"></output></label><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" value="'+v+'">')
}
const value=k=>+$(k).value
function geometry(width,height,requested){
 const ratio=width/height, w=N*Math.min(1,ratio), h=N*Math.min(1,1/ratio)
 // Keep the source aspect ratio and bound the number of cells for tall images.
 const cols=Math.max(1,Math.min(requested,Math.floor(1200*ratio),Math.floor(Math.sqrt(120000*ratio))))
 const rows=Math.max(1,Math.min(600,Math.floor(60000/cols),Math.round(cols/ratio/2)))
 return {w,h,x0:(N-w)/2,y0:(N-h)/2,cols,rows}
}
// Render real grayscale pixels instead of relying on CanvasRenderingContext2D.filter,
 // which is not supported consistently across browsers.
function grayscale(data){
 for(let i=0;i<data.length;i+=4){const l=Math.round(data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722);data[i]=data[i+1]=data[i+2]=l}
 return data
}
function prepareSource(){
 const o=original.getContext('2d'),g=gray.getContext('2d',{willReadFrequently:true})
 o.fillStyle=bg;o.fillRect(0,0,N,N);o.drawImage(img,x0,y0,w,h)
 g.drawImage(original,0,0)
 const left=Math.floor(x0),top=Math.floor(y0),right=Math.ceil(x0+w),bottom=Math.ceil(y0+h)
 const pixels=g.getImageData(left,top,right-left,bottom-top)
 grayscale(pixels.data);g.putImageData(pixels,left,top)
}
function build(newSource=false){
 if(!img)return
 ;({w,h,x0,y0,cols,rows}=geometry(img.naturalWidth||img.width,img.naturalHeight||img.height,value('cols')))
 for(const [k] of opts)$(k+'Out').value=k==='gamma'?(value(k)/10).toFixed(1):(k==='cols'&&cols!==value(k)?value(k)+' → '+cols:value(k))+(k==='cols'?'':'%')
 if(newSource)prepareSource()
 grid.width=grayGrid.width=cols;grid.height=grayGrid.height=rows
 const g=grid.getContext('2d',{willReadFrequently:true}),a=art.getContext('2d')
 g.fillStyle=bg;g.fillRect(0,0,cols,rows);g.imageSmoothingQuality='high';g.drawImage(img,0,0,cols,rows)
 pix=g.getImageData(0,0,cols,rows).data
 const grayPixels=g.getImageData(0,0,cols,rows);grayscale(grayPixels.data);grayGrid.getContext('2d').putImageData(grayPixels,0,0)
 a.fillStyle=bg;a.fillRect(0,0,N,N);a.font=fontSize()+'px monospace';a.textBaseline='middle'
 const ramp=[' .:+x#░▒▒▓▓█',' .:-=+*#%@',' ⠁⠃⠇⡇⣇⣧⣷⣿'][$('set').selectedIndex],mode=$('color').selectedIndex
 const con=value('contrast')/100,bright=value('brightness')/100,pow=10/value('gamma'),inv=$('invert').checked
 chars=[];colors=[];lum=[]
 revealScores=Float32Array.from({length:cols*rows},(_,i)=>(Math.sin(i%cols*12+Math.floor(i/cols)*41)*8000%1+1)%1)
 columnScores=Float32Array.from({length:cols},(_,j)=>(Math.sin(j*18.1)*4000%1+1)%1)
 for(let i=0;i<cols*rows;i++){
 const r=pix[i*4],g=pix[i*4+1],b=pix[i*4+2],v=(r*.2126+g*.7152+b*.0722)/255
 let l=Math.min(1,Math.max(0,((v-.5)*con+.5)*bright))**pow
 if(inv)l=1-l
 lum.push(l);chars.push(ramp[Math.round(l*(ramp.length-1))]);colors.push(mode===1?'rgb('+r+','+g+','+b+')':mode===2?'#69ff95':'#cdd6f4')
 if(chars[i]===' ')continue
 a.fillStyle=colors[i];a.fillText(chars[i],x0+i%cols*w/cols,y0+(Math.floor(i/cols)+.5)*h/rows,w/cols)
 }
 $('meta').textContent=cols+' × '+rows+' · '+(cols*rows).toLocaleString()
 clearMask()
}
function fontSize(){return Math.min(w/cols*1.66,h/rows*.96)}
function clearMask(){mask.getContext('2d').clearRect(0,0,N,N);reveal.getContext('2d').clearRect(0,0,N,N);hasPaint=false;pt=null;drag=false;lastPoint=null;activePointer=null;updateControls()}
function cancelBuild(){if(buildFrame)cancelAnimationFrame(buildFrame);buildFrame=0}
function flushBuild(){if(buildFrame){cancelBuild();build();draw()}}
function draw(){
 if(!img)return
 $('timeline').value=Math.round(t)
 const step=t<1200?0:t<2600?1:t<4000?2:t<8000?3:4
 $('stage').textContent=['01 原图','02 灰度','03 采样','04 字符映射','05 完成'][step]
 const b=base.getContext('2d')
 b.fillStyle=bg;b.fillRect(0,0,N,N)
 if(step===4)b.drawImage(art,0,0)
 else{
 b.save();b.imageSmoothingEnabled=step<2
 if(step===0)b.drawImage(original,0,0)
 else if(step===1)b.drawImage(gray,0,0)
 else b.drawImage(grayGrid,x0,y0,w,h)
 b.restore()
 if(step===3){
 const p=(t-4000)/4000,mode=$('effect').selectedIndex
 b.save();b.beginPath()
 if(!mode)b.rect(x0,y0,w,h*p)
 else for(let j=0;j<cols;j++){
 const rand=columnScores[j]
 if(mode===2)b.rect(x0+j*w/cols,y0,w/cols,h*Math.min(1,Math.max(0,1.5*p-rand*.5)))
 else for(let k=0;k<rows;k++)if(revealScores[k*cols+j]<p)b.rect(x0+j*w/cols,y0+k*h/rows,w/cols,h/rows)
 }
 b.clip();b.drawImage(art,0,0);b.restore()
 if(!mode){b.fillStyle='#acf1cb';b.fillRect(x0,y0+h*p,w,4)}
 }}
 paint()
}
function paint(){
 ctx.drawImage(base,0,0);if(t===8000&&hasPaint)ctx.drawImage(reveal,0,0)
 if(pt&&t===8000&&!drag){
 ctx.save();ctx.beginPath();ctx.arc(...pt,125,0,7);ctx.clip();ctx.drawImage(original,0,0);ctx.restore()
 }
 if(blink&&cats)drawCatEyes()
}
// Eye centers measured in the original 460 × 460 photo. Each pair follows
// its own head tilt: the upper cat leans right and the lower cat leans left.
const catEyes=[
 [88,124,25,21,9.4,-1,'#af926e'],
 [185,140,29,21,9.4,1,'#ab8b65'],
 [203,355,30,29,-35.4,-1,'#cfbba9'],
 [301,286,29,28,-35.4,1,'#cfb28e']
]
function drawCatEyes(){
 const ascii=t>=8000
 ctx.save();ctx.translate(x0,y0);ctx.scale(w/460,h/460)
 for(const [x,y,rx,ry,angle,side,fur] of catEyes){
   ctx.save();ctx.translate(x,y);ctx.rotate(angle*Math.PI/180)
   // A feathered eyelid covers the existing eye instead of drawing a hard disc.
   const lid=ascii?bg:t>=1200?(y<200?'#a0a0a0':'#c5c5c5'):fur
   ctx.save();ctx.scale(rx,ry)
   const fade=ctx.createRadialGradient(0,0,0,0,0,1)
   fade.addColorStop(0,lid);fade.addColorStop(.72,lid);fade.addColorStop(1,lid+'00')
   ctx.fillStyle=fade;ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore()
   // Rounded happy eye with a small outward eyelash, in local head coordinates.
   ctx.strokeStyle=ascii?'#acf1cb':'#57392e';ctx.lineCap='round';ctx.lineJoin='round'
   ctx.lineWidth=3.7;ctx.beginPath()
   ctx.moveTo(-rx*.63,ry*.12);ctx.quadraticCurveTo(0,-ry*.80,rx*.63,ry*.12);ctx.stroke()
   ctx.lineWidth=2.3;ctx.beginPath()
   ctx.moveTo(side*rx*.57,ry*.04);ctx.quadraticCurveTo(side*rx*.78,-ry*.04,side*rx*.80,-ry*.23);ctx.stroke()
   // A tiny rosy accent at the outer corner adds expression.
   ctx.strokeStyle=ascii?'#f5a9b8':'#d88383';ctx.lineWidth=2.8;ctx.beginPath()
   ctx.moveTo(side*rx*.57,ry*.46);ctx.lineTo(side*rx*.76,ry*.44);ctx.stroke()
   ctx.restore()
 }
 ctx.restore()
}
function clearCatBlink(){
 clearTimeout(blinkTimer);blink=false;$('cat-face').dataset.blink='false'
}
function blinkCat(){
 clearCatBlink()
 if(cats){blink=true;paint()}
 else $('cat-face').dataset.blink='true'
 blinkTimer=setTimeout(()=>{clearCatBlink();paint()},reducedMotion()?300:650)
}
function stop(){cancelAnimationFrame(raf);raf=0;$('play').textContent=t===0?'▶ 开始':t>=8000?'↻ 重播':'▶ 继续'}
function play(){if(!img||loading)return;flushBuild();stop();clearMask();if(t>=8000)t=0;start=performance.now()-t;$('play').textContent='Ⅱ 暂停'
 let last=-Infinity
 function tick(now){t=Math.max(0,Math.min(now-start,8000));if(now-last>=32||t===8000){draw();last=now}if(t<8000)raf=requestAnimationFrame(tick);else stop()}
 raf=requestAnimationFrame(tick)}
function resetOriginal(){t=0;stop();clearMask();draw()}
$('timeline').oninput=()=>{const target=value('timeline');flushBuild();t=target;stop();clearMask();draw()}
$('play').onclick=()=>raf?stop():play()
document.querySelector('aside').oninput=e=>{
 if(!img||loading)return
 if(e.target.id==='effect'){draw();return}
 cancelBuild()
 // Coalesce rapid slider events to one rebuild per animation frame.
 buildFrame=requestAnimationFrame(()=>{buildFrame=0;build();draw()})
}
$('reset').onclick=()=>{cancelBuild();for(const [id,,, ,v] of opts)$(id).value=v;document.querySelectorAll('select').forEach(s=>s.selectedIndex=0);$('invert').checked=false;build();resetOriginal();status('')}
function load(file){
 const id=++seq
 flushBuild()
 if(file&&(file.size>25*1024*1024||(file.type&&!file.type.startsWith('image/')))){
   loading=false;updateControls();status('请选择 25 MB 以内的图片文件。');return
 }
 stop();loading=true;updateControls();status('正在读取图片…')
 const p=new Image(),url=file?URL.createObjectURL(file):'cats.jpg'
 function release(){if(file)URL.revokeObjectURL(url)}
 function fail(message){if(id!==seq)return;loading=false;updateControls();status(message)}
 p.onload=()=>{
   release();if(id!==seq)return
   if(!p.naturalWidth||!p.naturalHeight||p.naturalWidth*p.naturalHeight>40_000_000){fail('图片尺寸过大或无效，请缩小后重试（最多 4000 万像素）。');return}
   stop();cancelBuild();img=p;cats=!file;clearCatBlink()
   loading=false;build(true);resetOriginal();status('')
 }
 p.onerror=()=>{release();fail('无法读取图片，请换一张 PNG、JPEG、WebP 或 GIF。')}
 p.src=url
}
$('pick').onclick=()=>$('file').click();$('file').onchange=e=>{if(e.target.files[0])load(e.target.files[0]);e.target.value=''}
window.ondragover=e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy'}}
window.ondrop=e=>{if(e.dataTransfer?.files.length){e.preventDefault();load(e.dataTransfer.files[0])}}
function pointer(e){
 if(!img||t!==8000||loading)return
 if(activePointer!==null&&e.pointerId!==activePointer)return
 const r=c.getBoundingClientRect(),x=(e.clientX-r.left)*N/r.width,y=(e.clientY-r.top)*N/r.height
 const j=Math.floor((x-x0)*cols/w),k=Math.floor((y-y0)*rows/h),i=k*cols+j
 if(j<0||j>=cols||k<0||k>=rows){pt=null;lastPoint=null;paint();return}
 pt=[x,y]
 if(drag){
   // Accumulate an opaque round stroke as coverage, then composite the full
   // original once. Never repeatedly clip and paint translucent image edges.
   const m=mask.getContext('2d'),from=lastPoint||pt
   m.fillStyle=m.strokeStyle='#fff';m.lineWidth=170;m.lineCap='round';m.lineJoin='round'
   m.beginPath();m.moveTo(from[0],from[1]);m.lineTo(x,y);m.stroke()
   m.beginPath();m.arc(x,y,85,0,Math.PI*2);m.fill()
   const r=reveal.getContext('2d')
   r.clearRect(0,0,N,N);r.drawImage(original,0,0)
   r.save();r.globalCompositeOperation='destination-in';r.drawImage(mask,0,0);r.restore()
   hasPaint=true;lastPoint=pt;updateControls()
 }
 status('['+j+', '+k+'] RGB '+pix.slice(4*i,4*i+3).join(' ')+' → '+Math.round(lum[i]*255)+' → '+(chars[i]===' '?'space':chars[i]))
 paint()
}
c.onpointerdown=e=>{
 if(!img||loading||activePointer!==null||e.button!==0||t!==8000)return
 flushBuild();c.setPointerCapture(e.pointerId);activePointer=e.pointerId;drag=true;pointer(e)
}
c.onpointermove=pointer
c.onpointerleave=()=>{if(img&&!drag){pt=null;paint()}}
function endPointer(e){if(activePointer!==null&&e.pointerId!==activePointer)return;drag=false;activePointer=null;lastPoint=null;pt=null;if(img)paint()}
c.onpointerup=c.onpointercancel=c.onlostpointercapture=endPointer
$('clear').onclick=()=>{if(!img)return;clearMask();paint();status('已清除涂抹痕迹')}
function save(url,ext){const a=document.createElement('a');a.download='ascii-lab.'+ext;a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)}
function out(data,type,ext){save(URL.createObjectURL(new Blob([data],{type})),ext)}
const txt=()=>Array.from({length:rows},(_,i)=>chars.slice(i*cols,(i+1)*cols).join('')).join('\n')
function ready(){if(!img||loading)return false;flushBuild();return true}
$('txt').onclick=()=>{if(ready())out(txt(),'text/plain;charset=utf-8','txt')}
$('md').onclick=async()=>{if(!ready())return;try{await navigator.clipboard.writeText('```text\n'+txt()+'\n```');status('已复制 Markdown 代码块')}catch{status('浏览器拒绝剪贴板访问，请下载 TXT')}}
$('png').onclick=()=>{if(ready())art.toBlob(b=>{if(b)save(URL.createObjectURL(b),'png');else status('PNG 导出失败，请重试')},'image/png')}
const xml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function svgText(){
 const a=art.getContext('2d'),size=fontSize(),cell=w/cols
 a.font=size+'px monospace'
 const widths=new Map()
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+N+'" height="'+N+'" viewBox="0 0 '+N+' '+N+'" font-family="monospace" font-size="'+size+'" dominant-baseline="central"><rect width="100%" height="100%" fill="'+bg+'"/>'+chars.map((ch,i)=>{
   if(ch===' ')return ''
   if(!widths.has(ch))widths.set(ch,a.measureText(ch).width)
   const length=widths.get(ch)>cell?' textLength="'+cell+'" lengthAdjust="spacingAndGlyphs"':''
   return '<text x="'+(x0+i%cols*cell).toFixed(2)+'" y="'+(y0+(Math.floor(i/cols)+.5)*h/rows).toFixed(2)+'" fill="'+colors[i]+'"'+length+'>'+xml(ch)+'</text>'
 }).join('')+'</svg>'
}
$('svg').onclick=()=>{if(ready())out(svgText(),'image/svg+xml;charset=utf-8','svg')}
$('m').onclick=async()=>{
 if(!ready())return
 blinkCat()
 const Audio=window.AudioContext||window.webkitAudioContext
 if(!Audio){status('当前浏览器不支持声音播放');return}
 try{
   audio ||= new Audio()
   if(audio.state==='suspended')await audio.resume()
   const o=audio.createOscillator(),g=audio.createGain(),n=audio.currentTime;o.connect(g);g.connect(audio.destination)
   o.frequency.setValueAtTime(540,n);o.frequency.exponentialRampToValueAtTime(870,n+.12);o.frequency.exponentialRampToValueAtTime(380,n+.55);g.gain.setValueAtTime(.09,n);g.gain.exponentialRampToValueAtTime(.001,n+.58);o.start();o.stop(n+.6);o.onended=()=>{o.disconnect();g.disconnect()}
 }catch{status('无法播放声音，字符画功能不受影响')}
}
for(const [k] of opts)$(k+'Out').value=k==='gamma'?(value(k)/10).toFixed(1):value(k)+(k==='cols'?'':'%')
updateControls()
load()
