"""Egypt at golden hour, in layers.  python living.py lo|hi layer ..."""
import sys,json
from canopy import *
import scenes
from station import text
q=sys.argv[1]; want=sys.argv[2:]
s=reset(('#ffc58a',19,62,.72)); FOGc='#ffc58a'
world('#86a4d6',.42)
SUN=(-13,9,7.2)
sun=light('SUN',SUN,10,'#ffac5e'); sun.data.angle=.012
light('AREA',(-3,-14,7),420,'#ffcfa0',12); light('AREA',(9,-9,4),160,'#ff9e78',7)
G={}; seen=set(bpy.data.objects)
def mark(n):
    global seen
    G.setdefault(n,[]).extend(o for o in bpy.data.objects if o not in seen); seen=set(bpy.data.objects)
def H(x,y):
    z=.06*fbm(x*.5,y*.5,2)
    if y>2: z+=.5*max(0,math.sin(x*.42+y*.25+1))*min(1,(y-2)/3)+(y-2)*.012
    d=((x+9.2)/4.3)**2+((y+3.6)/3.2)**2
    if d<1.5: z-=.6*max(0,1-d/1.5)**.7
    if -6.6<x<9.5 and -2.2<y<1.2: z=min(z,.0)-.03
    return z
r=random.Random(3); sand=mat('#e2b06a',.95,nz=.12,ns=1.2,kind='ripple',bump=.4)
rocks('#b98d57')
grid(-40,40,9,40,170,80,H,sand)
def pyr(x,y,b,h,col,rot=.5):
    n=46; z0=H(x,y)-.3; ms=mat(col,.92,brick=(.42,.14),bump=.6,bs=10,nz=.15); cap=mat('#f4e2ba',.55,nz=.05)
    for i in range(n):
        w=b*(1-i/n)+.08; box((x+r.uniform(-.015,.015),y,z0+h*(i+.5)/n),(w,w,h/n),ms if i<n-7 else cap,.012,rot)
    cyl((x,y,z0+h+.12),b*3.2/n*.72,h*3.4/n,mat('#ffb52e',.25,.9),0,4,rot=(0,0,rot+.785),smooth=False)
pyr(-5.4,14,9.6,6.9,'#d9a261'); pyr(3.4,24,9.4,6.8,'#d29a58',.62); pyr(-17,28,9.5,7,'#d29a58',.4)
mark('far')
slab_=scenes2_slab=None
grid(-24,24,-15,9.05,260,200,H,sand)
from scenes import *
scenes.slab.__globals__['ROCK'][:]=ROCK
mk([(-16,-9,-.16),(-3,-9,-.16),(-3,.4,-.16),(-16,.4,-.16)],[(0,1,2,3)],mat('#1d6f78',.03,bump=.1,bs=4))
P=lambda n,p,**k: put(n,p,**k)
P('temple',(7.7,3.8,H(7.7,3.8)-.05),h=5.0,rz=-.16); P('sphinx',(2.6,6.2,H(2.6,6.2)-.1),h=3.3,rz=-.8)
st=mat('#e3bf84',.88,nz=.12,ns=3,bump=.5,bs=9); gd=mat('#ffc94a',.22,1); red=mat('#b8432f',.75,nz=.1); tl=mat('#1f8792',.7,nz=.1); blu=mat('#2a5fa8',.7)
ox,oy=4.7,1.6; oz=H(ox,oy); cyl((ox,oy,oz+1.9),.36,3.8,mat('#cf9d62',.7,nz=.12,bump=.3),.21,4,rot=(0,0,.785),smooth=False); cyl((ox,oy,oz+3.96),.215,.36,gd,0,4,rot=(0,0,.785),smooth=False); box((ox,oy,oz+.1),(.95,.95,.34),st,.03)
for i,(px,py,k) in enumerate([(6.2,-2.9,1.5),(6.75,-3.3,1.1),(7.2,-2.7,1.7),(-3.2,1.2,1.3)]):
    c=['#b5562f','#1f8792','#c98a3a','#a8432f'][i]; zz=H(px,py); m_=mat(c,.4,nz=.15,coat=.3)
    tube([(px,py,zz),(px,py,zz+.12*k),(px,py,zz+.27*k),(px,py,zz+.4*k),(px,py,zz+.47*k)],[.09*k,.17*k,.17*k,.07*k,.1*k],m_); torus((px,py,zz+.24*k),.165*k,.015,gd)
