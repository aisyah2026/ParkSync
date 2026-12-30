"""Artwork for the parking app (Part 6A.2b).

python app_scenes.py <scene|all> <percent> <samples>
Navigation and phone scenes also write `out/<scene>.json` with the overlay
geometry projected into image pixels. Every scene is conceptual.
"""
import os, sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); OUT=os.path.join(HERE,'out'); os.makedirs(OUT,exist_ok=True)
from lib import *
from bpy_extras.object_utils import world_to_camera_view as wcv
_render=render
def render(*a,**k):  # percent 0 writes the overlay geometry only
    if pct: _render(*a,**k)
ISO=Vector((-1,-1,1.05)); which,pct,smp=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])

def cyl(x,y,z,rad,h,k,r2=None,bev=.02,seg=48,rot=None):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,segments=seg,radius1=rad,radius2=rad if r2 is None else r2,depth=h,cap_ends=True)
    if rot: bmesh.ops.rotate(bm,matrix=Matrix.Rotation(math.radians(rot[0]),3,rot[1]),verts=bm.verts)
    return obj(bm,k,bevel=bev,seg=3,loc=(x,y,z+(0 if rot else h/2)))
def extrude(pts,hw,k,bev,e,y=0):
    bm=bmesh.new(); A=[bm.verts.new((px,y-hw,pz)) for px,pz in pts]; B=[bm.verts.new((px,y+hw,pz)) for px,pz in pts]; n=len(pts)
    bm.faces.new(A); bm.faces.new(B[::-1]); [bm.faces.new((A[(i+1)%n],A[i],B[i],B[(i+1)%n])) for i in range(n)]
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); o=obj(bm,k,bevel=bev,seg=4); o.parent=e; return o
def moto(x,y,rot=0,k='cblue',s=1,z=0):
    """Scooter. Length runs along +x."""
    e=bpy.data.objects.new('moto',None); e.location=(x,y,z); e.rotation_euler[2]=math.radians(rot); e.scale=(s,)*3; bpy.context.scene.collection.objects.link(e)
    for wx in(-.3,.33):
        for rad,h,kk in((.115,.07,'wheel'),(.06,.085,'csilver')): o=cyl(wx,0,.115,rad,h,kk,bev=.015,rot=(90,'X')); o.parent=e
    extrude([(-.43,.2),(-.12,.13),(.1,.12),(.15,.16),(-.02,.19),(-.08,.34),(-.4,.38),(-.47,.31)],.085,k,.03,e)          # rear body and floor
    extrude([(.13,.14),(.2,.14),(.27,.36),(.25,.52),(.2,.53),(.18,.36)],.1,k,.025,e)                                       # leg shield
    extrude([(.2,.21),(.42,.19),(.46,.24),(.34,.29),(.22,.27)],.055,k,.02,e)                                               # front mudguard
    extrude([(-.42,.375),(-.06,.34),(-.04,.38),(-.14,.42),(-.42,.44)],.075,'wheel',.025,e)                                 # seat
    extrude([(.17,.5),(.27,.5),(.27,.62),(.19,.63)],.06,k,.025,e)                                                          # headset
    for o in(cyl(.2,0,.6,.014,.4,'wheel',bev=.005,seg=12,rot=(90,'X')),cyl(.28,0,.565,.04,.03,'head',bev=.008,rot=(90,'Y')),boxes([(-.49,-.05,.3,-.455,.05,.34)],'tail',.01),boxes([(.19,-.17,.62,.2,-.13,.74),(.19,.13,.62,.2,.17,.74)],'csilver',.006)): o.parent=e
    o=boxes([(-.62,-.1,.42,-.4,.1,.6)],'cwhite',.03); o.parent=e
    return e
def text(s,size,loc,k='roof',rot=(math.pi/2,0,0),ex=.012):
    cu=bpy.data.curves.new('p','FONT'); cu.body=s; cu.font=bpy.data.fonts.load(HERE+'/Manrope.ttf'); cu.size=size; cu.extrude=ex; cu.offset=.012; cu.align_x='CENTER'; cu.align_y='CENTER'
    o=bpy.data.objects.new('p',cu); o.rotation_euler=rot; o.location=loc; cu.materials.append(M(k)); bpy.context.scene.collection.objects.link(o)
def sign(x,y,glyph='P',k='cblue',h=1.6,s=.62):
    boxes([(x-.03,y-.03,0,x+.03,y+.03,h)],'lampm',.01); boxes([(x-s/2,y-.05,h-.1,x+s/2,y+.05,h-.1+s)],k,.06); text(glyph,s*.85,(x,y-.065,h-.1+s*.5))
