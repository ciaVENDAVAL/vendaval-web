"""Movement workshop dossier, Mónica Romero (CA/ES/EN) -> static/pdf/  (WeasyPrint)
Usage (from the repo root): python3 dossiers/movement-workshop/build.py [ca es en]
Text: dossiers/movement-workshop/<lang>.md · Photos: source-images/ (never cropped)."""
import re, sys, pathlib, tempfile
from PIL import Image, ImageOps
from weasyprint import HTML
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent)); import manual   # PDFs replaced by hand are kept (see dossiers/manual.py)

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
IMGSRC = ROOT/'source-images'
OUT = ROOT/'static'/'pdf'
TMP = pathlib.Path(tempfile.mkdtemp())

def norm(s): return re.sub(r'_+', '_', s.lower())
FILES = {norm(f.stem): f for f in IMGSRC.iterdir() if f.suffix.lower() in ('.jpg', '.jpeg', '.png')}

def prep(n):
    """copy a source photo (downscaled, rotated upright) into the temp folder; returns its path"""
    dst = TMP/f'{n}.jpg'
    if not dst.exists():
        im = ImageOps.exif_transpose(Image.open(FILES[norm(n)]))
        if n.startswith('logo'):
            dst = TMP/f'{n}.png'; im.thumbnail((1200, 1200)); im.save(dst); return dst
        im = im.convert('RGB'); im.thumbnail((1600, 1600)); im.save(dst, quality=82)
    return dst

W = 174.0  # content width mm (A4 210 - 2*18)
GAP = 3.0

def ar(n):
    w, h = Image.open(prep(n)).size
    return w / h

def row(names, width=W):
    ars = [ar(n) for n in names]
    h = (width - GAP * (len(names) - 1)) / sum(ars)
    imgs = ''.join(f'<img src="{prep(n).as_uri()}" style="height:{h:.2f}mm;width:{h*a:.2f}mm">' for n, a in zip(names, ars))
    return f'<div class="row">{imgs}</div>'

def mosaic(big, smalls, width=W, flip=False):
    """Big photo + stacked column of smaller ones, exact heights, no cropping."""
    aB = ar(big); S = sum(1 / ar(n) for n in smalls); k = len(smalls)
    w2 = (width - GAP - aB * GAP * (k - 1)) / (aB * S + 1)
    H = w2 * S + GAP * (k - 1); w1 = aB * H
    bigh = f'<img src="{prep(big).as_uri()}" style="height:{H:.2f}mm;width:{w1:.2f}mm">'
    col = ''.join(f'<img src="{prep(n).as_uri()}" style="width:{w2:.2f}mm;height:{w2/ar(n):.2f}mm">' for n in smalls)
    colh = f'<div class="col" style="width:{w2:.2f}mm">{col}</div>'
    return f'<div class="row">{colh + bigh if flip else bigh + colh}</div>'

COVER = 'hacer_visible_danza'

