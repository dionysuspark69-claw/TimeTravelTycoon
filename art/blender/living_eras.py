"""Dinosaur and Rome in layers, around the same station as living_egypt.py.
python living_eras.py dinosaur|rome lo|hi [layer ...]"""
import sys,json,os
from scenes2 import *
from station import text
era,q=sys.argv[1:3]; want=sys.argv[3:]; D=era=='dinosaur'
s=reset(('#f2dfae',22,80,.62) if D else ('#f6d9ae',20,70,.72))
world('#9fd0d8' if D else '#9cc0ea',.55)
SUN=(-13,9,7.2)
sun=light('SUN',SUN,9 if D else 9.5,'#ffc478' if D else '#ffc27c'); sun.data.angle=.012
light('AREA',(-3,-14,7),520 if D else 480,'#e6f0d0' if D else '#ffe2bc',12); light('AREA',(9,-9,4),170,'#ffc890' if D else '#ffb088',7)
G={}; seen=set(bpy.data.objects)
def mark(n):
    global seen
    G.setdefault(n,[]).extend(o for o in bpy.data.objects if o not in seen); seen=set(bpy.data.objects)
r=random.Random(3); out={}
P=lambda n,p,**k: put(n,p,**k)
def pond(x,y): return ((x+9.2)/4.3)**2+((y+3.6)/3.2)**2
if D:
    def H(x,y):
        z=.07*fbm(x*.6,y*.6,2)
        if y>2: z+=.35*max(0,math.sin(x*.5+y*.25+1))*min(1,(y-2)/3)+(y-2)*.03
        if y>10: z+=(y-10)*.07*(1.2+math.sin(x*.3+2)+.8*fbm(x*.2,y*.2))
        d=pond(x,y)
        if d<1.5: z-=.6*max(0,1-d/1.5)**.7
        if -6.6<x<9.5 and -2.2<y<1.2: z=min(z,.0)-.03
        return z
    ground=mat('#4f7a2e',.95,col2='#86723c',ns=.9,bump=.6); rocks('#8c857a')
    grid(-44,44,9,44,170,90,H,ground)
    rk=mat('#5b4640',.95,nz=.4,ns=1.4,bump=1,bs=4); cx,cy=-7.0,17; n=200; R=70; v=[];f=[]; z0=H(cx,cy)-1; TOP=8.6-z0
    for j in range(R+1):
        t=j/R; rr=.95+6.4*(1-t)**1.7; z=z0+TOP*t
        if j>=R-6: rr=.95-.11*(j-R+6); z=z0+TOP*(R-6)/R-.12*(j-R+6)
        for i in range(n):
            a=i/n*6.283; g=.16*abs(math.sin(a*8+2.2*fbm(math.cos(a)*2,math.sin(a)*2,t*2)))*(1-t*.6); u=rr*(1-g*.55+.14*fbm(math.cos(a)*2.5,math.sin(a)*2.5,t*5)); v.append((cx+u*math.cos(a),cy+u*math.sin(a)*.8,z+.15*fbm(a*3,t*9)))
    for j in range(R):
        for i in range(n): k=j*n+i; e=j*n+(i+1)%n; f.append((k,e,e+n,k+n))
    mk(v,f,rk); lava=mat('#ff5a14',.6,kind='lava'); lava.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=1.3; out['crater']=[cx,cy,z0+TOP*.92]
    for a0,L in ((-2.05,44),(-1.5,56),(-.95,34),(-1.25,24)):
        pts=[]; a=a0
        for j in range(R-5,R-5-L,-3): a+=.05*math.sin(j*.5+a0*4); w=v[j*n+int((a%6.283)/6.283*n)%n]; pts.append(Vector(w)+Vector((.05*math.cos(a),.05*math.sin(a)-.05,.04)))
        tube(pts,[.17*(1-.62*i/len(pts)) for i in range(len(pts))],lava)
    can=[rockmesh(mat(c,.9,nz=.45,ns=6,bump=1,bs=8,rand=.5),i+20,.45) for i,c in enumerate(('#2f6b2c','#417f33','#5f9640'))]
    r2=random.Random(12)
    for i in range(620):
        y=r2.uniform(11,40); x=r2.uniform(-14-y*.45,14+y*.45)
        if math.hypot(x-cx,(y-cy)*1.2)<5.4 and y<cy+3: continue
        k=r2.uniform(.45,1.0); inst(can[i%3],(x,y,H(x,y)+.3),r2.random()*6,(k,k,k*r2.uniform(.8,1.5)))
    palms([(r2.uniform(-22,24),r2.uniform(12,24),r2.uniform(2.6,4.2)) for _ in range(16)],H,'#4c8f38',seed=8,n=11)
    mark('far')
    grid(-24,24,-15,9.05,260,200,H,ground)
    mk([(-16,-9,-.16),(-3,-9,-.16),(-3,.4,-.16),(-16,.4,-.16)],[(0,1,2,3)],mat('#1f6f6a',.03,bump=.1,bs=4))
    clear=lambda x,y: pond(x,y)>1.02 and not(-6.0<x<7.8 and -2.35<y<1.0)
    for i in range(46):
        x=r.uniform(-13,13); y=r.uniform(6.2,9.4); k=r.uniform(.35,.8); inst(can[i%3],(x,y,H(x,y)+.2),r.random()*6,(k,k,k*1.1))
    gm=[grassmesh(mat(c,.6,rand=.6),24,.24,.24,i) for i,c in enumerate(('#6ba23a','#8bb84a','#4f8f34'))]
    for i in range(7600):
        x=r.uniform(-13.5,13.5); y=-7+r.random()**1.15*15.5
        if clear(x,y): inst(gm[i%3],(x,y,H(x,y)-.02),r.random()*6,r.uniform(.6,1.3))
    fr=[frond(.62,16,.26,.7,.75,mat(c,.5,rand=.7)) for c in('#4f9a35','#6aae40')]
    for i in range(120):
        x=r.uniform(-12,12); y=r.choice([r.uniform(-6.4,-2.9),r.uniform(1.2,7),r.uniform(1.2,4)]); k=r.uniform(.6,1.25)
        if clear(x,y): [inst(fr[i%2],(x,y,H(x,y)),a*.698+r.random()*.3,k*r.uniform(.8,1.1),0,r.uniform(-.5,0)) for a in range(9)]
    fl=[mat(c,.5) for c in('#ff7a86','#fff4e0','#ffc14a')]
    for i in range(90):
        x=r.uniform(-11,11); y=r.choice([r.uniform(-5.5,-2.7),r.uniform(1.1,4)])
        if not clear(x,y): continue
        z=H(x,y)+.24; [ball((x+.04*math.cos(a*1.257),y-.01,z+.04*math.sin(a*1.257)),.03,fl[i%3],(1,.6,1),1) for a in range(5)]; ball((x,y-.03,z),.022,mat('#ffb52e',.5),sub=1)
    for i in range(80): x=r.uniform(-12,12); y=r.choice([r.uniform(-7,-2.6),r.uniform(1.4,7)]); inst(ROCK[i%5],(x,y,H(x,y)),r.random()*6,r.uniform(.03,.22))
    mark('mid')
    SP=[(-10.7,1.4,3.6),(-9.3,2.4,4.5),(-7.6,4.4,3.4),(-2.7,3.6,4.3),(2.6,4.2,4.4),(3.5,5.4,3.5),(10.4,1.7,4.0)]
    rr=random.Random(4); crowns=[]
    palms(SP,H,'#4a9636','#7d5a3a',seed=4)
    for (x,y,h) in SP: l=rr.uniform(-.5,.5); crowns.append((x+l,y,H(x,y)-.1+h)); [(rr.random(),rr.uniform(.85,1.15),rr.uniform(-.45,.12)) for _ in range(15)]
    reeds=[grassmesh(mat(c,.6,rand=.6),16,.5,.14,i) for i,c in enumerate(('#5f9a3a','#7fb04a'))]
    for i in range(420):
        a=r.random()*6.283; k=r.uniform(.98,1.2); x,y=-9.2+4.3*k*math.cos(a),-3.6+3.2*k*math.sin(a)
        if x>-5.2 and y>-2.6 or y<-5.2: continue
        inst(reeds[i%2],(x,y,H(x,y)-.03),r.random()*6,r.uniform(.6,1.5))
    mark('plants')
