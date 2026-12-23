"""Medieval, Viking, Renaissance, Industrial, Wild West and Cyberpunk in layers.
Reuses the painted scenes' builders (scenes*.py), re-lit and re-framed around the living station.
python living_more.py <era> lo|hi [layer ...]"""
import sys,json,os
import k2, scenes, scenes2, scenes3
from scenes3 import *
from station import text
import canopy as C
era,q=sys.argv[1:3]; want=sys.argv[3:]
# sun colour+strength, world, front fill, side fill, fog start/end shift; station materials; where the big models go
E=dict(
 medieval=dict(sun=('#ffd092',9),world=('#9cc6ea',.6),fill=('#e6efd6',520),side=('#ffc890',170),pillar='timber',slab=('#aaa294',.8),trim='#6b4a30',board='#2f4f7c',tri=('#2f5fb0','#e2d6ba','#b5342f'),
  put=dict(castle=[((-5.6,14.5),7.0,.12)],windmill=[None],house=[((7.3,4.2),5.0,-.2),((-10.2,3.6),4.4,.45)],horse=[None],mstall=[((-4.5,2.7),2.3,.1)])),
 viking=dict(sun=('#ffcfa4',8),world=('#9dbce0',.7),fill=('#dfe8f4',520),side=('#ffb0a0',190),pillar='carved',slab=('#8a6c4e',.75),trim='#5b4030',board='#3d2a1e',tri=('#b5342f','#f1e6cf','#2f6f9c'),
  put=dict(longship=[((-4.4,9.2),11.0,.12)],longhouse=[((7.2,4.8),4.7,-.25)],moose=[None],vstall=[None],runestone=[((-2.3,2.7),2.3,.1),((2.75,2.5),2.1,-.4)])),
 renaissance=dict(sun=('#ffcb8c',9.5),world=('#9cc2ec',.55),fill=('#ffe6c4',480),side=('#ffb088',170),pillar='column',slab=('#ecdcc0',.55),trim='#c8963c',board='#2f4a34',tri=('#7a2f6a','#f0e2c8','#2f6f8c'),
  put=dict(duomo=[((-6.0,14),8.6,.08)],palazzo=[((7.9,4.6),5.0,-.18),((-11.2,5.0),4.6,.35)],fountain=[((-8.4,-.7),2.3,0)],mstall=[((-4.5,2.7),2.3,.1)],flyer=[None])),
 industrial=dict(sun=('#ffbe7c',8.5),world=('#a9a2c0',.6),fill=('#ffdcc0',430),side=('#ff9c60',200),pillar='iron',slab=('#8b817c',.65),trim='#b9853f',board='#22302c',tri=('#3b4a44','#cbbfa4','#8a3f2c'),
  put=dict(factory=[((7.4,9.0),8.1,-.1)],clock=[((3.0,8.2),6.6,.1)],loco=[None])),
 wildwest=dict(sun=('#ffb56a',10),world=('#a6bfe4',.5),fill=('#ffe0bc',480),side=('#ff9868',190),pillar='timber',slab=('#a27a52',.85),trim='#7a5636',board='#7c2f22',tri=('#a5442f','#e8d2a4','#3f6f6a'),
  put=dict(loco=[None],saloon=[((7.7,4.3),5.2,-.2)],stage=[None],whorse=[None])),
 cyberpunk=dict(sun=('#8fa0ff',1.1),world=('#2b2060',.8),fill=('#c8b4ff',150),side=None,pillar='neon',slab=('#34385a',.25),trim='#6b719c',board='#121328',tri=('#ff2f92','#22c8ff','#8a4dff'),
  put=dict(stall1=[((-4.5,2.4),2.5,.1),((9.4,2.4),2.4,-.3)],stall2=[((6.4,2.4),2.6,-.15)],robot=[None],car1=[None]*3,car2=[None]*3)))[era]
night=era=='cyberpunk'; X0,X1,Y0,Y1=-5.6,9.4,-2.0,.75  # runs out of the picture on the right, where the engine mirrors it
# props moved onto the platform: centre, reach, shift
MOVE=dict(viking=[(3.2,.7,.5,1.75,-.2)],renaissance=[(3.6,.9,1.0,3.2,-.5),(2.4,.5,.55,6.0,-.15)],industrial=[(9.3,-.5,1.25,-1.35,.85),(7.9,-.3,.5,-1.35,.75)]).get(era,[])
tag={}; keep=set(); used={}
DROP=dict(viking=[(7.0,-2.6),(-7.4,-2.6)],renaissance=[(7.0,-2.9),(-6.4,-2.95),(10.5,-2.6)],wildwest=[(6.7,-2.75)]).get(era,[])  # in front of the platform
def everywhere(name,f):
    for m in (k2,scenes,scenes2,scenes3,C): setattr(m,name,f)
    globals()[name]=f
