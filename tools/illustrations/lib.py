import bpy, bmesh, math, random, json, sys
from mathutils import Vector, Matrix
def srgb(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)
_m={}
def mat(name,hexc,rough=.6,metal=0,emit=0,var=0,vscale=1.5,coat=0,hex2=None):
    if name in _m: return _m[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=srgb(hexc); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if coat: b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.12
    if emit: b.inputs['Emission Color'].default_value=srgb(hexc); b.inputs['Emission Strength'].default_value=emit
    if hex2:
        g=nt.nodes.new('ShaderNodeNewGeometry'); n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=vscale; n.inputs['Detail'].default_value=5
        r=nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.36; r.color_ramp.elements[1].position=.66
        r.color_ramp.elements[0].color=srgb(hexc); r.color_ramp.elements[1].color=srgb(hex2)
        nt.links.new(g.outputs['Position'],n.inputs['Vector']); nt.links.new(n.outputs[0],r.inputs['Fac']); nt.links.new(r.outputs['Color'],b.inputs['Base Color'])
    _m[name]=m; return m
def M(k):
    if k in _m: return _m[k]
    d=dict(
     wall=('#e6ebf8',.65),wall2=('#cfd9ef',.65),roof=('#e9eefa',.7),roofin=('#d5def1',.8),glass=('#5f94e2',.12),glassd=('#4a78c4',.12),
     walk=('#dfe6f3',.85),plaza=('#d3dcee',.85),line=('#f8faff',.7),trunk=('#a3705c',.8),lampm=('#7f93b8',.4),
     wheel=('#2a3654',.6),cwhite=('#f3f6fd',.25),cblue=('#4a86e8',.25),cpink=('#ef5a80',.25),csilver=('#b9c8e2',.25),cnavy=('#40598c',.25),cglass=('#34507f',.1),
     bodyc=('#56709f',.38),rim=('#a9c3ea',.25),bezel=('#5f7aa9',.35),port=('#1b2a4c',.7),bench=('#c79a83',.7),water=('#8cc4f2',.08),tail=('#ff6f8c',.3),accent=('#ef6f8f',.6))
    if k=='grass': return mat('grass','#85b67c',.9,hex2='#98c68b',vscale=.7)
    if k=='grass2': return mat('grass2','#76a870',.9,hex2='#8abb80',vscale=1.1)
    if k=='leaf': return mat('leaf','#5da673',.8,hex2='#8ccb8d',vscale=1.8)
    if k=='road': return mat('road','#8595b6',.85,hex2='#92a1c0',vscale=2)
    if k=='lot': return mat('lot','#6b7ca3',.85,hex2='#7586ac',vscale=2)
    if k=='glow': return mat('glow','#2f9bff',.5,emit=1.1)
    if k=='green': return mat('green','#4fe0a0',.5,emit=1.6)
    if k=='pinkglow': return mat('pinkglow','#ff5f88',.5,emit=1.4)
    if k=='head': return mat('head','#fff6dd',.5,emit=2)
    v=d[k]; metal=.35 if k in('rim','bodyc') else 0
    return mat(k,v[0],v[1],metal=metal,coat=.6 if k in('cwhite','cblue','cpink','csilver','cnavy') else 0)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); _m.clear(); _cache.clear()
_cache={}
def obj(bm,k,name='o',bevel=0,seg=2,smooth=False,loc=(0,0,0)):
    me=bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free(); me.materials.append(M(k))
    o=bpy.data.objects.new(name,me); o.location=loc; bpy.context.scene.collection.objects.link(o)
    if bevel:
        b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=.6
    if smooth or bevel:
        for p in me.polygons: p.use_smooth=True
        if not smooth or bevel:
            w=o.modifiers.new('w','WEIGHTED_NORMAL'); w.keep_sharp=True
    return o
def box(bm,x0,y0,z0,x1,y1,z1):
    v=[bm.verts.new(p) for p in((x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1))]
    for f in((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)): bm.faces.new([v[i] for i in f])
def rr(x0,y0,x1,y1,r,n=12):
    p=[]
    for cx,cy,a in((x1-r,y1-r,0),(x0+r,y1-r,90),(x0+r,y0+r,180),(x1-r,y0+r,270)):
        for i in range(n+1):
            t=math.radians(a+90*i/n); p.append((cx+r*math.cos(t),cy+r*math.sin(t)))
    return p
