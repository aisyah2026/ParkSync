"""Camera stills of the conceptual campus for Interactive Campus and Director Mode (Part 6A.2c).

python campus_views.py <view|group|all> <percent> <samples>

The model comes from `campus_map.py`, so every still shows the same invented
campus as the parking app. Each still also writes `out/view-<id>.json` with its
camera matrix. The website projects markers, routes and effects through that
matrix, so a live 3D camera can take over in Phase 7 with the same overlays.
Use a size of 0 to write matrices without rendering.
"""
import os, sys
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); OUT=os.path.join(HERE,'out'); os.makedirs(OUT,exist_ok=True)
which,PCT,SMP=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
sys.argv=['campus_map.py','0','1']; exec(open(os.path.join(HERE,'campus_map.py')).read())
import lib
W,H=2400,1500; AZ=-112; sc=bpy.context.scene

# ---------- Richer materials than the flat map ----------
def tone(k,a,b=None):
    n=M(k).node_tree.nodes; ramp=next((x for x in n if x.type=='VALTORGB'),None); p=next(x for x in n if x.type=='BSDF_PRINCIPLED')
    if ramp: ramp.color_ramp.elements[0].color=srgb(a); ramp.color_ramp.elements[1].color=srgb(b or a)
    else: p.inputs['Base Color'].default_value=srgb(a)
tone('grass','#93c793','#a9d5a2'); tone('grass2','#86bd8b','#98ca92'); tone('leaf','#5da877','#90cd92'); tone('road','#b9c5e0','#c5d0e7'); tone('walk','#e8effa')
tone('lot','#7f90ba','#8b9bc2'); tone('plaza','#dfe7f6'); tone('glass','#6b9ae4'); tone('track','#f08fa6'); tone('pitch','#8ac784'); tone('water','#86c3f6'); tone('trunk','#a77c69')
for e in TRAFFIC:
    for o in [e,*e.children]: o.hide_render=True
# The map is too small to tell, but up close the motorcycle bays need motorcycles
import ast
_src=open(os.path.join(HERE,'app_scenes.py')).read(); exec('\n'.join(ast.get_source_segment(_src,n) for n in ast.parse(_src).body if getattr(n,'name','') in('cyl','extrude','moto')))
for i,e in enumerate([o for o in sc.collection.objects if o.type=='EMPTY' and abs(o.scale[0]-.36)<.001]):
    moto(e.location.x,e.location.y,math.degrees(e.rotation_euler[2])+180,('cblue','cpink','cwhite')[i%3],.62,.055)
    for o in [*e.children,e]: bpy.data.objects.remove(o)
# Cars that fill the empty bays of Faculty zone A, for the still that shows it full
PARKED=[o.location.copy() for o in sc.collection.objects if o.name.split('.')[0]=='car']; EXTRA=[]
for q,y_ in enumerate((6.9,8.4)):
    for i in range(7):
        x_=28.4+(i+.5)*.42
        if not any((p.x-x_)**2+(p.y-y_)**2<.02 for p in PARKED): EXTRA.append(car(x_,y_,90 if q else -90,COL[(i*3+q*2)%7],.66,.055))
bm=bmesh.new(); box(bm,-400,-300,-.4,500,600,-.21); obj(bm,'grass')

# ---------- Landmark details ----------
def cyl(x,y,z,rad,h,k,r2=None,bev=.02,seg=40):
    b=bmesh.new(); bmesh.ops.create_cone(b,segments=seg,radius1=rad,radius2=rad if r2 is None else r2,depth=h,cap_ends=True); return obj(b,k,bevel=bev,seg=3,loc=(x,y,z+h/2))
