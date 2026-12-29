"""Conceptual campus map for the parking app (Part 6A.2b).

Renders the map artwork and writes `out/campus-map.json`: every landmark,
parking area and illustrative route projected into the pixel space of the
image. The street layout is invented. Phase 7 replaces both outputs.
"""
import os, sys, heapq; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); OUT=os.path.join(HERE,'out'); os.makedirs(OUT,exist_ok=True)
from lib import *
from bpy_extras.object_utils import world_to_camera_view as wcv
pct,smp=int(sys.argv[1]),int(sys.argv[2]); reset(); r=random.Random(11)
METRES=13  # invented scale, used only to give the demo data consistent distances

# Paler materials than the hero, so labels and routes stay readable on top.
mat('grass','#aecdb4',.95,hex2='#c0dabd',vscale=.22); mat('grass2','#9fc6a4',.95,hex2='#b0d2ac',vscale=.5)
mat('leaf','#6fb084',.85,hex2='#9acb9b',vscale=1.4); mat('road','#f4f7fe',.8,hex2='#f7faff'); mat('walk','#cfdcf1',.9)
mat('lot','#8fa0c6',.9,hex2='#99a9cd'); mat('water','#a5d1f7',.12); mat('plaza','#dfe7f5',.9); mat('glass','#7fa9e8',.15); mat('track','#f0a3b3',.9); mat('pitch','#9ccd95',.95)

# ---------- Streets ----------
def cat(P,n=14,closed=False):
    out=[]; m=len(P)
    for i in range(m if closed else m-1):
        g=(lambda k:P[k%m]) if closed else (lambda k:P[max(0,min(m-1,k))])
        p0,p1,p2,p3=g(i-1),g(i),g(i+1),g(i+2)
        for j in range(n):
            t=j/n; out.append(tuple(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3) for a,b,c,d in zip(p0,p1,p2,p3)))
    return out+([out[0]] if closed else [P[-1]])
RING=[(7.5,4.2),(20,2.4),(32.5,4.6),(38.6,13.8),(33.5,23.8),(21,26.6),(8.2,24.2),(3.2,14)]
STREETS=[cat(RING,16,True),cat([(3.2,14),(11,12.6),(20.4,14.2),(29.5,12.4),(38.6,13.8)],16),cat([(20,2.4),(19.2,8),(20.4,14.2),(21.6,20),(21,26.6)],16),
 cat([(7.5,4.2),(4.5,0),(3.5,-6),(-1,-14)],16),cat([(33.5,23.8),(39,29),(41,36),(48,44)],16),cat([(38.6,13.8),(46,14.6),(54,12),(66,13)],16),cat([(8.2,24.2),(4,30),(3,37),(-3,46)],16),cat([(3.2,14),(-4,15.5),(-12,13),(-24,15)],16)]
WID=[1.15,1.0,1.0,1.15,1.0,1.0,1.0,1.0]
def ribbon(P,w,z,k):
    bm=bmesh.new(); L=[]
    for i,(x,y) in enumerate(P):
        a=P[max(0,i-1)]; b=P[min(len(P)-1,i+1)]
        if P[0]==P[-1] and i in(0,len(P)-1): a,b=P[-2],P[1]
        d=Vector((b[0]-a[0],b[1]-a[1])).normalized(); n=(-d.y*w/2,d.x*w/2); L.append((bm.verts.new((x+n[0],y+n[1],z)),bm.verts.new((x-n[0],y-n[1],z))))
    for (a,b),(c,d) in zip(L,L[1:]): bm.faces.new((a,b,d,c))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); return obj(bm,k)
for i,(P,w) in enumerate(zip(STREETS,WID)): ribbon(P,w+.42,.02+i*.001,'walk'); ribbon(P,w,.04+i*.002,'road')
for i,P in enumerate(STREETS): # pale lane dashes
    for j in range(2,len(P)-3,3): ribbon([P[j],P[j+1]],.05,.07+i*.001,'walk')
ALL=[p for P in STREETS for p in P]
def nearroad(x,y): return min((x-a)**2+(y-b)**2 for a,b in ALL)**.5

