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

COVER = 'monica_cover_danza'

ARCS = TMP/'arcs.svg'
ARCS.write_text('<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297"><g fill="none" stroke="#e3a08f" stroke-width="7"><path d="M-6 34 Q 4 10 36 -6"/><path d="M216 140 C 194 175, 194 255, 216 300"/></g></svg>')
def css():
    cw, ch = Image.open(prep(COVER)).size
    cover_h = 210 * ch / cw
    return f"""
@page {{ size: A4; margin: 22mm 22mm 24mm 22mm; background:#f6efe6 url('{ARCS.as_uri()}') no-repeat; background-size:210mm 297mm; background-position:-22mm -22mm;
  @bottom-center {{ content: element(foot); width: 210mm; }}
  @top-right {{ content: counter(page); font: 9pt "Crimson Text"; color:#c8705a; }} }}
@page :first {{ margin: 0; background:#000; @bottom-center {{ content: none; }} @top-right {{ content: none; }} }}
:root {{ --sal:#e3a08f; --ter:#c8705a; --ink:#2b2420; --cream:#f6efe6; --gold:#e1b06a; }}
body {{ font-family: "DM Sans"; font-size: 9.5pt; line-height: 1.5; color: var(--ink); margin:0; }}
.foot {{ position: running(foot); color:var(--ter); font-size:7pt; padding: 3mm 18mm; display:flex; justify-content: space-between; border-top:.3mm solid var(--sal); margin:0 18mm; padding:2.5mm 0; }}
.foot b {{ color: var(--ink); font-weight:700; letter-spacing:.14em; display:block; font-size:6pt; }}
.cover {{ height:297mm; position:relative; color:var(--cream); overflow:hidden; }}
.cover img.photo {{ position:absolute; right:0; bottom:0; width:165mm; height:{165*ch/cw:.2f}mm; }}
.cover .shade {{ display:none; }}
.facts {{ margin-top:8mm; border-top:.3mm solid #6b4a40; padding-top:5mm; width:80mm; }}
.facts b {{ display:block; color:var(--sal); font-size:7pt; letter-spacing:.24em; margin-top:4mm; }}
.facts span {{ font-size:9pt; }}
.coverbottom div {{ font-size:8.5pt; }}
.arc {{ position:absolute; border:9mm solid var(--sal); border-radius:50%; opacity:.85; }}
.blob {{ position:absolute; top:0; left:0; right:0; padding:18mm 18mm 0; }}
.kicker {{ font-size:7.5pt; font-weight:700; letter-spacing:.24em; margin-bottom:7mm; }}
h1 {{ font-family:"Crimson Text"; font-weight:700; font-size:58pt; line-height:.92; margin:0; color:var(--cream); }}
h1 i {{ color:var(--gold); display:block; }}
.sub {{ font-family:"Crimson Text"; font-style:italic; font-size:17pt; margin:5mm 0 3mm; }}
.tags {{ color:var(--sal); font-size:7.5pt; font-weight:700; letter-spacing:.24em; }}
.coverbottom {{ position:absolute; left:18mm; bottom:16mm; }}
.coverbottom .name {{ font-family:"Crimson Text"; font-size:20pt; font-weight:700; }}
.coverbottom small {{ display:block; font-size:7pt; letter-spacing:.2em; font-weight:700; color:var(--sal); }}
.keys {{ display:flex; gap:0; margin:0 0 6mm; border-top:.3mm solid var(--sal); border-bottom:.3mm solid var(--sal); }}
.keys div {{ flex:1; text-align:center; padding:3.5mm 1mm; }}
.keys b {{ display:block; font-family:"Crimson Text"; font-weight:700; font-size:24pt; line-height:1.05; color:var(--ter); }}
.keys span {{ font-size:6.5pt; font-weight:700; letter-spacing:.14em; text-transform:uppercase; }}
.intro p {{ font-family:"Crimson Text"; font-style:italic; font-size:13.5pt; line-height:1.35; color:var(--ter); }}
.intro p + p {{ font-style:normal; color:var(--ink); font-size:11.5pt; }}
h2 {{ font-family:"Crimson Text"; font-weight:700; font-size:30pt; line-height:1.05; color: var(--ink); margin: 6mm 0 4mm; text-align:right; }}
h3 {{ font-size:7pt; font-weight:700; letter-spacing:.24em; text-transform:uppercase; color: var(--ter); margin: 6mm 0 2mm; }}
p {{ margin: 0 0 2.5mm; }}
ul {{ margin: 0 0 2mm; padding-left: 0; list-style:none; }}
li {{ margin-bottom: 1.6mm; }}
li b {{ font-family:"Crimson Text"; font-size:11pt; }}
.s0 ul {{ display:flex; flex-wrap:wrap; gap:3mm 6mm; }}
.s0 ul li {{ width:80mm; font-family:"Crimson Text"; font-style:italic; font-size:11pt; color:var(--ink); }}
.s0 ul li b {{ color:var(--ter); font-style:normal; font-size:14pt; margin-right:2mm; }}
.s1 h3 + p {{ margin-bottom:1mm; }}
.s1 ul li b {{ color:var(--ter); }}
.s2 ul {{ columns:2; column-gap:6mm; font-size:8pt; width:110mm; }}
.s2 ul li {{ break-inside:avoid; }}
.s2 ul li b {{ font-size:10pt; display:block; }}
.s3 ul li {{ padding:2mm 0; border-bottom:.3mm solid var(--sal); }}
.s3 ul li b {{ color:var(--ter); }}
blockquote {{ font-family:"Crimson Text"; font-style:italic; font-size:13pt; color:var(--ter); margin:5mm 0; padding:0; }}
.s3 > p:last-child, .closing {{ font-family:"Crimson Text"; font-style:italic; font-size:14pt; margin-top:6mm; }}
.row {{ display:flex; gap:{GAP}mm; margin: 4mm 0 0; }}
.row img {{ display:block; }}
.keep {{ break-inside: avoid; }}
.newpage {{ break-before: page; }}
a {{ color: inherit; text-decoration: none; }}
img.round {{ float:right; width:38mm; height:38mm; border-radius:50%; border:.6mm solid var(--ter); padding:0; margin:0 0 3mm 4mm; }}
.era {{ float:right; width:52mm; margin:0 0 3mm 5mm; }}
.era img {{ width:52mm; display:block; }}
.era p {{ font-size:7pt; margin:1mm 0 0; }}
.s3 ul {{ display:flex; flex-wrap:wrap; gap:0 6mm; }}
.s3 ul li {{ width:52mm; border-bottom:none; border-top:.3mm solid var(--sal); padding:2.5mm 0; font-size:8.5pt; }}
.s3 ul li b {{ display:block; font-family:'DM Sans'; font-size:6.5pt; letter-spacing:.22em; text-transform:uppercase; }}
p a, li a {{ color: var(--ter); border-bottom: .3mm solid var(--sal); }}
.contactbox {{ margin-top:8mm; padding-top:4mm; border-top:.3mm solid var(--sal); }}
.contactbox .name {{ font-family:"Crimson Text"; font-weight:700; font-size:16pt; }}
"""

