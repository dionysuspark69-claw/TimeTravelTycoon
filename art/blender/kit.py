import bpy, math, random, sys
from mathutils import Vector, noise
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.use_denoising=True
    s.view_settings.view_transform='AgX'
    try: s.view_settings.look='AgX - Medium High Contrast'
    except Exception: pass
    s.render.film_transparent=True; s.render.image_settings.color_mode='RGBA'
    return s
_m={}
def rgb(h): 
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)
def mat(col,rough=.7,metal=0,emit=0,glass=0,noise_amt=0,key=''):
    k=(col,rough,metal,emit,glass,noise_amt)
    if k in _m:
        try: _m[k].name; return _m[k]
        except ReferenceError: pass
    m=bpy.data.materials.new('m'); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=rgb(col); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if emit: b.inputs['Emission Color'].default_value=rgb(col); b.inputs['Emission Strength'].default_value=emit
    if glass: b.inputs['Transmission Weight'].default_value=glass; b.inputs['IOR'].default_value=1.15
    if noise_amt:
        t=n.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=3; t.inputs['Detail'].default_value=6
        g=n.nodes.new('ShaderNodeTexCoord'); n.links.new(g.outputs['Object'],t.inputs['Vector'])
        r=n.nodes.new('ShaderNodeValToRGB'); c=rgb(col)
        r.color_ramp.elements[0].position=.35; r.color_ramp.elements[1].position=.65
        r.color_ramp.elements[0].color=tuple(x*(1-noise_amt) for x in c[:3])+(1,); r.color_ramp.elements[1].color=tuple(min(1,x*(1+noise_amt)) for x in c[:3])+(1,)
        n.links.new(t.outputs['Fac'],r.inputs['Fac']); n.links.new(r.outputs['Color'],b.inputs['Base Color'])
    _m[k]=m; return m
def fin(o,m,bevel=0,smooth=False):
    o.data.materials.clear(); o.data.materials.append(m)
    if bevel:
        x=o.modifiers.new('b','BEVEL'); x.width=bevel; x.segments=3
    if smooth or bevel:
        for p in o.data.polygons: p.use_smooth=smooth
    return o
def box(p,s,m,bevel=.03,rot=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p,rotation=(0,0,rot)); o=bpy.context.object; o.scale=s
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); return fin(o,m,bevel)
def cyl(p,r,h,m,r2=None,v=24,bevel=0,rot=(0,0,0),smooth=True):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r if r2 is None else r2,depth=h,location=p,rotation=rot)
    o=fin(bpy.context.object,m,bevel); 
    if smooth and v>10:
        bpy.ops.object.shade_auto_smooth(angle=.6)
    return o
def ball(p,r,m,sc=(1,1,1),sub=3,smooth=True):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=r,location=p); o=bpy.context.object; o.scale=sc; return fin(o,m,0,smooth)
def torus(p,R,r,m,rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,location=p,rotation=rot,major_segments=64,minor_segments=16); return fin(bpy.context.object,m,0,True)
def tube(pts,rad,m,res=6):
    c=bpy.data.curves.new('c','CURVE'); c.dimensions='3D'; c.bevel_depth=1; c.bevel_resolution=res; sp=c.splines.new('NURBS'); sp.points.add(len(pts)-1); sp.use_endpoint_u=True; sp.order_u=min(4,len(pts))
    for i,(p,r) in enumerate(zip(pts,rad)): sp.points[i].co=(*p,1); sp.points[i].radius=r
    c.use_fill_caps=True; o=bpy.data.objects.new('t',c); bpy.context.collection.objects.link(o); o.data.materials.append(m); return o
