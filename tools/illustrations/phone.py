import os, sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); OUT=os.path.join(HERE,'out'); os.makedirs(OUT,exist_ok=True)
from lib import *
from bpy_extras.object_utils import world_to_camera_view as wcv
pct=int(sys.argv[1]); smp=int(sys.argv[2]); reset()
LX,LY=20.5,10.4
# phone body
poly(rr(0,0,LX,LY,1.75,20),-1.45,-.06,'bodyc',.16,5)
ring(rr(-.02,-.02,LX+.02,LY+.02,1.77,20),rr(.17,.17,LX-.17,LY-.17,1.6,20),-.2,.0,'rim',.05)
poly(rr(.15,.15,LX-.15,LY-.15,1.62,20),-.3,-.05,'bezel')
S=.42; poly(rr(S,S,LX-S,LY-S,1.36,20),-.1,.0,'grass',.02)
# side details
boxes([(13.2,-.07,-.93,15.2,.1,-.55)],'rim',.06); boxes([(13.24,-.085,-.9,15.16,.1,-.58)],'bodyc',.06)
boxes([(1.95,-.012,-1.4,2.0,.1,-.1),(18.4,-.012,-1.4,18.45,.1,-.1)],'rim',0)
def yz(cy,cz,ry,rz,k):
    p=rr(-ry,-rz,ry,rz,min(ry,rz)*.98,8); bm=bmesh.new(); a=[bm.verts.new((-.012,cy+u,cz+v)) for u,v in p]; b=[bm.verts.new((.1,cy+u,cz+v)) for u,v in p]
    bm.faces.new(a); bm.faces.new(b[::-1]); n=len(p); [bm.faces.new((a[i],b[i],b[(i+1)%n],a[(i+1)%n])) for i in range(n)]; bmesh.ops.recalc_face_normals(bm,faces=bm.faces); obj(bm,k)
yz(5.2,-.76,.68,.2,'rim'); yz(5.2,-.76,.62,.15,'port')
for i in range(4): yz(7.0+i*.42,-.76,.11,.11,'port'); yz(2.15+i*.42,-.76,.11,.11,'port')
# streets
x0,x1,y0,y1=S+.02,LX-S-.02,S+.02,LY-S-.02
_n=[0]
def street(a,b,c,d):
    _n[0]+=1; e=_n[0]*.0015; g=.16; ho=(c-a)>(d-b)
    plate(a-(0 if ho else g),b-(g if ho else 0),c+(0 if ho else g),d+(g if ho else 0),0,.026+e,'walk',.02,0)
    return (a,b,c,d)
ST=[street(1.9,4.4,11.3,5.3),street(6.15,y0,6.95,y1),street(10.5,y0,11.3,y1),street(10.7,3.1,16.3,3.9),street(15.5,y0,16.3,y1)]
for i,a in enumerate(ST): a=(a[0]+.004,a[1]+.004,a[2]-.004,a[3]-.004); plate(*a,.0,.042+i*.0015,'road',.02,0)
# lane dashes + crossings
D=[]
for x in [i*.5+2 for i in range(18)]:
    if not(5.9<x<7.1 or 10.2<x<11.4): D.append((x,4.835,.046,x+.24,4.865,.054))
for cx in(6.55,10.9,15.9):
    for y in [i*.5+.7 for i in range(18)]:
        if not(3.6<y<5.95 or (cx>8 and 2.3<y<4.5)): D.append((cx-.015,y,.046,cx+.015,y+.24,.054))
for cx in(5.72,7.1,10.05):
    for i in range(6): D.append((cx,4.46+i*.14,.046,cx+.26,4.53+i*.14,.054))
for cx,cy in((6.15,5.55),(6.15,3.9),(10.5,5.55),(15.5,4.2),(15.5,2.6)):
    for i in range(5): D.append((cx+.08+i*.14,cy,.046,cx+.15+i*.14,cy+.24,.054))