def poly(pts,z0,z1,k,bevel=0,seg=3):
    bm=bmesh.new(); a=[bm.verts.new((x,y,z0)) for x,y in pts]; b=[bm.verts.new((x,y,z1)) for x,y in pts]
    bm.faces.new(a[::-1]); bm.faces.new(b); n=len(pts)
    for i in range(n): bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    return obj(bm,k,bevel=bevel,seg=seg)
def plate(x0,y0,x1,y1,z0,z1,k,r=.12,bevel=.015): return poly(rr(x0,y0,x1,y1,r,8),z0,z1,k,bevel)
def boxes(lst,k,bevel=.012):
    bm=bmesh.new(); [box(bm,*b) for b in lst]; return obj(bm,k,bevel=bevel)
def ring(outer,inner,z0,z1,k,bevel=.03):
    bm=bmesh.new(); n=len(outer); L=[[bm.verts.new((x,y,z)) for x,y in p] for p,z in((outer,z0),(outer,z1),(inner,z1),(inner,z0))]
    for i in range(n):
        j=(i+1)%n
        for a,b in((0,1),(1,2),(2,3),(3,0)): bm.faces.new((L[a][i],L[a][j],L[b][j],L[b][i]))
    return obj(bm,k,bevel=bevel)
def building(x,y,w,d,h,floors=2,nx=4,ny=6,z=0,entr='y',units=((.3,.6,.7,.8,.35),),wall='wall',accent=False,solar=False):
    """x,y = near corner; w along x, d along y"""
    i=.075
    plate(x-.22,y-.22,x+w+.22,y+d+.22,z,z+.05,'walk',.1)
    boxes([(x+i,y+i,z,x+w-i,y+d-i,z+h-.05)],'glass',0)
    L=[]; fh=h/floors
    def facade(ax,n,ln,fixed,outward):
        bay=ln/n; pw=bay*.34
        for q in range(n+1):
            c=q*bay; a0=max(0,c-pw/2); a1=min(ln,c+pw/2)
            if q in(0,n): a0,a1=(0,pw*.9) if q==0 else (ln-pw*.9,ln)
            g=.004; L.append((x+max(a0,g),fixed,z+.002,x+min(a1,ln-g),fixed+i*1.3*outward,z+h) if ax=='x' else (fixed,y+max(a0,2*g),z+.003,fixed+i*1.35*outward,y+min(a1,ln-2*g),z+h-.002))
        for f in range(floors+1):
            z0=z+f*fh-(fh*.17 if f else 0); z1=z+f*fh+(fh*.2 if f<floors else 0)
            z0=max(z,z0); e=.012
            L.append((x+.02,fixed+e*outward,z0+.001,x+w-.02,fixed+i*1.2*outward,z1) if ax=='x' else (fixed+e*outward,y+.02,z0+.004,fixed+i*1.25*outward,y+d-.02,z1+.003))
    facade('x',nx,w,y,1); facade('x',nx,w,y+d,-1); facade('y',ny,d,x,1); facade('y',ny,d,x+w,-1)
    boxes(L,wall,.008)
    # string course + roof + parapet
    boxes([(x-.03,y-.03,z+f*fh-.03,x+w+.03,y+d+.03,z+f*fh+.02) for f in range(1,floors)],'wall2',.008) if floors>1 else None
    boxes([(x-.05,y-.05,z+h-.03,x+w+.05,y+d+.05,z+h+.05)],'roof',.02)
    ring(rr(x-.05,y-.05,x+w+.05,y+d+.05,.03,2),rr(x+.09,y+.09,x+w-.09,y+d-.09,.02,2),z+h+.04,z+h+.17,'roof',.015)
    for ux,uy,uw,ud,uh in units:
        X=x+ux*w; Y=y+uy*d
        boxes([(X,Y,z+h,X+uw,Y+ud,z+h+uh)],'wall',.03); ring(rr(X-.03,Y-.03,X+uw+.03,Y+ud+.03,.02,2),rr(X+.07,Y+.07,X+uw-.07,Y+ud-.07,.02,2),z+h+uh-.02,z+h+uh+.06,'roof',.01)
    if accent: boxes([(x-.06,y-.06,z+h-.2,x+w+.06,y+d+.06,z+h-.12)],'accent',.01)
    boxes([(x+.13,y+.13,z+h+.04,x+w-.13,y+d-.13,z+h+.055)],'roofin',0)
    if solar:
        S=[(x+.3+a*.42,y+d*.68+b*.3,z+h+.1,x+.68+a*.42,y+d*.68+.26+b*.3,z+h+.125) for a in range(int((w-.6)/.42)) for b in range(int(d*.24/.3))]; boxes(S,'glassd',.005)
    # roof kit
    boxes([(x+w*.68,y+d*.16+j*.26,z+h,x+w*.68+.2,y+d*.16+.18+j*.26,z+h+.13) for j in range(3)],'wall2',.02)
    # entrance on -x face
    ey=y+d*.5
    boxes([(x-.38,ey-.42,z+fh*.78,x+.06,ey+.42,z+fh*.88)],'roof',.02)
    boxes([(x-.34,ey+s,z,x-.27,ey+s+.07,z+fh*.8) for s in(-.38,.31)],'wall2',.01)
    boxes([(x-.03,ey-.26,z+.03,x+.05,ey+.26,z+fh*.7)],'glassd',.01)
    boxes([(x-.62,ey-.36,z,x-.1,ey+.36,z+.07)],'walk',.015)
