import os, sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); OUT=os.path.join(HERE,'out'); os.makedirs(OUT,exist_ok=True)
from lib import *
which,pct,smp=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); reset()
O=OUT+'/%s.png'%which
def road(a,b,c,d,i=0,g=.18,dash=True):
    ho=(c-a)>(d-b)
    plate(a-(0 if ho else g),b-(g if ho else 0),c+(0 if ho else g),d+(g if ho else 0),0,.026+i*.0015,'walk',.03,0)
    plate(a+.004,b+.004,c-.004,d-.004,0,.044+i*.0015,'road',.03,0)
    n=int((c-a if ho else d-b)/.6); m=(b+d)/2 if ho else (a+c)/2
    if dash: boxes([(a+.2+j*.6,m-.018,.05,a+.5+j*.6,m+.018,.058+i*.001) if ho else (m-.018,b+.2+j*.6,.05,m+.018,b+.5+j*.6,.058+i*.001) for j in range(n)],'line',0)
def lot(x,y,n,cars,bay=.62,glow=(),dep=1.15,gap=1.3,rows=2):
    w=n*bay; H=dep*rows+gap
    plate(x-.35,y-.35,x+w+.35,y+H+.35,0,.035,'walk',.2); plate(x-.15,y-.15,x+w+.15,y+H+.15,0,.055,'lot',.12)
    L=[]
    for i in range(n+1):
        L.append((x+i*bay-.015,y,.05,x+i*bay+.015,y+dep,.064))
        if rows>1: L.append((x+i*bay-.015,y+H-dep,.05,x+i*bay+.015,y+H,.064))
    boxes(L,'line',0)
    for r in range(rows):
        for i in range(n):
            cx=x+(i+.5)*bay; cy=y+dep*.5 if r==0 else y+H-dep*.5
            k=cars.get((r,i))
            if k: car(cx,cy,90 if r==0 else -90,k,.95,.055)
            if (r,i) in glow: 
                plate(cx-bay*.4,cy-dep*.42,cx+bay*.4,cy+dep*.42,.05,.068,glow[(r,i)],.08,0)
            # bay sensor
            yy=y+dep*.94 if r==0 else y+H-dep*.94
            bm=bmesh.new(); bmesh.ops.create_cone(bm,segments=20,radius1=.06,radius2=.05,depth=.035,cap_ends=True); obj(bm,'pinkglow' if k else 'glow',bevel=.008,loc=(cx,yy,.075))
def island(x0,y0,x1,y1,r=1.6):
    poly(rr(x0,y0,x1,y1,r,20),-.95,-.12,'wall',.22,6); poly(rr(x0+.12,y0+.12,x1-.12,y1-.12,r-.1,20),-.3,0,'grass',.05)
def clock(x,y,h=4.6):
    w=.95; building(x,y,w,w,h,6,1,1,units=(),)
    boxes([(x-.08,y-.08,h+.05,x+w+.08,y+w+.08,h+.95)],'wall',.04); boxes([(x-.14,y-.14,h+.93,x+w+.14,y+w+.14,h+1.05)],'roof',.03)
    for rot,loc in((('Y',-math.pi/2),(x-.09,y+w/2,h+.5)),(('X',math.pi/2),(x+w/2,y-.09,h+.5))):
        for rad,k,dz in((.33,'cnavy',.0),(.28,'roof',.02)):
            bm=bmesh.new(); bmesh.ops.create_cone(bm,segments=40,radius1=rad,radius2=rad,depth=.05+dz,cap_ends=True); bmesh.ops.rotate(bm,matrix=Matrix.Rotation(rot[1],3,rot[0]),verts=bm.verts); obj(bm,k,loc=loc)
        if rot[0]=='Y': boxes([(x-.13,y+w/2-.012,h+.5,x-.1,y+w/2+.012,h+.72),(x-.13,y+w/2-.15,h+.49,x-.1,y+w/2,h+.51)],'cnavy',0)
        else: boxes([(x+w/2-.012,y-.13,h+.5,x+w/2+.012,y-.1,h+.72),(x+w/2,y-.13,h+.49,x+w/2+.15,y-.1,h+.51)],'cnavy',0)
    bm=bmesh.new(); bmesh.ops.create_cone(bm,segments=4,radius1=.78,radius2=.02,depth=.8,cap_ends=True); bmesh.ops.rotate(bm,matrix=Matrix.Rotation(math.pi/4,3,'Z'),verts=bm.verts); obj(bm,'cnavy',bevel=.02,loc=(x+w/2,y+w/2,h+1.44))