for i in range(110): px=r.uniform(-12,12); py=r.choice([r.uniform(-7,-2.6),r.uniform(1.4,7)]); inst(ROCK[i%5],(px,py,H(px,py)),r.random()*6,r.uniform(.03,.2))
mark('mid')
P('boat',(-8.3,-1.9,-.36),h=3.5,rz=.25); mark('boat')
SP=[(-10.7,1.4,3.6),(-9.4,2.2,4.3),(-3.9,2.6,3.6),(-3.0,3.4,4.2),(3.9,5.4,3.7),(10.6,1.7,3.8),(-7.6,4.2,3.3)]
rr=random.Random(4); crowns=[]
palms(SP,H,'#5c9a38','#8a6540',seed=4)
for (x,y,h) in SP: l=rr.uniform(-.5,.5); crowns.append((x+l,y,H(x,y)-.1+h)); [ (rr.random(),rr.uniform(.85,1.15),rr.uniform(-.45,.12)) for _ in range(15)]
gm=[grassmesh(mat(c,.6,rand=.6),16,.46,.14,i) for i,c in enumerate(('#6f9c3c','#8aa94a'))]
for i in range(420):
    a=r.random()*6.283; k=r.uniform(.98,1.2); px,py=-9.2+4.3*k*math.cos(a),-3.6+3.2*k*math.sin(a)
    if px>-5.2 and py>-2.6 or py<-5.2: continue
    inst(gm[i%2],(px,py,H(px,py)-.03),r.random()*6,r.uniform(.6,1.5))
mark('plants')
# platform: sandstone slabs with a bronze edge
z=0; y0,y1=-2.0,.75; x0,x1=-5.6,7.4; sl=mat('#dcb988',.72,nz=.16,bump=.35,bs=8,rand=.3); br=mat('#b98b3c',.3,1,bump=.1,bs=20); n=15; navy=mat('#1f4a6b',.45,nz=.08); warm=mat('#ffd890',.4,emit=5); dk=mat('#2a2622',.4,.7); cream=mat('#fbeed2',.6)
for i in range(n):
    for j in range(3): box((x0+(x1-x0)*(i+.5)/n,y0+(y1-y0)*(j+.5)/3,.0),((x1-x0)/n-.018,(y1-y0)/3-.018,.18+r.uniform(-.008,.008)),sl,.018)
box(((x0+x1)/2,y0-.06,-.09),(x1-x0+.1,.16,.34),sl,.03); box(((x0+x1)/2,y0-.15,.02),(x1-x0+.1,.03,.055),br,.008)
for k in range(43): x=x0+.2+k*(x1-x0-.4)/42; box((x,y0-.145,-.1),(.13,.02,.13),[tl,red,navy][k%3],.01)
hum=mat('#ffd27a',.4,emit=3.2)
for x,y,R in((0,-1.0,1.36),(3.7,-.8,1.02)):
    cyl((x,y,.12),R,.12,br,bevel=.03,v=96); cyl((x,y,.185),R*.86,.05,dk,bevel=.01,v=96); torus((x,y,.215),R*.72,.02,hum)
    for i in range(24): a=i/24*6.283; box((x+R*.93*math.cos(a),y+R*.93*math.sin(a),.185),(.09,.035,.02),dk,.005,a)
