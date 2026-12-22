"""The covered queue and the ticket booth, made to suit each era: sagging cloth on worn posts.
python canopy.py lo|hi [era ...]  ->  o2/shelter-<era>.png, o2/booth-<era>.png"""
import sys
from scenes2 import *
# cloth colours, stripe width (0 = plain), hem colour, post, fold depth, edge shape
ERAS=dict(
 dinosaur=dict(thatch=1,post=('#7d5a3a','log')),
 egypt=dict(a='#dcb978',b='#dcb978',w=0,hem='#2f5f8f',hem2='#c8963c',post=('#8a5f3a','log'),edge='flat'),
 rome=dict(a='#8e2430',b='#8e2430',w=0,hem='#c8963c',post=('#6e4526','turned'),edge='swag'),
 medieval=dict(a='#2f4f7c',b='#e2d6ba',w=.61,hem='#b98b3c',post=('#6e4c30','log'),edge='dag'),
 viking=dict(a='#b9a88c',b='#7c3a2c',w=.81,hem='#5a4030',post=('#4d3524','log'),edge='flat'),
 renaissance=dict(a='#3d5b3a',b='#3d5b3a',w=0,hem='#c8963c',post=('#5b3a22','turned'),edge='swag'),
 industrial=dict(a='#3b4a44',b='#cbbfa4',w=.4,hem='#26302c',post=('#2b2f38','iron'),edge='scallop'),
 wildwest=dict(a='#c39a5e',b='#c39a5e',w=0,hem='#8a6a44',post=('#7a5636','log'),edge='flat',rag=1),
 cyberpunk=dict(a='#3a2560',b='#1f1a3c',w=.61,hem='#ff4fb4',glow=1,post=('#2b2f40','iron'),edge='flat'))
def cloth(rough=.88):
    m=bpy.data.materials.new('cloth'); m.use_nodes=True; T=m.node_tree; N=T.nodes; L=T.links; b=N['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Sheen Weight'].default_value=.25
    at=N.new('ShaderNodeVertexColor'); at.layer_name='c'; tc=N.new('ShaderNodeTexCoord')
    def nt(s,d): n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=s; n.inputs['Detail'].default_value=d; L.new(tc.outputs['Object'],n.inputs['Vector']); return n.outputs['Fac']
    h=N.new('ShaderNodeHueSaturation'); r=N.new('ShaderNodeMapRange'); r.inputs[1].default_value=.3; r.inputs[2].default_value=.7; r.inputs[3].default_value=.72; r.inputs[4].default_value=1.14; L.new(nt(2.2,8),r.inputs[0]); L.new(r.outputs[0],h.inputs['Value']); L.new(at.outputs[0],h.inputs['Color']); L.new(h.outputs[0],b.inputs['Base Color'])
    B=N.new('ShaderNodeBump'); B.inputs['Strength'].default_value=.35; B.inputs['Distance'].default_value=.03; L.new(nt(34,6),B.inputs['Height']); L.new(B.outputs[0],b.inputs['Normal'])
    t=N.new('ShaderNodeBsdfTranslucent'); L.new(h.outputs[0],t.inputs[0]); x=N.new('ShaderNodeMixShader'); x.inputs[0].default_value=.22; L.new(b.outputs[0],x.inputs[1]); L.new(t.outputs[0],x.inputs[2]); L.new(x.outputs[0],N['Material Output'].inputs[0]); return m
def sky(night):
    if night: world('#3a2a78',.55); light('SUN',(-6,-9,11),.7,'#9a8cff',.05); light('AREA',(-6,-8,5),420,'#ff6ac0',5); light('AREA',(7,-8,5),420,'#58c8ff',5)
    else: world('#a9c8e8',.7); light('SUN',(-6,-9,11),3.4,'#ffe9c4',.05); light('AREA',(-4,-9,6),300,'#fff0d8',5)
