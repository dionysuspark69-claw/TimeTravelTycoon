"""Renaissance, Industrial Revolution and Wild West scenes.  python scenes3.py <era> lo|hi"""
import sys
from scenes2 import *
import scenes2, scenes
def finish(H): PZ[0]=H(0,-1.3); pad(PZ[0])
def smoke(x,y,z,n,rise,drift,cols,size=.3,seed=1):
    r=random.Random(seed); me=[rockmesh(mat(c,1,nz=.1,ns=2),i+90,.35) for i,c in enumerate(cols)]
    for i in range(n):
        t=(i/n)**.85; q=size*(.45+2.1*t); inst(me[min(len(me)-1,int(t*len(me)))],(x+drift*t**1.4+q*.6*r.uniform(-1,1),y+q*r.uniform(-.5,.5),z+rise*t+q*.4*r.uniform(-1,1)),r.random()*6,q*r.uniform(.6,1),r.random()*6)
def track(x0,x1,y,H):
    wd=mat('#5f4634',.9,nz=.3,bump=.7); st=mat('#9aa0a8',.3,.9); x=x0
    while x<x1: box((x,y,H(x,y)+.05),(.2,1.5,.1),wd,.015); x+=.48
    for d in (-.5,.5): tube([(x0+(x1-x0)*i/40,y+d,H(x0+(x1-x0)*i/40,y+d)+.15) for i in range(41)],[.045]*41,st)
def crate(x,y,z,s,rz=0,col='#a8794a'):
    m=mat(col,.85,nz=.25,ns=5,bump=.5); d=mat('#7d5532',.85,nz=.2,bump=.4); o=box((x,y,z+s/2),(s,s,s),m,.02,rz); c,q=math.cos(rz),math.sin(rz)
    for a in (-1,1):
        for b in (-1,1): box((x+(a*c-b*q)*s*.46,y+(a*q+b*c)*s*.46,z+s/2),(s*.13,s*.13,s*1.03),d,.01,rz)
    for h in (.07,.93):
        for a in (-1,1): box((x-a*q*s*.47,y+a*c*s*.47,z+s*h),(s,s*.1,s*.12),d,.01,rz); box((x+a*c*s*.47,y+a*q*s*.47,z+s*h),(s*.1,s,s*.12),d,.01,rz)
def barrel(x,y,z,h,col='#8f6238'):
    m=mat(col,.8,nz=.3,ns=6,bump=.4); tube([(x,y,z+h*t) for t in (0,.15,.5,.85,1)],[h*.33,.37*h,.42*h,.37*h,.33*h],m)
    for t in (.16,.38,.64,.86): torus((x,y,z+h*t),h*(.385+.03*(1-abs(t-.5)*2)),.016,mat('#4c4c55',.4,.9))