else:
    def H(x,y):
        z=0
        if y>4.8: z+=(y-4.8)*.04*(1+.9*math.sin(x*.21+1.4)+.4*fbm(x*.2,y*.2,3))
        return z-.03
    HH=H; rocks('#b9a88c'); lawn=mat('#8a9f4c',.95,col2='#b9a55c',ns=.4,bump=.5)
    grid(-46,46,9,54,160,80,H,lawn)
    st=mat('#dcc39a',.9,brick=(.5,.22),bump=.4)
    for i in range(38):
        x=-39+2.05*i; y=30; z=3.4
        box((x,y,z+.4),(.5,.7,5.2),st,.02); tube([(x+1.02+.8*math.cos(k*math.pi/12),y,z+2.05+.8*math.sin(k*math.pi/12)) for k in range(13)],[.2]*13,st); box((x+1.02,y,z+3.25),(2.1,.8,.45),st,.02)
        for d in (0,1.02): box((x+d,y,z+3.75),(.22,.6,.6),st,.01)
        box((x+1.02,y,z+4.15),(2.1,.8,.28),st,.02)
    P('colosseum',(-6.4,17,H(-6.4,17)-.15),L=14.2,rz=.1)
    greens=('#5f8a3c','#7d9a4c','#4d7836')
    oaks([(3.4,13,3.4),(8.4,14,3.6),(13,12,3.4),(-15.5,14,3.8),(1.4,17,3.4),(17,16,4)],H,('#6a8f42','#7f9c4c','#557c3c'),seed=3)
    hills(20,46,420,greens,H,size=(.6,1.3),keep=lambda x,y:abs(y-30)>1.8 and not(-14.5<x<1.5 and y<24))
    cypress([(-15,12,5),(6,20,5.2),(10.6,19,5.6),(12,21,5)],H)
    mark('far')
    grid(-24,24,-15,4.85,30,20,H,mat('#d9c29a',.72,brick=(1.05,.7),nz=.12,ns=2,bump=.3,bs=14)); grid(-24,24,4.8,9.05,160,40,lambda x,y:H(x,y)+.02,lawn)
    P('rtemple',(7.9,4.3,-.05),h=5.1,rz=-.14); P('fountain',(-8.4,-.7,-.03),h=2.5); P('rstall',(-4.7,3.9,-.03),h=2.5,rz=.12); out['fountain']=[-8.4,-.7,2.5]
    mar=mat('#f1e8d8',.45,nz=.06,ns=3,bump=.15); gd=mat('#ffc94a',.22,1)
    for x,y,h in ((4.75,2.0,3.2),(2.7,5.2,3.0)):
        box((x,y,.12),(.75,.75,.24),mar,.03); box((x,y,.3),(.58,.58,.14),mar,.02); cyl((x,y,.37+h/2),.21,h,mar,.17,24)
        for i in range(12): a=i/12*6.283; cyl((x+.19*math.cos(a),y+.19*math.sin(a),.37+h/2),.022,h*.98,mar,v=6)
        torus((x,y,.42),.21,.05,mar); torus((x,y,h+.36),.19,.04,mar); box((x,y,h+.48),(.55,.55,.16),mar,.03); ball((x,y,h+.82),.24,gd,(1,1,1),3); torus((x,y,h+.6),.13,.05,gd)
    ter=mat('#b5623a',.7,nz=.15); lf=[rockmesh(mat(c,.9,nz=.4,bump=1,bs=12,rand=.4),i+80,.4) for i,c in enumerate(('#4f8a3a','#6fa048'))]
    for x,y,k in ((-2.6,1.45,1),(2.75,1.4,1),(7.1,-2.8,1.35),(-5.9,-2.9,1.35),(6.4,-3.2,1.1),(-6.5,1.5,1.1)):
        tube([(x,y,0),(x,y,.12*k),(x,y,.34*k),(x,y,.44*k)],[c*k for c in(.15,.2,.25,.27)],ter); [inst(lf[i%2],(x+.12*k*math.cos(i*2.1),y+.12*k*math.sin(i*2.1),(.56+.05*(i%2))*k),i,.17*k) for i in range(4)]
        for i in range(12): ball((x+k*r.uniform(-.24,.24),y-k*(.16+r.random()*.1),k*(.55+r.uniform(-.08,.2))),.035*k,mat(['#ff5a6a','#ffd1da'][i%2],.5),sub=1)
    for i in range(26): x=r.uniform(-11,11); y=r.uniform(-7,-3); inst(ROCK[i%5],(x,y,-.02),r.random()*6,r.uniform(.02,.07))
    mark('mid')
    for x,y,h in ((-6.9,1.9,3.5),(-3.1,2.6,3.6),(2.65,2.3,3.4),(6.05,1.7,3.3),(10.2,1.7,3.5)): banner(x,y,0,h,'#b52f2a','#ffc94a')
    mark('boat')
    cypress([(-10.9,3.4,4.6),(-9.7,4.4,5.4),(-7.4,5.2,4.6),(-1.55,4.4,4.6),(-.9,5.6,5.2),(3.6,5.6,5.0),(11.4,2.8,4.9)],H,'#3a6b38')
    crowns=[]; mark('plants')
