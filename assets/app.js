/* شغلانة — Arabic-first job board + ATS CV builder. Runs fully in the browser. */

const $ = (sel, root = document) => root.querySelector(sel)
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]
const app = $('#app')

/* ---------------- storage ---------------- */
const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem('shoghlana.' + key)
      return raw ? JSON.parse(raw) : fallback
    } catch { return fallback }
  },
  set(key, value) {
    try { localStorage.setItem('shoghlana.' + key, JSON.stringify(value)) } catch {}
  },
}

/* ---------------- text helpers ---------------- */
const AR_DIACRITICS = /[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g
function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(AR_DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s+#.]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/* ---------------- مطابقة بالمعنى ----------------
   كل مهنة ليها مجموعة بدائل: عربي وإنجليزي وأشكال الكتابة المختلفة.
   البحث بيتحوّل لمجموعات، وكل مجموعة بتتحقق لو أي بديل فيها ظهر في نص الوظيفة. */
const CONCEPT_LIST = [
  // هندسة
  ['مهندس مدني','مهندس مدنى','مدني','civil engineer','civil engineering','civil','structural engineer','site engineer','construction engineer','quantity surveyor'],
  ['مهندس كهرباء','مهندس كهربية','كهرباء','كهربائي','كهربايي','كهربائية','electrical engineer','electrical engineering','electrical','electrician','power engineer'],
  ['مهندس ميكانيكا','ميكانيكا','mechanical engineer','mechanical engineering','mechanical','hvac engineer','maintenance engineer'],
  ['مهندس معمار','معماري','معمارية','architectural engineer','architectural designer','building architect','site architect','architect'],
  ['مهندس','هندسة','engineer','engineering'],
  ['فني','فنيين','technician','technician helper','maintenance technician','فني صيانة'],
  ['لحام','welder','welding'],
  ['نجار','carpenter','carpentry'],
  ['حداد','steel fixer','blacksmith','ironworker'],
  // محاسبة ومالية
  ['محاسب','محاسبة','محاسبين','حسابات','accountant','accounting','bookkeeper','general ledger'],
  ['محاسب تكاليف','cost accountant','costing'],
  ['مالية','finance','financial','financial analyst'],
  ['مراجع','auditor','internal audit'],
  // مبيعات وخدمة عملاء
  ['بائع','بياع','بائعة','بائع تجزئة','retail sales','sales assistant','shop assistant','retail assistant','store assistant','counter sales','sales associate','retail representative','retail advisor','salesman','shop sales','retail store'],
  ['مندوب مبيعات','مندوبين مبيعات','مبيعات','sales representative','sales rep','sales executive','salesman','van sales','sales officer','field sales'],
  ['مدير مبيعات','sales manager','head of sales','sales supervisor'],
  ['خدمة عملاء','خدمه عملاء','خدمات العملاء','customer service','customer support','customer care','call center','call centre','contact center','customer success'],
  ['كول سنتر','call center','call centre'],
  ['تسويق','مسوق','مسوقة','تسويق رقمي','رقمي','marketing','digital marketing','digital','marketer','seo','social media','media buyer','marketing specialist'],
  // تصميم وتقنية
  ['مصمم جرافيك','جرافيك','تصميم جرافيك','graphic designer','graphic design','visual designer','brand designer'],
  ['مصمم','تصميم','designer','design'],
  ['مصمم مواقع','ui designer','ux designer','product designer','ui ux','ux ui'],
  ['مطور','مبرمج','مطورين','مبرمجين','developer','programmer','software engineer','software developer','engineer software'],
  ['مطور ويب','web developer','frontend developer','backend developer','full stack developer','fullstack developer','full-stack developer'],
  ['مطور موبايل','mobile developer','android developer','ios developer','flutter developer'],
  ['بيانات','محلل بيانات','data analyst','data scientist','data engineer','data entry','تحليل بيانات'],
  ['حارس','حارس أمن','حارس امن','فرد أمن','فرد امن','أمن وحراسة','security guard','security officer','security guard supervisor','guard','watchman','security site manager','أمن مواقع'],
  ['أمن','امن','security','security services','أمن عام','حارس','security guard','cyber security','information security'],
  ['أمن سيبراني','امن سيبراني','أمن معلوماتي','امن معلوماتي','cyber security','cybersecurity','information security','infosec','devsecops'],
  ['شبكات','network','network engineer','it support','دعم فني','technical support','help desk'],
  // تعليم وصحة
  ['مدرس','معلم','مدرسين','معلمين','teacher','tutor','class teacher','subject teacher'],
  ['ممرض','ممرضة','تمريض','nurse','nursing','staff nurse'],
  ['طبيب','دكتور','doctor','physician','medical doctor'],
  ['صيدلي','صيدلية','pharmacist','pharmacy'],
  // تشغيل ومهن
  ['سائق','سواق','سائقين','سواقين','درايفر','درايفرز','سائق نقل','سواق نقل','driver','drivers','chauffeur','truck driver','delivery driver','light vehicle driver','heavy driver','light driver','heavy driver','cash collector','cash in transit','van driver','motorcycle driver'],
  ['مندوب توصيل','دليفري','delivery','delivery man','courier','rider','motorcycle driver'],
  ['محامي','محاماة','lawyer','attorney','legal counsel','legal advisor','legal consultant'],
  ['سكرتير','سكرتيرة','secretary','office administrator','office admin','admin assistant','executive assistant','personal assistant'],
  ['استقبال','موظف استقبال','receptionist','front desk','front office'],
  ['موارد بشرية','توظيف','hr','human resources','recruiter','recruitment','talent acquisition','personnel'],
  ['مدير مشاريع','project manager','project coordinator','program manager','pm'],
  ['مدير','manager','management','supervisor'],
  ['لوجستيك','شحن','logistics','supply chain','shipping','warehouse','storekeeper','أمين مخزن','مخزن'],
  ['مشتريات','procurement','purchasing','buyer'],
  ['جودة','qa','quality','quality control','quality assurance','haccp'],
  ['كاشير','cashier','teller','pos'],
  ['محصل','تحصيل','محصلين','cash collector','collector','debt collector','collection officer'],
  ['ويتر','نادل','waiter','waitress','server','barista','كاشير مطعم'],
  ['شيف','طباخ','chef','cook','kitchen'],
  ['نظافة','عامل نظافة','cleaner','cleaning','housekeeping','laundry'],
  ['عامل','عمال','عمالة','عامل مخزن','worker','workers','labour','labor','helper','general worker','porter','loader','warehouse worker','warehouse helper','cleaner','office boy'],
  ['مشرف عمال','مشرف','supervisor','foreman'],
  ['مترجم','ترجمة','translator','translation','localization'],
  ['محتوى','كاتب محتوى','content writer','copywriter','content creator','writer'],
  ['سوشيال ميديا','social media','social media manager','community manager'],
  ['تصوير','مصور','photographer','videographer','photography'],
  ['مونتاج','ريل','فيديو','video','video editor','video editing','motion graphics'],
  ['محرر','editor','editing','video editor','montage'],
  ['برمجيات','برمجة','software','software engineer','software developer','sdet','programmer'],
  ['ui','ux','ui designer','ux designer','ui ux','ux ui','product designer','interaction designer'],
  ['سباك','سباكة','plumber','plumbing'],
  ['سلامة','مسؤول سلامة','safety officer','safety','hse','ehs','fire safety','safety engineer','occupational safety'],
  ['مدير فرع','branch manager','store manager','branch supervisor','area manager'],
  ['انتاج','عامل انتاج','production worker','production operator','production','factory worker','machine operator'],
  ['انجليزي','انجليزية','انجليزيه','english','english teacher','لغة انجليزية','english language'],
]

// كلمات زيادة في البحث مالهاش معنى لوحدها (موظف/مسؤول/أخصائي…)
// كلمات بتلبّس: solution architect مش مهندس معماري، إلخ
// مشرف/مدير مش نفس المهنة: «Drivers Supervisor» مش سائق، و«Account Executive» مش محاسب
const SUPERVISORY_WORD = /^(manager|supervisor|superintendent|head|director|executive|chief|lead|foreman|president|owner|vp)$/i
const DESCRIPTOR_WORD = /^(sector|department|division|team|unit|industry|market|markets|services|solutions|desk|vertical)$/i
function roleConflict(words, idx, opts) {
  const clean = (w) => String(w || '').replace(/[^\p{L}]/gu, '')
  // استثناء الحراسة: «مشرف أمن» شغل حراسة فعلًا وبيقدّم عليه نفس الناس
  if (opts && opts.guard) {
    const t = words.join(' ')
    if (/guard|security|حارس|أمن|امن|watchman/i.test(t)) return false
  }
  const next = clean(words[idx + 1])
  if (next && DESCRIPTOR_WORD.test(next)) return true
  for (let i = 0; i < words.length; i++) {
    const w = clean(words[i])
    if (!SUPERVISORY_WORD.test(w)) continue
    if (i === idx) continue        // المهنة نفسها مدير/مشرف
    if (i === idx - 1) continue    // Chief Accountant / Lead Engineer — دي رتبة مش مهنة تانية
    return true
  }
  return false
}

const EXCLUDE_RULES = [
  // أمن معلوماتي/سيبراني مش حراسة
  [/حارس|أمن|امن|guard|security|watchman/i, /information security|infosec|cyber|\bit security\b|\bsoc\b|network security|\bgrc\b|security engineer|security analyst|penetration|devsecops|customer security|technical security|data security|application security|cloud security|product security|corporate security|brand security/i],
  // وظايف مكتبية/إدارة مش عمالة
  [/عامل|عمال|عمالة|worker|labour|labor|helper|porter|loader|cleaner/i, /\bhr\b|human resources|payroll|compliance|recruit|specialist|manager|supervisor|evaluator|auditor|\bofficer\b|accountant|engineer|developer|social worker|social care|case worker|social services/i],
  [/محاسب|accountant|accounting/i, /account executive|account manager|account director|partnership manager|accounting sector/i],
  [/سائق|driver/i, /driver.{0,12}(supervisor|manager|lead)|(supervisor|manager).{0,12}driver/i],
  [/معمار|architect/i, /architect/i],
  [/معمار|architect/i, /^(?!.*(building|construction|civil|site|interior|landscape|urban|design)).*(solution|presales|pre-sales|salesforce|servicenow|sap|databricks|cloud|software|platform|integration|analytics|machine learning|\bai\b|\bml\b|security|network|java|application|enterprise)/i],
  [/hr|موارد بشرية|توظيف/i, /(baufinanz|finanz|investment|bank|kundenberater|versicherung)/i],
]

const STOP_WORDS = new Set(['موظف', 'مسؤول', 'مسوول', 'شغل', 'وظيفة', 'خبرة', 'شركة', 'لغة', 'specialist', 'officer', 'assistant', 'job', 'role'])

const CONCEPT_INDEX = new Map()
for (const group of CONCEPT_LIST) {
  const g = Array.from(new Set(group.map((x) => norm(x))))
  for (const a of g) if (!CONCEPT_INDEX.has(a)) CONCEPT_INDEX.set(a, g)
}

// البحث عن مفهوم لكلمة، مع التعامل مع الجمع وأشكال الكتابة
function conceptLookup(word) {
  const t = norm(word)
  if (!t) return null
  if (CONCEPT_INDEX.has(t)) return CONCEPT_INDEX.get(t)
  for (const suf of ['ين', 'ون', 'ات', 'ية', 'ها', 'هم', 'ه', 'ي']) {
    if (t.length > suf.length + 2 && t.endsWith(suf)) {
      const base = t.slice(0, -suf.length)
      if (CONCEPT_INDEX.has(base)) return CONCEPT_INDEX.get(base)
    }
  }
  if (t.length > 3 && t.endsWith('s') && CONCEPT_INDEX.has(t.slice(0, -1))) return CONCEPT_INDEX.get(t.slice(0, -1))
  return null
}

const RE_CACHE = new Map()
function termRe(t) {
  let re = RE_CACHE.get(t)
  if (re === undefined) {
    const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    try { re = new RegExp('(^|[^\\p{L}\\p{N}])' + esc + '([^\\p{L}\\p{N}]|$)', 'u') } catch (e) { re = null }
    RE_CACHE.set(t, re)
  }
  return re
}

function wbTest(hay, term) {
  const t = String(term || '').trim()
  if (!t) return false
  const re = termRe(t)
  return re ? re.test(hay) : hay.includes(t)
}

// البحث بيتحول لمجموعات: المجموعة بتتطابق لو أي بديل فيها موجود، وكل المجموعات بتتحسب
function queryGroups(q) {
  const n = norm(q)
  if (!n) return []
  const whole = CONCEPT_INDEX.get(n)
  if (whole) return [whole]
  const words = n.split(' ').filter(Boolean)
  const known = []
  const unknown = []
  let i = 0
  while (i < words.length) {
    if (i + 1 < words.length) {
      const two = words[i] + ' ' + words[i + 1]
      const g2 = CONCEPT_INDEX.get(two)
      if (g2) { known.push(g2); i += 2; continue }
    }
    const g1 = conceptLookup(words[i])
    if (g1) known.push(g1)
    else if (!STOP_WORDS.has(words[i])) unknown.push([words[i]])
    i++
  }
  // لو فهمنا المهنة، الكلمة الزيادة اللي منعرفهاش (زي «توزيع» في «سواق توزيع»)
  // مش تمنع النتيجة — بنطابق على المهنة بس. لو مفيش ولا كلمة مفهومة، بنطابق حرفيًا.
  return known.length ? known : unknown
}


function isEn() { return !!(window.SHOGHLANA_I18N && window.SHOGHLANA_I18N.isEn()) }
// نص بلغة الواجهة الحالية: عربي افتراضي، وإنجليزي لما الواجهة إنجليزي
function T(ar, en) {
  const i18n = window.SHOGHLANA_I18N
  if (i18n && i18n.isEn()) return en == null ? ar : en
  return ar
}
// صيغ الجمع العربية والإنجليزية الصح
function jobsLabel(n) {
  if (isEn()) return n === 1 ? '1 job' : `${n} jobs`
  if (n === 1) return 'وظيفة واحدة'
  if (n === 2) return 'وظيفتين'
  if (n >= 3 && n <= 10) return `${n} وظايف`
  return `${n} وظيفة`
}
function weeksLabel(n) {
  if (isEn()) return n === 1 ? '1 week ago' : `${n} weeks ago`
  if (n === 1) return 'من أسبوع'
  if (n === 2) return 'من أسبوعين'
  if (n >= 3 && n <= 10) return `من ${n} أسابيع`
  return `من ${n} أسبوع`
}
function daysLabel(n) {
  if (isEn()) return n === 1 ? '1 day ago' : `${n} days ago`
  if (n === 1) return 'من يوم'
  if (n === 2) return 'من يومين'
  if (n >= 3 && n <= 10) return `من ${n} أيام`
  return `من ${n} يوم`
}

function timeAgo(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d)) return ''
  const days = Math.floor((Date.now() - d.getTime()) / 86400000)
  if (days <= 0) return isEn() ? 'today' : 'النهاردة'
  if (days === 1) return isEn() ? 'yesterday' : 'امبارح'
  if (days < 7) return daysLabel(days)
  if (days < 30) return weeksLabel(Math.floor(days / 7))
  if (days < 365) {
    const m = Math.floor(days / 30)
    if (isEn()) return m === 1 ? '1 month ago' : `${m} months ago`
    return m === 1 ? 'من شهر' : m === 2 ? 'من شهرين' : `من ${m} شهور`
  }
  const y = Math.floor(days / 365)
  if (isEn()) return y === 1 ? '1 year ago' : `${y} years ago`
  return y === 1 ? 'من سنة' : `من ${y} سنوات`
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}

let toastTimer
function clearToast() {
  const el = $('#toast') || document.querySelector('.toast')
  if (el) el.classList.remove('show')
  clearTimeout(toastTimer)
}

function toast(msg) {
  let el = $('.toast')
  if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el) }
  el.textContent = msg
  el.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200)
}

/* ---------------- constants ---------------- */
const CATEGORIES = [
  { id: 'all', label: 'كل المجالات', en: 'All fields' },
  { id: 'tech', label: 'تقنية وبرمجة', en: 'Tech & engineering' },
  { id: 'design', label: 'تصميم', en: 'Design' },
  { id: 'marketing', label: 'تسويق', en: 'Marketing' },
  { id: 'sales', label: 'مبيعات', en: 'Sales' },
  { id: 'support', label: 'دعم وخدمة عملاء', en: 'Support' },
  { id: 'finance', label: 'محاسبة ومالية', en: 'Finance' },
  { id: 'hr', label: 'موارد بشرية', en: 'Human resources' },
  { id: 'writing', label: 'كتابة وترجمة', en: 'Writing' },
  { id: 'ops', label: 'إدارة ومشاريع', en: 'Management' },
  { id: 'other', label: 'أخرى', en: 'Other' },
]
const SCOPES = [
  { id: 'eg', label: 'مصر', en: 'Egypt' },
  { id: 'gulf', label: 'الخليج', en: 'Gulf' },
  { id: 'eu', label: 'أوروبا', en: 'Europe' },
  { id: 'us', label: 'أمريكا', en: 'US' },
  { id: 'uk', label: 'إنجلترا', en: 'UK' },
  { id: 'mena', label: 'عربي', en: 'MENA' },
  { id: 'remote', label: 'عن بعد', en: 'Remote' },
  { id: 'all', label: 'الكل', en: 'All' },
]
function scopeLabel(s) { return s ? (isEn() && s.en ? s.en : s.label) : '' }
// اسم المكان المختار — لو مفيش دولة محددة نقول «كل الدول» مش «الكل»
function catLabel(c) { return c ? (isEn() && c.en ? c.en : c.label) : '' }

function scopeName(id) {
  const EN = { eg: 'Egypt', gulf: 'the Gulf', eu: 'Europe', us: 'the US', uk: 'the UK', mena: 'MENA', remote: 'remote', all: 'all countries' }
  if (isEn() && EN[id]) return EN[id]
  const s = SCOPES.find((x) => x.id === id)
  if (!s || s.id === 'all') return T('كل الدول', 'all countries')
  return scopeLabel(s)
}
const PROFESSION_SUGGESTIONS = ['سواق', 'عامل', 'بائع', 'أمن', 'نجار', 'كهربائي', 'استقبال', 'محاسب', 'مطور ويب', 'مصمم جرافيك', 'مسوق رقمي', 'خدمة عملاء', 'معلم', 'مبيعات']
const SUGGEST_WORDS = ['عامل', 'حارس', 'كاشير', 'سائق', 'مندوب', 'بائع', 'محاسب', 'استقبال']
const SUGGEST_EN = { 'حارس': 'Security guard', 'كاشير': 'Cashier', 'سائق': 'Driver', 'مندوب': 'Sales rep' }
const PROFESSION_EN = {
  'سواق': 'Driver', 'عامل': 'Worker', 'بائع': 'Salesperson', 'أمن': 'Security', 'نجار': 'Carpenter',
  'كهربائي': 'Electrician', 'استقبال': 'Receptionist', 'محاسب': 'Accountant', 'مطور ويب': 'Web developer',
  'مصمم جرافيك': 'Graphic designer', 'مسوق رقمي': 'Digital marketer', 'خدمة عملاء': 'Customer service',
  'معلم': 'Teacher', 'مبيعات': 'Sales',
}

/* ---------------- state ---------------- */
const state = {
  selected: new Set(),
  jobs: [],
  snapshotAt: null,
  liveAt: null,
  liveCount: 0,
  query: '',
  category: 'all',
  scope: 'eg',
  dateWindow: '30',
  limit: 20,
  todayLimit: 40,
  loading: true,
  error: null,
  partial: false, // لسه بنحمّل: أول شاشة بس موجودة
  restLoading: false,
  pendingSeen: false,
  total: 0,
}

const profile = () => store.get('profile', null)
const seenIds = () => new Set(store.get('seen', []))
async function loadConfig() {
  try {
    const r = await fetch('config.json?ts=' + Date.now())
    if (r.ok) window.SHOGHLANA_CFG = await r.json()
  } catch {}
}

const lastVisit = () => store.get('lastVisit', 0)

function markSeen() {
  const seen = seenIds()
  const ids = state.jobs.map((j) => j.id)
  store.set('seen', ids.slice(0, 4000))
  store.set('lastVisit', Date.now())
  return seen
}

/* ---------------- data ---------------- */
async function loadApprovedJobs() {
  try {
    const r = await fetch('data/approved-jobs.json?ts=' + Date.now())
    if (!r.ok) return []
    const list = await r.json()
    return Array.isArray(list) ? list : []
  } catch (e) { return [] }
}