LANG = {
 'es': dict(out='MonicaRomero_Hacer-visible-lo-invisible_ES.pdf',
   kicker='PROPUESTA DE TALLER · LA FLORESTA / SANT CUGAT DEL VALLÈS', sub='Un laboratorio de movimiento, juego y autoconocimiento a través del arte',
   keys=[('16+', 'Años'), ('2 h', 'a ciclo de 4'), ('15', 'Participantes máx.'), ('0', 'Experiencia previa')],
   foot=['CONTACTO', 'TEL.', 'WEB'], who='Mónica Romero', facts='<b>FORMATO</b><span>De 2 horas a un ciclo de 4 talleres</span><b>GRUPO</b><span>Plazas limitadas (hasta 15)<br>Sin experiencia previa</span><b>LENGUAJES</b><span>Danza · teatro físico<br>juego · dibujo · masaje</span>', title='Hacer visible lo invisible – Mónica Romero', t=('Hacer visible', 'lo invisible'), tags='CUERPO · MOVIMIENTO · JUEGO · ENCUENTRO', role='ARTISTA MULTIDISCIPLINARIA'),
 'ca': dict(out='MonicaRomero_Fer-visible-linvisible_CA.pdf',
   kicker='PROPOSTA DE TALLER · LA FLORESTA / SANT CUGAT DEL VALLÈS', sub="Un laboratori de moviment, joc i autoconeixement a través de l'art", facts='<b>FORMAT</b><span>De 2 hores a un cicle de 4 tallers</span><b>GRUP</b><span>Places limitades (fins a 15)<br>Sense experiència prèvia</span><b>LLENGUATGES</b><span>Dansa · teatre físic<br>joc · dibuix · massatge</span>',
   keys=[('16+', 'Anys'), ('2 h', 'a cicle de 4'), ('15', 'Participants màx.'), ('0', 'Experiència prèvia')],
   foot=['CONTACTE', 'TEL.', 'WEB'], who='Mónica Romero', title="Fer visible l'invisible – Mónica Romero", t=('Fer visible', "l'invisible"), tags='COS · MOVIMENT · JOC · TROBADA', role='ARTISTA MULTIDISCIPLINÀRIA'),
 'en': dict(out='MonicaRomero_Making-the-invisible-visible_EN.pdf',
   kicker='WORKSHOP PROPOSAL · LA FLORESTA / SANT CUGAT DEL VALLÈS', sub='A lab of movement, play and self-discovery through art', facts='<b>FORMAT</b><span>From 2 hours to a series of 4 workshops</span><b>GROUP</b><span>Limited places (up to 15)<br>No experience needed</span><b>LANGUAGES</b><span>Dance · physical theatre<br>play · drawing · massage</span>',
   keys=[('16+', 'Ages'), ('2 h', 'to 4-session series'), ('15', 'Participants max.'), ('0', 'Experience needed')],
   foot=['CONTACT', 'TEL.', 'WEB'], who='Mónica Romero', title='Making the invisible visible – Mónica Romero', t=('Making the', 'invisible visible'), tags='BODY · MOVEMENT · PLAY · ENCOUNTER', role='MULTIDISCIPLINARY ARTIST'),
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
        elif l.startswith('> '): out.append(f'<blockquote>{inline(l[2:])}</blockquote>')
        else: out.append(f'<p>{inline(l)}</p>')
    flush()
    return '\n'.join(out)

def after(code): return {0: row(['monica_danza_bosque_1', 'monica_danza_bosque_2'], 135), 1: row(['taller_hacer_visible_1', 'taller_hacer_visible_2'], 166), 3: row(['hacer_visible_danza', 'monica_escena_1'])}
NEWPAGE = {1, 2, 3}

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
    foot = f"""<div class="foot"><div><b>{f[0]}</b>{L['who']}</div><div><b>{f[1]}</b><a href="tel:+34695672908">+34 695 672 908</a></div><div><b>EMAIL</b><a href="mailto:imaginariodemonica@gmail.com">imaginariodemonica@gmail.com</a></div><div><b>{f[2]}</b><a href="https://imaginariodemonica.wordpress.com/">imaginariodemonica.wordpress.com</a></div><div><b>INSTAGRAM</b><a href="https://www.instagram.com/imaginariodemonica">@imaginariodemonica</a></div></div>"""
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
        cls += f' s{i}'
        pre = f'<img class="round" src="{prep("monica_retrato").as_uri()}">' if i == 2 else ''
        bl = blocks(rest)
        if i == 2:
            era = f'<div class="era"><img src="{prep("era_una_espiral").as_uri()}"><p><i><b>Era una espiral</b></i> · 2025 · Ángela Palacios</p></div>'
            bl = bl.replace('<h3>', '<div style="clear:both"></div>' + era + '<h3>', 1)
        if i in (2, 3): bl = bl.replace('</b>: ', '</b> ')
        body.append(f'<div class="{cls}">{pre}<h2{h2c}>{inline(title)}</h2>\n{bl}\n<div class="keep">{A.get(i, "")}</div></div>')
    html = f"""<!doctype html><html lang="{code}"><head><meta charset="utf-8"><title>{L['title']}</title><style>{css()}</style></head><body>
{foot}
<div class="cover"><img class="photo" src="{prep(COVER).as_uri()}"><div class="shade"></div><div class="arc" style="width:150mm;height:150mm;right:-70mm;bottom:-60mm"></div>
<div class="blob"><div class="kicker">{L['kicker']}</div><h1>{title_html}</h1><div class="sub">{L['sub']}</div><div class="tags">{L['tags']}</div><div class="facts">{L['facts']}</div></div>
<div class="coverbottom"><div class="name">Mónica Romero</div><div><a href="tel:+34695672908">Tel. +34 695 672 908</a><br><a href="mailto:imaginariodemonica@gmail.com">imaginariodemonica@gmail.com</a><br><a href="https://imaginariodemonica.wordpress.com/">imaginariodemonica.wordpress.com</a></div></div></div>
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