# the platform, the same size and place in every era
dk=mat('#2a2622',.4,.7); cream=mat('#fbeed2',.6); warm=mat('#ffd890',.4,emit=5); hum=mat('#ffd27a',.4,emit=3.2)
if D: sl=mat('#a79d84',.8,nz=.25,ns=2,bump=.7,bs=7,rand=.45); br=mat('#7a5636',.7,nz=.3,ns=5,bump=.6,bs=16); board=mat('#4a3322',.75,nz=.3,ns=5,bump=.6,bs=14); tri=[mat(c,.8,nz=.2) for c in('#8c5a34','#5c7a34','#d8c9a0')]
else: sl=mat('#efe4d0',.5,nz=.1,ns=2.4,bump=.15,bs=8,rand=.15); br=mat('#c8963c',.28,1,bump=.1,bs=20); board=mat('#7a1f26',.5,nz=.1); tri=[mat(c,.5,nz=.08) for c in('#8e2430','#f1e8d8','#c8963c')]
z=0; y0,y1=-2.0,.75; x0,x1=-5.6,7.4; n=15
for i in range(n):
    for j in range(3): box((x0+(x1-x0)*(i+.5)/n,y0+(y1-y0)*(j+.5)/3,.0),((x1-x0)/n-(.03 if D else .012),(y1-y0)/3-(.03 if D else .012),.18+r.uniform(-.008,.008)*(1.6 if D else .3)),sl,.03 if D else .012)