def css():
    return f"""
@page {{ size: A4; margin: 16mm 18mm 24mm 18mm; background:#f7f0e6;
  @bottom-center {{ content: element(foot); width: 210mm; }} }}
@page :first {{ margin: 0; background:#160709; @bottom-center {{ content: none; }} }}
:root {{ --wine:#7a1420; --gold:#d9a95b; --ink:#2a1215; --cream:#f7f0e6; }}
body {{ font-family: "DM Sans"; font-size: 10pt; line-height: 1.5; color: var(--ink); margin:0; }}
.foot {{ position: running(foot); background: var(--wine); color:var(--cream); font-size:7.5pt;
  padding: 3.5mm 12mm; display:flex; font-size:7pt; justify-content: space-between; }}
.foot b {{ color: var(--gold); font-weight:700; letter-spacing:.12em; display:block; font-size:6.5pt; }}
.cover {{ height:297mm; position:relative; color:var(--cream); overflow:hidden; }}
.cover img.photo {{ position:absolute; right:0; bottom:0; width:160mm; height:231.5mm; }}
.blob {{ position:absolute; top:0; left:0; width:150mm; padding:16mm 14mm 14mm 16mm;
  background: linear-gradient(180deg,#2a0a0e,#7a1420); border-bottom-right-radius:90mm; }}
.kicker {{ font-size:8pt; font-weight:700; letter-spacing:.2em; margin-bottom:6mm; }}
h1 {{ font-family:"Crimson Text"; font-weight:700; font-size:50pt; line-height:.95; margin:0; color:var(--cream); }}
h1 i {{ color:var(--gold); display:block; }}
.sub {{ font-family:"Crimson Text"; font-style:italic; font-size:16pt; margin:4mm 0 3mm; }}
.tags {{ color:var(--gold); font-size:7.5pt; font-weight:700; letter-spacing:.2em; }}
.coverbottom {{ margin-top:7mm; }}
.coverbottom .name {{ font-family:"Crimson Text"; font-size:15pt; font-style:italic; }}
.coverbottom small {{ display:block; font-size:7pt; letter-spacing:.18em; font-weight:700; color:var(--gold); }}
.keys {{ display:flex; gap:2mm; margin:0 0 6mm; }}
.keys div {{ flex:1; text-align:center; padding:4mm 1mm; background:var(--wine); color:var(--cream); }}
.keys div:nth-child(even) {{ background: var(--gold); color: var(--ink); }}
.keys b {{ display:block; font-family:"Crimson Text"; font-weight:700; font-size:26pt; line-height:1.05; }}
.keys span {{ font-size:7pt; font-weight:700; letter-spacing:.1em; text-transform:uppercase; }}
.intro p {{ font-family:"Crimson Text"; font-size:14pt; line-height:1.35; }}
h2 {{ font-family:"Crimson Text"; font-weight:700; font-size:24pt; line-height:1.1; color: var(--wine); margin: 7mm 0 2.5mm; }}
h2.first {{ margin-top: 0; }}
h3 {{ font-size:7.5pt; font-weight:700; letter-spacing:.2em; text-transform:uppercase; color: var(--wine);
  border-bottom: .4mm solid var(--gold); display:inline-block; padding:0 0 .6mm; margin: 4mm 0 2mm; }}
p {{ margin: 0 0 2.5mm; }}
ul {{ margin: 0 0 2mm; padding-left: 5mm; }}
li {{ margin-bottom: 1mm; }}
li::marker {{ color: var(--gold); }}
.row {{ display:flex; gap:{GAP}mm; margin: 4mm 0 0; }}
.row img {{ display:block; }}
.keep {{ break-inside: avoid; }}
.newpage {{ break-before: page; }}
.contact {{ background: linear-gradient(135deg,#2a0a0e,#7a1420); color:var(--cream); padding:7mm 8mm; margin-top:4mm; border-top-left-radius:20mm; }}
.contact p:first-child {{ font-family:"Crimson Text"; font-style:italic; }}
a {{ color: inherit; text-decoration: none; }}
p a, li a {{ color: var(--wine); border-bottom: .3mm solid var(--gold); }}
"""

LANG = {
 'es': dict(out='MonicaRomero_Hacer-visible-lo-invisible_ES.pdf',
   kicker='TALLER · LABORATORIO', sub='Movimiento, juego y autoconocimiento a través del arte',
   keys=[('16+', 'Años'), ('2–4', 'Horas o más'), ('15', 'Participantes máx.'), ('0', 'Experiencia previa')],
   foot=['CONTACTO', 'WHATSAPP', 'WEB'], who='Mónica Romero', title='Hacer visible lo invisible – Mónica Romero', t=('Hacer visible', 'lo invisible'), tags='CUERPO · MOVIMIENTO · JUEGO · ENCUENTRO', role='ARTISTA MULTIDISCIPLINARIA'),
 'ca': dict(out='MonicaRomero_Fer-visible-linvisible_CA.pdf',
   kicker='TALLER · LABORATORI', sub="Moviment, joc i autoconeixement a través de l'art",
   keys=[('16+', 'Anys'), ('2–4', 'Hores o més'), ('15', 'Participants màx.'), ('0', 'Experiència prèvia')],
   foot=['CONTACTE', 'WHATSAPP', 'WEB'], who='Mónica Romero', title="Fer visible l'invisible – Mónica Romero", t=('Fer visible', "l'invisible"), tags='COS · MOVIMENT · JOC · TROBADA', role='ARTISTA MULTIDISCIPLINÀRIA'),
 'en': dict(out='MonicaRomero_Making-the-invisible-visible_EN.pdf',
   kicker='WORKSHOP · LAB', sub='Movement, play and self-discovery through art',
   keys=[('16+', 'Ages'), ('2–4', 'Hours or more'), ('15', 'Participants max.'), ('0', 'Experience needed')],
   foot=['CONTACT', 'WHATSAPP', 'WEB'], who='Mónica Romero', title='Making the invisible visible – Mónica Romero', t=('Making the', 'invisible visible'), tags='BODY · MOVEMENT · PLAY · ENCOUNTER', role='MULTIDISCIPLINARY ARTIST'),
}

