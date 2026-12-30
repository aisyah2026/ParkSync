import os, sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); OUT=os.path.join(HERE,'out'); os.makedirs(OUT,exist_ok=True)
from lib import *
def pin(out,col,kind,W=640,H=860):
    reset(); m=mat('pinc',col,.28,coat=.5); _=m
    R=1.0; tipz=-1.75; 
    # teardrop with smooth tangents
    a=math.asin(R/abs(tipz)); pts=[]
    start=-a; 
    tx=R*math.cos(a); tz=-R*math.sin(a)
    n=64
    for i in range(n+1):
        t=-a+(math.pi+2*a)*i/n; pts.append((R*math.cos(t),R*math.sin(t)))
    # soft tip
    for f in (.35,.65,.85): pts.append((-tx*(1-f)-.0,tz+(tipz-tz)*f))
    for i in range(7): t=math.pi+.55+(math.pi-1.1)*i/6; pts.append((.085*math.cos(t),tipz+.1+.1*math.sin(t)))
    for f in (.85,.65,.35): pts.append((tx*(1-f),tz+(tipz-tz)*f))
    def ext(p,y0,y1,k,bev,mm=None):
        bm=bmesh.new(); A=[bm.verts.new((x,y0,z)) for x,z in p]; B=[bm.verts.new((x,y1,z)) for x,z in p]; bm.faces.new(A); bm.faces.new(B[::-1]); L=len(p)
        for i in range(L): bm.faces.new((A[(i+1)%L],A[i],B[i],B[(i+1)%L]))
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces); o=obj(bm,'cwhite',bevel=bev,seg=6); 
        if mm: o.data.materials[0]=mm
        return o
    ext(pts,-.3,.3,'',.11,m)
    w=mat('pw','#ffffff',.35,emit=.25)
    if kind=='o':
        c=lambda r:[(r*math.cos(i*math.pi/32),r*math.sin(i*math.pi/32)) for i in range(64)]
        bm=bmesh.new(); O,I=c(.5),c(.27); L=[[bm.verts.new((x,y,z)) for x,z in p] for p,y in((O,-.29),(O,-.42),(I,-.42),(I,-.29))]
        for i in range(64):
            j=(i+1)%64
            for q in((0,1),(1,2),(2,3)): bm.faces.new((L[q[0]][i],L[q[0]][j],L[q[1]][j],L[q[1]][i]))
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces); o=obj(bm,'cwhite',bevel=.03,seg=4); o.data.materials[0]=w
    else:
        cu=bpy.data.curves.new('p','FONT'); cu.body='P'; cu.font=bpy.data.fonts.load(HERE+'/Manrope.ttf'); cu.size=1.35; cu.extrude=.05; cu.bevel_depth=.045; cu.offset=.035; cu.align_x='CENTER'; cu.align_y='CENTER'
        o=bpy.data.objects.new('p',cu); o.rotation_euler=(math.pi/2,0,0); o.location=(.03,-.34,.0); o.data.materials.append(w); bpy.context.scene.collection.objects.link(o)
    sun_from((-.6,-1,1.1),sun=2.5,world=.7)
    al=math.radians(17); el=math.radians(9); d=Vector((math.sin(al)*math.cos(el),-math.cos(al)*math.cos(el),math.sin(el)))
    t=Vector((0,0,-.38)); cam(t+d*20,t,ortho=3.05,W=W,H=H); bpy.context.scene.camera.data.sensor_fit='VERTICAL'
    render(out,100,96)
pin(OUT+'/pin-pink.png','#f0406c','o'); pin(OUT+'/pin-blue.png','#2f7df0','p')
