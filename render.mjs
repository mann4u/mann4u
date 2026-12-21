import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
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
const start=new Date(u.created_at), now=new Date()
const months=(now.getUTCFullYear()-start.getUTCFullYear())*12+now.getUTCMonth()-start.getUTCMonth()-Number(now.getUTCDate()<start.getUTCDate())
const fmt=n=>n.toLocaleString('en-US')
for(const dark of [true,false]){
 const [bg,ink,key,val,sub,green]=dark?['#1e1e2e','#cdd6f4','#f5c2e7','#89b4fa','#737895','#a6e3a1']:['#eff1f5','#4c4f69','#8839ef','#1e66f5','#9399b2','#167241']
 let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="985" height="530" viewBox="0 0 985 530" font-family="DejaVu Sans Mono,monospace" fill="${ink}" font-size="15">
<title>Mann · two cats and a terminal</title>
<style>text{white-space:pre}@media(prefers-reduced-motion:no-preference){.cursor{animation:blink 1.2s steps(2) infinite}@keyframes blink{50%{opacity:0}}.portrait{animation:reveal .8s ease-out}@keyframes reveal{from{opacity:.3}}}</style>
<rect width="985" height="530" rx="16" fill="${bg}"/>
<g class="portrait" font-size="4.54" xml:space="preserve">\n`
 const ramp=' .:+x#░▒▒▓▓█'
 for(let i=0;i<80;i++){
 let line=''
 for(let p of pixels.subarray(i*160,i*160+160))line+=ramp[Math.round((dark?Math.sqrt(p*255):255-p)*11/255)]
 svg+=`<text x="23" y="${49+i*5.475}" textLength="438" lengthAdjust="spacingAndGlyphs">${line}</text>\n`
 }
 svg+='</g>\n'
 function label(x,y,s,c=ink,extra=''){svg+=`<text x="${x}" y="${y}" fill="${c}" ${extra}>${s}</text>\n`}
 label(494,30,'mann4u@github',green,'font-weight="bold" font-size="19"')
 let y=33
 function row(k,v,markup=v){y+=18;label(494,y,k,key);let a=503+k.length*9.2,b=942-v.length*9.2;if(b>a)svg+=`<path d="M${a} ${y-4}H${b}" stroke="${sub}" stroke-dasharray="2 5"/>`;label(951,y,markup,val,'text-anchor="end"')}
 function section(s){y+=25;label(494,y,'~/'+s,green,'font-weight="bold"')}
 row('Name','Mann')
 row('Location','Shenzhen, China')
 row('GitHub uptime',Math.floor(months/12)+'y '+months%12+'m')
 row('Role','AI Agent Developer')
 row('OS','macOS, Windows, OpenWrt')
 row('Languages','Python, C++')
 row('Spoken','Chinese, English')
 row('Editor','VS Code')
 row('Focus','Tool calling, RAG, automation')
 section('beyond-code')
 row('Sports','Football, fitness')
 row('Club','FC Barcelona')
 row('Player','Lionel Messi')
 row('Hobbies','Hardware, home networking')
 section('contact')
 row('Website','mann4u.github.io')
 row('GitHub','@mann4u')
 section('github')
 row('Public repos',own.length+' non-forks / '+(repos.length-own.length)+' forks')
 row('Stars',fmt(own.reduce((n,r)=>n+r.stargazers_count,0)))
 row('Followers',fmt(u.followers))
 row('Project commits',fmt(commits))
 const plus='+'+fmt(added),minus='−'+fmt(removed)
 row('Project lines',plus+' / '+minus,`<tspan fill="${green}">${plus}</tspan> / <tspan fill="${dark?'#f38ba8':'#c02648'}">${minus}</tspan>`)
 label(494,508,'$ ',green)
 svg+='<rect class="cursor" x="515" y="493" width="10" height="18" fill="'+green+'"/>'
 ;[sub,key,'#fab387','#e5c07b',green,val,'#b4befe',ink].forEach((c,i)=>svg+=`<rect x="${751+i*25}" y="491" width="25" height="19" fill="${c}"/>`)
 writeFileSync(dark?'dark.svg':'light.svg',svg+'</svg>\n')
}