def cone(x,y,s=1):
    plate(x-.17*s,y-.17*s,x+.17*s,y+.17*s,.05,.05+.05*s,'accent',.04,.01); cyl(x,y,.09*s+.02,.12*s,.42*s,'accent',.03*s,.01); cyl(x,y,.22*s+.02,.0905*s,.1*s,'cwhite',.07*s,.0)
def island(x0,y0,x1,y1,r=1.2,h=.75):
    poly(rr(x0,y0,x1,y1,r,20),-h,-.1,'wall',.2,6); poly(rr(x0+.1,y0+.1,x1-.1,y1-.1,r-.08,20),-.25,0,'grass',.05)
def lot(x,y,n,cars,bay=.62,glow={},dep=1.15,gap=1.3,rows=2,veh=car,vs=.95):
    w=n*bay; H=dep*rows+gap; plate(x-.35,y-.35,x+w+.35,y+H+.35,0,.035,'walk',.2); plate(x-.15,y-.15,x+w+.15,y+H+.15,0,.055,'lot',.12)
    boxes([(x+i*bay-.015,y+(0 if q==0 else H-dep),.05,x+i*bay+.015,y+(dep if q==0 else H),.064) for i in range(n+1) for q in range(rows)],'line',0)
    for q in range(rows):
        for i in range(n):
            cx=x+(i+.5)*bay; cy=y+dep*.5 if q==0 else y+H-dep*.5; k=cars.get((q,i))
            if k: veh(cx,cy,90 if q==0 else -90,k,vs,.055)
            if (q,i) in glow: plate(cx-bay*.4,cy-dep*.42,cx+bay*.4,cy+dep*.42,.05,.068,glow[(q,i)],.08,0)
def trees(L,a=.85,b=1.15):
    r=random.Random(3); [tree(x,y,r.uniform(a,b)) for x,y in L]
def shot(name,t,ortho,W,H,dirv=ISO,transp=True):
    sun_from((-.55,.2,1.0),sun=2.3,world=.68); t=Vector(t); c=cam(t+Vector(dirv).normalized()*30,t,ortho=ortho,W=W,H=H); render(OUT+'/'+name+'.png',pct,smp,transp=transp); return c
def pattern(n,rows,free,seed=1):
    r=random.Random(seed); C=['cwhite','cblue','csilver','cwhite','cpink','cnavy']; return {(q,i):C[(i*5+q*3+seed)%6] for q in range(rows) for i in range(n) if (q,i) not in free}

# ---------- Navigation ----------
def road(a,b,c,d,i=0,g=.34,dash=True):
    ho=(c-a)>(d-b); plate(a-(0 if ho else g),b-(g if ho else 0),c+(0 if ho else g),d+(g if ho else 0),0,.03+i*.0015,'walk',.03,0); plate(a+.004,b+.004,c-.004,d-.004,0,.044+i*.0015,'road',.03,0)
    n=int((c-a if ho else d-b)/1.5); m=(b+d)/2 if ho else (a+c)/2
    if dash: boxes([(a+.2+j*1.5,m-.03,.05,a+1.0+j*1.5,m+.03,.058+i*.001) if ho else (m-.03,b+.2+j*1.5,.05,m+.03,b+1.0+j*1.5,.058+i*.001) for j in range(n)],'line',0)
def sky():
    for hx,hy,hr,hs,c in((95,26,26,.36,'#b4c9ec'),(100,-16,26,.3,'#c0d2f0'),(88,54,24,.42,'#a9c1e8'),(86,-46,24,.36,'#b0c6ea'),(110,4,30,.26,'#cbd9f3')):
        o=cyl(hx,hy,-2,1,1,'wall'); bpy.data.objects.remove(o); bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=64,v_segments=32,radius=hr); o=obj(bm,'wall',smooth=True,loc=(hx,hy,-2)); o.scale=(1,1.5,hs); o.data.materials[0]=mat('h'+c+str(hx),c,1,emit=.4)
    w=bpy.context.scene.world.node_tree; bg=next(n for n in w.nodes if n.type=='BACKGROUND'); tc=w.nodes.new('ShaderNodeTexCoord'); sp=w.nodes.new('ShaderNodeSeparateXYZ'); rp=w.nodes.new('ShaderNodeValToRGB')
    rp.color_ramp.elements[0].color=srgb('#eef4ff'); rp.color_ramp.elements[0].position=0; rp.color_ramp.elements[1].color=srgb('#a9caf8'); rp.color_ramp.elements[1].position=.45
    w.links.new(tc.outputs['Generated'],sp.inputs[0]); w.links.new(sp.outputs['Z'],rp.inputs[0]); w.links.new(rp.outputs[0],bg.inputs[0])
