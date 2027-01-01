const { load } = require('cheerio')
const icons = require('../assets/icons.json')

// Keep the public anchors stable even when the Markdown is reordered.
const sections = {
  Overview: ['Overview', '개요', 'overview'],
  Careers: ['Careers', '경력', 'job'],
  'Campus Activities': ['Experiences', '교내 활동', 'job'],
  Awards: ['awards', '수상', 'event'],
  '공공정책 및 위원회 활동': ['policy', '공공정책', 'event'],
  '발표 및 멘토링': ['talks', '발표 및 멘토링', 'event'],
}
const aliases = {
  '제품 기획과 설계': 'Product',
  '서비스 개발': 'Development',
  '인프라 구축': 'Infrastructure',
  '배포와 운영': 'Operations',
  '제품 분석과 개선': 'Improvement',
  Product: 'Planning',
  'AI Agents': 'AI',
  Mobile: 'Client',
  Backend: 'Server',
  Infrastructure: 'InfraTools',
  'CI/CD': 'Delivery',
  'HUSTLERS Corp.': 'Hustlers',
  당근: 'Daangn',
  SW마에스트로: 'Maestro',
  시대생: 'UOSLife',
}
hexo.extend.helper.register('about', function (content) {
  const $ = load(content, null, false)
  $('.headerlink').remove()
  $('a[href^="http"]')
    .attr({ target: '_blank', rel: 'noopener' })
    .append(' ↗')
  $('h3 a[href^="http"]').each((_, link) => {
    const a = $(link)
    a.text(a.text().replace(/ ↗$/, '')).append(' <small>↗</small>')
  })
  const name = $('h1').first().removeAttr('id').remove().toString()
  const body = $('<div/>'),
    nav = $(
      '<aside class="rail" aria-label="페이지 목차"><div><a href="#intro">소개</a></div></aside>',
    )
  const bio = $('<div class="bio"/>').appendTo(body)
  const contacts = $('<div id="Contacts"/>').appendTo(body)
  let mode = 'intro',
    group = body,
    entry = bio,
    item = 0,
    event = 0,
    section
  function anchor(label) {
    return (
      aliases[label] ||
      label.replace(/[^\p{L}\p{N}_]+/gu, '-').replace(/-$/, '')
    )
  }
  function heading(el) {
    return el.clone().find('small').remove().end().text().trim()
  }
  function tasks(ul) {
    const list = $('<ul class="tasks"/>')
    ul.children('li').each((_, li) => {
      const row = $(li),
        label = row.children('strong').first().remove()
      const detail = $('<span/>')
      row
        .children('ul')
        .children('li')
        .each((i, node) => {
          const line = $(node)
          if (
            line.children().length === 1 &&
            line.children('a').length &&
            line.text() === line.children('a').text()
          )
            detail.append(line.children())
          else detail.append($('<span class="point"/>').html(line.html()))
        })
      row.children('ul').remove()
      if (row.text().trim())
        detail.prepend($('<span class="point"/>').html(row.html().trim()))
      list.append(
        $('<li/>')
          .attr('id', entry.attr('id') + '-item-' + ++item)
          .append(label, detail),
      )
    })
    return list
  }
  function skills(ul) {
    const list = $('<dl/>')
    ul.children('li').each((_, node) => {
      const line = $(node),
        label = line.children('strong').first().remove().text()
      const dd = $('<dd/>')
      line
        .text()
        .trim()
        .split(/(?<=,) +/)
        .forEach((part, i) => {
          if (i) dd.append(' ')
          dd.append($('<span/>').text(part))
        })
      list.append(
        $('<div/>')
          .attr('id', anchor(label))
          .append($('<dt/>').text(label), dd),
      )
    })
    return list
  }
  for (const node of $.root().children().toArray()) {
    const el = $(node),
      title = heading(el)
    if (el.is('h2')) {
      let label
      ;[section, label, mode] = sections[title] || [
        anchor(title),
        title,
        'plain',
      ]
      nav.children().append(
        $('<a/>')
          .attr('href', '#' + section)
          .text(label),
      )
      body.append(el.attr('id', section))
      group =
        mode === 'overview' ? $('<div class="cycle"/>').appendTo(body) : body
      entry = group
    } else if (el.is('h3') && mode !== 'plain') {
      item = 0
      const id = anchor(title)
      if (mode === 'event') {
        entry = $('<div class="event policy"/>')
          .toggleClass('talk', section === 'talks')
          .attr('id', 'activity-' + ++event)
          .append(el)
      } else {
        entry = $('<section/>').attr('id', id)
        el.removeAttr('id')
        if (mode === 'overview') entry.append(el.prepend(icons[id] || ''))
        else entry.addClass('job').append($('<div class="who"/>').append(el))
      }
      group.append(entry)
      if (mode === 'overview') entry = $('<div/>').appendTo(entry)
    } else if (mode === 'intro' && el.is('ul')) {
      el.find('a').each((_, a) => {
        const url = $(a).attr('href')
        const icon = url.startsWith('mailto:')
          ? 'email'
          : url.includes('linkedin.com')
            ? 'linkedin'
            : url.includes('github.com')
              ? 'github'
              : null
        contacts.append($(a).prepend(icons[icon] || ''))
      })
    } else if (mode === 'overview' && el.is('ul')) entry.append(skills(el))
    else if (mode === 'job' && el.is('h4'))
      entry.append($('<div class="work-title"/>').html(el.html()))
    else if (mode === 'job' && el.is('ul')) entry.append(tasks(el))
    else if (
      mode === 'job' &&
      el.is('p') &&
      !entry.children('.position').length &&
      el.children('strong').length
    ) {
      const role = el.children('strong').first().remove()
      entry.children('.who').append(
        $('<span/>').text(
          el
            .text()
            .trim()
            .replace(/^\(|\)$/g, ''),
        ),
      )
      entry.append($('<div class="position"/>').html(role.html()))
    } else if (mode === 'event' && el.is('p')) {
      if (entry.children('p').length) el.addClass('contribution')
      else
        el.html(
          el.html().replace(/(\([^()]+\))$/, '<span class="when">$1</span>'),
        )
      entry.append(el)
    } else entry.append(el)
  }
  body
    .find('strong')
    .not('.tasks li>strong')
    .each((_, el) => $(el).replaceWith($('<b/>').html($(el).html())))
  return { nav: nav.toString(), name, body: body.html() }
})
