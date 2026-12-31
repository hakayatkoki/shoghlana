/* شغلانة — ترخيص: نسخة تجريبية ٢٤ ساعة، تفعيل بكود، كود مالك.
   التخزين في IndexedDB + ٣ مفاتيح localStorage، وأي تعارض بيتحل لصالح أقدم تاريخ. */
(function () {
  const TRIAL_MS = 24 * 60 * 60 * 1000
  const CLOCK_SLACK_MS = 10 * 60 * 1000
  const OWNER_HASH = 'a990d1d36ae821f0331ff8523f3209d69e046bcc0d59aa9cba1b4a02d5659691'
  // ١٠٠ كود تفعيل فريد — بنخزّن الهاش بس؛ القايمة الخام في data/activation-codes.json
  const ACT_HASHES = new Set([
    'e49ddbb8edd18f13be833a056909a82640698e3b82adfc5d81982c2ab5b99438',
    '463eb11be3843c9cf4cddc66a116fcf1b693813e5e35151fe1723c8be9fc3dd3',
    'b3ebf6d40d5cd413049ce4df062b0cf7693190ca77b815323a1a5306215d44a8',
    '31df35f4e8bab16c5c5af4065294b25e880e7cc542c96e9d9f5bd8bee51b2e7e',
    '9f1375784e66e1c9dba0aca46d1bfa407b893ab377459339b38956d0c747f314',
    '03bee3283e166f3f3e2ad24a4cd4301e33a6cf28b8a5e753cf56cc48ec946209',
    '5508f014ca4230bd09b3bad0b29b97cbd087c78ba2bfd3b8c07fa1d462513e82',
    'f7917bffd314245e8e04595a2da78156769a97b3821fc4c48d5e7c7cbdf10a9e',
    'f89ec18ca1f7ea979e771e7c4af50d67ba0f0e4fd3a69ad9a21749102dca6818',
    'c5a20d424cc5ed3a60c8f7561123bda3cd8e1e3472430f8f1c6d433a31f8680b',
    '5f3ae0af39ee8d58a2409d8decad9dc337cbc8a09b9caf439a3710a613f52555',
    'cfd3b39602e1d1d08d77a4ea315f04243f7556cbc93b55cbfa0f63111b89172b',
    '891df2f61438db661e74ee4cc0049325a129d7fe1987be1fb75dd263609a1634',
    'cee906c73c9f2162c82b231d1ede710af650c055909f05cbb11e0aa1c92b08c2',
    '3b0e871ac8f52be140ca827ce89eb93353e6df27cebc0ed410921bdb18b0dc53',
    '9c95aafc5859b73d2ad67f78a0f87c767e91f28db27e456b8b400ae6367fb1c6',
    '4667d135298082ea9889c99eb61b5933ec1a7ef27c228999760b5e8743e1f18f',
    '08eb86cb824046aaf233f323a994d6729e954050e454dba63f15e75fc8c4eae7',
    '4c1340638120655fca259a56931b61426de67e238b9f9d3e7a4e0a3c9dbe40a3',
    'fa1ac9b17efa8e1741ebbd0fd57ebd3d6219f57a3073d89ad2d44344b43c673a',
    '519c6a346ce96578823e1887a88f612083b2aca9c1c9ed2c077ae9d4dc7d9083',
    '3643041b4d96ae167c648e18c63f4db509c814c9181962da2e2e464346147654',
    '74c61182bb7200ef202063c4f4cc4f452a68d431c48834b31662d1a7a9c2da38',
    'd0cf11a6e7e5547ef9112fff7917da136db117f748b5e3052292e7bdd1963caa',
    '33655e80609b6debceea300576dd6d96593cc998e4bdfe7c6a0263bf4cda3433',
    '3f4f48a1077a6d86d848947ba95676d50ca258bdd51263c39cf37d53246e1de5',
    'a031bb026f0adac7fdeae2699221af701d825fc8d84d2d94452e039f56cc810f',
    'b0ea0da038646fc87d8f18fe7099e474e73d45342d1aa11f458f95dd07c2a55b',
    '27f017093e3c2afff595df3ebaef9dbc2efe431d1e665b3c04e71555ac0f4da7',
    '4163f095cd7b1351da75239e888de0e597e0ed76b262a884c16c63e7dd35fb85',
    '2296ffb4f8abf4c5fdce831b83a167ac661a96f0d92cd48d2330668b778e1007',
    '39266727b1b81226f250b3fec524b0760aeee3f093bad2f8a15d1a4944971ac0',
    '85247cadb9d64364cb5f39f32aa50aaebbf42fb35b83fd4f7b4fdcd84e4f205e',
    'aa6c1669f5039919efce8cbb8a5b571673865a2337c9924f7a988d07cd43e1c8',
    '50a2c9e12bdeef23c0ad9244fa0a4eb65c689736c4f05ab5c629a0390edfef76',
    '763dcae15fbc7bdc11ece40715dc16389608e3d97adada409f7f241b8dc83a32',
    '95194a29da8d4dc40a6cfebbd85f031078cc5a66ee8a18a83a0ce12cfab30b51',
    '784878865c7705351006be4458c833d3167c920eaa002aac6ecffed24d6b9b39',
    '27baaa53176f6390d638cf96098e250e8eb85c2a6b06341e132f01f52089ecc9',
    '0045784f6709a1325625defe1adf0c3efccab097318aa97d7edb417a2ba465b4',
    'fdf2b7d193d486e9082d1b69e80cad311464920549b4396cce434132b01295eb',
    '5f242e9bdf8ca2c8b09f0b1f5f87e506945a1e253e21d21ab2b389214ac0ba6c',
    '00d6d4c0f9a6f25c0a0a5892a0484b5f5a4846a5c3b0a802249aa195d34130e7',
    '467b1b31a3242b44a19b4ea3feef5bc3a276e185f23cdc8826101c98f81cdae8',
    '31a9f32d06c25641916620518dc414d74a92ac7492c7b0ba362b543d8b07aea4',
    'deee9a23f4d5d8da2f24887cc0edc32299133f87b9f9b82fc7d2a3ce9b4f63d0',
    '9bae13514ec01704f14b1cc2662c0c62188b6d324ed682925425b740d4924ebc',
    '22a25646369b2752f0bf862f60306de5e4f0cbe5e403c64be191566167c0614a',
    '6e801676bfcb2dd0672a52f8511ce74a49b32e9d2ce78f8cf57f381287661d9b',
    '19c8299f38f1e16d775aeb62681de87ce8ba1ee07a62b6183c1fc90fdcba012b',
    'a8e3ab15790cd8e34a4f611d84f8aeca3263c23361965c87efd750ae5288324e',
    '70306c2b8dc07c35b6d23029590f4f028da0e30e1b7db939dcd00e933453afa1',
    '656f6a0fbde0c6c25a6fde179b03b084704195d30babf07fbd908d3aeae90b06',
    '047a607bc2ac831e8f0af9f29237b995219bf9611dae51775c8631cdf2eb7aa1',
    '594bbebf01c373136ddbac7d499322e1e026b43fae3e56c450df22e37653905c',
    '62d53d725ac2220be84fff5630997bafe901b965d9c9a8f290cd278832047733',
    '64bec5503c38d9fba3e901118dd243249e176bd5c80e3fe576e365f09e863ae9',
    '1eaa7ed86b2c0e7032708bd0a7bc3edde66fa6186128d1416cd0f43dad0e8fd1',
    '8ba92bf8c77b57958202d926bd2fd4df68fc0c57c0eb94a59305409225839e8e',
    'c1857731102c63c367b8cf617266826af88a7ceec04eae8df873310b7753e6f0',
    '5fcad5c4b284b5e35d14762c1d344d029ce9408bfb0579a9673d139e666b526d',
    '2457b9cc7523372d1fb313503c38855e68f449096815a47c292ad7254d789503',
    '9bdc5625eb6af52d4edab6b5b198a058132a461efc0a6c7c077c185bce2a2e77',
    '02b2c8cdd8c5abd0669d07bd79b2e4241b995cbe47829e66ee0b9249a6ebfbc3',
    '0c009c38dcb264c307c7501783af439ecd1f271050bde9058ed4cb0b714282d4',
    '8905a05de19ce888fff873c4faab379bbb9c49b58c1d088b98e9b83e62b1dfb1',
    'e2d8f61e08b267488f319e34be04bc8796b740a6f56234ec01a6263da8baf50a',
    '95acbef83d2056b39a46d8b05aceaf26294d27c3f32d652026eb9f4fddfc2027',
    'c2ee97d0bc2dcfcf0ce6c9f62a0a9028213fa160072c764bb6361473bd26d638',
    '7c433d02086e106b0a452e55be49d05d004f77e5dcf599575884d92adc70b9c0',
    'a3d9a88cc55c7e81e344d80a8a98686ca765eb2cd125d861e827592cc7016b80',
    'd43c4c47ef4ce056599a144e6cfc921aee2165a790491a4a9bbe370072a9e574',
    '4ba13639a90023851dc3fcfc9e6509ab3c0e5b2ec87df5dfa2fc24f360cb1192',
    '2ab3bdb477f49a26f4baa96b4efd1e9cb1fc8488c6407890a171425922249455',
    '45ca66c0da9f64e28c65a594dac869bb97df957939cdcc7245c607e336e2431d',
    'c3b60500d16e40d6c94d638ed8dba6695c750dd4e9ada44b301c4bb010b75dee',
    'd1d6b2d64d3457d9d92af736b475daedf5043f2b86ebe4e3bb21a37a36d5db87',
    'c7408f6fef2d4852670f45b03579f116caa27994c499a8345a8bd8c1b74735ef',
    '3e0593580f047ff4435d043fa2e1b19c0b08600930a0c493942b9dc57fb49d78',
    '43376c4fa55ff3f0ec3c0c220c222371ae5ec690fc13bab24108bdc04ccf16cc',
    'c5791df7576968fa1c8c557a00912f0a8a2001252fd8653ecf152d1ef360356e',
    '4f467745a2ef889087b0185960fa1df0543506d3c3b1948fa828b250f62ccf20',
    '105d2dbba7d74eef896c6a4bf7b38272fd727374352bc3702560fa45506c1b1c',
    'e796dd8bccdeac7dd3ae9cd7ef5f5a963928281712f70caa65a4c2b6ef729652',
    '12003d35ede3b768875869770e4e0a5f4ecde6f597264ae2e2884e8a3e31ea8d',
    '78dba3a6f5aa6cc0ab383520f16c8b15bdd2234fb4d21a7a8501b5c6bd3b80f3',
    '7f9804d5a4bfd5423cf32c1196d15383c58fe1c8f754061b38420f78704e3c46',
    'c7423d0b6f420d4ab26873687fe56f2c68faff6213676303b816f4c1562cf2c5',
    '9c5f51bd18ab583912f5666a03cc13c44ac6a07ebaa41cc5e63a6240e79fc2dc',
    'cd2cdc0c22b85c14c22318a8713a9c2cc47e97201c00fbb7c96fdd6c9da765f2',
    'ccb0346b0e80e6cee87441646c44a3587f95f486cf3c347c3071239506198961',
    '863cb1f1fac687a4cfbc507ede4c8b25b6b9840da03de9d2a916d21471471878',
    '2061d6d7aa3456e32ddef6ee72ef8b5547389baaab65f2ccaf54508b25f1fea4',
    '67384abc90ed7574c7e8198d9beb3ce7d45b7bfd2bd811af142634700c43b4fc',
    '90cb52f7b883d291b56069a8cf9f7accb88b240f327e505d4864f2cbc5682eb2',
    'e703b51a2ccae3f2de905264e7cf25b7dd791485a34db9425d74f8c1e20d9d90',
    '085d37293db94ef743f52e07e6fca0e66a64864f68e8fa1f25c3f04f82c461e5',
    '4e542233cb87ef0915d29b75c0b249ba3d4eab0eb4a83c66c089271df4db6710',
    'f6bd7d098804ad6b95f078ffbaca2db5b4e4b61673b2e77d55fae37bebd984ea',
    'bf3aa5427091688c78a20eb9dfcc7b4a146274c3a85a9a42e91179468b745d3a',
    '45e57d9012b0cc511d66e90fa43b7e98a3cb7297e7df3d069b4ea6850996dc27',
    '661a2709f0e71c2ee09f9266d6468eba06adf66b8a4df876f1b0849f746e5cb0',
    '1b8bd3d10a9fae64391970ebdcbf1e93f38eb1a9eb12462f4da987d417a3ee4d',
    'af1310bd73224f31b63262eadcf8bd5906d85b2d810535e7929d5c6f1697a378',
    'f0e77376af3d86c39179c1354a2422676355593c8ac8a0d6427d36e7cc4b9e90',
  ])
  const LS_KEYS = ['shoghlana.lic.a', 'shoghlana_lic_b', 'shoghlana.trial']
  const IDB_NAME = 'shoghlana-lic'
  const IDB_STORE = 'kv'
  const IDB_KEY = 'state'

  const state = { t0: 0, seen: 0, level: 0, ready: false, used: {} }   // level: 0 تجربة، 1 مفعّل، 2 مالك

  function enc(obj) {
    try { return btoa(unescape(encodeURIComponent(JSON.stringify(obj)))) } catch (e) { return '' }
  }
  function dec(s) {
    try { return JSON.parse(decodeURIComponent(escape(atob(String(s || ''))))) } catch (e) { return null }
  }
  function valid(r) {
    return !!(r && typeof r.t0 === 'number' && r.t0 > 1600000000000 && r.t0 < Date.now() + 86400000)
  }

  function idb() {
    return new Promise((resolve) => {
      let done = false
      const finish = (v) => { if (!done) { done = true; resolve(v) } }
      try {
        const req = indexedDB.open(IDB_NAME, 1)
        req.onupgradeneeded = () => { try { req.result.createObjectStore(IDB_STORE) } catch (e) {} }
        req.onsuccess = () => {
          const db = req.result
          try {
            const tx = db.transaction(IDB_STORE, 'readwrite')
            const st = tx.objectStore(IDB_STORE)
            const g = st.get(IDB_KEY)
            g.onsuccess = () => finish(g.result || null)
            g.onerror = () => finish(null)
          } catch (e) { finish(null) }
        }
        req.onerror = () => finish(null)
        setTimeout(() => finish(null), 1500)
      } catch (e) { finish(null) }
    })
  }
  function idbPut(rec) {
    try {
      const req = indexedDB.open(IDB_NAME, 1)
      req.onupgradeneeded = () => { try { req.result.createObjectStore(IDB_STORE) } catch (e) {} }
      req.onsuccess = () => {
        try {
          const tx = req.result.transaction(IDB_STORE, 'readwrite')
          tx.objectStore(IDB_STORE).put(rec, IDB_KEY)
        } catch (e) {}
      }
    } catch (e) {}
  }

  function readLocal() {
    const out = []
    for (const k of LS_KEYS) {
      try {
        const raw = localStorage.getItem(k)
        const r = raw ? dec(raw) : null
        if (valid(r)) out.push(r)
      } catch (e) {}
    }
    return out
  }
  function writeLocal(rec) {
    for (const k of LS_KEYS) {
      try { localStorage.setItem(k, enc(rec)) } catch (e) {}
    }
  }

  // دمج كل النسخ: أقدم t0، أعلى مستوى، وأكبر seen — عشان مسح نسخة ما يرجّعش التجربة
  function merge(recs) {
    const good = recs.filter(valid)
    if (!good.length) return null
    const out = { t0: Math.min(...good.map((r) => r.t0)), seen: 0, level: 0 }
    out.used = {}
    for (const r of good) {
      out.seen = Math.max(out.seen, Number(r.seen) || 0)
      out.level = Math.max(out.level, Number(r.level) || 0)
      if (r.used && typeof r.used === 'object') Object.assign(out.used, r.used)
    }
    return out
  }

  async function sha256(s) {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s).trim().toUpperCase()))
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
    } catch (e) { return '' }
  }

  function persist() {
    const rec = { t0: state.t0, seen: state.seen, level: state.level, used: state.used || {} }
    writeLocal(rec)
    idbPut(rec)
  }

  async function init() {
    const stored = await idb()
    const recs = readLocal()
    if (valid(stored)) recs.push(stored)
    const merged = merge(recs)
    const now = Date.now()
    if (merged) {
      state.t0 = merged.t0
      state.level = merged.level
      state.seen = merged.seen
      state.used = merged.used || {}
      // ساعة اترجّعت لورا؟ بنحسب من آخر وقت شفناه
      if (now < state.seen - CLOCK_SLACK_MS) state.seen = Math.max(state.seen, now)
      else state.seen = Math.max(state.seen, now)
    } else {
      state.t0 = now
      state.seen = now
      state.level = 0
    }
    state.ready = true
    persist()
    return state
  }

  function touch() {
    const now = Date.now()
    if (now > state.seen) { state.seen = now; persist() }
  }

  function now() {
    // لو ساعة الجهاز رجعت لورا، بنحسب من آخر وقت مسجّل
    return Math.max(Date.now(), state.seen || 0)
  }

  function remaining() {
    if (state.level > 0) return Infinity
    return Math.max(0, state.t0 + TRIAL_MS - now())
  }
  function locked() { return state.level === 0 && remaining() <= 0 }

  async function activate(code) {
    const h = await sha256(code)
    if (!h) return { ok: false, reason: 'hash' }
    if (h === OWNER_HASH) { state.level = 2; persist(); return { ok: true, level: 2 } }
    if (state.used && state.used[h]) return { ok: false, reason: 'used' }
    if (ACT_HASHES.has(h)) {
      state.level = 1
      state.used = Object.assign({}, state.used || {}, { [h]: Date.now() })
      persist()
      return { ok: true, level: 1 }
    }
    return { ok: false, reason: 'bad' }
  }

  function fmt(ms) {
    const m = Math.floor(ms / 60000)
    const h = Math.floor(m / 60)
    const d = Math.floor(h / 24)
    const hh = h % 24
    const mm = m % 60
    const en = document.documentElement.getAttribute('data-lang') === 'en'
    if (d > 0) return en ? `${d}d ${hh}h` : `${d} يوم و${hh} ساعة`
    if (h > 0) return en ? `${h}h ${mm}m` : `${h} ساعة و${mm} دقيقة`
    return en ? `${mm}m` : `${mm} دقيقة`
  }

  window.SHOGHLANA_LICENSE = { init, touch, remaining, locked, activate, fmt, state, TRIAL_MS }
})()
