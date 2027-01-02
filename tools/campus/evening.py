"""The evening picture of the Director Mode section, with the route in front of the car. Called by landing.mjs."""
import json, os, sys
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from export import ROOT, evening, save

shape = json.load(sys.stdin)
image = Image.open(os.path.join(sys.argv[1], 'follow.png')).convert('RGB')
k = image.width / shape['width']
image = evening(image)


def paint(image, points, colour, blur=0, strength=1.0):
    mask = Image.new('L', image.size)
    ImageDraw.Draw(mask).polygon([(p['x'] * k, p['y'] * k) for p in points], fill=int(255 * strength))
    if blur:
        mask = mask.filter(ImageFilter.GaussianBlur(blur * k))
    return Image.composite(Image.new('RGB', image.size, colour), image, mask)


image = paint(image, shape['glow'], '#4fb8ff', 12, 0.75)
image = paint(image, shape['edge'], '#2f74ea', 1, 0.95)
image = paint(image, shape['core'], '#9fe0ff', 1)
height = round(image.width * 9 / 16)
top = round((image.height - height) * 0.45)
image = image.crop((0, top, image.width, top + height))
save(image, 'director-scene', 1760, 82, os.path.join(ROOT, 'landing'))
save(image, 'director-scene-900', 900, 80, os.path.join(ROOT, 'landing'))
