const $=id=>document.getElementById(id),c=$('screen'),ctx=c.getContext('2d'), layer=()=>document.createElement('canvas'), art=layer(), grid=layer(), mask=layer(), base=layer(),N=c.width,bg='#1e1e2e'
for(const x of [art,mask,base])x.width=x.height=N
let img,w,h,x0,y0,cols,rows,chars,pix,lum,colors,raf,t=0,start,drag=false,pt,blink=false,cats=true,seq=0
const opts=[['cols','列数',20,300,160],['contrast','对比度',0,200,100],['brightness','亮度',0,200,100],['gamma','Gamma',1,30,20]]
for(const [id,name,min,max,v] of opts){
 $('sliders').insertAdjacentHTML('beforeend','<label for="'+id+'">'+name+'<output id="'+id+'Out"></output></label><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" value="'+v+'">')
}
const value=k=>+$(k).value
function build(){
 if(!img)return
 const ratio=Math.max(.25,Math.min(4,img.width/img.height))
 w=Math.round(N*Math.min(1,ratio));h=Math.round(N*Math.min(1,1/ratio));x0=(N-w)/2;y0=(N-h)/2
 cols=value('cols');rows=Math.max(1,Math.round(cols/ratio/2))
 for(const [k] of opts)$(k+'Out').value=k==='gamma'?(value(k)/10).toFixed(1):value(k)+(k==='cols'?'':'%')
 grid.width=cols;grid.height=rows
 const g=grid.getContext('2d',{willReadFrequently:true}),a=art.getContext('2d')
 g.fillStyle=bg;g.fillRect(0,0,cols,rows);g.imageSmoothingQuality='high';g.drawImage(img,0,0,cols,rows)
 pix=g.getImageData(0,0,cols,rows).data
 a.fillStyle=bg;a.fillRect(0,0,N,N);a.font=w/cols*1.66+'px monospace';a.textBaseline='middle'
 const ramp=[' .:+x#░▒▒▓▓█',' .:-=+*#%@',' ⠁⠃⠇⡇⣇⣧⣷⣿'][$('set').selectedIndex],mode=$('color').selectedIndex
 const con=value('contrast')/100,bright=value('brightness')/100,pow=10/value('gamma'),inv=$('invert').checked
 chars=[];colors=[];lum=[]
 for(let i=0;i<cols*rows;i++){
 const r=pix[i*4],g=pix[i*4+1],b=pix[i*4+2],v=(r*.2126+g*.7152+b*.0722)/255
 let l=Math.min(1,Math.max(0,((v-.5)*con+.5)*bright))**pow
 if(inv)l=1-l
 lum.push(l);chars.push(ramp[Math.round(l*(ramp.length-1))]);colors.push(mode===1?'rgb('+r+','+g+','+b+')':mode===2?'#69ff95':'#cdd6f4')
 a.fillStyle=colors[i];a.fillText(chars[i],x0+i%cols*w/cols,y0+(Math.floor(i/cols)+.5)*h/rows,w/cols)
 }
 $('meta').textContent=cols+' × '+rows+' · '+(cols*rows).toLocaleString()
 clearMask()
}
function clearMask(){mask.width=N;pt=null;drag=false}
function draw(){
 if(!img)return
 $('timeline').value=t
 const step=t<1200?0:t<2600?1:t<4000?2:t<7900?3:4
 $('stage').textContent=['01 原图','02 灰度','03 采样','04 字符映射','05 完成'][step]
 const b=base.getContext('2d')
 b.fillStyle=bg;b.fillRect(0,0,N,N)
 if(step===4)b.drawImage(art,0,0)
 else{
 b.save();b.filter='grayscale('+Math.min(1,Math.max(0,(t-1200)/1200))+')'
 b.imageSmoothingEnabled=step<2;b.drawImage(step<2?img:grid,x0,y0,w,h);b.restore()
 if(step===3){
 const p=(t-4000)/3900,mode=$('effect').selectedIndex
 b.save();b.beginPath()
 if(!mode)b.rect(x0,y0,w,h*p)
 else for(let j=0;j<cols;j++){
 const rand=(Math.sin(j*18.1)*4000%1+1)%1
 if(mode===2)b.rect(x0+j*w/cols,y0,w/cols+1,h*Math.min(1,Math.max(0,1.5*p-rand*.5)))
 else for(let k=0;k<rows;k++)if((Math.sin(j*12+k*41)*8000%1+1)%1<p)b.rect(x0+j*w/cols,y0+k*h/rows,w/cols+1,h/rows+1)
 }
 b.clip();b.drawImage(art,0,0);b.restore()
 if(!mode){b.fillStyle='#acf1cb';b.fillRect(x0,y0+h*p,w,4)}
 }}
 paint()
}
function paint(){
 ctx.drawImage(base,0,0);ctx.drawImage(mask,0,0)
 if(pt&&t===8000){
 ctx.save();ctx.beginPath();ctx.arc(...pt,125,0,7);ctx.clip();ctx.drawImage(img,x0,y0,w,h);ctx.strokeStyle='#acf1cb';ctx.lineWidth=5;ctx.stroke();ctx.restore()
 }
 if(blink&&cats)for(const [x,y] of [[.19,.28],[.4,.306],[.44,.774],[.655,.62]]){
 ctx.fillStyle=bg;ctx.beginPath();ctx.ellipse(x*N,y*N,79,58,0,0,7);ctx.fill();ctx.strokeStyle='#acf1cb';ctx.lineWidth=7;ctx.beginPath();ctx.arc(x*N,y*N-66,90,.8,2.34);ctx.stroke()
 }
}
function stop(){cancelAnimationFrame(raf);raf=0;$('play').textContent=t>=8000?'▶ 重播':'▶ 继续'}
function play(){if(!img)return;stop();clearMask();if(t>=8000)t=0;start=performance.now()-t;$('play').textContent='Ⅱ 暂停'
 function tick(now){t=Math.max(0,Math.min(now-start,8000));draw();if(t<8000)raf=requestAnimationFrame(tick);else stop()}
 raf=requestAnimationFrame(tick)}
