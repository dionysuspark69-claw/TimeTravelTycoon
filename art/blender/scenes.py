from k2 import *
from bpy_extras.object_utils import world_to_camera_view
PZ=[0]; PEOPLE=[]
def palms(spots,H,leaf='#3f8f35',trunk='#7d5a3a',seed=0,n=15):
    m=mat(leaf,.45,rand=.5); fr=[frond(1.25,22,.24,.75,.45,m),frond(1.1,22,.24,1.05,.5,m),frond(1.0,20,.26,.5,.7,m)]; r=random.Random(seed); tm=mat(trunk,.9,nz=.3,ns=6,bump=.8,bs=14); nut=mat('#6a4526',.7)
    for (x,y,h) in spots:
        z=H(x,y); l=r.uniform(-.5,.5); P=[Vector((x+l*t**1.7,y,z-.1+h*t)) for t in [i/12 for i in range(13)]]
        tube(P,[.13-.05*i/12+.03*(i==0) for i in range(13)],tm)
        for i in range(1,int(h/.13)): t=i/int(h/.13); p=Vector((x+l*t**1.7,y,z-.1+h*t)); torus(p,.125-.05*t,.014,tm)
        top=P[-1]
        for i in range(n): inst(fr[i%3],top,i*2.399+r.random()*.3,r.uniform(.85,1.15),0,r.uniform(-.45,.12))
        for i in range(4): ball(top+Vector((.1*math.cos(i*1.7),.1*math.sin(i*1.7),-.07)),.07,nut,sub=2)