def tagged(f,layer):
    def g(*a,**k):
        pre=set(bpy.data.objects); r=f(*a,**k)
        for o in bpy.data.objects:
            if o not in pre: tag[o.name]=layer
        return r
    return g
_reset,_light,_world,_grid,_put=k2.reset,kit.light,kit.world,k2.grid,scenes2.put
def reset(fog=None):
    if fog: fog=(fog[0],fog[1]-15,fog[2]-12,fog[3]*{'cyberpunk':.88,'viking':.4,'industrial':.5}.get(era,.62))
    return _reset(fog)
def light(kind,p,energy,col='#ffffff',size=3,target=(0,0,1)):
    if kind=='POINT' or (night and kind=='AREA' and p[2]>0): return _light(kind,p,energy,col,size,target)
def world(c,s): pass
def grid(x0,x1,y0,y1,nx,ny,h,m):
    if x1-x0<30: keep.add(_grid(x0,x1,y0,y1,nx,ny,h,m).name); return
    if y0<9: keep.add(_grid(-26,26,y0,9.05,240,int(max(20,(9-y0)*10)),h,m).name); y0=9
    keep.add(_grid(-50,50,y0,max(y1,60),200,100,h,m).name)
def slab(top,layers,H,back=34,seed=0):
    global HX; HX=H; grid(-46,46,-15,back,0,0,H,top)
def put(n,p,h=None,L=None,rz=0,rx=0,ry=0):
    i=used.get(n,0); used[n]=i+1; R=E['put'].get(n)
    if R:
        if i>=len(R) or R[i] is None: return
        (x,y),s,rz=R[i]; h,L=(None,s) if L else (s,None); p=(x,y,HX(x,y)-.06 if n!='longship' else -.62)
    pre=set(bpy.data.objects); e=_put(n,p,h=h,L=L,rz=rz,rx=rx,ry=ry)
    if n in('longship','fountain'):
        for o in bpy.data.objects:
            if o not in pre: tag[o.name]='boat' if n=='longship' else 'station'
    return e
def clear(x,y): return not(X0-.5<x<X1+.5 and Y0-.4<y<Y1+.35)
def meadow(n,cols,H,ok,h=.2,deep=10,seed=5):
    r=random.Random(seed); gm=[grassmesh(mat(c,.6,rand=.6),24,h*1.15,.22,i) for i,c in enumerate(cols)]
    for i in range(int(n*1.45)):
        x=r.uniform(-14,14); y=-7+r.random()**1.1*15.6
        if ok(x,y) and clear(x,y): keep.add(inst(gm[i%len(gm)],(x,y,H(x,y)-.02),r.random()*6,r.uniform(.6,1.3)).name)
HX=lambda x,y:0
_rocks=k2.rocks
for n,f in dict(reset=reset,light=light,world=world,grid=grid,slab=slab,put=put,meadow=meadow,pad=lambda *a,**k:None,finish=lambda *a:None,banner=tagged(scenes2.banner,'flags'),oaks=tagged(scenes2.oaks,'plants'),cypress=tagged(scenes2.cypress,'plants'),pines=tagged(scenes2.pines,'plants')).items(): everywhere(n,f)
if era in('industrial','wildwest'):
    _track=scenes3.track; Y=2.75 if era=='industrial' else 10.2
    def track(x0,x1,y,H):
        pre=set(bpy.data.objects); _track(-30 if y>5 else -16,30 if y>5 else 16,Y,H)
        for o in bpy.data.objects:
            if o not in pre: keep.add(o.name)
    scenes3.track=track; _smoke=scenes3.smoke; scenes3.smoke=lambda x,y,*a,**k: _smoke(x,y,*a,**k) if y>12 and era!='industrial' else None
getattr({'medieval':scenes2,'viking':scenes2,'cyberpunk':scenes}.get(era,scenes3),era)()
bpy.context.view_layer.update(); G={k:[] for k in('far','mid','flags','boat','plants','station')}
for o in list(bpy.data.objects):
    if o.name in keep or tag.get(o.name) or o.type not in('MESH','CURVE','FONT','LIGHT'): continue
    c=o.matrix_world@(sum((Vector(c) for c in o.bound_box),Vector())/8)
    if any(math.hypot(c.x-x,c.y-y)<.6 for x,y in DROP): bpy.data.objects.remove(o); continue
    for x,y,reach,dx,dy in MOVE:
        if math.hypot(c.x-x,c.y-y)<reach: o.location+=Vector((dx,dy,.09-(HX(x,y) if era=='viking' else 0))); tag[o.name]='station'; break