box(((x0+x1)/2,y0-.06,-.09),(x1-x0+.1,.16,.34),sl,.03)
if D:
    for k in range(29): x=x0+.2+k*(x1-x0-.4)/28; cyl((x,y0-.15,-.06),.1,.36,br,v=14,bevel=.02)
else:
    box(((x0+x1)/2,y0-.15,.03),(x1-x0+.14,.05,.06),br,.01); box(((x0+x1)/2,y0-.15,-.2),(x1-x0+.14,.05,.05),br,.01)
    for k in range(43): x=x0+.2+k*(x1-x0-.4)/42; box((x,y0-.145,-.085),(.13,.02,.13),tri[k%3],.01)
met=br if not D else mat('#b98b3c',.35,1,bump=.1,bs=20)
for x,y,R in((0,-1.0,1.36),(3.7,-.8,1.02)):
    cyl((x,y,.12),R,.12,met,bevel=.03,v=96); cyl((x,y,.185),R*.86,.05,dk,bevel=.01,v=96); torus((x,y,.215),R*.72,.02,hum)
    for i in range(24): a=i/24*6.283; box((x+R*.93*math.cos(a),y+R*.93*math.sin(a),.185),(.09,.035,.02),dk,.005,a)
rope=mat('#b79a6a',.9,bump=.5,bs=40)
for d in(-1,1):
    X=d*1.75
    if D:
        tube([(X+.03*math.sin(k*1.9+d),.42,.1+3.75*k/8) for k in range(9)],[.27,.25,.24,.235,.23,.23,.225,.23,.24],br)
        for k in range(5): torus((X,.42,.5+k*.055),.255,.032,rope); torus((X,.42,3.2+k*.055),.245,.032,rope)
        for k in range(3): inst(ROCK[k],(X+(k-1)*.3,.2+.1*k,.12),k*2,.17)
        leaf=[rockmesh(mat(c,.8,nz=.3,rand=.5),i+70,.2) for i,c in enumerate(('#4f9a35','#6fb045'))]
        for k in range(60): t=k/60; a=t*17+d; inst(leaf[k%2],(X+.26*math.cos(a),.42+.26*math.sin(a),.3+3.4*t),a,(.075,.03,.06),r.random()*2,r.random()*2)
    else:
        box((X,.42,.2),(.74,.7,.26),sl,.03); torus((X,.42,.37),.26,.07,sl); cyl((X,.42,1.95),.235,3.2,sl,.2,32)
        for i in range(16): a=i/16*6.283; cyl((X+.215*math.cos(a),.42+.215*math.sin(a),1.95),.024,3.1,sl,v=6)
        torus((X,.42,3.5),.22,.05,br); box((X,.42,3.7),(.72,.68,.26),sl,.05); [torus((X+k*.28,.1,3.64),.1,.045,sl,(1.571,0,0)) for k in(-1,1)]