def dinosaur():
    s=reset(('#dfd9b8',38,74,.8)); world('#9cc8dc',.75); light('SUN',(-10,-9,9),4.6,'#ffdca4'); light('AREA',(10,8,7),500,'#ffb070',6)
    def H(x,y):
        z=.07*fbm(x*.7,y*.7,1); 
        if y>1.5: z+=min(1.0,(y-1.5)*.11)*(1+.8*math.sin(x*.5+y*.2))*.7
        if y>8: z+=(y-8)*.05*(1.2+math.sin(x*.33+2)+.8*fbm(x*.25,y*.25))
        d=((x-6.3)/3.5)**2+((y+1.5)/1.15)**2
        if d<1.5: z-=.42*max(0,1-d/1.5)**.7
        return z
    rocks('#8c857a'); slab(mat('#4c7a2c',.95,col2='#7d6a3a',ns=.8,bump=.6),[('#6b4327',.5),('#8a5a35',.45),('#543629',.55),('#3a2a28',.6),('#241d20',1.0)],H,40,1)
    mk([(2.2,-3.0,-.1),(10.4,-3.0,-.1),(10.4,.4,-.1),(2.2,.4,-.1)],[(0,1,2,3)],mat('#1f6f74',.04,bump=.08,bs=5))
    # volcano
    rk=mat('#5b4640',.95,nz=.4,ns=1.4,bump=1,bs=4); cx,cy=-6.6,11; n=200; R=70; v=[];f=[]
    for j in range(R+1):
        t=j/R; rr=.75+5.6*(1-t)**1.7; z=.2+5.0*t
        if j>=R-6: rr=.75-.09*(j-R+6); z=.2+5.0*(R-6)/R-.09*(j-R+6)
        for i in range(n):
            a=i/n*6.283; g=.16*abs(math.sin(a*8+2.2*fbm(math.cos(a)*2,math.sin(a)*2,t*2)))*(1-t*.6); q=rr*(1-g*.55+.14*fbm(math.cos(a)*2.5,math.sin(a)*2.5,t*5)); v.append((cx+q*math.cos(a),cy+q*math.sin(a)*.8,z+.15*fbm(a*3,t*9)))
    for j in range(R):
        for i in range(n): q=j*n+i; e=j*n+(i+1)%n; f.append((q,e,e+n,q+n))
    mk(v,f,rk); lava=mat('#ff5a14',.6,kind='lava'); cyl((cx,cy,4.63),.62,.1,lava)
    for a0,L in ((-2.05,44),(-1.5,58),(-.95,36),(-1.25,26)):
        pts=[]; a=a0
        for j in range(R-5,R-5-L,-3): a+=.05*math.sin(j*.5+a0*4); q=v[j*n+int((a%6.283)/6.283*n)%n]; pts.append(Vector(q)+Vector((.05*math.cos(a),.05*math.sin(a)-.03,.04)))
        tube(pts,[.17*(1-.6*i/len(pts)) for i in range(len(pts))],lava)
    r=random.Random(5); sm=[rockmesh(mat(c,1,nz=.12,ns=2),i+9,.35) for i,c in enumerate(('#6f6663','#8f8580','#b0a49b'))]
    for i in range(150): t=(i/150)**.8; rad=.35+1.5*t; inst(sm[min(2,int(t*3.4))],(cx+3.6*t**1.4+rad*.7*r.uniform(-1,1),cy+rad*r.uniform(-.6,.6),4.75+2.2*t+rad*.45*r.uniform(-1,1)),r.random()*6,r.uniform(.16,.32)*(1+1.7*t),r.random()*6)
    # sauropod
    x,y=4.9,2.5; z=H(x,y)-.05; g=mat('#6b9f5b',.6,kind='dino',col2='#3f7a4a',bump=.22)
    P=[tube([(x+4.3,y+.7,z+.5),(x+3.5,y+.5,z+.62),(x+2.4,y+.25,z+1.15),(x+1.3,y,z+1.75),(x+.2,y,z+1.95),(x-.9,y,z+1.95),(x-1.7,y-.1,z+2.5),(x-2.15,y-.2,z+3.35),(x-2.5,y-.3,z+4.1),(x-2.95,y-.35,z+4.3)],[.03,.09,.26,.58,.86,.72,.42,.3,.24,.2],g,12), ball((x-3.0,y-.36,z+4.32),.3,g,(1.15,.85,.85)), ball((x-3.3,y-.37,z+4.22),.22,g,(1.25,.95,.7)), ball((x-3.0,y-.36,z+4.52),.13,g,(1.2,.9,.8))]
    for dx,dy,b in ((-.95,-.45,-1),(-.6,.45,-1),(1.0,-.5,1),(1.35,.4,1)):
        P.append(tube([(x+dx,y+dy,z+1.6),(x+dx+.12*b,y+dy*1.1,z+1.0),(x+dx-.04*b,y+dy*1.1,z+.45),(x+dx,y+dy*1.1,z+.06)],[.42,.33,.23,.27],g,8))
        P.append(ball((x+dx+.02*b,y+dy*.95,z+1.62),.5,g,(1.05,.8,1.25)))
        P.append(ball((x+dx-.08,y+dy*1.1,z+.08),.26,g,(1.15,1,.5)))
    body=merge(P,.055,10); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); be=body.evaluated_get(dg); inv=body.matrix_world.inverted()
    for dx,dy in ((-.95,-.45),(1.0,-.5)):
        for i in range(3): ball((x+dx-.3+.02*i,y+dy*1.1-.18+.13*i,z+.07),.07,mat('#e8dcb4',.4),(.8,1,.9),2)
    ex,ey,ez=x-3.13,y-.36-.235,z+4.42; ball((ex,ey,ez),.085,mat('#ffffff',.1,coat=1),(1,.6,1)); ball((ex-.012,ey-.034,ez),.055,mat('#2a1a0c',.05,coat=1),(1,.6,1.1)); ball((ex-.03,ey-.066,ez+.024),.016,mat('#ffffff',.2,emit=2),sub=2)
    ball((x-3.5,y-.5,z+4.3),.025,mat('#26371f',.8),sub=2); tube([(x-3.52,y-.42,z+4.14),(x-3.35,y-.575,z+4.12),(x-3.1,y-.6,z+4.17),(x-2.98,y-.58,z+4.24)],[.012]*4,mat('#2b3f22',.8))
    for i in range(18):
        t=i/17; cxx=x-1.5+4.7*t; yy=y-.02+.5*max(0,t-.35)
        ok,hit,nn,_=be.ray_cast(inv@Vector((cxx,yy,z+6)),(inv.to_3x3()@Vector((0,0,-1))).normalized())
        if ok:
            hit=body.matrix_world@hit; k=1-.55*t; o=cyl(hit+Vector((0,0,.1*k)),.13*k,.34*k,mat('#d98a3f',.5),0,12); o.rotation_euler=(0,.25,0)
    # planting
    jung=[(-10.2,-.6,2.6),(-9.3,.7,3.1),(-3.4,3.2,2.7),(-2.5,4.4,3.3),(1.0,4.2,3.0),(2.0,5.2,2.6),(9.4,.9,3.0),(10.4,-.2,2.5),(8.9,3.4,3.3),(-7.9,2.4,2.4)]
    palms(jung,H,'#3c8a30',seed=2)
    fm=mat('#4f9a35',.5,rand=.7); fr=frond(.62,16,.26,.7,.75,fm)
    for i in range(130):
        px=r.uniform(-11,11); py=r.choice([r.uniform(-3.3,-2.7),r.uniform(1,7),r.uniform(1,5)])
        if ((px-6.3)/3.7)**2+((py+1.5)/1.3)**2<1.1 or (abs(px)<1.6 and py<0): continue
        q=r.uniform(.5,1.15)*(.6 if py<0 else 1)
        for a in range(9): inst(fr,(px,py,H(px,py)),a*.698+r.random()*.3,q*r.uniform(.8,1.1),0,r.uniform(-.5,0))
    can=[rockmesh(mat(c,.9,nz=.45,ns=5,bump=1,bs=6,rand=.5),i+20,.4) for i,c in enumerate(('#2f6b2c','#417f33','#58903a'))]
    for i in range(420): py=r.uniform(8.5,34); px=r.uniform(-15-py*.4,15+py*.4); 
    r2=random.Random(12)
    for i in range(420):
        py=r2.uniform(8.5,34); px=r2.uniform(-14-py*.4,14+py*.4)
        if math.hypot(px-cx,(py-cy)*1.2)<4.6: continue
        inst(can[i%3],(px,py,H(px,py)+.35),r2.random()*6,(r2.uniform(.5,1.1),)*2+(r2.uniform(.6,1.5),))
    gm=[grassmesh(mat(c,.6,rand=.6),22,.2,.2,i) for i,c in enumerate(('#5f9c34','#7db142','#4b8a30'))]
    for i in range(5200):
        px=r.uniform(-11.4,11.4); py=F+.02+r.random()**1.5*10
        if ((px-6.3)/3.45)**2+((py+1.5)/1.12)**2<1 or (3.2<px<9.4 and py<-1.6 and r.random()<.93) or math.hypot(px,(py+1.3))<1.35 or (r.random()<.75 and -5.6<px<-1 and abs(py+1.3)<.5): continue
        inst(gm[i%3],(px,py,H(px,py)-.01),r.random()*6,r.uniform(.6,1.25))
    fl=[mat(c,.5) for c in ('#ff7a9c','#ffd84f','#f4f0ff')]
    for i in range(70):
        px=r.uniform(-11,11); py=r.choice([r.uniform(-3.4,-2.6),r.uniform(.5,3)]); 
        if ((px-6.3)/3.6)**2+((py+1.5)/1.2)**2<1: continue
        z0=H(px,py)+.2
        for a in range(5): ball((px+.035*math.cos(a*1.257),py-.01,z0+.035*math.sin(a*1.257)),.026,fl[i%3],(1,.6,1),1)
        ball((px,py-.03,z0),.02,mat('#ffb52e',.5),sub=1)
    for i in range(34): a=i/34*6.28; px,py=6.3+3.55*math.cos(a),-1.5+1.17*math.sin(a); inst(ROCK[i%5],(px,max(F+.15,py),H(px,py)+.02),r.random()*6,r.uniform(.08,.26))
    pt=mat('#7a5648',.7)
    for px,py,pz,q in ((-.6,8,5.3,.8),(1.3,10,5.8,.6)): mk([(px-q,py,pz+.32*q),(px-.3*q,py-.12,pz+.08*q),(px,py-.3*q,pz),(px+.3*q,py-.12,pz+.08*q),(px+q,py,pz+.36*q),(px,py+.25*q,pz),(px-.05*q,py-.62*q,pz+.1*q)],[(0,1,5),(1,2,5),(2,3,5),(3,4,5),(1,6,3,2)],pt,False)
    b=mat('#efe4c6',.6,bump=.3); fx=-5.6; zf=-1.15
    tube([(fx-1.2+.4*i,F-.05,zf+.16*math.sin(i*.75)) for i in range(9)],[.05,.06,.075,.08,.075,.06,.045,.03,.015],b)
    for i in range(20): t=i/19; ball((fx-1.2+3.1*t,F-.07,zf+.16*math.sin(t*8*.75)),.075*(1-.6*t),b,(.55,1,1.2),2)
    for i in range(9): t=i/8; tube([(fx-.7+1.3*t,F-.07,zf+.1*math.sin(1+t*2.4)),(fx-.82+1.3*t,F-.16,zf-.22),(fx-.62+1.3*t,F-.1,zf-.46+.1*abs(t-.5))],[.028,.026,.01],b)
    ball((fx-1.5,F-.06,zf+.02),.2,b,(1.5,.6,.85)); ball((fx-1.56,F-.18,zf+.07),.05,mat('#2a1d1a',1),sub=2)
    PZ[0]=H(0,-1.3); pad(PZ[0])
    def fur(S,q):
        for i in range(30): a=i/30*6.283; ball(S(.17*math.cos(a),.15*math.sin(a),.585-.02*(i%2)),.05*q,mat('#f0dcb8',1,bump=.8,bs=30),(1,1,.9),2)
        for i in range(9): a=i/9*6.283; ball(S(.18*math.cos(a),.18*math.sin(a),.34+.05*(i%3)),.03*q,mat('#4a2c18',.9),(1,1,1.2),2)
    def bone(S,q): fur(S,q); tube([S(-.14,-.07,1.12),S(.14,-.07,1.12)],[.022*q]*2,b); [ball(S(d*.15,-.07,1.12+e),.032*q,b,sub=2) for d in (-1,1) for e in (-.02,.025)]
    PEOPLE.extend([dict(skin='#e0a87c',hair='#6b3a1c',top='#d07a34',bottom='#8a5230',shoe='#5f3c24',bare=1,sleeveless=1,hs='messy',extra=fur),dict(skin='#a86c44',hair='#23160f',top='#b8883e',bottom='#8a5230',shoe='#5f3c24',bare=1,sleeveless=1,hs='bun',extra=bone),dict(skin='#f0bd94',hair='#c8642a',top='#a4552e',bottom='#8a5230',shoe='#5f3c24',bare=1,sleeveless=1,hs='messy',extra=fur),dict(skin='#7a4a30',hair='#1b120e',top='#d99a48',bottom='#8a5230',shoe='#5f3c24',bare=1,sleeveless=1,hs='long',extra=bone)])