def renaissance():
    s=reset(('#f1e2c4',36,80,.75)); world('#c2dcee',.75); light('SUN',(-10,-9,8.5),4.7,'#ffdfae'); light('AREA',(9,6,6),400,'#ffb585',7)
    def H(x,y):
        z=0
        if y>5: z+=(y-5)*.05*(1+.9*math.sin(x*.24+2.2)+.5*fbm(x*.2,y*.2,6))
        return z
    rocks('#b5a58d'); slab(mat('#cf9f78',.75,brick=(.7,.7),nz=.1,ns=2,bump=.2,bs=14),[('#b98a5e',.45),('#9a6d4a',.5),('#7a5040',.55),('#573a35',.6),('#30211f',1.0)],H,46,14)
    mk([(-11.5,-2.75,.012),(11.5,-2.75,.012),(11.5,-2.6,.012),(-11.5,-2.6,.012)],[(0,1,2,3)],mat('#f0e2c8',.6)); mk([(-11.5,-.1,.012),(11.5,-.1,.012),(11.5,.05,.012),(-11.5,.05,.012)],[(0,1,2,3)],mat('#f0e2c8',.6))
    grid(-34,34,5.2,46,150,70,lambda x,y:H(x,y)+.03,mat('#8fa850',.95,col2='#c2b05c',ns=.35,bump=.5))
    put('duomo',(-5.3,11,H(-5.3,11)-.1),h=5.8,rz=.08); put('palazzo',(6.6,4.2,0),h=4.6,rz=-.18); put('palazzo',(-10.9,4.6,0),h=4.2,rz=.35)
    put('fountain',(9.0,-.5,0),h=2.1); put('mstall',(-9.0,.2,0),h=2.2,rz=.25); put('flyer',(3.0,7,3.75),L=3.4,rz=.35,ry=-.1)
    cypress([(-1.5,4.4,3.7),(-.6,5.6,4.2),(2.4,5.0,3.6),(3.2,6.4,4.2),(10.6,5.0,4.3),(-8.2,5.4,3.6)],H,seed=5)
    r=random.Random(4); C=[]
    for i in range(46): x=r.uniform(-24,24); y=r.uniform(15,34); C.append((x,y,r.uniform(1.6,2.5)))
    cypress(C,H,'#3c6a3a',6); oaks([(1.2,12,2.6),(8.2,12,2.9),(12.4,11,3.0),(-13,13,3.0)],H,('#6d9440','#86a64c','#577f38'),seed=7)
    hills(14,40,210,('#6d9440','#8aa54e','#5b8540'),H,seed=7)
    wl=mat('#e8cfa0',.9,nz=.1); rf=mat('#b8583a',.85,nz=.2,bump=.4) # little hill villages
    for i in range(34):
        x=r.choice([r.uniform(-1,5),r.uniform(8,16),r.uniform(-19,-11)]); y=r.uniform(19,26); z=H(x,y); w=r.uniform(.6,1.0); h=r.uniform(.7,1.4); box((x,y,z+h/2),(w,.8,h),wl,.02); mk([(x-w*.6,y-.5,z+h),(x+w*.6,y-.5,z+h),(x+w*.6,y+.5,z+h),(x-w*.6,y+.5,z+h),(x-w*.6,y,z+h+.32),(x+w*.6,y,z+h+.32)],[(0,1,5,4),(2,3,4,5),(0,4,3),(1,2,5)],rf,False)
        for q in (-.2,.2): box((x+q*w,y-.41,z+h*.6),(.1,.02,.18),mat('#5c4632',.8),.005)
    wd=mat('#8a5f3c',.8,nz=.25,bump=.4) # easel with a small landscape painting
    for x,y in ((3.6,.9),): 
        for a,b in ((-.42,-.1),(.42,-.1),(0,.5)): tube([(x,y,1.95),(x+a,y+b,0)],[.03,.035],wd)
        box((x,y-.12,1.2),(1.15,.05,.85),wd,.02); box((x,y-.155,1.2),(1.02,.02,.72),mat('#a9d0e4',.7),.005); mk([(x-.51,y-.17,.84),(x+.51,y-.17,.84),(x+.51,y-.17,1.12),(x+.2,y-.17,1.26),(x-.1,y-.17,1.1),(x-.51,y-.17,1.22)],[(0,1,2,3,4,5)],mat('#7f9f4c',.7),False); ball((x+.28,y-.17,1.42),.07,mat('#ffd84f',.6),(1,.15,1),2); box((x,y-.17,.74),(1.2,.14,.05),wd,.01)
    for x in (-6.7,-3.3,4.9,8.1): banner(x,1.2,0,2.8,'#7a2f6a' if x in(-6.7,4.9) else '#2f6f8c','#ffc94a')
    ter=mat('#b5623a',.7,nz=.15); lf=[rockmesh(mat(c,.9,nz=.4,bump=1,bs=12,rand=.4),i+80,.4) for i,c in enumerate(('#3f7a35','#5b9340'))]
    for x,y in ((-2.6,.6),(2.4,.5),(7.0,-2.9),(-6.4,-2.95),(10.5,-2.6)):
        tube([(x,y,0),(x,y,.12),(x,y,.34),(x,y,.44)],[.16,.21,.26,.28],ter); cyl((x,y,.62),.03,.4,wd); [inst(lf[i%2],(x+.14*math.cos(i*1.6),y+.12*math.sin(i*1.6),.95+.13*(i%3)),i,.2) for i in range(7)]
        for i in range(9): a=i*2.4; ball((x+.24*math.cos(a),y-.12-.12*abs(math.sin(a)),.9+.05*i),.055,mat('#ff9a2a',.5),sub=2)
    finish(H)