bm=bmesh.new(); box(bm,-70,-60,-.2,120,110,0); obj(bm,'grass')
BLOCK=[]
def keep(a,b,c,d): BLOCK.append((a,b,c,d))

# ---------- Landmarks ----------
def B(x,y,w,d,h,f,**k):
    k.setdefault('units',((.3,.5,.8,.7,.3),)); building(x,y,w,d,h,f,max(2,round(w/.75)),max(2,round(d/.75)),**k); keep(x-.7,y-.4,x+w+.3,y+d+.3)
def plaza(a,b,c,d): plate(a,b,c,d,0,.028,'plaza',.4,0); keep(a,b,c,d)
def tower(x,y,h):
    w=1.0; building(x,y,w,w,h,4,1,1,units=()); boxes([(x-.08,y-.08,h,x+w+.08,y+w+.08,h+.9)],'wall',.04); boxes([(x-.14,y-.14,h+.88,x+w+.14,y+w+.14,h+1)],'roof',.03)
    bm=bmesh.new(); bmesh.ops.create_cone(bm,segments=40,radius1=.33,radius2=.33,depth=.05,cap_ends=True); bmesh.ops.rotate(bm,matrix=Matrix.Rotation(math.pi/2,3,'X'),verts=bm.verts); obj(bm,'cnavy',loc=(x+w/2,y-.1,h+.45))
    bm=bmesh.new(); bmesh.ops.create_cone(bm,segments=4,radius1=.8,radius2=.02,depth=.8,cap_ends=True); bmesh.ops.rotate(bm,matrix=Matrix.Rotation(math.pi/4,3,'Z'),verts=bm.verts); obj(bm,'cnavy',bevel=.02,loc=(x+w/2,y+w/2,h+1.4)); keep(x-.4,y-.4,x+w+.3,y+w+.3)
plaza(7.2,6.6,13.4,8.0); B(7.4,8.2,5.6,2.4,1.7,3); tower(9.7,8.0,3.0)                                   # Chancellery
plaza(7.0,16.2,13.4,17.6); B(7.4,17.8,5.6,3.6,1.5,2,units=((.12,.14,4.2,2.6,.7),(.24,.26,2.9,1.7,1.05)))  # Dewan Tunku Canselor
B(24.0,17.6,4.6,1.6,1.7,2); B(24.03,19.34,1.44,2.4,1.5,2,units=()); B(27.13,19.34,1.44,2.4,1.5,2,units=()); plaza(25.6,19.3,27.0,21.6)  # UM Central
B(23.2,6.4,4.0,3.0,2.3,3,solar=True)                                                                    # FSKTM
for i in range(3): B(17.2+i*2.6,29.0,1.5,3.4,2.0,4,units=((.3,.4,.5,.6,.25),))                         # KK10
for i in range(3): B(7.8,27.4+i*1.9,4.6,1.1,1.5,3,units=((.3,.3,.6,.4,.22),))                           # KK2
B(42.6,16.6,3.2,2.6,4.0,6,units=((.3,.3,1.1,1.0,.4),)); B(45.8,17.0,3.4,2.0,2.0,3); B(42.8,19.2,2.2,2.4,1.6,2,accent=False)  # PPUM
poly(rr(24.4,-5.0,32.2,-.6,2.1,20),0,.02,'track'); poly(rr(25.2,-4.2,31.4,-1.4,1.35,20),0,.035,'pitch'); keep(24,-5.4,32.6,-.3); B(20.2,-4.4,3.2,2.8,1.4,2) # Sports Centre
boxes([(24.9+i*.0,-.62+i*.22,0,31.7,-.42+i*.22,.16+i*.16) for i in range(4)],'wall',.02)
B(14.6,16.6,2.9,2.4,1.9,3); plaza(14.0,19.3,18.4,20.2)                                                      # Law
LAND=dict(chancellery=(10.2,9.4,4.6),dtc=(10.2,19.6,3.3),umcentral=(26.3,18.4,2.2),fsktm=(25.2,7.9,2.8),kk10=(20.5,30.7,2.4),kk2=(10.1,30.0,1.9),ppum=(44.2,17.9,4.6),sports=(28.3,-2.8,.3),law=(16.05,17.8,2.4))
DOOR=dict(chancellery=(10.2,7.2),dtc=(10.2,16.9),umcentral=(29.2,17.5),fsktm=(25.6,5.95),kk10=(24.1,28.2),kk2=(12.8,29.2),ppum=(44.2,16.0),sports=(28.2,.55),law=(18.6,18.0))
# Filler buildings and a pond
for b in((14.8,9.2,2.6,1.8,1.3,2),(31.8,8.6,2.8,2.0,1.6,2),(24.4,10.0,2.4,.9,1.0,1),(-3.6,7.5,2.6,3.4,1.5,2),(-3.6,18.4,2.8,3.4,1.7,2),(40.8,4.6,3.2,2.6,1.6,2),(12.2,-3.6,3.4,2.4,1.5,2),(40.6,24.6,2.6,2.2,1.5,2),(31.6,33.5,3,2,1.4,2),(47,7.0,2.6,2.6,1.4,2)): B(*b)
POND=cat([(29.4,14.6),(31.8,14.3),(33.8,15.2),(34.4,16.8),(32.6,17.2),(30.4,16.4)],12,True)[:-1]
poly(POND,0,.03,'water'); ribbon(cat([(29.1,14.3),(31.8,13.95),(34.2,15.0),(34.8,17.1),(32.6,17.6),(30.1,16.7)],12,True),.22,.025,'walk'); keep(28.8,13.8,35,17.8)