def columns(x0,x1,y,n,h,r_=.07): [cyl(x0+(x1-x0)*i/(n-1),y,0,r_,h,'wall',bev=.01,seg=20) for i in range(n)]
columns(7.7,12.7,17.45,11,1.42); boxes([(7.5,17.25,1.4,12.9,17.85,1.52)],'roof',.03); boxes([(7.5,17.05+i*.1,0,12.9,17.25+i*.1,.05+i*.05) for i in range(3)],'walk',.01)      # DTC colonnade
columns(14.8,17.3,16.38,6,1.3,.06); boxes([(14.6,16.2,1.28,17.5,16.62,1.4)],'roof',.03)                                                                            # Law portico
poly([(44.75+.62*math.cos(i/24*math.pi),18.6+.62*math.sin(i/24*math.pi)) for i in range(48)],4.05,4.14,'cblue',.01); boxes([(44.55,18.3,4.14,44.65,18.9,4.16),(44.85,18.3,4.14,44.95,18.9,4.16),(44.65,18.55,4.14,44.85,18.65,4.16)],'line',0)  # PPUM helipad
boxes([(43.95,16.5,2.95,44.45,16.57,3.12)],'accent',.01); boxes([(44.12,16.488,2.78,44.28,16.56,3.29)],'accent',.01); boxes([(43.2,15.75,.85,45.2,16.65,.95)],'accent',.02); columns(43.3,45.1,15.85,3,.86,.04)
for x,y in((24.1,-5.2),(32.5,-5.2),(24.1,.45),(32.5,.45)): boxes([(x-.04,y-.04,0,x+.04,y+.04,2.7)],'lampm',.01); boxes([(x-.24,y-.05,2.62,x+.24,y+.05,2.86)],'head',.02)       # Sports floodlights
for i in range(4): cyl(25.8+i*.33 if i%2 else 25.95+i*.3,19.9+i*.42,.0,.015,.36,'lampm',bev=0,seg=8); cyl(25.8+i*.33 if i%2 else 25.95+i*.3,19.9+i*.42,.34,.24,.12,'cpink' if i%2 else 'cwhite',.02,0,8)  # UM Central umbrellas
boxes([(24.0,17.12,.72,28.6,17.62,.8)],'accent',.02); columns(24.1,28.5,17.2,8,.72,.03)
for i in range(3): boxes([(17.14+i*2.6,28.94,1.86,18.76+i*2.6,29.0,1.96)],'accent',.01); boxes([(7.74,27.34+i*1.9,1.36,7.8,28.56+i*1.9,1.46)],'accent',.01)              # Colleges
cyl(26.6,8.9,2.3,.05,.5,'lampm',bev=0); cyl(26.6,8.9,2.78,.05,.18,'cwhite',.3,.0)                                                                                 # FSKTM dish
for i in range(3): boxes([(8.0+i*.5,6.75,0,8.03+i*.5,6.78,1.2)],'lampm',0); boxes([(8.03+i*.5,6.755,.9,8.33+i*.5,6.775,1.15)],('cpink','cwhite','cblue')[i],0)         # Chancellery flags
for Q in STREETS[:4]:   # street lamps and a few zebra crossings
    for i in range(9,len(Q)-6,14):
        a,b=Q[i-1],Q[i+1]; d_=Vector((b[0]-a[0],b[1]-a[1])).normalized(); lamp(Q[i][0]-d_.y*.82,Q[i][1]+d_.x*.82,0,1.25)
    for i in range(7,len(Q)-6,31):
        p=Vector(Q[i]); d_=(Vector(Q[i+1])-Vector(Q[i-1])).normalized(); n_=Vector((-d_.y,d_.x))
        for j in range(-3,4): c_=p+n_*j*.14; poly([tuple(c_+d_*.2+n_*.04),tuple(c_-d_*.2+n_*.04),tuple(c_-d_*.2-n_*.04),tuple(c_+d_*.2-n_*.04)],.05,.075,'line')
# One network gateway beside each area, used by the IoT overlays
def outset(poly_):
    x,y=min(poly_,key=lambda p:p[0]-p[1]*.3); return (x-.28,y+.02)