r=random.Random(7)
iso=Vector((-1,-1,1.05))
def scatter(area,n,avoid,sm=.8,sM=1.25):
    P=[]; t=0
    while len(P)<n and t<4000:
        t+=1; x=r.uniform(area[0],area[2]); y=r.uniform(area[1],area[3])
        if any(a-.45<x<c+.45 and b-.45<y<d+.45 for a,b,c,d in avoid) or any((x-u)**2+(y-v)**2<.6 for u,v in P): continue
        P.append((x,y)); tree(x,y,r.uniform(sm,sM))
if which=='lot':
    island(-1.6,-1.6,7.6,6.4)
    lot(.2,.1,8,{(0,0):'cwhite',(0,1):'cblue',(0,3):'cpink',(0,4):'cwhite',(0,6):'csilver',(1,0):'cnavy',(1,2):'cwhite',(1,3):'csilver',(1,5):'cblue',(1,6):'cwhite',(1,7):'cpink'},glow={(0,2):'glow'},dep=1.2,gap=1.5)
    car(3.6,2.15,180,'cwhite',.95,.055,True)
    glowline(fillet([(3.0,2.15),(1.76,2.15),(1.76,1.2)],.5),.09,.035,True)
    building(1.0,4.95,4.2,1.0,.9,1,7,2,units=((.4,.25,.6,.5,.25),))
    for t in((-.9,-.8),(-.95,.9),(-.9,2.5),(-.8,4.3),(-.2,5.5),(.35,-1.05),(3.5,-1.05),(5.0,-1.0),(6.2,-.9),(6.8,.6),(6.7,2.4),(6.6,4.4),(6.1,5.6)): tree(*t,r.uniform(.85,1.15))
    for x in(0,1.8,3.6,5.4): bush(x+.2,-1.0,.4)
    lamp(5.75,4.45,0,1.5); lamp(-.4,1.9,0,1.5)
    boxes([(5.86,-.75,0,5.92,-.69,1.5)],'lampm',.01); boxes([(5.6,-.77,1.05,6.18,-.67,1.63)],'cblue',.05)
    cu=bpy.data.curves.new('p','FONT'); cu.body='P'; cu.font=bpy.data.fonts.load(HERE+'/Manrope.ttf'); cu.size=.5; cu.extrude=.012; cu.offset=.012; cu.align_x='CENTER'; cu.align_y='CENTER'
    o=bpy.data.objects.new('p',cu); o.rotation_euler=(math.pi/2,0,0); o.location=(5.89,-.785,1.34); cu.materials.append(M('roof')); bpy.context.scene.collection.objects.link(o)
    sun_from((-.55,.2,1.0),sun=2.3,world=.68); t=Vector((3,2.3,.1)); cam(t+iso*20,t,ortho=13.4,W=1700,H=1180)
elif which=='diorama':
    island(-1.5,-1.5,17.5,13.5,2.4)
    road(-1.3,4.4,17.3,5.3,0); road(5.2,-1.3,6.1,13.3,1); road(12.0,-1.3,12.9,13.3,2)
    B=[(-.3,6.6,2.6,5.2,2.2,2,4,7),(7.4,6.8,3.0,4.6,3.0,3,4,6),(14.0,6.6,2.3,5.0,2.0,2,4,7),(.4,.2,3.2,2.6,1.6,2,5,4),(14.2,.2,2.2,2.8,2.6,3,3,4)]
    for i,b in enumerate(B): building(*b,solar=False)
    clock(8.4,12.0,3.9)
    lot(7.2,.1,6,{(0,0):'cwhite',(0,2):'cblue',(0,3):'cpink',(1,0):'csilver',(1,1):'cwhite',(1,4):'cnavy',(1,5):'cwhite'},glow={(0,1):'glow',(1,3):'glow'},dep=1.1,gap=1.0)
    A=[(b[0]-.5,b[1]-.3,b[0]+b[2]+.2,b[1]+b[3]+.2) for b in B]+[(-2,4.1,18,5.6),(5,-2,6.3,14),(11.8,-2,13.1,14),(6.8,-.4,11.5,3.9),(8,11.4,9.8,13.3)]
    scatter((-.9,-.9,16.9,12.9),62,A)
    for c in((1.5,4.65,0,'cblue'),(9,5.05,180,'cwhite'),(14.8,4.65,0,'cpink'),(5.42,9,-90,'cwhite'),(12.65,1.5,90,'csilver'),(12.25,10.4,-90,'cblue')): car(*c,.95,.045)
    for x in(2.5,8.0,10.8,15.6): lamp(x,5.95,0,1.2)
    sun_from((-.55,.2,1.0),sun=2.3,world=.68); t=Vector((8,6,.8)); cam(t+Vector((-1,-1.15,.86))*30,t,ortho=26,W=2000,H=1300)