def build(era,booth=False):
    X0,X1,BACK,FRONT,ZB,ZF,drop,bays=(-7.86,-6.36,.5,-.72,2.62,2.36,.24,1) if booth else (-6.5,-1.62,.75,-.85,3.72,3.2,.36,3)
    e=ERAS[era]; night=era=='cyberpunk'; s=reset()
    sky(night)
    col,kind=e['post']; wood=mat(col,.75,nz=.3,ns=5,bump=.5,bs=16) if kind!='iron' else mat(col,.45,.6,bump=.1,bs=20); brass=mat('#b98b3c',.35,1,bump=.1,bs=20); rope=mat('#b79a6a',.9,bump=.5,bs=40)
    L_,R_=(X0+.14,X1-.14) if booth else (X0+.2,X1-.2); posts=[(L_,FRONT+.2,ZF),(R_,FRONT+.2,ZF),(L_,BACK-.1,ZB),(R_,BACK-.1,ZB)]; rnd=random.Random(4)
    for x,y,z in posts:
        j=.05 if kind=='log' else 0
        tube([(x+rnd.uniform(-j,j)*(0<k<6),y,(z-.06)*k/6) for k in range(7)],[(.085 if kind=='log' else .06)*rnd.uniform(.9,1.1) if kind=='log' else .06]*7,wood)
        if kind=='log':
            for k in range(4): torus((x,y,z-.1-k*.05),.1,.027,rope)
        elif kind=='turned':
            for q in(.25,1.2,z-.35): ball((x,y,q),.105,wood,(1,1,.7)); 
            ball((x,y,z-.16),.1,brass)
        else: cyl((x,y,.08),.15,.16,wood,bevel=.02); torus((x,y,z-.3),.08,.025,wood)
    for y,z in((FRONT+.2,ZF),(BACK-.1,ZB)): tube([(X0+.08,y,z-.1),(X1-.08,y,z-.1)],[.055]*2,wood)
    for x in(L_,R_): tube([(x,FRONT+.2,ZF-.2),(x,BACK-.1,ZB-.24)],[.05]*2,wood)
    if booth:
        bx=(X0+X1)/2; wall=mat(e.get('wall',col),.7,nz=.3,ns=5,bump=.4,bs=14,rand=.5); n=8
        for i in range(n):
            x=bx-.6+1.2*(i+.5)/n; box((x,-.25,.62),(1.2/n-.012,.07,1.0),wall,.012); box((x,.42,1.35),(1.2/n-.006,.05,2.3),wall,.01)
        box((bx,-.32,1.15),(1.42,.38,.08),wood,.025); box((bx,-.29,.16),(1.3,.09,.1),wood,.015)
        cyl((bx,-.31,.68),.21,.05,brass,v=40,rot=(1.571,0,0),bevel=.012); cyl((bx,-.35,.68),.15,.03,mat('#f1e4c4',.7),v=40,rot=(1.571,0,0)); tube([(bx,-.37,.68),(bx,-.37,.79)],[.014]*2,wood); tube([(bx,-.37,.68),(bx+.07,-.37,.68)],[.014]*2,wood)
        light('POINT',(bx,-.6,2.0),20 if night else 6,'#ffd9a0',.2)
    if e.get('thatch'):
        ms=[frond(.75 if booth else 1.25,20,.3,.35,.1,mat(c,.75,nz=.3,ns=3)) for c in('#6f8a3c','#5b7a35','#94894a')]
        for row in range(6):
            t=row/5; y=BACK-.1+(FRONT+.35-BACK)*t; z=ZB+.1+(ZF-ZB)*t
            for i in range(9 if booth else 25): inst(ms[rnd.randrange(3)],(X0-.05+(X1-X0+.1)*(i+rnd.random()*.7)/(9 if booth else 25),y+rnd.uniform(-.08,.08),z+.05*rnd.random()),-1.571+rnd.uniform(-.28,.28),rnd.uniform(.62,.85),0,.42)
        return
    nx,nr,nv=300,26,14; ca,cb,ch=(rgb(e[k]) for k in('a','b','hem')); V=[];C=[];w=e['w']*(.42 if booth else 1);
    def edge(u):
        k=e['edge']; q=u*(X1-X0)
        if k=='flat': return 1+.05*noise.noise((q*2,3,1))+(.12*noise.noise((q*7,1,1)) if e.get('rag') else 0)
        if k=='swag': return .72+.5*abs(math.sin(q/(X1-X0)*math.pi*(2 if booth else 4)))**.8
        n=w or .6; f=(q/n)%1; return .72+.38*math.sin(math.pi*f)**.6 if k=='scallop' else .62+.5*(1-abs(2*f-1))
    for j in range(nr+nv+1):
        for i in range(nx+1):
            u=i/nx; x=X0+(X1-X0)*u; bay=abs(math.sin(math.pi*u*bays))**1.3
            wr=.03*noise.noise((x*2.3,j*.05,2))+.014*noise.noise((x*7,j*.12,5))
            if j<=nr:
                t=j/nr; y=BACK+(FRONT-BACK)*t; z=ZB+(ZF-ZB)*t+.07-.17*math.sin(math.pi*t)*(.55+.45*bay)-.05*bay+wr*(.4+t)*1.4; d=0
            else:
                d=(j-nr)/nv; y=FRONT-.06*math.sin(min(1,d*3)*1.57)+d*(.055*math.sin(x*9+1.6*math.sin(x*1.7))+.05*noise.noise((x*3,1,8))); z=ZF+.07-.05*bay+wr*1.96-drop*d*edge(u)
            V.append((x,y,z)); st=ca if not w or int((x-X0)/w)%2==0 else cb; band=d>.72 and not e.get('rag')
            if e.get('hem2') and .5<d<=.68: st=rgb(e['hem2'])
            C.append(ch if band else st)
    F=[(j*(nx+1)+i,j*(nx+1)+i+1,(j+1)*(nx+1)+i+1,(j+1)*(nx+1)+i) for j in range(nr+nv) for i in range(nx)]
    o=mk(V,F,cloth()); a=o.data.color_attributes.new('c','FLOAT_COLOR','POINT'); a.data.foreach_set('color',[q for c in C for q in c]); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.025
    row=(nr+nv)*(nx+1); hem=[V[row+i] for i in range(0,nx+1,3)]; tube(hem,[.02]*len(hem),mat(e['hem'],.4,emit=6) if night else rope if e.get('rag') or era in('viking','egypt') else brass if e['hem']=='#c8963c' else mat(e['hem'],.8))
    if e['edge']=='swag':
        for i in range(3 if booth else 5):
            u=i/(2 if booth else 4); k=min(nx,int(u*nx)); p=Vector(V[row+k]); ball(p+Vector((0,-.03,-.03)),.05,brass); cyl(p+Vector((0,-.03,-.14)),.03,.17,brass,.055)
    if era=='wildwest':
        for i in range(1,17,3 if booth else 1): p=Vector(V[nr*(nx+1)+int(i/16*nx)]); torus(p+Vector((0,-.05,-.04)),.05,.013,rope,(1.571,0,0))
    if night: light('POINT',(-7.1 if booth else -4,-.6,2.7),40,'#ff6ac0',.3)
if __name__=='__main__':
    hi=sys.argv[1]=='hi'
    for era in sys.argv[2:] or ERAS:
        for piece in('shelter','booth'):
            build(era,piece=='booth'); cam(); r=bpy.context.scene.render
            r.use_border=True; r.use_crop_to_border=False; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=(.13,.44,.25,.85) if piece=='shelter' else (.06,.2,.25,.7)
            render(f'o2/{piece}-{era}.png',*((1920,883) if hi else (1280,589)),96 if hi else 24); print('done',piece,era,flush=True)
