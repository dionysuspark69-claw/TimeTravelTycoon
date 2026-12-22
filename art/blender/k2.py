import bpy, math, random, sys, time, json
import numpy as np
from mathutils import Vector, noise, Matrix
import kit
from kit import rgb, light, world
FOG=[None]; _c={}
def reset(fog=None):
    s=kit.reset(); FOG[0]=fog; _c.clear(); s.cycles.max_bounces=6; s.cycles.transparent_max_bounces=8; s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.03; s.render.film_transparent=True
    return s
def mat(col,rough=.7,metal=0,emit=0,var=0,nz=0,ns=3,bump=0,bs=12,col2=None,rand=0,glass=0,brick=None,subs=0,coat=0,kind=None):
    k=(col,rough,metal,emit,var,nz,ns,bump,bs,col2,rand,glass,str(brick),subs,coat,kind)
    if k in _c: return _c[k]
    m=bpy.data.materials.new('m'); m.use_nodes=True; T=m.node_tree; N=T.nodes; L=T.links; b=N['Principled BSDF']; I=b.inputs
    I['Base Color'].default_value=rgb(col); I['Roughness'].default_value=rough; I['Metallic'].default_value=metal
    if emit: I['Emission Color'].default_value=rgb(col); I['Emission Strength'].default_value=emit
    if glass: I['Transmission Weight'].default_value=glass; I['IOR'].default_value=1.12
    if subs: I['Subsurface Weight'].default_value=subs; I['Subsurface Scale'].default_value=.05
    if coat: I['Coat Weight'].default_value=coat
    tc=N.new('ShaderNodeTexCoord'); src=None; P=tc.outputs['Object']
    def nt(scale,detail=6):
        t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=detail; L.new(P,t.inputs['Vector']); return t.outputs['Fac']
    def ramp(f,a,b_,p0=.35,p1=.65):
        r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=p0; e[1].position=p1; e[0].color=a; e[1].color=b_; L.new(f,r.inputs[0]); return r.outputs[0]
    c=rgb(col); sc=lambda c,k:tuple(min(1,x*k) for x in c[:3])+(1,)
    if nz or col2: src=ramp(nt(ns),sc(c,1-nz) if not col2 else c, sc(c,1+nz) if not col2 else rgb(col2))
    hgt=None
    if brick:
        t=N.new('ShaderNodeTexBrick'); w,h=brick; t.inputs['Scale'].default_value=1; t.inputs['Brick Width'].default_value=w; t.inputs['Row Height'].default_value=h; t.inputs['Mortar Size'].default_value=.012
        t.inputs['Color1'].default_value=sc(c,.86); t.inputs['Color2'].default_value=sc(c,1.12); t.inputs['Mortar'].default_value=sc(c,.45)
        sp=N.new('ShaderNodeSeparateXYZ'); L.new(P,sp.inputs[0]); a=N.new('ShaderNodeMath'); L.new(sp.outputs[0],a.inputs[0]); L.new(sp.outputs[1],a.inputs[1]); q=N.new('ShaderNodeCombineXYZ'); L.new(a.outputs[0],q.inputs[0]); L.new(sp.outputs[2],q.inputs[1]); L.new(q.outputs[0],t.inputs['Vector']); src=t.outputs['Color']
    if kind=='dino':
        g=N.new('ShaderNodeNewGeometry'); s2=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'],s2.inputs[0]); ma=N.new('ShaderNodeMath'); ma.operation='MULTIPLY_ADD'; ma.inputs[1].default_value=.5; ma.inputs[2].default_value=.5; L.new(s2.outputs[2],ma.inputs[0]); belly=ramp(ma.outputs[0],(1,1,1,1),(0,0,0,1),.12,.36)
        v=N.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=2.6; L.new(P,v.inputs['Vector']); sp=ramp(v.outputs['Distance'],rgb(col2),src and c or c,.2,.32)
        x=N.new('ShaderNodeMix'); x.data_type='RGBA'; L.new(belly,x.inputs[0]); L.new(sp,x.inputs[6]); x.inputs[7].default_value=rgb('#e6dba4'); src=x.outputs[2]
        v2=N.new('ShaderNodeTexVoronoi'); v2.inputs['Scale'].default_value=22; L.new(P,v2.inputs['Vector']); hgt=v2.outputs['Distance']
    if kind=='ripple':
        w=N.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value=1.7; w.inputs['Distortion'].default_value=5; w.inputs['Detail'].default_value=2; w.bands_direction='DIAGONAL'; L.new(P,w.inputs['Vector']); hgt=w.outputs['Fac']
    if kind=='wet':
        L.new(ramp(nt(.7,4),(.03,)*3+(1,),(.4,)*3+(1,),.42,.6),I['Roughness'])
    if kind=='lava':
        r=ramp(nt(4,8),rgb('#c01800'),rgb('#ff7a08'),.4,.66); L.new(r,I['Emission Color']); I['Emission Strength'].default_value=2.2; src=None
    if rand:
        o=N.new('ShaderNodeObjectInfo'); h=N.new('ShaderNodeHueSaturation'); mr=N.new('ShaderNodeMapRange'); mr.inputs[3].default_value=.5-.05*rand; mr.inputs[4].default_value=.5+.04*rand; L.new(o.outputs['Random'],mr.inputs[0]); L.new(mr.outputs[0],h.inputs['Hue'])
        m2=N.new('ShaderNodeMapRange'); m2.inputs[3].default_value=1-.4*rand; m2.inputs[4].default_value=1+.35*rand; L.new(o.outputs['Random'],m2.inputs[0]); L.new(m2.outputs[0],h.inputs['Value'])
        if src: L.new(src,h.inputs['Color'])
        else: h.inputs['Color'].default_value=c
        src=h.outputs[0]
    if src: L.new(src,I['Base Color'])
    if bump or hgt:
        B=N.new('ShaderNodeBump'); B.inputs['Strength'].default_value=bump or .3; B.inputs['Distance'].default_value=.05; L.new(hgt or nt(bs,8),B.inputs['Height']); L.new(B.outputs[0],I['Normal'])
    if FOG[0]:
        fc,a,z,mx=FOG[0]; cd=N.new('ShaderNodeCameraData'); mr=N.new('ShaderNodeMapRange'); mr.inputs[1].default_value=a; mr.inputs[2].default_value=z; mr.inputs[4].default_value=mx; L.new(cd.outputs['View Distance'],mr.inputs[0])
        e=N.new('ShaderNodeEmission'); e.inputs[0].default_value=rgb(fc); mx_=N.new('ShaderNodeMixShader'); L.new(mr.outputs[0],mx_.inputs[0]); L.new(b.outputs[0],mx_.inputs[1]); L.new(e.outputs[0],mx_.inputs[2]); L.new(mx_.outputs[0],N['Material Output'].inputs[0])
    _c[k]=m; return m