AREAS=dict(zip(Z,LOTS)); GATE={k:outset(v) for k,v in AREAS.items()}; GATE['demo-dtc-loop']=(2.05,12.2); GATE['demo-lakeside']=(28.4,13.9)
for x,y in GATE.values(): boxes([(x-.03,y-.03,0,x+.03,y+.03,1.7)],'lampm',.008); boxes([(x-.09,y-.07,1.45,x+.09,y+.07,1.72)],'cwhite',.02); boxes([(x-.012,y-.012,1.7,x+.012,y+.012,2.0)],'lampm',0)
POSTS=[o for o in sc.collection.objects if o.type=='MESH' and o.data.materials and o.data.materials[0].name in('lampm','head') and max(o.dimensions[:2])<.6]
for o in POSTS: o['at']=[sum(c[i] for c in o.bound_box)/8+o.location[i] for i in range(3)]
TREES=[o for o in sc.collection.objects if o.name.split('.')[0] in('t','b')]

# ---------- Close-up set: one stretch of bays with its sensors ----------
CX,CY=-160,-120  # far from the campus, so neither set shows in the other
SBAY=1.0; SENSORS=[]; HERO=[]
def closeup():
    bx=lambda x:CX+x; by=lambda y:CY+y
    plate(bx(-7),by(-3.6),bx(13),by(6.4),-.2,.05,'walk',.3,0); plate(bx(-6.8),by(-3.4),bx(12.8),by(4.2),0,.06,'lot',.3,0)
    L=[]; kinds={(0,0):'cwhite',(0,1):'cblue',(0,3):'csilver',(0,5):'cwhite',(0,6):'cpink',(0,8):'cnavy',(1,0):'cblue',(1,2):'cwhite',(1,3):'cpink',(1,5):'cwhite',(1,6):'cblue',(1,8):'csilver'}
    for q in(0,1):
        y0,y1=(2.0,4.0) if q==0 else(-3.2,-1.2)
        L+=[(bx(-4.5+i*SBAY-.02),by(y0),.055,bx(-4.5+i*SBAY+.02),by(y1),.066) for i in range(12)]
        for i in range(11):
            cx,cy=bx(-4+i*SBAY),by((y0+y1)/2)
            if (q,i) in kinds: car(cx,cy,-90 if q==0 else 90,kinds[(q,i)],1.55,.06)
            cyl(cx,cy,.05,.13,.045,'cwhite',.105,.014,40); cyl(cx,cy,.092,.055,.01,'glow',bev=0,seg=24); SENSORS.append((q,i,cx,cy))
    boxes(L,'line',0)
    HERO.append(car(bx(-2),by(3.0),-90,'cpink',1.55,.06,True))   # the arriving car, shown in one still only
    [tree(bx(-6+i*1.5),by(5.3+(i%2)*.5),1.5) for i in range(13)]; [tree(bx(-7.5+i*1.9),by(8.2+(i%3)*.8),1.9) for i in range(13)]; [tree(bx(-6.2+i*4.3),by(-4.6),1.2) for i in range(5)]
    building(bx(-4),by(10.4),7,4,3.6,3,8,5); building(bx(5.5),by(11),6,4,2.8,2,7,5)
    boxes([(bx(4.96),by(4.5),0,bx(5.04),by(4.58),3.2)],'lampm',.01); boxes([(bx(4.82),by(4.42),2.7,bx(5.18),by(4.66),3.15)],'cwhite',.04); boxes([(bx(4.985),by(4.525),3.1,bx(5.015),by(4.555),3.7)],'lampm',0)
closeup(); FOLLOW=car(19.1,5.6,96,'cblue',.72,.05); QUEUE=[]
_q=min(STREETS,key=lambda Q:min(math.hypot(x-19.1,y-5.6) for x,y in Q)); _i=min(range(len(_q)),key=lambda i:math.hypot(_q[i][0]-19.1,_q[i][1]-5.6)); _s=1 if _q[_i+1][1]>_q[_i][1] else -1
def follow_car(gap,k,back=False):   # traffic around the followed car, on the drawn avenue
    run=0; i=_i
    while run<gap and 0<i+_s<len(_q)-1: run+=math.dist(_q[i],_q[i+_s]); i+=_s
    d=(Vector(_q[i+_s])-Vector(_q[i])).normalized(); side=.27*(-1 if back else 1)
    QUEUE.append(car(_q[i][0]-d.y*side,_q[i][1]+d.x*side,math.degrees(math.atan2(d.y,d.x))+(180 if back else 0),k,.72,.05))