def industrial():
    s=reset(('#d9b996',30,74,.85)); world('#c0b8c0',.7); light('SUN',(-11,-9,7),4.0,'#ffcf98'); light('AREA',(9,5,6),420,'#ff9c60',7)
    def H(x,y): return .03*max(0,y-6)*(1+.6*math.sin(x*.3))
    rocks('#6f6a6c'); slab(mat('#7a6f6c',.7,brick=(.42,.3),nz=.14,ns=3,bump=.4,bs=16),[('#6a5248',.45),('#54444a',.5),('#403a44',.55),('#2e2b36',.6),('#1b1a22',1.0)],H,46,15)
    grid(-34,34,5.0,46,120,50,lambda x,y:H(x,y)+.03,mat('#7d7460',.95,col2='#69704c',ns=.5,bump=.5))
    put('factory',(6.7,8,H(6.7,8)-.05),L=8.6,rz=-.1); put('clock',(-3.6,7.4,H(-3.6,7.4)-.05),h=6.6,rz=.1)
    track(-11.5,-1.8,2.7,H); put('loco',(-7.2,2.7,.14),L=6.6)
    r=random.Random(6); br=[mat(c,.85,nz=.15,ns=4,bump=.4) for c in ('#9a5a44','#85503f','#a86e52')]; rf=mat('#4e4a58',.8,nz=.15); wn=mat('#ffd98a',.5,emit=1.6)
    for row,(y,n) in enumerate(((13,17),(19,22),(27,28))): # terraces and chimneys fading into the haze
        for i in range(n):
            x=(i-(n-1)/2)*2.0+row*.7; z=H(x,y); h=r.uniform(2.0,2.8); box((x,y,z+h/2),(1.95,1.6,h),br[r.randrange(3)],.02)
            mk([(x-1,y-.9,z+h),(x+1,y-.9,z+h),(x+1,y+.9,z+h),(x-1,y+.9,z+h),(x-1,y,z+h+.8),(x+1,y,z+h+.8)],[(0,1,5,4),(2,3,4,5),(0,4,3),(1,2,5)],rf,False); box((x+.6,y-.2,z+h+.75),(.3,.3,.8),br[0],.02)
            for q in (-.5,.5):
                for k in (.35,.7):
                    if r.random()<.7: box((x+q,y-.82,z+h*k),(.34,.03,.45),wn if r.random()<.6 else rf,.01)
    for x,y,h in ((-12.5,17,7.2),(-8.6,22,8.0),(.6,20,7.0),(2.6,25,8.6),(13.6,18,7.6)):
        z=H(x,y); tube([(x,y,z),(x,y,z+h*.5),(x,y,z+h)],[.55,.45,.36],br[1]); torus((x,y,z+h),.38,.09,rf); smoke(x,y,z+h+.2,34,2.4,3.4,('#8b7f86','#a89a9c','#c6b4ae'),.42,int(x*7)+90)
    smoke(-9.6,2.7,2.6,26,2.4,1.9,('#c9c2c4','#dcd5d2','#eee7e0'),.22,3)
    ir=mat('#23252e',.4,.8); lampm=mat('#ffe2a0',.4,emit=7)
    for x,y in ((-10.4,.6),(-5.6,.9),(3.3,1.0),(8.6,.8)): # gas lamps
        cyl((x,y,.1),.15,.2,ir,.1); cyl((x,y,1.4),.045,2.6,ir); torus((x,y,.9),.06,.03,ir); tube([(x-.3,y,2.45),(x+.3,y,2.45)],[.022]*2,ir); cyl((x,y,2.93),.13,.4,lampm,.2,6); cyl((x,y,3.2),.2,.16,ir,.02,6); ball((x,y,3.32),.05,ir,sub=2); light('POINT',(x,y-.35,2.9),36,'#ffbf6a',.15)
    crate(8.9,-.6,0,.85,.2); crate(9.9,-.3,0,.95,-.15); crate(9.35,-.45,.9,.7,.5); barrel(10.8,-.9,0,.95); barrel(7.9,-.3,0,.85); barrel(-9.3,-.6,0,.9); barrel(-10.1,-.3,0,1.0); crate(-10.9,-1.0,0,.8,.3)
    co=[rockmesh(mat('#26262d',.45,nz=.3,bump=1,bs=6),i+30,.5) for i in range(3)]
    for i in range(120): a=r.random()*6.28; q=r.random()**.7; inst(co[i%3],(5.6+1.0*q*math.cos(a),1.5+.6*q*math.sin(a),.62*(1-q)),r.random()*6,r.uniform(.09,.17),r.random()*6)
    gm=mat('#b9853f',.35,.95) # big brass gears leaning by the works
    for x,y,R,n in ((2.4,2.2,.62,14),(3.5,2.5,.42,11)):
        torus((x,y,R+.05),R*.8,R*.13,gm,(1.45,0,0)); torus((x,y,R+.05),R*.22,R*.09,gm,(1.45,0,0))
        for i in range(n): a=i/n*6.283; o=box((x+R*.97*math.cos(a),y,R+.05+R*.97*math.sin(a)),(R*.24,R*.2,R*.2),gm,.01); o.rotation_euler=(0,-a,0)
        for i in range(3): a=i*2.094+.4; tube([(x,y,R+.05),(x+R*.75*math.cos(a),y,R+.05+R*.75*math.sin(a))],[R*.07]*2,gm)
    finish(H)