from fast import box,cyl,ball,torus
tube=kit.tube
def mk(v,f,m,smooth=True,link=True):
    me=bpy.data.meshes.new('x'); me.from_pydata([tuple(p) for p in v],[],f); me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if not link: return me
    o=bpy.data.objects.new('x',me); bpy.context.collection.objects.link(o); return o
def inst(me,p,rz=0,s=1,rx=0,ry=0):
    o=bpy.data.objects.new('i',me); bpy.context.collection.objects.link(o); o.location=p; o.rotation_euler=(rx,ry,rz); o.scale=(s,)*3 if not isinstance(s,tuple) else s; return o
def fbm(x,y,z=0,o=5): return noise.fractal((x,y,z),1.0,2.0,o)
def frond(L=1,n=20,w=.24,droop=.6,rise=.35,m=None):
    v=[];f=[]
    P=lambda t:Vector((L*t,0,rise*math.sin(t*2.2)*L-droop*t*t*L))
    for i in range(n):
        t=(i+.6)/n; p=P(t); q=P(min(1,t+.035)); ww=w*L*math.sin(math.pi*min(1,.12+t*.86))**.7
        for s in (-1,1):
            tip=p+Vector((ww*.55,s*ww,-ww*.45)); k=len(v); mid=(p+tip)/2+Vector((0,0,ww*.14)); wd=Vector((L/n*.62,0,0))
            v+=[p,mid-wd*.6,tip,mid+wd*.6,q]; f+=[(k,k+1,k+3,k+4),(k+1,k+2,k+3)]
    for i in range(8):
        a,b=P(i/8),P((i+1)/8); k=len(v); r=.014*L; v+=[a+Vector((0,-r,0)),a+Vector((0,r,0)),b+Vector((0,r,0)),b+Vector((0,-r,0))]; f.append((k,k+1,k+2,k+3))
    return mk(v,f,m,False,False)