follow_car(1.7,'cwhite'); follow_car(3.3,'cpink'); follow_car(5.6,'csilver'); follow_car(2.6,'cwhite',True); follow_car(6.5,'cblue',True)
CLOSE_GATE=(CX+5,CY+4.54,3.4)

# ---------- Atmosphere ----------
SUN=next(o for o in sc.collection.objects if o.type=='LIGHT')
for hx,hy,hr,hs,c in((10,175,55,.24,'#bfd2f1'),(95,165,60,.3,'#aec5ec'),(-85,150,58,.26,'#b8cdef'),(150,110,50,.28,'#b4caee'),(45,215,80,.3,'#c9daf5'),(-140,95,50,.24,'#bccff0')):
    b=bmesh.new(); bmesh.ops.create_uvsphere(b,u_segments=72,v_segments=36,radius=hr); o=obj(b,'wall',smooth=True,loc=(hx,hy,-4)); o.scale=(1.3,1,hs); o.data.materials[0]=mat('hill'+c,c,1); o['hill']=1
def fogged(near,far,colour,top=.94):
    for m in lib._m.values():
        nt=m.node_tree; out=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'); f=nt.nodes.get('fogmix')
        if not f:
            f=nt.nodes.new('ShaderNodeMixShader'); f.name='fogmix'; e=nt.nodes.new('ShaderNodeEmission'); e.name='fogcol'; c=nt.nodes.new('ShaderNodeCameraData'); r_=nt.nodes.new('ShaderNodeMapRange'); r_.name='fogmap'
            lp=nt.nodes.new('ShaderNodeLightPath'); mu=nt.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'; src=out.inputs[0].links[0].from_socket
            nt.links.new(c.outputs['View Distance'],r_.inputs[0]); nt.links.new(r_.outputs[0],mu.inputs[0]); nt.links.new(lp.outputs['Is Camera Ray'],mu.inputs[1]); nt.links.new(mu.outputs[0],f.inputs[0]); nt.links.new(src,f.inputs[1]); nt.links.new(e.outputs[0],f.inputs[2]); nt.links.new(f.outputs[0],out.inputs[0])
        nt.nodes['fogcol'].inputs[0].default_value=srgb(colour); q=nt.nodes['fogmap']; q.inputs[1].default_value=near; q.inputs[2].default_value=far; q.inputs[3].default_value=0; q.inputs[4].default_value=top
