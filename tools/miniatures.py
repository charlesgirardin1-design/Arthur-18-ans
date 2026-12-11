"""Génère les miniatures WebP de la pellicule et de la frise (images/galerie/mini/).
À relancer après chaque ajout de photos :  python3 tools/miniatures.py
"""
import os, glob
from PIL import Image, ImageOps
SRC = 'images/galerie'; DST = os.path.join(SRC, 'mini'); os.makedirs(DST, exist_ok=True)
attendus = set()
for f in sorted(glob.glob(os.path.join(SRC, '*.jpg'))):
    out = os.path.join(DST, os.path.basename(f)[:-4] + '.webp'); attendus.add(out)
    if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(f):
        continue
    im = ImageOps.exif_transpose(Image.open(f)).convert('RGB')
    im.thumbnail((520, 520), Image.LANCZOS)
    im.save(out, 'WEBP', quality=72, method=6)
for f in glob.glob(os.path.join(DST, '*.webp')):
    if f not in attendus: os.remove(f)
print(len(attendus), 'miniatures')

# ---- liste des photos de l'écran géant de la page d'attente (images/galerie/ecran.json) ----
import re, json
data = open('js/data.js', encoding='utf-8').read()
bloc = data[data.index('saisons:'):]
bloc = bloc[:bloc.index('\n  ],')]
vus, liste = set(), []
for m in re.finditer(r'\{\s*age:\s*(\d+),\s*src:\s*"(images/galerie/[^"]+\.jpg)",\s*legende:\s*"((?:[^"\\]|\\.)*)"', bloc):
    age, src, leg = int(m.group(1)), m.group(2), m.group(3)
    if src in vus or not os.path.exists(src): continue
    vus.add(src); liste.append({'age': age, 'src': '/' + src, 'legende': leg})
for f in sorted(glob.glob(os.path.join(SRC, '*.jpg'))):
    if f not in vus:
        a = re.match(r'arthur-(\d+)-', os.path.basename(f))
        liste.append({'age': int(a.group(1)) if a else None, 'src': '/' + f, 'legende': ''})
liste.sort(key=lambda p: (p['age'] is None, p['age'] or 0))
for p in liste:
    p['mini'] = re.sub(r'^/images/galerie/(.+)\.jpg$', r'/images/galerie/mini/\1.webp', p['src'])
json.dump(liste, open(os.path.join(SRC, 'ecran.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(liste), "photos sur l'écran géant")