def navshot(name,loc,tgt,lens,route,width,marks,W=2400,H=1500):
    # Malaysia drives on the left. The scenes are modelled right-hand and mirrored here and in export.py.
    sun_from((-.5,.55,.9),sun=2.2,world=.95,ang=10); sky(); co=cam(loc,tgt,lens=lens,W=W,H=H); co.data.dof.use_dof=False
    bpy.context.view_layer.update(); s=bpy.context.scene
    def pj(p,z=.08): v=wcv(s,co,Vector((p[0],p[1],p[2] if len(p)>2 else z))); return '%.1f %.1f'%((1-v.x)*W,(1-v.y)*H)
    path=lambda L:'M'+' L'.join(pj(p) for p in L)+'Z'
    # even resample
    D=[]; step=.12
    for a,b in zip(route,route[1:]):
        n=max(1,int(math.dist(a,b)/step)); D+=[(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n) for i in range(n)]
    D.append(route[-1])
    def side(i,w): a=D[max(0,i-2)]; b=D[min(len(D)-1,i+2)]; d=Vector((b[0]-a[0],b[1]-a[1])).normalized(); return (D[i][0]-d.y*w,D[i][1]+d.x*w),d
    rib=lambda w:path([side(i,w)[0] for i in range(len(D))]+[side(i,-w)[0] for i in range(len(D)-1,-1,-1)])
    chev=[]
    for i in range(14,len(D)-8,13):
        p=Vector(D[i]); d=side(i,0)[1]; n=Vector((-d.y,d.x)); w=width*.62; chev.append(path([p+n*w-d*.16,p+d*.14,p-n*w-d*.16,p-n*w+d*.02,p+d*.34,p+n*w+d*.02]))
    q,dd=side(len(D)-1,0); q=Vector(q); m=Vector((-dd.y,dd.x))*width*1.9; head=path([q+m-dd*.1,q+dd*width*2.6,q-m-dd*.1])
    P=Vector(D[0]); d=side(0,0)[1]; n=Vector((-d.y,d.x)); circ=lambda c,q:path([(c[0]+q*math.cos(i/30*math.pi),c[1]+q*math.sin(i/30*math.pi)) for i in range(60)])
    k=width*1.75; E=D[-1]
    json.dump(dict(width=W,height=H,ribbon=rib(width),core=rib(width*.52),chevrons=chev,head=head,halo=circ(P,k*1.55),puck=circ(P,k),disc=circ(P,k*.8),arrow=path([P+d*k*.6,P-d*k*.42+n*k*.46,P-d*k*.2,P-d*k*.42-n*k*.46]),end=circ(E,width*2.6),marks={a:[float(q) for q in pj(b).split()] for a,b in marks.items()}),open(OUT+'/'+name+'.json','w'))
    render(OUT+'/'+name+'.png',pct,smp,transp=False,exposure=-.05)
def ground():
    mat('grass','#9acb96',.95,hex2='#abd6a3',vscale=.5); mat('road','#93a3c6',.85,hex2='#9eadcd',vscale=2); mat('leaf','#66ae7b',.8,hex2='#94d095',vscale=1.8)
    bm=bmesh.new(); box(bm,-60,-80,-.2,150,80,0); obj(bm,'grass')
def scatter(area,n,avoid,sm=1,sM=1.6,seed=5):
    r=random.Random(seed); P=[]; t=0
    while len(P)<n and t<6000:
        t+=1; x=r.uniform(area[0],area[2]); y=r.uniform(area[1],area[3])
        if any(a-.7<x<c+.7 and b-.7<y<d+.7 for a,b,c,d in avoid) or any((x-u)**2+(y-v)**2<1.2 for u,v in P): continue
        P.append((x,y)); tree(x,y,r.uniform(sm,sM))