function finish(){t=8000;stop();draw()}
$('timeline').oninput=()=>{t=value('timeline');stop();clearMask();draw()}
$('play').onclick=()=>raf?stop():play()
$('again').onclick=()=>{t=0;play()}
$('finish').onclick=()=>{clearMask();finish()}
document.querySelector('aside').oninput=e=>{build();if(e.target.id==='effect'){t=4000;play()}else finish()}
$('reset').onclick=()=>{for(const [id,,, ,v] of opts)$(id).value=v;document.querySelectorAll('select').forEach(s=>s.selectedIndex=0);$('invert').checked=false;build();finish()}
function load(file){
 const id=++seq,p=new Image(),url=file?URL.createObjectURL(file):'cats.jpg'
 p.onload=()=>{if(file)URL.revokeObjectURL(url);if(id!==seq)return;img=p;cats=!file;build();$('hint').textContent='';t=0;matchMedia('(prefers-reduced-motion:reduce)').matches?finish():play()}
 p.onerror=()=>{if(file)URL.revokeObjectURL(url);$('hint').textContent='无法读取图片，请换一张 PNG 或 JPEG。'}
 p.src=url
}
$('pick').onclick=()=>$('file').click();$('file').onchange=e=>{if(e.target.files[0])load(e.target.files[0]);e.target.value=''}
$('home').onclick=()=>load()
window.ondragover=e=>e.preventDefault();window.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files.length)load(e.dataTransfer.files[0])}
function pointer(e){
 if(!img||t!==8000)return
 const r=c.getBoundingClientRect(),x=(e.clientX-r.left)*N/r.width,y=(e.clientY-r.top)*N/r.height
 pt=[x,y]
 if(drag&&e.type==='pointermove'){const m=mask.getContext('2d');m.save();m.beginPath();m.arc(x,y,85,0,7);m.clip();m.drawImage(img,x0,y0,w,h);m.restore()}
 const j=Math.floor((x-x0)*cols/w),k=Math.floor((y-y0)*rows/h),i=k*cols+j
 if(j>=0&&j<cols&&k>=0&&k<rows)$('hint').textContent='['+j+', '+k+'] RGB '+pix.slice(4*i,4*i+3).join(' ')+' → '+Math.round(lum[i]*255)+' → '+(chars[i]===' '?'space':chars[i])
 paint()
}
c.onpointerdown=e=>{if(!img)return;finish();c.setPointerCapture(e.pointerId);drag=true;pointer(e)}
c.onpointermove=pointer;c.onpointerleave=c.onpointerup=c.onpointercancel=()=>{drag=false;pt=null;if(img)paint()}
c.onwheel=e=>{if(!img)return;e.preventDefault();$('cols').value=value('cols')-Math.sign(e.deltaY)*5;build();finish() }
function save(url,ext){const a=document.createElement('a');a.download='ascii-lab.'+ext;a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}
function out(data,type,ext){save(URL.createObjectURL(new Blob([data],{type})),ext)}
const txt=()=>Array.from({length:rows},(_,i)=>chars.slice(i*cols,(i+1)*cols).join('')).join('\n')
$('txt').onclick=()=>out(txt(),'text/plain','txt')
$('md').onclick=async()=>{try{await navigator.clipboard.writeText('```text\n'+txt()+'\n```');$('hint').textContent='已复制 Markdown 代码块'}catch{$('hint').textContent='浏览器拒绝剪贴板访问，请下载 TXT'}}
$('png').onclick=()=>art.toBlob(b=>save(URL.createObjectURL(b),'png'))
$('svg').onclick=()=>out('<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="1440" font-family="monospace" font-size="'+w/cols*1.66+'"><rect width="100%" height="100%" fill="'+bg+'"/>'+chars.map((ch,i)=>ch===' '?'':'<text x="'+(x0+i%cols*w/cols).toFixed(2)+'" y="'+(y0+(Math.floor(i/cols)+.77)*h/rows).toFixed(2)+'" fill="'+colors[i]+'">'+ch+'</text>').join('')+'</svg>','image/svg+xml','svg')
$('m').onclick=()=>{if(!img)return;finish();blink=true;paint();setTimeout(()=>{blink=false;paint()},350)
 const ac=new AudioContext(),o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime;o.connect(g);g.connect(ac.destination)
 o.frequency.setValueAtTime(540,n);o.frequency.exponentialRampToValueAtTime(870,n+.12);o.frequency.exponentialRampToValueAtTime(380,n+.55);g.gain.setValueAtTime(.09,n);g.gain.exponentialRampToValueAtTime(.001,n+.58);o.start();o.stop(n+.6);o.onended=()=>ac.close()}
load()
