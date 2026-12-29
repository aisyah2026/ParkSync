import os, sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); OUT=os.path.join(HERE,'out'); os.makedirs(OUT,exist_ok=True)
from lib import *
def cloud(out,els,W,H,ow):
    reset(); mb=bpy.data.metaballs.new('m'); mb.resolution=.05; mb.render_resolution=.05; mb.threshold=.2
    o=bpy.data.objects.new('m',mb); bpy.context.scene.collection.objects.link(o)
    for x,y,z,r in els: e=mb.elements.new(); e.co=(x,y,z); e.radius=r
    m=mat('cl','#ffffff',1,emit=.12); mb.materials.append(m)
    n=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); n.inputs['Subsurface Weight'].default_value=.6; n.inputs['Subsurface Radius'].default_value=(.6,.7,1)
    sun_from((-.5,-.7,1.1),sun=1.5,world=.8,wc='#d3e2ff',ang=60); cam((0,-20,2.2),(0,0,.15),ortho=ow,W=W,H=H); render(out,100,48)
r=random.Random(5)
A=[(-2.2,0,-.25,1.0),(-1.2,.1,.25,1.25),(0,0,.75,1.6),(1.25,.1,.35,1.3),(2.3,0,-.2,1.05),(-.7,-.5,-.2,1.1),(.7,-.5,-.25,1.15),(1.7,-.4,-.35,.9),(-1.7,-.4,-.35,.9)]
B=[(-1.5,0,-.2,.95),(-.5,0,.45,1.3),(.75,0,.15,1.15),(1.7,0,-.25,.85),(0,-.5,-.25,1.0),(-.9,-.4,-.3,.8),(1.1,-.4,-.3,.8)]
cloud(OUT+'/cloud-a.png',A,1000,520,7.4); cloud(OUT+'/cloud-b.png',B,760,460,5.6)
