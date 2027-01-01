const fs = require('node:fs')
const path = require('node:path')
const {load} = require('cheerio')
const subset = require('subset-font')
const social = require('./social.cjs')
const dir = process.argv[2]
const read = file => fs.readFileSync(path.join(dir,file),'utf8')
const write = (file,s) => fs.writeFileSync(path.join(dir,file),s)
const root = 'https://www.adrinerdp.co'
const profile = root+'/about/'
const person = {'@type':'Person','@id':profile+'#person',name:'이준수',url:profile}
const site = {'@type':'WebSite','@id':root+'/#website',name:'adriner.log',url:root+'/',publisher:person,inLanguage:'ko-KR'}
const ref = obj => ({'@id':obj['@id']})
const sitemap = load(read('sitemap.xml'),{xml:true})
const pages = sitemap('loc').map((_,el)=>{
  const url = sitemap(el).text()
  const slug = new URL(url).pathname
  const file = slug+'index.html'
  const html = read(file)
  const $ = load(html)
  const data = JSON.parse($('#page-meta').text())
  if(data.url!==url || !url.startsWith(root+'/')) throw Error('Canonical mismatch '+url)
  const about = url===profile, home = slug==='/', post = !!data.datePublished
  const series = /^\/series\/[^/]+\/$/.test(slug)
  if(about) Object.assign(data,{title:'About',description:'만들어 온 제품과 맡았던 일, 공공정책 활동과 발표 기록을 소개합니다.'})
  if(!data.description || !data.title) throw Error('Missing description or title '+url)
  const png='/og/'+(slug==='/'?'home':slug.slice(1,-1).replaceAll('/','-'))+'.png'
  return {...data,file,html,slug,post,home,about,series,png,art:data.art || (about?'/art/5.svg':slug.startsWith('/series/')?'/art/2.svg':'/art/3.svg'),
    cardTitle:data.short || data.title,
    label:''}
}).get()
const posts = pages.filter(p=>p.post)
const collections = pages.filter(p=>p.series)
for(const c of collections){
  c.items=posts.filter(p=>p.collection && c.slug==='/series/'+p.collection+'/').sort((a,b)=>a.position-b.position)
  if(!c.items.length || c.items.some((p,i)=>p.position!==i+1))throw Error('Check series numbering '+c.url)
  c.items.forEach(p=>{p.label=c.topic ? c.title : c.title+' '+p.position+'편';p.seriesURL=c.url})
}
function schema(p) {
  const common = {url:p.url,name:p.title,description:p.description,inLanguage:'ko-KR',image:root+p.png}
  const webPage = {...common,'@type':'CollectionPage','@id':p.url+'#page',isPartOf:ref(site)}
  const graph=[site]
  if(p.about){
    webPage['@type']='ProfilePage'
    webPage.mainEntity=ref(person)
    graph.push({...person,alternateName:['Doyle Lee','도일','adrinerDP'],jobTitle:'Software Engineer',
      worksFor:{'@type':'Organization',name:'Liner'},award:'국무총리표창 (정부혁신 유공)',
      sameAs:['https://github.com/adrinerDP','https://www.linkedin.com/in/adrinerdp'],
      knowsAbout:['AI Agents','Product Engineering','Mobile Engineering','DevOps']})
  } else if(p.post){
    webPage['@type']='WebPage'
    const article={...common,'@type':'BlogPosting','@id':p.url+'#post',headline:p.title,author:person,
      datePublished:p.datePublished,dateModified:p.dateModified,mainEntityOfPage:ref(webPage)}
    if(p.collection){
      if(!p.seriesURL)throw Error('Missing series '+p.url)
      article.isPartOf={'@type':'CreativeWorkSeries','@id':p.seriesURL+'#series',url:p.seriesURL,name:collections.find(c=>c.url===p.seriesURL).title}
      article.position=p.position
    }
    webPage.mainEntity=ref(article)
    graph.push(article)
  } else if(p.series){
    const series={...common,'@type':'CreativeWorkSeries','@id':p.url+'#series',author:person}
    graph.push(series)
    webPage.about=ref(series)
    webPage.mainEntity={'@type':'ItemList',itemListElement:p.items.map(a=>({'@type':'ListItem',position:a.position,url:a.url,name:a.title}))}
  }
  return {'@context':'https://schema.org','@graph':[...graph,webPage]}
}
function head(p) {
  const $ = load(p.html.match(/<head>([\s\S]*?)<\/head>/)[1],null,false)
  $('title,meta[name=title],meta[name=description],meta[name=author],meta[property^="og:"],meta[name^="twitter:"],link[rel=canonical],#page-meta').remove()
  const title=p.home || p.post ? p.title : p.title+' | '+site.name
  const meta=(key,value)=>$('<meta>').attr({[key.startsWith('og:')?'property':'name']:key,content:value}).appendTo($.root())
  $('<title>').text(title).appendTo($.root())
  $('<link>').attr({rel:'canonical',href:p.url}).appendTo($.root())
  $('link[rel=icon],link[rel=apple-touch-icon],link[rel=manifest]').remove()
  if(p.home)meta('naver-site-verification','4c679352c65fc0f82556775faa1618c3b74186f6')
  if(p.home)meta('google-site-verification','QSXpSjUrmNjDkojUTOfobTLxRipQNBpFxII-aXH8g3U')
  for(const [key,value] of Object.entries({
    description:p.description,robots:'index,follow,max-image-preview:large',
    'og:title':title,'og:description':p.description,'og:site_name':site.name,'og:url':p.url,'og:locale':'ko_KR',
    'og:type':p.post?'article':p.about?'profile':'website','og:image':root+p.png,'og:image:type':'image/png',
    'og:image:width':'1200','og:image:height':'630','og:image:alt':p.cardTitle,
    'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':p.description,
    'twitter:image':root+p.png,'twitter:image:alt':p.cardTitle
  }))meta(key,value)
  const json=JSON.stringify(schema(p)).replaceAll('<','\\u003c')
  return '<head>'+$.html()+
    '<link rel="icon" type="image/png" sizes="96x96" href="/rocket.png">'+
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=rocket">'+
    '<link rel="manifest" href="/site.webmanifest">'+
    '<script type="application/ld+json">'+json+'</script>'+
    '<link rel="preload" href="/fonts/pretendard.woff2" as="font" type="font/woff2" crossorigin>'+
    '<script defer src="/_vercel/speed-insights/script.js"></script></head>'
}
async function build() {
  fs.mkdirSync(path.join(dir,'og'),{recursive:true})
  const font=fs.readFileSync('journal/static/fonts/pretendard.woff2')
  const text=pages.map(p=>load(p.html)('body').text()+' '+p.label+p.cardTitle).join(' ')+read('index.json')+' 결과 검색 닫기 읽는 시간 새벽 아침 한낮 저녁 밤 봄 여름 가을 겨울'
  const chars=Array.from(new Set(text+Array.from({length:95},(_,i)=>String.fromCharCode(32+i)).join(''))).join('')
  const bytes=await subset(font,chars,{targetFormat:'sfnt',variationAxes:{wght:700}})
  const ogFont=require('opentype.js').parse(Uint8Array.from(bytes).buffer)
  write('fonts/pretendard.woff2',await subset(font,chars,{targetFormat:'woff2'}))
  for(const p of pages) {
    social(dir,p,ogFont)
    p.png += '?v='+require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(dir,p.png))).digest('hex').slice(0,12)
    write(p.file,p.html.replace(/<head>[\s\S]*?<\/head>/,()=>head(p)))
  }
  const line=p=>'- ['+p.title+']('+p.url+'): '+p.description
  write('llms.txt',['# adriner.log','', '> '+pages.find(p=>p.home).description,'','## 작성자',line(pages.find(p=>p.about)),'','## 시리즈',...collections.map(line),'','## 글',...posts.sort((a,b)=>a.position-b.position).map(line),''].join('\n'))
  console.log('SEO pages:',pages.length,'posts:',posts.length)
}
build().catch(e=>{console.error(e);process.exitCode=1})
