"""Converts the campus stills in ./out to WebP and writes the geometry in src/campus/data/geometry."""
import os, json, re
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageFilter
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'out'); ROOT=os.path.join(HERE,'..','..')
DEST=os.path.join(ROOT,'public','images','campus'); DATA=os.path.join(ROOT,'src','campus','data','geometry'); os.makedirs(DEST,exist_ok=True); os.makedirs(DATA,exist_ok=True)
views={}
for n in sorted(os.listdir(OUT)):
    m=re.fullmatch(r'view-(.+)\.json',n)
    if m: views[m[1]]=json.load(open(os.path.join(OUT,n)))
for same in('overview-dusk','overview-bare','aerial-dusk'): views.pop(same,None)   # same camera as the day still
json.dump(views,open(os.path.join(DATA,'viewpoints.json'),'w'),separators=(',',':'))
json.dump(json.load(open(os.path.join(OUT,'campus-world.json'))),open(os.path.join(DATA,'world.json'),'w'),separators=(',',':'))
def clean(im):
    """Fills the few pure black pixels Cycles leaves where a plinth and a path share one height."""
    a=np.asarray(im).astype(float); hole=a.max(2)<14
    if not hole.any(): return im
    hole=np.asarray(Image.fromarray(hole).convert('L').filter(ImageFilter.MaxFilter(9)))>0
    while hole.any():
        ok=np.pad(~hole,1).astype(float); v=np.pad(np.where(hole[...,None],0,a),((1,1),(1,1),(0,0)))
        near=[(1,0),(-1,0),(0,1),(0,-1)]; n=sum(np.roll(ok,s,(0,1)) for s in near)[1:-1,1:-1]; t=sum(np.roll(v,s,(0,1)) for s in near)[1:-1,1:-1]
        edge=hole&(n>0); a[edge]=t[edge]/n[edge][:,None]; hole&=~edge
    return Image.fromarray(a.round().astype('uint8'))
def convert(n):
    b=n[5:-4]; im=clean(Image.open(os.path.join(OUT,n)).convert('RGB')); im.save(os.path.join(DEST,b+'.webp'),quality=84,method=6)
    im.resize((1200,750),Image.LANCZOS).save(os.path.join(DEST,b+'-1200.webp'),quality=80,method=6)
    if not b.endswith(('dusk','bare')): im.resize((320,200),Image.LANCZOS).save(os.path.join(DEST,b+'-thumb.webp'),quality=80,method=6)
def done(n):
    p=os.path.join(DEST,n[5:-4]+'.webp'); return os.path.exists(p) and os.path.getmtime(p)>=os.path.getmtime(os.path.join(OUT,n))
with ThreadPoolExecutor(3) as pool: list(pool.map(convert,[n for n in os.listdir(OUT) if n.startswith('view-') and n.endswith('.png') and not done(n)]))
