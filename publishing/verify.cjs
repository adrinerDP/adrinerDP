const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const {load} = require('cheerio')
const base = 'https://www.adrinerdp.co'
const dir = process.argv[2] || 'public'
const read = key => fs.readFileSync(path.join(dir, key),'utf8')
const xml = load(read('sitemap.xml'),{xml:true})
const urls = xml('loc').map((_,e)=>xml(e).text()).get()
const articles = urls.filter(u=>u.startsWith(base+'/posts/') && u!==base+'/posts/')
assert(articles.length && urls.includes(base+'/about/'))
assert(read('robots.txt').includes('Sitemap: '+base+'/sitemap.xml'))
assert.deepEqual(new Set(load(read('index.xml'),{xml:true})('item link').map((_,e)=>e.children[0].data).get()),new Set(articles))
for(const url of urls) {
  const file = new URL(url).pathname+'index.html'
  const html = read(file)
  const $ = load(html)
  for(const selector of ['title','meta[name=description]','link[rel=canonical]','meta[property="og:image"]','h1','script[type="application/ld+json"]'])
    assert.equal($(selector).length,1,url+' '+selector)
  assert.equal($('link[rel=canonical]').attr('href'),url)
  assert.equal($('meta[property="og:url"]').attr('content'),url)
  assert(!html.includes('127.0.0.1') && !$('#page-meta').length)
  const graph=JSON.parse($('script[type="application/ld+json"]').text())['@graph']
  const title = $('title').text()
  const desc = $('meta[name=description]').attr('content')
  if (url===base+'/') assert.equal(title,'adriner.log')
  if (url===base+'/about/') assert.equal(title,'About | adriner.log')
  if (articles.includes(url)) assert.equal(title,$('h1').text())
  else if (url!==base+'/' && url!==base+'/about/') assert.equal(title,$('h1').text()+' | adriner.log')
  for(const key of ['og','twitter']) {
    const attr = key==='og' ? 'property' : 'name'
    assert.equal($('meta['+attr+'="'+key+':title"]').attr('content'),title)
    assert.equal($('meta['+attr+'="'+key+':description"]').attr('content'),desc)
  }
  const png=fs.readFileSync(path.join(dir,new URL($('meta[property="og:image"]').attr('content')).pathname))
  assert.equal(png.readUInt32BE(16),1200)
  assert.equal(png.readUInt32BE(20),630)
  if (articles.includes(url)) {
    const post = graph.find(o=>o['@type']==='BlogPosting')
    assert.equal(post.author.url,base+'/about/')
    assert(post.datePublished && post.headline===$('h1').text())
    assert(read('llms.txt').includes(url))
    if (post.isPartOf) assert(urls.includes(post.isPartOf.url))
  }
  if (file==='/about/index.html') assert(graph.some(o=>o['@type']==='ProfilePage'))
  for(const el of $('main a,main img,header a,script[src],link[rel=stylesheet]').toArray()){
    const href = $(el).attr('src')||$(el).attr('href')||''
    if(!href.startsWith('/')||href.startsWith('/_vercel/'))continue
    assert(fs.existsSync(path.join(dir,new URL(href,base).pathname)),url+' '+href)
  }
}
console.log('Validated',urls.length,'pages, canonical URLs, metadata, images, JSON-LD, internal links, RSS and llms.txt')