WN=sc.world.node_tree; BG=next(n for n in WN.nodes if n.type=='BACKGROUND')
tc=WN.nodes.new('ShaderNodeTexCoord'); sp=WN.nodes.new('ShaderNodeSeparateXYZ'); RP=WN.nodes.new('ShaderNodeValToRGB'); WN.links.new(tc.outputs['Generated'],sp.inputs[0]); WN.links.new(sp.outputs['Z'],RP.inputs[0]); WN.links.new(RP.outputs[0],BG.inputs[0]); RP.color_ramp.elements[1].position=.4
LP=WN.nodes.new('ShaderNodeLightPath'); BS=WN.nodes.new('ShaderNodeMapRange'); WN.links.new(LP.outputs['Is Camera Ray'],BS.inputs[0]); BS.inputs[4].default_value=1; WN.links.new(BS.outputs[0],BG.inputs[1])  # the sky is brighter to the eye than as a light
def light(kind):
    RE=RP.color_ramp.elements
    if kind=='dusk':
        RE[0].color=srgb('#ffdcd8'); RE[1].color=srgb('#86a2e2'); BS.inputs[3].default_value=.72; SUN.data.energy=1.9; SUN.data.color=srgb('#ffc2a8')[:3]; SUN.rotation_euler=Vector((-1.0,.35,.42)).to_track_quat('Z','Y').to_euler()
        g=next(n for n in M('glass').node_tree.nodes if n.type=='BSDF_PRINCIPLED'); g.inputs['Emission Color'].default_value=srgb('#ffd9a0'); g.inputs['Emission Strength'].default_value=.6
        next(n for n in M('head').node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Emission Strength'].default_value=9; return '#dccbe6'
    RE[0].color=srgb('#eaf2ff'); RE[1].color=srgb('#9fc3f6'); BS.inputs[3].default_value=.86; SUN.data.energy=2.25; SUN.data.color=srgb('#fff4e6')[:3]; SUN.data.angle=math.radians(7); SUN.rotation_euler=Vector((-.62,-.2,.82)).to_track_quat('Z','Y').to_euler()
    next(n for n in M('glass').node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Emission Strength'].default_value=0; next(n for n in M('head').node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Emission Strength'].default_value=2; return '#e3edfd'

# ---------- Views: target, distance, elevation, azimuth, lens, fog near and far ----------
def centre(k): p=AREAS[k]; return (sum(a for a,_ in p)/len(p),sum(b for _,b in p)/len(p))
V={}
def view(id,t,dist,el,az=AZ,lens=38,fog=None,fstop=None,**k): V[id]=dict(t=t,dist=dist,el=el,az=az,lens=lens,fog=fog or(dist*1.5,dist*4.5),fstop=fstop,**k)
view('overview',(22.8,13.6,0),75,38,lens=36,fog=(76,150)); view('overview-bare',(22.8,13.6,0),75,38,lens=36,fog=(76,150),bare=True); view('overview-dusk',(22.8,13.6,0),75,38,lens=36,fog=(76,160),dusk=True)
view('aerial',(23,15.5,2.6),64,18,lens=30,fog=(60,200)); view('aerial-dusk',(23,15.5,2.6),64,18,lens=30,fog=(60,210),dusk=True)
LM=dict(chancellery=((10.2,9,1.4),15,25,-118),dtc=((10.2,19,.9),15.5,27,-122),umcentral=((26.4,19.2,.9),14,30,-128),fsktm=((25.4,7.8,1.1),14,28,-124),kk10=((20.6,30.6,1),16,28,-122),kk2=((10.4,29.8,.8),15,30,-60),ppum=((45.4,18,1.8),18,24,-124),sports=((28,-2.2,.4),18,28,-114),law=((16.1,17.7,.9),12,27,-120))
for k,(t_,d_,e_,a_) in LM.items(): view('landmark-'+k,t_,d_,e_,a_,40,fstop=.16)
for k in AREAS: x,y=centre(k); view('area-'+k[5:],(x,y,.2),{'demo-dtc-loop':12,'demo-lakeside':10}.get(k,9.2 if 'moto' in k else 11.5),36,AZ if k!='demo-dtc-loop' else 160,40,fstop=.18)
V['area-faculty-a-full']=dict(V['area-faculty-a'],full=True)
view('bay',(CX-1.6,CY+2.4,.3),9.2,33,-118,38,(16,60),.3); view('sensor',(CX-1.8,CY+2.7,.3),4.6,24,-120,36,(12,50),.2); view('sensor-car',(CX-1.8,CY+2.7,.3),4.6,24,-120,36,(12,50),.2,hero=True)
view('bay-car',(CX-1.6,CY+2.4,.3),9.2,33,-118,38,(16,60),.3,hero=True)
view('street',(23.4,2.75,.7),7.0,12,172,26,(14,75),None,traffic=True); view('follow',(19.2,6.9,.3),6.4,25,-97,34,(14,80),None,follow=True)

def shoot(id,v):
    haze=light('dusk' if v.get('dusk') else 'day'); fogged(*v['fog'],haze); el=math.radians(v['el']); az=math.radians(v['az']); t=Vector(v['t']); off=Vector((math.cos(az)*math.cos(el),math.sin(az)*math.cos(el),math.sin(el))); loc=t+off*v['dist']
    c=cam(loc,t,lens=v['lens'],W=W,H=H); c.data.clip_end=900
    if v['fstop']: c.data.dof.use_dof=True; c.data.dof.focus_distance=v['dist']; c.data.dof.aperture_fstop=v['fstop']
    for e in TRAFFIC:
        for o in[e,*e.children]: o.hide_render=not v.get('traffic')
    near=v['dist']<30
    for e,on in((HERO[0],'hero'),(FOLLOW,'follow'),*((e,'follow') for e in QUEUE),*((e,'full') for e in EXTRA)):
        for o in [e,*e.children]: o.hide_render=o.hide_viewport=not v.get(on)
    for o in POSTS: o.hide_render=near and (Vector(o['at'])-loc).length<v['dist']*.62
    for o in TREES:   # keep the line of sight clear
        q=o.location-loc; along=q.dot(-off); side=(q+off*along).length; o.hide_render=bool(v.get('bare')) or (near and along<v['dist']*.93 and (along<v['dist']*.5 or side<v['dist']*.26*along/v['dist']+.3)); o.hide_viewport=o.hide_render
    bpy.context.view_layer.update(); R=c.matrix_world.inverted(); f=v['lens']/36*W
    m=[[f*R[0][i]-W/2*R[2][i] for i in range(4)],[-f*R[1][i]-H/2*R[2][i] for i in range(4)],[-R[2][i] for i in range(4)]]
    dg=bpy.context.evaluated_depsgraph_get()
    def seen(x,y,z=.25):
        p=Vector((x,y,z)); q=p-loc; hit=sc.ray_cast(dg,loc,q.normalized(),distance=q.length-.35); return not hit[0]
    streets=[''.join('1' if seen(x,y) else '0' for x,y in Q) for Q in STREETS] if v['t'][0]>-50 else []
    json.dump(dict(width=W,height=H,matrix=[[round(a,4) for a in row] for row in m],streets=streets),open(OUT+'/view-'+id+'.json','w'))
    if PCT: render(OUT+'/view-'+id+'.png',PCT if near is False else round(PCT*.7),SMP,transp=False,exposure=.1)
iso=dict(width=3600,height=2700); s_=3600/64; R=co.matrix_world.inverted()
iso['matrix']=[[round(s_*R[0][i]+(1800 if i==3 else 0),4) for i in range(4)],[round(-s_*R[1][i]+(1350 if i==3 else 0),4) for i in range(4)],[0,0,0,1]]; iso['streets']=['1'*len(Q) for Q in STREETS]
json.dump(iso,open(OUT+'/view-isometric.json','w'))
rd=lambda p,n=2:[round(a,n) for a in p]
json.dump(dict(metresPerUnit=METRES,start=rd(START),streets=[[rd(p) for p in Q] for Q in STREETS],landmarks={k:rd(v) for k,v in LAND.items()},doors={k:rd(v) for k,v in DOOR.items()},
 areas={k:dict(centre=rd(centre(k)),outline=[rd(p) for p in v],gateway=rd(GATE[k])) for k,v in AREAS.items()},driving={k:[rd(p) for p in v] for k,v in drive.items()},walking={k:[rd(p) for p in v] for k,v in walk.items()},
 closeup=dict(gateway=rd(CLOSE_GATE),sensors=[dict(row=q,index=i,at=rd((x,y))) for q,i,x,y in SENSORS],bay=[rd(p) for p in((CX-2.5,CY+2),(CX-1.5,CY+2),(CX-1.5,CY+4),(CX-2.5,CY+4))])),open(OUT+'/campus-world.json','w'))
names=[n for n in V if which=='all' or n in which.split(',') or any(n.startswith(w+'-') for w in which.split(',') if w in('landmark','area'))]
for n in names: shoot(n,V[n])