elif which=='director':
    bm=bmesh.new(); box(bm,-60,-60,-.2,120,60,0); obj(bm,'grass')
    road(-20,-.9,60,.9,0); road(9.5,-30,10.9,30,1)
    B=[(0.2,2.2,3.6,3.2,2.2,2,6,5),(5.0,2.4,3.4,3.4,3.2,3,5,5),(12.4,2.2,4.0,3.2,2.4,2,6,5),(17.8,2.4,3.5,3.5,3.4,3,5,5),(3.2,-5.9,4.2,3.0,2.0,2,6,5),(12.6,-5.8,4.2,3.2,2.8,3,6,5),(18.5,-5.6,4,3,2,2,6,5)]
    for i,b in enumerate(B): building(*b,accent=False)
    clock(23.5,2.6,5.2)
    A=[(b[0]-.5,b[1]-.3,b[0]+b[2]+.2,b[1]+b[3]+.2) for b in B]+[(-60,-1.3,120,1.3),(9,-60,11.4,60),(23,2,25,4)]
    for i in range(16): 
        x=-1+i*1.75
        if not 8.7<x<11.6: tree(x,1.75,1.05); tree(x+.5,-1.75,1.05)
    scatter((0,-14,45,20),150,A,1,1.7)
    for x in range(0,26,4):
        if x!=8: lamp(x+.8,1.32,0,1.6)
    car(2.7,-.42,0,'cwhite',1.05,.045,True); car(6.6,-.42,0,'cblue',1.05,.045,True); car(5.4,.45,180,'cpink',1.05,.045,True); car(13,.45,180,'csilver',1.05,.045,True); car(16,-.42,0,'cwhite',1.05,.045)
    glowline(fillet([(3.5,-.42),(10.2,-.42),(10.2,-6)],.6),.07,.045,True)
    for hx,hy,hr,hs,c in((75,20,22,.42,'#a9c0e6'),(80,-10,20,.36,'#b8cbec'),(70,42,20,.5,'#9db7e2'),(60,-32,16,.4,'#a9c0e6')):
        bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=64,v_segments=32,radius=hr); o=obj(bm,'wall',smooth=True,loc=(hx,hy,-2)); o.scale=(1,1.5,hs); o.data.materials[0]=mat('h'+c+str(hx),c,1,emit=.35)
    sun_from((-.7,-.75,.55),sun=2.1,world=1.0,sc='#ffe2d2',ang=5)
    w=bpy.context.scene.world.node_tree; bg=next(n for n in w.nodes if n.type=='BACKGROUND'); tc=w.nodes.new('ShaderNodeTexCoord'); sp=w.nodes.new('ShaderNodeSeparateXYZ'); rp=w.nodes.new('ShaderNodeValToRGB')
    rp.color_ramp.elements[0].color=srgb('#ffeef0'); rp.color_ramp.elements[0].position=0; rp.color_ramp.elements[1].color=srgb('#a4c6fa'); rp.color_ramp.elements[1].position=.4
    w.links.new(tc.outputs['Generated'],sp.inputs[0]); w.links.new(sp.outputs['Z'],rp.inputs[0]); w.links.new(rp.outputs[0],bg.inputs[0])
    c=cam((-5.2,-.9,3.3),(9,.75,1.15),lens=34,W=1760,H=990); c.data.dof.use_dof=True; c.data.dof.focus_distance=11; c.data.dof.aperture_fstop=1.2
elif which=='skyline':
    bm=bmesh.new(); box(bm,-8,-2.2,-.5,40,9,0); obj(bm,'grass')
    road(-8,-1.3,40,-.1,0)
    B=[(-3,2.4,3.6,3,2.2,2,6,4),(1.8,3.0,3.2,3,3.1,3,5,4),(6.2,2.2,3.4,3,1.9,2,5,4),(14.6,2.6,3.8,3,2.6,2,6,4),(19.6,2.2,3.0,3,3.3,3,5,4),(24,2.6,4.2,3,2.1,2,7,4),(29.4,2.4,3.4,3,2.9,3,5,4)]
    for b in B: building(*b)
    building(10.4,2.6,3.4,2.6,1.7,2,5,4,units=()); clock(11.6,2.3,4.2)
    for i in range(34):
        x=-4+i*1.12+r.uniform(-.3,.3); tree(x,r.uniform(.75,1.35),r.uniform(.8,1.3))
    for i in range(24): tree(-4+i*1.6,6.8+r.uniform(-.4,.6),r.uniform(1.2,1.9))
    for i,k in enumerate(('cwhite','cblue','cpink','csilver','cwhite','cblue','cwhite')): car(-1.5+i*4.7,-1.0 if i%2 else -.4,0 if i%2 else 180,k,1.0,.045)
    for i in range(8): lamp(-2+i*4.6,.25,0,1.7)
    sun_from((-.5,-.6,.9),sun=2.4,world=.72); t=Vector((13.5,2,2.45)); cam(t+Vector((0,-1,.2))*40,t,ortho=30,W=2400,H=720)
render(O,pct,smp,transp=which!='director')