def grassmesh(m,n=16,h=.22,spread=.16,seed=0):
    r=random.Random(seed); v=[];f=[]
    for _ in range(n):
        a=r.random()*6.28; d=r.random()*spread; x,y=d*math.cos(a),d*math.sin(a); H=h*r.uniform(.6,1.2); b=r.random()*6.28; w=.014; lx,ly=.45*H*math.cos(b),.45*H*math.sin(b); px,py=-math.sin(b)*w,math.cos(b)*w; k=len(v)
        v+=[(x-px,y-py,0),(x+px,y+py,0),(x+lx*.3-px*.8,y+ly*.3-py*.8,H*.6),(x+lx*.3+px*.8,y+ly*.3+py*.8,H*.6),(x+lx,y+ly,H)]; f+=[(k,k+1,k+3,k+2),(k+2,k+3,k+4)]
    return mk(v,f,m,False,False)
def rockmesh(m,seed,amp=.3):
    o=ball((0,0,0),1,m,(1,1,1),4,False,False); me=o.data
    for q in me.vertices:
        c=q.co.normalized(); q.co=c*(1+amp*fbm(c.x*1.1+seed*3,c.y*1.1,c.z*1.1,4)); q.co.z*=.7
    bpy.data.objects.remove(o); me.materials.clear(); me.materials.append(m); return me
def grid(x0,x1,y0,y1,nx,ny,h,m):
    v=[(x0+(x1-x0)*i/nx,y0+(y1-y0)*j/ny,0) for j in range(ny+1) for i in range(nx+1)]; v=[(x,y,h(x,y)) for x,y,_ in v]
    return mk(v,[(j*(nx+1)+i,j*(nx+1)+i+1,(j+1)*(nx+1)+i+1,(j+1)*(nx+1)+i) for j in range(ny) for i in range(nx)],m)
W=23; F=-3.5
def slab(top,layers,H,back=34,seed=0):
    grid(-W/2,W/2,F,5,240,90,H,top); grid(-34,34,4.95,back,150,70,H,top)
    prev=lambda x:H(x,F); ed=[]
    for k,(col,th) in enumerate(layers):
        base=-sum(t for _,t in layers[:k+1]); cur=(lambda b,k:lambda x:b+.2*noise.noise((x*.35,k*7.3,seed+3))+.08*noise.noise((x*1.7,k,seed)))(base,k)
        nx,nz=260,8; v=[];f=[]; off=F+.07*k
        for i in range(nx+1):
            x=-W/2+W*i/nx; a,b=prev(x),cur(x)
            for j in range(nz+1):
                z=a+(b-a)*j/nz; v.append((x,off-.07*fbm(x*1.6,z*2.2,k*5+seed,5)*(0 if j==0 else 1),z))
            v.append((x,off+.7,b))
        for i in range(nx):
            for j in range(nz+1): q=i*(nz+2)+j; f.append((q,q+1,q+nz+3,q+nz+2))
        mk(v,f,mat(col,.95,nz=.35,ns=2.2,bump=.9,bs=9))
        r=random.Random(seed*10+k)
        for _ in range(60):
            x=r.uniform(-W/2,W/2); t=r.random(); z=prev(x)*(1-t)+cur(x)*t; inst(ROCK[r.randrange(len(ROCK))],(x,off,z),r.random()*6,r.choice([.03,.04,.06,.09,.13]),r.random()*6)
        prev=cur
ROCK=[]
def rocks(col): ROCK[:]=[rockmesh(mat(col,.9,nz=.3,bump=.8,bs=5,rand=.5),i) for i in range(5)]
CAM=dict(p=(0,-30,4.5),t=(0,0,1.6),width=19.6)
def cam(**k): kit.camera(**{**CAM,**k})
def render(path,w,h,spp): kit.render(path,w,h,spp)
def merge(parts,voxel=.05,smooth=8):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.data=o.data.copy()
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); o=bpy.context.object
    r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=voxel; r.use_smooth_shade=True; s=o.modifiers.new('s','SMOOTH'); s.iterations=smooth; s.factor=.5; return o