def nav_drive():
    ground(); road(-20,-1.5,70,1.5,0); road(11.5,-40,14.1,40,1)
    B=[(1.5,4.2,4.2,3.2,2.2,2,6,5),(6.6,4.4,3.4,3.4,3.0,3,5,5),(16.4,4.0,4.4,3.4,2.4,2,6,5),(22.2,4.2,3.6,3.6,3.4,3,5,5),(3.0,-8.2,4.6,3.2,2.0,2,6,5),(17.2,-7.4,4.4,3.4,2.6,3,6,5),(23.4,-7.2,4,3.2,2,2,6,5)]
    for b in B: building(*b)
    for i in range(20):
        x=-1+i*1.9
        if not 9.6<x<16.4: tree(x,2.75,1.0); tree(x+.6,-2.75,.95)
    scatter((0,-20,62,26),190,[(b[0]-.5,b[1]-.5,b[0]+b[2]+.3,b[1]+b[3]+.3) for b in B]+[(-60,-3.4,120,3.4),(9.6,-60,16,60)])
    for x in(2.6,8.6,17.6,24): lamp(x,2.05,0,1.7)
    boxes([(10.9,-1.3+i*.36,.05,11.3,-1.12+i*.36,.062) for i in range(8)]+[(14.3,-1.3+i*.36,.05,14.7,-1.12+i*.36,.062) for i in range(8)]+[(11.7+i*.36,-2.3,.05,11.88+i*.36,-1.9,.062) for i in range(7)],'line',0)
    for c in((8.4,.72,180,'cwhite'),(17.5,-.72,0,'cblue'),(22,.72,180,'cpink'),(13.4,6.5,90,'csilver'),(27,-.72,0,'cwhite')): car(*c,1.25,.05,True)
    navshot('nav-drive',(-5.4,-.75,5.0),(9.5,-.95,.2),30,fillet([(4.4,-.74),(12.2,-.74),(12.2,-3.3)],1.5,20),.3,dict(turn=(12.2,-.74)))
def nav_approach():
    ground(); road(-20,-1.5,70,1.5,0)
    B=[(1.0,4.2,4.4,3.2,2.2,2,6,5),(7.0,4.2,3.6,3.4,3.0,3,5,5),(12.2,4.0,4.4,3.4,2.3,2,6,5),(18.4,4.2,3.6,3.6,3.4,3,5,5),(20.6,-7.4,4.4,3.4,2.6,3,6,5)]
    for b in B: building(*b)
    # car park beside the road: bays run along x, aisle parallel to y
    plate(7.6,-9.6,16.6,-2.05,0,.05,'walk',.4,0); plate(7.8,-9.4,16.4,-2.2,0,.06,'lot',.3,0); plate(11.1,-2.4,13.1,-1.3,0,.058,'road',.02,0)
    L=[]; bay=1.15
    for q,(x0,x1) in enumerate(((8.0,10.6),(13.7,16.3))): L+=[(x0,-9.2+i*bay-.025,.055,x1,-9.2+i*bay+.025,.07) for i in range(7)]
    boxes(L,'line',0)
    for q,i,k in((0,0,'cwhite'),(0,1,'cblue'),(0,3,'csilver'),(0,4,'cwhite'),(0,5,'cpink'),(1,0,'cnavy'),(1,1,'cwhite'),(1,2,'cpink'),(1,4,'cblue'),(1,5,'cwhite')): car(9.3 if q==0 else 15.0,-9.2+(i+.5)*bay,0 if q else 180,k,1.75,.06)
    gy=-9.2+3.5*bay; plate(13.85,gy-.45,16.15,gy+.45,.05,.078,'glow',.12,0)
    for i in range(18):
        x=-1+i*1.9; tree(x,2.75,1.0)
        if not 6.0<x<17.4: tree(x+.6,-2.75,.95)
    scatter((0,-20,62,26),180,[(b[0]-.5,b[1]-.5,b[0]+b[2]+.3,b[1]+b[3]+.3) for b in B]+[(-60,-3.4,120,3.4),(5.4,-12.5,17,-2),(-3,-14,8,-2)])
    for x in(2.6,8.6,17.6,24): lamp(x,2.05,0,1.7)
    for c in((9.6,.72,180,'cwhite'),(20.5,-.72,0,'cblue'),(26,.72,180,'cpink')): car(*c,1.25,.05,True)
    navshot('nav-approach',(1.0,-.4,6.8),(12.0,-3.9,.2),27,fillet([(7.2,-.74),(12.15,-.74),(12.15,gy),(14.7,gy)],1.0,20),.26,dict(bay=(15,gy,.08)))