W,D=22,7
def ground(top,layers,h=lambda x,y:0,seed=0,amp=.12):
    """Diorama slab. Front face is a cutaway through the soil layers."""
    nx,ny=220,70
    def H(x,y): return h(x,y)+amp*noise.noise((x*.6,y*.6,seed))
    v=[];f=[]
    for j in range(ny+1):
        for i in range(nx+1):
            x=-W/2+W*i/nx; y=-D/2+D*j/ny; v.append((x,y,H(x,y)))
    for j in range(ny):
        for i in range(nx): a=j*(nx+1)+i; f.append((a,a+1,a+nx+2,a+nx+1))
    me=bpy.data.meshes.new('g'); me.from_pydata(v,[],f); o=bpy.data.objects.new('g',me); bpy.context.collection.objects.link(o); fin(o,top,0,True)
    z0=None
    prev=lambda x:H(x,-D/2)
    for k,(col,th) in enumerate(layers):
        base=-sum(t for _,t in layers[:k+1]); cur=(lambda b,k:(lambda x:b+.22*noise.noise((x*.35,k*7.3,seed+3))+.07*noise.noise((x*1.7,k,seed))))(base,k)
        v=[];f=[]
        off=.05*k
        for i in range(nx+1):
            x=-W/2+W*i/nx; y=-D/2+off
            v+=[(x,y,prev(x)),(x,y,cur(x)),(x,y+.6,cur(x))]
        for i in range(nx): a=i*3; f+=[(a,a+1,a+4,a+3),(a+1,a+2,a+5,a+4)]
        me=bpy.data.meshes.new('l'); me.from_pydata(v,[],f); o=bpy.data.objects.new('l',me); bpy.context.collection.objects.link(o); fin(o,mat(col,.95,noise_amt=.22))
        rnd=random.Random(seed*10+k)
        for _ in range(int(W*1.6)):
            x=rnd.uniform(-W/2,W/2); t=rnd.random(); z=prev(x)*(1-t)+cur(x)*t; r=rnd.uniform(.03,.1)
            q=ball((x,-D/2+off,z),r,mat(layers[(k+1)%len(layers)][0],.9),(1.4,.6,.8),1,False)
        prev=cur
    return H
def light(kind,p,energy,col='#ffffff',size=3,target=(0,0,1)):
    d=bpy.data.lights.new('l',kind); d.energy=energy; d.color=rgb(col)[:3]
    if kind=='AREA': d.size=size
    if kind=='SUN': d.angle=.06
    o=bpy.data.objects.new('l',d); bpy.context.collection.objects.link(o); o.location=p
    o.rotation_euler=(Vector(target)-Vector(p)).to_track_quat('-Z','Y').to_euler(); return o
def world(col,s):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=rgb(col); b.inputs[1].default_value=s
def camera(p=(0,-30,7.5),t=(0,0,1.55),width=20):
    c=bpy.data.cameras.new('c'); c.type='PERSP'; o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); o.location=p
    v=Vector(t)-Vector(p); o.rotation_euler=v.to_track_quat('-Z','Y').to_euler(); c.sensor_width=36; c.lens=36*v.length/width; bpy.context.scene.camera=o
def render(path,w,h,spp=48):
    s=bpy.context.scene; s.render.resolution_x=w; s.render.resolution_y=h; s.cycles.samples=spp; s.render.filepath=path; bpy.ops.render.render(write_still=True)
def person(x,y,z,skin,top,bottom,hat=None,s=1,face=-1.57):
    import builtins
    M=mat
    for dx in (-.07,.07): cyl((x+dx*s,y,z+.14*s),.06*s,.28*s,M(bottom),.055*s,12)
    cyl((x,y,z+.45*s),.17*s,.42*s,M(top),.1*s,20)
    for dx in (-.16,.16): tube([(x+dx*.7*s,y,z+.6*s),(x+dx*1.25*s,y-.03,z+.46*s),(x+dx*1.2*s,y-.08*s,z+.34*s)],[.045*s]*3,M(top))
    ball((x,y,z+.79*s),.15*s,M(skin,.6))
    for dx in (-.05,.05): ball((x+dx*s,y-.14*s,z+.8*s),.018*s,M('#1a1410',.3),sub=2)
    if hat: hat(x,y,z+.86*s,s)