def wildwest():
    s=reset(('#f6cfa0',38,90,.75)); world('#c4d4e4',.7); light('SUN',(-11,-9,6.5),5.0,'#ffcf90'); light('AREA',(9,5,6),420,'#ff8f58',7)
    def H(x,y):
        z=.05*fbm(x*.6,y*.6,1)*(1 if y>-.2 or y<-2.5 else .4)
        if y>5: z+=(y-5)*.025*(1+.8*math.sin(x*.25+1)+.4*fbm(x*.2,y*.2,3))
        return z
    rocks('#b5795a'); slab(mat('#d9a066',.95,col2='#c98a54',ns=.7,bump=.6,bs=16),[('#c0703f',.45),('#a4552f',.5),('#c98a56',.4),('#84402c',.6),('#3f211c',1.0)],H,60,16)
    def band(m,cols): # layered canyon rock
        T=m.node_tree; N=T.nodes; L=T.links; g=N.new('ShaderNodeNewGeometry'); s=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],s.inputs[0]); t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=.5; L.new(g.outputs['Position'],t.inputs['Vector']); a=N.new('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=.09; L.new(s.outputs[2],a.inputs[0]); q=N.new('ShaderNodeMath'); q.operation='MULTIPLY'; q.inputs[1].default_value=.12; L.new(t.outputs['Fac'],q.inputs[0]); L.new(q.outputs[0],a.inputs[2])
        r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements
        while len(e)<len(cols): e.new(.5)
        for i,c in enumerate(cols): e[i].position=i/(len(cols)-1); e[i].color=rgb(c)
        L.new(a.outputs[0],r.inputs[0]); L.new(r.outputs[0],N['Principled BSDF'].inputs['Base Color']); return m
    rk=band(mat('#b5573a',.95,bump=1,bs=2.2),('#c98458','#a84f34','#cf7f50','#9c452f','#d99060','#b0553a','#e0a070'))
    for k,(cx,cy,w,h) in enumerate(((-10.5,28,3.4,4.6),(-4.6,36,1.5,4.6),(2.4,44,4.4,3.4),(10.6,32,2.7,4.9),(16.5,38,4.2,4.0),(-19,38,5.0,4.2),(23,44,5,4.6))):
        n=120; R=40; v=[]; f=[]
        for j in range(R+1):
            t=j/R; q=w*(1.0+(.75*(1-t/.38)**1.4 if t<.38 else 0)-.05*t)
            for i in range(n):
                a=i/n*6.283; g=1+.16*fbm(math.cos(a)*2+k*5,math.sin(a)*2,t*.6)+.05*fbm(math.cos(a)*9,math.sin(a)*9,t*7+k); v.append((cx+q*g*math.cos(a),cy+q*g*.7*math.sin(a),H(cx,cy)-.3+h*t))
        for j in range(R):
            for i in range(n): f.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
        f.append(tuple(R*n+i for i in range(n))); o=mk(v,f,rk); o.data.set_sharp_from_angle(angle=.9)
    track(-34,34,9.0,lambda x,y:H(x,9)); put('loco',(-3.4,9,H(-3.4,9)+.14),L=6.4); smoke(-5.8,9,H(-5.8,9)+2.7,26,2.2,2.6,('#e2d2c4','#efe2d6','#f8efe6'),.24,4)
    put('saloon',(6.5,4.0,H(6.5,4)-.05),h=4.7,rz=-.2); put('stage',(-7.5,.7,H(-7.5,.7)-.02),L=4.6,rz=.12); put('whorse',(9.2,-1.0,H(9.2,-1)-.01),h=2.1,rz=-.45)
    wd=mat('#8a6040',.85,nz=.3,ns=6,bump=.6); tin=mat('#8f8a86',.4,.7) # water tower
    x,y=-10.2,4.6; z=H(x,y)
    for a in range(4): q=.785+a*1.571; tube([(x+.95*math.cos(q),y+.95*math.sin(q),z),(x+.7*math.cos(q),y+.7*math.sin(q),z+2.5)],[.07]*2,wd); b=q+1.571; tube([(x+.88*math.cos(q),y+.88*math.sin(q),z+.7),(x+.74*math.cos(b),y+.74*math.sin(b),z+2.1)],[.035]*2,wd)
    cyl((x,y,z+2.55),1.15,.12,wd); cyl((x,y,z+3.3),.98,1.4,mat('#a5744a',.85,brick=(.16,3),bump=.5),v=40); [torus((x,y,z+q),1.0,.025,tin) for q in (2.8,3.3,3.8)]; bpy.ops.mesh.primitive_cone_add(vertices=40,radius1=1.18,radius2=0,depth=.75,location=(x,y,z+4.36)); bpy.context.object.data.materials.append(mat('#a5442f',.7,nz=.2))
    cm=mat('#4f8a4a',.75,nz=.2,ns=9,bump=.8,bs=30,rand=.3); r=random.Random(9)
    def cactus(x,y,h):
        z=H(x,y); w=.1*h
        def limb(P,w):
            n=len(P); tube(P,[w]*n,cm); ball(P[-1],w,cm,sub=3); P=[Vector(p) for p in P]
            for a in range(9): q=a*.698; tube([p+Vector((w*.98*math.cos(q),w*.98*math.sin(q),0)) for p in P if 1],[w*.13]*n,cm)
        limb([(x,y,z-.1),(x,y,z+h*.5),(x,y,z+h*.93)],w)
        for d,q in ((-1,.38),(1,.52)): limb([(x+d*w*.5,y,z+h*q),(x+d*h*.2,y,z+h*(q+.02)),(x+d*h*.26,y,z+h*(q+.1)),(x+d*h*.26,y,z+h*(q+.3))],w*.68)
        ball((x,y-.02,z+h*.93+w),.05*h*.6,mat('#ff6a8a',.5),sub=2)
    for q in ((-12.4,3.6,2.5),(2.5,3.9,2.1),(11.2,2.2,2.7),(.4,8,2.5),(1.2,6.6,2.4),(10.8,7,2.9),(-13,8,3),(4.0,12,2.4),(-1.2,14,2.2)): cactus(*q)
    sg=[grassmesh(mat(c,.7,rand=.6),26,.26,.2,i) for i,c in enumerate(('#a8a05a','#8f9a5c','#c2ac62'))]
    for i in range(900):
        x=r.uniform(-14,14); y=r.choice([r.uniform(-3.4,-2.6),r.uniform(.9,16),r.uniform(1,5)])
        if fbm(x*.5,y*.5,7)>0 and not(abs(x)<2 and y<0): inst(sg[i%3],(x,y,H(x,y)-.01),r.random()*6,r.uniform(.6,1.5))
    for i in range(90): x=r.uniform(-11,11); y=r.choice([r.uniform(-3.4,-2.6),r.uniform(1.2,5)]); inst(ROCK[i%5],(x,y,H(x,y)),r.random()*6,r.uniform(.04,.2))
    for a,b in ((-4.4,-1.7),(2.0,4.0)): # hitching rails
        x=a
        while x<b+.1: box((x,1.1,H(x,1.1)+.45),(.11,.11,.95),wd,.02); x+=(b-a)/3
        for q in (.42,.78): tube([(a-.2,1.05,H(a,1)+q),(b+.2,1.05,H(b,1)+q)],[.04]*2,wd)
    barrel(4.5,1.2,H(4.5,1.2),.85); barrel(5.1,1.5,H(5.1,1.5),.95); crate(8.6,1.4,H(8.6,1.4),.7,.3); barrel(-5.9,-2.75,H(-5.9,-2.75),.6); crate(6.7,-2.75,H(6.7,-2.75),.45,.4)
    x,y=-1.9,1.5; z=H(x,y); torus((x,y,z+.5),.46,.05,wd,(1.35,0,.2)); [tube([(x,y,z+.5),(x+.45*math.cos(a*.785),y+.1*math.sin(a*.785),z+.5+.45*math.sin(a*.785))],[.022]*2,wd) for a in range(8)]
    finish(H)
if __name__=='__main__':
    n=sys.argv[1]; hi=sys.argv[2]=='hi'; t0=time.time(); globals()[n](); sc=bpy.context.scene; print('B',n,round(time.time()-t0),flush=True)
    cam(); bpy.context.view_layer.update(); v=world_to_camera_view(sc,sc.camera,Vector((0,-1.3,PZ[0]+.2))); json.dump({'padx':v.x,'pady':1-v.y},open(f'o2/{n}.json','w'))
    render(f'o2/{n}.png',*((1920,883) if hi else (800,368)),72 if hi else 14); print('R',n,round(time.time()-t0),v.x,1-v.y,flush=True)
