const root=document.documentElement
document.querySelector('#mode').onclick=()=>{
 const dark=root.classList.toggle('dark')
 root.setAttribute('theme',localStorage.appearance=dark?'dark':'light')
}
if(location.search==='?search')window.addEventListener('load',()=>document.querySelector('#search-button')?.click())
const slides=[...document.querySelectorAll('.lead')]
let active=0
document.querySelectorAll('.controls button').forEach((btn,i)=>btn.onclick=()=>{
 active=(active+(i?1:-1)+slides.length)%slides.length
 slides.forEach((el,j)=>el.toggleAttribute('inert',j!==active))
 document.querySelector('.controls span').textContent=(active+1)+' / '+slides.length
})
const pick=document.querySelector('.pick')
if(pick){
 document.addEventListener('click',e=>{if(!pick.contains(e.target))pick.open=false})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&pick.open){pick.open=false;pick.querySelector('summary').focus()}})
}

const archive = document.querySelector('.archive')
if (archive) {
  const tabs = archive.querySelector('.topics')
  const pages = archive.querySelector('.pages')
  const entries = [...archive.querySelectorAll('.entry')]
  const size = 10

  function renderArchive() {
    const params = new URLSearchParams(location.search)
    const selected = [...tabs.children].find(a => a.dataset.filter === params.get('category')) || tabs.firstElementChild
    const category = selected.dataset.filter
    const matches = entries.filter(a => !category || a.dataset.category === category)
    const count = Math.ceil(matches.length / size)
    const page = Math.min(count, Math.max(1, parseInt(params.get('page'), 10) || 1))
    const visible = new Set(matches.slice((page - 1) * size, page * size))
    entries.forEach(a => a.hidden = !visible.has(a))
    for (const tab of tabs.children) {
      if (tab === selected) tab.setAttribute('aria-current', 'true')
      else tab.removeAttribute('aria-current')
    }
    tabs.hidden = false
    if (selected.offsetLeft < tabs.scrollLeft || selected.offsetLeft + selected.offsetWidth > tabs.scrollLeft + tabs.clientWidth) {
      tabs.scrollLeft = selected.offsetLeft - 16
    }
    archive.querySelector('[role=status]').textContent = selected.textContent+' 글 '+matches.length+'편, '+page+'페이지'
    pages.replaceChildren()
    pages.hidden = count <= 1
    if (pages.hidden) return
    function link(n, label, title) {
      const item = document.createElement(n < 1 || n > count ? 'span' : 'a')
      item.textContent = label
      if (item.tagName === 'A') {
        const url = new URL(selected.href)
        if (n > 1) url.searchParams.set('page', n)
        item.href = url
        item.setAttribute('aria-label', title)
        if (n === page) item.setAttribute('aria-current', 'page')
      } else item.setAttribute('aria-hidden', 'true')
      pages.append(item)
    }
    link(page-1, '‹', '이전 페이지')
    for (let i=1; i<=count; i++) link(i, i, i+'페이지')
    link(page+1, '›', '다음 페이지')
  }

  archive.addEventListener('click', e => {
    const a = e.target.closest('nav a')
    if (!a || e.button || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
    e.preventDefault()
    if (a.href !== location.href) history.pushState(null, '', a.href)
    renderArchive()
    if (tabs.contains(a)) a.focus({preventScroll:true})
    else archive.focus({preventScroll:true})
    archive.scrollIntoView({behavior:'instant'})
  })
  window.addEventListener('popstate', renderArchive)
  renderArchive()
}
