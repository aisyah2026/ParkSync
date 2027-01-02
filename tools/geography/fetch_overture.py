"""Downloads the Overture Maps features around the campus: python3 fetch_overture.py theme=buildings/type=building/ (also base/type=water, base/type=land_use). Needs pyarrow, shapely, requests."""
import sys,json,io,re,requests,pyarrow.parquet as pq,pyarrow.compute as pc
from concurrent.futures import ThreadPoolExecutor
from shapely import wkb
B='https://overturemaps-us-west-2.s3.amazonaws.com/';R='release/2026-12-16.0/'
box=(101.640,3.108,101.676,3.140)
S=requests.Session();S.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=40,max_retries=4))
class F(io.RawIOBase):
    def __init__(s,k,n): s.k,s.n,s.p=k,n,0
    def seekable(s): return True
    def readable(s): return True
    def tell(s): return s.p
    def size(s): return s.n
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o; return s.p
    def read(s,c=-1):
        c=s.n-s.p if c is None or c<0 else min(c,s.n-s.p)
        if c<=0: return b''
        r=S.get(B+s.k,headers={'Range':f'bytes={s.p}-{s.p+c-1}'},timeout=120);r.raise_for_status();s.p+=len(r.content);return r.content
def ls(p):
    out=[];t=''
    while True:
        x=S.get(B,params={'list-type':2,'prefix':p,**({'continuation-token':t} if t else {})},timeout=60).text
        out+=[(a,int(b)) for a,b in re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>',x)]
        m=re.search(r'<NextContinuationToken>([^<]+)',x)
        if not m: return out
        t=m[1]
theme=sys.argv[1]
def job(f):
    k,n=f
    pf=pq.ParquetFile(F(k,n));md=pf.metadata;hit=[]
    ix={md.schema.column(i).path:i for i in range(md.num_columns)}
    for g in range(md.num_row_groups):
        rg=md.row_group(g);st=lambda c:rg.column(ix['bbox.'+c]).statistics
        if st('xmin').min<=box[2] and st('xmax').max>=box[0] and st('ymin').min<=box[3] and st('ymax').max>=box[1]: hit.append(g)
    rows=[]
    if hit:
        cols=[c for c in ['id','geometry','bbox','height','num_floors','subtype','class','names','sources'] if c in pf.schema_arrow.names]
        for g in hit:
            t=pf.read_row_group(g,columns=cols);b=t['bbox'].combine_chunks()
            m=pc.and_(pc.and_(pc.less_equal(b.field('xmin'),box[2]),pc.greater_equal(b.field('xmax'),box[0])),pc.and_(pc.less_equal(b.field('ymin'),box[3]),pc.greater_equal(b.field('ymax'),box[1])))
            for r in t.filter(m).to_pylist():
                r['geometry']=wkb.loads(r['geometry']).__geo_interface__;r.pop('bbox');rows.append(r)
    return rows
fs=ls(R+theme);print(theme,len(fs),sum(n for _,n in fs)/1e9,'GB')
with ThreadPoolExecutor(32) as ex: rows=[r for x in ex.map(job,fs) for r in x]
json.dump(rows,open(theme.split('type=')[-1].strip('/')+'.json','w'),default=str);print(len(rows))