bpy.context.view_layer.update()
for o in list(bpy.data.objects):
    if o.type not in('MESH','CURVE','FONT'): continue
    b=[o.matrix_world@Vector(c) for c in o.bound_box]; x,y,z=(sum(c[i] for c in b)/8 for i in range(3)); w=max(c.x for c in b)-min(c.x for c in b)
    back=3.8 if era=='industrial' else 1.62 if era=='renaissance' else 1.02
    if o.name not in keep and w<8 and X0-.7<x<X1+.5 and Y0-.35<y<back and tag.get(o.name) not in('flags','station'): bpy.data.objects.remove(o); continue
    if era=='cyberpunk' and y>3.5 and o.name not in keep and w<8: # taller towers for the lower camera
        top=max(c.z for c in b); k=max(.6,min(1.75 if y>9 else 1.22,(6.2+.247*y)/max(top,.1))); o.location.z*=k; o.scale.z*=k
    t=tag.get(o.name)
    if not t and o.name not in keep and y<1.2 and .35<w<8 and(y>-2.3 or era!='viking'): t='station'
    G['far' if y>8.9 and t!='boat' else t or 'mid'].append(o)
_world(*E['world']); SUN=(-13,9,7.2); _light('SUN',SUN,E['sun'][1],E['sun'][0]).data.angle=.012
_light('AREA',(-3,-14,7),E['fill'][1],E['fill'][0],12)
if E['side']: _light('AREA',(9,-9,4),E['side'][1],E['side'][0],7)
seen=set(bpy.data.objects); r=random.Random(3)
def mark(n):
    global seen
    G.setdefault(n,[]).extend(o for o in bpy.data.objects if o not in seen and o.type in('MESH','CURVE','FONT')); seen=set(bpy.data.objects)
P=E['pillar']; wood=P in('timber','carved'); col,ro=E['slab']
sl=mat(col,ro,nz=.22,ns=2.2,bump=.55 if wood else .2,bs=8,rand=.35); tr=E['trim']; metal=P in('column','iron','neon')
br=mat(tr,.3,1,bump=.1,bs=20) if metal else mat(tr,.75,nz=.3,ns=5,bump=.6,bs=16); brass=mat('#c8963c',.3,1,bump=.1,bs=20) if not night else mat('#6b719c',.3,.9)
board=mat(E['board'],.6,nz=.15,ns=5,bump=.3,bs=14); tri=[mat(c,.6,nz=.08,emit=2.2 if night else 0) for c in E['tri']]; dk=mat('#23211f' if not night else '#15162a',.4,.7); iron=mat('#2b3032',.45,.7,bump=.15,bs=18)
cream=mat('#fbeed2',.6); warm=mat('#ffd890' if not night else '#8fe6ff',.4,emit=5 if not night else 7); hum=mat('#ffd27a' if not night else '#5ae6ff',.4,emit=3.2); pale=mat('#f1e8d8',.45,nz=.06,ns=3,bump=.15); rope=mat('#b79a6a',.9,bump=.5,bs=40)
planks=P in('carved',) or era=='wildwest'; n=34 if planks else 15; m=1 if planks else 3; gap=.02 if wood else .012
for i in range(n):
    for j in range(m): box((X0+(X1-X0)*(i+.5)/n,Y0+(Y1-Y0)*(j+.5)/m,0),((X1-X0)/n-gap,(Y1-Y0)/m-gap,.18+r.uniform(-.008,.008)*(1.4 if wood else .3)),sl,.015)
box(((X0+X1)/2,Y0-.06,-.09),(X1-X0+.1,.16,.34),sl if not planks else br,.03)
if wood:
    for k in range(27): box((X0+.2+k*(X1-X0-.4)/26,Y0-.16,-.06),(.13,.07,.36),br,.015)
    if P=='carved': [cyl((X0+.45+k*(X1-X0-.9)/12,Y0-.21,-.05),.15,.05,tri[k%3],v=28,rot=(1.571,0,0),bevel=.01) for k in range(13)]
