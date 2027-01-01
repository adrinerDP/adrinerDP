from pathlib import Path
def make(n,colors,art):
 defs=''
 for i,c in enumerate(colors.split()):
  a,b=c.split('/')
  defs+=f'<linearGradient id="g{i}" x2=".25" y2="1"><stop stop-color="#{a}"/><stop offset="1" stop-color="#{b}"/></linearGradient>'
 svg=f'''<svg xmlns="http://www.w3.org/2000/svg" width="960" height="576" viewBox="0 0 960 576"><defs>{defs}
 <filter id="shadow" x="-60%" y="-60%" width="220%" height="240%"><feDropShadow dx="2" dy="22" stdDeviation="17" flood-color="#17285a" flood-opacity=".2"/></filter>
 <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".67" numOctaves="3" stitchTiles="stitch"/></filter>
 </defs><path fill="url(#g0)" d="M0 0h960v576H0z"/>{art}<path fill="#000" filter="url(#grain)" opacity=".065" d="M0 0h960v576H0z"/></svg>'''
 Path(f'static/art/{n}.svg').write_text(svg)
cloud='<path d="M0 160Q-20 55 103 83C121-29 293-27 312 92Q413 77 436 160Z" fill="url(#g1)"/>'
make(3,'459aff/c3e6ff ffffff/cbe8ff ffffff/e0edff 2373ed/0c43c9 8fc8ff/367bf8',f'''
<g opacity=".75" transform="translate(752 165) scale(.8)">{cloud}</g>
<g transform="translate(-150 292) scale(1.2)">{cloud}</g>
<path d="M-20 244C164 265 260 524 134 485S249 248 434 351" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="12 18" stroke-linecap="round"/>
<g filter="url(#shadow)" stroke-linejoin="round" transform="rotate(-7 480 290)">
<path fill="url(#g2)" d="M218 214 746 129 441 322Z"/>
<path fill="url(#g3)" d="M380 294 746 129 428 439Z"/>
<path fill="#1545b2" d="M428 439 465 326 575 346Z"/>
<path fill="url(#g4)" d="M428 439 455 329 746 129Z"/>
<path fill="url(#g2)" d="M455 329 746 129 642 446Z"/>
<path stroke="#fff" fill="none" stroke-width="3" d="M220 214 745 129 455 329"/>
</g>
<g transform="translate(710 427) scale(1.16)">{cloud}</g><g transform="translate(-58 455)">{cloud}</g>''')
def box(x,y,w,h,r,c):
 return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}"/>'
def group(a,x,y,s=''):return f'<g transform="translate({x} {y}) {s}" filter="url(#shadow)">{a}</g>'
def chat(color):
 return f'<path d="M55 0H225Q280 0 280 55V131Q280 186 225 186H112L50 229 55 186Q0 186 0 131V55Q0 0 55 0" fill="{color}"/>'+''.join(f'<circle cx="{x}" cy="96" r="16" fill="white"/>' for x in (80,140,200))
make(1,'ddeeff/b9c7ff 599aff/1556ee b190ff/7546ef',group(chat('url(#g2)'),480,97,'rotate(12)')+group(chat('url(#g1)'),166,203,'rotate(-10) scale(1.18)'))
paper=box(0,0,245,300,18,'url(#g2)')+''.join(box(32,80+i*34,w,11,5,'#bbd6f2') for i,w in enumerate([136,180,164,90]))+box(32,32,74,22,7,'#4d93ff')
make(2,'cceffc/89c3ff 65adff/1359df ffffff/e5f1ff',group(paper,240,167,'rotate(-20)')+group(paper,511,80,'rotate(20)')+group(paper,369,120,'rotate(4)')+group('<path fill="url(#g1)" d="M0 0H414L388 142Q384 168 357 168H57Q29 168 26 142Z"/> '+box(0,-6,414,13,6,'#8ccaff')+box(165,40,84,16,8,'#e9f7ff'),273,310))
make(4,'ece7ff/b6a6f5 494b8c/141740 92feee/39d7bb',group(box(0,0,468,294,32,'url(#g1)')+''.join(box(30+i*30,24,16,16,8,c) for i,c in enumerate(['#ff9083','#ffd882','#64e6aa']))+'<path d="m169 116-64 50 64 50m130-100 64 50-64 50m-43-126-46 150" fill="none" stroke="#8ffbe7" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>',222,167,'rotate(-7)'))
make(5,'ffe8c2/ffb799 ff965c/e45236 ffffff/fff5db',group(box(0,0,280,350,25,'url(#g1)')+box(11,6,266,329,20,'url(#g2)')+box(0,-7,265,330,20,'url(#g1)')+box(29,-6,6,327,3,'#d84e29')+box(65,52,137,56,7,'#fff4de')+'<path fill="#244888" d="M204-7h27v375l-14-17-13 17z"/>',310,144,'rotate(-12)')+group(box(0,0,30,276,8,'#244888')+box(0,17,30,11,1,'#ffd772')+'<path fill="#ffefd1" d="M0 271h30l-15 52Z"/>',659,142,'rotate(14)'))
