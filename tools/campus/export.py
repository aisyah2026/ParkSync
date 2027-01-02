"""Turns the rendered campus pictures into the WebP files of the website. Called by render.mjs.

    python3 tools/campus/export.py <folder with the PNG files> <view id> ...
"""
import os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageEnhance

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'images')
CAMPUS, APP = os.path.join(ROOT, 'campus'), os.path.join(ROOT, 'app')
# Pictures of the landing page, with their full and small width.
LANDING = {'campus-diorama': (2000, 1000), 'parking-court': (1700, 900), 'hero-phone-campus': (2200, 1100), 'campus-skyline': (2400, 1200)}
GUIDE = ('turn-', 'enter-', 'walk-')


def save(image, name, width, quality, folder=CAMPUS):
    height = round(image.height * width / image.width)
    image.resize((width, height), Image.LANCZOS).save(os.path.join(folder, name + '.webp'), quality=quality, method=6)


def evening(image):
    """The same picture in soft violet evening light, with a warmer sky."""
    a = np.asarray(image).astype(float) / 255
    light = a @ [0.3, 0.59, 0.11]
    a = a * 0.72 + light[..., None] * 0.28
    rows = np.linspace(0, 1, a.shape[0])[:, None, None]
    tint = np.array([0.86, 0.66, 0.84]) * (1 - rows) + np.array([0.60, 0.58, 0.92]) * rows
    glow = np.clip((light - 0.72) / 0.28, 0, 1)[..., None] * np.array([0.16, 0.07, 0.0])
    return Image.fromarray((np.clip(a * tint + np.array([0.06, 0.03, 0.10]) + glow, 0, 1) * 255).astype('uint8'))


def feather(image):
    """Fades the edges of the map, so it floats on the soft background."""
    w, h = image.size
    x = np.minimum(np.arange(w), np.arange(w)[::-1]) / (w * 0.07)
    y = np.minimum(np.arange(h), np.arange(h)[::-1]) / (h * 0.07)
    edge = np.clip(x, 0, 1)[None, :] * np.clip(y, 0, 1)[:, None]
    alpha = edge * edge * (3 - 2 * edge)
    out = image.convert('RGBA')
    out.putalpha(Image.fromarray((alpha * 255).astype('uint8')))
    return out


def convert(path, view):
    if view.startswith('island-'):
        name, width = view[7:], 1100
        image = Image.open(path).convert('RGBA')
        if name in LANDING:
            save(image, name, LANDING[name][0], 82, os.path.join(ROOT, 'landing'))
            save(image, f'{name}-{LANDING[name][1]}', LANDING[name][1], 80, os.path.join(ROOT, 'landing'))
        else:
            save(image, name, width, 80, APP)
            save(image, f'{name}-560', 560, 78, APP)
        return
    image = ImageEnhance.Contrast(Image.open(path).convert('RGB')).enhance(1.03)
    if view == 'isometric':
        image = feather(image)
        save(image, 'campus-map', 3600, 70, APP)
        save(image, 'campus-map-1800', 1800, 76, APP)
    elif view.startswith(GUIDE):
        save(image, view, 1280, 76)
    else:
        save(image, view, 2400 if view.startswith(('overview', 'aerial')) else 1680, 80)
        save(image, view + '-1200', 1200, 78)
        if view != 'overview-bare':
            save(image, view + '-thumb', 320, 78)
        if view in ('overview', 'aerial'):
            save(evening(image), view + '-dusk', 2400, 78)


if __name__ == '__main__':
    with ThreadPoolExecutor(3) as pool:
        for _ in pool.map(lambda view: convert(os.path.join(sys.argv[1], view + '.png'), view), sys.argv[2:]):
            pass