Z=4.16
if D:
    box((0,.42,Z),(5.2,.4,.7),board,.05); [tube([(-2.75,.42,Z+k),(0,.36,Z+k+.02),(2.75,.42,Z+k)],[.095,.085,.095],br) for k in(-.38,.38)]
    for k in(-2.45,2.45): [torus((k+i*.05,.42,Z),.44,.03,rope,(0,1.571,0)) for i in range(3)]
    fm=frond(.55,14,.3,.9,.25,mat('#5aa23c',.5,rand=.6))
    for i in range(34): inst(fm,(r.uniform(-2.7,2.7),.3+r.uniform(-.1,.2),Z+.44),-1.571+r.uniform(-1.3,1.3),r.uniform(.5,1),0,r.uniform(-.2,.5))
else:
    box((0,.42,Z),(5.2,.5,.66),board,.04); box((0,.42,Z+.38),(5.6,.7,.14),sl,.03); box((0,.42,Z+.48),(5.75,.8,.07),br,.02); box((0,.42,Z-.35),(5.3,.56,.07),br,.015)
    for k in range(29): box((-2.6+k*5.2/28,.1,Z+.29),(.09,.05,.06),sl,.01)
text('CHRONO',(-1.5,.12 if not D else .18,Z),.36,warm); text('STATION',(1.5,.12 if not D else .18,Z),.36,warm)
Z+=.05; cyl((0,.12,Z),.66,.2,met,v=96,rot=(1.571,0,0),bevel=.03); cyl((0,0,Z),.55,.05,cream,v=96,rot=(1.571,0,0))
for i in range(12): a=i/12*6.283; box((.45*math.sin(a),-.04,Z+.45*math.cos(a)),(.03,.02,.09),dk,0).rotation_euler[1]=a
X=3.7; box((X,.42,2.96),(1.8,.12,.44),board,.03); text('GATE 2',(X,.34,2.96),.28,warm); [cyl((X+d*.85,.45,1.5),.07 if D else .05,2.9,br) for d in(-1,1)]
def lamp(x,y=.55):
    pole=br if D else dk
    cyl((x,y,.15),.13,.14,pole); cyl((x,y,1.35),.045 if D else .035,2.5,pole); ball((x,y,2.72),.16,mat('#ffd08a',.4,emit=12)); torus((x,y,2.56),.12,.025,rope if D else br); light('POINT',(x,y-.35,2.6),45,'#ffb566',.2)
lamp(-5.3); lamp(5.6)
mark('station')
import canopy as C
pre=set(bpy.data.objects); C.reset=lambda:None; C.sky=lambda n:None; C.build(era)
T=[o for o in bpy.data.objects if o not in pre]; e=bpy.data.objects.new('tent',None); bpy.context.collection.objects.link(e)
for o in T:
    if o.parent is None: o.parent=e
e.location=(-.22,.35,.08); mark('tent')
W2=17.2; cam(p=(0,-16,2.5),t=(0,0,2.5),width=W2); sc=bpy.context.scene; res=(2560,1177) if q=='hi' else (1000,460); sc.render.resolution_x,sc.render.resolution_y=res; bpy.context.view_layer.update()
def pj(p): v=world_to_camera_view(sc,sc.camera,Vector(p)); return [round(v.x,4),round(1-v.y,4)]
out['crowns']=[pj(c) for c in crowns]; d=f'o5/{era}'; os.makedirs(d,exist_ok=True); json.dump(out,open(f'{d}/info.json','w'))
sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.1
if want==['patch']:  # the ground under the platform, which the moving camera can glimpse at its ends
    for o in G['station']:
        if o.type=='MESH' and o.location.z<.24 and o.location.length>.01: o.hide_render=True
    for k,obs in G.items():
        for o in obs:
            if o.type in('MESH','CURVE','FONT'): o.visible_camera=k=='mid'
    out['floor']=[pj((x,y,-.03)) for x,y in((x0-.35,y0-.3),(x1+.35,y0-.3),(x1+.35,y1+.3),(x0-.35,y1+.3))]; json.dump(out,open(f'{d}/info.json','w'))
    ys=[c[1] for c in out['floor']]; R=sc.render; R.use_border=True; R.border_min_x=0; R.border_max_x=1; R.border_min_y=1-max(ys)-.02; R.border_max_y=1-min(ys)+.02
    render(f'{d}/patch-{q}.png',*res,40); print('done patch'); sys.exit()
for L in want or ['all']:
    for k,obs in G.items():
        for o in obs:
            if o.type in('MESH','CURVE','FONT'): o.visible_camera=L=='all' or k==L
    render(f'{d}/{L}-{q}.png',*res,(56 if q=='hi' else 20)); print('done',L,flush=True)