def inline(t):
    t = t.replace('&', '&amp;').replace('<', '&lt;')
    t = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', r'<a href="\2">\1</a>', t)
    t = re.sub(r'\*\*([^*]+)\*\*', r'<b>\1</b>', t)
    t = re.sub(r'\*([^*]+)\*', r'<i>\1</i>', t)
    # the name stays lowercase even in uppercase headings
    t = t.replace('tyle fernández', '<span class="nm">tyle fernández</span>')
    return t

def blocks(lines):
    out, ul = [], []
    def flush():
        if ul: out.append('<ul>' + ''.join(f'<li>{inline(x)}</li>' for x in ul) + '</ul>'); ul.clear()
    for l in lines:
        l = l.rstrip()
        if l.startswith('- '): ul.append(l[2:]); continue
        flush()
        if not l: continue
        if l.startswith('### '): out.append(f'<h3>{inline(l[4:])}</h3>')
        else: out.append(f'<p>{inline(l)}</p>')
    flush()
    return '\n'.join(out)

def after(code): return {3: row(['taller_hacer_visible_1'], 130)}
NEWPAGE = set()

def build(code):
    L = LANG[code]
    md = (HERE/f'{code}.md').read_text(encoding='utf-8')
    md = re.sub(r'<!--.*?-->', '', md, flags=re.S)
    head, *secs = re.split(r'^## ', md, flags=re.M)
    hl = head.strip().splitlines()
    h1 = hl[0][2:].strip()
    paras = [l for l in hl[1:] if l.strip() and not l.startswith('**')]
    support = [p for p in paras if p.startswith('*')]
    intro = [p for p in paras if not p.startswith('*')]
    t1, t2 = L['t'][0], L['t'][1]
    title_html = f'{t1}<i>{t2}</i>'
    keys = ''.join(f'<div><b>{a}</b><span>{b}</span></div>' for a, b in L['keys'])
    f = L['foot']
    foot = f"""<div class="foot"><div><b>{f[0]}</b>{L['who']}</div><div><b>{f[1]}</b><a href="https://wa.me/34695672908">+34 695 672 908</a></div><div><b>EMAIL</b><a href="mailto:imaginariodemonica@gmail.com">imaginariodemonica@gmail.com</a></div><div><b>{f[2]}</b><a href="https://imaginariodemonica.wordpress.com/">imaginariodemonica.wordpress.com</a></div><div><b>INSTAGRAM</b><a href="https://www.instagram.com/imaginariodemonica">@imaginariodemonica</a></div></div>"""
    last_photos = ''
    A = after(code)
    body = []
    n = len(secs)
    for i, s in enumerate(secs):
        title, *rest = s.splitlines()
        if False:  # no contact section (contact is in the footer)
            r = [x for x in rest if x.strip()]
            box = f'<p style="font-size:12pt;font-weight:800">{inline(r[0])}</p><p>' + '<br>'.join(inline(x) for x in r[1:]) + '</p>'
            body.append(f'<div>'
                        f'<div class="keep"><h2>{inline(title)}</h2><div class="contact">{box}</div></div></div>')
            continue
        cls = 'newpage' if i in NEWPAGE else ('keep' if i == 3 else '')
        h2c = ' class="first"' if i in NEWPAGE else ''
        body.append(f'<div class="{cls}"><h2{h2c}>{inline(title)}</h2>\n{blocks(rest)}\n<div class="keep">{A.get(i, "")}</div></div>')
    html = f"""<!doctype html><html lang="{code}"><head><meta charset="utf-8"><title>{L['title']}</title><style>{css()}</style></head><body>
{foot}
<div class="cover"><img class="photo" src="{prep(COVER).as_uri()}">
<div class="blob"><div class="kicker">{L['kicker']}</div><h1>{title_html}</h1><div class="sub">{L['sub']}</div><div class="tags">{L['tags']}</div><div class="coverbottom"><div class="name">Mónica Romero</div><small>{L['role']}</small></div></div></div>
<div class="newpage"><div class="keys">{keys}</div><div class="intro">{''.join(f'<p>{inline(p)}</p>' for p in intro)}</div></div>
{''.join(body)}
</body></html>"""
    out = OUT/L['out']
    if manual.skip(out): return
    HTML(string=html, base_url=str(TMP)).write_pdf(out)
    print(out.relative_to(ROOT))

if __name__ == '__main__':
    for c in (sys.argv[1:] or ['ca', 'es', 'en']):
        build(c)