def nav_walk():
    ground(); plate(-10,-1.5,12,1.5,0,.03,'walk',.1,0); plate(9.5,-5.6,16.4,5.6,0,.034,'plaza',.8,0)
    boxes([(-8+i*1.4,-1.42,.03,-7.96+i*1.4,1.42,.036) for i in range(13)],'wall2',0)
    building(16.6,-4.6,4.6,9.2,3.0,3,6,12,z=.03,units=((.3,.4,1.2,1.6,.5),),solar=True)
    building(7.0,6.6,4.2,3.4,2.2,2,6,5); building(6.6,-10.4,4.4,3.6,2.2,2,6,5)
    for i in range(6): tree(.4+i*1.75,2.35,.95); tree(.8+i*1.75,-2.35,.95)
    boxes([(2.4+i*3.4,s*1.75-.12,.14,3.4+i*3.4,s*1.75+.12,.2) for i in range(3) for s in(-1,1)],'bench',.02)
    for x in(1.4,4.9,8.4): lamp(x,1.62,0,1.5); lamp(x+.4,-1.42,0,1.5)
    for x,y in((10.6,4.4),(12.8,4.6),(10.6,-4.4),(12.8,-4.6)): cyl(x,y,.03,.62,.18,'wall',bev=.03); bush(x,y,.55,.3)
    scatter((0,-26,62,26),190,[(-10,-3.2,17,3.2),(9,-6.4,22,6.4),(6.5,6,11.6,10.6),(6.2,-11,11.4,-6.4)])
    navshot('nav-walk',(-4.6,-.1,3.7),(9.5,0,.55),30,fillet([(3.7,0),(6.0,0),(9.4,.0),(15.6,0)],1),.17,dict(door=(16.2,0,1.15)))

# ---------- Parking area previews (transparent islands) ----------
def p_faculty():
    island(-1.3,-1.2,6.6,6.6); lot(.3,.0,8,pattern(8,2,{(0,2),(0,5),(1,1),(1,4),(1,6)}),glow={(0,2):'glow'},gap=1.2); building(.6,4.4,4.4,1.4,1.5,2,7,3); trees([(-.75,-.7),(-.8,1.6),(-.7,4.2),(5.9,4.6),(6.1,.2),(5.9,5.9)]); sign(-.35,-.55); lamp(5.75,3.9,0,1.4)
    shot('area-faculty',(2.7,2.6,.2),12.2,1500,1060)
def p_outdoor():
    island(-1.3,-1.2,7.4,6.9); lot(.1,-.1,10,pattern(10,2,{(0,3),(0,4),(0,8),(1,2),(1,6),(1,7)},2),gap=1.2); lot(.1,4.2,10,pattern(10,1,{(0,1),(0,5),(0,6)},4),rows=1,gap=.6); trees([(-.8,-.7),(-.8,2.2),(-.8,5.9),(7.0,2.6),(7.0,5.9),(7.0,-.5),(3.2,6.5),(5,6.5),(1.3,6.5)],.75,1); sign(-.7,3.7); lamp(3.2,3.95,0,1.6)
    shot('area-outdoor-lot',(3.0,2.8,.2),12.8,1500,1060)
def p_roadside():
    island(-1.4,-1.0,8.4,5.0); plate(-1.25,1.0,8.25,2.9,0,.045,'road',.05,0); plate(-1.25,.72,8.25,1.0,0,.06,'walk',.05,0); plate(-1.25,2.9,8.25,3.15,0,.06,'walk',.05,0); plate(-.6,2.12,7.6,2.88,0,.055,'lot',.06,0)
    boxes([(-.55+i*1.35,2.14,.05,-.52+i*1.35,2.86,.066) for i in range(7)]+[(-1+i*.9,1.55,.05,-.5+i*.9,1.6,.062) for i in range(10)],'line',0)
    for i,k in((0,'cwhite'),(1,'cblue'),(3,'cpink'),(5,'csilver')): car(.15+i*1.35,2.5,0,k,.98,.055)
    plate(2.32,2.2,3.36,2.8,.05,.07,'glow',.08,0); car(5.2,1.28,180,'cwhite',.98,.05,True); building(.4,3.7,5.2,.95,1.2,2,8,2,units=()); trees([(-.8,.1),(1.1,-.2),(3.1,.05),(5.0,-.25),(7.0,.05),(7.6,4.0),(-.7,4.1),(6.5,4.4)],.8,1.05); sign(6.9,.55); lamp(3.6,3.3,0,1.4)
    shot('area-roadside',(3.5,2.0,.2),12.2,1500,1060)