// الوصف بيتجاب عند فتح الوظيفة بس — الفهرس الخفيف فيه كل حاجة تانية
const DESC_SHARDS = 16
function descShardOf(id) {
  let h = 0
  const s = String(id || '')
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h % DESC_SHARDS
}
const descLoaded = new Map()
async function loadDesc(job) {
  if (!job || job.description) return job && job.description
  const n = descShardOf(job.id)
  if (!descLoaded.has(n)) {
    descLoaded.set(n, fetch(`data/desc/${n}.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})))
  }
  const map = await descLoaded.get(n)
  if (map && map[job.id]) job.description = map[job.id]
  return job.description || ''
}

// أول شاشة بتتحمّل من ملف صغير (first.json) عشان الفتح يبقى سريع على نت الموبايل،
// والباقي بييجي في الخلفية من غير ما الزائر يستنى ٣ ميجا قبل ما يشوف وظيفة.
async function loadSnapshot() {
  const approved = await loadApprovedJobs()
  let first = null
  try {
    const r = await fetch('data/first.json?ts=' + Date.now())
    if (r.ok) first = await r.json()
  } catch {}
  if (first && Array.isArray(first.jobs) && first.jobs.length) {
    state.jobs = [...approved, ...first.jobs]
    state.snapshotAt = first.generatedAt
    state.total = first.count || first.jobs.length
    state.partial = true
    state.loading = false
    loadRestSnapshot(approved)
    return
  }
  await loadRestSnapshot(approved)
}

// الباقي في الخلفية: البحث بيبقى على أول شاشة لحد ما يكمل، وبعدها بيتوسّع لوحده
async function loadRestSnapshot(approved) {
  if (state.restLoading) return
  state.restLoading = true
  try {
    let data = null
    try {
      const r = await fetch('data/feed.json', { cache: 'no-cache' })
      if (r.ok) data = await r.json()
    } catch {}
    if (!data) {
      const r = await fetch('data/jobs.json', { cache: 'no-cache' })
      if (!r.ok) throw new Error('snapshot ' + r.status)
      data = await r.json()
    }
    const jobs = [...(approved || []), ...(data.jobs || [])]
    state.jobs = jobs
    state.snapshotAt = data.generatedAt
    state.total = data.count || jobs.length
    state.partial = false
    todayCache = { key: '', jobs: [] }
    state.loading = false
    if (state.pendingSeen) { state.pendingSeen = false; markSeenNow() }
    if (route && ['feed', 'today', 'job', 'alerts', 'saved'].includes(route.name)) render()
  } catch (e) {
    if (!state.jobs.length) { state.error = e.message; state.loading = false; render() }
  } finally {
    state.restLoading = false
  }
}

function markSeenNow() {
  store.set('lastVisit', Date.now())
  store.set('seen', state.jobs.map((j) => j.id).slice(0, 4000))
}

// نفس دالة السلاج في scripts/build-seo.mjs — لازم يفضلوا متطابقين عشان لينك المشاركة يفتح صفحة موجودة
function hash32(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0 }
  return h >>> 0
}
function slugFor(job) {
  const ascii = String(job && job.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 55)
  return `${ascii || 'job'}-${hash32(String(job && job.id)).toString(36)}`
}
// البادئة بتتحدد من المسار: الموقع على الجذر أو على مسار فرعي زي GitHub Pages
const APP_BASE = (() => { const p = location.pathname; return p.endsWith('/') ? p : p.replace(/[^/]*$/, '') })()
function jobPath(job) { return `${APP_BASE}job/${slugFor(job)}/` }

function decodeEntities(s) {
  return s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp|rsquo|lsquo|ldquo|rdquo|hellip|ndash|mdash|bull);/gi, (m, n) => ({
      amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', ndash: '–', mdash: '—', bull: '•',
    }[n.toLowerCase()] ?? m))
}
function htmlToText(html) {
  if (!html) return ''
  let s = String(html).replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
  s = s.replace(/<\/(p|div|li|h[1-6]|tr|section|article)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n')
  s = s.replace(/<li[^>]*>/gi, '• ').replace(/<[^>]+>/g, ' ')
  s = decodeEntities(s).replace(/[ \t\u00a0]+/g, ' ').replace(/\n{3,}/g, '\n\n')
  return s.trim()
}
function regionOf(location) {
  const l = String(location || '').toLowerCase()
  if (/(egypt|مصر|cairo|القاهرة|alexandria|الإسكندرية|giza)/.test(l)) return 'eg'
  if (/(\bmena\b|middle east|\bgulf\b|saudi|\buae\b|dubai|abu dhabi|sharjah|qatar|doha|kuwait|bahrain|\boman\b|muscat|jordan|lebanon|morocco|tunis|algeria|\bemea\b|\bafrica\b)/.test(l)) return 'mena'
  if (/(anywhere|worldwide|global|remote)/.test(l)) return 'remote'
  return 'global'
}
const CAT_RULES = [
  ['tech', /(software|developer|engineer|frontend|backend|full.?stack|devops|data|qa|mobile|ios|android|python|javascript|react|node|php|java|golang|rust|cloud|security|sre|machine learning|برمج|مطور|مهندس)/i],
  ['design', /(design|ux|ui|figma|graphic|illustrat|brand)/i],
  ['marketing', /(marketing|seo|social media|content|growth|ads|copywrit)/i],
  ['sales', /(sales|account executive|business development)/i],
  ['support', /(support|customer success|customer service|help desk)/i],
  ['finance', /(finance|accountant|accounting|bookkeep|audit)/i],
  ['hr', /(recruit|talent|human resources|hr )/i],
  ['writing', /(writer|editor|translat|proofread)/i],
  ['ops', /(operations|project manager|product manager|admin|logistics)/i],
]
function categoryOf(title, tags) {
  const text = `${title} ${(tags || []).join(' ')}`
  for (const [cat, re] of CAT_RULES) if (re.test(text)) return cat
  return 'other'
}

function normalizeLive(source, j) {
  const title = j.title || j.position || j.jobTitle || ''
  const company = j.company || j.company_name || j.companyName || ''
  const url = j.url || j.applicationLink || ''
  if (!title || !url) return null
  const description = htmlToText(j.description || j.jobDescription || j.jobExcerpt || '').slice(0, 1600)
  const tags = Array.isArray(j.tags) ? j.tags : [j.category || j.jobIndustry].filter(Boolean)
  const publishedAt = j.publication_date || j.pubDate || (j.date ? new Date(j.date).toISOString() : null)
  return {
    id: `${source}:${j.id || j.slug || title}`,
    source,
    sourceName: source === 'remotive' ? 'Remotive' : 'Jobicy',
    title, company,
    location: j.candidate_required_location || j.jobGeo || j.location || 'Remote',
    remote: true,
    url,
    description,
    tags: tags.map(String).slice(0, 6),
    category: categoryOf(title, tags),
    publishedAt,
    salary: j.salary || '',
    region: regionOf(j.candidate_required_location || j.jobGeo || j.location),
    emails: (description.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []).slice(0, 3),
    phones: [],
  }
}

async function refreshLive(force) {
  const cached = store.get('live', null)
  if (!force && cached && Date.now() - cached.at < 6 * 3600 * 1000) {
    mergeLive(cached.jobs, cached.at)
    return
  }
  try {
    const urls = [
      ['remotive', 'https://remotive.com/api/remote-jobs?limit=60'],
      ['jobicy', 'https://jobicy.com/api/v2/remote-jobs?count=40'],
    ]
    const results = await Promise.allSettled(urls.map(([, u]) => fetch(u).then((r) => (r.ok ? r.json() : Promise.reject(new Error('http'))))))
    const live = []
    results.forEach((r, i) => {
      if (r.status !== 'fulfilled') return
      const [src] = urls[i]
      const rows = src === 'remotive' ? r.value.jobs || [] : r.value.jobs || []
      for (const row of rows) {
        const n = normalizeLive(src, row)
        if (n) live.push(n)
      }
    })
    if (live.length) {
      store.set('live', { at: Date.now(), jobs: live })
      mergeLive(live, Date.now())
    }
  } catch (e) {
    /* offline is fine: the snapshot still works */
  }
}

function mergeLive(live, at) {
  const key = (j) => norm(j.title + '|' + j.company)
  const have = new Set(state.jobs.map(key))
  const fresh = live.filter((j) => !have.has(key(j)))
  if (!fresh.length) return
  state.jobs = [...fresh, ...state.jobs].sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0))
  state.liveAt = at
  state.liveCount = fresh.length
  if (route.name === 'feed') render()
}

/* ---------------- matching ---------------- */
const TZ = 'Africa/Cairo'
// كائن تنسيق واحد مشترك — إنشاء Intl.DateTimeFormat لكل وظيفة هو اللي كان بيخلي الرسمة بطيئة
const DTF_CACHE = new Map()
function dtf(locale, opts) {
  const key = locale + '|' + JSON.stringify(opts)
  let f = DTF_CACHE.get(key)
  if (!f) { try { f = new Intl.DateTimeFormat(locale, opts) } catch (e) { f = null } DTF_CACHE.set(key, f) }
  return f
}
const DAYKEY_FORMAT = { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }
const DAYKEY_CACHE = new Map()
function dayKey(iso) {
  if (!iso) return ''
  const hit = DAYKEY_CACHE.get(iso)
  if (hit !== undefined) return hit
  const d = new Date(iso)
  let out = ''
  if (!isNaN(d)) { const f = dtf('en-CA', DAYKEY_FORMAT); if (f) { try { out = f.format(d) } catch (e) { out = '' } } }
  if (DAYKEY_CACHE.size > 6000) DAYKEY_CACHE.clear()
  DAYKEY_CACHE.set(iso, out)
  return out
}
function todayKey() { return dayKey(new Date().toISOString()) }
let todayCache = { key: '', jobs: [] }
function todayJobs() {
  const t = todayKey()
  if (todayCache.key === t && todayCache.jobs.length) return todayCache.jobs
  const jobs = state.jobs.filter((j) => dayKey(j.publishedAt) === t)
  todayCache = { key: t, jobs }
  return jobs
}
// لو مفيش وظيفة بتاريخ النهاردة، الشاشة مابتقفش فاضية — بنعرض أحدث اللي نزل
function recentJobs(n) {
  return (state.jobs || [])
    .filter((j) => j.publishedAt)
    .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0))
    .slice(0, n || 40)
}

function unreadToday() {
  const t = todayKey()
  if (store.get('todaySeen', '') === t) return 0
  return todayJobs().length
}

function isNew(job) {
  const lv = lastVisit()
  if (!lv) return false
  if (job.publishedAt) {
    const t = new Date(job.publishedAt).getTime()
    if (!isNaN(t) && t > lv) return true
  }
  return false
}

const HAY_CACHE = new WeakMap()
function jobHay(job) {
  let h = HAY_CACHE.get(job)
  if (h == null) {
    h = norm(`${job.title} ${job.company} ${(job.tags || []).join(' ')} ${job.location} ${job.category} ${(job.description || '').slice(0, 2000)}`)
    HAY_CACHE.set(job, h)
  }
  return h
}

// درجة المطابقة: ٤ كل الكلمات في العنوان، ٣ كل الكلمات، ٢ كلمتين، ١ كلمة واحدة (نتايج قريبة)، ٠ مفيش
function jobScore(job, { query, category, scope }) {
  if (category && category !== 'all' && job.category !== category) return 0
  if (scope && scope !== 'all' && job.region !== scope) return 0
  if (!query) return 3
  const groups = queryGroups(query)
  if (!groups.length) return 3
  const rawTitle = norm(`${job.title}`)
  const titleWords = rawTitle.split(' ').filter(Boolean)
  const titleHay = titleWords.slice(0, 5).join(' ')   // المهنة لازم تكون في أول كلمات العنوان
  for (const [qre, jre] of EXCLUDE_RULES) {
    if (qre.test(query) && jre.test(rawTitle)) return 0
  }
  // مدني ≠ ميكانيكا/كهرباء
  if (/مدني|civil|structural|site engineer|construction/i.test(query) && /(mechanical|electrical|\bmep\b|hvac|plumbing)/i.test(rawTitle) && !/(civil|structural|construction)/i.test(rawTitle)) return 0
  const hay = jobHay(job)
  // كل كلمة في البحث لازم تتلاقى (عنوان أو تصنيف/تاجات أو وصف) — العنوان وزنه أعلى
  const catHay = norm(`${(job.tags || []).join(' ')} ${job.category || ''}`)
  let titleHits = 0
  let catHits = 0
  let matchedIdx = -1
  for (const alts of groups) {
    // المطابقة في العنوان بتبقى على العبارة كاملة أو على كلمة، مش كلمة-بكلمة بس
    const inTitle = alts.some((a) => wbTest(titleHay, a))
    let idxHere = -1
    if (inTitle) {
      const hit = titleWords.slice(0, 5).findIndex((w) => alts.some((a) => wbTest(w, a) || (a.includes(' ') && wbTest(titleHay, a))))
      idxHere = hit >= 0 ? hit : 0
    }
    const inCat = alts.some((a) => wbTest(catHay, a))
    const inBody = inTitle || alts.some((a) => wbTest(hay, a))
    if (!inTitle && !inCat && !inBody) return 0     // كلمة ناقصة = مش مطابقة
    if (inTitle) { titleHits++; if (matchedIdx < 0) matchedIdx = idxHere }
    else if (inCat) catHits++
  }
  // المهنة لازم تكون هي الوظيفة نفسها، مش وصف جانبي لمهنة تانية
  const guardQuery = /حارس|أمن|امن|guard|security|watchman/i.test(query)
  if (matchedIdx >= 0 && roleConflict(titleWords, matchedIdx, { guard: guardQuery })) return 0
  if (titleHits === groups.length) return 4
  if (titleHits > 0 && titleHits + catHits === groups.length) return 3
  if (titleHits > 0) return 2
  // الكلمات موجودة في التصنيف/الوصف بس — نتيجة ضعيفة (مش صفر) وبترتيب أخير
  return 1
}

function matches(job, filters) { return jobScore(job, filters) > 0 }

function currentFilters() {
  return { query: state.query, category: state.category, scope: state.scope }
}

// نافذة التواريخ: مصر ١٨٠ يوم (وظايفها قليلة)، والباقي ٣٠، أو «كل التواريخ»
function withinWindow(j) {
  if (!j.publishedAt) return true          // إعلان مفتوح على موقع شركة — مالوش تاريخ
  const t = new Date(j.publishedAt).getTime()
  if (!t) return true
  // سقف ثابت: مفيش وظيفة أقدم من ٤٥ يوم في النتايج — الفاضي أصدق من القديم
  const age = Date.now() - t
  if (age > 45 * 86400000) return false
  // والزرار شغال فعلاً: «آخر ٣٠ يوم» = ٣٠، «كل التواريخ» = لحد السقف
  if (state.dateWindow === 'all') return true
  return age <= 30 * 86400000
}
function scoredJobs(overrides) {
  const order = { eg: 0, gulf: 1, mena: 2, uk: 3, eu: 4, us: 5, ca: 6, au: 7, asia: 8, remote: 9, global: 10 }
  const rank = (j) => order[j.region] ?? 10
  const f = { ...currentFilters(), ...(overrides || {}) }
  return state.jobs
    .filter(withinWindow)
    .map((j) => ({ j, s: jobScore(j, f) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || rank(a.j) - rank(b.j) || new Date(b.j.publishedAt || 0) - new Date(a.j.publishedAt || 0))
}

function filtered(overrides) {
  return scoredJobs(overrides).map((x) => x.j)
}

/* ---------------- views ---------------- */
const route = { name: 'feed', param: null }

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '')
  const [name, param] = h.split('/')
  route.name = name || 'feed'
  route.param = param ? decodeURIComponent(param) : null
}

function setActiveNav() {
  $$('.tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.tab === route.name || (route.name === 'job' && a.dataset.tab === 'feed')))
  $$('.topnav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === route.name))
  updateBadge()
}

function alertsUnread() {
  const alerts = store.get('alerts', [])
  let total = 0
  for (const a of alerts) {
    const since = a.lastSeen || 0
    total += state.jobs.filter((j) => matches(j, a) && j.publishedAt && new Date(j.publishedAt).getTime() > since).length
  }
  return total
}

// one badge only: alerts win, the feed tab stays clean while alerts are unread
function updateBadge() {
  const alertsTotal = alertsUnread()
  const feedTab = $('.tabbar a[data-tab="feed"]')
  if (feedTab) {
    let b = feedTab.querySelector('.badge')
    if (!b) { b = document.createElement('span'); b.className = 'badge'; b.dir = 'ltr'; feedTab.appendChild(b) }
    const n = unreadToday()
    const activeTab = route.name === 'feed' || route.name === 'today' || route.name === 'job'
    b.hidden = n === 0 || activeTab || alertsTotal > 0
    b.textContent = n > 99 ? '99+' : String(n)
  }
  const savedBadge = $('#savedBadge')
  if (savedBadge) {
    const ids = store.get('saved', []) || []
    const n = state.jobs.length ? ids.filter((id) => state.jobs.some((j) => j.id === id)).length : ids.length
    savedBadge.hidden = n === 0 || route.name === 'saved'
    savedBadge.dir = 'ltr'
    savedBadge.textContent = n > 99 ? '99+' : String(n)
  }
  const badge = $('#alertsBadge')
  if (!badge) return
  badge.hidden = alertsTotal === 0 || route.name === 'alerts'
  badge.dir = 'ltr'
  badge.textContent = alertsTotal > 99 ? '99+' : String(alertsTotal)
}

function render() {
  clearToast()
  setActiveNav()
  // التجربة ٢٤ ساعة، وبعدها التطبيق مقفول لحد ما يتفعّل بكود.
  if (LIC() && LIC().state.ready && LIC().locked()) {
    const tb0 = document.getElementById('trialBar'); if (tb0) tb0.remove()
    app.innerHTML = ''
    renderPro()
    return
  }
  // شريط التجربة مش فوق الصفحة: بيتحط بعد النتايج، وبيظهر بس بعد أول بحث.
  const tb = document.getElementById('trialBar')
  if (tb) tb.remove()
  try { return renderRoute() } catch (e) {
    // أي خطأ في صفحة: شاشة مفهومة بدل صفحة فاضية أو صفحة قديمة واقفة
    app.innerHTML = `<div class="empty"><div class="big">!</div><h3>${T('حصلت مشكلة في الصفحة دي', 'Something went wrong on this page')}</h3><p class="tiny muted">${esc(e && e.message ? e.message : '')}</p><button class="btn" id="errReload">${T('جرّب تاني', 'Try again')}</button></div>`
    const b = $('#errReload')
    if (b) b.onclick = () => { location.hash = '#/'; location.reload() }
    return
  }
}

function renderRoute() {
  const p = profile()
  if (route.name === 'feed') return renderFeed(p)
  if (route.name === 'job') return renderJob()
  if (route.name === 'alerts') return renderAlerts()
  if (route.name === 'cv') return renderCV()
  if (route.name === 'saved') return renderSaved()
  if (route.name === 'apps') return renderApps()
  if (route.name === 'today') return renderToday()
  if (route.name === 'order') return renderOrderPage()
  if (route.name === 'my-order') return renderMyOrder()
  if (route.name === 'companies') return renderCompanies()
  if (route.name === 'pricing') return renderPricing()
  if (route.name === 'post-job') return renderPostJob()
  if (route.name === 'posting-terms') return renderPostingTerms()
  if (route.name === 'service') return renderServiceOffer()
  if (route.name === 'demo') return route.param === 'board' ? renderDemoBoard() : renderDemo()
  if (route.name === 'about') return renderAbout()
  if (route.name === 'setup') return renderSetup()
  if (route.name === 'pro') return renderPro()
  location.hash = '#/'
}

/* ---- onboarding ---- */
function renderSetup() {
  const p = profile() || { profession: '', category: 'all', scope: 'eg' }
  app.innerHTML = `
    <section class="card">
      <h1 style="font-size:20px;margin-bottom:6px">${T('وظايف مصر والخليج — من غير لف ودوران', 'Jobs in Egypt and the Gulf — no runaround')}</h1>
      <p class="muted small" style="margin-top:0">${T('اكتب شغلتك مرة واحدة، وإحنا نجيب لك الجديد كل يوم، ونعمل سيرتك الذاتية.', 'Type your job once. We bring you the new ones every day, and build your CV.')}</p>
      <div class="field">
        <span>إيه شغلتك أو تخصصك؟</span>
        <input type="text" id="setupProf" placeholder="مثال: مطور ويب، محاسب، مصمم جرافيك" value="${esc(p.profession)}">
        <div class="chips chips-wrap" style="margin-top:8px">
          ${PROFESSION_SUGGESTIONS.map((s) => `<button class="chip" data-prof="${esc(s)}">${esc(T(s, PROFESSION_EN[s] || s))}</button>`).join('')}
        </div>
      </div>
      <div class="field">
        <span>مجالك</span>
        <div class="chips" id="setupCats">
          ${CATEGORIES.map((c) => `<button class="chip ${(p.category || 'all') === c.id ? 'on' : ''}" data-cat="${c.id}">${c.label}</button>`).join('')}
        </div>
      </div>
      <div class="field">
        <span>بتدوّر فين؟</span>
        <div class="chips" id="setupScopes">
          ${SCOPES.map((s) => `<button class="chip ${p.scope === s.id ? 'on' : ''}" data-scope="${s.id}">${s.label}</button>`).join('')}
        </div>
      </div>
      <button class="btn block" id="setupSave">ابدأ البحث</button>
      <p class="tiny muted" style="margin-bottom:0">${T('٢٤ ساعة ببلاش · من غير حساب · بياناتك على جهازك', '24 hours free · No account · Your data stays on your device')}</p>
      ${isStandalone() ? '' : `<div class="installmini">
        <div class="im-t">${T('خُد شغلانة على شاشتك', 'Put Shoghlana on your home screen')}</div>
        <div class="im-s">${isIOS ? T('سفاري ← مشاركة ← إضافة إلى الشاشة الرئيسية', 'Safari → Share → Add to Home Screen') : T('دوسة واحدة وتفتح زي أي تطبيق — من غير متجر', 'One tap and it opens like an app — no store needed')}</div>
        <button class="btn secondary block" id="installMiniBtn">${T('أضف للشاشة', 'Add to home screen')}</button>
      </div>`}
    </section>`

  let sel = { profession: p.profession, category: p.category, scope: p.scope }
  $$('[data-prof]').forEach((b) => b.onclick = () => { $('#setupProf').value = b.dataset.prof; sel.profession = b.dataset.prof })
  $$('#setupCats .chip').forEach((b) => b.onclick = () => {
    $$('#setupCats .chip').forEach((x) => x.classList.remove('on')); b.classList.add('on'); sel.category = b.dataset.cat
  })
  $$('#setupScopes .chip').forEach((b) => b.onclick = () => {
    $$('#setupScopes .chip').forEach((x) => x.classList.remove('on')); b.classList.add('on'); sel.scope = b.dataset.scope
  })
  $('#setupProf').oninput = (e) => { sel.profession = e.target.value }
  const imb = $('#installMiniBtn')
  if (imb) imb.onclick = () => installAction()
  $('#setupSave').onclick = () => {
    const prof = (sel.profession || '').trim()
    if (!prof) { toast('اكتب شغلتك الأول'); return }
    store.set('profile', { profession: prof, category: sel.category, scope: sel.scope, createdAt: Date.now() })
    // الحالة اللي البحث بيقراها لازم تتكتب هنا، مش بعد reload
    // والمهنة بتتكتب في خانة البحث عشان يشوفها ويعدّلها
    state.query = prof
    state.category = sel.category || 'all'
    state.scope = sel.scope || 'eg'
    state.limit = 20
    state.selected.clear()
    state.alertForm = false
    const needSnapshot = !state.snapshotAt
    state.loading = needSnapshot
    if (location.hash === '#/') render()
    else location.hash = '#/'
    if (needSnapshot) {
      loadSnapshot()
        .catch((e) => { state.error = e.message })
        .finally(() => { state.loading = false; render() })
    }
  }
}

/* ---- Careerjet JobBox: وظايف أكتر من برّه ---- */
const CJ_WIDGET = 'https://widget.careerjet.net/job-box/8ac188405fee071c5e8ad5a093b36491'
const CJ_SCRIPT = 'https://static.careerjet.org/js/all_widget_job_box_3rd_party.min.js'
// الودجت بتاعهم بياخد اسم البلد بالإنجليزي؛ «Remote» عنده معناها مدينة أمريكية فمش بنبعتها
// Careerjet فهرسه في مصر بالإنجليزي — «سواق» بترجع صفر، لكن «driver» بترجع ٢٠ وظيفة مصرية.
// بنترجم كلمة البحث قبل ما نبعت الودجت، عشان الوظايف اللي زي السواقين والعمالة تظهر.
const CJ_TERMS = [
  [/سواق|سائق|سواقين/g, 'driver'],
  [/عمال|عامل|عمالة/g, 'worker'],
  [/أمن|امن|حراسة|حارس/g, 'security'],
  [/ويتر|نادل|جرسون/g, 'waiter'],
  [/شيف|طباخ|طاهي/g, 'chef'],
  [/كاشير/g, 'cashier'],
  [/مندوب|مندوبين/g, 'sales representative'],
  [/تنظيف|عامل نظافة/g, 'cleaner'],
  [/مخزن|أمين مخزن/g, 'storekeeper'],
  [/نجار/g, 'carpenter'],
  [/سباك/g, 'plumber'],
  [/كهربائي/g, 'electrician'],
  [/ممرض|تمريض/g, 'nurse'],
  [/محاسب/g, 'accountant'],
  [/مهندس/g, 'engineer'],
  [/مطور|مبرمج/g, 'developer'],
  [/مصمم/g, 'designer'],
  [/سكرتير|سكرتارية/g, 'secretary'],
  [/تسويق/g, 'marketing'],
  [/مبيعات/g, 'sales'],
  [/موارد بشرية/g, 'human resources'],
  [/معلم|مدرس/g, 'teacher'],
  [/صيدلي|صيدلة/g, 'pharmacist'],
  [/طبيب/g, 'doctor'],
  [/حداد/g, 'fitter'],
  [/ميكانيكي/g, 'mechanic'],
  [/خباز/g, 'baker'],
  [/غفير/g, 'guard'],
  [/موظف استقبال|استقبال/g, 'receptionist'],
  [/بائع|بياع/g, 'sales assistant'],
  [/سباك/g, 'plumber'],
]
// استثناءات قصيرة عمدًا: كل كلمة زيادة بتطوّل عنوان الودجت وتحوّله سطرين.
// -manager لوحدها بتشيل «Driver, Manager» في PwC وكل الوظايف الإدارية المشابهة.
const CJ_EXCLUDE = ['manager', 'director', 'head']
function cjQuery(q) {
  let out = String(q || '')
  for (const [re, en] of CJ_TERMS) out = out.replace(re, en)
  out = out.replace(/\s+/g, ' ').trim()
  if (!out) return out
  // Careerjet بيفهم «-كلمة» كاستثناء. من غيرها «driver» بتجيب «Driver, Manager» في PwC.
  const words = out.toLowerCase().split(' ')
  const ex = CJ_EXCLUDE.filter((w) => !words.includes(w)).map((w) => '-' + w)
  return (out + ' ' + ex.join(' ')).trim()
}

function cjLocationFor(scope) {
  if (scope === 'eg' || scope === 'mena' || scope === 'all' || !scope) return 'Egypt'
  if (scope === 'gulf') return 'Saudi Arabia'
  return null
}
const cjState = { key: '' }
function mountCareerjet(el, search, location) {
  const key = location + '|' + search
  if (cjState.key === key && el.querySelector('iframe')) return
  cjState.key = key
  el.innerHTML = ''
  const box = document.createElement('div')
  box.className = 'cj-job-box'
  box.setAttribute('data-url', CJ_WIDGET)
  box.setAttribute('data-search', search || '')
  box.setAttribute('data-location', location || '')
  el.appendChild(box)
  const old = document.getElementById('cj-loader')
  if (old) old.remove()
  const js = document.createElement('script')
  js.id = 'cj-loader'
  js.async = true
  js.src = CJ_SCRIPT + '?t=' + Date.now()
  js.onerror = () => { const sec = el.closest('.cj-more'); if (sec) sec.hidden = true }
  document.body.appendChild(js)
  // لو الودجت مرجعتش ولا وظيفة، بنشيل القسم بدل ما يبان فاضي
  setTimeout(() => {
    const frame = el.querySelector('iframe')
    const h = frame ? parseInt(frame.style.height || '0', 10) : 0
    if (!frame || h < 120) { const sec = el.closest('.cj-more'); if (sec) sec.hidden = true }
  }, 7000)
}
function cjSectionHTML(v) {
  const loc = cjLocationFor(state.scope)
  // نتايجنا الأول دايمًا. الودجت بس لو نتايجنا أقل من ٥، وتحتها بعنوان واضح.
  if (!loc || !v.effQuery || v.jobs.length >= 5) return ''
  return `<section class="card cj-more" id="cjMore">
      <div class="cj-head">
        <span class="cj-title">${T('وظايف أكتر', 'More jobs')}</span>
        <span class="cj-src">${T('من Careerjet', 'from Careerjet')}</span>
      </div>
      <div class="cj-box" id="cjBox"></div>
      <p class="cj-note">${T('القايمة دي من Careerjet — ساعات نفس الوظيفة بتظهر أكتر من مرة عندهم.', 'This list comes from Careerjet — the same job sometimes appears more than once there.')}</p>
    </section>`
}

/* ---- feed ---- */
/* v7.4 — البحث: خانة الإدخال بتتعمل مرة واحدة ومابتتفكش وهي بيكتب.
   الفلترة بتعيد رسم الشريط والشرائح والقائمة وذيولها بس، فالإنبت بيفضل هو هو:
   الفوكس والكيبورد والمؤشر في آخر الكلمة. */
function feedView(p) {
  // المهنة اللي اختارها في البداية بتفلتر، إلا لو هو كتب بحث بنفسه
  const effQuery = state.query || (p.profession || '').trim()
  // لما بيكتب بحث، كلمة البحث هي اللي تحدد النتايج — تصنيف البروفايل مايضيّقهاش
  const cat = state.query && !state.catPicked ? 'all' : state.category
  let list = scoredJobs({ query: effQuery, category: cat })
  let widened = null
  const strongCount = (arr) => arr.filter((x) => x.s >= 2).length
  // أقل من ٥ نتايج قوية؟ نوسّع لوحدنا بالتدريج
  if (effQuery && strongCount(list) < 5 && state.scope !== 'all' && !state.noWiden) {
    // التوسيع بالتدريج: مصر → الخليج → عربي → عن بعد → الكل.
    // قبل كده كان بيقفز للكل فجأة، فبحث «سواق» في مصر كان بيرجّع وظايف من دبي وأمريكا.
    const LADDER = {
      eg: ['gulf', 'mena', 'remote', 'all'],
      gulf: ['mena', 'remote', 'all'],
      mena: ['gulf', 'remote', 'all'],
      remote: ['all'],
      uk: ['eu', 'remote', 'all'],
      eu: ['uk', 'remote', 'all'],
      us: ['ca', 'remote', 'all'],
      ca: ['us', 'remote', 'all'],
      asia: ['remote', 'all'],
    }
    for (const sc of (LADDER[state.scope] || ['all'])) {
      const wider = scoredJobs({ query: effQuery, category: cat, scope: sc })
      if (wider.length > list.length) {
        widened = { from: state.scope, own: list.length, to: sc }
        list = wider
        // وقف عند أول درجة فيها نتايج معقولة — مانوسّعش لحد «كل الدول» بلا داعي
        if (strongCount(list) >= 5 || list.length >= 3) break
      }
    }
  }
  // لسه أقل من ٥ مطابقات في العنوان؟ نضيف المطابقات الأضعف بالتدريج ونقول إنها قريبة
  const strong = list.filter((x) => x.s >= 3)
  const mid = list.filter((x) => x.s === 2)
  const weak = list.filter((x) => x.s < 2)
  let picked = effQuery ? strong : list
  if (effQuery && strong.length < 5) {
    const extraMid = mid.slice(0, 20)
    if (extraMid.length) picked = strong.concat(extraMid)
    // ممنوع نكمّل الصف بمطابقات ضعيفة: «سواق» جابت مدير تسويق مرة.
    // لو النتايج قليلة، الأسلم نقول قليلة بدل ما نحطّ وظيفة غلط.
  }
  // «أقرب نتايج» تظهر بس لما مفيش ولا نتيجة مطابقة في العنوان
  const useWeak = !!(effQuery && picked.length && picked.every((x) => x.s <= 1))
  const jobs = picked.map((x) => x.j)
  const filtering = !!(state.query || state.category !== 'all' || state.scope !== p.scope || widened)
  const activeChip = cat !== 'all' ? catLabel(CATEGORIES.find((c) => c.id === cat)) : ''
  return { p, effQuery, jobs, gulfHidden: 0, filtering, activeChip, widened, weak: useWeak, shown: jobs.slice(0, state.limit), newCount: jobs.filter(isNew).length }
}

function feedTopHTML(v) {
  if (!v.filtering) return `<section class="card" style="display:flex;gap:12px;align-items:center;justify-content:space-between">
      <div style="min-width:0">
        <div class="pf-title">${esc(v.p.profession)}</div>
        <div class="pf-sub">في ${esc(scopeName(v.p.scope))}</div>
      </div>
      <a class="btn secondary" href="#/setup">تغيير</a>
    </section>`
  const notes = []
  if (v.widened) {
    const toTxt = v.widened.to === 'all' ? T('لكل الدول', 'all countries') : esc(scopeName(v.widened.to))
    const fromTxt = esc(scopeName(v.widened.from))
    const qTxt = state.query ? `«${esc(state.query)}» ` : ''
    notes.push(`<div class="widen">
      <div class="wd-t">${v.widened.own ? T(`مفيش نتايج كافية لـ${qTxt}في ${fromTxt}`, `Not enough results for ${qTxt}in ${fromTxt}`) : T(`مفيش وظايف لـ${qTxt}في ${fromTxt} النهاردة`, `No jobs for ${qTxt}in ${fromTxt} today`)}</div>
      <div class="wd-s">${T(`اللي تحت دي وظايف من ${toTxt} — مش من ${fromTxt}.`, `The jobs below are from ${toTxt} — not ${fromTxt}.`)}</div>
      <div class="wd-acts">
        <button class="btn secondary sm" id="undoWiden">${T(`رجّعني لـ ${fromTxt}`, `Back to ${fromTxt}`)}</button>
      </div>
      ${suggestHTML()}
      <div class="wd-daily">${T('الوظايف بتتحدّث كل يوم — ارجع بكره تلاقي جديد.', 'Jobs update every day — come back tomorrow for new ones.')}</div>
    </div>`)
  }
  if (v.weak) notes.push(`<div class="fs-note">مفيش وظيفة مطابقة بالظبط، دي أقرب نتايج.</div>`)
  return `${notes.join('')}<div class="filterstrip">
      <span class="fs-txt">${[
        state.query ? `<span>«${esc(state.query)}»</span>` : '',
        v.activeChip ? `<span>${esc(v.activeChip)}</span>` : '',
        `<span>${esc(scopeName(v.widened ? v.widened.to : state.scope))}</span>`,
        `<span class="fs-n">${jobsLabel(v.jobs.length)}</span>`,
      ].filter(Boolean).join(' <i class="fs-dot">·</i> ')}</span>
      <button class="linkbtn" id="clearFilters">مسح</button>
    </div>`
}

function feedChipsHTML(v) {
  return `<div class="chips" id="catChips">
      ${CATEGORIES.map((c) => `<button class="chip ${state.category === c.id ? 'on' : ''}" data-cat="${c.id}">${esc(catLabel(c))}</button>`).join('')}
    </div>
    <div class="segmented" id="scopeChips">
      ${SCOPES.map((s2) => `<button class="${(v && v.widened ? v.widened.to : state.scope) === s2.id ? 'on' : ''}" data-scope="${s2.id}">${esc(scopeLabel(s2))}</button>`).join('')}
    </div>
    <div class="datewin" id="dateWin">
      <button class="${state.dateWindow !== 'all' ? 'on' : ''}" data-win="30">${T('آخر ٣٠ يوم', 'Last 30 days')}</button>
      <button class="${state.dateWindow === 'all' ? 'on' : ''}" data-win="all">${T('كل التواريخ', 'All dates')}</button>
    </div>
    ${(() => { const n = alertsUnread(); if (!n) return ''; return `<a class="alertbanner" href="#/alerts"><span class="ab-dot"></span>${T(`${n} وظيفة جديدة في تنبيهاتك`, `${n} new jobs in your alerts`)} <span class="ab-go">${T('شوفها', 'See them')}</span></a>` })()}
    <div class="section-title">
      <span class="counts">${state.loading ? T('بنحمّل الوظائف…', 'Loading jobs…') : `${jobsLabel(v.jobs.length)} ${T('في', 'in')} ${esc(scopeName(v.widened ? v.widened.to : state.scope))}${v.newCount ? ` <span class="newchip">${v.newCount} ${T('جديدة', 'new')}</span>` : ''} · <span class="upd">${T('بيتحدّث كل يوم', 'updates daily')}</span>`}</span>
      <span class="title-actions">
        ${v.shown.length ? `<button class="linkbtn" id="selAll">علّم على الكل</button>` : ''}
      </span>
    </div>
    ${!state.loading ? `<div class="todayline">${(function(){
      const tn = todayJobs().length
      if (tn) return `${jobsLabel(tn)} ${T('نزلت النهاردة', 'posted today')} · <a href="#/today">${T('شوفها', 'See them')}</a>`
      const rc = recentJobs(40).length
      if (rc) return `${jobsLabel(rc)} ${T('أحدث وظايف نزلت', 'latest jobs posted')} · <a href="#/today">${T('شوفها', 'See them')}</a>`
      return T('بنحدّث الوظايف كل يوم الصبح', 'We update jobs every morning')
    })()}</div>` : ''}`
}

function feedTailHTML(v) {
  return `${state.selected.size ? `<div class="batchbar">
      <span>${state.selected.size} مختارة</span>
      <button class="btn" id="batchApply">قدّم على المختارين</button>
      <button class="btn secondary" id="batchClear">إلغاء</button>
    </div>` : ''}
    ${!state.loading && !v.jobs.length ? (state.error ? offlineState() : emptyState(v.effQuery)) : ''}
    ${v.jobs.length > state.limit ? `<button class="btn secondary block" id="more" style="margin-top:12px">${T('عرض المزيد', 'Show more')} (${v.jobs.length - state.limit})</button>` : ''}
    ${state.loading ? '' : licenseBanner()}
    ${state.loading ? '' : cjSectionHTML(v)}
    ${promoCard()}
    <p class="tiny muted" style="text-align:center;margin-top:18px">
      ${T('الوظائف متجمّعة من مصادر مجانية معلنة', 'Jobs collected from public free sources')} (Workable · Remotive · Arbeitnow · Jobicy · Remote OK · Himalayas · We Work Remotely)${T(' وكل وظيفة ليها لينك للمصدر الأصلي. آخر تحديث للقائمة: ', ' — every job links to its original source. Last list update: ')}${state.snapshotAt ? new Date(state.snapshotAt).toLocaleDateString(isEn() ? 'en-GB' : 'ar-EG') : '—'}
    </p>`
}

// بيعيد رسم الأجزاء اللي بتتغير بس. الإنبت مش منها، فبيفضل هو هو.
function paintFeed(v) {
  const top = $('#feedTop'), chips = $('#feedChips'), list = $('#list'), tail = $('#feedTail'), wrap = $('#searchWrap')
  if (!top || !chips || !list || !tail) return false
  const qEl = $('#q')
  if (qEl && qEl.value !== state.query) qEl.value = state.query
  if (wrap) wrap.style.margin = v.filtering ? '4px 0 10px' : '14px 0 10px'
  top.innerHTML = feedTopHTML(v)
  chips.innerHTML = feedChipsHTML(v)
  list.innerHTML = state.loading ? skeleton() : `<div class="job-list">${v.shown.map((j) => jobCard(j)).join('')}</div>`
  tail.innerHTML = feedTailHTML(v)
  bindFeed(v)
  const cjEl = $('#cjBox')
  if (cjEl) mountCareerjet(cjEl, cjQuery(v.effQuery), cjLocationFor(state.scope))
  return true
}

function refreshFeed() {
  const p = profile()
  if (!p) return renderSetup()
  if (!paintFeed(feedView(p))) render()
}

// اللي المستخدم كتبه في الخانة بيتطبّق قبل أي فلتر تاني بيدوس عليه
function flushQuery() {
  const qEl = $('#q')
  if (qEl && qEl.value !== state.query) { state.query = qEl.value; state.limit = 20 }
}

function bindFeed(v) {
  $$('#catChips .chip').forEach((b) => b.onclick = () => { flushQuery(); state.category = b.dataset.cat; state.catPicked = true; state.limit = 20; state.noWiden = false; refreshFeed() })
  $$('#scopeChips button').forEach((b) => b.onclick = () => { flushQuery(); state.scope = b.dataset.scope; state.limit = 20; state.noWiden = false; state.selected.clear(); refreshFeed() })
  $$('#dateWin button').forEach((b) => b.onclick = () => { state.dateWindow = b.dataset.win === 'all' ? 'all' : '30'; state.limit = 20; refreshFeed() })
  const more = $('#more')
  if (more) more.onclick = () => { state.limit += 20; refreshFeed() }
  $$('[data-sel]').forEach((b) => b.onclick = (ev) => {
    ev.preventDefault(); ev.stopPropagation()
    const id = b.dataset.sel
    if (state.selected.has(id)) state.selected.delete(id)
    else state.selected.add(id)
    refreshFeed()
  })
  const ba = $('#batchApply')
  if (ba) ba.onclick = () => {
    const jobs = state.jobs.filter((j) => state.selected.has(j.id))
    openBatchSheet(jobs)
  }
  const rl = $('#retryLoad')
  if (rl) rl.onclick = async () => { state.error = null; state.loading = true; refreshFeed(); try { await loadSnapshot() } catch (e) { state.error = e.message } state.loading = false; refreshFeed() }
  const uw = $('#undoWiden')
  if (uw) uw.onclick = () => { state.noWiden = true; refreshFeed() }
  const cf = $('#clearFilters')
  if (cf) cf.onclick = () => { const p = profile(); state.query = ''; state.category = 'all'; state.catPicked = false; state.scope = p ? p.scope : 'eg'; state.limit = 20; state.noWiden = false; state.selected.clear(); refreshFeed() }
  $$('[data-suggest]').forEach((b) => b.onclick = () => {
    store.set('searchedOnce', true)
    state.query = b.dataset.suggest
    state.catPicked = false
    state.noWiden = false
    state.limit = 20
    refreshFeed()
    try { window.scrollTo({ top: 0, behavior: 'smooth' }) } catch (e) {}
  })
  const cq = $('#clearQuery')
  if (cq) cq.onclick = () => { state.query = ''; state.limit = 20; refreshFeed() }
  const rf = $('#resetFilters')
  if (rf) rf.onclick = () => { state.query = ''; state.category = 'all'; state.scope = 'eg'; state.limit = 20; refreshFeed() }
  const sa = $('#selAll')
  if (sa) sa.onclick = () => { v.shown.forEach((j) => state.selected.add(j.id)); refreshFeed() }
  const bc = $('#batchClear')
  if (bc) bc.onclick = () => { state.selected.clear(); refreshFeed() }
  bindPromo()
}

function renderFeed(p) {
  if (!p) return renderSetup()
  const v = feedView(p)
  // لو الفيد مركّب خلاص: نعيد رسم الأجزاء بس ونلمسش خانة البحث
  if (paintFeed(v)) return
  app.innerHTML = `
    <button class="btn block order-cta" id="orderBtn">اطلب خدمة — تصميم أو موقع أو ريل</button>
    <a class="btn secondary block" href="#/pricing" style="margin:0 0 10px">${T('عندك وظيفة؟ انشرها للباحثين', 'Hiring? Post the job for job seekers')}</a>
    <div id="feedTop"></div>
    <div class="search" id="searchWrap" style="margin:14px 0 10px">
      <span class="s-ico"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></span>
      <input type="text" id="q" placeholder="اكتب مهنة أو كلمة" value="${esc(state.query)}" autocomplete="off" autocorrect="off" spellcheck="false">
    </div>
    <div id="feedChips"></div>
    <div id="list"></div>
    <div id="feedTail"></div>`
  const q = $('#q')
  let t = 0
  const run = () => { clearTimeout(t); store.set('searchedOnce', true); state.query = q.value; state.catPicked = false; state.noWiden = false; state.limit = 20; refreshFeed() }
  // 250 مللي بعد آخر حرف: الكتابة نفسها مش مستنية حاجة
  q.oninput = () => { clearTimeout(t); t = setTimeout(run, 250) }
  q.onkeydown = (e) => { if (e.key === 'Enter') run() }
  const ob = $('#orderBtn')
  if (ob) ob.onclick = () => openOrderSheet()
  paintFeed(v)
}

function skeleton() {
  return `<div class="list-card">${Array.from({ length: 6 }).map(() => `
    <div class="sk-row">
      <div class="sk" style="width:34px;height:34px;border-radius:9px;flex:0 0 34px"></div>
      <div style="flex:1;min-width:0">
        <div class="sk sk-line w70"></div>
        <div class="sk sk-line w40" style="height:9px;margin-top:7px"></div>
        <div class="sk" style="width:72px;height:16px;border-radius:6px;margin-top:9px"></div>
      </div>
    </div>`).join('')}</div>`
}

function offlineState() {
  return `<div class="empty">
    <div class="big"><svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M2 8.5a15 15 0 0120 0"/><path d="M5 12a10 10 0 0114 0"/><path d="M8.5 15.5a5 5 0 017 0"/><path d="M12 19h.01"/></svg></div>
    <h3>مش عارف أوصل للنت</h3>
    <p>آخر وظائف عندنا محفوظة، هتفتح عادي.</p>
    <button class="btn secondary" id="retryLoad">جرّب تاني</button>
  </div>`
}

function emptyState(activeQuery) {
  const q = state.query || ''
  if (!q && activeQuery) {
    return `<div class="empty">
      <div class="big"><svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/><path d="M8.5 11h5"/></svg></div>
      <h3>مفيش وظائف لـ«${esc(activeQuery)}» بالفلتر ده</h3>
      <p>جرّب مجال أوسع، أو غيّر المكان.</p>
      <button class="btn secondary" id="resetFilters">شيل الفلاتر</button>
    </div>`
  }
  if (q) {
    return `<div class="empty">
      <div class="big"><svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/><path d="M8.5 11h5"/></svg></div>
      <h3>${T(`مفيش وظايف «${esc(q)}» في ${esc(scopeName(state.scope))} النهاردة`, `No «${esc(q)}» jobs in ${esc(scopeName(state.scope))} today`)}</h3>
      <p>${T('جرّب كلمة تانية من الشغل اللي بتدوّر عليه — دي كلمات بتجيب نتايج أكتر:', 'Try another word for the same work — these bring more results:')}</p>
      ${suggestHTML()}
      <p class="empty-daily">${T('الوظايف بتتحدّث كل يوم — ارجع بكره تلاقي جديد.', 'Jobs update every day — come back tomorrow for new ones.')}</p>
      <button class="btn secondary" id="clearQuery">${T('امسح البحث', 'Clear search')}</button>
    </div>`
  }
  return `<div class="empty">
    <div class="big"><svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/><path d="M8.5 11h5"/></svg></div>
    <h3>مفيش وظائف بالفلتر ده</h3>
    <p>جرّب مجال تاني، أو وسّع البلد.</p>
    <button class="btn secondary" id="resetFilters">شيل الفلاتر</button>
  </div>`
}

function suggestHTML() {
  const words = SUGGEST_WORDS.filter((w) => w !== state.query)
  return `<div class="chips sugg chips-wrap">${words.map((w) => `<button class="chip" data-suggest="${esc(w)}">${esc(T(w, SUGGEST_EN[w] || PROFESSION_EN[w] || w))}</button>`).join('')}</div>`
}

function shortLoc(loc) {
  const s2 = String(loc || '').trim()
  if (!s2) return 'عن بعد'
  const first = cityLabel(s2.split(',')[0].trim())
  return first.length > 22 ? first.slice(0, 22) + '…' : first
}

const TAG_AR = {
  'sales': 'مبيعات', 'commercial': 'تجاري', 'executive sector': 'إدارة عليا', 'executive': 'إدارة عليا',
  'marketing': 'تسويق', 'engineering': 'هندسة', 'finance': 'مالية', 'accounting': 'محاسبة',
  'human resources': 'موارد بشرية', 'hr': 'موارد بشرية', 'operations': 'تشغيل', 'design': 'تصميم',
  'product': 'منتج', 'customer service': 'خدمة عملاء', 'customer support': 'دعم عملاء',
  'construction': 'مقاولات', 'healthcare': 'صحة', 'education': 'تعليم', 'legal': 'قانوني',
  'logistics': 'لوجستيات', 'real estate': 'عقارات', 'hospitality': 'ضيافة', 'retail': 'تجزئة',
  'administrative': 'إداري', 'admin': 'إداري', 'supply chain': 'سلاسل إمداد', 'procurement': 'مشتريات',
  'business development': 'تطوير أعمال', 'project management': 'إدارة مشاريع', 'quality assurance': 'جودة',
  'information technology': 'تقنية معلومات', 'data': 'بيانات', 'analytics': 'تحليل بيانات',
  'consulting': 'استشارات', 'manufacturing': 'تصنيع', 'oil and gas': 'بترول وغاز', 'banking': 'بنوك',
}

function prettyTags(job) {
  const out = []
  for (const raw of job.tags || []) {
    let t = String(raw).replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
    if (!t || t.length > 22) continue
    const ar = TAG_AR[t.toLowerCase()]
    if (ar) t = ar
    else if (/[A-Za-z]/.test(t)) continue // مفيش مقابل عربي؟ منعرضهوش كشيب
    if (out.some((x) => x.toLowerCase() === t.toLowerCase())) continue
    out.push(t)
    if (out.length === 2) break
  }
  if (!out.length) {
    const c = CATEGORIES.find((x) => x.id === job.category)
    if (c && c.id !== 'all' && c.id !== 'other') out.push(c.label)
  }
  return out
}

function hashName(name) {
  let h = 0
  for (const ch of String(name || '?')) h = (h * 31 + ch.codePointAt(0)) >>> 0
  return h
}

// full 0-360 hue, fixed saturation/lightness so every tile looks designed
function logoColor(name) {
  const h = hashName(name)
  const hue = h % 360
  const light = 38 + (Math.floor(h / 360) % 3) * 4 // 38 / 42 / 46
  return `hsl(${hue} 58% ${light}%)`
}

function isLatin(s) {
  const t = String(s || '')
  const lat = (t.match(/[A-Za-z]/g) || []).length
  const ar = (t.match(/[\u0600-\u06FF]/g) || []).length
  return lat > ar
}
function dattr(s) { return isLatin(s) ? ' dir="ltr"' : ' dir="rtl"' }

// كل المسميات اللي إحنا بنولّدها بتتكتب عربي، والقamus بيترجمها للإنجليزي،
// فيبقى فيه مفردات واحدة لكل لغة في الواجهة كلها.
function seniorityOf(title) {
  const t = String(title || '').toLowerCase()
  if (/intern|trainee|graduate/.test(t)) return 'تدريب'
  if (/head of|director|vp\b|chief|officer/.test(t)) return 'إدارة عليا'
  if (/lead|principal|staff/.test(t)) return 'قائد فريق'
  if (/senior|sr\.?\b/.test(t)) return 'خبرة'
  if (/junior|jr\.?\b|entry/.test(t)) return 'مبتدئ'
  return ''
}

function jobTypeOf(job) {
  const t = (job.tags || []).join(' ').toLowerCase()
  if (/full[\s-]?time/.test(t)) return 'دوام كامل'
  if (/part[\s-]?time/.test(t)) return 'دوام جزئي'
  if (/intern|trainee/.test(t)) return 'تدريب'
  if (/contract/.test(t)) return 'عقد'
  if (/temporary/.test(t)) return 'مؤقت'
  if (/freelance/.test(t)) return 'عمل حر'
  return ''
}

const CITY_AR = {
  cairo: 'القاهرة', giza: 'الجيزة', alexandria: 'الإسكندرية', hurghada: 'الغردقة', luxor: 'الأقصر',
  'sharm el sheikh': 'شرم الشيخ', mansoura: 'المنصورة', tanta: 'طنطا', aswan: 'أسوان', 'port said': 'بورسعيد',
  suez: 'السويس', ismailia: 'الإسماعيلية', riyadh: 'الرياض', jeddah: 'جدة', dammam: 'الدمام',
  dubai: 'دبي', 'abu dhabi': 'أبوظبي', sharjah: 'الشارقة', doha: 'الدوحة', kuwait: 'الكويت',
  amman: 'عمّان', beirut: 'بيروت', 'sadat city': 'مدينة السادات', '6th of october': 'السادس من أكتوبر',
}
function cityLabel(name) {
  const s2 = String(name || '').trim()
  if (!s2) return s2
  const hit = CITY_AR[s2.toLowerCase()]
  return hit || s2
}

function workModeOf(job) {
  const tags = (job.tags || []).join(' ').toLowerCase()
  if (job.remote || /remote|work from home/.test(tags)) return 'عن بعد'
  if (/hybrid/.test(tags)) return 'هايبرد'
  if (/on-?site|in-?office/.test(tags)) return 'من المكتب'
  return ''
}

const ICO = {
  pin: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-5.6 7-11a7 7 0 10-14 0c0 5.4 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>',
  desk: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 12h18"/></svg>',
  level: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V9M10 19V5M16 19v-6M22 19H2"/></svg>',
  cash: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/></svg>',
  mail: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M3 6.5l9 6 9-6"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 1.8"/></svg>',
  tag: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 12.3l-8.3 8.3a2 2 0 01-2.8 0L3 14.1V3h11.1l6.5 6.5a2 2 0 010 2.8z"/><circle cx="7.8" cy="7.8" r="1.3"/></svg>',
}

function cleanSummary(desc) {
  let t = String(desc || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u2022\u00b7|]+/g, ' ')
    .replace(/^[\s\-–—:,.]+/, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!t) return ''
  if (t.length <= 84) return t
  const ELL = '…'
  const cut = t.slice(0, 84)
  const sp = cut.lastIndexOf(' ')
  return (sp > 52 ? cut.slice(0, sp) : cut).replace(/[,;:\-–—]+$/, '') + '…'
}

function cleanTitle(t) {
  return String(t || '').replace(/^\s*\d{2,6}\s*[|•\-–—:]\s*/, '').trim()
}

function fmtSeenDay(iso) {
  try { return new Date(iso + 'T00:00:00').toLocaleDateString(isEn() ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'long' }) } catch (e) { return iso }
}
// مرجع زمني صادق لكل وظيفة: تاريخ النشر لو منشور، وإلا أول ما شفناها، وإلا نقول صريح إنه مش معلن.
function whenFact(job) {
  if (job.publishedAt) {
    const raw = timeAgo(job.publishedAt)
    const age = Math.floor((Date.now() - new Date(job.publishedAt).getTime()) / 86400000)
    return raw && age >= 180 ? T(`اتنشرت ${raw}`, `posted ${raw}`) : raw
  }
  if (job.firstSeenAt) return T(`أُضيفت للشغلانة: ${fmtSeenDay(job.firstSeenAt)}`, `Added to Shoghlana: ${fmtSeenDay(job.firstSeenAt)}`)
  return T('تاريخ النشر غير معلن', 'Publish date not stated')
}
function jobCard(job, hideWhen) {
  const picked = state.selected.has(job.id)
  const company = (job.company || job.sourceName || '?').trim()
  const initial = company.charAt(0).toUpperCase()
  const mode = workModeOf(job)
  const level = seniorityOf(job.title)
  // كارت من غير تاريخ نشر لازم يبقى ليه مرجع زمني — أول ما شفناها أو تصريح بأنه مش معلن.
  const ago = hideWhen ? '' : whenFact(job)
  const facts = []
  // إعلان مدفوع: الشارة لازم تبان قبل أي حاجة، عشان الباحث يعرف إن ده إعلان من شركة دافعة.
  if (job.paid) facts.push(`<span class="jc-fact jc-fact--paid">${T('إعلان مدفوع', 'Paid listing')}</span>`)
  if (job.location) facts.push(`<span class="jc-fact">${ICO.pin}${esc(shortLoc(job.location))}</span>`)
  if (mode) facts.push(`<span class="jc-fact">${ICO.desk}${esc(mode)}</span>`)
  if (level) facts.push(`<span class="jc-fact">${ICO.level}${esc(level)}</span>`)
  if (job.salary) facts.push(`<span class="jc-fact">${ICO.cash}${esc(job.salary)}</span>`)
  if ((job.emails || []).length) facts.push(`<span class="jc-fact jc-fact--ok">${ICO.mail}إيميل التقديم منشور</span>`)
  if (job.openAdvert) facts.push(`<span class="jc-fact jc-fact--site">${T('إعلان مفتوح على موقع الشركة', 'Open advert on the company site')}</span>`)
  const catRow = CATEGORIES.find((c) => c.id === job.category)
  const tags = (catRow && catRow.id !== 'all' && catRow.id !== 'other') ? [catRow.label] : []
  const summary = cleanSummary(job.description)
  return `<a class="row job-card ${picked ? 'picked' : ''}" href="#/job/${encodeURIComponent(job.id)}">
    <div class="jc-top">
      <button class="sel ${picked ? 'on' : ''}" data-sel="${esc(job.id)}" role="checkbox" aria-checked="${picked}" aria-label="اختار الوظيفة"><span class="sel-box">${picked ? '✓' : ''}</span></button>
      <span class="jc-logo" style="background:${logoColor(company)}">${esc(initial)}</span>
      <div class="jc-head">
        <h3 class="jc-title"${dattr(cleanTitle(job.title))}>${esc(cleanTitle(job.title))}</h3>
        <div class="jc-co"${dattr(company)}>${esc(company)}</div>
      </div>
    </div>
    ${summary ? `<p class="jc-sum" dir="auto">${esc(summary)}</p>` : ''}
    ${(facts.length || ago) ? `<div class="jc-facts">${facts.slice(0, 3).join('')}${ago ? `<span class="jc-fact jc-fact--when">${ICO.clock}${ago}</span>` : ''}</div>` : ''}
    <div class="jc-foot">
      <div class="jc-tags">${isNew(job) ? '<span class="tag new">جديدة</span>' : ''}${tags.slice(0, 2).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
      <span class="jc-cta">قدّم</span>
    </div>
  </a>`
}

/* ---- job detail ---- */
function descHtml(t) {
  const raw = String(t || '').replace(/\r/g, '').trim()
  const blocks = raw.split(/\n+/).map((b) => b.replace(/^[\s\u2022\-\u2013*]+/, '').trim()).filter(Boolean)
  if (!blocks.length) return '<p dir="rtl">مفيش وصف منشور. افتح الإعلان الأصلي.</p>'
  return blocks.map((b) => `<p${dattr(b)}>${esc(b)}</p>`).join('')
}

function renderJob() {
  const job = state.jobs.find((j) => j.id === route.param)
  if (!job && !state.jobs.length) {
    // لينك مشترك اتفتح على متصفح جديد: بنجيب الوظايف الأول، مش بنقول «مش موجودة».
    app.innerHTML = `<div class="empty"><div class="big">…</div><p>${T('بنجيب الوظيفة…', 'Loading the job…')}</p></div>`
    if (!state.loading) {
      state.loading = true
      loadSnapshot().catch(() => {}).then(() => { state.loading = false; render() })
    }
    return
  }
  if (!job) {
    app.innerHTML = `<div class="empty"><div class="big"><svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 015 1c0 1.7-2.5 2-2.5 3.5"/><path d="M12 17.5h.01"/></svg></div><p>الوظيفة مش موجودة. يمكن اتشالت من المصدر.</p><a class="btn" href="#/">رجوع للوظائف</a></div>`
    return
  }
  const saved = store.get('saved', [])
  const isSaved = saved.includes(job.id)
  if (!job.description) {
    // بنرسم فورًا وبعدين الوصف يوصل — من غير ما الشاشة تستنى
    loadDesc(job).then((d) => {
      if (!d) return
      const el = $('#desc')
      if (el) el.innerHTML = descHtml(job.description)
    })
  }
  app.innerHTML = `
    <a class="btn ghost" href="#/">→ رجوع للوظائف</a>
    <section class="card detail">
      <div class="jd-head">
        <span class="jc-logo" style="background:${logoColor(job.company || job.sourceName || '?')}">${esc(((job.company || job.sourceName || '?').trim().charAt(0)).toUpperCase())}</span>
        <div class="jd-head-b">
          <h1${dattr(job.title)}>${esc(job.title)}</h1>
          <div class="muted small"${dattr(job.company || job.sourceName || '')}>${esc(job.company || job.sourceName || '')}</div>
        </div>
      </div>
      <div class="jc-facts">
        ${job.paid ? `<span class="jc-fact jc-fact--paid">${T('إعلان مدفوع', 'Paid listing')}</span>` : ''}
        <span class="jc-fact">${ICO.pin}${esc(shortLoc(job.location || 'عن بعد'))}</span>
        ${workModeOf(job) ? `<span class="jc-fact">${ICO.desk}${esc(workModeOf(job))}</span>` : ''}
        ${job.category !== 'other' ? `<span class="jc-fact">${ICO.tag}${esc(CATEGORIES.find((c) => c.id === job.category)?.label || '')}</span>` : ''}
        ${jobTypeOf(job) ? `<span class="jc-fact">${ICO.level}${esc(jobTypeOf(job))}</span>` : ''}
        ${job.salary ? `<span class="jc-fact">${ICO.cash}${esc(job.salary)}</span>` : ''}
        ${job.openAdvert
          ? `<span class="jc-fact jc-fact--site">${T('إعلان مفتوح على موقع الشركة — التقديم من صفحتهم', 'Open advert on the company site — you apply on their page')}</span>`
          : `<span class="jc-fact jc-when">${ICO.clock}${whenFact(job)}</span>`}
      </div>
      <div class="actions primary-actions">
        ${job.url
          ? `<a class="btn block" id="openApply" href="${esc(job.url)}" target="_blank" rel="noopener">افتح التقديم ↗</a>`
          : `<button class="btn block" id="openApply" disabled>مفيش لينك تقديم في الإعلان</button>`}
        ${(job.emails && job.emails.length) ? '<button class="btn secondary block" id="applyMail">قدّم بالإيميل</button>' : ''}
      </div>
      <div class="actions secondary-actions">
        <button class="btn secondary" id="dlCV">نزّل السيرة</button>
        <button class="btn secondary" id="copyLetter">نسخ الرسالة</button>
        <button class="btn secondary" id="saveJob">${isSaved ? '★ محفوظة' : '☆ حفظ'}</button>
        <button class="btn secondary" id="shareJob">مشاركة</button>
      </div>
      <p class="tiny muted" style="margin:8px 2px 0">${(job.emails && job.emails.length)
        ? 'الإعلان ناشر إيميل، فتقدر تبعت بالسي ڤي على طول أو تفتح التقديم على موقع الشركة.'
        : 'الإعلان مش ناشر إيميل — التقديم بيتم من موقع الشركة. حمّل السي ڤي أو انسخ الرسالة والصقها في الفورم.'}</p>

      ${(job.emails && job.emails.length) || (job.phones && job.phones.length) ? `
      <div class="section-title">بيانات التواصل في الإعلان</div>
      <div class="card" style="box-shadow:none;margin-top:0">
        ${(job.emails || []).map((e) => `<div class="contact-row">
            <div><div class="tiny muted">إيميل منشور في الإعلان</div><div class="val">${esc(e)}</div></div>
            <div style="display:flex;gap:6px"><a class="btn secondary" href="mailto:${esc(e)}">إرسال</a><button class="btn secondary copy" data-copy="${esc(e)}">نسخ</button></div>
          </div>`).join('')}
        ${(job.phones || []).map((ph) => `<div class="contact-row">
            <div><div class="tiny muted">تليفون منشور في الإعلان</div><div class="val">${esc(ph)}</div></div>
            <div style="display:flex;gap:6px"><a class="btn secondary" href="tel:${esc(ph.replace(/[^\d+]/g, ''))}">اتصال</a><button class="btn secondary copy" data-copy="${esc(ph)}">نسخ</button></div>
          </div>`).join('')}
        <p class="tiny muted" style="margin-bottom:0">دي بيانات مكتوبة في نص الإعلان نفسه. لو مش موجودة، يبقى الإعلان مش ناشرها.</p>
      </div>` : ''}

      <div class="section-title">تفاصيل الوظيفة</div>
      <div class="desc" id="desc">${descHtml(job.description)}</div>
      ${(job.description || '').length > 500 ? '<button class="btn ghost" id="readMore">اقرأ المزيد</button>' : ''}
      <p class="tiny muted">المصدر: ${esc(job.sourceName || '')} — <a href="${esc(job.url)}" target="_blank" rel="noopener noreferrer">اللينك الأصلي</a>${job.publishedAt ? ` · نُشرت ${timeAgo(job.publishedAt)}` : (job.firstSeenAt ? ` · أُضيفت للشغلانة ${fmtSeenDay(job.firstSeenAt)}` : ' · تاريخ النشر غير معلن')}</p>
    </section>
    <section class="card" style="margin-top:12px">
      <div style="font-weight:700;margin-bottom:6px">قدّم بسي ڤي جاهز</div>
      <p class="muted small" style="margin-top:0">اعمل سيرة ذاتية عربي أو إنجليزي في دقيقتين. نص حقيقي، عمود واحد، من غير جداول — ولو بتقدّم على نظام آلي ابعت النسخة الإنجليزية.</p>
      <a class="btn block" href="#/cv">افتح مولّد السي ڤي</a>
    </section>`

  const applyBtn = $('#applyMail')
  if (applyBtn) applyBtn.onclick = () => openApplySheet(job)
  const oa = $('#openApply')
  if (oa && job.url) oa.onclick = () => {
    // لينك عادي بيتفتح في تاب جديد — أضمن من window.open (اللي المتصفحات بتمنعه أحيانًا)
    saveApplication({
      id: 'ap' + Date.now(), jobId: job.id, title: job.title, company: job.company || '',
      email: '', method: 'link', status: 'link_opened', reason: 'اتفتح لينك التقديم على موقع الشركة',
      cvLang: getCV().lang, at: new Date().toISOString(),
    })
    toast('سجّلناها في طلباتي — كمّل التقديم على موقع الشركة')
  }
  const dc = $('#dlCV')
  if (dc) dc.onclick = async () => {
    try { await downloadPdf(getCV()); toast('السي ڤي اتحمّل — ارفعه في الفورم') } catch (e) { toast('مش قدرنا نعمل الـPDF: ' + e.message) }
  }
  const cl = $('#copyLetter')
  if (cl) cl.onclick = async () => {
    try {
      await navigator.clipboard.writeText(buildLetter(getCV(), job))
      saveApplication({
        id: 'ap' + Date.now(), jobId: job.id, title: job.title, company: job.company || '',
        email: '', method: 'copy', status: 'prepared', reason: 'اتنسخت الرسالة للتقديم من موقع الشركة',
        cvLang: getCV().lang, at: new Date().toISOString(),
      })
      toast('الرسالة اتنسخت + اتسجلت في طلباتي')
    } catch { toast('المتصفح مش سامح بالنسخ') }
  }
  const rm = $('#readMore')
  if (rm) rm.onclick = () => { $('#desc').classList.add('open'); rm.remove() }
  $('#saveJob').onclick = () => {
    const list = store.get('saved', [])
    const next = list.includes(job.id) ? list.filter((x) => x !== job.id) : [job.id, ...list]
    store.set('saved', next)
    toast(next.includes(job.id) ? 'اتحفظت' : 'اتشالت')
    render()
  }
  $('#shareJob').onclick = async () => {
    const url = `${location.origin}${jobPath(job)}`
    if (navigator.share) {
      try { await navigator.share({ title: job.title, text: `${job.title} — ${job.company}`, url }) } catch {}
    } else {
      await navigator.clipboard.writeText(url)
      toast('اتنسخ اللينك')
    }
  }
  $$('.copy').forEach((b) => b.onclick = async () => {
    await navigator.clipboard.writeText(b.dataset.copy)
    toast('اتنسخ')
  })
}

/* ---- alerts ---- */
function notifBlock() {
  const alerts = store.get('alerts', [])
  if (!alerts.length) return ''
  const items = []
  for (const a of alerts) {
    for (const j of state.jobs) {
      if (!matches(j, a)) continue
      const t = j.publishedAt ? new Date(j.publishedAt).getTime() : 0
      if (!t || t <= (a.lastSeen || 0)) continue
      items.push({ job: j, at: t, reason: a.name || a.query })
    }
  }
  items.sort((x, y) => y.at - x.at)
  const top = items.slice(0, 20)
  return `<div class="section-title">آخر الإشعارات${top.length ? `<button class="linkbtn" id="clearNotifs">مسح</button>` : ''}</div>
    ${top.length ? `<div class="card" style="padding:0">${top.map((n) => `
      <a class="notif" href="#/job/${encodeURIComponent(n.job.id)}">
        <span class="notif-logo" style="background:${logoColor(n.job.company || n.job.sourceName || '?')}">${esc(((n.job.company || n.job.sourceName || '?').trim().charAt(0)).toUpperCase())}</span>
        <span class="notif-b">
          <span class="notif-t"${dattr(n.job.title)}>${esc(n.job.title)}</span>
          <span class="notif-m">${esc(n.job.company || '')}${n.job.location ? '<span class="sep">·</span>' + esc(shortLoc(n.job.location)) : ''}</span>
        </span>
        <span class="notif-when">${timeAgo(n.job.publishedAt)}</span>
      </a>`).join('')}</div>`
      : `<p class="tiny muted" style="margin:0 2px 4px">مفيش جديد في تنبيهاتك من آخر مرة فتحت.</p>`}`
}

function renderAlerts() {
  const alerts = store.get('alerts', [])
  const open = state.alertForm === true
  app.innerHTML = `
    <div class="pagehead"><h1>تنبيهاتي</h1><p>أول ما تنزل وظيفة في مجالك، هتلاقيها هنا.</p></div>

    ${notifBlock()}

    <div class="section-title">${isEn() ? 'Your alerts' : 'تنبيهاتك'}${alerts.length ? ` (${alerts.length})` : ''}<button class="linkbtn" id="toggleAlertForm">${open ? 'إغلاق' : '+ تنبيه جديد'}</button></div>
    ${alerts.length ? alerts.map(alertCard).join('') : `<p class="tiny muted" style="margin:0 2px 10px">لسه مفيش تنبيهات محفوظة.</p>`}

    ${open ? `<section class="card">
      <div class="field"><span>اسم التنبيه</span><input type="text" id="alertName" placeholder="مثال: وظائف React"></div>
      <div class="field"><span>الكلمة أو التخصص</span><input type="text" id="alertQuery" placeholder="مثال: مطور ويب أو react"></div>
      <div class="row-2">
        <div class="field"><span>المجال</span><select id="alertCat">${CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join('')}</select></div>
        <div class="field"><span>المكان</span><select id="alertScope">${SCOPES.map((s2) => `<option value="${s2.id}">${s2.label}</option>`).join('')}</select></div>
      </div>
      <p class="tiny muted" style="margin:0 0 8px">${T('التنبيه بيظهر هنا لما تفتح التطبيق — مفيش إشعارات وهو مقفول.', 'Alerts show here when you open the app — nothing is pushed while it is closed.')}</p>
      <button class="btn block" id="addAlert">حفظ التنبيه</button>
    </section>` : ''}

    <p class="note" style="margin-top:16px">${T('التنبيهات محفوظة على جهازك، وبنقارن الجديد باللي شفته قبل كده. مفيش إيميل ولا إشعار برّه التطبيق — بتشوفها لما تفتح شغلانة.', 'Alerts are saved on your device and compared against what you have already seen. No email and no notification outside the app — you see them when you open Shoghlana.')}</p>`

  const clr = $('#clearNotifs')
  if (clr) clr.onclick = () => {
    store.set('alerts', store.get('alerts', []).map((a) => ({ ...a, lastSeen: Date.now() })))
    toast('اتمسحت الإشعارات')
    render()
  }
  const tf = $('#toggleAlertForm')
  if (tf) tf.onclick = () => { state.alertForm = !open; render() }
  const add = $('#addAlert')
  if (add) add.onclick = () => {
    const name = ($('#alertName').value || '').trim() || ($('#alertQuery').value || '').trim()
    const query = ($('#alertQuery').value || '').trim()
    if (!query) { toast('اكتب الكلمة أو التخصص'); return }
    const list = store.get('alerts', [])
    list.unshift({ id: 'a' + Date.now(), name, query, category: $('#alertCat').value, scope: $('#alertScope').value, lastSeen: Date.now() })
    store.set('alerts', list)
    state.alertForm = false
    toast('اتضاف التنبيه')
    render()
  }
  $$('[data-see-alert]').forEach((b) => b.onclick = () => {
    const a = (store.get('alerts', []) || []).find((x) => x.id === b.dataset.seeAlert)
    if (!a) return
    state.query = a.query || ''
    state.category = a.category || 'all'
    state.scope = a.scope || 'eg'
    state.limit = 20
    state.selected.clear()
    if (location.hash === '#/') render()
    else location.hash = '#/'
  })
  $$('[data-del-alert]').forEach((b) => b.onclick = () => {
    store.set('alerts', store.get('alerts', []).filter((a) => a.id !== b.dataset.delAlert))
    render()
  })
}

function alertCard(a) {
  const since = a.lastSeen || 0
  const hits = state.jobs.filter((j) => matches(j, a))
  const fresh = hits.filter((j) => j.publishedAt && new Date(j.publishedAt).getTime() > since).length
  return `<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:10px">
    <div>
      <div style="font-weight:700">${esc(a.name || a.query)}</div>
      <div class="tiny muted">${esc(catLabel(CATEGORIES.find((c) => c.id === a.category)) || (isEn() ? 'All fields' : 'كل المجالات'))} · ${esc(scopeName(a.scope))}</div>
      <div class="tiny" style="margin-top:4px">${jobsLabel(hits.length)}${fresh ? ` · <strong style="color:var(--accent)">${fresh} جديد</strong>` : ''}</div>
    </div>
    <div style="display:flex;gap:6px">
      <button class="btn secondary" data-see-alert="${a.id}">شوف</button>
      <button class="btn ghost" data-del-alert="${a.id}">حذف</button>
    </div>
  </div>`
}

/* ---- CV builder ---- */
const EMPTY_CV = {
  lang: 'ar',
  name: '', title: '', email: '', phone: '', city: '', links: '',
  summary: '',
  experience: [{ role: '', company: '', start: '', end: '', location: '', bullets: '' }],
  education: [{ degree: '', school: '', year: '', grade: '' }],
  skills: '', languages: '', courses: '',
}

function getCV() {
  const saved = store.get('cv', null)
  const p = profile()
  const base = { ...structuredClone(EMPTY_CV), ...(saved || {}) }
  if (!saved && isEn()) base.lang = 'en'
  if (!base.title && p) base.title = p.profession
  return base
}

function renderCV() {
  const cv = getCV()
  const isRtl = cv.lang === 'ar'
  const notice = state.cvNotice || ''
  state.cvNotice = ''
  app.innerHTML = `
    ${notice ? `<p class="note" id="cvNotice" style="margin:0 0 10px">${esc(notice)}</p>` : ''}
    <div class="pagehead"><h1>السيرة الذاتية</h1><p>عربي أو إنجليزي. صفحة واحدة تقراها أنظمة الشركات.</p></div>

    <div class="chips" style="margin-bottom:12px">
      <button class="chip ${isRtl ? 'on' : ''}" data-lang="ar">عربي</button>
      <button class="chip ${!isRtl ? 'on' : ''}" data-lang="en">English</button>
    </div>

    <div class="cv-grid">
      <div>
        <section class="card">
          <div class="section-title" style="margin-top:0">بياناتك</div>
          <label class="field"><span>الاسم</span><input type="text" data-cv="name" placeholder="زي ما هو في البطاقة" value="${esc(cv.name)}"></label>
          <label class="field"><span>المسمى الوظيفي</span><input type="text" data-cv="title" placeholder="مثال: مهندس برمجيات" value="${esc(cv.title)}"></label>
          <label class="field"><span>الإيميل</span><input type="email" dir="ltr" data-cv="email" placeholder="name@mail.com" value="${esc(cv.email)}"></label>
          <div class="row-2">
            <label class="field"><span>الموبايل</span><input type="tel" dir="ltr" data-cv="phone" placeholder="01xxxxxxxxx" value="${esc(cv.phone)}"></label>
            <label class="field"><span>المدينة</span><input type="text" data-cv="city" placeholder="القاهرة" value="${esc(cv.city)}"></label>
          </div>
          <label class="field"><span>لينكات (مفصولة بفاصلة)</span><input type="text" dir="ltr" data-cv="links" placeholder="linkedin.com/in/…" value="${esc(cv.links)}"></label>
          <label class="field"><span>ملخص مهني (٣ أسطر)</span><textarea data-cv="summary" placeholder="٣ أسطر: شغلك، أقوى حاجة عملتها، وإيه اللي بتدور عليه.">${esc(cv.summary)}</textarea></label>
        </section>

        <section class="card">
          <div class="section-title" style="margin-top:0">الخبرة <button class="btn ghost" id="addExp">+ ضيف خبرة</button></div>
          <div id="expList">${cv.experience.map(expBlock).join('')}</div>
        </section>

        <section class="card">
          <div class="section-title" style="margin-top:0">التعليم <button class="btn ghost" id="addEdu">+ ضيف تعليم</button></div>
          <div id="eduList">${cv.education.map(eduBlock).join('')}</div>
        </section>

        <section class="card">
          <label class="field"><span>المهارات (مفصولة بفاصلة)</span><input type="text" data-cv="skills" value="${esc(cv.skills)}"></label>
          <label class="field"><span>اللغات (مفصولة بفاصلة)</span><input type="text" data-cv="languages" value="${esc(cv.languages)}"></label>
          <label class="field"><span>دورات وشهادات (سطر لكل واحدة)</span><textarea data-cv="courses">${esc(cv.courses)}</textarea></label>
        </section>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px">
          <button class="btn" id="dlPdf">تحميل PDF</button>
          <button class="btn secondary" id="printCv">طباعة</button>
          <button class="btn ghost" id="clearCv">مسح البيانات</button>
        </div>
      </div>
      <div>
        <div class="section-title" style="margin-top:0">معاينة</div>
        <div class="cv-preview" id="cvPreview" dir="${isRtl ? 'rtl' : 'ltr'}"></div>
      </div>
    </div>`

  const bind = () => {
    $$('[data-cv]').forEach((el) => {
      el.oninput = () => {
        if (el.dataset.cv === 'phone') {
          const bad = !phoneOk(el.value)
          el.setAttribute('aria-invalid', bad ? 'true' : 'false')
          el.style.borderColor = bad ? 'var(--danger)' : ''
          let msg = el.parentElement.querySelector('.field-err')
          if (bad) {
            if (!msg) { msg = document.createElement('span'); msg.className = 'field-err tiny'; el.parentElement.appendChild(msg) }
            msg.textContent = phoneError(); msg.style.color = 'var(--danger)'
          } else if (msg) { msg.remove() }
        }
        cv[el.dataset.cv] = el.value; saveCV(cv); updatePreview(cv)
      }
    })
    $$('[data-exp]').forEach((el) => {
      el.oninput = () => {
        const i = +el.closest('[data-exp-block]').dataset.expBlock
        cv.experience[i][el.dataset.exp] = el.value
        saveCV(cv); updatePreview(cv)
      }
    })
    $$('[data-edu]').forEach((el) => {
      el.oninput = () => {
        const i = +el.closest('[data-edu-block]').dataset.eduBlock
        cv.education[i][el.dataset.edu] = el.value
        saveCV(cv); updatePreview(cv)
      }
    })
    $$('[data-del-exp]').forEach((b) => b.onclick = () => {
      const i = +b.closest('[data-exp-block]').dataset.expBlock
      cv.experience.splice(i, 1)
      if (!cv.experience.length) cv.experience.push({ role: '', company: '', start: '', end: '', location: '', bullets: '' })
      saveCV(cv); renderCV()
    })
    $$('[data-del-edu]').forEach((b) => b.onclick = () => {
      const i = +b.closest('[data-edu-block]').dataset.eduBlock
      cv.education.splice(i, 1)
      if (!cv.education.length) cv.education.push({ degree: '', school: '', year: '', grade: '' })
      saveCV(cv); renderCV()
    })
  }
  bind()
  $('#addExp').onclick = () => { cv.experience.push({ role: '', company: '', start: '', end: '', location: '', bullets: '' }); saveCV(cv); renderCV() }
  $('#addEdu').onclick = () => { cv.education.push({ degree: '', school: '', year: '', grade: '' }); saveCV(cv); renderCV() }
  $('#clearCv').onclick = () => {
    if (!confirm('هتمسح كل بيانات السي ڤي من الجهاز. متأكد؟')) return
    localStorage.removeItem('shoghlana.cv')
    renderCV()
  }
  $('#dlPdf').onclick = () => downloadPdf(cv)
  $('#printCv').onclick = () => window.print()
  updatePreview(cv)
}

function expBlock(e, i) {
  return `<div class="repeat" data-exp-block="${i}">
    ${i > 0 ? `<button class="btn ghost del" data-del-exp="${i}">✕</button>` : ''}
    <label class="field"><span>المسمى</span><input type="text" data-exp="role" placeholder="مثال: مهندس واجهات" value="${esc(e.role)}"></label>
    <label class="field"><span>الشركة</span><input type="text" data-exp="company" placeholder="اسم الشركة" value="${esc(e.company)}"></label>
    <div class="row-2">
      <label class="field"><span>من</span><input type="text" data-exp="start" placeholder="2022" value="${esc(e.start)}"></label>
      <label class="field"><span>إلى</span><input type="text" data-exp="end" placeholder="2025 أو دلوقتي" value="${esc(e.end)}"></label>
    </div>
    <label class="field"><span>المكان</span><input type="text" data-exp="location" value="${esc(e.location)}"></label>
    <label class="field"><span>إنجازاتك (سطر لكل إنجاز)</span><textarea data-exp="bullets" placeholder="سطر لكل إنجاز، وابدأ بفعل: بنيت، طوّرت، قللت…">${esc(e.bullets)}</textarea></label>
  </div>`
}

function eduBlock(e, i) {
  return `<div class="repeat" data-edu-block="${i}">
    ${i > 0 ? `<button class="btn ghost del" data-del-edu="${i}">✕</button>` : ''}
    <label class="field"><span>الدرجة / التخصص</span><input type="text" data-edu="degree" placeholder="بكالوريوس هندسة" value="${esc(e.degree)}"></label>
    <label class="field"><span>الجامعة / المدرسة</span><input type="text" data-edu="school" placeholder="اسم الجامعة" value="${esc(e.school)}"></label>
    <div class="row-2">
      <label class="field"><span>السنة</span><input type="text" data-edu="year" placeholder="2021" value="${esc(e.year)}"></label>
      <label class="field"><span>التقدير</span><input type="text" data-edu="grade" value="${esc(e.grade)}"></label>
    </div>
  </div>`
}

// رقم الموبايل: أرقام و+ و- ومسافات بس، و٧ ل١٥ رقم
function phoneOk(v) {
  const t = String(v || '').trim()
  if (!t) return true
  if (!/^[+\d\s()-]+$/.test(t)) return false
  const digits = t.replace(/\D/g, '')
  return digits.length >= 7 && digits.length <= 15
}
function phoneError() {
  return (window.SHOGHLANA_I18N && window.SHOGHLANA_I18N.isEn())
    ? 'Enter a real phone number: digits only, 7 to 15 digits.'
    : 'اكتب رقم موبايل صح: أرقام بس، من ٧ لـ ١٥ رقم.'
}

function saveCV(cv) { store.set('cv', cv) }

function cvData(cv) {
  return {
    name: cv.name,
    title: cv.title,
    email: cv.email,
    phone: cv.phone,
    city: cv.city,
    links: (cv.links || '').split(',').map((s) => s.trim()).filter(Boolean),
    summary: cv.summary,
    experience: cv.experience
      .filter((e) => e.role || e.company)
      .map((e) => ({ ...e, bullets: (e.bullets || '').split('\n').map((s) => s.trim()).filter(Boolean) })),
    education: cv.education.filter((e) => e.degree || e.school),
    skills: (cv.skills || '').split(',').map((s) => s.trim()).filter(Boolean),
    languages: (cv.languages || '').split(',').map((s) => s.trim()).filter(Boolean),
    courses: (cv.courses || '').split('\n').map((s) => s.trim()).filter(Boolean),
  }
}

function updatePreview(cv) {
  const el = $('#cvPreview')
  if (!el) return
  const d = cvData(cv)
  const ar = cv.lang === 'ar'
  const L = ar
    ? { summary: 'الملخص المهني', exp: 'الخبرة العملية', edu: 'التعليم', skills: 'المهارات', lang: 'اللغات', courses: 'الدورات والشهادات' }
    : { summary: 'Professional Summary', exp: 'Work Experience', edu: 'Education', skills: 'Skills', lang: 'Languages', courses: 'Courses & Certificates' }
  el.innerHTML = `
    <h1>${esc(d.name || (ar ? 'اسمك' : 'Your name'))}</h1>
    <div class="muted" style="font-size:12.5px">${esc(d.title || '')}</div>
    <div class="tiny muted">${[d.email, d.phone, d.city, ...d.links].filter(Boolean).map(esc).join(' · ')}</div>
    ${d.summary ? `<h2>${L.summary}</h2><div>${esc(d.summary)}</div>` : ''}
    ${d.experience.length ? `<h2>${L.exp}</h2>${d.experience.map((e) => `
      <div style="margin-bottom:8px">
        <div><strong>${esc([e.role, e.company].filter(Boolean).join(' — '))}</strong></div>
        <div class="tiny muted">${esc([e.location, [e.start, e.end].filter(Boolean).join(' – ')].filter(Boolean).join(' · '))}</div>
        ${e.bullets.length ? `<ul>${e.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
      </div>`).join('')}` : ''}
    ${d.education.length ? `<h2>${L.edu}</h2>${d.education.map((e) => `
      <div style="margin-bottom:6px"><strong>${esc([e.degree, e.school].filter(Boolean).join(' — '))}</strong><div class="tiny muted">${esc([e.year, e.grade].filter(Boolean).join(' · '))}</div></div>`).join('')}` : ''}
    ${d.skills.length ? `<h2>${L.skills}</h2><div>${d.skills.map(esc).join(' • ')}</div>` : ''}
    ${d.languages.length ? `<h2>${L.lang}</h2><div>${d.languages.map(esc).join(' • ')}</div>` : ''}
    ${d.courses.length ? `<h2>${L.courses}</h2><div>${d.courses.map(esc).join('<br>')}</div>` : ''}
  `
}

let pdfLibPromise
function loadPdfLib() {
  if (window.ShoghlanaCV) return Promise.resolve(window.ShoghlanaCV)
  if (pdfLibPromise) return pdfLibPromise
  pdfLibPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'assets/cv-pdf.js'
    s.onload = () => { const lib = window.ShoghlanaCV || (window.ShoghlanaCVBundle && { buildCvPdf: window.ShoghlanaCVBundle.buildCvPdf }); if (lib && lib.buildCvPdf) resolve(lib); else reject(new Error('pdf engine did not load')) }
    s.onerror = () => reject(new Error('failed to load pdf engine'))
    document.head.appendChild(s)
  })
  return pdfLibPromise
}

let fontCache
async function getFonts() {
  if (fontCache) return fontCache
  const [reg, bold] = await Promise.all([
    fetch('assets/fonts/IBMPlexSansArabic-Regular.ttf').then((r) => r.arrayBuffer()),
    fetch('assets/fonts/IBMPlexSansArabic-Bold.ttf').then((r) => r.arrayBuffer()),
  ])
  fontCache = { fontRegular: reg, fontBold: bold }
  return fontCache
}

async function cvPdfBlob(cv) {
  const d = cvData(cv)
  if (!d.name) throw new Error('اكتب اسمك في صفحة السي ڤي الأول')
  const lib = await loadPdfLib()
  const fonts = await getFonts()
  const bytes = await lib.buildCvPdf({ lang: cv.lang, data: d, ...fonts })
  return new Blob([bytes], { type: 'application/pdf' })
}

async function downloadPdf(cv) {
  const btn = $('#dlPdf') || $('#jobCv') || null
  const label = btn ? btn.textContent : ''
  if (btn) { btn.disabled = true; btn.textContent = isEn() ? 'Preparing the file…' : 'بنجهّز الملف…' }
  try {
    const d = cvData(cv)
    if (!d.name) throw new Error('اكتب اسمك الأول')
    if (!phoneOk(d.phone)) throw new Error(phoneError())
    const lib = await loadPdfLib()
    const fonts = await getFonts()
    const bytes = await lib.buildCvPdf({ lang: cv.lang, data: d, ...fonts })
    const blob = new Blob([bytes], { type: 'application/pdf' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(d.name || 'CV').replace(/\s+/g, '-')}-${cv.lang === 'ar' ? 'CV-AR' : 'CV-EN'}.pdf`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
    toast('السي ڤي اتحمّل')
  } catch (e) {
    toast(e.message || 'حصلت مشكلة، جرب تاني')
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = label }
  }
}


/* ---- applications log + one-tap email apply ---- */
const STATUS = {
  prepared: { label: 'اتجهّز — مفيش إرسال', en: 'Prepared — not sent', cls: '' },
  opened: { label: 'اتفتح الإيميل — مفيش تأكيد', en: 'Email opened — no confirmation', cls: '' },
  link_opened: { label: 'اتفتح لينك الشركة — مفيش تأكيد', en: 'Company link opened — no confirmation', cls: '' },
  sent_unconfirmed: { label: 'اتبعت — مفيش تأكيد وصول', en: 'Sent — no delivery confirmation', cls: 'pending' },
  delivered: { label: 'وصل رد / تأكيد', en: 'Reply / confirmation', cls: 'sent' },
  failed: { label: 'فشل', en: 'Failed', cls: 'failed' },
}
function statusLabel(k) { const st = STATUS[k]; return st ? (isEn() && st.en ? st.en : st.label) : k }

function applications() {
  // migrate older entries that only had a boolean
  return store.get('applications', []).map((a) => a.status ? a : { ...a, status: a.sent ? 'sent_unconfirmed' : 'prepared', reason: a.reason || '' })
}
function saveApplication(entry) {
  const list = applications().filter((a) => a.id !== entry.id)
  list.unshift(entry)
  store.set('applications', list.slice(0, 300))
}

// عزل الأجزاء اللاتينية (FSI…PDI) جوه جملة عربي عشان النقطتين والفاصلة يقعدوا مكانهم
function isoLat(str) {
  return String(str || '').replace(/([^\u0600-\u06FF\s]+(?:[ \t][^\u0600-\u06FF\s]+)*)/g, (m) => '\u2068' + m + '\u2069')
}

// المسمى العربي يتحول لإنجليزي (أو العكس) من موسوعة المهن اللي البحث بيستخدمها
const AR_SCRIPT = /[\u0600-\u06FF]/
function hasArabic(s) { return AR_SCRIPT.test(String(s || '')) }
function roleInLang(title, lang) {
  const raw = String(title || '').trim()
  if (!raw) return ''
  const wantAr = lang === 'ar'
  if (hasArabic(raw) === wantAr) return raw
  const n = norm(raw)
  const g = CONCEPT_INDEX.get(n) || n.split(' ').map((w) => conceptLookup(w)).find(Boolean)
  if (!g) return ''
  const hit = g.find((x) => hasArabic(x) === wantAr)
  if (!hit) return ''
  return wantAr ? hit : hit.replace(/\b\w/g, (c) => c.toUpperCase())
}

function buildLetter(cv, job) {
  const uiEn = !!(window.SHOGHLANA_I18N && window.SHOGHLANA_I18N.isEn())
  // لغة الرسالة هي لغة الواجهة، أو لغة السيرة لو الواجهة عربي والسيرة إنجليزي
  const lang = (uiEn || cv.lang === 'en') ? 'en' : 'ar'
  const L = (ar, en) => (lang === 'en' ? en : ar)
  const sameLang = (s) => !!String(s || '').trim() && hasArabic(s) === (lang === 'ar')
  const d = cvData(cv)
  const name = String(d.name || '').trim() || L('اسمك', 'Your name')
  const role = roleInLang(d.title, lang) || L('الوظيفة المستهدفة', 'the role')
  const first = sameLang(d.summary) ? String(d.summary).split(/[.\n؟]/)[0].trim() : ''
  const contact = [d.phone, d.email].filter(Boolean).join(' · ')
  const exp = (d.experience || [])[0]
  let expLine = ''
  if (exp && sameLang(exp.role)) {
    const parts = [String(exp.role).trim()]
    if (sameLang(exp.company)) parts.push(String(exp.company).trim())
    expLine = lang === 'en' ? `Most recently: ${parts.join(' at ')}.` : `آخر خبرة: ${parts.join(' في ')}.`
  }
  if (lang === 'ar') {
    const paras = [
      'السلام عليكم ورحمة الله،',
      `أنا ${name}، ${role}. شفت إعلان وظيفة «${job.title}» على ${job.sourceName || 'الموقع'} وحابب أتقدم لها.`,
      first ? first + '.' : '',
      expLine,
      'مرفق سيرتي الذاتية بالتفاصيل. تحت أمركم لأي استفسار.',
      `${name}${contact ? '\n' + contact : ''}`,
    ].filter(Boolean)
    return isoLat(paras.join('\n\n'))
  }
  const paras = [
    'Hello,',
    `I'm ${name}, ${role}. I'm writing to apply for the "${job.title}" role at ${job.company || 'your company'}.`,
    first ? first + '.' : '',
    expLine,
    "My CV is attached with the details. I'd be glad to answer any questions.",
    `Best regards,\n${name}${contact ? '\n' + contact : ''}`,
  ].filter(Boolean)
  return paras.join('\n\n')
}

async function buildCvBlob(cv) {
  const d = cvData(cv)
  if (!d.name) throw new Error(cv.lang === 'en' ? 'Add your name first' : 'اكتب اسمك في صفحة السي ڤي الأول')
  const lib = await loadPdfLib()
  const fonts = await getFonts()
  const bytes = await lib.buildCvPdf({ lang: cv.lang, data: d, ...fonts })
  const blob = new Blob([bytes], { type: 'application/pdf' })
  // اسم الملف لازم يكون ASCII عشان التنزيل ميضيعش الاسم لو الاسم عربي
  const slug = String(d.name || '').replace(/[^\x20-\x7E]/g, ' ').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  const filename = `${slug || 'CV'}-${cv.lang === 'ar' ? 'CV-AR' : 'CV-EN'}.pdf`
  return { blob, filename }
}

function openApplySheet(job) {
  const cv = getCV()
  if (!String(cvData(cv).name || '').trim()) {
    state.cvNotice = 'الإيميل بيتبعت باسمك — كمّل اسمك في السيرة الأول، وبعدها ارجع للوظيفة.'
    toast('محتاج اسمك في السيرة قبل الإيميل — بنحوّلك عليها')
    setTimeout(() => { location.hash = '#/cv' }, 900)
    return
  }
  const emails = (job.emails || []).slice(0, 4)
  if (!emails.length) { toast('الإعلان مش ناشر إيميل'); return }
  const uiEn = !!(window.SHOGHLANA_I18N && window.SHOGHLANA_I18N.isEn())
  const subject = (uiEn || cv.lang === 'en')
    ? `Application: ${job.title}${job.company ? ' — ' + job.company : ''}`
    : isoLat(`تقديم على وظيفة ${job.title}`)
  const body = buildLetter(cv, job)
  const letterEn = uiEn || cv.lang === 'en'
  const enWarn = letterEn && cv.lang !== 'en' && !state.cvEnWarned
  if (enWarn) state.cvEnWarned = true
  const sheet = document.createElement('div')
  sheet.className = 'sheet open'
  sheet.innerHTML = `
    <div class="backdrop"></div>
    <div class="panel">
      <h2>تقديم بالإيميل</h2>
      <p class="tiny muted" style="margin-top:0">الإيميل والموضوع والنص جاهزين، والسي ڤي بيتحط مع الرسالة. محتاج بس تختار الإيميل وتضغط إرسال.</p>
      ${enWarn ? `<p class="note" id="apCvWarn">${T('سيرتك عربي — أحوّلها إنجليزي الأول؟', 'Your CV is in Arabic — switch it to English first?')} <button class="linkbtn" id="apCvToEn">${T('حوّل السيرة إنجليزي', 'Switch the CV to English')}</button></p>` : ''}
      <label class="field"><span>إيميل الشركة (من الإعلان)</span>
        <select id="apTo">${emails.map((e) => `<option value="${esc(e)}">${esc(e)}</option>`).join('')}</select>
      </label>
      <label class="field"><span>الموضوع</span><textarea dir="auto" id="apSubject" rows="2" style="min-height:62px">${esc(subject)}</textarea></label>
      <label class="field"><span>نص الرسالة</span><textarea id="apBody" style="min-height:150px">${esc(body)}</textarea></label>
      ${!cvData(cv).name ? '<p class="note">لسه مفيش اسم في السي ڤي. <a href="#/cv">افتح صفحة السي ڤي</a> وكمّلها الأول.</p>' : ''}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
        <button class="btn" id="apShare">إرسال بالإيميل + السي ڤي</button>
        <button class="btn secondary" id="apMailto">فتح تطبيق الإيميل</button>
        <button class="btn secondary" id="apCopy">نسخ النص</button>
      </div>
      <p class="tiny muted">${T('البرنامج بيجهّز الرسالة والسي ڤي ويفتح تطبيق إيميلك — آخر ضغطة (إرسال) في تطبيق إيميلك بتاعتك. مفيش إرسال من أي سيرفر، وباسورد إيميلك مش بيتخزن ولا بيتبعت لأي مكان.', 'The app prepares the message and the CV, then opens your mail app — the last tap (Send) is in your own mail app. Nothing is sent from a server, and your email password is never stored or sent anywhere.')}</p>
      <button class="btn ghost block" id="apClose">إغلاق</button>
    </div>`
  document.body.appendChild(sheet)
  const close = () => sheet.remove()
  const cvToEn = sheet.querySelector('#apCvToEn')
  if (cvToEn) cvToEn.onclick = () => {
    store.set('cv', { ...getCV(), lang: 'en' })
    close()
    state.cvNotice = T('حوّلنا السيرة لإنجليزي — كمّل بياناتها بالإنجليزي وبعدها ابعت الرسالة.', 'Switched the CV to English — fill it in English, then send the message.')
    location.hash = '#/cv'
  }
  sheet.querySelector('.backdrop').onclick = close
  sheet.querySelector('#apClose').onclick = close

  const entryId = 'ap' + Date.now()
  const record = (method, status, reason = '') => saveApplication({
    id: entryId, jobId: job.id, title: job.title, company: job.company || '',
    email: sheet.querySelector('#apTo').value, method, status, reason,
    cvLang: cv.lang, at: new Date().toISOString(),
  })

  sheet.querySelector('#apCopy').onclick = async () => {
    await navigator.clipboard.writeText(`To: ${sheet.querySelector('#apTo').value}\nSubject: ${sheet.querySelector('#apSubject').value}\n\n${sheet.querySelector('#apBody').value}`)
    toast('اتنسخ')
  }

  sheet.querySelector('#apMailto').onclick = () => {
    const to = sheet.querySelector('#apTo').value
    const subj = sheet.querySelector('#apSubject').value
    const b = sheet.querySelector('#apBody').value
    record('mailto', 'opened')
    window.location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(b)}`
    toast('افتح الإيميل وارفق السي ڤي')
  }

  sheet.querySelector('#apShare').onclick = async () => {
    const btn = sheet.querySelector('#apShare')
    btn.disabled = true
    const label = btn.textContent
    btn.textContent = 'بنجهّز السي ڤي…'
    try {
      const { blob, filename } = await buildCvBlob(cv)
      const file = new File([blob], filename, { type: 'application/pdf' })
      const subj = sheet.querySelector('#apSubject').value
      const b = sheet.querySelector('#apBody').value
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: subj,
          text: `To: ${sheet.querySelector('#apTo').value}\n\n${b}`,
        })
        record('share', 'sent_unconfirmed')
        toast('جهّزنا الرسالة بالسي ڤي — ابعتها')
      } else {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url; a.download = filename; a.click()
        setTimeout(() => URL.revokeObjectURL(url), 4000)
        record('download', 'prepared', 'المتصفح مش بيدعم المشاركة بالملف — السي ڤي اتحمّل وترفقه يدوي')
        toast('السي ڤي اتحمّل — ارفقه بالإيميل')
      }
    } catch (e) {
      record('share', 'failed', e.message || 'مشكلة في تجهيز السي ڤي')
      toast(e.message || 'حصلت مشكلة')
    } finally {
      btn.disabled = false
      btn.textContent = label
    }
  }
  record('prepared', 'prepared')
}

function openBatchSheet(jobs) {
  const withMail = jobs.filter((j) => (j.emails || []).length)
  const without = jobs.filter((j) => !(j.emails || []).length)
  const cv = getCV()
  const sheet = document.createElement('div')
  sheet.className = 'sheet open'
  sheet.innerHTML = `
    <div class="backdrop"></div>
    <div class="panel">
      <h2>تقديم جماعي (${withMail.length})</h2>
      <p class="tiny muted" style="margin-top:0">هنرسل نفس السي ڤي لكل الشركات اللي اخترتها. كل واحدة بتتسجل لوحدها في «طلباتي».</p>
      ${withMail.length ? `<div class="batch-list">${withMail.map((j) => `
        <div class="batch-row">
          <div class="batch-t">${esc(j.title)}</div>
          <div class="batch-m" dir="ltr">${esc((j.emails || [])[0] || '')}</div>
        </div>`).join('')}</div>` : '<p class="note">مفيش وظائف مختارة فيها إيميل منشور. اختار وظائف فيها إيميل، أو قدّم من لينك الإعلان.</p>'}
      ${without.length ? `<p class="tiny muted" style="margin:10px 0 0">${jobsLabel(without.length)} من غير إيميل — التقديم عليها من لينك الإعلان.</p>` : ''}
      <div class="actions" style="margin-top:12px">
        <button class="btn" id="batchPdf">إرسال بالإيميل + السي ڤي</button>
        <button class="btn secondary" id="batchCopy">نسخ كل الرسائل</button>
      </div>
      <p class="tiny muted">الإرسال بيفتح تطبيق إيميلك بواحد كل مرة، وإنت اللي بتضغط إرسال. كل وظيفة بتتسجل في «طلباتي» بحالتها.</p>
      <button class="btn ghost block" id="batchClose">إغلاق</button>
    </div>`
  document.body.appendChild(sheet)
  const close = () => sheet.remove()
  sheet.querySelector('.backdrop').onclick = close
  sheet.querySelector('#batchClose').onclick = close

  const stamp = () => 'ap' + Date.now() + Math.random().toString(36).slice(2, 6)
  sheet.querySelector('#batchCopy').onclick = async () => {
    const blocks = withMail.map((j) => `To: ${j.emails[0]}\nSubject: ${cv.lang === 'en' ? 'Application: ' + j.title : 'تقديم على وظيفة ' + j.title}\n\n${buildLetter(cv, j)}`)
    try {
      await navigator.clipboard.writeText(blocks.join('\n\n---\n\n'))
      withMail.forEach((j) => saveApplication({ id: stamp(), jobId: j.id, title: j.title, company: j.company || '', email: j.emails[0], method: 'copy', status: 'prepared', reason: 'اتنسخت من التقديم الجماعي', cvLang: cv.lang, at: new Date().toISOString() }))
      toast(`اتنسخ ${withMail.length} رسالة + اتسجلوا في طلباتي`)
    } catch { toast('المتصفح مش سامح بالنسخ') }
  }
  sheet.querySelector('#batchPdf').onclick = () => {
    if (!withMail.length) { toast('مفيش وظائف فيها إيميل منشور'); return }
    withMail.forEach((j) => saveApplication({ id: stamp(), jobId: j.id, title: j.title, company: j.company || '', email: j.emails[0], method: 'mailto', status: 'sent_unconfirmed', reason: 'اتجهز للإرسال من التقديم الجماعي', cvLang: cv.lang, at: new Date().toISOString() }))
    const first = withMail[0]
    const subj = cv.lang === 'en' ? 'Application: ' + first.title : 'تقديم على وظيفة ' + first.title
    window.location.href = `mailto:${encodeURIComponent(first.emails[0])}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(buildLetter(cv, first))}`
    toast(`اتسجل ${withMail.length} تقديم — كمّل الإرسال من تطبيق الإيميل`)
  }
}

let installPrompt = null
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e })
const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent)
const isStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true

function promoCard() {
  if (isStandalone() || store.get('hidePromo', false)) return ''
  return `<div class="promo">
    <div class="promo-t">${T('خُد شغلانة معاك', 'Take Shoghlana with you')}</div>
    <div class="promo-s">${isIOS ? T('سفاري ← مشاركة ← إضافة إلى الشاشة الرئيسية.', 'Safari → Share → Add to Home Screen.') : T('ثبّته على شاشتك، هيفتح زي أي تطبيق.', 'Put it on your home screen — it opens like an app.')}</div>
    <div class="promo-a">
      <button class="btn" id="installBtn">${isIOS ? T('إزاي أضيفه؟', 'How do I add it?') : T('ثبّت البرنامج', 'Install the app')}</button>
      <button class="btn secondary" id="shareApp">${T('شارك البرنامج', 'Share the app')}</button>
      <button class="btn ghost" id="hidePromo">${T('بعدين', 'Later')}</button>
    </div>
  </div>`
}

async function installAction() {
  // آيفون مالوش install prompt أصلاً — التعليمات على طول
  if (isIOS) return openInstallSheet()
  if (installPrompt) {
    installPrompt.prompt()
    const r = await installPrompt.userChoice.catch(() => null)
    installPrompt = null
    toast(r && r.outcome === 'accepted' ? 'اتثبّت — هتلاقيه على الشاشة الرئيسية' : 'تمام، تقدر تثبته في أي وقت')
    return
  }
  openInstallSheetAndroid()
}

function bindPromo() {
  const ib = $('#installBtn')
  if (ib) ib.onclick = () => installAction()
  const sb = $('#shareApp')
  if (sb) sb.onclick = async () => {
    const data = { title: 'شغلانة — وظائف وسيرة ذاتية', text: 'برنامج بيلاقي وظائف النهاردة من مصر والخليج وأوروبا وأمريكا، ويعمل سيرة ذاتية جاهزة.', url: `${location.origin}/` }
    try {
      if (navigator.share) await navigator.share(data)
      else { await navigator.clipboard.writeText(data.url); toast('اتنسخ لينك البرنامج') }
    } catch {}
  }
  const hb = $('#hidePromo')
  if (hb) hb.onclick = () => { store.set('hidePromo', true); hb.closest('.promo')?.remove() }
}

function openInstallSheetAndroid() {
  const sheet = document.createElement('div')
  sheet.className = 'sheet open'
  sheet.innerHTML = `<div class="backdrop"></div><div class="panel">
    <h2>إضافة شغلانة للشاشة الرئيسية</h2>
    <ol class="steps">
      <li>في كروم، دوس على <b>النقط الثلاثة</b> (⋮) فوق على اليمين.</li>
      <li>اختار <b>«إضافة إلى الشاشة الرئيسية»</b> أو <b>«تثبيت التطبيق»</b>.</li>
      <li>دوس <b>«إضافة»</b>.</li>
      <li>هتلاقي أيقونة شغلانة مع تطبيقاتك، وتفتح زي أي تطبيق.</li>
    </ol>
    <button class="btn block" id="isClose">تمام</button>
  </div>`
  document.body.appendChild(sheet)
  sheet.querySelector('.backdrop').onclick = () => sheet.remove()
  const c = sheet.querySelector('#isClose')
  if (c) c.onclick = () => sheet.remove()
}

function openInstallSheet() {
  const sheet = document.createElement('div')
  sheet.className = 'sheet open'
  sheet.innerHTML = `<div class="backdrop"></div><div class="panel">
    <h2>إضافة شغلانة للشاشة الرئيسية</h2>
    <ol class="steps">
      <li>افتح البرنامج في <b>سفاري</b>.</li>
      <li>اضغط زر <b>المشاركة</b> (المربع اللي فيه سهم لفوق) في الشريط تحت.</li>
      <li>اختار <b>«إضافة إلى الشاشة الرئيسية»</b>، وبعدها <b>«إضافة»</b>.</li>
      <li>هتلاقي أيقونة شغلانة على شاشتك، وتفتح زي أي تطبيق.</li>
    </ol>
    <button class="btn block" id="isClose">تمام</button>
  </div>`
  document.body.appendChild(sheet)
  sheet.querySelector('.backdrop').onclick = () => sheet.remove()
  sheet.querySelector('#isClose').onclick = () => sheet.remove()
}

function toggleSel(id) {
  if (state.selected.has(id)) state.selected.delete(id)
  else state.selected.add(id)
  render()
}

function renderToday() {
  const todays = todayJobs().sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0))
  // مفيش جديد النهاردة؟ بنعرض أحدث اللي نزل ونقول إنه أحدث — مش شاشة فاضية
  const fallback = todays.length === 0
  const all = fallback ? recentJobs(400).sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0)) : todays
  const shownN = Math.min(state.todayLimit || 40, all.length)
  const list = all.slice(0, shownN)
  store.set('todaySeen', todayKey())
  const dfull = dtf(isEn() ? 'en-GB' : 'ar-EG', { timeZone: TZ, dateStyle: 'full' })
  const dateAr = dfull ? dfull.format(new Date()) : ''
  const newest = all[0] && all[0].publishedAt ? (dtf(isEn() ? 'en-GB' : 'ar-EG', { timeZone: TZ, dateStyle: 'medium' }) || { format: () => '' }).format(new Date(all[0].publishedAt)) : ''
  const head = fallback
    ? `<div class="pagehead"><h1>${T('أحدث الوظايف', 'Latest jobs')}</h1><p>${T(`مفيش جديد النهاردة — دي أحدث الوظايف اللي نزلت${newest ? `، آخرها ${esc(newest)}` : ''}. بنحدّث كل يوم الصبح.`, `Nothing new today — these are the most recently posted jobs${newest ? `, newest ${esc(newest)}` : ''}. We update every morning.`)}</p></div>`
    : `<div class="pagehead"><h1>وظائف النهاردة</h1><p>${esc(dateAr)} · اللي نزل النهاردة بس.</p></div>`
  app.innerHTML = `
    ${head}
    <div class="job-list">${list.map((j) => jobCard(j, true)).join('')}</div>
    ${all.length > shownN ? `<button class="btn secondary block" id="todayMore" style="margin-top:12px">هات الباقي (${all.length - shownN})</button>` : ''}
`
  const more = $('#todayMore')
  if (more) more.onclick = () => { state.todayLimit = (state.todayLimit || 40) + 60; renderToday(); }
  $$('.row .sel').forEach((b) => b.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); toggleSel(b.dataset.sel) })
}

function renderSaved() {
  const ids = store.get('saved', []) || []
  const jobs = ids.map((id) => state.jobs.find((j) => j.id === id)).filter(Boolean)
  app.innerHTML = `
    <div class="pagehead"><h1>${T('محفوظة', 'Saved')}</h1><p>${T('الوظايف اللي علّمت عليها. بتفضل على جهازك.', 'The jobs you marked. They stay on your device.')}</p></div>
    ${jobs.length ? `<div class="section-title"><span class="counts">${jobsLabel(jobs.length)}</span></div>
    <div class="job-list">${jobs.map((j) => `
      <div class="card" style="margin-bottom:10px">
        <a href="#/job/${encodeURIComponent(j.id)}" style="text-decoration:none;color:inherit;display:block">
          <div style="font-weight:700;font-size:15px;margin-bottom:2px">${esc(j.title)}</div>
          <div class="tiny muted">${esc(j.company || j.sourceName || '')}${j.location ? ' · ' + esc(shortLoc(j.location)) : ''}</div>
        </a>
        <div style="display:flex;gap:8px;margin-top:10px">
          <button class="btn" data-apply="${esc(j.id)}">${T('قدّم', 'Apply')}</button>
          <button class="btn secondary" data-unsave="${esc(j.id)}">${T('امسح', 'Remove')}</button>
        </div>
      </div>`).join('')}</div>`
    : `<div class="empty"><div class="big"><svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h12v17l-6-4-6 4z"/></svg></div><h3>${T('مفيش وظايف محفوظة لسه', 'No saved jobs yet')}</h3><p>${T('افتح أي وظيفة واضغط «احفظ» عشان تلاقيها هنا.', 'Open any job and tap Save to find it here.')}</p><a class="btn" href="#/">${T('تصفح الوظايف', 'Browse jobs')}</a></div>`}`
  $$('[data-apply]').forEach((b) => b.onclick = () => {
    const j = state.jobs.find((x) => x.id === b.dataset.apply)
    if (j) openApplySheet(j)
  })
  $$('[data-unsave]').forEach((b) => b.onclick = () => {
    store.set('saved', (store.get('saved', []) || []).filter((x) => x !== b.dataset.unsave))
    toast(T('اتشالت من المحفوظة', 'Removed from saved'))
    render()
  })
}

function renderApps() {
  const posts = store.get('postRequests', [])
  const list = applications()
  const counts = list.reduce((m, a) => ((m[a.status] = (m[a.status] || 0) + 1), m), {})
  app.innerHTML = `
    <div class="pagehead"><h1>طلباتي</h1><p>كل وظيفة قدّمت عليها، وحالتها الحقيقية.</p></div>
    ${posts.length ? `<section class="card" style="margin-bottom:12px">
      <div class="section-title" style="margin-top:0">${isEn() ? 'Job posting requests' : 'طلبات نشر وظايف'} <span class="counts">${posts.length}</span></div>
      ${posts.slice(0, 10).map((r) => `<div class="app-item">
        <div class="app-t">${esc(r.title || '')}</div>
        <div class="tiny muted">${esc(r.company || '')} · ${esc(govLabel(r.gov))} · ${new Date(r.at).toLocaleDateString(isEn() ? 'en-GB' : 'ar-EG')}</div>
        <div class="tiny muted">${isEn() ? 'Saved on this device — waiting for payment' : 'محفوظ على الجهاز — مستني تأكيد الدفع'}</div>
      </div>`).join('')}
    </section>` : ''}
    ${list.length ? `<div class="chips" style="margin-bottom:10px">
      <span class="chip on">الكل ${list.length}</span>
      ${Object.entries(counts).map(([k, v]) => `<span class="chip">${esc(statusLabel(k).split('—')[0].split('/')[0].trim())} ${v}</span>`).join('')}
    </div>` : ''}
    ${list.length ? `<section class="card">${list.map((a) => `
      <div class="app-item">
        <div class="app-head">
          <div class="app-t">${esc(a.title)}</div>
          <span class="status ${STATUS[a.status]?.cls || ''}">${esc((STATUS[a.status]?.label || a.status).split('—')[0].trim())}</span>
        </div>
        <div class="app-meta">
          <span>${esc(a.company || '—')}</span>
          <span class="sep">·</span><span>${esc(methodLabel(a.method))}</span>
          <span class="sep">·</span><span>سي ڤي ${a.cvLang === 'en' ? 'إنجليزي' : 'عربي'}</span>
        </div>
        <div class="app-meta">
          <span>${fmtDate(a.at)}</span>
          ${a.email ? `<span class="sep">·</span><span dir="ltr" class="app-mail">${esc(a.email)}</span>` : ''}
        </div>
        ${a.reason ? `<div class="app-reason">${esc(a.reason)}</div>` : ''}
        <div class="app-actions">
          <button class="mini" data-status="sent_unconfirmed" data-id="${a.id}">اتبعت</button>
          <button class="mini" data-status="delivered" data-id="${a.id}">وصل رد</button>
          <button class="mini" data-status="failed" data-id="${a.id}">فشلت</button>
          <button class="mini danger" data-delapp="${a.id}">حذف</button>
        </div>
      </div>`).join('')}</section>` : `<div class="empty"><div class="big"><svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M3.5 7.5h17v9h-17z"/><path d="M3.5 8l8.5 5.5L20.5 8"/></svg></div><p>لسه مجهّزتش أي تقديم. افتح أي وظيفة واضغط «افتح التقديم» أو «قدّم بالإيميل»، وكل خطوة هتتسجل هنا.</p></div>`}
    <p class="note" style="margin-top:16px">مفيش تأكيد وصول تلقائي. البرنامج بيجهّز الرسالة والسي ڤي، وإنت اللي بتضغط إرسال.</p>`
  $$('[data-status]').forEach((b) => b.onclick = () => {
    const l = applications().map((a) => a.id === b.dataset.id ? { ...a, status: b.dataset.status, reason: b.dataset.status === 'failed' ? (prompt('سبب الفشل؟ (إيميل غلط، رفض، ناقص)') || 'سبب غير محدد') : '' } : a)
    store.set('applications', l); render()
  })
  $$('[data-delapp]').forEach((b) => b.onclick = () => {
    store.set('applications', applications().filter((a) => a.id !== b.dataset.delapp)); render()
  })
}

function methodLabel(m) {
  return ({ share: 'مشاركة بالسي ڤي', mailto: 'تطبيق الإيميل', email: 'إيميل', link: 'لينك الشركة', smtp: 'من إيميلك', download: 'نزّل السيرة', copy: 'نسخ', prepared: 'اتجهّز', batch: 'تقديم جماعي' })[m] || m
}
function fmtDate(iso) {
  const f = dtf(isEn() ? 'en-GB' : 'ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short' })
  try { return f ? f.format(new Date(iso)) : '' } catch (e) { return '' }
}

/* ---- about ---- */
/* ---- اطلب خدمة (تصميم/موقع/ريل) ---- */
const ORDER_SERVICES = ['لوجو أو هوية بصرية', 'سيرة ذاتية مصممة (PDF)', 'منشورات سوشيال ميديا', 'ريل / فيديو قصير', 'موقع أو لاندنج بيدج']

function orderConfig() {
  return (window.SHOGHLANA_CFG && window.SHOGHLANA_CFG.order) || { vodafone: '', whatsapp: '201098656650', email: '' }
}

// بريد أكرم مش سلسلة في الكود ولا في config.json — بيترسم في الماركب كـ mailto بس،
// والكود بيقراه من الصفحة. كده القناة شغالة والملفات اللي بتتقرا بالآلة نضيفة.
function ownerEmail() {
  const a = document.getElementById('ownerMail')
  return a ? String(a.getAttribute('href') || '').replace(/^mailto:/, '') : ''
}

// رقم المحفظة مش مكتوب في الملفات العامة (config.json بيتقرا بالآلة وبيتزحف عليه).
// لو الرقم مش متحدد، الجملة بتقول للزائر إنه بيوصله على واتساب — بدل سطر فاضي.
function payTo() {
  const cfg = orderConfig()
  if (cfg.vodafone) return `${payTo()}`
  return `<b>${T('الرقم اللي بنبعتهولك على واتساب', 'the number we send you on WhatsApp')}</b>`
}

// كل طلب حقيقي لازم يوصل لأكرم، مش يفضل على جهاز الزائر.
// Netlify Forms بتشتغل على Netlify بس: على أي استضافة تانية الـPOST بيرجع 404.
// فلو الـPOST فشل، بنفتح واتساب والطلب مكتوب جوه، ولو مفيش واتساب بنفتح إيميل.
// نفس البيلد بيشتغل على أي استضافة، والزائر بيعرف بالظبط إيه اللي حصل.
function formText(title, fields) {
  const lines = [title]
  for (const [k, v] of Object.entries(fields || {})) if (v) lines.push(`${k}: ${v}`)
  return lines.join('\n')
}
async function submitForm(formName, fields, opts = {}) {
  let ok = false
  try {
    const body = new URLSearchParams({ 'form-name': formName, ...fields })
    const r = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() })
    ok = r.ok
  } catch (e) { ok = false }
  if (ok) return { ok: true, route: 'form' }
  const cfg = orderConfig()
  const text = opts.text || formText(opts.title || 'طلب من شغلانة', fields)
  if (cfg.whatsapp) {
    const url = `https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent(text)}`
    // بنرجّع اللينك واللي بينادي هو اللي يفتحه، عشان شاشة التأكيد (ورقم الطلب)
    // تترسم الأول وتفضل في تاريخ المتصفح — تاب فاضي أو صفحة ضايعة أسوأ من مفيش تاب.
    return { ok: false, route: 'whatsapp', url }
  }
  const mail = cfg.email || ownerEmail()
  if (mail) {
    location.href = `mailto:${mail}?subject=${encodeURIComponent(opts.title || 'طلب من شغلانة')}&body=${encodeURIComponent(text)}`
    return { ok: false, route: 'mailto' }
  }
  return { ok: false, route: 'none' }
}
// توافق قديم: أي كود لسه بينادي الاسم القديم
const sendToNetlify = async (formName, fields) => (await submitForm(formName, fields)).ok
function openOrderSheet(preset) {
  const cfg = orderConfig()
  const sheet = document.createElement('div')
  sheet.className = 'sheet open'
  sheet.innerHTML = `
    <div class="backdrop"></div>
    <div class="panel">
      <h2>طلب خدمة</h2>
      <p class="tiny muted" style="margin-top:0">اكتب اللي محتاجه، والطلب بيوصل لأكرم على طول. الدفع فودافون كاش على ${payTo()} بعد ما تتفقوا على السعر.</p>
      <label class="field"><span>الخدمة</span>
        <select id="ordService">${ORDER_SERVICES.map((x) => `<option ${preset === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
      </label>
      <label class="field"><span>اسمك <b class="req">*</b></span><input id="ordName" type="text" placeholder="اسمك" autocomplete="name" required></label>
      <label class="field"><span>رقم الموبايل <b class="req">*</b></span><input id="ordPhone" type="tel" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx" autocomplete="tel" required></label>
      <label class="field"><span>تفاصيل الطلب <b class="req">*</b></span><textarea id="ordNote" style="min-height:90px" placeholder="اكتب المطلوب: النشاط، المقاس، الألوان، وأي حاجة مهمة." required></textarea></label>
      <button class="btn block" id="ordSend">${T('ابعت الطلب', 'Send the request')}</button>
      <p class="tiny" id="ordStatus" hidden></p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
        <button class="btn secondary" id="ordWhats">${T('ابعت على واتساب', 'Send on WhatsApp')}</button>
        <button class="btn secondary" id="ordMail">${T('ابعت على الإيميل', 'Send by email')}</button>
        <button class="btn secondary" id="ordCopy">انسخ الطلب</button>
      </div>
      <p class="tiny muted">الدفع: فودافون كاش على ${esc(cfg.vodafone)} — بعد الاتفاق على السعر، وقبل التسليم.</p>
      <button class="btn ghost block" id="ordClose">إغلاق</button>
    </div>`
  document.body.appendChild(sheet)
  const close = () => sheet.remove()
  sheet.querySelector('.backdrop').onclick = close
  sheet.querySelector('#ordClose').onclick = close

  const text = () => {
    const svc = sheet.querySelector('#ordService').value
    const name = sheet.querySelector('#ordName').value.trim()
    const phone = sheet.querySelector('#ordPhone').value.trim()
    const note = sheet.querySelector('#ordNote').value.trim()
    return `طلب خدمة من شغلانة\nالخدمة: ${svc}${name ? `\nالاسم: ${name}` : ''}${phone ? `\nالموبايل: ${phone}` : ''}${note ? `\nالتفاصيل: ${note}` : ''}`
  }
  // طلب خدمة من غير وسيلة تواصل مش طلب — الاسم والرقم والتفاصيل إجباريين.
  const check = () => {
    const name = sheet.querySelector('#ordName').value.trim()
    const phone = sheet.querySelector('#ordPhone').value.trim()
    const note = sheet.querySelector('#ordNote').value.trim()
    if (!name) { toast('اكتب اسمك الأول'); sheet.querySelector('#ordName').focus(); return false }
    if (!phone) { toast('رقم الموبايل مطلوب — عشان نقدر نرد عليك'); sheet.querySelector('#ordPhone').focus(); return false }
    if (!/^[+0-9][0-9\s\-()]{7,}$/.test(phone)) { toast('رقم الموبايل شكله مش مظبوط — اكتبه بالأرقام'); sheet.querySelector('#ordPhone').focus(); return false }
    if (!note) { toast('اكتب تفاصيل الطلب الأول'); sheet.querySelector('#ordNote').focus(); return false }
    return true
  }
  const ordStatus = sheet.querySelector('#ordStatus')
  const setStatus = (txt, ok) => {
    ordStatus.hidden = false
    ordStatus.textContent = txt
    ordStatus.style.color = ok ? 'var(--ok, #0a7d4f)' : 'var(--warn, #a2540a)'
    ordStatus.style.fontWeight = '600'
  }
  const ordSend = sheet.querySelector('#ordSend')
  ordSend.onclick = async () => {
    if (!check()) return
    const svc = sheet.querySelector('#ordService').value
    const name = sheet.querySelector('#ordName').value.trim()
    const phone = sheet.querySelector('#ordPhone').value.trim()
    const note = sheet.querySelector('#ordNote').value.trim()
    ordSend.disabled = true
    const keep = ordSend.textContent
    ordSend.textContent = T('بنبعت…', 'Sending…')
    const res = await submitForm('service-order', { service: svc, name, phone, note, page: location.href }, { title: 'طلب خدمة من شغلانة', text: text() })
    ordSend.disabled = false
    ordSend.textContent = keep
    if (res.ok) {
      setStatus(T('وصل الطلب. أكرم هيرد عليك على الرقم اللي كتبته.', 'Request received. Akram will reply on the number you gave.'), true)
      sheet.querySelector('#ordNote').value = ''
    } else if (res.route === 'whatsapp') {
      setStatus(T('الفورم مش شغال على الاستضافة دي، فبنجهّز لك واتساب والطلب مكتوب جوه — دوس إرسال هناك وهيوصل لأكرم على طول.', 'This form cannot post on this host, so WhatsApp opens with your request already written — press send there and it reaches Akram.'), false)
      setTimeout(() => { if (res.url) location.href = res.url }, 700)
    } else if (res.route === 'mailto') {
      setStatus(T('الفورم مش شغال على الاستضافة دي، ففتحنا لك الإيميل والطلب مكتوب جوه — ابعته وهيوصل.', 'This form cannot post on this host, so your email app opened with the request written — send it and it arrives.'), false)
    } else {
      setStatus(T('الإرسال ما نجحش. انسخ الطلب وابعته على واتساب من الزرار اللي تحت.', 'Sending failed. Copy the request and send it on WhatsApp with the button below.'), false)
    }
  }
  sheet.querySelector('#ordCopy').onclick = async () => {
    if (!check()) return
    try { await navigator.clipboard.writeText(text()); toast('اتنسخ — الصقه في أي مكان') } catch (e) { toast('المتصفح مش سامح بالنسخ') }
  }
  sheet.querySelector('#ordWhats').onclick = () => {
    if (!check()) return
    window.open(`https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent(text())}`, '_blank')
  }
  sheet.querySelector('#ordMail').onclick = () => {
    if (!check()) return
    const to = cfg.email || ownerEmail()
    const subject = 'طلب خدمة من شغلانة'
    location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text())}`
  }
}

/* ---- للشركات: انشر وظيفة ---- */
const GOVS = [
  { id: 'cairo', ar: 'القاهرة', en: 'Cairo' }, { id: 'giza', ar: 'الجيزة', en: 'Giza' },
  { id: 'alexandria', ar: 'الإسكندرية', en: 'Alexandria' }, { id: 'dakahlia', ar: 'الدقهلية', en: 'Dakahlia' },
  { id: 'sharqia', ar: 'الشرقية', en: 'Sharqia' }, { id: 'monufia', ar: 'المنوفية', en: 'Monufia' },
  { id: 'gharbia', ar: 'الغربية', en: 'Gharbia' }, { id: 'kafrelsheikh', ar: 'كفر الشيخ', en: 'Kafr El Sheikh' },
  { id: 'beheira', ar: 'البحيرة', en: 'Beheira' }, { id: 'damietta', ar: 'دمياط', en: 'Damietta' },
  { id: 'portsaid', ar: 'بورسعيد', en: 'Port Said' }, { id: 'ismailia', ar: 'الإسماعيلية', en: 'Ismailia' },
  { id: 'suez', ar: 'السويس', en: 'Suez' }, { id: 'northsinai', ar: 'شمال سيناء', en: 'North Sinai' },
  { id: 'southsinai', ar: 'جنوب سيناء', en: 'South Sinai' }, { id: 'fayoum', ar: 'الفيوم', en: 'Fayoum' },
  { id: 'benisuef', ar: 'بني سويف', en: 'Beni Suef' }, { id: 'minya', ar: 'المنيا', en: 'Minya' },
  { id: 'asyut', ar: 'أسيوط', en: 'Asyut' }, { id: 'sohag', ar: 'سوهاج', en: 'Sohag' },
  { id: 'qena', ar: 'قنا', en: 'Qena' }, { id: 'luxor', ar: 'الأقصر', en: 'Luxor' },
  { id: 'aswan', ar: 'أسوان', en: 'Aswan' }, { id: 'redsea', ar: 'البحر الأحمر', en: 'Red Sea' },
  { id: 'newvalley', ar: 'الوادي الجديد', en: 'New Valley' }, { id: 'matrouh', ar: 'مطروح', en: 'Matrouh' },
  { id: 'remote', ar: 'عن بعد', en: 'Remote' },
  { id: 'gulf', ar: 'الخليج (السعودية / الإمارات / الكويت / قطر)', en: 'Gulf (KSA / UAE / Kuwait / Qatar)' },
  { id: 'abroad', ar: 'برّه مصر (بلد تاني)', en: 'Outside Egypt (other country)' },
]
function moneyLabel(cur) {
  const c = String(cur || '').trim()
  if (!isEn()) return c
  if (/ج\.م|جنيه|EGP/i.test(c)) return 'EGP'
  return c
}
function govLabel(id) {
  const g = GOVS.find((x) => x.id === id)
  if (!g) return id || ''
  return isEn() ? g.en : g.ar
}

function companyPostCfg() {
  return (window.SHOGHLANA_CFG && window.SHOGHLANA_CFG.companyPost) || { price: '', currency: 'ج.م', days: 30, vodafone: '' }
}
function postPackages() {
  const cfg = companyPostCfg()
  if (Array.isArray(cfg.packages) && cfg.packages.length) return cfg.packages
  return [{ id: 'basic', price: cfg.price || '', days: cfg.days || 30, ar: { name: 'أساسي', desc: '', feats: [] }, en: { name: 'Basic', desc: '', feats: [] } }]
}
function pkgLabel(p, field) {
  const o = p && (isEn() ? p.en : p.ar)
  return (o && o[field]) || ''
}
function pkgMoney(p) {
  const cfg = companyPostCfg()
  return `${p.price} ${moneyLabel(cfg.currency)}`
}

/* ---- الإعلان المجاني الأول: زرار + شروط في سطر ---- */
function freeAdBlock() {
  const wa = orderConfig().whatsapp || BUY.whatsapp
  const msg = 'عايز أول إعلان مجاني على شغلانة\nاسم الشركة: \nالوظيفة: \nعدد الموظفين: '
  return `<section class="card" style="margin:0 0 12px;border:1.5px solid var(--accent)">
    <div style="font-weight:800;font-size:16px;margin-bottom:4px">أول إعلان مجاني</div>
    <p class="small muted" style="margin:0 0 10px">للشركات الصغيرة اللي بتوظّف لأول مرة: بنكتب الإعلان وننزّله ٣٠ يوم — ببلاش.</p>
    <a class="btn block" href="https://wa.me/${wa}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">اطلب الإعلان المجاني على واتساب</a>
    <p class="tiny muted" style="margin:8px 0 0">الشروط: أقل من ١٠ موظفين · إعلان واحد · أول مرة تنشر معانا.</p>
  </section>`
}

function renderPricing() {
  const cfg = companyPostCfg()
  const pkgs = postPackages()
  app.innerHTML = `
    <div class="pagehead"><h1>${T('انشر وظيفتك على شغلانة', 'Post your job on Shoghlana')}</h1><p>${T('أسعار النشر على بورد شغلانة بالجنيه المصري — الدفع فودافون كاش، والوظيفة بتظهر بعد تأكيد الدفع.', 'Listing prices on the Shoghlana board in Egyptian pounds — paid by Vodafone Cash, live once payment is confirmed.')}</p></div>
    ${freeAdBlock()}
    <div class="pkg-grid">
      ${pkgs.map((p) => `<section class="card pkg">
        <div class="pkg-name">${esc(pkgLabel(p, 'name'))}</div>
        <div class="pkg-price">${esc(pkgMoney(p))}</div>
        <div class="tiny muted" style="margin:2px 0 8px">${esc(pkgLabel(p, 'desc'))}</div>
        <ul class="pkg-feats">${(pkgLabel(p, 'feats') || []).map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
        <a class="btn block" href="#/post-job/${encodeURIComponent(p.id)}">${T('اختار الباقة', 'Choose this')}</a>
      </section>`).join('')}
    </div>
    <p class="tiny muted" style="text-align:center;margin-top:12px">${T('الدفع فودافون كاش على', 'Payment by Vodafone Cash to')} ${payTo()}</p>`
}


/* ---- خدمة «إحنا بننشر وظيفتك» — بيع خدمة، مش مساحة إعلانية ---- */
function renderServiceOffer() {
  const cfg = orderConfig()
  const wa = cfg.whatsapp || BUY.whatsapp
  const tiers = [
    {
      id: '1000', price: '١٠٠٠ ج.م',
      ar: ['نكتب الإعلان: العنوان، الوصف، المتطلبات، المكان.', 'الإعلان ينزل على شغلانة ٣٠ يوم بشارة «إعلان مدفوع».', 'بننشره في جروبات الوظايف على فيسبوك اللي نوصلها، وعلى Dubizzle / OLX.', 'نبعتلك ملخص بكل اللي قدّم ووسيلة تواصله.', 'تعديل واحد مجاني.', 'بنأكد التحويلات من ٩ الصبح لـ٩ بالليل — وعادة في خلال ساعة.'],
      en: ['We write the ad: title, description, requirements, location.', 'It goes live on Shoghlana for 30 days with a paid-listing badge.', 'We post it in the Facebook job groups we can reach, and on Dubizzle / OLX.', 'You get a summary of everyone who applied and how to reach them.', 'One free edit.', 'We confirm transfers 9am to 9pm, usually within the hour.'],
    },
    {
      id: '1500', price: '١٥٠٠ ج.م',
      ar: ['كل اللي في باقة ١٠٠٠.', 'بنفرز المتقدمين ونبعتلك قائمة مختصرة، وكل واحد بوسيلة تواصله.', 'تعديلين مجانيين.', 'متابعة معاك ٣٠ يوم لحد ما تقرر.', 'بنأكد التحويلات من ٩ الصبح لـ٩ بالليل — وعادة في خلال ساعة.'],
      en: ['Everything in the 1,000 package.', 'We screen the applicants and send a shortlist, each with their contact route.', 'Two free edits.', 'We follow up with you for 30 days until you decide.', 'We confirm transfers 9am to 9pm, usually within the hour.'],
    },
  ]
  const waLink = (t) => `https://wa.me/${wa}?text=${encodeURIComponent(`عايز خدمة نشر وظيفة — باقة ${t.id} جنيه`)}`
  app.innerHTML = `<div class="pagehead"><h1>${T('إحنا بننشر وظيفتك', 'We post the job for you')}</h1>
    <p>${T('مرة واحدة. ٣٠ يوم. من غير اشتراك ومن غير ارتباط شهور.', 'One payment. 30 days. No subscription, no months-long commitment.')}</p></div>
    <div class="offer-grid">
      ${tiers.map((t) => `<section class="card offer-card">
        <div class="offer-price">${esc(t.price)}</div>
        <div class="tiny muted" style="margin-bottom:8px">${T('مرة واحدة · ٣٠ يوم', 'one payment · 30 days')}</div>
        <ul class="offer-list">${(isEn() ? t.en : t.ar).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        <a class="btn block" href="${waLink(t)}" target="_blank" rel="noopener">${T('اطلب الباقة دي على واتساب', 'Order this on WhatsApp')}</a>
      </section>`).join('')}
    </div>
    <section class="card" style="margin-top:12px">
      <div style="font-weight:700;margin-bottom:6px">${T('بنقولها صريحة قبل ما تدفع', 'Straight with you before you pay')}</div>
      <p class="small muted" style="margin:0 0 8px">${T('إحنا موقع جديد، ومعندناش جمهور كبير لسه. فمش بنوعدك بعدد متقدمين، ومش بنضمن إن حد يتعيّن.', 'We are a new site with no big audience yet. So we do not promise a number of applicants, and we do not guarantee anyone gets hired.')}</p>
      <p class="small muted" style="margin:0">${T('اللي بنضمنه: إعلانك يكتب صح، وينشر فعلاً على القنوات المذكورة، ويفضل ظاهر ٣٠ يوم، وإننا نرد عليك في الميعاد المكتوب. الاختيار والمقابلات مسؤوليتك.', 'What we do guarantee: your ad is written properly, it really goes out on the channels listed, it stays live for 30 days, and we reply within the stated time. Choosing and interviewing is your job.')}</p>
    </section>
    <section class="card" style="margin-top:12px">
      <div style="font-weight:700;margin-bottom:6px">${T('إزاي بنشتغل', 'How it works')}</div>
      <ol class="offer-steps">
        <li>${T('تبعتلنا الوظيفة على واتساب: الشغلانة، المكان، والمتطلبات.', 'Send us the job on WhatsApp: the role, the place, and the requirements.')}</li>
        <li>${T('نبعتلك الإعلان مكتوب قبل النشر، تعدّله براحتك.', 'We send you the ad written before it goes out; change what you like.')}</li>
        <li>${T('تدفع فودافون كاش على', 'You pay by Vodafone Cash to')} ${payTo()}.</li>
        <li>${T('بننشر خلال ساعات من تأكيد الدفع — مش فورًا.', 'We publish within hours of the payment being confirmed — not instantly.')}</li>
      </ol>
      <p class="tiny muted" style="margin:8px 0 0"><a href="#/posting-terms">${T('شروط النشر والاسترداد', 'Publishing and refund terms')}</a></p>
    </section>
    <a class="btn secondary block" href="mailto:${esc(cfg.email || '')}?subject=${encodeURIComponent('خدمة نشر وظيفة')}" style="margin-top:12px">${T('أو ابعت بالإيميل', 'Or send by email')}</a>`
}

/* ---- صفحة الطلب: رقم، حالة، وكل تفاصيله ---- */
function renderMyOrder() {
  const no = String(route.param || '').trim().toUpperCase()
  const all = store.get('postRequests', [])
  const o = all.find((x) => String(x.no || '').toUpperCase() === no)
  const cfg = companyPostCfg()
  const wa = orderConfig().whatsapp || BUY.whatsapp
  if (!o) {
    app.innerHTML = `<div class="pagehead"><h1>${T('الطلب مش موجود على الجهاز ده', 'This order is not on this device')}</h1>
      <p>${T('رقم الطلب', 'Order number')} <b dir="ltr">${esc(no || '—')}</b> ${T('مش محفوظ هنا. الطلبات بتتحفظ على الجهاز اللي اتبعتت منه — لو بعتّها من موبايل تاني، ابعتلنا الرقم على واتساب وإحنا نلاقيه.', 'is not saved here. Orders are kept on the device that sent them — if you sent it from another phone, message us the number on WhatsApp and we will find it.')}</p>
      <a class="btn block" href="https://wa.me/${wa}?text=${encodeURIComponent('رقم طلبي: ' + (no || ''))}" target="_blank" rel="noopener">${T('ابعتلنا الرقم على واتساب', 'Send us the number on WhatsApp')}</a>
      <a class="btn secondary block" href="#/companies">${T('رجوع', 'Back')}</a></div>`
    return
  }
  const pubJob = (state.jobs || []).find((j) => j && j.orderNo && String(j.orderNo).toUpperCase() === no)
  const when = new Date(o.at)
  const dateStr = isNaN(when) ? '' : when.toLocaleDateString(isEn() ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })
  app.innerHTML = `<div class="pagehead"><h1>${T('طلبك', 'Your order')}</h1><p>${T('رقم الطلب', 'Order number')} <b dir="ltr">${esc(o.no || no)}</b>${dateStr ? ` · ${esc(dateStr)}` : ''}</p></div>
    <section class="card">
      <div class="state state--wait">${T('بانتظار التحويل', 'Waiting for the transfer')}</div>
      <p class="small muted" style="margin:6px 0 12px">${T('حوّل', 'Send')} <b>${esc(o.price || '')} ${T('ج.م', 'EGP')}</b> ${T('فودافون كاش على', 'by Vodafone Cash to')} ${payTo()} ${T('واكتب رقم الطلب في رسالة التحويل. بنأكد التحويلات من ٩ الصبح لـ٩ بالليل — وعادة في خلال ساعة، وبعدها الإعلان ينزل.', 'and put the order number in the transfer message. We confirm transfers 9am to 9pm, usually within the hour, and the ad goes live after that.')}</p>
      <a class="btn block" href="https://wa.me/${wa}?text=${encodeURIComponent('أنا حوّلت طلب رقم ' + (o.no || no) + ' — ' + (o.company || ''))}" target="_blank" rel="noopener">${T('قولنا إنك حوّلت', 'Tell us you sent it')}</a>
    </section>
    <section class="card">
      <div class="section-title" style="margin-top:0">${T('تفاصيل الطلب', 'Order details')}</div>
      <p class="small" style="margin:0 0 6px"><b>${esc(o.company || '')}</b> — ${esc(o.title || '')}</p>
      <p class="small muted" style="margin:0 0 6px">${T('الباقة', 'Package')}: ${esc(o.pkgName || '')} · ${esc(o.price || '')} ${T('ج.م', 'EGP')}</p>
      <p class="small muted" style="margin:0 0 6px">${T('المكان', 'Location')}: ${esc(govLabel(o.gov))}</p>
      ${o.apply ? `<p class="small muted" style="margin:0 0 6px">${T('التقديم', 'Apply')}: <span dir="ltr">${esc(o.apply)}</span></p>` : ''}
      ${o.email ? `<p class="small muted" style="margin:0 0 6px">${T('إيميل', 'Email')}: <span dir="ltr">${esc(o.email)}</span></p>` : ''}
      ${o.phone ? `<p class="small muted" style="margin:0">${T('موبايل', 'Phone')}: <span dir="ltr">${esc(o.phone)}</span></p>` : ''}
    </section>
    ${pubJob ? `<section class="card"><div class="section-title" style="margin-top:0">${T('أرقام الإعلان', 'Listing numbers')}</div><p class="small muted" id="moStats" style="margin:0">${T('بنجيب الأرقام…', 'Loading the numbers…')}</p></section>` : ''}
    <button class="btn secondary block" id="moCopy">${T('انسخ نص الطلب', 'Copy the order text')}</button>
    <a class="btn secondary block" href="#/companies">${T('رجوع', 'Back')}</a>`
  const c = $('#moCopy')
  if (c) c.onclick = async () => {
    try { await navigator.clipboard.writeText(o.text || ''); toast('اتنسخ') } catch (e) { toast('المتصفح مش سامح بالنسخ') }
  }
  if (pubJob) loadListingStats(pubJob)
}

// عدّاد الإعلان المدفوع: رقمين بس (فتح الصفحة ودوسة التقديم).
// لو الخدمة وقعت، بنقول إن الأرقام مش متاحة — الصفحة نفسها ماتتأثرش.
async function loadListingStats(job) {
  const el = $('#moStats')
  if (!el) return
  const B = 'https://abacus.jasoncameron.dev', NS = 'shoghlana-paid', K = slugFor(job)
  const get = async (suffix) => {
    const r = await fetch(`${B}/get/${NS}/${K}${suffix}`, { cache: 'no-store' })
    if (!r.ok) throw new Error('stats ' + r.status)
    const d = await r.json()
    return Number(d && d.value ? d.value : 0)
  }
  try {
    const [v, a] = await Promise.all([get('-v'), get('-a')])
    const times = (n) => (n === 1 ? 'مرة واحدة' : n === 2 ? 'مرتين' : `${n} مرة`)
    const who = (n) => (n === 0 ? 'ولا واحد' : n === 1 ? 'واحد' : n === 2 ? 'اتنين' : `${n} واحد`)
    el.innerHTML = T(`الإعلان اتفتح <b>${times(v)}</b>، و<b>${who(a)}</b> دوس على زرار التقديم.`,
      `The listing was opened <b>${v}</b> times and <b>${a}</b> clicked apply.`)
  } catch (e) {
    el.textContent = T('الأرقام مش متاحة دلوقتي — جرّب تحديث الصفحة بعد شوية.', 'Numbers are unavailable right now — refresh in a little while.')
  }
}

function renderCompanies() {
  const cfg = companyPostCfg()
  const pkgs = postPackages()
  const cheapest = pkgs.reduce((a, b) => (Number(a.price) <= Number(b.price) ? a : b), pkgs[0])
  app.innerHTML = `
    <div class="pagehead"><h1>${T('للشركات', 'For companies')}</h1><p>${T('انشر وظيفتك عند ناس بتدوّر شغل بجد.', 'Post your job to people who are really looking.')}</p></div>
    <a class="btn block" href="#/demo/board" style="margin-bottom:10px">${T('شوف بورد تجريبي باسم شركة', 'See a demo company board')} ↗</a>
    ${freeAdBlock()}
    <section class="card">
      <div style="font-weight:700;margin-bottom:8px">${T('اللي بتاخده', 'What you get')}</div>
      <ul style="margin:0;padding-inline-start:18px;line-height:1.95">
        <li>${T('وظيفتك تظهر في الفيد عند الباحثين في نفس المحافظة أو «عن بعد».', 'Your job shows in the feed for candidates in the same governorate or remote.')}</li>
        <li>${T(`${cheapest.days || 30} يوم ظهور، وبعدها بتتشال لوحدها.`, `${cheapest.days || 30} days live, then it comes down on its own.`)}</li>
        <li>${T('كل متقدم بيبعتلك على الإيميل أو اللينك اللي تكتبه إنت — مفيش وسيط.', 'Every applicant reaches you on your own email or link — no middleman.')}</li>
        <li>${T('الوظيفة مابتظهرش غير بعد تأكيد الدفع.', 'The job only goes live after the payment is confirmed.')}</li>
      </ul>
      <p class="tiny muted" style="margin-bottom:0">${T('الباقات من', 'Packages from')} <b>${esc(pkgMoney(cheapest))}</b> · ${T('الدفع فودافون كاش على', 'payment by Vodafone Cash to')} ${payTo()}</p>
    </section>
    <a class="btn block" href="#/service" style="margin-top:12px">${T('مش فاضي تنشر بنفسك؟ إحنا نعملها — من ١٠٠٠ ج.م', 'No time to post it yourself? We do it — from 1,000 EGP')}</a>
    <a class="btn secondary block" href="#/pricing" style="margin-top:8px">${T('انشر وظيفتك على شغلانة — الأسعار', 'Post your job on Shoghlana — prices')}</a>
    <button class="btn secondary block" id="goPost" style="margin-top:8px">${T('انشر وظيفة', 'Post a job')}</button>
`
  const b = $('#goPost')
  if (b) b.onclick = () => { location.hash = '#/post-job' }
}

function renderPostJob() {
  const cfg = companyPostCfg()
  const pkgs = postPackages()
  let picked = pkgs.find((p) => p.id === route.param) || pkgs.find((p) => p.id === 'standard') || pkgs[0]
  app.innerHTML = `
    <div class="pagehead"><h1>${T('انشر وظيفة', 'Post a job')}</h1><p>${T('اختار الباقة، املأ البيانات، وبعد تأكيد الدفع الوظيفة تظهر للباحثين.', 'Pick a package, fill the details, and the job goes live once the payment is confirmed.')}</p></div>
    <section class="card">
      <div class="section-title" style="margin-top:0">${T('الباقة', 'Package')}</div>
      <div class="pkg-pick" id="pjPkgs">
        ${pkgs.map((p) => `<button class="pkg-opt ${p.id === picked.id ? 'on' : ''}" data-pkg="${esc(p.id)}">
          <span class="po-name">${esc(pkgLabel(p, 'name'))}</span>
          <span class="po-price">${esc(pkgMoney(p))}</span>
          <span class="po-days">${T(`${p.days} يوم`, `${p.days} days`)}</span>
        </button>`).join('')}
      </div>
      <p class="tiny muted" style="margin:8px 0 0" id="pjPkgDesc">${esc(pkgLabel(picked, 'desc'))}</p>
    </section>
    <section class="card">
      <label class="field"><span>اسم الشركة</span><input id="pjCompany" type="text" placeholder="مثال: شركة النيل للتوريدات"></label>
      <label class="field"><span>الوظيفة</span><input id="pjTitle" type="text" placeholder="مثال: محاسب خبرة سنتين"></label>
      <label class="field"><span>المحافظة</span><select id="pjGov">${GOVS.map((g) => `<option value="${g.id}">${esc(isEn() ? g.en : g.ar)}</option>`).join('')}</select></label>
      <label class="field"><span>الراتب (اختياري)</span><input id="pjSalary" type="text" placeholder="مثال: 8,000 – 10,000 ج.م"></label>
      <label class="field"><span>طريقة التقديم</span><input id="pjApply" type="text" dir="ltr" placeholder="jobs@company.com أو لينك التقديم"></label>
      <label class="field"><span>إيميل للتواصل <b class="req">*</b> <i class="tiny muted">(أو رقم موبايل)</i></span><input id="pjEmail" type="email" dir="ltr" placeholder="jobs@company.com"></label>
      <label class="field"><span>رقم للتواصل <b class="req">*</b> <i class="tiny muted">(أو إيميل)</i></span><input id="pjPhone" type="tel" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx"></label>
      <label class="field"><span>تفاصيل مختصرة (اختياري)</span><textarea id="pjNote" style="min-height:80px" placeholder="سطرين عن الوظيفة والمتطلبات."></textarea></label>
      <button class="btn secondary block" id="pjPreview">${T('شوف شكل الإعلان قبل الدفع', 'See the listing before you pay')}</button>
      <div id="pjPreviewBox" hidden style="margin:10px 0"></div>
      <button class="btn block" id="pjSend">${T('ابعت الطلب', 'Send the request')} · <span id="pjPrice">${esc(pkgMoney(picked))}</span></button>
      <p class="tiny muted" style="margin-bottom:0">${T('الدفع فودافون كاش على', 'Payment by Vodafone Cash to')} ${payTo()} · ${T('الوظيفة بتظهر خلال ساعات من تأكيد الدفع — مش فورًا.', 'The job goes live within hours of the payment being confirmed — not instantly.')}</p>
      <p class="tiny" style="margin-bottom:0"><a href="#/posting-terms">${T('شروط النشر والاسترداد', 'Publishing and refund terms')}</a></p>
    </section>`
  $$('#pjPkgs .pkg-opt').forEach((b) => b.onclick = () => {
    picked = pkgs.find((p) => p.id === b.dataset.pkg) || picked
    $$('#pjPkgs .pkg-opt').forEach((x) => x.classList.toggle('on', x === b))
    const d = $('#pjPkgDesc'); if (d) d.textContent = pkgLabel(picked, 'desc')
    const pr = $('#pjPrice'); if (pr) pr.textContent = pkgMoney(picked)
  })
  const val = (id) => ($(id) ? $(id).value.trim() : '')
  const pvBtn = $('#pjPreview')
  if (pvBtn) pvBtn.onclick = () => {
    const box = $('#pjPreviewBox')
    const gid = val('#pjGov')
    const job = {
      id: 'preview', title: val('#pjTitle') || T('اسم الوظيفة', 'Job title'),
      company: val('#pjCompany') || T('اسم الشركة', 'Company'),
      location: govLabel(gid), remote: gid === 'remote', category: 'other',
      publishedAt: new Date().toISOString(), paid: true, tags: [], url: val('#pjApply'),
    }
    box.hidden = false
    box.innerHTML = `<div class="section-title" style="margin-top:0">${T('كده هيبان في الفيد', 'This is how it shows in the feed')}</div>`
      + jobCard(job).replace(/href="#\/job\/[^"]*"/, 'href="javascript:void(0)"')
      + `<p class="tiny muted" style="margin:6px 0 0">${T('ده بالظبط اللي الباحث هيشوفه قبل ما يفتح الإعلان.', 'This is exactly what a candidate sees before opening it.')}</p>`
    box.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
  const send = $('#pjSend')
  if (send) send.onclick = async () => {
    const v = val
    const company = v('#pjCompany'), title = v('#pjTitle')
    if (!company || !title) { toast('اسم الشركة والوظيفة مطلوبين'); return }
    if (!v('#pjApply')) { toast('اكتب طريقة التقديم'); return }
    if (!v('#pjEmail') && !v('#pjPhone')) { toast('سيب إيميل أو رقم موبايل للتواصل — لازم وسيلة نوصل بيها'); return }
    if (v('#pjPhone') && !/^[+0-9][0-9\s\-()]{7,}$/.test(v('#pjPhone'))) { toast('رقم الموبايل شكله مش مظبوط — اكتبه بالأرقام'); return }
    const d0 = new Date()
    const orderNo = `SHG-${String(d0.getFullYear()).slice(2)}${String(d0.getMonth() + 1).padStart(2, '0')}${String(d0.getDate()).padStart(2, '0')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
    const lines = [
      'طلب نشر وظيفة — شغلانة',
      `رقم الطلب: ${orderNo}`,
      `الباقة: ${pkgLabel(picked, 'name')} — ${pkgMoney(picked)} (${picked.days} يوم)`,
      `الشركة: ${company}`,
      `الوظيفة: ${title}`,
      `المحافظة: ${govLabel(v('#pjGov'))}`,
      v('#pjSalary') ? `الراتب: ${v('#pjSalary')}` : '',
      `التقديم: ${v('#pjApply')}`,
      v('#pjEmail') ? `إيميل الشركة: ${v('#pjEmail')}` : '',
      v('#pjPhone') ? `للتواصل: ${v('#pjPhone')}` : '',
      v('#pjNote') ? `تفاصيل: ${v('#pjNote')}` : '',
    ].filter(Boolean).join('\n')

    // الطلب بيتحفظ عندك على الجهاز قبل أي حاجة — عشان لو البوب-أب اتقفل ماتضيعش
    const saved = { no: orderNo, at: new Date().toISOString(), pkg: picked.id, pkgName: pkgLabel(picked, 'name'), price: picked.price, company, title, gov: v('#pjGov'), email: v('#pjEmail'), phone: v('#pjPhone'), apply: v('#pjApply'), salary: v('#pjSalary'), note: v('#pjNote'), text: lines }
    const all = store.get('postRequests', [])
    all.unshift(saved)
    store.set('postRequests', all.slice(0, 50))
    state.lastPost = lines

    const copyAgain = async () => {
      try { await navigator.clipboard.writeText(lines); toast('اتنسخ تاني — الصقه في أي مكان') } catch (e) { toast('المتصفح مش سامح بالنسخ') }
    }
    const cfg2 = orderConfig()
    // الطلب بيتبعت لأكرم الأول — بعدها بس شاشة التأكيد. لو الإرسال فشل، الزائر بيعرف يبعته على واتساب.
    send.disabled = true
    const sentRes = await submitForm('post-job', {
      package: `${pkgLabel(picked, 'name')} (${picked.id})`,
      price: pkgMoney(picked),
      company, title,
      governorate: govLabel(v('#pjGov')),
      salary: v('#pjSalary'),
      apply: v('#pjApply'),
      email: v('#pjEmail'),
      phone: v('#pjPhone'),
      note: v('#pjNote'),
      page: location.href,
    }, { title: `طلب نشر وظيفة — ${title}`, text: lines })
    const sentOk = sentRes.ok
    // النسخ للكليبورد بعد الإرسال — عمره ما يعطّل الطلب
    try { await Promise.race([navigator.clipboard.writeText(lines), new Promise((r) => setTimeout(r, 1200))]) } catch (e) {}
    const fee = esc(pkgMoney(picked))
    app.innerHTML = `<div class="empty"><div class="big">${sentOk ? '✓' : '!'}</div>
      <h3>${sentOk ? T('وصل الطلب', 'Request received') : T('الإرسال ما نجحش', 'Sending failed')}</h3>
      <p class="orderno">${T('رقم الطلب', 'Order number')} <b dir="ltr">${esc(orderNo)}</b></p>
      <p class="tiny muted" style="margin-top:0">${T('اكتب الرقم ده في رسالة التحويل، وارجع ليه في أي وقت من اللينك اللي تحت.', 'Put this number in the transfer message, and come back to it any time from the link below.')}</p>
      <p>${sentOk
        ? T(`وصلنا طلب نشر «${esc(title)}» — باقة ${esc(pkgLabel(picked, 'name'))} بـ${fee}. حوّل ${fee} فودافون كاش على ${payTo()}، وأول ما الدفع يتأكد الوظيفة تنزل في الفيد.`,
          `We received your request to post «${esc(title)}» — ${esc(pkgLabel(picked, 'name'))} package at ${fee}. Send ${fee} by Vodafone Cash to ${payTo()}; the job goes live once the payment is confirmed.`)
        : T(`الطلب متحفظ عندك على الجهاز، ولسه ما وصلناش. فتحنا لك واتساب والطلب مكتوب جوه — لو مفتحش، اضغط «افتح واتساب» تحت. حوّل ${fee} فودافون كاش على ${payTo()}.`,
          `Your request is saved on this device and has not reached us yet. WhatsApp opened with it written — if it did not open, use “Open WhatsApp” below. Send ${fee} by Vodafone Cash to ${payTo()}.`)}</p>
      <button class="btn" id="pjCopyAgain">${T('انسخ الطلب تاني', 'Copy the request again')}</button>
      <button class="btn secondary" id="pjMail">${T('ابعت بالإيميل', 'Send by email')}</button>
      <button class="btn" id="pjWhats">${sentOk ? T('ابعت نسخة على واتساب', 'Send a copy on WhatsApp') : T('ابعتها على واتساب دلوقتي', 'Send it on WhatsApp now')}</button>
      <a class="btn secondary" href="#/my-order/${encodeURIComponent(orderNo)}">${T('افتح الطلب', 'Open the order')}</a>
      <a class="btn secondary" href="#/companies">${T('رجوع', 'Back')}</a></div>`
    const ca = $('#pjCopyAgain')
    if (ca) ca.onclick = copyAgain
    const mail = $('#pjMail')
    if (mail) mail.onclick = () => {
      const to = companyPostCfg().email || getCV().email || ''
      const subj = T(`طلب نشر وظيفة — ${title}`, `Job posting request — ${title}`)
      window.location.href = `mailto:${to}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(lines)}`
    }
    const wa = $('#pjWhats')
    if (wa) wa.onclick = () => { try { window.open(`https://wa.me/${cfg2.whatsapp}?text=${encodeURIComponent(lines)}`, '_blank') } catch (e) {} }
  }
}


/* ---- شروط نشر الإعلانات المدفوعة ---- */
function renderPostingTerms() {
  const rows = isEn() ? [
    ['Who can post', 'Companies and business owners posting a real job in Egypt.'],
    ['Approval', 'Every listing is reviewed before it goes live. We reject anything misleading, duplicated, illegal, or asking candidates for money.'],
    ['Duration', 'A listing stays live for the package period (30 days) from the day it goes up, or until you ask us to take it down.'],
    ['Payment and timing', 'Payment is by Vodafone Cash. The listing goes live within a few hours of the payment being confirmed. This is not instant self-service.'],
    ['Refund', 'Full refund if we reject the listing before it is published. After publishing there is no refund if you decide to stop. If we take a listing down for our own reasons, you get a pro-rated refund for the remaining days.'],
    ['Taken down for a violation', 'If a listing is removed because it breaks these terms, there is no refund.'],
    ['Changes', 'One free edit during the listing period (title, description, salary, or apply link).'],
    ['Responsibility', 'We are responsible for publishing the listing correctly and for keeping it live for the package period. We are not responsible for hiring decisions, for who applies, or for replies to applicants.'],
    ['Contact', 'WhatsApp or email on the pricing page — we answer on working days.'],
  ] : [
    ['مين ينشر', 'الشركات وأصحاب الأعمال اللي عندهم وظيفة حقيقية في مصر.'],
    ['الموافقة', 'كل إعلان بنراجعه قبل النشر. بنرفض أي إعلان مضلل أو مكرر أو مخالف للقانون، أو بيطلب فلوس من المتقدمين.'],
    ['المدة', 'الإعلان بيفضل ظاهر مدة الباقة (٣٠ يوم) من يوم النشر، أو لحد ما تطلبوا شيله.'],
    ['الدفع والميعاد', 'الدفع فودافون كاش. الإعلان بينزل خلال ساعات من تأكيد الدفع — مش نشر فوري ذاتي.'],
    ['الاسترداد', 'استرداد كامل لو رفضنا الإعلان قبل النشر. بعد النشر مفيش استرداد لو قررتوا توقفوا. ولو شلنا الإعلان لسبب من عندنا، بيرجع ليكم بالتناسب عن الأيام الباقية.'],
    ['الشيل بسبب مخالفة', 'لو الإعلان اتشال لأنه خالف الشروط دي، مفيش استرداد.'],
    ['التعديل', 'تعديل واحد مجاني خلال مدة الإعلان (العنوان، الوصف، الراتب، أو لينك التقديم).'],
    ['المسؤولية', 'إحنا مسؤولين إن الإعلان ينشر صح ويفضل ظاهر مدة الباقة. مش مسؤولين عن قرارات التوظيف، ولا عن مين بيقدّم، ولا عن رد الشركة على المتقدمين.'],
    ['التواصل', 'واتساب أو إيميل من صفحة الأسعار — بنرد في أيام العمل.'],
  ]
  app.innerHTML = `<div class="pagehead"><h1>${T('شروط نشر الإعلانات المدفوعة', 'Paid listing terms')}</h1>
    <p>${T('مكتوبة قبل ما تدفع، مش بعدها.', 'Written before you pay, not after.')}</p></div>
    <section class="card">
      ${rows.map(([t, d]) => `<div style="padding:10px 0;border-bottom:1px solid var(--line)">
        <div style="font-weight:700;margin-bottom:3px">${esc(t)}</div>
        <div class="small muted">${esc(d)}</div>
      </div>`).join('')}
    </section>
    <a class="btn secondary block" href="#/pricing" style="margin-top:12px">${T('رجوع للباقات', 'Back to packages')}</a>`
}

function renderOrderPage() {
  app.innerHTML = `
    <div class="pagehead"><h1>اطلب خدمة</h1><p>تصميم أو موقع أو ريل — الطلب بيوصل لأكرم على طول.</p></div>
    <section class="card">
      <p style="margin-top:0">اختار الخدمة واكتب تفاصيلك، وهيوصلك رد بالسعر والمدة. الدفع فودافون كاش على <b dir="ltr">${esc(orderConfig().vodafone)}</b> بعد الاتفاق.</p>
      <button class="btn block" id="orderBtnPage">ابدأ الطلب</button>
    </section>
    <section class="card" style="margin-top:12px">
      <div style="font-weight:700;margin-bottom:6px">الخدمات</div>
      <ul style="margin:0;padding-inline-start:18px;line-height:1.9">${ORDER_SERVICES.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    </section>`
  const b = $('#orderBtnPage')
  if (b) b.onclick = () => openOrderSheet()
}

function renderAbout() {
  app.innerHTML = `
    <div class="pagehead"><h1>عن شغلانة</h1><p>وظائف من مصادر عامة، وسيرة ذاتية جاهزة.</p></div>
    <section class="card" style="margin-top:12px">
      <div class="section-title" style="margin-top:0">${T('بياناتك', 'Your data')}</div>
      <p class="small muted" style="margin-top:0">${T('كل حاجة (السيرة، التنبيهات، طلباتي، إعدادات الإيميل) محفوظة على جهازك إنت بس. مفيش سيرفر بيخزنها.', 'Everything (CV, alerts, my applications, email settings) is saved on your device only. No server stores it.')}</p>
      <button class="btn ghost" id="wipeAll">${T('امسح كل بياناتي', 'Delete all my data')}</button>
    </section>
    <section class="card">
      <p style="margin-top:0">شغلانة بتدور بنفسها على الوظائف اللي الشركات نزّلتها، من مصادر عامة معلنة — مفيش قايمة شركات إحنا مختارينها. بتفلتر بالعربي، بتوريك الجديد، وبتعملك سيرة ذاتية جاهزة للتقديم.</p>
      <h3 style="font-size:15px;margin:14px 0 6px">المصادر</h3>
      <ul class="small muted" style="margin:0;padding-inline-start:18px">
        <li>Workable — <span dir="ltr">jobs.workable.com</span> (23 دولة، مصر والخليج أولوية كل يوم)</li>
        <li>Remotive — <span dir="ltr">remotive.com</span></li>
        <li>Arbeitnow — <span dir="ltr">arbeitnow.com</span></li>
        <li>Jobicy — <span dir="ltr">jobicy.com</span></li>
        <li>Remote OK — <span dir="ltr">remoteok.com</span></li>
        <li>Himalayas — <span dir="ltr">himalayas.app</span></li>
        <li>We Work Remotely — <span dir="ltr">weworkremotely.com</span></li>
      </ul>
      <p class="tiny muted">كل وظيفة معاها لينك للمصدر الأصلي. مفيش إعلان بنعيد نشره كامل، ومفيش بيانات تواصل بنخترعها — اللي مش منشور في الإعلان بنقول عليه «مش منشور».</p>

      <h3 style="font-size:15px;margin:14px 0 6px">إزاي بيتم التقديم</h3>
      <p class="small muted">${T('البرنامج بيجهّز الإيميل والموضوع والنص والسي ڤي، وبيفتح تطبيق إيميلك عشان إنت تضغط إرسال. مفيش إرسال من سيرفر ومفيش تأكيد وصول تلقائي — وكل تقديم بيتسجل في «طلباتي» بحالته الحقيقية.', 'The app prepares the email, subject, body and CV, then opens your mail app so you press send yourself. Nothing is sent from a server and there is no automatic delivery confirmation — every application is logged in “My applications” with its real status.')}</p>

      <h3 style="font-size:15px;margin:14px 0 6px">وظائف النهاردة</h3>
      <p class="small muted">صفحة «وظائف النهاردة» بتعرض اللي نزل النهاردة بس، بتاريخه. الإشعار جوه البرنامج بيظهر على تاب الوظائف لحد ما تفتحه.</p>

      <h3 style="font-size:15px;margin:14px 0 6px">الخصوصية</h3>
      <p class="small muted">مفيش حسابات. المهنة والتنبيهات والسي ڤي وطلباتك بيتحفظوا في متصفح جهازك بس.</p>
      <p class="small muted">بيانات إيميلك بتتحفظ على جهازك بس، ومش بتتخزن عندنا. لو ربطت إيميلك، الباسورد بيمر على السيرفر وقت الإرسال وخلاص — مش بيتسجل ولا بيتحفظ.</p>

      <h3 style="font-size:15px;margin:14px 0 6px">السي ڤي</h3>
      <p class="small muted">الملف بيتولد على جهازك: نص حقيقي (مش صورة)، عمود واحد، من غير جداول ولا رسومات. النسخة الإنجليزية هي اللي بتتقرا صح في أنظمة تتبع المتقدمين (ATS) وبتتنسخ منها نصوص صح. النسخة العربية للطباعة والقراءة بالناس، ولو محتاج تنسخ نص منها أو تدخله نظام آلي، استخدم الإنجليزية.</p>

      <h3 style="font-size:15px;margin:14px 0 6px">البرنامج على شاشتك</h3>
      <p class="small muted">${isIOS ? 'من سفاري: زر المشاركة ← «إضافة إلى الشاشة الرئيسية».' : 'من قائمة المتصفح: «تثبيت التطبيق».'} بيفتح زي أي تطبيق، وبيشتغل من غير نت بآخر وظائف محفوظة.</p>
    </section>
    <section class="card" style="margin-top:12px">
      <div style="font-weight:700;margin-bottom:8px">شارك شغلانة</div>
      <p class="muted small" style="margin:0 0 10px">${T('ابعت اللينك لصاحبك اللي بيدوّر على شغل — ٢٤ ساعة ببلاش.', "Send the link to a friend who's job hunting — 24 hours free.")}</p>
      <button class="btn block" id="shareApp2">شارك البرنامج</button>
    </section>`
  const sb = $('#shareApp2')
  if (sb) sb.onclick = async () => {
    const data = { title: 'شغلانة — وظائف وسيرة ذاتية', text: 'برنامج بيلاقي وظائف النهاردة من مصر والخليج وأوروبا وأمريكا، ويعمل سيرة ذاتية جاهزة.', url: `${location.origin}/` }
    try {
      if (navigator.share) await navigator.share(data)
      else { await navigator.clipboard.writeText(data.url); toast('اتنسخ لينك البرنامج') }
    } catch {}
  }
  const wipe = $('#wipeAll')
  if (wipe) wipe.onclick = () => {
    if (!confirm(T('هتمسح السيرة والتنبيهات وطلباتي وإعدادات الإيميل من الجهاز. متأكد؟', 'This deletes your CV, alerts, applications and email settings from this device. Sure?'))) return
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('shoghlana')).forEach((k) => localStorage.removeItem(k))
      sessionStorage.removeItem('shoghlana.mailSession')
    } catch (e) {}
    toast(T('اتمسح كله من الجهاز', 'All your data was deleted'))
    setTimeout(() => location.reload(), 700)
  }
}