def pad(z,hum='#5af0e0'):
    st=mat('#6d7180',.35,.85,bump=.15,bs=20)
    cyl((0,-1.3,z+.05),1.32,.16,st,bevel=.04,v=64); cyl((0,-1.3,z+.15),1.12,.08,mat('#3a3e4d',.3,.8),bevel=.02,v=64)
    torus((0,-1.3,z+.19),.98,.03,mat(hum,.4,emit=5)); torus((0,-1.3,z+.19),.55,.018,mat(hum,.4,emit=3))
    for i in range(12): a=i/12*6.283; box((1.22*math.cos(a),-1.3+1.22*math.sin(a),z+.14),(.1,.05,.03),mat('#d9a441',.3,1),.01,a)
def person(x,o,s=1.3):
    """Big-headed toy figure. o: skin,hair,top,bottom,shoe,extra(fn),hs(hair style)"""
    sk=mat(o['skin'],.55,subs=.15); hr=mat(o['hair'],.6,bump=.5,bs=25); tp=mat(o['top'],.8,nz=.12,ns=8,bump=.25,bs=40,emit=0); bt=mat(o['bottom'],.8,bump=.25,bs=40); sh=mat(o['shoe'],.5)
    S=lambda *p:(x+p[0]*s,p[1]*s,p[2]*s)
    for d in (-1,1):
        tube([S(d*.075,0,.3),S(d*.08,0,.16),S(d*.08,0,.05)],[.068*s,.06*s,.055*s],bt if not o.get('bare') else sk); ball(S(d*.085,-.035,.035),.065*s,sh,(1,1.45,.7))
        tube([S(d*.13,0,.56),S(d*.2,-.02,.44),S(d*.2,-.07,.33)],[.055*s,.05*s,.042*s],tp if not o.get('sleeveless') else sk); ball(S(d*.2,-.08,.3),.05*s,sk)
    b=tube([S(0,0,.24),S(0,0,.36),S(0,0,.5),S(0,0,.6),S(0,0,.64)],[.19*s,.18*s,.155*s,.12*s,.05*s],tp,10)
    h=S(0,0,.84); ball(h,.225*s,sk,(1,.94,.95),4)
    for d in (-1,1):
        ball(S(d*.085,-.19,.845),.05*s,mat('#ffffff',.15,coat=1),(.85,.5,1.15)); ball(S(d*.083,-.212,.842),.03*s,mat(o.get('eye','#3a2414'),.1,coat=1),(.9,.45,1.15)); ball(S(d*.083-.01,-.226,.858),.01*s,mat('#ffffff',.2,emit=1),(1,.5,1),2)
        ball(S(d*.135,-.172,.775),.034*s,mat('#e8806a',.7),(1,.3,.6),2); ball(S(d*.222,0,.83),.045*s,sk,(.5,.9,1.1))
        tube([S(d*.12,-.2,.915),S(d*.08,-.215,.93),S(d*.045,-.213,.92)],[.01*s]*3,hr)
    ball(S(0,-.222,.8),.024*s,sk,(1,.8,.8)); tube([S(-.045,-.208,.752),S(0,-.218,.735),S(.045,-.208,.752)],[.008*s]*3,mat('#7a2f26',.6))
    st=o.get('hs','short')
    if st!='none':
        ball(S(0,.035,.885),.232*s,hr,(1.02,.98,.92),4)
        for i in range(7): t=i/6-.5; ball(S(t*.36,-.165+.18*abs(t)**1.5,.975-.09*abs(t)),.062*s,hr,(1,.7,.8))
        if st=='long':
            for d in (-1,1): tube([S(d*.19,.05,.95),S(d*.245,.03,.75),S(d*.215,-.01,.55)],[.07*s,.075*s,.045*s],hr)
        if st=='bun': ball(S(0,.04,1.13),.1*s,hr)
        if st=='messy':
            r=random.Random(3)
            for i in range(26): a=r.random()*6.28; e=r.uniform(.25,1.3); ball(S(.2*math.cos(a)*math.cos(e),.05+.2*math.sin(a)*math.cos(e)*.9,.9+.2*math.sin(e)),.06*s,hr,(1,1,1.2),2)
    o['extra'](S,s) if o.get('extra') else None