def p_college():
    island(-1.3,-1.2,6.6,7.2); lot(.3,-.2,8,pattern(8,2,{(0,6),(1,3)},3),gap=1.1); [building(.2+i*2.05,4.1,1.25,2.4,2.1,4,2,4,units=((.3,.4,.4,.5,.2),)) for i in range(3)]; trees([(-.8,-.8),(-.8,1.4),(-.8,3.6),(6.1,1),(6.1,3.5),(6.0,6.4),(-.8,6.2)],.8,1); sign(5.9,-.6); 
    shot('area-residential-college',(2.7,2.9,.4),12.8,1500,1060)
def p_moto():
    island(-1.2,-1.0,5.4,4.8,1.0); lot(.1,.0,10,{k:v for k,v in pattern(10,2,{(0,2),(0,7),(1,4),(1,8)},2).items()},bay=.42,dep=.85,gap=.9,glow={(0,2):'glow'},veh=moto,vs=.95)
    boxes([(.05+i*1.35,1.72,0,.11+i*1.35,1.78,1.3) for i in range(4)]+[(.05+i*1.35,2.72,0,.11+i*1.35,2.78,1.15) for i in range(4)],'lampm',.01); boxes([(-.1,1.62,1.2,4.35,2.95,1.27)],'roof',.03)
    building(.4,3.4,3.4,.9,.9,1,5,2,units=()); trees([(-.7,-.5),(-.7,1.6),(-.7,3.8),(4.9,.4),(4.9,2.4),(4.8,4.1)],.75,.95); sign(4.6,-.5)
    shot('area-motorcycle',(2.1,1.8,.2),9.8,1500,1060)

# ---------- States and arrival ----------
def s_arrival():
    island(-1.2,-1.1,5.4,5.0,1.1); lot(.2,.0,6,{(0,0):'cblue',(0,2):'cwhite',(0,4):'csilver',(1,1):'cwhite',(1,4):'cpink'},bay=.72,glow={(0,2):'green'},dep=1.25,gap=1.0); building(.6,3.95,3.6,.8,1.2,2,6,2,units=()); trees([(-.7,-.6),(-.75,1.4),(-.7,3.4),(4.95,3.6),(5,.9),(4.9,4.5)]); sign(4.7,-.5,'P','cblue',1.7,.7)
    shot('state-arrival',(2.1,1.8,.3),10.2,1400,1000)
def s_full():
    island(-1.1,-1.0,4.9,4.2,1.0); lot(.2,.0,6,pattern(6,2,set(),1),gap=.95); trees([(-.65,-.5),(-.65,1.6),(-.6,3.6),(4.5,3.6),(2,3.8),(4.5,1.5)],.8,1); sign(4.2,-.45,'P','cpink',1.6,.7); cone(.6,-.65); cone(1.4,-.65); cone(2.2,-.65)
    shot('state-full',(1.9,1.5,.2),9.2,1200,860)
def s_sensor():
    island(-1.1,-1.0,4.9,4.2,1.0); mat('violet','#7b68b5',.5,emit=.25); lot(.2,.0,6,{(0,0):'cwhite',(0,3):'cblue',(1,2):'csilver',(1,5):'cwhite'},glow={(0,1):'violet',(0,4):'violet',(1,0):'violet',(1,3):'violet'},gap=.95); trees([(-.65,-.5),(-.65,1.6),(-.6,3.6),(4.5,3.6),(2,3.8),(4.5,1.5)],.8,1); sign(4.2,-.45,'?','violet',1.6,.7)
    shot('state-unverified',(1.9,1.5,.2),9.2,1200,860)
def s_empty():
    island(-1.1,-1.0,4.9,4.2,1.0); plate(-1.0,1.1,4.8,2.3,0,.045,'road',.05,0); boxes([(-.8+i*.8,1.67,.05,-.35+i*.8,1.73,.06) for i in range(7)],'line',0); car(1.4,1.42,0,'cwhite',1.1,.05,True); trees([(-.5,-.3),(.7,-.45),(-.4,3.4),(1.1,3.5),(4.3,3.3),(4.4,.3)],.85,1.1)
    x,y=2.9,2.75; boxes([(x-.035,y-.035,0,x+.035,y+.035,2.0)],'lampm',.01); boxes([(x-.75,y-.05,1.5,x+.15,y+.03,1.8)],'cblue',.04); boxes([(x-.15,y-.06,1.1,x+.75,y+.02,1.4)],'accent',.04)
    shot('state-empty',(1.9,1.5,.4),9.2,1200,860)