/* ---------------- boot ---------------- */
const BUY = { price: '299', currency: 'ج.م', period: 'سنة', whatsapp: '201098656650' }


/* ---- عرض البيع: بورد شركة تجريبي + جولة ٦٠ ثانية ---- */
const DEMO = {
  name: 'شركة النخبة للاستشارات',
  nameEn: 'Elite Consulting',
  tag: 'استشارات إدارية وتقنية — القاهرة والإسكندرية',
  brand: '#0f5132',
  brand2: '#1c7a4d',
  since: 2014,
  people: '+40',
}

function demoJobs(n) {
  const eg = state.jobs
    .filter((j) => j.region === 'eg' && j.title && j.location && j.id)
    .slice()
    .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0))
  const seen = new Set()
  const out = []
  for (const j of eg) {
    const k = String(j.title).toLowerCase().trim()
    if (seen.has(k)) continue
    seen.add(k)
    out.push(j)
    if (out.length >= (n || 7)) break
  }
  return out
}

function renderDemoBoard() {
  const jobs = demoJobs(7)
  if (!jobs.length) {
    app.innerHTML = `<div class="empty"><div class="big">…</div><p>${T('بنحمّل البورد…', 'Loading the board…')}</p></div>`
    setTimeout(render, 600)
    return
  }
  const cities = [...new Set(jobs.map((j) => (j.location || '').split(',')[0].trim()))].slice(0, 3)
  app.innerHTML = `
    <div class="demo-strip">${T('بورد تجريبي للعرض — الوظايف حقيقية من السوق ومعروضة بشكل ديمو', 'Demo board — real market jobs, shown as a sample')}</div>
    <header class="db-hero" style="--b:${DEMO.brand};--b2:${DEMO.brand2}">
      <div class="db-top">
        <div class="db-logo">ن</div>
        <div class="db-id">
          <h1>${esc(DEMO.name)}</h1>
          <p>${esc(DEMO.tag)}</p>
        </div>
      </div>
      <div class="db-stats">
        <span><b>${jobs.length}</b> ${T('وظيفة مفتوحة', 'open roles')}</span>
        <span><b>${cities.length}</b> ${T('محافظات', 'cities')}</span>
        <span><b>${esc(DEMO.people)}</b> ${T('موظف', 'people')}</span>
      </div>
      <div class="db-actions">
        <a class="btn db-btn" href="#/demo">${T('عايز بورد زيّ ده باسم شركتك؟', 'Want this board in your name?')}</a>
      </div>
    </header>
    <div class="db-head">
      <h2>${T('الوظايف المفتوحة', 'Open roles')} <span class="db-count">${jobs.length}</span></h2>
    </div>
    <div class="db-list">
      ${jobs.map((j) => `
        <a class="db-card" href="#/job/${encodeURIComponent(j.id)}">
          <div class="db-card-t"${dattr(j.title)}>${esc(j.title)}</div>
          <div class="db-card-foot">
            <div class="db-card-m">
              <span>${ICO.pin}${esc(shortLoc(j.location || ''))}</span>
              ${workModeOf(j) ? `<span>${ICO.desk}${esc(workModeOf(j))}</span>` : ''}
              <span>${ICO.clock}${timeAgo(j.publishedAt)}</span>
            </div>
            <span class="db-apply">${T('قدّم', 'Apply')} ←</span>
          </div>
        </a>`).join('')}
    </div>
    <section class="card db-foot">
      <div style="font-weight:800;margin-bottom:6px">${T('البورد ده مُدار بـ شغلانة', 'This board runs on Shoghlana')}</div>
      <p class="tiny muted" style="margin:0 0 10px">${T('اسمك، لوجوك، لونك، ووظايفك على لينك خاص بشركتك — والتقديمات بتوصلك على إيميلك مباشرة.', 'Your name, logo, colour and jobs on your own company link — applications land in your inbox.')}</p>
      <a class="btn block" href="#/demo">${T('شوف إزاي في ٦٠ ثانية', 'See how it works in 60 seconds')}</a>
    </section>`
}