def treemesh():
    if 'tree' in _cache: return _cache['tree']
    rnd=random.Random(4); res=[]
    for v in range(3):
        mb=bpy.data.metaballs.new('mb'); mb.resolution=.07; mb.render_resolution=.07; mb.threshold=.35
        o=bpy.data.objects.new('mbo%d'%v,mb); bpy.context.scene.collection.objects.link(o)
        def el(p,r): e=mb.elements.new(); e.co=p; e.radius=r
        el((0,0,.72),.62)
        for i in range(15):
            a=i*2.4; t=(i+.5)/15; zz=.42+.62*t; rad=.3*math.sin(math.pi*(.16+.74*t))
            el((rad*math.cos(a),rad*math.sin(a),zz+rnd.uniform(-.03,.03)),rnd.uniform(.2,.27))
        bpy.context.view_layer.update(); me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
        me.materials.clear(); me.materials.append(M('leaf')); [setattr(p,'use_smooth',True) for p in me.polygons]; res.append(me)
    bm=bmesh.new(); bmesh.ops.create_cone(bm,segments=10,radius1=.075,radius2=.05,depth=.5,cap_ends=True); bmesh.ops.translate(bm,vec=(0,0,.25),verts=bm.verts)
    t=bpy.data.meshes.new('tr'); bm.to_mesh(t); bm.free(); t.materials.append(M('trunk')); [setattr(p,'use_smooth',True) for p in t.polygons]
    _cache['tree']=(res,t); return _cache['tree']
def tree(x,y,s=1,z=0):
    L,t=treemesh(); r=random.Random(int(x*917+y*131)); sc=s*r.uniform(.92,1.08)
    for me in(r.choice(L),t):
        o=bpy.data.objects.new('t',me); o.location=(x,y,z); o.scale=(sc,sc,sc*1.08); o.rotation_euler[2]=r.uniform(0,6); bpy.context.scene.collection.objects.link(o)
def bush(x,y,s=.35,z=0):
    L,_=treemesh(); o=bpy.data.objects.new('b',L[int(x*7)%3]); o.location=(x,y,z-.28*s); o.scale=(s,s,s*.8); bpy.context.scene.collection.objects.link(o)
