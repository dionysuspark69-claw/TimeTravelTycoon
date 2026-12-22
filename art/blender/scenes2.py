"""Rome, Medieval and Viking scenes.  python scenes2.py <era> lo|hi"""
import os,sys,time
from scenes import *
import scenes
_put=scenes.put
def put(n,*a,**k):
    if os.path.exists(f'meshy/{n}.glb'): return _put(n,*a,**k)
    print('missing',n)
def by_height(m,low,high,z0,z1,ns=1.2):
    """Colours a material by height, with a ragged edge (snow lines)."""
    T=m.node_tree; N=T.nodes; L=T.links; b=N['Principled BSDF']; g=N.new('ShaderNodeNewGeometry'); s=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],s.inputs[0]); t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=ns; t.inputs['Detail'].default_value=8; L.new(g.outputs['Position'],t.inputs['Vector'])
    a=N.new('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=(z1-z0)*2.2; L.new(t.outputs['Fac'],a.inputs[0]); L.new(s.outputs[2],a.inputs[2]); r=N.new('ShaderNodeMapRange'); r.inputs[1].default_value=z0+(z1-z0)*1.1; r.inputs[2].default_value=z1+(z1-z0)*1.1; L.new(a.outputs[0],r.inputs[0])
    x=N.new('ShaderNodeMix'); x.data_type='RGBA'; L.new(r.outputs[0],x.inputs[0]); x.inputs[6].default_value=rgb(low); x.inputs[7].default_value=rgb(high); L.new(x.outputs[2],b.inputs['Base Color']); return m
def oaks(spots,H,cols,trunk='#6b4a30',seed=0):
    r=random.Random(seed); me=[rockmesh(mat(c,.9,nz=.45,ns=6,bump=1,bs=9,rand=.4),i+40,.45) for i,c in enumerate(cols)]; tm=mat(trunk,.9,nz=.3,bump=.8,bs=12)
    for x,y,h in spots:
        z=H(x,y); tube([(x,y,z-.1),(x+.04*h,y,z+h*.3),(x,y,z+h*.6)],[.075*h,.05*h,.03*h],tm)
        for i in range(11): a=i*2.4; q=.27*h*(i/11)**.5; inst(me[i%len(me)],(x+q*math.cos(a),y+q*.8*math.sin(a),z+h*(.62+.24*(1-(i/11)))+r.uniform(-.04,.04)*h),r.random()*6,h*r.uniform(.15,.21))
def cypress(spots,H,col='#2f5d33',seed=0):
    r=random.Random(seed); me=[rockmesh(mat(col,.9,nz=.45,ns=7,bump=1,bs=14,rand=.4),i+60,.3) for i in range(3)]
    for x,y,h in spots:
        z=H(x,y); cyl((x,y,z+.1*h),.03*h,.24*h,mat('#6b4a30',.9))
        for i in range(8): t=i/7; w=h*.125*(math.sin(math.pi*(.16+.8*t))**.7); inst(me[i%3],(x,y,z+h*(.17+.72*t)),r.random()*6,(w,w,h*.15))
def pines(spots,H,col='#2c5446',snow=None,seed=0):
    r=random.Random(seed); m=mat(col,.9,nz=.35,ns=8,bump=1,bs=16,rand=.4); sm=mat(snow,.8,nz=.05) if snow else None
    def tier(m,k,droop):
        v=[(0,0,1)];f=[];n=26
        for i in range(n): a=i/n*6.283; q=1 if i%2 else .72; v.append((q*math.cos(a),q*math.sin(a),-droop if i%2 else 0))
        return mk(v,[(0,1+i,1+(i+1)%n) for i in range(n)],m,False,False)
    t0=tier(m,0,.22); t1=tier(sm,0,.1) if sm else None
    for x,y,h in spots:
        z=H(x,y); cyl((x,y,z+.1*h),.03*h,.25*h,mat('#5a3e2a',.9))
        for i in range(7):
            t=i/7; w=h*.24*(1-t)**.85+.03*h; p=(x,y,z+h*(.14+.72*t)); a=r.random()*6; inst(t0,p,a,(w,w,h*.24))
            if t1: inst(t1,(p[0],p[1],p[2]+h*.065),a,(w*.72,w*.72,h*.185))
def hills(y0,y1,n,cols,H,size=(.5,1.1),seed=1,keep=lambda x,y:True):
    r=random.Random(seed); me=[rockmesh(mat(c,.9,nz=.45,ns=5,bump=1,bs=6,rand=.5),i+20,.4) for i,c in enumerate(cols)]
    for i in range(n):
        y=r.uniform(y0,y1); x=r.uniform(-12-y*.4,12+y*.4)
        if keep(x,y): inst(me[i%len(me)],(x,y,H(x,y)+.2),r.random()*6,(r.uniform(*size),)*2+(r.uniform(*size)*1.2,))
def meadow(n,cols,H,keep,h=.2,deep=10,seed=5):
    r=random.Random(seed); gm=[grassmesh(mat(c,.6,rand=.6),22,h,.2,i) for i,c in enumerate(cols)]
    for i in range(n):
        x=r.uniform(-11.4,11.4); y=F+.02+r.random()**1.5*deep
        if keep(x,y): inst(gm[i%len(gm)],(x,y,H(x,y)-.01),r.random()*6,r.uniform(.6,1.25))
def flowers(n,cols,H,keep,seed=6):
    r=random.Random(seed); fl=[mat(c,.5) for c in cols]
    for i in range(n):
        x=r.uniform(-11,11); y=r.choice([r.uniform(-3.4,-2.6),r.uniform(.5,3)])
        if not keep(x,y): continue
        z=H(x,y)+.2
        for a in range(5): ball((x+.035*math.cos(a*1.257),y-.01,z+.035*math.sin(a*1.257)),.026,fl[i%len(fl)],(1,.6,1),1)
        ball((x,y-.03,z),.02,mat('#ffb52e',.5),sub=1)
def banner(x,y,z,h,col,col2):
    cyl((x,y,z+h/2),.035,h,mat('#6b4a30',.7),v=12); ball((x,y,z+h+.04),.07,mat('#ffc94a',.25,1),sub=2); box((x+.3,y,z+h-.04),(.7,.035,.035),mat('#6b4a30',.7),.01)
    n=10; v=[];f=[]
    for j in range(n+1):
        t=j/n; w=.04*math.sin(t*5)
        for i in range(5): v.append((x+.05+.13*i,y-.03+w+.02*math.sin(i*2+t*4),z+h-.07-t*1.15-(.14*(1-abs(i-2)/2) if j==n else 0)))
    for j in range(n):
        for i in range(4): f.append((j*5+i,j*5+i+1,j*5+i+6,j*5+i+5))
    o=mk(v,f,mat(col,.8,bump=.1)); ball((x+.31,y-.09,z+h-.5),.13,mat(col2,.4,.6),(1,.15,1),2)
def finish(): PZ[0]=HH(0,-1.3); pad(PZ[0])
def rome():
    global HH
    s=reset(('#f0dcb8',36,78,.8)); world('#c4dcec',.7); light('SUN',(-10,-9,8.5),4.8,'#ffdca8'); light('AREA',(9,6,6),400,'#ffae78',7)
    def H(x,y):
        z=0
        if y>4.5: z+=(y-4.5)*.045*(1+.9*math.sin(x*.21+1.4)+.4*fbm(x*.2,y*.2,3))
        return z
    HH=H; rocks('#b9a88c'); slab(mat('#d8c6a2',.8,brick=(1.05,.7),nz=.12,ns=2,bump=.25,bs=14),[('#c2a578',.45),('#a07a50',.5),('#80573a',.55),('#5c3c2b',.6),('#33211b',1.0)],H,46,4)
    grid(-34,34,4.7,46,150,70,lambda x,y:H(x,y)+.03,mat('#93a552',.95,col2='#b7a660',ns=.4,bump=.5))
    # aqueduct on the far hills
    st=mat('#dcc39a',.9,brick=(.5,.22),bump=.4)
    for i in range(26):
        x=-26+2.05*i; y=25; z=1.4
        box((x,y,z+1.0),(.5,.7,3.6),st,.02); tube([(x+1.02+.8*math.cos(q*math.pi/12),y,z+2.05+.8*math.sin(q*math.pi/12)) for q in range(13)],[.2]*13,st); box((x+1.02,y,z+3.25),(2.1,.8,.45),st,.02)
        for d in (0,1.02): box((x+d,y,z+3.75),(.22,.6,.6),st,.01)
        box((x+1.02,y,z+4.15),(2.1,.8,.28),st,.02)
    put('colosseum',(-5.9,10,H(-5.9,10)-.1),L=9.6,rz=.1); put('rtemple',(6.3,4.4,-.03),h=4.5,rz=-.12)
    put('chariot',(-8.7,-1.1,0),h=1.75,rz=.35); put('fountain',(9.0,-.7,0),h=2.2); put('rstall',(-10.2,2.3,0),h=2.4,rz=.3)
    cypress([(-1.9,3.4,3.7),(-1.2,4.6,4.2),(2.2,3.6,3.6),(1.5,5.2,4.4),(10.7,3.6,4.0),(-11.4,5.5,4.4),(-9.7,5.2,3.8),(12.2,6,4.6),(-13,9,4.5)],H)
    oaks([(3.2,12,3.0),(7.6,13,3.2),(12,11,3.0),(-13.5,14,3.2),(.5,14,2.8)],H,('#5f8a3c','#769a48','#4d7836'),seed=3)
    hills(13,38,260,('#5f8a3c','#7d9a4c','#4d7836'),H,keep=lambda x,y:abs(y-25)>1.6)
    mar=mat('#f1e8d8',.45,nz=.06,ns=3,bump=.15); gd=mat('#ffc94a',.22,1); red=mat('#b52f2a',.75,nz=.1)
    for x,y,h in ((-3.7,1.6,2.9),(3.6,1.7,2.9)):
        box((x,y,.12),(.75,.75,.24),mar,.03); box((x,y,.3),(.58,.58,.14),mar,.02); cyl((x,y,.37+h/2),.21,h,mar,.17,24)
        for i in range(12): a=i/12*6.283; cyl((x+.19*math.cos(a),y+.19*math.sin(a),.37+h/2),.022,h*.98,mar,v=6)
        torus((x,y,.42),.21,.05,mar); torus((x,y,h+.36),.19,.04,mar); box((x,y,h+.48),(.55,.55,.16),mar,.03); ball((x,y,h+.82),.24,gd,(1,1,1),3); torus((x,y,h+.6),.13,.05,gd)
    for x in (-6.9,5.0,8.2,-5.2): banner(x,1.0 if x<0 else .9,0,2.7,'#b52f2a','#ffc94a')
    r=random.Random(2); ter=mat('#b5623a',.7,nz=.15); lf=[rockmesh(mat(c,.9,nz=.4,bump=1,bs=12,rand=.4),i+80,.4) for i,c in enumerate(('#4f8a3a','#6fa048'))]
    for x,y in ((-2.7,.5),(2.7,.5),(7.2,-2.6),(-6.6,-2.7),(10.6,-2.2),(4.4,.4)):
        tube([(x,y,0),(x,y,.12),(x,y,.34),(x,y,.44)],[.15,.2,.25,.27],ter); [inst(lf[i%2],(x+.12*math.cos(i*2.1),y+.12*math.sin(i*2.1),.56+.05*(i%2)),i,.17) for i in range(4)]
        for i in range(9): ball((x+r.uniform(-.24,.24),y-.16-r.random()*.1,.55+r.uniform(-.08,.2)),.035,mat(['#ff5a6a','#ffd1da'][i%2],.5),sub=1)
    finish()
def medieval():
    global HH
    s=reset(('#dbe6da',34,80,.75)); world('#b6d6ee',.75); light('SUN',(-10,-9,9),4.6,'#ffe2b0'); light('AREA',(9,6,6),380,'#ffb880',7)
    def H(x,y):
        z=.05*fbm(x*.6,y*.6,1)
        if y>2: z+=(y-2)*.03*(1+.7*math.sin(x*.3+y*.12))
        z+=2.5*math.exp(-((x+5.6)/5.2)**2-((y-14)/4.5)**2)+1.3*math.exp(-((x-9)/4)**2-((y-12)/4)**2)
        return z
    HH=H; path=lambda x,y:abs(y+1.25+.12*math.sin(x))<.95
    rocks('#9a948a'); slab(mat('#5d8f38',.95,col2='#7d8a42',ns=.8,bump=.6),[('#7a5233',.5),('#8f6540',.45),('#6b4a3a',.55),('#4a3632',.6),('#292023',1.0)],H,46,5)
    grid(-11.45,11.45,-2.3,-.25,200,24,lambda x,y:H(x,y)+.022-.05*max(0,abs(y+1.28)-.85+.12*math.sin(x*2.1))*6,mat('#b99a6c',.95,nz=.2,ns=2.5,bump=.6,bs=16))
    put('castle',(-5.4,13.5,H(-5.4,13.5)-.3),h=5.7,rz=.12); put('windmill',(9.2,11,H(9.2,11)-.1),h=5.0,rz=-.25)
    put('house',(5.9,3.6,H(5.9,3.6)-.05),h=4.3,rz=-.2); put('house',(-10.6,3.4,H(-10.6,3.4)-.05),h=3.9,rz=.45); put('horse',(-8.7,-1.0,H(-8.7,-1)-.01),h=2.15,rz=.4); put('mstall',(9.6,-.4,H(9.6,-.4)-.01),h=2.3,rz=-.3)
    oaks([(-2.3,3.6,3.5),(2.3,4.6,3.8),(3.2,8,3.2),(11.6,5,4),(-12.6,7,3.8),(-7.9,4.6,3.0),(12.8,9,3.4),(.2,9,2.8)],H,('#4d8a35','#6aa342','#3f7a35'),seed=4)
    hills(9,42,430,('#3f7a35','#5b9340','#76a34a'),H,keep=lambda x,y:math.hypot((x+5.4)/4.2,(y-12)/4.5)>1 and math.hypot((x-9.2)/2.2,(y-9.5)/3)>1)
    ok=lambda x,y:not path(x,y) and not(math.hypot(x,y+1.3)<1.35)
    meadow(5600,('#6aa83c','#86b848','#4f9034'),H,ok); flowers(130,('#ff7a9c','#ffd84f','#f4f0ff','#7a9cff'),H,ok)
    wd=mat('#7a5638',.85,nz=.3,ns=6,bump=.6)
    for a,b in ((-7.4,-1.8),(2.0,4.6),(7.4,8.6)): # fences
        x=a
        while x<b:
            z=H(x,.9); box((x,.9,z+.32),(.09,.09,.74),wd,.015); 
            for q in (.28,.52): tube([(x,.88,z+q),(min(b,x+.75),.88,H(x+.75,.9)+q)],[.03]*2,wd)
            x+=.75
    for x,c,d in ((-6.7,'#2f5fb0','#ffc94a'),(3.4,'#b5342f','#f4ead4'),(8.1,'#2f5fb0','#ffc94a'),(-3.5,'#b5342f','#f4ead4')): banner(x,1.3,H(x,1.3),2.9,c,d)
    n=22
    for i in range(1,n): x=-3.5+6.9*i/n; z=2.95-.55*math.sin(math.pi*i/n); c=['#ffc94a','#b5342f','#2f5fb0','#4d9a4a'][i%4]; mk([(x-.12,1.25,z),(x+.12,1.25,z),(x,1.22,z-.27)],[(0,1,2)],mat(c,.8),False)
    tube([(-3.5+6.9*i/n,1.26,2.96-.55*math.sin(math.pi*i/n)) for i in range(n+1)],[.012]*(n+1),mat('#4a3626',.9))
    hay=mat('#d9b44e',.95,nz=.3,ns=12,bump=1,bs=30)
    for x,y in ((7.6,-2.6),(8.2,-2.5),(-6.4,-2.75)): cyl((x,y,H(x,y)+.24),.25,.5,hay,v=28,rot=(0,1.571,.3),bevel=.03)
    finish()
def viking():
    global HH
    s=reset(('#c3dcf0',40,110,.7)); world('#a9c8e2',.8); light('SUN',(-11,-9,7),4.4,'#ffd9b0'); light('AREA',(9,5,6),400,'#ff9c88',7)
    def H(x,y):
        z=.06*fbm(x*.6,y*.6,1); g=max(0,min(1,(y-4.6)/1.6)); w=1-math.exp(-((x-6.5)/4.2)**4)
        z-=1.3*g*w
        return z
    HH=H; rocks('#77808a'); slab(by_height(mat('#6f8450',.95,bump=.6),'#64803f','#eef4fa',.02,.05,1.1),[('#6a5444',.5),('#7f6a58',.45),('#5c5560',.55),('#3f4150',.6),('#22242e',1.0)],H,30,6)
    mk([(-40,4.8,-.42),(40,4.8,-.42),(40,34,-.42),(-40,34,-.42)],[(0,1,2,3)],mat('#2f6f8c',.08,bump=.25,bs=1.6))
    # mountains either side of the fjord
    rk=by_height(mat('#66707e',.95,bump=1,bs=2.5),'#56665f','#f6faff',2.5,3.3,.9)
    def M(x,y):
        q=sum(h*max(0,1-math.hypot(x-cx,(y-cy)*1.1)/w)**1.15 for cx,cy,h,w in ((-9.5,30,6.2,9),(-17,28,5.4,8.5),(-2.6,37,3.6,6.5),(4.4,36,4.6,7.5),(12.5,30,6.4,9.5),(21,28,5.6,9),(-24,31,6,10)))
        return -1.2+q*(1+.34*fbm(x*.33,y*.33,4))+.5*abs(fbm(x*.8,y*.8,8))*min(1,q)
    grid(-34,34,19,44,330,120,M,rk)
    put('longship',(-5.6,8.6,-.62),L=7.2,rz=.12); put('longhouse',(6.4,4.6,H(6.4,4.6)-.05),h=4.3,rz=-.25); put('moose',(9.2,-1.0,H(9.2,-1)-.01),h=2.3,rz=-.5); put('vstall',(-9.4,.9,H(-9.4,.9)),h=2.5,rz=.3); put('runestone',(-2.6,2.3,H(-2.6,2.3)-.05),h=2.3,rz=.1); put('runestone',(2.5,2.6,H(2.5,2.6)-.05),h=1.9,rz=-.4)
    pines([(-11,3.2,3.9),(-7.4,3.3,3.0),(-3.9,3.6,3.3),(3.4,3.9,3.7),(10.6,3.5,4.3),(9.4,5,4.0),(2.2,4.4,2.8),(-12,4,3.2),(11.8,4.6,3.6),(-1.3,4.0,2.5)],H,snow='#f4f8fc',seed=2)
    r=random.Random(8); P=[]
    for i in range(170):
        x=r.uniform(-26,26); y=r.uniform(19.5,26); z=M(x,y)
        if -.6<z<2.2: P.append((x,y,r.uniform(1.0,1.7)))
    pines(P,M,'#35594e',seed=3)
    ok=lambda x,y:y<4.3 and math.hypot(x,y+1.3)>1.35 and fbm(x*1.1,y*1.1,2)<.12
    meadow(3000,('#7d9a4a','#96a85a','#5f8444'),H,ok,.17,8); flowers(50,('#b48aff','#f4f0ff','#ffd84f'),H,ok)
    for i in range(70): x=r.uniform(-11,11); y=r.choice([r.uniform(-3.4,-2.5),r.uniform(1.2,4.3)]); inst(ROCK[i%5],(x,y,H(x,y)),r.random()*6,r.uniform(.05,.24))
    wd=mat('#6a4a34',.85,nz=.3,ns=6,bump=.6); mt=mat('#aab2bf',.3,.9)
    for i,x in enumerate((-6.6,-5.9,-5.2,4.0,4.7,8.0)): # shields on posts
        y=1.1; z=H(x,y); box((x,y,z+.45),(.09,.09,.95),wd,.015); c=['#b5342f','#2f6f9c','#e0b04a'][i%3]
        cyl((x,y-.1,z+.72),.33,.06,mat(c,.6,nz=.15),v=40,rot=(1.571,0,0),bevel=.01); torus((x,y-.12,z+.72),.32,.028,mt,(1.571,0,0)); ball((x,y-.14,z+.72),.085,mt,(1,.7,1)); [box((x,y-.135,z+.72),(.6,.015,.07),mat('#f1e6cf',.7),.005).__setattr__('rotation_euler',(0,q,0)) for q in (.785,-.785)]
    for x,y in ((-3.3,.6),(3.2,.7),(7.0,-2.6),(-7.4,-2.6)): # braziers
        z=H(x,y); [tube([(x+.05*math.cos(a),y+.05*math.sin(a),z+.62),(x+.2*math.cos(a),y+.2*math.sin(a),z)],[.022]*2,mat('#2c2c34',.5,.8)) for a in (0,2.1,4.2)]; cyl((x,y,z+.68),.16,.14,mat('#2c2c34',.5,.8),.22,20)
        for q in range(7): ball((x+.08*math.cos(q*2.4),y+.08*math.sin(q*2.4),z+.83+.05*(q%3)),.085,mat(['#ff7a1a','#ffb02a'][q%2],.5,emit=5),(1,1,1.7),2)
        light('POINT',(x,y-.3,z+1.0),22,'#ff9a40',.15)
    finish()
if __name__=='__main__':
    n=sys.argv[1]; hi=sys.argv[2]=='hi'; t0=time.time(); globals()[n](); sc=bpy.context.scene; print('B',n,round(time.time()-t0),flush=True)
    cam(); bpy.context.view_layer.update(); v=world_to_camera_view(sc,sc.camera,Vector((0,-1.3,PZ[0]+.2))); json.dump({'padx':v.x,'pady':1-v.y},open(f'o2/{n}.json','w'))
    render(f'o2/{n}.png',*((1920,883) if hi else (800,368)),72 if hi else 14); print('R',n,round(time.time()-t0),v.x,1-v.y,flush=True)