def egypt():
    s=reset(('#f3d3a2',33,70,.85)); world('#cfe0ea',.65); light('SUN',(-11,-8,7.5),5,'#ffd092'); light('AREA',(9,6,6),400,'#ff9a66',7)
    def H(x,y):
        z=.06*fbm(x*.5,y*.5,2)
        if y>2: z+=.5*max(0,math.sin(x*.42+y*.25+1))*min(1,(y-2)/3)+(y-2)*.012
        d=((x+6.8)/3.7)**2+((y+1.55)/1.1)**2
        if d<1.5: z-=.42*max(0,1-d/1.5)**.7
        return z
    rocks('#b98d57'); slab(mat('#e0b268',.95,nz=.1,ns=1.2,kind='ripple',bump=.35),[('#d59b52',.45),('#b97b42',.5),('#96623a',.55),('#6d4630',.6),('#38221a',1.0)],H,46,2)
    mk([(-11.2,-3.0,-.1),(-2.6,-3.0,-.1),(-2.6,.3,-.1),(-11.2,.3,-.1)],[(0,1,2,3)],mat('#1f7f86',.04,bump=.08,bs=5))
    r=random.Random(3)
    def pyr(x,y,b,h,col,rot=.5):
        n=34; z0=H(x,y)-.3
        ms=mat(col,.9,brick=(.42,.14),bump=.4,bs=10)
        for i in range(n):
            w=b*(1-i/n)+.08; o=box((x,y,z0+h*(i+.5)/n),(w,w,h/n*1.0),ms if i<n-5 else mat('#f1dfb4',.6,nz=.05),.012,rot)
        cyl((x,y,z0+h+.12),b*3.2/n*.72,h*3.4/n,mat('#ffb52e',.35,.7),0,4,rot=(0,0,rot+.785),smooth=False)
    pyr(-5.6,9,7.6,5.3,'#d9a75c'); pyr(1.6,17,7.0,5.0,'#d2a05a',.62); pyr(-13.5,20,7,5.2,'#d2a05a',.4)
    st=mat('#e3bf84',.88,nz=.12,ns=3,bump=.5,bs=9); sb=mat('#d8b076',.9,brick=(.6,.26),bump=.4,bs=9); red=mat('#b8432f',.75,nz=.1); tl=mat('#1f8792',.7,nz=.1); gd=mat('#ffc94a',.22,1); blu=mat('#2a5fa8',.7)
    x,y=6.0,2.6; z=H(x,y)-.05
    for i in range(4): box((x,y-.1*i+.15,z+.05+.1*i),(6.6-.25*i,3.2-.25*i,.12),st,.02)
    z+=.42; box((x,y+.9,z+1.35),(5.7,.6,2.7),sb,.03)
    for d in (-1,1): # pylons
        px=x+d*2.75; k=8
        me=[(px-.55,y-.55,z),(px+.55,y-.55,z),(px+.55,y+.7,z),(px-.55,y+.7,z),(px-.42,y-.4,z+3.3),(px+.42,y-.4,z+3.3),(px+.42,y+.6,z+3.3),(px-.42,y+.6,z+3.3)]
        mk(me,[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)],sb,False); box((px,y+.1,z+3.4),(1.05,1.2,.2),st,.05); box((px,y+.1,z+3.26),(.95,1.1,.08),tl,.01)
        for q in range(5): # painted reliefs
            zz=z+.6+q*.5; yy=y-.55+.15*(zz-z)/3.3-.012; 
            for c in range(3): 
                xx=px-.27+c*.27; k=(q*3+c+(d>0))%5; m_=[red,tl,blu,gd,red][k]
                if k%2: ball((xx,yy,zz),.085,m_,(1,.18,1),2)
                else: box((xx,yy,zz),(.13,.03,.2),m_,.01)
        cyl((px+d*-.05,y-.68,z+2.2),.03,4.2,mat('#7a4a2a',.8),.02,10); mk([(px,y-.68,z+4.25),(px+.75,y-.6,z+4.1),(px+.7,y-.75,z+3.9),(px,y-.68,z+3.85)],[(0,1,2,3)],red if d<0 else tl,False)
    for i in range(4):
        cx=x-1.5+i*1.0; cyl((cx,y-.35,z+.08),.34,.16,st,bevel=.03,v=40); cyl((cx,y-.35,z+1.15),.25,2.1,st,.215,40)
        for q,m_ in enumerate((tl,red,gd,blu,red,tl)): cyl((cx,y-.35,z+.34+q*.3),.258-.006*q,.07,m_,v=40)
        cyl((cx,y-.35,z+2.32),.2,.34,tl,.37,40); 
        for a in range(12): aa=a/12*6.283; tube([(cx+.2*math.cos(aa),y-.35+.2*math.sin(aa),z+2.15),(cx+.37*math.cos(aa),y-.35+.37*math.sin(aa),z+2.48)],[.028,.045],gd if a%2 else red)
        box((cx,y-.35,z+2.56),(.5,.5,.14),st,.02)
    box((x,y-.2,z+2.8),(4.4,1.2,.34),sb,.03); box((x,y-.25,z+3.03),(4.6,1.35,.14),st,.04)
    for i in range(22): box((x-2.05+i*.195,y-.815,z+2.8),(.09,.03,.24),[red,tl,gd,blu][i%4],.008)
    ball((x,y-.9,z+3.1),.2,gd,(1,.4,1)); 
    for d in (-1,1):
        for q in range(6): box((x+d*(.3+.13*q),y-.88,z+3.12-.015*q),(.12,.05,.2-.022*q),[tl,blu,red][q%3],.01)
    for d in (-1,1): # seated statues
        sx=x+d*.0+d*1.0; sy=y-1.45; sz=z-.34; m_=mat('#cfa46a',.8,nz=.12,bump=.4)
        box((sx,sy+.1,sz+.25),(.6,.6,.5),m_,.04); box((sx,sy-.2,sz+.3),(.44,.35,.55),m_,.08); ball((sx,sy+.12,sz+.78),.27,m_,(1,.7,1.1)); ball((sx,sy+.05,sz+1.2),.18,m_); ball((sx,sy+.1,sz+1.22),.23,tl,(1.1,.8,1)); ball((sx,sy-.05,sz+1.18),.16,m_)
        for e in (-1,1): box((sx+e*.17,sy+.02,sz+1.02),(.1,.14,.3),gd,.03)
    for ox in (2.35,9.75):
        oy=.7; oz=H(ox,oy); cyl((ox,oy,oz+1.75),.36,3.5,mat('#cf9d62',.7,nz=.12,bump=.3),.21,4,rot=(0,0,.785),smooth=False); cyl((ox,oy,oz+3.66),.215,.36,gd,0,4,rot=(0,0,.785),smooth=False); box((ox,oy,oz+.1),(.95,.95,.34),st,.03)
        for q in range(7): box((ox,oy-.262+.014*q,oz+.62+q*.38),(.16,.025,.17),[tl,red,blu][q%3],.01) if q%2 else ball((ox,oy-.262+.014*q,oz+.62+q*.38),.085,[tl,red,blu][q%3],(1,.25,1),2)
    palms([(-10.4,.9,2.9),(-9.5,1.5,3.4),(-3.4,1.2,2.7),(-2.7,2.1,3.2),(-8.0,3.2,2.6),(3.3,4.6,3.0),(10.9,2.2,3.0)],H,'#5c9a38','#8a6540',seed=4)
    # reeds
    gm=[grassmesh(mat(c,.6,rand=.6),16,.42,.14,i) for i,c in enumerate(('#6f9c3c','#8aa94a'))]
    for i in range(260):
        a=r.random()*6.283; k=r.uniform(.98,1.18); px,py=-6.8+3.7*k*math.cos(a),-1.55+1.1*k*math.sin(a)
        if py<F+.1 or (-5.4<px<-1 and -2.0<py<-.7): continue
        inst(gm[i%2],(px,py,H(px,py)-.03),r.random()*6,r.uniform(.5,1.15))
    # boat
    bx,by=-7.4,-1.35; wd=mat('#8a552f',.7,nz=.25,ns=5,bump=.4)
    v=[];f=[];n=24
    for i in range(n+1):
        t=i/n*2-1; w=.34*(1-abs(t)**2.4)+.01; zz=-.12+.52*abs(t)**3
        for q in range(7): a=math.pi*q/6; v.append((bx+1.35*t,by-w*math.cos(a),zz+.22-.24*math.sin(a)))
    for i in range(n):
        for q in range(6): k=i*7+q; f.append((k,k+1,k+8,k+7))
    o=mk(v,f,wd); o.modifiers.new('s','SOLIDIFY').thickness=.04
    cyl((bx-.05,by,1.15),.03,2.1,wd,.02,10); tube([(bx-.95,by-.04,.72),(bx+.95,by-.04,2.35)],[.022]*2,wd)
    v=[];f=[];n=14
    for i in range(n+1):
        for j in range(n+1):
            u,w=i/n,j/n; A=Vector((bx-.95,by-.05,.72)); C=Vector((bx+.95,by-.05,2.35)); D=Vector((bx+.75,by-.05,.5)); p=A+(C-A)*u+(D-C)*w*u; v.append((p.x,p.y-.28*math.sin(math.pi*u)*math.sin(math.pi*w),p.z))
    for i in range(n):
        for j in range(n): k=i*(n+1)+j; f.append((k,k+1,k+n+2,k+n+1))
    mk(v,f,mat('#f6e9cc',.85,nz=.05,bump=.2,bs=40,subs=.2))
    for i,(px,py,q) in enumerate([(2.6,-1.9,1.2),(3.15,-2.25,.9),(3.55,-1.75,1.4),(-1.9,.3,1.1)]):
        c=['#b5562f','#1f8792','#c98a3a','#a8432f'][i]; zz=H(px,py); m_=mat(c,.45,nz=.12,coat=.3)
        tube([(px,py,zz),(px,py,zz+.12*q),(px,py,zz+.27*q),(px,py,zz+.4*q),(px,py,zz+.47*q)],[.09*q,.17*q,.17*q,.07*q,.1*q],m_); torus((px,py,zz+.24*q),.165*q,.015,gd)
    for i in range(60): px=r.uniform(-11,11); py=r.choice([r.uniform(-3.4,-2.5),r.uniform(0,4)]); inst(ROCK[i%5],(px,py,H(px,py)),r.random()*6,r.uniform(.03,.17))
    # tomb
    dk=mat('#1d120e',1); box((6.6,F-.0,-1.35),(3.3,.5,1.15),dk,.02); 
    for d in (-1,1): box((6.6+d*1.7,F-.12,-1.35),(.16,.35,1.25),sb,.02)
    box((6.6,F-.12,-.72),(3.6,.35,.14),sb,.02); box((6.6,F-.12,-1.96),(3.6,.35,.12),sb,.02)
    ball((6.2,F-.32,-1.6),.24,gd,(3.0,.7,.9)); ball((5.5,F-.36,-1.52),.2,gd,(.95,.8,1.05)); 
    for i in range(6): torus((5.8+.2*i,F-.32,-1.6),.21-.012*i,.022,blu if i%2 else tl,(0,1.57,0))
    for i in range(22): cyl((7.35+.6*r.random(),F-.3-.1*r.random(),-1.85+.18*r.random()*r.random()),.06,.02,gd,v=16,rot=(r.random(),r.random(),0))
    for q in (7.3,7.6,7.95): tube([(q,F-.2,-1.88),(q,F-.2,-1.7),(q,F-.2,-1.52),(q,F-.2,-1.45)],[.06,.11,.05,.07],gd)
    light('POINT',(6.9,F-.7,-1.0),26,'#ffb04a',.3)
    PZ[0]=H(0,-1.3); pad(PZ[0])
    def collar(S,q):
        for k,m_ in enumerate((gd,tl,red)): torus(S(0,-.01,.6-.022*k),(.125+.028*k)*q,.017*q,m_)
        torus(S(0,0,.37),.185*q,.022*q,gd)
    def band(S,q): collar(S,q); torus(S(0,.01,.95),.222*q,.02*q,gd); ball(S(0,-.215,.97),.035*q,red,(1,.6,1.2),2)
    def nemes(S,q):
        collar(S,q); ball(S(0,.04,.9),.25*q,blu,(1.04,.95,.92),4)
        for d in (-1,1):
            for k in range(6): box(S(d*(.215+.006*k),-.03,.86-.055*k),(.09*q,.13*q,.052*q),gd if k%2 else blu,.012)
        torus(S(0,.02,.96),.236*q,.02*q,gd); tube([S(0,-.22,.97),S(0,-.26,1.05),S(0,-.24,1.1)],[.022*q]*3,gd)
    li='#f6efdc'
    PEOPLE.extend([dict(skin='#a86a40',hair='#17110f',top=li,bottom=li,shoe='#b98a4a',bare=1,sleeveless=1,hs='none',extra=nemes),dict(skin='#8a5230',hair='#17110f',top=li,bottom=li,shoe='#b98a4a',bare=1,sleeveless=1,hs='long',extra=band),dict(skin='#b87848',hair='#1d1512',top='#e9dcc0',bottom=li,shoe='#b98a4a',bare=1,sleeveless=1,hs='short',extra=collar),dict(skin='#6e4028',hair='#120d0c',top=li,bottom=li,shoe='#b98a4a',bare=1,sleeveless=1,hs='long',extra=band)])