def car(x,y,rot=0,k='cwhite',s=1,z=0,lights=False):
    e=bpy.data.objects.new('car',None); e.location=(x,y,z); e.rotation_euler[2]=math.radians(rot); e.scale=(s,)*3; bpy.context.scene.collection.objects.link(e)
    def prof(pts,hw,k,bev,taper=1):
        bm=bmesh.new(); A=[bm.verts.new((px,-hw*(1 if pz<.3 else taper),pz)) for px,pz in pts]; B=[bm.verts.new((px,hw*(1 if pz<.3 else taper),pz)) for px,pz in pts]
        n=len(pts); bm.faces.new(A); bm.faces.new(B[::-1])
        for i in range(n): bm.faces.new((A[(i+1)%n],A[i],B[i],B[(i+1)%n]))
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces); o=obj(bm,k,bevel=bev,seg=4); o.parent=e; return o
    prof([(-.5,.09),(.5,.09),(.52,.2),(.47,.27),(.27,.31),(-.42,.32),(-.51,.27)],.215,k,.04)
    prof([(-.40,.29),(.28,.29),(.10,.455),(-.27,.455)],.195,'cglass',.03,.8)
    prof([(-.26,.445),(.10,.445),(.07,.475),(-.23,.475)],.155,k,.012,1)
    for sx in(-.31,.31):
        for sy in(-.2,.2):
            bm=bmesh.new(); bmesh.ops.create_cone(bm,segments=20,radius1=.095,radius2=.095,depth=.07,cap_ends=True); bmesh.ops.rotate(bm,matrix=Matrix.Rotation(math.pi/2,3,'X'),verts=bm.verts)
            o=obj(bm,'wheel',bevel=.012,loc=(sx,sy,.095)); o.parent=e
            bm=bmesh.new(); bmesh.ops.create_cone(bm,segments=16,radius1=.05,radius2=.05,depth=.08,cap_ends=True); bmesh.ops.rotate(bm,matrix=Matrix.Rotation(math.pi/2,3,'X'),verts=bm.verts)
            o=obj(bm,'csilver',loc=(sx,sy,.095)); o.parent=e
    o=boxes([(.485,-.18,.2,.525,-.09,.25),(.485,.09,.2,.525,.18,.25)],'head' if lights else 'cwhite',.01); o.parent=e
    o=boxes([(-.525,-.18,.21,-.49,-.09,.26),(-.525,.09,.21,-.49,.18,.26)],'tail',.01); o.parent=e
    return e
def fillet(pts,r,n=8):
    out=[pts[0]]
    for i in range(1,len(pts)-1):
        p=Vector(pts[i]); a=(Vector(pts[i-1])-p); b=(Vector(pts[i+1])-p); q=min(r,a.length*.49,b.length*.49); A=p+a.normalized()*q; B=p+b.normalized()*q
        for j in range(n+1): t=j/n; out.append(tuple(A*(1-t)**2+p*2*t*(1-t)+B*t*t))
    return out+[pts[-1]]
def glowline(pts,z=.12,w=.05,cam=False):
    cu=bpy.data.curves.new('r','CURVE'); cu.dimensions='3D'; cu.bevel_depth=w; sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
    for p,(a,b) in zip(sp.points,pts): p.co=(a,b,z,1)
    o=bpy.data.objects.new('r',cu); cu.materials.append(M('glow')); bpy.context.scene.collection.objects.link(o); o.visible_camera=cam
def lamp(x,y,z=0,h=.95):
    boxes([(x-.018,y-.018,z,x+.018,y+.018,z+h),(x-.02,y-.2,z+h-.03,x+.02,y+.02,z+h)],'lampm',.006); boxes([(x-.03,y-.22,z+h-.045,x+.03,y-.1,z+h-.028)],'head',0)
def lights(sun=3.2,world=.85,rot=(38,-34,0),wc='#dfe9ff',sc='#fff7ee',ang=14):
    s=bpy.context.scene; w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; b=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); b.inputs[0].default_value=srgb(wc); b.inputs[1].default_value=world
    l=bpy.data.lights.new('s','SUN'); l.energy=sun; l.angle=math.radians(ang); l.color=srgb(sc)[:3]; o=bpy.data.objects.new('s',l); o.rotation_euler=[math.radians(a) for a in rot]; s.collection.objects.link(o); return o
def sun_from(dirv,**k):
    o=lights(**k); o.rotation_euler=Vector(dirv).to_track_quat('Z','Y').to_euler(); return o
def cam(loc,target,ortho=None,lens=50,W=1600,H=1000):
    s=bpy.context.scene; c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); s.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(loc)-Vector(target)).to_track_quat('Z','Y').to_euler(); s.camera=o
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho
    else: c.lens=lens
    c.clip_end=500; s.render.resolution_x=W; s.render.resolution_y=H; return o
def render(path,pct=100,samples=128,transp=True,exposure=0,look=None):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_denoising=True; s.cycles.max_bounces=6; s.cycles.adaptive_threshold=.03
    s.render.film_transparent=transp; s.render.resolution_percentage=pct; s.view_settings.view_transform='Standard'; s.view_settings.exposure=exposure
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'; s.render.filepath=path; bpy.ops.render.render(write_still=True)
