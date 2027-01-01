// Keep the Sea resume renderer and original About Markdown as the single source.
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const { createHash } = require('node:crypto')
const run = (file, args) => execFileSync(file, args, { stdio: 'inherit' })
const tmp = fs.mkdtempSync(join(tmpdir(), 'adriner-'))
function hugo() {
  if (process.env.HUGO_BIN) return process.env.HUGO_BIN
  if (process.platform !== 'linux' || process.arch !== 'x64') return 'hugo'
  const file = join(tmp, 'hugo.tar.gz')
  run('curl', ['-fsSL', '--retry', '3', 'https://github.com/gohugoio/hugo/releases/download/v0.174.0/hugo_0.174.0_linux-amd64.tar.gz', '-o', file])
  const checksum = createHash('sha256').update(fs.readFileSync(file)).digest('hex')
  if (checksum !== 'c3367adda12042c316a01adcb5da05ad2bc1780bc8d0edb75ee825123e66146d') throw new Error('Unexpected Hugo archive')
  run('tar', ['-xzf', file, '-C', tmp, 'hugo'])
  return join(tmp, 'hugo')
}
try {
  const bin = hugo()
  const staging = join(tmp, 'blog')
  run('node_modules/.bin/hexo', ['generate', '--force'])
  const resume = fs.readFileSync('public/about/index.html','utf8').match(/<main [^>]*>[\s\S]*?<\/main>/)?.[0]
  if (!resume?.includes('id="resume"')) throw new Error('Missing About content')
  fs.writeFileSync('journal/assets/resume.html', resume)
  const about = fs.readFileSync('source/about/index.md','utf8').replace(/^---[\s\S]*?\n---/, '---\ntitle: "소개"\nshowDate: false\nshowReadingTime: false\nshowAuthor: false\n---')
  fs.mkdirSync('journal/content/about', {recursive:true})
  fs.writeFileSync('journal/content/about/index.md', about)
  for (const file of ['css/main.css','css/about.css','js/about.js'])
    fs.copyFileSync('public/'+file,'journal/static/'+file.split('/')[1])
  run(bin,['--source','journal','--destination',staging])
  run(process.execPath, ['publishing/publish.cjs', staging])
  run(process.execPath, ['publishing/verify.cjs', staging])
  for (const page of ['index.html','about/index.html','index.json','posts/better-judgment/index.html'])
    if (!fs.existsSync(join(staging,page))) throw new Error('Missing '+page)
  fs.rmSync('public',{recursive:true,force:true})
  fs.cpSync(staging,'public',{recursive:true})
} finally {
  fs.rmSync(tmp,{recursive:true,force:true})
}