boxes(D,'line',0)
# lawns of a second tone
for p in((.9,6.0,2.7,9.3),(11.7,.9,15.1,2.6),(16.8,7.6,19.2,9.3),(1.4,1.0,5.7,3.8)): plate(*p,0,.008,'grass2',.6,0)
# buildings
building(3.35,6.35,2.2,2.9,1.85,2,4,5,units=((.25,.5,.8,.8,.4),))
building(11.95,4.95,2.45,4.15,1.9,2,4,7,units=((.35,.3,.95,1.0,.45),),solar=True)
building(17.0,2.75,2.45,4.3,1.8,2,4,7,units=((.45,.08,.7,.7,.3),))
# footpaths
P=[(2.55,5.3,2.95,8.1),(2.55,7.6,3.0,8.0),(11.3,6.85,11.6,7.25),(16.3,4.65,16.65,5.15),(13.0,.45,13.35,3.0),(13.2,1.6,15.4,1.95),(3.1,.5,3.45,4.3),(3.3,2.2,6.1,2.55),(16.4,7.55,19.8,7.85),(17.9,7.8,18.25,9.9),(13.6,9.4,15.4,9.65),(14.7,4.0,15.0,9.6)]
[boxes([(a,b,0,c,d,.022+i*.0007)],'walk',0) for i,(a,b,c,d) in enumerate(P)]
# upper parking court with canopy hall
plate(7.2,6.0,10.1,9.6,0,.035,'walk',.15); plate(7.4,6.2,9.9,9.4,.0,.055,'lot',.1)
building(8.1,8.6,1.8,.85,.8,1,4,2,units=())
boxes([(7.5+i*.42,6.3,.05,7.52+i*.42,7.0,.062) for i in range(6)],'line',0)
for i,k in((0,'csilver'),(2,'cwhite'),(4,'cblue')): car(7.72+i*.42,6.65,90,k,.62,.055)
# lower lot
plate(7.2,.95,10.3,3.95,0,.035,'walk',.15); plate(7.35,1.1,10.15,3.8,0,.055,'lot',.1)
L=[]
for i in range(6): L+= [(7.5+i*.5,1.2,.05,7.525+i*.5,2.05,.062),(7.5+i*.5,2.85,.05,7.525+i*.5,3.7,.062)]
boxes(L,'line',0)
for i,row,k in((0,0,'cwhite'),(1,0,'cpink'),(3,0,'cblue'),(4,0,'cwhite'),(0,1,'cblue'),(3,1,'cwhite'),(4,1,'csilver')): car(7.76+i*.5,1.62 if row==0 else 3.28,90 if row==0 else -90,k,.78,.055)
plate(8.03,2.88,8.47,3.68,.05,.064,'glow',.05,0)
# moving cars
car(6.35,8.3,-90,'cblue',.8,.045); car(15.7,8.4,-90,'cwhite',.8,.045); car(11.1,1.6,90,'cpink',.8,.045)
# trees
T=[(1.2,7.1,1.05),(1.5,8.4,.95),(2.2,9.35,.9),(1.75,6.2,1.0),(5.9,9.4,.8),(3.9,9.75,.7),(1.35,2.6,1.15),(2.3,1.25,1.1),(4.4,1.2,1.1),(5.4,1.4,.9),(4.6,3.3,.85),(2.5,3.4,.9),
 (11.75,9.6,.85),(12.6,9.65,.95),(14.95,9.75,.9),(12.0,1.9,.95),(12.4,1.0,.9),(14.2,1.05,1.0),(15.0,1.1,.85),(14.5,2.4,.7),(9.95,9.8,.75),
 (17.1,1.5,1.0),(18.6,1.3,1.0),(19.5,1.9,.8),(17.0,8.8,1.05),(18.9,8.9,1.05),(17.4,9.6,.85),(19.6,8.0,.9),(16.7,7.2,.75),(7.3,.72,.6),(9.6,.72,.6)]
for t in T: tree(*t)
r=random.Random(2)
for x,y in((3.1,5.75),(5.7,5.8),(11.7,4.75),(11.75,8.9),(14.65,5.4),(14.6,8.6),(16.75,3.1),(16.75,6.8),(16.8,2.4),(19.75,3.4),(19.75,5.6),(2.0,2.2),(3.8,3.0),(5.2,2.9),(13.7,2.3),(14.0,1.95),(7.15,9.75),(8.6,9.85),(18.4,7.35),(1.0,5.3),(1.2,4.2)): bush(x,y,r.uniform(.3,.45))
for x,y in((5.0,4.2),(8.9,5.6),(12.6,4.15),(14.3,4.15),(5.95,7.4),(10.3,7.6),(16.5,8.6),(15.3,6.2)): lamp(x,y)
boxes([(3.8+i*1.0,2.62,.08,4.2+i*1.0,2.76,.12) for i in range(2)]+[(13.45,1.15,.08,13.59,1.5,.12)],'bench',.01)
# route light (soft spill; crisp line is drawn on the web layer)
RT=fillet([(3.1,4.85),(10.9,4.85),(10.9,3.5),(15.9,3.5),(15.9,4.9),(16.95,4.9)],.45)
glowline(RT)
sun_from((-.55,.25,1.0),sun=2.3,world=.66)
c=Vector((LX/2,LY/2,-.1)); W,H=2200,1420
co=cam(c+Vector((-1,-1,math.sqrt(2)*math.tan(math.radians(35.264))))*30,c,ortho=23.6,W=W,H=H)
bpy.context.view_layer.update(); s=bpy.context.scene
def pj(x,y,z=0): v=wcv(s,co,Vector((x,y,z))); return [round(v.x*W,1),round((1-v.y)*H,1)]
json.dump(dict(W=W,H=H,route=[pj(a,b,.12) for a,b in RT],start=pj(3.1,4.85,.12),dest=pj(18.2,4.9,1.95),p1=pj(8.6,7.6,.06),p2=pj(8.25,3.28,.06),b1=pj(12.9,7,2.5),corners=[pj(0,0,0),pj(LX,0,0),pj(LX,LY,0),pj(0,LY,0)],frame=[pj(-2,-2.4,-1.4),pj(LX+2,-2.4,-1.4),pj(LX+2,LY+2.4,-1.4),pj(-2,LY+2.4,-1.4)]),open(OUT+'/phone.json','w'))
render(OUT+'/phone.png',pct,smp)