function renderDemo() {
  const cfg = companyPostCfg()
  const pkgs = postPackages()
  const cheapest = pkgs.reduce((a, b) => (Number(a.price) <= Number(b.price) ? a : b), pkgs[0])
  const steps = [
    { n: T('١','1'), t: T('بنستلم بياناتك', 'We take your details'), d: T('اسم الشركة، اللوجو، اللون، والإيميل اللي التقديمات تروح عليه.', 'Company name, logo, colour, and the inbox applications should reach.') },
    { n: T('٢','2'), t: T('بنركّب البورد باسمك', 'We set the board up in your name'), d: T('لينك خاص بشركتك، بصفحة لكل وظيفة وزرار تقديم — جاهز في ٢٤ ساعة.', 'Your own company link, a page per job and an apply button — ready in 24 hours.') },
    { n: T('٣','3'), t: T('بنستورد وظايفك', 'We import your jobs'), d: T('ابعتلنا الوظايف أو اللينكات، وإحنا ننزّلها ونرتّبها على البورد.', 'Send us the jobs or the links, and we load and arrange them on the board.') },
    { n: T('٤','4'), t: T('بتبدأ تستقبل تقديمات', 'You start receiving applications'), d: T('كل متقدم بيوصلك على إيميلك، وبتشوف أرقام البورد من لوحتك.', 'Every applicant reaches your own inbox, and you see the board numbers from your dashboard.') },
  ]
  app.innerHTML = `
    <div class="pagehead">
      <h1>${T('بورد وظايف باسم شركتك في ٢٤ ساعة', 'A job board in your company name, in 24 hours')}</h1>
      <p>${T('٤ خطوات، ومفيش شغل عليك.', 'Four steps, and none of the work is yours.')}</p>
    </div>
    <ol class="steps">
      ${steps.map((s) => `<li class="step">
        <span class="step-n">${s.n}</span>
        <div><b>${esc(s.t)}</b><p class="tiny muted">${esc(s.d)}</p></div>
      </li>`).join('')}
    </ol>
    <a class="btn block" href="#/demo/board">${T('شوف البورد التجريبي دلوقتي', 'See the demo board now')} ↗</a>
    <a class="btn secondary block" href="https://hakayatkoki.surge.sh/jobboard/" target="_blank" rel="noopener" style="margin-top:8px">${T('الباقات والأسعار', 'Packages and prices')} ↗</a>
    <a class="btn ghost block" href="https://wa.me/${BUY.whatsapp}?text=${encodeURIComponent('عايز بورد وظايف باسم شركتي')}" target="_blank" rel="noopener" style="margin-top:8px">${T('كلّمنا على واتساب', 'Talk to us on WhatsApp')}</a>
    <section class="card" style="margin-top:14px">
      <div style="font-weight:800;margin-bottom:6px">${T('ليه ده بيفرق؟', 'Why it matters')}</div>
      <ul class="why">
        <li>${T('كل شركة بتشوف المنتج باسمها، مش ديمو عام.', 'Every company sees the product under its own name.')}</li>
        <li>${T('المرشح بيقدّم في خطوتين — مفيش تسجيل ولا حساب.', 'Candidates apply in two taps — no signup, no account.')}</li>
        <li>${T('التقديم بيوصلك على إيميلك إنت — مفيش وسيط.', 'Applications reach your own inbox — no middleman.')}</li>
      </ul>
      <p class="tiny muted" style="margin:10px 0 0">${T('الدفع فودافون كاش على', 'Payment by Vodafone Cash to')} ${payTo()}</p>
    </section>`
}