def s_location():
    island(-1.1,-1.0,4.9,4.2,1.0); plate(-1.0,1.2,4.8,2.0,0,.045,'road',.05,0); plate(1.5,-.9,2.3,4.1,0,.046,'road',.05,0); trees([(-.4,-.2),(.6,.3),(-.3,3.3),(.7,2.9),(3.5,3.3),(4.4,2.9),(3.2,.2),(4.3,-.2)],.8,1.05)
    c=lambda q:[(1.9+q*math.cos(i/32*math.pi),1.6+q*math.sin(i/32*math.pi)) for i in range(64)]; ring(c(1.25),c(1.12),.03,.075,'pinkglow',0); ring(c(.8),c(.7),.03,.08,'pinkglow',0)
    shot('state-location',(1.9,1.5,.4),9.2,1200,860)
def s_error():
    island(-1.1,-1.0,4.9,4.2,1.0); plate(-1.0,1.0,4.8,2.4,0,.045,'road',.05,0); boxes([(-.8+i*.8,1.67,.05,-.35+i*.8,1.73,.06) for i in range(7)],'line',0); trees([(-.5,-.3),(.7,-.45),(-.4,3.4),(1.1,3.5),(4.3,3.3),(3.2,3.6)],.85,1.1)
    for y0 in(.95,2.35): boxes([(2.36,y0-.04,.05,2.44,y0+.04,1.0)],'lampm',.01); plate(2.2,y0-.2,2.6,y0+.2,.05,.1,'walk',.05,.01)
    for i in range(7): boxes([(2.32,.85+i*.23,.62,2.38,.85+(i+1)*.23,.95)],'accent' if i%2==0 else 'cwhite',0)
    cone(1.7,1.1,1.2); cone(1.5,2.1,1.2); sign(3.7,.45,'P','cblue',1.6,.7); car(.0,1.35,0,'cblue',1.1,.05,True)
    shot('state-error',(1.9,1.5,.4),9.2,1200,860)

# ---------- Selection cards ----------
def plinth(): cyl(0,0,-.16,.98,.13,'wall',bev=.05,seg=96); cyl(0,0,-.05,.86,.05,'roof',bev=.02,seg=96)
def pick(name,o=2.75,z=.32): shot(name,(0,0,z),o,900,760,(-.55,-1,.62))
def v_car(): plinth(); car(0,0,200,'cblue',1.5,.0,True); pick('pick-car')
def v_moto(): plinth(); moto(.05,0,200,'cpink',1.55,0); pick('pick-motorcycle',2.75,.38)
def r_student():
    plinth()
    for i,(k,a) in enumerate((('cblue',8),('cpink',-10),('cwhite',4))): 
        o=boxes([(-.5,-.36,0,.5,.36,.13)],k,.03); o.location.z=.0+i*.135; o.rotation_euler[2]=math.radians(a); p=boxes([(-.46,-.375,.02,.46,-.3,.11)],'roof',.005); p.location.z=i*.135; p.rotation_euler[2]=math.radians(a)
    cyl(0,0,.42,.27,.2,'cnavy',.29,.02); o=boxes([(-.44,-.44,.62,.44,.44,.665)],'cnavy',.015); o.rotation_euler[2]=math.radians(40); cyl(0,0,.66,.04,.03,'accent',bev=.01)
    boxes([(.0,-.012,.668,.46,.012,.68)],'accent',.003).rotation_euler[2]=math.radians(-62); a=math.radians(-62); cyl(.46*math.cos(a),.46*math.sin(a),.4,.03,.28,'accent',.018,.005,16)
    pick('pick-student',2.75,.36)
def r_staff():
    plinth(); o=boxes([(-.55,-.2,0,.55,.2,.72)],'cblue',.09); boxes([(-.56,-.215,.36,.56,.215,.4)],'cnavy',.01); boxes([(-.09,-.24,.3,.09,-.19,.46)],'cwhite',.02)
    ring([(x,z) for x,z in rr(-.2,.66,.2,.92,.09,8)],[(x,z) for x,z in rr(-.13,.6,.13,.85,.05,8)],-.05,.05,'cnavy',.012).rotation_euler[0]=math.pi/2
    b=boxes([(.18,-.5,.0,.5,-.46,.44)],'cwhite',.02); boxes([(.22,-.515,.2,.46,-.495,.38)],'cpink',.01); boxes([(.22,-.515,.11,.46,-.495,.14),(.22,-.515,.05,.4,-.495,.08)],'cnavy',0); boxes([(.28,-.52,.4,.4,-.49,.47)],'cnavy',.01)
    pick('pick-staff',2.75,.36)
