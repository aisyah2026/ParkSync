"""Converts the renders in ./out to the WebP files used by the landing page."""
import os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(HERE, '..', '..', 'public', 'images', 'landing')
FILES = [
    ('phone', 'hero-phone-campus', 2200), ('phone', 'hero-phone-campus-1100', 1100),
    ('pin-pink', 'pin-destination', 360), ('pin-blue', 'pin-parking', 360),
    ('lot', 'parking-court', 1700), ('lot', 'parking-court-900', 900),
    ('diorama', 'campus-diorama', 2000), ('diorama', 'campus-diorama-1000', 1000),
    ('director', 'director-scene', 1760), ('director', 'director-scene-900', 900),
    ('skyline', 'campus-skyline', 2400), ('skyline', 'campus-skyline-1200', 1200),
    ('cloud-a', 'cloud-wide', 1000), ('cloud-b', 'cloud-small', 760),
]
for source, name, width in FILES:
    path = os.path.join(HERE, 'out', source + '.png')
    if not os.path.exists(path):
        continue
    image = Image.open(path).convert('RGB' if source == 'director' else 'RGBA')
    if width < image.width:
        image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
    image.save(os.path.join(DEST, name + '.webp'), quality=88, method=6)
