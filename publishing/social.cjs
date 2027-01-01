const { Resvg } = require('@resvg/resvg-js')
const { readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
// Keep full Korean words together and size the text for the longest line.
function linesFor(title,font) {
  for (let size = 56; size >= 28; size -= 2) {
    const rows = ['']
    const width = s => font.getAdvanceWidth(s,size)
    for (const word of title.split(' ')) {
      const line = (rows.at(-1)+' '+word).trim()
      if (width(line) <= 480) rows[rows.length-1] = line
      else rows.push(word)
    }
    if (rows.length <= 4 && rows.every(r => width(r)<=480)) return {size, rows}
  }
  throw Error('Provide a shorter share title for '+title)
}
module.exports = function social(dir,page,font) {
  const {size,rows}=linesFor(page.cardTitle || page.title,font)
  const art=readFileSync(join(dir,page.art),'utf8')
    .replace(/<svg[^>]*>/,'<svg x="615" y="0" width="585" height="630" viewBox="0 0 960 576" preserveAspectRatio="xMidYMid slice">')
  function text(value,y,px,color='#191f28') {
    for(const ch of value) if(!font.charToGlyphIndex(ch)) throw Error('Missing glyph '+ch+' on '+page.url)
    return '<path fill="'+color+'" d="'+font.getPath(value,60,y,px).toPathData(2)+'"/>'
  }
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">'+
    '<rect width="1200" height="630" fill="white"/>'+art+
    (page.home ? '' : text('adriner.log',92,34))+
    rows.map((r,i)=>text(r,332+(i-(rows.length-1)/2)*size*1.31,size)).join('')+
    (page.label ? text(page.label,559,27,'#4e5968') : '')+'</svg>'
  const image=new Resvg(svg,{font:{loadSystemFonts:false}}).render()
  writeFileSync(join(dir,page.png),image.asPng())
}