else:
    for z in(.03,-.2): box(((X0+X1)/2,Y0-.15,z),(X1-X0+.14,.05,.055),br if not night else tri[0 if z>0 else 1],.01)
    for k in range(43): box((X0+.2+k*(X1-X0-.4)/42,Y0-.145,-.085),(.13,.02,.13),tri[k%3] if not night else dk,.01)
under=[o for o in bpy.data.objects if o not in seen]
for x,y,R in((0,-1.0,1.36),(3.7,-.8,1.02)):
    cyl((x,y,.12),R,.12,brass,bevel=.03,v=96); cyl((x,y,.185),R*.86,.05,dk,bevel=.01,v=96); torus((x,y,.215),R*.72,.02,hum)
    for i in range(24): a=i/24*6.283; box((x+R*.93*math.cos(a),y+R*.93*math.sin(a),.185),(.09,.035,.02),dk,.005,a)
Z=4.16
for d in(-1,1):
    X=d*1.75
    if P=='timber':
        box((X,.42,.22),(.62,.6,.3),sl if era=='medieval' else br,.03); box((X,.42,2.0),(.36,.36,3.6),br,.03)
        for k in(-1,1):
            o=box((X+k*.42,.42,3.42),(.15,.18,1.05),br,.015); o.rotation_euler=(0,k*.72,0)
        for z in(.55,3.0): box((X,.42,z),(.42,.42,.09),iron,.01); [ball((X+k*.12,.2,z),.03,brass,sub=2) for k in(-1,1)]
    elif P=='carved':
        tube([(X,.42,.05+3.75*k/8) for k in range(9)],[.27,.25,.24,.235,.23,.23,.225,.23,.24],br)
        for b in range(3): # knotwork bands
            for s in(0,3.14): tube([(X+.245*math.cos(a*.5+s),.42+.245*math.sin(a*.5+s),.75+b*.95+.17*math.sin(a*1.0+s)) for a in range(26)],[.022]*26,mat('#c9a46a',.7))
        for k in range(4): torus((X,.42,.42+k*.055),.255,.03,rope); torus((X,.42,3.35+k*.055),.245,.03,rope)
        cyl((X,.14,2.15),.36,.07,tri[0 if d<0 else 2],v=40,rot=(1.571,0,0),bevel=.01); torus((X,.12,2.15),.35,.03,iron,(1.571,0,0)); ball((X,.1,2.15),.09,iron,(1,.7,1)); [box((X,.1,2.15),(.64,.015,.07),tri[1],.005).__setattr__('rotation_euler',(0,k,0)) for k in(.785,-.785)]
    elif P=='column':
        box((X,.42,.2),(.74,.7,.26),pale,.03); torus((X,.42,.37),.26,.07,pale); cyl((X,.42,1.95),.225,3.2,pale,.19,32); torus((X,.42,3.42),.21,.04,br); torus((X,.42,.6),.235,.035,br)
        for i in range(8): a=i*.785; o=inst(rockmesh(pale,3,.12),(X+.24*math.cos(a),.42+.24*math.sin(a),3.55),a,(.07,.07,.17))
        box((X,.42,3.74),(.66,.62,.16),pale,.03)
    elif P=='iron':
        cyl((X,.42,.22),.34,.3,iron,.27,32,.02); cyl((X,.42,2.0),.17,3.5,iron,.15,24); [torus((X,.42,z),.2,.045,brass) for z in(.42,1.3,3.3)]
        for i in range(8): a=i*.785; ball((X+.29*math.cos(a),.42+.29*math.sin(a),.36),.03,brass,sub=2)
        for k in(-1,1): tube([(X+k*.13,.42,2.85),(X+k*.2,.42,3.3),(X+k*.5,.42,3.6),(X+k*.8,.42,3.72)],[.045]*4,iron); torus((X+k*.42,.42,3.36),.14,.03,brass,(1.571,0,0))
        box((X,.42,3.72),(.5,.5,.12),iron,.02)
    else:
        box((X,.42,.2),(.7,.64,.26),dk,.03); box((X,.42,2.0),(.42,.42,3.6),mat('#262a44',.35,.6,bump=.1),.04)
        for k in(-1,1): box((X+k*.17,.2,2.0),(.035,.03,3.3),tri[0 if k*d>0 else 1],.005)
        for z in(1.0,2.0,3.0): box((X,.2,z),(.22,.03,.05),tri[2],.005)