function renderPro() {
  const buyText = encodeURIComponent(T('عايز أفعّل شغلانة — ٢٩٩ ج.م في السنة', 'I want to activate Shoghlana — 299 EGP per year'))
  app.innerHTML = `<div class="lock">
    <div class="lock-card">
      <div class="lock-badge">${T('انتهت التجربة المجانية', 'Your free trial has ended')}</div>
      <h1>${T('فعّل شغلانة وكمّل', 'Activate Shoghlana to continue')}</h1>
      <p class="muted">${T('الـ٢٤ ساعة خلصت. التفعيل بيدوم على الجهاز ده.', 'The 24 hours are over. Activation stays on this device.')}</p>
      <div class="lock-price">${T('٢٩٩ ج.م', '299 EGP')} <span>/ ${T('سنة', 'year')}</span></div>
      <a class="btn block" href="https://wa.me/${BUY.whatsapp}?text=${buyText}" target="_blank" rel="noopener">${T('اشتري بفودافون كاش', 'Buy with Vodafone Cash')}</a>
      <div class="lock-alt">
        <a href="mailto:${ownerEmail()}?subject=${encodeURIComponent('تفعيل شغلانة')}">${T('إيميل', 'Email')}</a>
      </div>
      <p class="tiny muted">${T('الدفع فودافون كاش على', 'Payment by Vodafone Cash to')} ${payTo()} — ${T('وبعدها بيوصلك كود التفعيل.', 'you get the activation code right after.')}</p>
      <div class="lock-code">
        <label class="field"><span>${T('عندك كود؟', 'Have a code?')}</span>
          <input id="licCode" type="text" dir="ltr" placeholder="SHGA-XXXX-XXXX-XXXX-XXXX" autocomplete="off"></label>
        <button class="btn secondary block" id="licGo">${T('فعّل', 'Activate')}</button>
        <p class="tiny muted" id="licMsg"></p>
      </div>
      <p class="tiny muted" style="margin-bottom:0"><a href="#/">${T('رجّعني للوظايف', 'Back to the jobs')}</a></p>
    </div>
  </div>`
  const go = $('#licGo')
  const msg = $('#licMsg')
  const run = async () => {
    const code = ($('#licCode').value || '').trim()
    if (!code) { msg.textContent = T('اكتب الكود الأول', 'Enter the code first'); return }
    const r = await LIC().activate(code)
    if (r.ok) { toast(T('اتفعّل — أهلاً بيك', 'Activated — welcome')); location.hash = '#/'; location.reload() }
    else if (r.reason === 'used') msg.textContent = T('الكود ده اتستخدم قبل كده. كل كود بيتفعّل مرة واحدة.', 'That code was already used. Each code works once.')
    else msg.textContent = T('الكود مش صح. اتأكد منه وجرّب تاني.', 'That code is not right. Check it and try again.')
  }
  if (go) go.onclick = run
}

