"""Station pieces, each on a clear background at the scene's own camera, so the
game can show them one by one.  python station.py day|night lo|hi [piece ...]"""
import sys,json
from scenes import *
LAMPS=dict(wood=(-7.3,1.75),stone=(-8.6,2.0,4.6,7.2))
def scene(piece,night):
    s=reset(); s.render.film_transparent=True; z=0
    if night:
        world('#3a2a78',.55); light('SUN',(-6,-9,11),.7,'#9a8cff',.05); light('AREA',(-6,-8,5),420,'#ff6ac0',5); light('AREA',(7,-8,5),420,'#58c8ff',5)
    else: world('#a9c8e8',.75); light('SUN',(-6,-9,11),3.6,'#ffe9c4',.05); light('AREA',(-4,-9,6),420,'#fff0d8',5)
    wood=mat('#a8703a',.6,nz=.25,ns=6,bump=.3,bs=14,rand=.35); wood2=mat('#6e4526',.65,nz=.2,bump=.3,bs=14); br=mat('#d29a3e',.22,1); st_=mat('#e6d8bd',.7,nz=.12,bump=.25,bs=9,rand=.15); red=mat('#b8323a',.75,bump=.2,bs=30); cream=mat('#fbeed2',.75,bump=.2,bs=30); en=mat('#5af0e0',.4,emit=5); warm=mat('#ffd890',.4,emit=9); dk=mat('#2b2f40',.4,.7); navy=mat('#24406e',.5)
    y0,y1=-1.75,.55
    def lamp(x,y=.4):
        cyl((x,y,z+.12),.13,.12,dk); cyl((x,y,z+1.35),.04,2.5,dk); ball((x,y,z+2.68),.17,warm); torus((x,y,z+2.52),.13,.03,br); light('POINT',(x,y-.3,z+2.6),60 if night else 25,'#ffd08a',.2)
    if piece=='wood':
        x0,x1=-7.6,4.6; n=int((x1-x0)/.42)
        for i in range(n): box((x0+.21+i*.42,(y0+y1)/2,z+.02),(.39,y1-y0,.12),wood,.015)
        box(((x0+x1)/2,y0-.03,z-.08),(x1-x0,.1,.2),wood2,.02); pad(z+.04)
    if piece=='stone':
        x0,x1=-8.9,7.5; n=int((x1-x0)/.82)
        for i in range(n):
            for j in range(3): box((x0+.41+i*.82,y0+.38+j*.77,z+.02),(.79,.74,.14),st_,.02)
        box(((x0+x1)/2,y0-.04,z-.07),(x1-x0,.12,.24),st_,.03); box(((x0+x1)/2,y0-.11,z-.03),(x1-x0,.03,.05),en,0); pad(z+.04)
    for x in LAMPS.get(piece,()): lamp(x)
    if piece=='booth':
        bx=-7.1; box((bx,.1,z+.6),(1.25,.7,1.0),navy,.03); box((bx,-.3,z+1.1),(1.4,.35,.07),br,.02); box((bx,.42,z+1.7),(1.25,.06,1.3),navy,.02)
        for d in(-1,1): cyl((bx+d*.6,-.2,z+1.65),.035,1.15,br)
        for i in range(7): box((bx-.66+i*.22,-.22,z+2.32),(.22,.85,.05),red if i%2==0 else cream,.01).rotation_euler[0]=.32
        cyl((bx,-.27,z+.62),.24,.06,br,v=40,rot=(1.571,0,0),bevel=.01); box((bx,-.1,z+2.68),(1.2,.07,.34),dk,.02); text('TICKETS',(bx,-.15,z+2.68),.24,warm)
        light('POINT',(bx,-.6,z+2.0),20 if night else 6,'#ffd9a0',.2)
    a,b=-6.1,-1.95
    if piece=='rope':
        k=6
        for i in range(k): x=a+(b-a)*i/(k-1); cyl((x,.2,z+.5),.035,.85,br); ball((x,.2,z+.95),.06,br); cyl((x,.2,z+.1),.13,.05,br)
        for i in range(k-1): u=a+(b-a)*i/(k-1); v=a+(b-a)*(i+1)/(k-1); tube([(u+(v-u)*t/6,.2,z+.85-.2*math.sin(t/6*3.1416)) for t in range(7)],[.03]*7,red)
    if piece=='shelter':
        for x in (a,(a+b)/2,b): cyl((x,.35,z+1.45),.055,2.8,br); ball((x,.35,z+2.95),.09,br)
        n=int((b-a+.5)/.3)
        for i in range(n): box((a-.1+i*.3,.0,z+2.85),(.3,1.5,.05),red if i%2==0 else cream,.01).rotation_euler[0]=.28; ball((a-.1+i*.3,-.74,z+2.6),.15,red if i%2==0 else cream,(1,.25,.8),2)
        for x in (a+1,b-1): light('POINT',(x,-.5,z+2.4),24 if night else 5,'#ffd9a0',.2)
    if piece=='sign':
        box((0,.45,z+3.95),(2.9,.1,.6),wood2,.03); box((0,.39,z+3.95),(2.75,.04,.47),cream,.02); text('TIME TRIPS',(0,.35,z+3.95),.36,dk)
        for d in(-1,1): cyl((d*1.38,.45,z+2.0),.07,4.0,wood2)
        if night: light('POINT',(0,-.6,z+4.2),25,'#ffe0b0',.2)
    if piece=='arch':
        for d in(-1,1):
            box((d*1.62,.45,z+.3),(.62,.62,.5),st_,.03); cyl((d*1.62,.45,z+2.05),.2,3.2,st_,.17,32); torus((d*1.62,.45,z+3.6),.2,.05,br); box((d*1.62,.45,z+3.72),(.56,.56,.18),st_,.03)
        Z=z+4.12; box((0,.45,Z),(5.0,.42,.62),navy,.04); box((0,.45,Z+.34),(5.2,.52,.1),br,.02); box((0,.45,Z-.32),(5.2,.5,.07),br,.02); text('CHRONO',(-1.45,.2,Z-.01),.34,warm); text('STATION',(1.45,.2,Z-.01),.34,warm)
        Z+=.08; cyl((0,.2,Z),.6,.2,br,v=64,rot=(1.571,0,0),bevel=.03); cyl((0,.08,Z),.5,.05,cream,v=64,rot=(1.571,0,0))
        for i in range(12): A=i/12*6.283; box((.41*math.sin(A),.04,Z+.41*math.cos(A)),(.03,.02,.08),dk,0).rotation_euler[1]=A
        tube([(0,.02,Z),(.15,.02,Z+.24)],[.027]*2,dk); tube([(0,.02,Z),(-.3,.02,Z+.1)],[.019]*2,dk)
        if night: light('POINT',(0,-.7,Z+.3),30,'#ffe0b0',.2)
    if piece in('gate2','gate3'):
        x=3.3 if piece=='gate2' else 5.9
        cyl((x,-1.0,z+.14),.98,.1,dk,v=64,bevel=.02); torus((x,-1.0,z+.2),.8,.035,en)
        box((x,.45,z+2.9),(1.7,.08,.42),navy,.03); text('GATE '+piece[-1],(x,.39,z+2.9),.28,warm); [cyl((x+d*.75,.47,z+1.45),.04,2.8,br) for d in(-1,1)]
def text(t,p,size,m):
    c=bpy.data.curves.new('t','FONT'); c.body=t; c.size=size; c.align_x='CENTER'; c.align_y='CENTER'; c.extrude=.012; c.offset=.008; c.materials.append(m); o=bpy.data.objects.new('t',c); bpy.context.collection.objects.link(o); o.location=p; o.rotation_euler=(1.571,0,0)

if __name__=='__main__':
    time_,q=sys.argv[1:3]; hi=q=='hi'
    for p in sys.argv[3:] or 'wood stone booth rope shelter sign arch gate2 gate3'.split():
        scene(p,time_=='night'); cam(); render(f'o2/st-{time_}-{p}.png',*((1920,883) if hi else (800,368)),64 if hi else 16); print('done',time_,p,flush=True)