NE=['#ff2f92','#22c8ff','#ffb21f','#8a4dff','#22f0b0']
def cyberpunk():
    s=reset(('#5a2a86',33,72,.8)); world('#2b2060',.7); light('SUN',(-8,-10,12),.5,'#90a0ff'); light('AREA',(-9,-7,6),420,'#ff3fa0',4); light('AREA',(9,-7,6),420,'#2fc8ff',4); light('AREA',(0,-9,5),160,'#ffd9b0',4)
    H=lambda x,y:0; rocks('#3a3d58'); r=random.Random(11)
    slab(mat('#1b1d2e',.2,.0,kind='wet',bump=.12,bs=30),[('#3c3f5e',.3),('#2a2d48',.55),('#222440',.6),('#191a30',.6),('#0e0c1f',1.0)],H,60,3)
    wm=[mat(c,.5,emit=e) for c,e in (('#ffc98a',1.8),('#ffb060',2.6),('#8fd4ff',1.8),('#ff9ad0',1.6),('#fff0d8',2.2))]; dkw=mat('#141830',.1,.3)
    bx=[mat(c,.6,.2,nz=.2,ns=2,bump=.3) for c in ('#2c3052','#34305a','#26384f','#3a2c50')]; mt=mat('#4b5070',.4,.8,bump=.2)
    wmesh=[]
    for m_ in wm+[dkw]: o=box((0,0,0),(1,1,1),m_,0); wmesh.append(o.data); bpy.data.objects.remove(o)
    def tower(x,y,w,h,det=True):
        d=1.8; b=r.choice(bx); yf=y-d/2; box((x,y,h/2),(w,d,h),b,.03); nx=max(3,int(w/.2)); nz=int(h/.27)
        for k in range(2,nz):
            if det and k%4==0: box((x,yf-.03,k*.27-.135),(w+.06,.1,.035),mt,.006)
            for i in range(nx):
                on=r.random()<(.42 if det else .3); me=wmesh[r.choice([0,0,1,1,2,3,4]) if on else 5]; inst(me,(x-w/2+w*(i+.5)/nx,yf-.005,k*.27),0,(w/nx*.62,.02,.15))
        if det:
            c=r.choice(NE); sx=r.choice((-1,1)); box((x+sx*(w/2-.02),yf-.03,h/2),(.03,.03,h*.94),mat(c,.5,emit=5),0)
            for i in range(int(h*2.2)): inst(acm,(x+r.uniform(-.4,.4)*w,yf-.09,r.uniform(1.3,h-.3)),0,1)
            for i in range(3): px=x+r.uniform(-.45,.45)*w; tube([(px,yf-.04,h),(px,yf-.04,h*r.uniform(.3,.7))],[.018]*2,mt)
        box((x,y,h+.12),(w*.7,d*.7,.28),b,.02); box((x-.15*w,y-.3,h+.36),(w*.25,.4,.25),mt,.02); cyl((x+w*.25,y,h+.6),.015,1.1,mt,v=8); ball((x+w*.25,y,h+1.16),.04,mat('#ff2030',.5,emit=10),sub=2)
        if r.random()<.6: cyl((x-w*.2,y,h+.55),.18,.4,mt,v=20); cyl((x-w*.2,y,h+.8),.2,.12,mt,0,20)
    o=box((0,0,0),(.2,.14,.14),mat('#8a90ac',.5,.5),.015); acm=o.data; bpy.data.objects.remove(o)
    for x in range(-22,23,2): # skyline
        tower(x+r.uniform(-.4,.4),22+r.uniform(-3,5),r.uniform(1.4,2.2),r.uniform(4.4,7.2),False)
    for x in range(-15,16,2): tower(x+r.uniform(-.3,.3),12+r.uniform(-1.5,1.5),r.uniform(1.4,2),r.uniform(3.2,5.4),False)
    for x,w,h in [(-10.6,1.9,4.4),(-8.5,1.7,3.3),(-6.3,1.9,5.0),(-3.9,1.7,3.6),(-1.9,1.6,4.4),(2.2,1.7,4.7),(4.2,1.7,3.4),(6.4,1.9,5.1),(8.6,1.7,3.6),(10.8,1.9,4.6)]: tower(x,4.6+r.uniform(-.3,.3),w,h)
    def sign(x,y,z,w,h,c,c2):
        box((x,y,z),(w+.12,.12,h+.12),mat('#15162a',.4,.5),.02); E=mat(c,.5,emit=6); E2=mat(c2,.5,emit=4)
        P=[(x-w/2,y-.09,z-h/2),(x+w/2,y-.09,z-h/2),(x+w/2,y-.09,z+h/2),(x-w/2,y-.09,z+h/2)]
        for a,b in zip(P,P[1:]+P[:1]): tube([a,b],[.018]*2,E)
        if h>w:
            for i in range(int(h/.36)): # glyph-like strokes, not real writing
                zz=z+h/2-.25-i*.36
                for q in range(3): 
                    if r.random()<.8: tube([(x-w*.27,y-.09,zz+.1-.1*q),(x+w*.27*r.choice([1,.4]),y-.09,zz+.1-.1*q)],[.014]*2,E2)
                tube([(x+w*r.choice([-.2,0,.2]),y-.09,zz+.12),(x+w*r.choice([-.2,0,.2]),y-.09,zz-.12)],[.014]*2,E2)
        else:
            torus((x-w*.28,y-.09,z),min(w,h)*.28,.018,E2,(1.57,0,0)); tube([(x-w*.28,y-.09,z),(x-w*.28,y-.09,z+h*.2)],[.015]*2,E2)
            for q in range(3): tube([(x,y-.09,z+h*.22-q*h*.22),(x+w*r.uniform(.2,.4),y-.09,z+h*.22-q*h*.22)],[.016]*2,E2)
    for a in [(-8.6,3.4,2.5,.6,1.6,NE[0],NE[1]),(-6.2,3.3,3.9,1.3,.8,NE[1],NE[2]),(-3.7,3.4,2.4,1.1,.7,NE[2],NE[0]),(2.3,3.4,3.3,.6,1.7,NE[4],NE[0]),(4.3,3.4,2.4,1.2,.75,NE[0],NE[1]),(6.6,3.3,3.7,.65,1.8,NE[2],NE[3]),(8.7,3.4,2.5,1.2,.8,NE[1],NE[4]),(-1.8,3.4,3.2,.6,1.5,NE[3],NE[2])]: sign(*a)
    def stall(x,c,c2,kind):
        y=1.6; wood=mat('#4a3040',.7,nz=.2,bump=.3); box((x,y+.5,.75),(2.3,.12,1.5),wood,.02); box((x,y-.35,.38),(2.2,.35,.76),mat('#39304e',.6,nz=.15),.03); box((x,y-.4,.79),(2.35,.5,.07),mat('#b98a5a',.5),.02)
        for d in (-1,1): cyl((x+d*1.08,y-.5,.85),.035,1.7,mt,v=10)
        for i in range(10): 
            xx=x-1.1+.245*i; o=box((xx,y-.3,1.66),(.24,1.05,.03),mat(c if i%2 else c2,.7),.01); o.rotation_euler[0]=-.35*-1
            ball((xx,y-.8,1.47),.12,mat(c if i%2 else c2,.7),(1,.3,.7),2)
        tube([(x-1.1,y-.55,.5),(x+1.1,y-.55,.5)],[.02]*2,mat(c,.5,emit=5))
        for i in range(5): lx=x-.85+.43*i; ball((lx,y-.62,1.32),.1,mat(['#ff7a3a','#ffc04a'][i%2],.5,emit=3),(1,1,1.15)); cyl((lx,y-.62,1.44),.035,.03,mt,v=10)
        for i in range(12):
            xx=x-.95+.17*i; q=r.choice(['#ff6a4a','#ffd24a','#7ae06a','#ff9ac0','#7ad0ff']); ball((xx,y-.45+.12*(i%2),.88),.07,mat(q,.4),sub=2) if kind else cyl((xx,y-.45,.93),.045,.2,mat(q,.2,emit=.4),.03,12)
        for q in range(2): box((x,y+.4,1.0+.3*q),(2,.18,.03),wood,.005); [box((x-.9+.2*i,y+.36,1.08+.3*q),(.12,.12,.14),mat(r.choice(NE+['#f4e4c0']),.5,emit=.35),.015) for i in range(10)]
        light('POINT',(x,y-.6,1.25),22,'#ffb070',.2)
    stall(-7.6,'#e0357c','#f4d8e4',1); stall(3.9,'#1f9fc8','#e4f4f8',0); stall(7.6,'#e8982a','#fff0d0',1)
    # vending machines, lamps, planters
    for x,c in ((-5.7,NE[1]),(5.7,NE[0]),(-10.1,NE[4])): box((x,2.0,.75),(.7,.5,1.5),mat('#2b2f4c',.35,.5),.04); box((x-.07,1.73,.9),(.45,.03,.95),mat(c,.4,emit=2.2),.01); [box((x-.2+.13*i,1.7,.6+.2*j),(.07,.04,.13),mat(r.choice(['#ffffff','#ffd24a','#ff5a5a','#2a2f4c']),.4,emit=.8),.01) for i in range(3) for j in range(4)]
    for x in (-4.6,1.9,9.8,-9.0):
        y=.4; tube([(x,y,0),(x,y,2.3),(x+.1,y-.1,2.6),(x+.55,y-.3,2.7)],[.05,.035,.03,.03],mt); ball((x+.6,y-.32,2.64),.1,mat('#ffd9a0',.5,emit=9),(1.6,1,.5)); light('POINT',(x+.6,y-.4,2.4),30,'#ffc890',.1)
    for y,z,a in ((2.8,3.2,(-10,-2)),(2.6,3.0,(1.2,10)),(2.7,3.9,(-6,6))): 
        n=16; tube([(a[0]+(a[1]-a[0])*i/n,y,z-.45*math.sin(math.pi*i/n)) for i in range(n+1)],[.012]*(n+1),mat('#101018',.8))
        for i in range(1,n): ball((a[0]+(a[1]-a[0])*i/n,y,z-.45*math.sin(math.pi*i/n)-.06),.045,mat(NE[i%5],.5,emit=5),sub=2)
    for x in range(-11,12,2): box((x,-2.75,.012),(1.1,.07,.012),mat('#38d0ff',.5,emit=3),0)
    for i in range(24): box((-11.5+i,-3.3,.05),(.96,.36,.12),mat('#4a4e6e',.6,.2,bump=.3),.02)
    def car(x,y,z,c,q=1):
        P=[tube([(x-.75*q,y,z),(x-.4*q,y,z+.03*q),(x+.3*q,y,z+.03*q),(x+.8*q,y,z-.03*q)],[.15*q,.23*q,.22*q,.1*q],mat(c,.18,.6,coat=1),10)]; P[0].scale=(1,1,1)
        ball((x+.02*q,y,z+.17*q),.24*q,mat('#0d1830',.04,.6,coat=1),(1.5,.85,.75)); 
        for d in (-1,1): ball((x+d*.45*q,y-.18*q,z-.17*q),.13*q,mat('#22263c',.4,.8),(1.2,.7,.6)); ball((x+d*.45*q,y-.18*q,z-.24*q),.1*q,mat('#7af0ff',.5,emit=10),(1.2,.7,.25))
        ball((x+.84*q,y-.06,z),.05*q,mat('#fff2d0',.5,emit=14),sub=2); box((x-.88*q,y-.05,z+.03),(.03,.26*q,.06*q),mat('#ff2040',.5,emit=9),.01); tube([(x-.6*q,y-.2*q,z+.02),(x+.5*q,y-.2*q,z+.02)],[.012]*2,mat(c,.5,emit=4))
    car(-2.6,1.4,3.5,'#ff3f9a',.95); car(8.6,.6,4.3,'#ffa52a',.9); car(1.0,8,5.6,'#30b8ff',.9); car(-9.6,1.5,4.5,'#30d8b0',.75)
    # tunnel with a train under the street
    box((4.6,F+.15,-1.3),(9.0,.5,1.1),mat('#0c0d1c',.9),.02)
    for i in range(10): box((.2+i*.98,F-.1,-1.3),(.09,.3,1.15),mt,.01)
    tube([(.2,F-.2,-.72),(9,F-.2,-.72)],[.03]*2,mat(NE[0],.5,emit=6)); box((4.6,F-.05,-1.9),(9,.4,.1),mt,.01)
    for i in range(3): 
        x=2.0+i*2.05; box((x,F-.05,-1.36),(1.95,.4,.74),mat('#d8dcec',.25,.5,coat=1),.09); box((x,F-.262,-1.55),(1.9,.02,.07),mat(NE[1],.5,emit=4),0)
        for k in range(5): box((x-.72+.36*k,F-.26,-1.26),(.25,.02,.26),mat('#ffdca0',.4,emit=2.4),.01)
    for z,c in ((-.8,NE[1]),(-1.5,NE[0])): tube([(-11.4,F-.12,z),(-.7,F-.12,z)],[.1]*2,mat('#5b6088',.3,.85)); tube([(-11.4,F-.235,z),(-.7,F-.235,z)],[.018]*2,mat(c,.5,emit=6)); [torus((-11+1.6*i,F-.12,z),.115,.032,mat('#7d83ac',.3,.9),(0,1.57,0)) for i in range(7)]
    light('AREA',(-5,-7,-1.2),120,'#ff3fa0',5,(-5,-3.5,-1)); light('AREA',(5,-7,-1.2),120,'#2fd8ff',5,(5,-3.5,-1))
    PZ[0]=.02; pad(.02)
    def gear(c,c2,vis=True):
        def f(S,q):
            E=mat(c,.5,emit=3.5)
            for d in (-1,1): tube([S(d*.05,-.17,.6),S(d*.06,-.2,.42),S(d*.06,-.2,.28)],[.01*q]*3,E); tube([S(d*.15,-.02,.62),S(d*.225,-.04,.45),S(d*.23,-.09,.35)],[.012*q]*3,E)
            torus(S(0,0,.63),.11*q,.035*q,mat(c2,.5))
            if vis: tube([S(-.21,-.09,.86),S(-.12,-.215,.86),S(.12,-.215,.86),S(.21,-.09,.86)],[.05*q]*4,mat(c,.1,emit=1.3,coat=1))
            else:
                for d in (-1,1): ball(S(d*.24,0,.87),.075*q,mat(c,.3,emit=2),(.6,1,1)); 
                tube([S(-.24,.02,.93),S(-.15,.02,1.1),S(.15,.02,1.1),S(.24,.02,.93)],[.022*q]*4,mat('#e8ecff',.3))
        return f
    PEOPLE.extend([dict(skin='#e2ad8a',hair='#22c8ff',top='#3a2a6a',bottom='#20223c',shoe='#e8ecff',hs='short',extra=gear(NE[0],'#ff2f92')),dict(skin='#8a5436',hair='#ff2f92',top='#b02a68',bottom='#1f2138',shoe='#ffb21f',hs='bun',extra=gear(NE[1],'#20223c',False)),dict(skin='#f0c4a0',hair='#ffb21f',top='#1f4f7c',bottom='#262844',shoe='#ff2f92',hs='messy',extra=gear(NE[4],'#122038')),dict(skin='#6a4030',hair='#a070ff',top='#46307c',bottom='#1b1d34',shoe='#22c8ff',hs='long',extra=gear(NE[2],'#20223c',False))])