# ---------- Parking ----------
LOTS=[]    # ground outline of every parking area, in the order of Z
COL=['cwhite','cblue','csilver','cwhite','cpink','cnavy','cwhite']
def lot(x,y,n,rows=2,bay=.42,dep=.8,gap=.7,fill=.6,bike=False):
    w=n*bay; H=dep*rows+gap*(rows//2); plate(x-.3,y-.3,x+w+.3,y+H+.3,0,.035,'walk',.2,0); plate(x-.18,y-.18,x+w+.18,y+H+.18,0,.055,'lot',.14,0); keep(x-.5,y-.5,x+w+.5,y+H+.5)
    L=[]; ys=[]; yy=y; LOTS.append([(x-.18,y-.18),(x+w+.18,y-.18),(x+w+.18,y+H+.18),(x-.18,y+H+.18)])
    for q in range(rows): ys.append(yy); yy+=dep+(gap if q%2==0 else 0)
    for q,y0 in enumerate(ys):
        L+=[(x+i*bay-.012,y0,.05,x+i*bay+.012,y0+dep,.063) for i in range(n+1)]
        for i in range(n):
            if r.random()<fill: car(x+(i+.5)*bay,y0+dep/2,90 if q%2 else -90,r.choice(COL),.36 if bike else .66,.055)
    boxes(L,'line',0); return (x+w/2,y+H/2)
Z={}
Z['demo-faculty-a']=lot(28.4,6.5,7,2,fill=.45); Z['demo-um-central']=lot(29.8,18.7,7,2,fill=.5); Z['demo-kk10']=lot(25.4,28.6,8,2,fill=.8)
Z['demo-chancellery-court']=lot(14.6,6.0,7,2,fill=.6); Z['demo-law']=lot(14.7,21.6,8,2,fill=1); Z['demo-kk2']=lot(13.6,27.9,5,2,fill=.6)
Z['demo-ppum']=lot(42.4,10.2,8,2,fill=.8); Z['demo-sports']=lot(33.6,-3.4,9,2,fill=.35)
Z['demo-moto-central']=lot(22.6,14.9,9,1,.3,.6,.1,.6,True); Z['demo-moto-fsktm']=lot(24.0,4.55,9,1,.3,.6,.1,.4,True); Z['demo-moto-north']=lot(22.4,24.3,8,1,.3,.55,.1,.4,True)
def outline(P,h):
    L=[]; R=[]
    for i,p in enumerate(P):
        a=P[max(0,i-1)]; b=P[min(len(P)-1,i+1)]; d=Vector((b[0]-a[0],b[1]-a[1])).normalized(); L.append((p[0]-d.y*h,p[1]+d.x*h)); R.append((p[0]+d.y*h,p[1]-d.x*h))
    return L+R[::-1]
def road_bays(P,i0,i1,side,off,fill):
    seg=P[i0:i1]; pts=[]
    for a,b in zip(seg,seg[1:]):
        d=Vector((b[0]-a[0],b[1]-a[1])).normalized(); n=Vector((-d.y,d.x))*side; c=Vector(((a[0]+b[0])/2,(a[1]+b[1])/2)); q=c+n*off; pts.append((q.x,q.y)); 
        if r.random()<fill: car(q.x,q.y,math.degrees(math.atan2(d.y,d.x)),r.choice(COL),.66,.055)
    ribbon(pts,.62,.05,'lot'); LOTS.append(outline(pts,.31)); keep(min(p[0] for p in pts)-.4,min(p[1] for p in pts)-.4,max(p[0] for p in pts)+.4,max(p[1] for p in pts)+.4); return pts[len(pts)//2]
Z['demo-dtc-loop']=road_bays(STREETS[0],16*6+2,16*7-1,-1,.98,.7)
Z['demo-lakeside']=road_bays(STREETS[1],16*3-1,16*4-6,1,.92,.5)

# ---------- Planting and traffic ----------
TRAFFIC=[]
P=[]
def free(x,y,m=.45): return nearroad(x,y)>1.15 and not any(a-m<x<c+m and b-m<y<d+m for a,b,c,d in BLOCK)
def plant(area,n,sm,sM,gap):
    t=0; k=0
    while k<n and t<n*30:
        t+=1; x=r.uniform(area[0],area[2]); y=r.uniform(area[1],area[3])
        if not free(x,y) or any((x-u)**2+(y-v)**2<gap for u,v in P): continue
        P.append((x,y)); tree(x,y,r.uniform(sm,sM)); k+=1
for Q in STREETS[:3]:   # avenue planting
    for i in range(4,len(Q)-4,6):
        a,b=Q[i-1],Q[i+1]; d=Vector((b[0]-a[0],b[1]-a[1])).normalized()
        for s in(1,-1):
            x,y=Q[i][0]-d.y*1.22*s,Q[i][1]+d.x*1.22*s
            if free(x,y,.1): P.append((x,y)); tree(x,y,.72)
for k in range(46):     # groves
    x,y=r.uniform(-14,60),r.uniform(-14,46); e=r.uniform(1.2,2.6); plant((x-e,y-e*.8,x+e,y+e*.8),int(e*5),.75,1.25,.55)
plant((3,2,39,27),170,.6,1.0,.75); plant((-8,-8,52,38),260,.7,1.15,.9); plant((-30,-26,76,60),700,.8,1.35,1.2)
for _ in range(150):
    x,y=r.uniform(2,40),r.uniform(0,30)
    if free(x,y,.1): bush(x,y,r.uniform(.3,.5))
for _ in range(26):     # second lawn tone
    x,y,e=r.uniform(-8,52),r.uniform(-8,38),r.uniform(1.5,3.5)
    if free(x,y): poly([(x+e*(1+.18*math.sin(3*q/6+x))*math.cos(q/6.3662),y+e*.7*math.sin(q/6.3662)) for q in range(40)],-.1,.006+_*.0002,'grass2')
for i,(q,j) in enumerate(((0,20),(0,45),(0,70),(1,10),(1,40),(2,12),(2,52),(3,20),(5,16))):
    Q=STREETS[q]; a,b=Q[j],Q[j+1]; d=Vector((b[0]-a[0],b[1]-a[1])).normalized(); TRAFFIC.append(car(a[0]+d.y*.26,a[1]-d.x*.26,math.degrees(math.atan2(d.y,d.x))+180,COL[i%7],.7,.05))

# ---------- Illustrative routes (authoring only, not app logic) ----------
key=lambda p:(round(p[0],2),round(p[1],2)); G={}
for Q in STREETS:
    for a,b in zip(Q,Q[1:]):
        a,b=key(a),key(b); d=math.dist(a,b)
        if d: G.setdefault(a,{})[b]=d; G.setdefault(b,{})[a]=d
def path(a,b):
    D={a:0}; F={}; h=[(0,a)]
    while h:
        d,u=heapq.heappop(h)
        if u==b: break
        if d>D[u]: continue
        for v,c in G[u].items():
            if d+c<D.get(v,9e9): D[v]=d+c; F[v]=u; heapq.heappush(h,(d+c,v))
    o=[b]
    while o[-1]!=a: o.append(F[o[-1]])
    return o[::-1]
snap=lambda p:min(G,key=lambda q:math.dist(p,q))
START=key(STREETS[3][16+3])
length=lambda Q:sum(math.dist(a,b) for a,b in zip(Q,Q[1:]))
drive={k:path(START,snap(v))+[v] for k,v in Z.items()}
PAIR=dict(chancellery=['demo-chancellery-court','demo-dtc-loop','demo-moto-central','demo-faculty-a','demo-law'],dtc=['demo-dtc-loop','demo-law','demo-um-central','demo-kk2','demo-moto-central','demo-moto-north'],umcentral=['demo-um-central','demo-lakeside','demo-faculty-a','demo-law','demo-moto-central','demo-kk10'],
 fsktm=['demo-faculty-a','demo-moto-fsktm','demo-lakeside','demo-um-central','demo-chancellery-court'],kk10=['demo-kk10','demo-kk2','demo-um-central','demo-moto-north'],kk2=['demo-kk2','demo-dtc-loop','demo-law','demo-kk10','demo-moto-north'],
 ppum=['demo-ppum','demo-um-central','demo-lakeside','demo-moto-fsktm'],sports=['demo-sports','demo-faculty-a','demo-moto-fsktm','demo-chancellery-court'],law=['demo-law','demo-dtc-loop','demo-um-central','demo-moto-central','demo-moto-north'])
walk={}; BY_ROAD={'sports|demo-sports'}
for dst,L in PAIR.items():
    for z in L:
        a,b=Z[z],DOOR[dst]; direct=[a,((a[0]+b[0])/2+(b[1]-a[1])*.08,(a[1]+b[1])/2-(b[0]-a[0])*.08),b]
        net=[a]+path(snap(a),snap(b))+[b]; Q=net if dst+'|'+z in BY_ROAD or length(net)<1.45*length(direct) or length(direct)>9 else cat(direct,8); walk[dst+'|'+z]=Q

sun_from((-.6,-.15,1.0),sun=2.0,world=.68,ang=18)
t=Vector((22.5,14.2,0)); W,H=3600,2700; el=math.radians(52); az=math.radians(-90-22)
co=cam(t+Vector((math.cos(az)*math.cos(el),math.sin(az)*math.cos(el),math.sin(el)))*90,t,ortho=64,W=W,H=H)
bpy.context.view_layer.update(); s=bpy.context.scene
def pj(p,z=.08): v=wcv(s,co,Vector((p[0],p[1],p[2] if len(p)>2 else z))); return [round(v.x*W,1),round((1-v.y)*H,1)]
def d(Q): return 'M'+' L'.join('%g %g'%tuple(pj(p)) for p in Q)
def thin(Q): return Q
json.dump(dict(width=W,height=H,start=pj(START),landmarks={k:pj(v) for k,v in LAND.items()},doors={k:pj(v) for k,v in DOOR.items()},parking={k:pj(v) for k,v in Z.items()},
 driving={k:dict(path=d(Q),metres=round(length(Q)*METRES/10)*10) for k,Q in drive.items()},walking={k:dict(path=d(Q),metres=round(length(Q)*METRES/10)*10) for k,Q in walk.items()}),open(OUT+'/campus-map.json','w'),indent=1)
if pct: render(OUT+'/campus-map.png',pct,smp,transp=False)