def r_visitor():
    plinth(); e=[]
    for i in range(4): # folded map
        bm=bmesh.new(); x0=-.62+i*.31; z0,z1=(.05,.17) if i%2==0 else (.17,.05); v=[bm.verts.new(p) for p in((x0,-.45,z0),(x0+.31,-.45,z1),(x0+.31,.45,z1),(x0,.45,z0))]; bm.faces.new(v); o=obj(bm,'cwhite' if i%2==0 else 'wall2'); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.02
    glowline([(-.5,-.3),(-.2,-.05),(.05,-.2),(.25,.1)],.2,.022,True)
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=48,v_segments=24,radius=.25); obj(bm,'cpink',smooth=True,loc=(.27,.12,.78)); cyl(.27,.12,.18,.012,.46,'cpink',.225,.0,48); o=cyl(.27,-.125,.8,.1,.06,'cwhite',bev=.02,rot=(90,'X'))
    pick('pick-visitor',2.75,.4)

# ---------- Vehicles from above, for the bay layouts ----------
def tops():
    for n,k,f in(('white','cwhite',car),('blue','cblue',car),('silver','csilver',car),('pink','cpink',car),('moto','cblue',moto),('moto-pink','cpink',moto)):
        reset(); f(0,0,90,k,1); sun_from((-.5,.4,1.0),sun=2.2,world=.75); b=f is moto; cam((0,0,20),(0,0,0),ortho=1.16 if not b else 1.42,W=300 if not b else 280,H=640).rotation_euler=(0,0,0); render(OUT+'/top-'+n+'.png',pct,smp)

# ---------- Phone frame with an empty screen for the live preview ----------
def device():
    W_,H_=3.9,8.44; b=.17; e=bpy.data.objects.new('ph',None); bpy.context.scene.collection.objects.link(e); parts=[]
    x,y=W_/2,H_/2; parts+= [poly(rr(-x-b-.08,-y-b-.08,x+b+.08,y+b+.08,.74,24),-.62,-.04,'cnavy',.12,6), ring(rr(-x-b-.09,-y-b-.09,x+b+.09,y+b+.09,.75,24),rr(-x-b+.0,-y-b+.0,x+b-.0,y+b-.0,.67,24),-.5,.0,'rim',.04), ring(rr(-x-b,-y-b,x+b,y+b,.67,24),rr(-x,-y,x,y,.52,24),-.12,-.012,'port',.01)]
    h=poly(rr(-x-.02,-y-.02,x+.02,y+.02,.53,24),-.05,-.03,'port'); h.is_holdout=True; parts.append(h)
    parts+=[boxes([(-x-b-.15,1.6,-.42,-x-b-.05,2.5,-.22),(-x-b-.15,.45,-.42,-x-b-.05,1.35,-.22)],'rim',.03), boxes([(x+b+.05,.8,-.42,x+b+.15,2.2,-.22)],'rim',.03)]
    parts.append(poly(rr(-.62,y-.42,.62,y-.14,.13,12),-.03,-.008,'port'))
    for p in parts: p.parent=e
    e.rotation_euler=(math.radians(-14),math.radians(24),math.radians(-9)); sun_from((-.6,.7,1),sun=2.4,world=.8); W,H=1100,1500; co=cam((0,0,40),(0,0,0),ortho=11.2,W=W,H=H); co.rotation_euler=(0,0,0); bpy.context.view_layer.update(); s=bpy.context.scene
    def pj(a,b): v=wcv(s,co,e.matrix_world@Vector((a,b,-.03))); return [v.x*W,(1-v.y)*H]
    json.dump(dict(width=W,height=H,topLeft=pj(-x,y),topRight=pj(x,y),bottomLeft=pj(-x,-y)),open(OUT+'/device-phone.json','w')); render(OUT+'/device-phone.png',pct,smp)

S={'nav-drive':nav_drive,'nav-approach':nav_approach,'nav-walk':nav_walk,'faculty':p_faculty,'outdoor':p_outdoor,'roadside':p_roadside,'college':p_college,'moto':p_moto,'arrival':s_arrival,'full':s_full,'sensor':s_sensor,'empty':s_empty,'location':s_location,'error':s_error,'car':v_car,'motorcycle':v_moto,'student':r_student,'staff':r_staff,'visitor':r_visitor,'tops':tops,'device':device}
for n in(S if which=='all' else which.split(',')): reset(); S[n]()
