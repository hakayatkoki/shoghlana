#!/usr/bin/env python3
"""كروت معاينة لكل وظيفة — صورة واحدة لكل صفحة، بألوان التطبيق.

    python3 scripts/make-cards.py <manifest.json> <out-dir> [--limit N] [--only-new DIR]

المانيفست بيتولّد من `build-seo.mjs` (data/cards.json) — يعني الـslug مصدره واحد،
مفيش نسخة تانية من دالة الـslug في بايثون.

الخط هو خط التطبيق نفسه (IBM Plex Sans Arabic) — مفيش شعار شركة ولا صورة من حد.
"""
import json, os, sys, time
from PIL import Image, ImageDraw, ImageFont
# PIL هنا متبني بـraqm، فبيشكّل العربي صح لوحده. مفيش reshaping يدوي —
# الـreshaping اليدوي بيكسر الخط لو الخط مش فيه Presentation Forms.
from PIL import features
HAS_RAQM = features.check('raqm')

# مجلد الخطوط: يتحدد من CARD_FONT_DIR، أو أول مسار موجود من دول (عشان السكربت يشتغل
# على شجرة اتبنت في مكان تاني، زي ما هي موجودة في dist/assets/fonts).
def _find_fonts():
    env = os.environ.get('CARD_FONT_DIR')
    cands = [env] if env else []
    here = os.path.dirname(os.path.abspath(__file__))
    cands += ['site/assets/fonts', 'assets/fonts', 'fonts',
              os.path.join(here, 'fonts'), os.path.join(here, 'assets', 'fonts')]
    for c in cands:
        if c and os.path.isfile(os.path.join(c, 'IBMPlexSansArabic-Bold.ttf')):
            return c
    raise SystemExit('make-cards: مالقيتش الخطوط — حط مجلد فيه IBMPlexSansArabic-Bold/Regular.ttf وحدده بـCARD_FONT_DIR')

FONT_DIR = _find_fonts()
BOLD = os.path.join(FONT_DIR, 'IBMPlexSansArabic-Bold.ttf')
REG = os.path.join(FONT_DIR, 'IBMPlexSansArabic-Regular.ttf')

W, H = 800, 420
BG = (246, 247, 249)
INK = (17, 24, 39)
MUTED = (107, 114, 128)
BLUE = (37, 99, 235)
WHITE = (255, 255, 255)

AR_RANGE = range(0x0600, 0x0700)


def shape(text):
    """بنرجّع النص زي ما هو؛ بس بنحدد اتجاهه (raqm بيتولى الشكل)."""
    return text or ''


def direction(text):
    return 'rtl' if any(ord(ch) in AR_RANGE for ch in (text or '')) else 'ltr'


def wrap(draw, text, font, max_w, max_lines):
    words = text.split()
    lines, cur = [], ''
    for w in words:
        trial = (cur + ' ' + w).strip()
        if draw.textlength(trial, font=font) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = w
            if len(lines) == max_lines:
                break
    if cur and len(lines) < max_lines:
        lines.append(cur)
    if len(lines) == max_lines:
        # لو فيه باقي، نقطّعه بثلاث نقط
        joined = ' '.join(lines)
        if len(joined.split()) < len(words):
            last = lines[-1]
            while last and draw.textlength(last + '…', font=font) > max_w:
                last = last[:-1]
            lines[-1] = last.rstrip() + '…'
    return lines


def card(job, out_path):
    img = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(img)
    f_brand = ImageFont.truetype(BOLD, 32)
    f_sub = ImageFont.truetype(REG, 17)
    f_title = ImageFont.truetype(BOLD, 44)
    f_meta = ImageFont.truetype(REG, 23)
    f_chip = ImageFont.truetype(BOLD, 18)
    f_small = ImageFont.truetype(REG, 15)

    # شريط علوي
    d.rectangle([0, 0, W, 8], fill=BLUE)

    # البراند (يمين، لأن الاتجاه عربي)
    brand = shape('شغلانة')
    d.text((W - 44, 34), brand, font=f_brand, fill=INK, anchor='ra', direction=direction(brand))
    d.text((W - 44, 74), 'وظائف وسيرة ذاتية', font=f_sub, fill=MUTED, anchor='ra', direction='rtl')

    # العنوان
    title_lines = wrap(d, shape(job.get('title') or ''), f_title, W - 88, 3)
    y = 140
    for line in title_lines:
        d.text((W - 64, y), line, font=f_title, fill=INK, anchor='ra', direction=direction(line))
        y += 56

    # الشركة والمكان
    meta = ' · '.join([x for x in [job.get('company') or '', job.get('location') or ''] if x])
    if meta:
        d.text((W - 44, y + 12), meta, font=f_meta, fill=MUTED, anchor='ra', direction=direction(meta))
        y += 44

    # شرايح الراتب / عن بعد
    chips = []
    if job.get('salary'):
        chips.append(shape(str(job['salary'])))
    if job.get('remote'):
        chips.append(shape('عن بعد'))
    x = W - 44
    for c in chips:
        tw = d.textlength(c, font=f_chip)
        pad = 12
        box = [x - tw - pad * 2, H - 92, x, H - 92 + 34]
        d.rounded_rectangle(box, radius=17, fill=(232, 238, 252))
        d.text((x - pad, H - 92 + 6), c, font=f_chip, fill=BLUE, anchor='ra', direction=direction(c))
        x -= (tw + pad * 2 + 12)

    # الفوتر
    d.rectangle([0, H - 38, W, H], fill=WHITE)
    d.text((W - 44, H - 28), 'hakayatkoki.github.io/shoghlana', font=f_small, fill=MUTED, anchor='ra')

    img.save(out_path, 'JPEG', quality=78, optimize=True, progressive=True)


def main():
    manifest = sys.argv[1]
    out_dir = sys.argv[2]
    limit = None
    only_missing = False
    region_filter = None
    args = sys.argv[3:]
    for i, a in enumerate(args):
        if a == '--limit':
            limit = int(args[i + 1])
        if a == '--missing':
            only_missing = True
        if a == '--region':
            region_filter = args[i + 1]
    jobs = json.load(open(manifest, encoding='utf-8'))
    os.makedirs(out_dir, exist_ok=True)
    made = skipped = 0
    generated = []
    t0 = time.time()
    for j in jobs:
        slug = j.get('slug')
        if not slug:
            continue
        if region_filter and j.get('region') != region_filter:
            continue
        path = os.path.join(out_dir, slug + '.jpg')
        if only_missing and os.path.exists(path):
            skipped += 1
            continue
        card(j, path)
        generated.append(slug)
        made += 1
        if limit and made >= limit:
            break
    dt = time.time() - t0
    total = sum(os.path.getsize(os.path.join(out_dir, f)) for f in os.listdir(out_dir) if f.endswith('.jpg'))
    n = len([f for f in os.listdir(out_dir) if f.endswith('.jpg')])
    avg = (total / n / 1024) if n else 0
    try:
        with open('/tmp/cards-generated.json', 'w', encoding='utf-8') as fh:
            json.dump(generated, fh)
    except Exception:
        pass
    print(f'cards: made {made}, skipped {skipped} in {dt:.1f}s · {n} files · {total/1024/1024:.1f} MB · avg {avg:.0f} KB')


if __name__ == '__main__':
    main()
