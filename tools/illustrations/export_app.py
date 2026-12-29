"""Converts the parking app renders in ./out to WebP and copies the overlay geometry into src/data/demo."""
import os, json, shutil
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageOps
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
DEST = os.path.join(ROOT, 'public', 'images', 'app'); DATA = os.path.join(ROOT, 'src', 'data', 'demo', 'geometry')
os.makedirs(DEST, exist_ok=True); os.makedirs(DATA, exist_ok=True)
src = lambda n: os.path.join(HERE, 'out', n)
def save(im, name, width, q=86):
    if width < im.width: im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(os.path.join(DEST, name + '.webp'), quality=q, method=6)
def campus_map():
    im = Image.open(src('campus-map.png')).convert('RGB'); w, h = im.size
    # The ground dissolves into the sky so the map has no hard edge.
    m = Image.new('L', (w // 8, h // 8), 0); d = ImageDraw.Draw(m); i = w // 8 * 0.075
    d.rounded_rectangle((i, i, w // 8 - i, h // 8 - i), radius=h // 8 * .3, fill=255)
    m = m.filter(ImageFilter.GaussianBlur(w / 8 * .032)).resize((w, h), Image.BICUBIC)
    im.putalpha(m); save(im, 'campus-map', 3600, 80); save(im, 'campus-map-1800', 1800, 80)
for n in os.listdir(os.path.join(HERE, 'out')):
    b, ext = os.path.splitext(n)
    if ext == '.json' and b != 'phone': shutil.copy(src(n), os.path.join(DATA, n))
    if ext != '.png': continue
    if b == 'campus-map': campus_map()
    elif b.startswith('nav-'): im = ImageOps.mirror(Image.open(src(n)).convert('RGB')); save(im, b, 2400, 82); save(im, b + '-1400', 1400, 82)
    elif b.startswith('area-'): im = Image.open(src(n)); save(im, b, 1100); save(im, b + '-560', 560)
    elif b.startswith('state-'): save(Image.open(src(n)), b, 1000)
    elif b.startswith('pick-'): save(Image.open(src(n)), b, 640)
    elif b.startswith('top-'): im = Image.open(src(n)); save(im.crop(im.getbbox()), b, 160)
    elif b == 'device-phone': save(Image.open(src(n)), b, 1100)
