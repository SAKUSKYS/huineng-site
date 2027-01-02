// A deferred script on pages with published edits only. The site already
// supplies the assets, translations and language picker. No API call needed.
(() => {
  'use strict'
  let items
  try {
    const bytes = Uint8Array.from(atob(document.currentScript.dataset.content), c => c.charCodeAt(0))
    items = JSON.parse(new TextDecoder().decode(bytes))
  } catch { return }
  if (!Array.isArray(items)) return

  const copy = []
  const pictures = new Map()
  for (const item of items) {
    if (item?.type === 'text' && item.value && typeof item.value === 'object') {
      for (const node of document.querySelectorAll(item.selector)) {
        // Only edit text leaves. Preserve structural children if the template
        // has evolved since publication (links, icons, inputs, etc.).
        if (node.childElementCount || node.closest('script,style,form,footer,nav,a[href^="mailto:"],a[href^="tel:"]')) continue
        node.setAttribute('translate', 'no')
        copy.push({ node, original: item.original, value: item.value })
      }
    } else if (item?.type === 'image' && typeof item.value === 'string' &&
               /^\/media\/site\/[0-9a-f]{64}$/.test(item.value)) {
      const matches = pictures.get(item.original) || []
      matches.push(item)
      pictures.set(item.original, matches)
    }
  }

  // site-language.js skips translate=no subtrees. Missing translations must
  // come from the original site's dictionary, never from a different override.
  function localize() {
    const current = window.HNI18n?.getLanguage() || document.documentElement.lang
    for (const { node, original, value } of copy) {
      const override = value[current]
      const text = typeof override === 'string' && override.trim()
        ? override : window.HNI18n?.t(original) ?? original
      if (node.textContent !== text) node.textContent = text
    }
  }
  if (copy.length) {
    localize()
    // Update before the existing scroll scenes remeasure their translated text.
    window.addEventListener('hn-language-change', localize, true)
  }

  if (!pictures.size) return
  const failed = new WeakSet()
  function replaceImage(img) {
    if (failed.has(img)) return
    const firstPaint = img.getAttribute('data-hn-original')
    const src = firstPaint || img.getAttribute('src')
    if (!src) return
    const path = src.startsWith('/') ? src : '/' + src
    const field = pictures.get(path)?.find(item => firstPaint ? item.value === img.getAttribute('src') : img.matches(item.selector))
    if (!field) return
    // The wires and tower artwork are registered to the original skyline.
    // Keep the camera move on custom covers without drawing a second tower.
    const overlays = img.matches('#opening .film.sky > img') ? img.parentElement.querySelectorAll('svg') : []
    for (const art of overlays) art.style.display = 'none'
    const restore = () => {
      if (img.getAttribute('src') === field.value) {
        failed.add(img)
        img.removeAttribute?.('data-hn-original')
        for (const art of overlays) art.style.removeProperty('display')
        img.setAttribute('src', src)
      }
    }
    img.addEventListener('error', restore, { once: true })
    if (!firstPaint) img.setAttribute('src', field.value)
    else if (img.complete && !img.naturalWidth) restore()
  }
  document.querySelectorAll('img[src]').forEach(replaceImage)
  // Enlarging a dashboard or opening a product can create a fresh image
  // after page load. Only inspect added elements, not every animation frame.
  new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue
        if (node.matches('img[src]')) replaceImage(node)
        else node.querySelectorAll('img[src]').forEach(replaceImage)
      }
    }
  }).observe(document.body, { childList: true, subtree: true })
})()
