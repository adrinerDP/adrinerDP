;(() => {
  const links = [...document.querySelectorAll('.rail a')],
    sections = links.map((a) =>
      document.getElementById(decodeURIComponent(a.hash.slice(1))),
    )
  function indicate() {
    let pos = 0
    const threshold = Math.min(innerHeight * 0.27, 145)
    sections.forEach((el, i) => {
      if (el.getBoundingClientRect().top < threshold) pos = i
    })
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 5)
      pos = links.length - 1
    links.forEach((a, i) =>
      i === pos
        ? a.setAttribute('aria-current', 'location')
        : a.removeAttribute('aria-current'),
    )
  }
  addEventListener('scroll', indicate, { passive: true })
  addEventListener('resize', indicate)
  indicate()
  // Web fonts can change the height of earlier sections after a deep link opens.
  const initialSection = sections.find((el) => el && '#' + el.id === location.hash)
  if (initialSection && document.fonts) {
    const root = document.documentElement
    const previous = root.style.scrollBehavior
    root.style.scrollBehavior = 'auto'
    addEventListener('load', async () => {
      await document.fonts.ready
      await new Promise(requestAnimationFrame)
      root.style.scrollBehavior = previous
      if (performance.getEntriesByType('navigation')[0]?.type !== 'navigate') return
      if (location.hash !== '#' + initialSection.id) return
      initialSection.scrollIntoView({ behavior: 'instant' })
      indicate()
    }, { once: true })
  }
  const menu = document.querySelector('.sea-menu-link[href*="/about"]')
  if (menu) {
    menu.setAttribute('aria-current', 'page')
    menu.href = '#intro'
    menu.onclick = () => document.body.classList.remove('sea-nav-on')
  }
})()
;(() => {
  const el = (k) => document.getElementById(k),
    root = document.documentElement,
    land = document.querySelector('#intro .land'),
    slider = document.querySelector('.clock input'),
    seasons = [...document.querySelectorAll('.seasons button')],
    ticks = [...document.querySelectorAll('.ticks button')]
  let live = true,
    s = 0,
    m = 0,
    seed = 1
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    num = (x) => Number(x.toFixed(1)),
    circle = (x, y, r, c, o = 1) =>
      '<circle cx="' +
      num(x) +
      '" cy="' +
      num(y) +
      '" r="' +
      num(r) +
      '" fill="' +
      c +
      '" opacity="' +
      num(o) +
      '"/>',
    line = (d, c, w, o = 1) =>
      '<path d="' +
      d +
      '" stroke="' +
      c +
      '" stroke-width="' +
      w +
      '" opacity="' +
      o +
      '" stroke-linecap="round" fill="none"/>'
  const blend = (a, b, f) =>
    'rgb(' +
    [1, 3, 5]
      .map((i) =>
        Math.round(
          parseInt(a.slice(i, i + 2), 16) * (1 - f) +
            parseInt(b.slice(i, i + 2), 16) * f,
        ),
      )
      .join(',') +
    ')'
  const paper = 'var(--sea-color-main-bg)'
  function draw() {
    const dark = root.getAttribute('theme') === 'dark',
      t = m / 60,
      rise = [6, 5, 6.5, 7.5][s],
      set = [18.75, 19.75, 18, 17.25][s],
      day = t >= rise && t < set,
      dist = Math.min(t - rise, set - t),
      light = Math.min(1, Math.max(0, (dist + 1) / 2)),
      warm = Math.max(0, 1 - Math.abs(dist) / 1.9),
      phase =
        t < rise - 1
          ? '밤'
          : t < rise
            ? '새벽'
            : t < 10
              ? '아침'
              : t < set - 1.5
                ? '한낮'
                : t < set + 1
                  ? '노을'
                  : '밤'
    let colors = dark
        ? ['#99d996', '#76d6ad', '#f4a364', '#a9d8ec']
        : ['#46835e', '#107455', '#b45e31', '#467396'],
      night = dark
        ? ['#83c8b1', '#87d5b5', '#db9d78', '#a9ccef']
        : ['#355d69', '#19635b', '#814a44', '#36557f']
    land.style.color = blend(night[s], colors[s], light)
    el('pines').style.color = (
      dark
        ? ['#75c7a3', '#65c69c', '#cc7a47', '#8ebadb']
        : ['#226b55', '#085943', '#844431', '#295373']
    )[s]
    let sky = '',
      weather = '',
      grove = ''
    el('stars').setAttribute('opacity', Math.max(0, 1 - 2 * light))
    let f = day
        ? (t - rise) / (set - rise)
        : ((t < rise ? t + 24 : t) - set) / (24 - set + rise),
      x = day ? 127 + 136 * f : 153 + 82 * f,
      y = day
        ? 80 - 49 * Math.sin(f * Math.PI)
        : 76 - 28 * Math.sin(f * Math.PI)
    if (day) {
      sky = circle(
        x,
        y,
        23 + 6 * warm,
        blend(s === 3 ? '#f1c27b' : '#efb450', '#e16d42', warm),
      )
      for (let i = 0; i < 3; i++) {
        let a = (x > 190 ? 115 : 238) + i * 16,
          b = [37, 28, 38][i]
        sky += line(
          'M' + a + ' ' + b + 'q4 -1 5 2q2 -4 6 -4',
          'currentColor',
          1.2 - i * 0.22,
          0.86,
        )
      }
    } else
      sky = circle(x, y, 22, 'var(--sun)') + circle(x + 8, y - 8, 21, paper)
    seed = 500 + s
    for (let j = 0; j < 14; j++) {
      let a = num(62 + rand() * 280),
        b = num(54 + rand() * 29)
      sky += line(
        'M' + a + ' ' + b + 'h' + num(12 + rand() * 46),
        '#e38b54',
        1.35,
        num(warm * 0.6),
      )
    }
    if (s === 0 || s === 2) {
      let palette =
        s === 0
          ? ['#e7859b', '#f4b4ba', '#d6768a', '#ef9f9e']
          : ['#bd422e', '#de7530', '#e6a13b', '#aa4722']
      for (let [a, b, h] of [
        [102, 127, 25],
        [122, 130, 18],
        [221, 137, 19],
        [241, 133, 26],
        [256, 128, 17],
        [321, 118, 20],
        [40, 120, 25],
        [383, 112, 28],
      ]) {
        let c = palette[Math.floor(rand() * 4)]
        grove += line(
          'M' + a + ' ' + b + 'v-' + h + 'm0 9l-6 -6m6 8l6 -5',
          'currentColor',
          1.1,
        )
        for (let j = 0; j < 56; j++) {
          let q = rand() * Math.PI * 2,
            l = Math.sqrt(rand()) * h * 0.43
          grove += circle(
            a + Math.cos(q) * l,
            b - h + Math.sin(q) * l,
            rand() * 2 + 1,
            j % 3 ? c : palette[Math.floor(rand() * 4)],
            0.8,
          )
        }
      }
      for (let j = 0; j < 13; j++)
        weather += line(
          'M' +
            num(80 + rand() * 250) +
            ' ' +
            num(56 + rand() * 70) +
            'l-2 1.5',
          palette[j % 4],
          1.65,
          0.84,
        )
    }
    if (s === 3) {
      for (let tree of el('pines').children) {
        weather += '<g transform="' + tree.getAttribute('transform') + '">'
        for (let j = 1; j < 12; j++) {
          let b = j * 7.3
          weather += line(
            'M-' +
              num(2 + j * 0.89) +
              ' ' +
              num(b + 3) +
              'l' +
              num(2 + j * 0.67) +
              ' -5',
            dark ? '#f5faff' : '#effaff',
            2.9,
            0.95,
          )
        }
        weather += '</g>'
      }
      for (let j = 0; j < 91; j++)
        weather += circle(
          26 + rand() * 365,
          9 + rand() * 128,
          rand() * 1.2 + 0.45,
          dark ? '#e1f4ff' : '#6f9ab6',
          0.64,
        )
    }
    if (s === 1 && !day)
      for (let j = 0; j < 13; j++)
        weather += circle(
          84 + rand() * 222,
          99 + rand() * 41,
          1.25,
          dark ? '#ffde80' : '#e5a335',
        )
    el('sky').innerHTML = sky
    el('grove').innerHTML = grove
    el('weather').innerHTML = weather
    const hh =
      String(Math.floor(m / 60)).padStart(2, '0') +
      ':' +
      String(m % 60).padStart(2, '0')
    el('stamp').textContent = seasons[s].textContent + ' / ' + phase + '　' + hh
    slider.value = m
    slider.setAttribute('aria-valuetext', hh)
    el('live').setAttribute('aria-pressed', live)
    seasons.forEach((b, i) => b.setAttribute('aria-pressed', s === i))
    ticks.forEach((b) => b.classList.toggle('now', b.textContent === phase))
  }
  function auto() {
    if (!live) return
    let d = new Date()
    s = Math.floor(((d.getMonth() + 10) % 12) / 3)
    m = d.getHours() * 60 + d.getMinutes()
    draw()
  }
  seasons.forEach(
    (b, i) =>
      (b.onclick = () => {
        live = false
        s = i
        draw()
      }),
  )
  ticks.forEach(
    (b, i) =>
      (b.onclick = () => {
        live = false
        m = [
          [330, 270, 360, 420][s],
          510,
          720,
          [1095, 1155, 1050, 1005][s],
          1320,
        ][i]
        draw()
      }),
  )
  slider.oninput = () => {
    live = false
    m = +slider.value
    draw()
  }
  el('live').onclick = () => {
    live = true
    auto()
  }
  el('minimize').onclick = () => {
    el('testbar').hidden = true
    el('restore').focus({ preventScroll: true })
  }
  el('restore').onclick = () => {
    el('testbar').hidden = false
    el('minimize').focus({ preventScroll: true })
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !el('testbar').hidden) el('minimize').click()
  })
  new MutationObserver(draw).observe(root, {
    attributes: true,
    attributeFilter: ['theme'],
  })
  auto()
  setInterval(auto, 15000)
  document.addEventListener('visibilitychange', auto)
})()