def capsule():
    s=reset(); s.cycles.film_transparent_glass=True; s.cycles.max_bounces=10; world('#b9cce0',.9)
    light('AREA',(-4,-6,6),480,'#ffe6c0',2.5); light('AREA',(5,-3,3),260,'#7ad8ff',2); light('AREA',(2,5,5),500,'#c090ff',3); light('AREA',(-5,-1,1),120,'#ff9a5a',1.5)
    br=mat('#d29a3e',.2,1,bump=.06,bs=30); cp=mat('#b5603a',.25,1,bump=.08,bs=20); dk=mat('#333849',.3,.9,bump=.1); en=mat('#4af0dc',.4,emit=6); gl=mat('#eafcff',.02,glass=1)
    cyl((0,0,.3),.66,.32,dk,.82,64,.03); cyl((0,0,.52),.88,.16,br,v=64,bevel=.05); torus((0,0,.43),.88,.04,en); torus((0,0,.62),.8,.04,cp)
    for i in range(28): a=i/28*6.283; ball((.885*math.cos(a),.885*math.sin(a),.54),.028,cp,sub=2)
    o=cyl((0,0,1.36),.72,1.56,gl,v=96); 
    for zz,R,q in ((2.14,.75,.07),(1.36,.735,.022),(.66,.75,.05)): torus((0,0,zz),R,q,br)
    ball((0,0,2.17),.75,br,(1,1,.66),5)
    for i in range(12): a=i/12*6.283; tube([(.76*math.cos(a)*math.cos(e),.76*math.sin(a)*math.cos(e),2.17+.503*math.sin(e)) for e in (0,.35,.7,1.05,1.35)],[.02]*5,cp)
    for i in range(12): a=(i+.5)/12*6.283; ball((.735*math.cos(a)*.93,.735*math.sin(a)*.93,2.35),.06,en,(1,1,1),2)
    cyl((0,0,2.72),.2,.16,cp,.14,32,.02); cyl((0,0,2.86),.09,.2,dk,.07,24); torus((0,0,2.8),.17,.025,br); ball((0,0,3.04),.15,en); 
    for a in range(4): aa=a*1.571+.4; tube([(.1*math.cos(aa),.1*math.sin(aa),2.86),(.21*math.cos(aa),.21*math.sin(aa),3.02),(.06*math.cos(aa),.06*math.sin(aa),3.22)],[.018]*3,br)
    for i in range(8): a=i/8*6.283+.39; cyl((.745*math.cos(a),.745*math.sin(a),1.38),.034,1.5,br,v=16); [ball((.76*math.cos(a),.76*math.sin(a),zz),.05,cp,sub=2) for zz in (.72,2.05)]
    cyl((0,0,1.36),.055,1.5,mat('#7af4ff',.4,emit=4)); [torus((0,0,.85+.17*i),.12+.05*math.sin(i*1.05),.018,br) for i in range(7)]
    vel=mat('#a02438',.7,bump=.3,bs=30)
    for d in (-1,1): box((d*.36,.1,.86),(.32,.36,.14),vel,.06); box((d*.38,.28,1.12),(.32,.1,.46),vel,.05); box((d*.36,.1,.75),(.36,.4,.05),br,.01)
    for i in range(4): # legs
        a=i*1.571+.785; c,q=math.cos(a),math.sin(a); tube([(.6*c,.6*q,.36),(.92*c,.92*q,.4),(1.08*c,1.08*q,.2),(1.12*c,1.12*q,.02)],[.06,.075,.05,.04],br); ball((1.12*c,1.12*q,.03),.11,dk,(1,1,.4)); ball((.95*c,.95*q,.38),.09,cp)
    for t,R in ((.42,1.26),(-.42,1.2)):
        torus((0,0,1.5),R,.04,br,(1.571+t*.35,t,0)); M=Matrix.Rotation(t,4,'Y')@Matrix.Rotation(1.571+t*.35,4,'X')
        for i in range(24): a=i/24*6.283; p=(M@Vector((R*math.cos(a),R*math.sin(a),0)))+Vector((0,0,1.5)); ball(p,.06 if i%6==0 else .02,en if i%6==0 else cp,sub=2)
    # clock on the front, gears either side
    y=-.86; cyl((0,y,.92),.2,.08,br,v=48,rot=(1.571,0,0),bevel=.015); cyl((0,y-.045,.92),.165,.02,mat('#fbf4e0',.4),v=48,rot=(1.571,0,0))
    for i in range(12): a=i/12*6.283; box((.135*math.sin(a),y-.06,.92+.135*math.cos(a)),(.012,.01,.03 if i%3 else .045),dk,0).rotation_euler[1]=a
    tube([(0,y-.065,.92),(.05,y-.065,1.0)],[.011]*2,dk); tube([(0,y-.07,.92),(-.095,y-.07,.95)],[.008]*2,dk); ball((0,y-.07,.92),.018,cp,sub=2)
    for d in (-1,1):
        gx=d*.33; R=.12; gy=y+.09
        cyl((gx,gy,.8),R,.05,cp,v=32,rot=(1.571,0,0)); cyl((gx,gy-.03,.8),.04,.05,br,v=16,rot=(1.571,0,0)); [setattr(box((gx+(R+.015)*math.sin(a),gy,.8+(R+.015)*math.cos(a)),(.035,.05,.05),cp,.006),'rotation_euler',(0,a,0)) for a in [i/12*6.283 for i in range(12)]]