function searchedOnce() {
  if (state.query) return true
  return store.get('searchedOnce', false) === true
}
function licenseBanner() {
  if (!LIC() || !LIC().state.ready || LIC().state.level > 0) return ''
  if (!searchedOnce()) return ''   // الزائر لسه ما شافش قيمة — مانضغطش عليه بعدّاد
  const left = LIC().remaining()
  if (left <= 0) return ''
  return `<div class="trialbar" id="trialBar"><span>${T('٢٤ ساعة تجربة مجانية — فاضل', '24-hour free trial — left')} <b id="trialLeft">${LIC().fmt(left)}</b></span><a href="https://wa.me/${BUY.whatsapp}?text=${encodeURIComponent('عايز أفعّل شغلانة')}" target="_blank" rel="noopener">${T('اشتري', 'Buy')}</a></div>`
}
// Pro = حد فعّل بكود. كل حاجة أساسية شغالة ببلاش من غيره.
function isPro() {
  const l = LIC()
  return !!(l && l.state && l.state.level > 0)
}

function startLicenseWatch() {
  const paint = () => {
    if (!LIC()) return
    LIC().touch()
    const bar = $('#trialBar')
    if (bar) {
      const el = $('#trialLeft')
      const left = LIC().remaining()
      if (el) el.textContent = LIC().fmt(left)
      if (left <= 0) location.reload()
    }
    if (LIC().locked()) location.reload()
  }
  paint()
  setInterval(paint, 30000)
}