box((0,.42,Z),(5.2,.42,.66),board,.04)
if wood:
    for k in(-.38,.38): box((0,.42,Z+k),(5.6,.5,.13),br,.02)
    if P=='carved':
        for d in(-1,1): # prow curls
            tube([(d*(2.7+.62*t-.25*t*t),.42,Z+.38+1.0*t**1.5) for t in[i/9 for i in range(10)]],[.11-.007*i for i in range(10)],br); tube([(d*(3.07+.17*math.sin(a*.5)),.42,Z+1.4+.17-.17*math.cos(a*.5)) for a in range(9)],[.055-.004*a for a in range(9)],br)
    if era=='medieval':
        for i in range(24): a=i/24; mk([(-2.7+5.4*a,.12,Z-.44),(-2.7+5.4*(a+1/24),.12,Z-.44),(-2.7+5.4*(a+.5/24),.1,Z-.66)],[(0,1,2)],tri[i%3],False)
    if era=='wildwest':
        for i in range(41): cyl((-2.7+.135*i,.2,Z+.6),.035,.3,br,v=8)
        box((0,.2,Z+.76),(5.5,.09,.07),br,.01)
else:
    box((0,.42,Z+.38),(5.6,.7,.14),pale if P=='column' else iron if P=='iron' else dk,.03); box((0,.42,Z+.48),(5.75,.8,.06),br,.02); box((0,.42,Z-.35),(5.3,.56,.07),br,.015)
    if P=='iron': [ball((-2.5+k*.25,.19,Z+q),.028,brass,sub=2) for k in range(21) for q in(-.27,.27)]
    if P=='column': [box((-2.6+k*5.2/28,.1,Z+.29),(.09,.05,.06),pale,.01) for k in range(29)]
    if night:
        for q_,c in((.3,0),(-.3,1)): box((0,.19,Z+q_),(5.1,.03,.035),tri[c],.005)
        for k in(-1,1): tube([(k*2.3,.42,Z+.5),(k*2.3,.42,Z+1.4)],[.025]*2,br); ball((k*2.3,.42,Z+1.45),.06,mat('#ff2040',.5,emit=9),sub=2)
text('CHRONO',(-1.5,.18,Z),.36,warm); text('STATION',(1.5,.18,Z),.36,warm)
Z+=.05; cyl((0,.12,Z),.66,.2,brass,v=96,rot=(1.571,0,0),bevel=.03); cyl((0,0,Z),.55,.05,cream,v=96,rot=(1.571,0,0))
for i in range(12): a=i/12*6.283; box((.45*math.sin(a),-.04,Z+.45*math.cos(a)),(.03,.02,.09),dk,0).rotation_euler[1]=a
X=3.7; box((X,.42,2.96),(1.8,.12,.44),board,.03); text('GATE 2',(X,.34,2.96),.28,warm); [cyl((X+d*.85,.45,1.5),.06 if wood else .05,2.9,br) for d in(-1,1)]
if wood: [box((X,.42,2.96+k*.24),(1.95,.16,.07),br,.01) for k in(-1,1)]
def lamp(x,y=.55):
    pole=br if wood else dk; cyl((x,y,.15),.13,.14,pole); cyl((x,y,1.35),.045 if wood else .035,2.5,pole); ball((x,y,2.72),.16,mat('#ffd08a' if not night else '#9fdcff',.4,emit=12)); torus((x,y,2.56),.12,.025,rope if wood else br); _light('POINT',(x,y-.35,2.6),45,'#ffb566' if not night else '#8fd0ff',.2)
lamp(-5.3); lamp(5.6); mark('station')
C.reset=lambda:None; C.sky=lambda n:None; C.light=_light; C.build(era)
T=[o for o in bpy.data.objects if o not in seen]; e=bpy.data.objects.new('tent',None); bpy.context.collection.objects.link(e)
for o in T:
    if o.parent is None: o.parent=e
e.location=(-.22,.35,.08); mark('tent')
cam(p=(0,-16,2.5),t=(0,0,2.5),width=17.2); sc=bpy.context.scene; res=(2560,1177) if q=='hi' else (1000,460); sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.1 if not night else .35
d=f'o5/{era}'; os.makedirs(d,exist_ok=True); print({k:len(v) for k,v in G.items()},flush=True)
for L in want or ['all']:
    if L!='all' and not G.get(L): print('empty',L); continue
    for k,obs in G.items():
        for o in obs: o.visible_camera=L=='all' or k==L
    for o in under: o.visible_shadow=o.visible_diffuse=o.visible_glossy=L in('all','station','tent') # else the ground beneath would be black
    render(f'{d}/{L}-{q}.png',*(res if(q,L)!=('hi','far') else(1280,588)),(40 if q=='hi' else 16)); print('done',L,flush=True)