if __name__=='__main__':
    n=sys.argv[1]; hi=sys.argv[2]=='hi'; what=sys.argv[3] if len(sys.argv)>3 else 'all'; t0=time.time(); globals()[n](); print('B',n,round(time.time()-t0),flush=True)
    sc=bpy.context.scene
    if n=='capsule': cam(p=(0,-14,2.9),t=(0,0,1.6),width=3.5); render('o2/capsule.png',*((640,740) if hi else (320,370)),128 if hi else 32)
    else:
        cam(); bpy.context.view_layer.update(); v=world_to_camera_view(sc,sc.camera,Vector((0,-1.3,PZ[0]+.2))); json.dump({'padx':v.x,'pady':1-v.y},open(f'o2/{n}.json','w'))
        if what!='people': render(f'o2/{n}.png',*((1920,883) if hi else (800,368)),72 if hi else 16)
        print('R',n,round(time.time()-t0),flush=True)
        for o in list(bpy.data.objects):
            if o.type in('MESH','CURVE') or (o.type=='LIGHT' and o.data.type=='POINT'): bpy.data.objects.remove(o)
        for i,d in enumerate(PEOPLE): person(-1.8+1.2*i,d)
        if n=='cyberpunk': light('AREA',(0,-6,4),220,'#d8c8ff',4)
        cam(t=(0,0,.72),width=4.8); render(f'o2/{n}-people.png',*((960,360) if hi else (480,180)),64 if hi else 16)
    print('T',n,round(time.time()-t0),flush=True)