const LIC = () => window.SHOGHLANA_LICENSE

async function boot() {
  await loadConfig()
  // الترخيص أول حاجة: لو التجربة خلصت، مفيش أي محتوى خالص
  try { await LIC().init() } catch (e) {}
  if (LIC() && LIC().locked()) { renderPro(); return }
  startLicenseWatch()
  const savedProfile = profile()
  if (savedProfile) {
    if (savedProfile.scope) state.scope = savedProfile.scope
    if (savedProfile.category && savedProfile.category !== 'all' && CATEGORIES.some((c) => c.id === savedProfile.category)) state.category = savedProfile.category
  }
  parseHash()
  // أول زيارة (مفيش بروفايل) مش محتاجة تحميل الفيد كله: شاشة الإعداد بس.
  // الفيد بيتحمّل أول ما يختار شغله أو لو راجع وله بروفايل محفوظ.
  const hasProfile = !!profile()
  if (!hasProfile) state.loading = false
  render()
  if (hasProfile) {
    try {
      await loadSnapshot()
    } catch (e) {
      state.loading = false
      state.error = e.message
    }
    render()
  }
  refreshLive(false)
  // record visit after the first paint so "new since last visit" reflects this session
  // لو لسه بنحمّل الباقي، بنأجّل تعليم «اتشاف» لحد ما البيانات تكمل — وإلا وظايف قديمة هتظهر كجديدة
  setTimeout(() => { if (state.partial) state.pendingSeen = true; else markSeenNow() }, 4000)
}

// أي حاجة بتترندر بلغة (تواريخ، أعداد) بتتعاد باللغة الجديدة
window.__onLangChange = () => { try { render() } catch (e) {} }

// مفتاح لغة السي ڤي: تفويض على مستوى الصفحة، فبيشتغل مهما حصل re-render
app.addEventListener('click', (ev) => {
  // لازم button[data-lang] — لأن <html> نفسه عليه data-lang من طبقة اللغة
  const btn = ev.target && ev.target.closest ? ev.target.closest('button[data-lang]') : null
  if (!btn || !app.contains(btn)) return
  const next = btn.dataset.lang === 'en' ? 'en' : 'ar'
  const merged = { ...structuredClone(EMPTY_CV), ...(store.get('cv', null) || {}), lang: next }
  store.set('cv', merged)
  if (route && route.name === 'cv') renderCV()
})

window.addEventListener('hashchange', () => {
  parseHash()
  // أي شيت مفتوح بيقفل مع تغيير الصفحة — ممنوع يفضل فوق صفحة تانية
  document.querySelectorAll('body > .sheet').forEach((el) => el.remove())
  render()
  window.scrollTo({ top: 0 })
})

boot()
