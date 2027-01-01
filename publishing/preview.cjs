// Local-only lab instrumentation. The live build never includes this endpoint.
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const root=path.resolve('public')
http.createServer((req,res)=>{
  const name = new URL(req.url,'http://localhost').pathname
  if(name.startsWith('/_vercel/')){res.writeHead(204);return res.end()}
  const file = path.resolve(root,'.'+name+(name.endsWith('/')?'index.html':''))
  if (!file.startsWith(root+'/')||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){res.writeHead(404);return res.end()}
  const ext = path.extname(file).slice(1)
  res.setHeader('Content-Type',({html:'text/html;charset=utf-8',css:'text/css',js:'application/javascript',svg:'image/svg+xml',png:'image/png',woff2:'font/woff2',xml:'application/xml',json:'application/json'})[ext]||'text/plain;charset=utf-8')
  if(ext!=='html')return fs.createReadStream(file).pipe(res)
  res.end(fs.readFileSync(file,'utf8').replace('</body>','<script>'+fs.readFileSync('node_modules/web-vitals/dist/web-vitals.iife.js','utf8')+'\n;for(const k of ["LCP","CLS","INP"])webVitals["on"+k](v=>document.body.setAttribute("data-"+k,v.value),{reportAllChanges:true})</script></body>'))
}).listen(4222,'127.0.0.1')
