/* شغلانة — language layer.
   Arabic is the source of truth in the markup; this file swaps the interface to English
   without touching every render site: after each render we translate text nodes and
   the user-facing attributes, and we flip the document direction. */
(function () {
  const KEY = 'shoghlana.lang'
  // القاموس الإنجليزي ٤٧ كيلو — مش بيتحمّل غير لما حد يختار English
  const DICT = () => window.__SHOGHLANA_EN__ || {}
  const PATTERNS = () => window.__SHOGHLANA_PATTERNS__ || []
  let dictLoad = null
  function loadDict() {
    if (window.__SHOGHLANA_EN__) return Promise.resolve()
    if (!dictLoad) {
      dictLoad = new Promise((resolve) => {
        const s = document.createElement('script')
        s.src = 'assets/i18n-dict.js'
        s.onload = () => resolve()
        s.onerror = () => resolve()
        document.head.appendChild(s)
      })
    }
    return dictLoad
  }

  const AR = /[\u0600-\u06FF]/
  let lang = 'ar'
  try { lang = localStorage.getItem(KEY) === 'en' ? 'en' : 'ar' } catch (e) {}

  const ATTRS = ['placeholder', 'aria-label', 'title', 'alt']

  function lookup(text) {
    const key = text.trim()
    if (!key || !AR.test(key)) return null
    const d = DICT()
    if (d[key]) return d[key]
    for (const [re, tpl] of PATTERNS()) {
      const m = key.match(re)
      if (m) {
        return tpl.replace(/\$(\d)/g, (_, i) => {
          const raw = (m[Number(i)] || '').trim()
          return DICT()[raw] || raw
        })
      }
    }
    return null
  }

  function skip(el) {
    return !!(el && el.closest && el.closest('[data-no-i18n]'))
  }

  function translateNode(node) {
    if (skip(node.parentElement)) return
    const raw = node.nodeValue
    const lead = (raw.match(/^\s+/) || [''])[0]
    const trail = (raw.match(/\s+$/) || [''])[0]
    const out = lookup(raw)
    if (out != null) {
      node.__ar = node.__ar || raw
      node.nodeValue = lead + out + trail
    }
  }

  function walk(root) {
    if (!root) return
    if (root.nodeType === 3) { translateNode(root); return }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return
    if (root.nodeType === 1 && skip(root)) return
    if (root.nodeType === 1 && root.querySelectorAll) {
      root.querySelectorAll('input,textarea,button,a,img,[aria-label],[title]').forEach((el) => {
        for (const a of ATTRS) {
          const v = el.getAttribute && el.getAttribute(a)
          if (v && AR.test(v)) {
            const out = lookup(v)
            if (out) {
              if (!el.getAttribute('data-ar-' + a)) el.setAttribute('data-ar-' + a, v)
              el.setAttribute(a, out)
            }
          }
        }
      })
    }
    if (root.nodeType === 1) {
      for (const a of ATTRS) {
        const v = root.getAttribute && root.getAttribute(a)
        if (v && AR.test(v)) {
          const out = lookup(v)
          if (out) { root.setAttribute(a, out) }
        }
      }
    }
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null)
    const nodes = []
    while (tw.nextNode()) nodes.push(tw.currentNode)
    nodes.forEach(translateNode)
  }

  function restore(root) {
    // switching back to Arabic: put the original Arabic back
    if (!root) return
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null)
    while (tw.nextNode()) {
      const n = tw.currentNode
      if (n.__ar) { n.nodeValue = n.__ar; delete n.__ar }
    }
    root.querySelectorAll && root.querySelectorAll('*').forEach((el) => {
      for (const a of ATTRS) {
        const orig = el.getAttribute && el.getAttribute('data-ar-' + a)
        if (orig) { el.setAttribute(a, orig); el.removeAttribute('data-ar-' + a) }
      }
    })
  }

  const TITLES = {
    ar: 'شغلانة — وظائف وسيرة ذاتية جاهزة',
    en: 'Shoghlana — jobs and a ready CV',
  }

  function apply() {
    try { document.title = TITLES[lang] || document.title } catch (e) {}
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    document.documentElement.setAttribute('data-lang', lang)
    const body = document.body
    if (!body) return
    if (lang === 'en') walk(body)
  }

  function setLang(next) {
    if (next === lang) return
    if (next === 'ar') restore(document.body)
    lang = next
    try { localStorage.setItem(KEY, lang) } catch (e) {}
    apply()
    if (typeof window.__onLangChange === 'function') window.__onLangChange(lang)
  }

  window.SHOGHLANA_I18N = {
    get lang() { return lang },
    isEn() { return lang === 'en' },
    setLang,
    apply,
    walk,
    t(ar, en) { return lang === 'en' ? (en || lookup(ar) || ar) : ar },
  }

  // translate anything that appears after the first pass (new renders, toasts, sheets)
  const obs = new MutationObserver((records) => {
    if (lang !== 'en') return
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach((n) => walk(n))
      else if (r.type === 'characterData') translateNode(r.target)
      else if (r.type === 'attributes' && r.attributeName && ATTRS.includes(r.attributeName)) {
        const v = r.target.getAttribute(r.attributeName)
        const out = v && lookup(v)
        if (out) r.target.setAttribute(r.attributeName, out)
      }
    }
  })

  document.addEventListener('DOMContentLoaded', () => {
    if (lang === 'en') {
      loadDict().then(() => {
        apply()
        obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS })
        if (typeof window.__onLangChange === 'function') window.__onLangChange('en')
      })
      return
    }
    apply()
  })

  const _setLang = setLang
  window.SHOGHLANA_I18N.setLang = function (next) {
    if (next === 'en') {
      // راقب قبل إعادة الرسم + حمّل القاموس الإنجليزي الأول لو لسه مجاش
      obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS })
      loadDict().then(() => { _setLang(next); walk(document.body) })
      return
    }
    _setLang(next)
    obs.disconnect()
  }
})()