col=mat('#ead2a2',.75,nz=.1,bump=.3,bs=9)
for d in(-1,1):
    X=d*1.75; box((X,.42,.22),(.74,.7,.3),sl,.03); cyl((X,.42,1.95),.25,3.3,col,.22,40)
    for k,c in enumerate((tl,red,navy,br)): torus((X,.42,.62+k*.09),.255,.03,c); torus((X,.42,3.0+k*.08),.235,.03,c)
    cyl((X,.42,3.55),.22,.36,mat('#3f8f6a',.6,nz=.1),.4,40); box((X,.42,3.78),(.78,.7,.12),col,.02)
Z=4.16; box((0,.42,Z),(5.2,.5,.66),navy,.04); box((0,.42,Z+.37),(5.5,.66,.12),col,.03); box((0,.42,Z-.34),(5.3,.56,.06),br,.015)
text('CHRONO',(-1.5,.12,Z),.36,warm); text('STATION',(1.5,.12,Z),.36,warm)
Z+=.05; cyl((0,.12,Z),.66,.2,br,v=96,rot=(1.571,0,0),bevel=.03); cyl((0,0,Z),.55,.05,cream,v=96,rot=(1.571,0,0))
for i in range(12): a=i/12*6.283; box((.45*math.sin(a),-.04,Z+.45*math.cos(a)),(.03,.02,.09),dk,0).rotation_euler[1]=a
X=3.7; box((X,.42,2.96),(1.8,.12,.44),navy,.03); text('GATE 2',(X,.34,2.96),.28,warm); [cyl((X+d*.85,.45,1.5),.05,2.9,br) for d in(-1,1)]
def lamp(x,y=.55):
    cyl((x,y,.15),.13,.14,dk); cyl((x,y,1.35),.035,2.5,dk); ball((x,y,2.72),.16,mat('#ffd08a',.4,emit=12)); torus((x,y,2.56),.12,.025,br); light('POINT',(x,y-.35,2.6),45,'#ffb566',.2)
lamp(-5.3); lamp(5.6)
mark('station')
import canopy as C
def tent():
    C.reset=lambda:None; C.sky=lambda n:None; C.build('egypt')
pre=set(bpy.data.objects); tent()
T=[o for o in bpy.data.objects if o not in pre]; e=bpy.data.objects.new('tent',None); bpy.context.collection.objects.link(e)
for o in T: o.parent=e
e.location=(-.22,.35,.08); mark('tent')
# close to the lens
fm=frond(1.0,26,.3,.8,.4,mat('#3f6f2a',.5,rand=.5))
for sx in(-1,1):
    for i in range(7): inst(fm,(sx*2.35,-11.5,4.35+.1*i),(1.571+sx*1.571)+sx*0+r.uniform(-.9,.9),r.uniform(.8,1.1),0,r.uniform(.1,.9))
gl=grassmesh(mat('#5f7f2e',.6,rand=.6),22,.8,.3,9)
for i in range(18): inst(gl,((-1)**i*r.uniform(1.5,2.6),-11.5+r.uniform(-.4,.4),.78),r.random()*6,r.uniform(.5,.9))
mark('front')
W2=17.2; cam(p=(0,-16,2.5),t=(0,0,2.5),width=W2); sc=bpy.context.scene; bpy.context.view_layer.update()
def pj(p): v=world_to_camera_view(sc,sc.camera,Vector(p)); return [round(v.x,4),round(1-v.y,4)]
json.dump(dict(crowns=[pj(c) for c in crowns],sun=SUN,width=W2,scale=[(pj((c[0]+1,c[1],c[2]))[0]-pj(c)[0]) for c in crowns]),open('o4.json','w'))
import os; os.makedirs('o4',exist_ok=True)
sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.1
res=(2560,1177) if q=='hi' else (1000,460)
for L in want or ['all']:
    for k,obs in G.items():
        for o in obs:
            if o.type in('MESH','CURVE','FONT'): o.visible_camera=(L=='all' and k!='front') or k==L; o.visible_shadow=(k!='front') if L!='front' else True
            if k=='front': o.hide_render=L!='front'
    render(f'o4/{L}-{q}.png',*res,(56 if q=='hi' else 24)); print('done',L,flush=True)
