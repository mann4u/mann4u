import {execFileSync} from 'node:child_process'
import {writeFileSync,readFileSync} from 'node:fs'
const pixels=execFileSync('convert',[process.argv[2],'-auto-orient','-resize','160x80!','-colorspace','Gray','-contrast-stretch','2%x2%','-depth','8','gray:-'])
if(pixels.length!==12800) throw Error('Unexpected avatar size')
const run=(cmd,...args)=>execFileSync(cmd,args,{encoding:'utf8',maxBuffer:64000000})
const api=path=>JSON.parse(run('gh','api','--paginate','--slurp',path))
const u=api('users/mann4u')[0]
const repos=api('users/mann4u/repos?type=owner&per_page=100').flat().filter(r=>!r.private)
const own=repos.filter(r=>!r.fork)
let commits=0,added=0,removed=0
for(const r of own){
 if(r.name==='mann4u'||!r.size) continue
 if(!/^[a-zA-Z0-9_.-]+$/.test(r.name))throw Error('Bad repository name')
 const dir=run('mktemp','-d').trim()
 run('git','clone','--quiet','--single-branch','--no-tags','--no-checkout','https://github.com/mann4u/'+r.name+'.git',dir)
 for(const line of run('git','-C',dir,'log','--no-merges','--format=tformat:COMMIT','--numstat').split('\n')){
   if(line==='COMMIT')commits++
   const m=/^(\d+)\s+(\d+)\s/.exec(line)
   if(m){added+=Number(m[1]);removed+=Number(m[2])}
 }
}
// Calendar duration since the GitHub account was created (UTC dates).
function formatUptime(createdAt, currentDate=new Date()){
 const start=new Date(createdAt)
 const today=new Date(Date.UTC(currentDate.getUTCFullYear(),currentDate.getUTCMonth(),currentDate.getUTCDate()))
 function anniversary(months){
   const first=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+months,1))
   const last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate()
   return new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth(),Math.min(start.getUTCDate(),last)))
 }
 let months=(today.getUTCFullYear()-start.getUTCFullYear())*12+today.getUTCMonth()-start.getUTCMonth()
 if(anniversary(months)>today) months--
 months=Math.max(0,months)
 const days=Math.max(0,Math.round((today-anniversary(months))/86400000))
 return [[Math.floor(months/12),'year'],[months%12,'month'],[days,'day']]
   .map(([n,unit])=>n+' '+unit+(n===1?'':'s')).join(', ')
}
const fmt=n=>n.toLocaleString('en-US')
const plus='+'+fmt(added),minus='−'+fmt(removed)
const stats={
 '{uptime}':formatUptime(u.created_at),
 '{repos}':own.length+' non-forks / '+(repos.length-own.length)+' forks',
 '{stars}':fmt(own.reduce((n,r)=>n+r.stargazers_count,0)),
 '{followers}':fmt(u.followers), '{commits}':fmt(commits), '{lines}':plus+' / '+minus
}
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const width=s=>Array.from(s).reduce((n,c)=>n+(c.codePointAt(0)>255?2:1),0)
const rows=[]
let bottom=33
for(const [index,raw] of readFileSync('profile.txt','utf8').split(/\r?\n/).entries()){
 const line=raw.trim()
 if(!line||line.startsWith('#'))continue
 if(/^\[.+\]$/.test(line)){
   rows.push({section:line.slice(1,-1),y:bottom+=25})
   continue
 }
 const i=line.indexOf('='),key=line.slice(0,i).trim(),value=line.slice(i+1).trim()
 if(i<1||!key||!value)throw Error('profile.txt line '+(index+1)+' needs Label = Value')
 const v=Object.hasOwn(stats,value)?stats[value]:value
 const limit=Math.max(10,46-width(key))
 let part='',first=true
 function append(){
   rows.push({key:first?key:'',v:part,lines:value==='{lines}'&&part===v,y:bottom+=18})
   part='';first=false
 }
 for(const c of v){if(width(part+c)>limit)append();part+=c}
 append()
}
// Fit the text between the portrait's top edge and terminal footer.
const gap=Math.min(10,Math.max(0,(390-(bottom-33))/Math.max(1,rows.length)))
const used=bottom-33+gap*rows.length
const top=59+Math.max(0,(390-used)/2)
rows.forEach((row,i)=>{row.y=Math.round(top+row.y-33+gap*(i+1))})
const height=Math.max(530,140+Math.ceil(used))
for(const dark of [true,false]) for(const mobile of [false,true]){
 const W=mobile?500:985,H=mobile?height+260:height
 const [bg,ink,key,val,sub,green]=dark?['#1e1e2e','#cdd6f4','#f5c2e7','#89b4fa','#737895','#a6e3a1']:['#eff1f5','#4c4f69','#8839ef','#1e66f5','#9399b2','#167241']
 let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="DejaVu Sans Mono,monospace" fill="${ink}" font-size="15">
<title>Mann · two cats and a terminal</title>
<style>text{white-space:pre}@media(prefers-reduced-motion:no-preference){.cursor{animation:blink 1.2s steps(2) infinite}@keyframes blink{50%{opacity:0}}.portrait{animation:reveal .8s ease-out}@keyframes reveal{from{opacity:.3}}}</style>
<rect width="${W}" height="${H}" rx="16" fill="${bg}"/>
<g transform="${mobile?'translate(80 -16) scale(.70)':'translate(0 '+((height-530)/2)+')'}" class="portrait" font-size="4.54" xml:space="preserve">\n`
 const ramp=' .:+x#░▒▒▓▓█'
 for(let i=0;i<80;i++){
 let line=''
 for(let p of pixels.subarray(i*160,i*160+160))line+=ramp[Math.round((dark?Math.sqrt(p*255):255-p)*11/255)]
 svg+=`<text x="23" y="${49+i*5.475}" textLength="438" lengthAdjust="spacingAndGlyphs">${line}</text>\n`
 }
 svg+='</g>\n'
 function label(x,y,s,c=ink,extra=''){svg+=`<text x="${x}" y="${y}" fill="${c}" ${extra}>${s}</text>\n`}
 if(mobile)svg+='<g transform="translate(-472 287)">'
 label(494,top,'mann4u@github',green,'font-weight="bold" font-size="19"')
 for(const {section,key:k,v,lines,y} of rows){
   if(section){
     label(494,y,'~/'+esc(section),green,'font-weight="bold"'+(width(section)>46?' textLength="450" lengthAdjust="spacingAndGlyphs"':''))
     continue
   }
   const a=503+width(k)*9.2,b=942-width(v)*9.2
   if(k)label(494,y,esc(k),key,a>b?'textLength="'+Math.max(160,b-510)+'" lengthAdjust="spacingAndGlyphs"':'')
   if(k&&b>a)svg+=`<path d="M${a} ${y-4}H${b}" stroke="${sub}" stroke-dasharray="2 5"/>`
   const markup=lines?`<tspan fill="${green}">${plus}</tspan> / <tspan fill="${dark?'#f38ba8':'#c02648'}">${minus}</tspan>`:esc(v)
   label(951,y,markup,val,'text-anchor="end"')
 }
 label(494,height-50,'$ ',green)
 svg+='<rect class="cursor" x="515" y="'+(height-65)+'" width="10" height="18" fill="'+green+'"/>'
 ;[sub,key,'#fab387','#e5c07b',green,val,'#b4befe',ink].forEach((c,i)=>svg+=`<rect x="${751+i*25}" y="${height-67}" width="25" height="19" fill="${c}"/>`)
 if(mobile)svg+='</g>'
 writeFileSync((mobile?'mobile-':'')+(dark?'dark.svg':'light.svg'),svg+'</svg>\n')
}
