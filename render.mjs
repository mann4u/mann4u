import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
const pixels=execFileSync('convert',[process.argv[2],'-auto-orient','-resize','120x60!','-colorspace','Gray','-contrast-stretch','2%x2%','-depth','8','gray:-'])
if(pixels.length!==7200) throw Error('Unexpected avatar size')
const count=Number(process.argv[3])
if(!Number.isInteger(count)||count<1) throw Error('Missing public repo count')
for(const dark of [true,false]){
 const [bg,ink,key,val,sub,green]=dark?['#1e1e2e','#cdd6f4','#f5c2e7','#89b4fa','#737895','#a6e3a1']:['#eff1f5','#4c4f69','#8839ef','#1e66f5','#9399b2','#167241']
 let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="985" height="530" viewBox="0 0 985 530" font-family="DejaVu Sans Mono,monospace" fill="${ink}" font-size="17">
<title>Mann · two cats and a terminal</title>
<style>text{white-space:pre}@media(prefers-reduced-motion:no-preference){.cursor{animation:blink 1.2s steps(2) infinite}@keyframes blink{50%{opacity:0}}.portrait{animation:reveal .8s ease-out}@keyframes reveal{from{opacity:.3}}}</style>
<rect width="985" height="530" rx="16" fill="${bg}"/>
<g class="portrait" font-size="6.06" xml:space="preserve">\n`
 const ramp=' .:+x#░▒▒▓▓█'
 for(let i=0;i<60;i++){
 let line=''
 for(let p of pixels.subarray(i*120,i*120+120))line+=ramp[Math.round((dark?Math.sqrt(p*255):255-p)*11/255)]
 svg+=`<text x="23" y="${52+i*7.3}" textLength="438" lengthAdjust="spacingAndGlyphs">${line}</text>\n`
 }
 svg+='</g>\n'
 function label(x,y,s,c=ink,extra=''){svg+=`<text x="${x}" y="${y}" fill="${c}" ${extra}>${s}</text>\n`}
 label(494,57,'mann4u@github',green,'font-weight="bold" font-size="21"')
 let y=68
 function row(k,v){y+=26;label(494,y,k,key);let a=504+k.length*10.3,b=939-v.length*10.3;svg+=`<path d="M${a} ${y-4}H${b}" stroke="${sub}" stroke-dasharray="2 5"/>`;label(951,y,v,val,'text-anchor="end"')}
 function section(s){y+=41;label(494,y,'~/'+s,green,'font-weight="bold"')}
 row('Name','Mann')
 row('Focus','AI agents + developer tools')
 row('Languages','Python, C++')
 row('Systems','macOS, Windows, OpenWrt')
 row('Interests','Tool calling, RAG')
 section('projects')
 row('Tools','toolcall-lab, sse-inspector')
 row('Pi plugins','pi-detour, pi-pinboard')
 row('Desktop','AutoSwitch')
 section('github')
 row('Public repos',String(count))
 row('Website','mann4u.github.io')
 label(494,478,'$ ',green)
 svg+='<rect class="cursor" x="515" y="463" width="10" height="18" fill="'+green+'"/>'
 ;[sub,key,'#fab387','#e5c07b',green,val,'#b4befe',ink].forEach((c,i)=>svg+=`<rect x="${751+i*25}" y="461" width="25" height="19" fill="${c}"/>`)
 writeFileSync(dark?'dark.svg':'light.svg',svg+'</svg>\n')
}
