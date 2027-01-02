'use strict'

// Edits stay in memory until saved. Published content changes only after review.
function createContentEditor({api, byId, element, show, report, svg}) {
  const languages = ['zh-CN','en','ja']
  const pageNames = {
    'index.html':'首页', 'products.html':'产品中心', 'solutions.html':'解决方案',
    'about.html':'关于我们', 'contact.html':'联系我们', 'download.html':'App 下载', 'tour.html':'数字园区',
  }
  const fieldList = byId('cms-fields')
  const page = byId('cms-page')
  const search = byId('cms-search')
  const copy = byId('cms-copy')
  const review = byId('cms-review')
  const file = byId('cms-file')
  let snapshot, current, edits, busy = false, conflict = false
  let language = 'zh-CN', filter = 'all'
  let session = 0

  // Compare by locale, independent of object key order.
  function changed(field, a, b) {
    const x = a[field.id], y = b[field.id]
    return field.type === 'image' ? x !== y : languages.some(lang => x?.[lang] !== y?.[lang])
  }
  function dirty() {
    return snapshot && snapshot.fields.some(field => changed(field, edits, snapshot.draft))
  }
  function clear() {
    session++
    review.close()
    snapshot = current = edits = undefined
    busy = conflict = false
    filter = 'all'
    language = 'zh-CN'
    for (const node of [copy, file, search]) node.value = ''
    for (const id of ['page','fields','location','title','reference','live','preview','changes','count','review-note','review-title']) {
      byId('cms-'+id).replaceChildren()
    }
    show('cms-actions',false)
    show('cms-workspace',false)
    report('cms-error')
    report('cms-status')
  }

  function summary(message) {
    byId('cms-workspace').inert = busy
    byId('cms-reload').disabled = busy
    if (snapshot) {
      const modified = snapshot.fields.filter(f => changed(f, edits, snapshot.draft))
      const unpublished = snapshot.fields.filter(f => changed(f, snapshot.draft, snapshot.published))
      const blocked = busy || conflict
      byId('cms-publish').disabled = blocked || modified.length > 0 || !unpublished.length
      byId('cms-discard').disabled = blocked || !(modified.length || unpublished.length)
      byId('cms-save').disabled = blocked || !modified.length
      byId('cms-undo').disabled = !current || !modified.includes(current)
      byId('cms-pick').disabled = blocked
      byId('cms-reset').disabled = !current || !(current.id in edits)
      for (const button of fieldList.querySelectorAll('[data-field]')) {
        const id = button.dataset.field
        const label = modified.some(f => f.id === id) ? '未保存' : unpublished.some(f => f.id === id) ? '待发布' : ''
        if (button.lastChild.textContent !== label) button.lastChild.textContent = label
      }
      const overview = modified.length ? modified.length+' 项未保存，保存后可发布。'
        : unpublished.length ? unpublished.length+' 项已保存，尚未发布。' : '草稿与官网一致。'
      message = '版本 '+snapshot.revision+'　'+ (message || overview)
    }
    report('cms-status', message)
  }

  async function run(note, work) {
    if (busy) return
    const owner = session
    busy = true
    report('cms-error')
    summary(note)
    let result
    try {
      result = await work()
    } catch (error) {
      if (owner !== session) return
      if (error.status === 409) conflict = true
      report('cms-error', conflict
        ? '官网内容已被其他人更新。本地修改仍保留，请先复制需要的文案，再点标题旁的刷新按钮读取最新版本。'
        : error.message)
    } finally {
      if (owner === session) {
        busy = false
        summary(result)
      }
    }
  }

  function update(action) {
    const note = {load:'正在读取官网内容…',save:'正在保存草稿…',publish:'正在发布…',discard:'正在恢复已发布版本…'}
    return run(note[action], async () => {
      const payload = action === 'load' ? undefined : {action, revision:snapshot.revision}
      if (action === 'save') payload.draft = edits
      const data = await api('cms','content',payload)
      if (!data) return
      snapshot = data
      // Always replace individual language maps, never mutate the saved snapshot.
      edits = {...snapshot.draft}
      conflict = false
      const previous = page.value
      const pages = [...new Set(data.fields.map(f => f.page))]
      page.replaceChildren(...pages.map(name => new Option(pageNames[name] || name,name)))
      if (pages.includes(previous)) page.value = previous
      show('cms-workspace',true)
      show('cms-actions',true)
      list()
      return {publish:'官网已更新。',discard:'草稿已恢复到线上版本。'}[action]
    })
  }

  function locationOf(field) {
    return (pageNames[field.page] || field.page)+' / '+field.group
  }

  function mark(group, key, selected) {
    for (const button of group.children) button.setAttribute('aria-pressed',String(button.dataset[key] === selected))
  }

  function list() {
    mark(byId('cms-filter'), 'type', filter)
    const query = search.value.trim().toLowerCase()
    const visible = snapshot.fields.filter(field => {
      if (field.page !== page.value || (filter !== 'all' && field.type !== filter)) return false
      const words = [field.group,field.label,field.original]
      if (field.type === 'text') words.push(...Object.values(edits[field.id] || {}))
      return words.join(' ').toLowerCase().includes(query)
    })
    const groups = new Map()
    for (const field of visible) {
      if (!groups.has(field.group)) {
        const group = element('div')
        group.append(element('h3',field.group))
        groups.set(field.group,group)
      }
      const button = element('button')
      button.dataset.field = field.id
      const icon = svg('svg',{viewBox:'0 0 24 24','aria-hidden':true})
      const image = field.type === 'image'
      icon.append(svg('path',{d:image ? 'M3 4h18v16H3ZM3 17l5-5 4 4 3-3 6 6M16 8h1v1h-1Z' : 'M5 7V4h14v3M12 5v15m-4 0h8'}))
      button.append(icon,element('span',field.label),element('small'))
      button.onclick = () => select(field)
      groups.get(field.group).append(button)
    }
    fieldList.replaceChildren(...groups.values())
    select(visible.find(f => f.id === current?.id) || visible[0])
  }

  function select(field) {
    current = field
    for (const button of fieldList.querySelectorAll('[data-field]')) {
      if (button.dataset.field === current?.id) button.setAttribute('aria-current','true')
      else button.removeAttribute('aria-current')
    }
    show('cms-empty',!current)
    show('cms-item',Boolean(current))
    if (!conflict) report('cms-error')
    if (current) {
      byId('cms-location').textContent = locationOf(field)
      byId('cms-title').textContent = field.label
      show('cms-image',field.type === 'image')
      show('cms-text',field.type === 'text')
      byId('cms-reset').title = field.type === 'image' ? '恢复原图' : '恢复本项全部语言的原文'
      if (field.type === 'text') {
        mark(byId('cms-languages'),'lang',language)
        copy.lang = language
        copy.value = edits[field.id]?.[language] ?? (language === 'zh-CN' ? field.original : '')
        copy.placeholder = '留空沿用原文'
      }
      renderValue(byId('cms-live'),field,snapshot.published,language)
      const reference = byId('cms-reference')
      reference.replaceChildren()
      if (field.type === 'text' && (language !== 'zh-CN' || snapshot.published[field.id]?.['zh-CN'])) {
        reference.append(element('strong','默认中文'),element('p',field.original))
      }
    }
    refreshPreview()
  }

  function renderValue(container,field,values,lang) {
    const value = values[field.id]
    if (field.type === 'image') {
      const picture = element('img')
      picture.alt = field.label
      picture.src = value ? value.replace(/^\/media\/site\//,'/api/admin/content/image/')
        : new URL(field.original,location.origin+'/').href
      picture.onload = () => {
        if (picture.parentNode === container) container.append(element('small',picture.naturalWidth+' × '+picture.naturalHeight+' px'))
      }
      picture.onerror = () => picture.replaceWith(element('p','图片暂时无法显示。'))
      container.replaceChildren(picture)
    } else {
      const original = lang === 'zh-CN' ? field.original : lang === 'en' ? '沿用官网英文原文' : '沿用官网日文原文'
      const text = element('p',value?.[lang] || original)
      if (value?.[lang]) text.lang = lang
      container.replaceChildren(text)
    }
  }

  function refreshPreview() {
    if (current) {
      renderValue(byId('cms-preview'),current,edits,language)
      if (current.type === 'text') {
        const length = Array.from(copy.value.trim()).length
        byId('cms-count').textContent = length+(current.max ? ' / '+current.max : '')+' 字'
        copy.setAttribute('aria-invalid',String(length > current.max))
      }
    }
    summary()
  }

  page.onchange = () => { search.value = ''; list(); fieldList.scrollTop = 0 }
  search.oninput = () => { list(); fieldList.scrollTop = 0 }
  byId('cms-filter').onclick = event => {
    const type = event.target.closest('[data-type]')?.dataset.type
    if (!type || type === filter) return
    filter = type
    list()
    fieldList.scrollTop = 0
  }
  byId('cms-languages').onclick = event => {
    const lang = event.target.closest('[data-lang]')?.dataset.lang
    if (!lang || lang === language) return
    language = lang
    select(current)
    copy.focus()
  }
  copy.oninput = () => {
    const id = current.id
    const value = copy.value.trim()
    const translated = {...edits[id]}
    if (value && !(language === 'zh-CN' && value === current.original)) translated[language] = value
    else delete translated[language]
    if (Object.keys(translated).length) edits[id] = translated
    else delete edits[id]
    if (!conflict) report('cms-error')
    refreshPreview()
  }
  byId('cms-reset').onclick = () => {
    delete edits[current.id]
    select(current)
  }
  byId('cms-undo').onclick = () => {
    if (current.id in snapshot.draft) edits[current.id] = snapshot.draft[current.id]
    else delete edits[current.id]
    select(current)
  }
  byId('cms-pick').onclick = () => file.click()
  file.onchange = () => {
    const image = file.files[0]
    file.value = ''
    if (!image) return
    if (!['image/jpeg','image/png','image/webp'].includes(image.type) || image.size > 5*1024*1024) {
      return report('cms-error','请选择不超过 5 MB 的 JPG、PNG 或 WebP 静态图片。')
    }
    const id = current.id
    run('正在上传图片…',async () => {
      const result = await api('cms','content/image?field='+encodeURIComponent(id),image)
      if (!result) return
      edits[id] = result.url
      refreshPreview()
    })
  }

  // Review every affected page, including fields hidden by the current filters.
  function confirm(action) {
    const [title,note,label] = {
      publish:['确认发布到官网','以下修改将对所有访客可见。','确认发布'],
      discard:['放弃全部草稿','所有页面的已保存草稿和未保存修改将一并撤销，官网保持不变。','确认放弃'],
      load:['重新读取官网内容','未保存的本地修改将丢失，请先复制需要保留的文案。','继续读取'],
    }[action]
    const changes = byId('cms-changes')
    changes.replaceChildren()
    for (const field of snapshot.fields) {
      const unseen = changed(field,edits,snapshot.draft)
      if (action === 'load' ? !unseen : !unseen && !changed(field,snapshot.draft,snapshot.published)) continue
      const item = element('section')
      item.append(element('h3',locationOf(field)+' / '+field.label))
      if (action === 'publish') {
        if (field.type === 'image') renderValue(item.appendChild(element('div')),field,edits)
        else for (const lang of languages) {
          const value = edits[field.id]?.[lang]
          if (value !== snapshot.published[field.id]?.[lang]) item.append(element('p',lang+'　'+(value || '恢复默认')))
        }
      }
      changes.append(item)
    }
    byId('cms-review-title').textContent = title+'（'+changes.childElementCount+' 项）'
    byId('cms-review-note').textContent = note
    byId('cms-confirm').textContent = label
    byId('cms-confirm').onclick = () => {
      review.close()
      // Dropping only unsaved local edits never needs a server revision.
      if (action === 'discard' && !snapshot.fields.some(f => changed(f,snapshot.draft,snapshot.published))) {
        edits = {...snapshot.draft}
        list()
      } else update(action)
    }
    review.showModal()
    changes.scrollTop = 0
  }
  byId('cms-cancel').onclick = () => review.close()
  byId('cms-reload').onclick = () => dirty() ? confirm('load') : update('load')
  byId('cms-save').onclick = () => {
    // Find errors across all pages before sending the whole draft.
    for (const field of snapshot.fields) {
      if (field.type !== 'text') continue
      for (const [lang,value] of Object.entries(edits[field.id] || {})) {
        const long = [...value].length > field.max
        if (!long && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ud800-\udfff]|<[^>]*>/u.test(value)) continue
        page.value = field.page
        filter = 'all'
        search.value = ''
        language = lang
        current = field
        list()
        fieldList.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'})
        copy.focus()
        const hint = long ? '最多可填写 '+field.max+' 字。' : '请删除标签和特殊控制字符。'
        report('cms-error',field.label+'　'+hint)
        return
      }
    }
    update('save')
  }
  byId('cms-discard').onclick = () => confirm('discard')
  byId('cms-publish').onclick = () => confirm('publish')
  window.addEventListener('beforeunload',event => {
    if (dirty()) { event.preventDefault(); event.returnValue = true }
  })

  return {
    open() { if (!snapshot && !busy) update('load') },
    clear,
    allowLogout() { return !dirty() || window.confirm('有未保存的官网修改，确定退出并放弃本地修改吗？') },
  }
}
