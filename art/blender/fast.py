import bpy, bmesh, math
_k={}
def _obj(key,make,m,p,rot=(0,0,0),sc=(1,1,1),bevel=0,share=True):
    key=key+(m.name,); me=_k.get(key) if share else None
    try: me and me.name
    except ReferenceError: me=None
    if me is None:
        me=bpy.data.meshes.new('p'); make(me); me.materials.append(m); _k[key]=me
    o=bpy.data.objects.new('p',me); bpy.context.collection.objects.link(o); o.location=p; o.rotation_euler=rot; o.scale=sc
    if bevel: b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=2; b.limit_method='ANGLE'
    return o
def _bm(f):
    def g(me): bm=bmesh.new(); f(bm); bm.to_mesh(me); bm.free()
    return g
def smooth(me,a=None):
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if a: me.set_sharp_from_angle(angle=a)
def box(p,s,m,bevel=.03,rot=0):
    s=tuple(round(q,4) for q in s)
    def f(bm):
        bmesh.ops.create_cube(bm,size=1)
        for v in bm.verts: v.co.x*=s[0]; v.co.y*=s[1]; v.co.z*=s[2]
    return _obj(('b',)+s,_bm(f),m,p,(0,0,rot),bevel=min(bevel,min(s)*.45))
def cyl(p,r,h,m,r2=None,v=24,bevel=0,rot=(0,0,0),smooth=True):
    r2=r if r2 is None else r2
    def f(me):
        _bm(lambda bm:bmesh.ops.create_cone(bm,cap_ends=True,segments=v,radius1=r,radius2=max(r2,1e-4),depth=h))(me)
        if smooth and v>=10: globals()['smooth'](me,.6)
    return _obj(('c',round(r,4),round(r2,4),round(h,4),v),f,m,p,rot,bevel=bevel)
def ball(p,r,m,sc=(1,1,1),sub=3,smooth=True,share=True):
    def f(me): _bm(lambda bm:bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1))(me); globals()['smooth'](me) if smooth else 0
    return _obj(('s',sub,smooth),f,m,p,sc=tuple(q*r for q in sc),share=share)
def torus(p,R,r,m,rot=(0,0,0),A=64,B=12):
    def f(me):
        v=[((R+r*math.cos(b/B*6.28319))*math.cos(a/A*6.28319),(R+r*math.cos(b/B*6.28319))*math.sin(a/A*6.28319),r*math.sin(b/B*6.28319)) for a in range(A) for b in range(B)]
        me.from_pydata(v,[],[(a*B+b,(a+1)%A*B+b,(a+1)%A*B+(b+1)%B,a*B+(b+1)%B) for a in range(A) for b in range(B)]); smooth(me)
    return _obj(('t',round(R,4),round(r,4),A,B),f,m,p,rot)
