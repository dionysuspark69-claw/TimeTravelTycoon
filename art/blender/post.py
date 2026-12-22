# sky, sun glow, clouds and bloom behind/over the renders
from PIL import Image, ImageFilter, ImageDraw
import numpy as np, sys, os, json
D=sys.argv[1] if len(sys.argv)>1 else 'web2'; os.makedirs(D,exist_ok=True)
C=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)],float)
SKY={'dinosaur':(['#2f86b8','#8cc6d8','#f6e6bd'],(.80,.30,'#fff0c0',.5),'#ffffff',.75),'egypt':(['#2f7fc0','#8fc4dc','#fbe0ae'],(.36,.18,'#fff2c8',.75),'#fff6e4',.45),'rome':(['#3b87c4','#9fcbe0','#fbe3b8'],(.30,.2,'#fff2cc',.6),'#fffaf0',.7),'medieval':(['#3f8fd0','#a6d3ea','#f3ecc8'],(.72,.2,'#fff4d0',.5),'#ffffff',.8),'viking':(['#4a7fae','#a9c6da','#f6cdb8'],(.62,.36,'#ffe6cc',.6),'#fff4f0',.65),'renaissance':(['#3f86c4','#a4cfe6','#fbe6c0'],(.28,.2,'#fff2cc',.6),'#fffaf0',.8),'industrial':(['#5f6f8e','#c9a48c','#f6cf94'],(.66,.42,'#ffe0a8',.75),'#d9bfae',.7),'wildwest':(['#3f7fb8','#f0c08a','#ffb070'],(.24,.4,'#fff0c0',.8),'#fff0dc',.5),'cyberpunk':(['#0c0826','#3a1a6a','#c03a8c'],(.5,.55,'#ff5aa8',.35),'#8a4ac0',.4)}
def noise(w,h,seed):
    r=np.random.default_rng(seed); o=np.zeros((h,w))
    for k,(a,b) in enumerate(((4,5),(8,11),(16,24),(32,50),(64,100))): o+=np.asarray(Image.fromarray((r.random((a,b))*255).astype('uint8')).resize((w,h),Image.BICUBIC),float)/255/1.8**k
    return (o-o.min())/(o.max()-o.min())
for e,(st,sun,cc,ca) in SKY.items():
    if not os.path.exists(f'o2/{e}.png') or (len(sys.argv)>2 and e not in sys.argv[2:]): continue
    f=Image.open(f'o2/{e}.png'); W,H=f.size; y=np.linspace(0,1,H)[:,None,None]/.62; y=np.clip(y,0,1); a,b,c=map(C,st)
    sky=np.where(y<.5,a+(b-a)*y*2,b+(c-b)*(y*2-1))*np.ones((1,W,1)); X,Y=np.meshgrid(np.linspace(0,1,W),np.linspace(0,H/W,H)); d=np.hypot(X-sun[0],Y-sun[1]*H/W)
    g=np.exp(-(d/.16)**2)*sun[3]; sky+=(C(sun[2])-sky)*np.clip(g+.9*(1/(1+np.exp((d-.022)*500))) if e!='cyberpunk' else g,0,1)[...,None]
    n=noise(W,H,7); cl=np.clip((n-.52)/.2,0,1)*ca*np.clip(1-np.linspace(0,1,H)/.5,0,1)[:,None]**.4; sky+=(C(cc)-sky)*cl[...,None]
    im=np.asarray(f,float); al=im[...,3:]/255; o=im[...,:3]*al+sky*(1-al)
    lum=o.max(2,keepdims=True); br=Image.fromarray((np.clip((lum-(170 if e=='cyberpunk' else 225))/60,0,1)*o).astype('uint8'))
    bl=sum(np.asarray(br.filter(ImageFilter.GaussianBlur(W*s)),float)*k for s,k in ((.004,.35),(.014,.3),(.04,.25)))*(1.25 if e=='cyberpunk' else .55)
    o=255-(255-np.clip(o,0,255))*(255-np.clip(bl,0,255))/255
    v=1-.22*np.clip(np.hypot((X-.5)*1.5,(Y*W/H-.5)*1.2)-.45,0,1)[...,None]; Image.fromarray(np.clip(o*v,0,255).astype('uint8')).save(f'{D}/{e}.webp',quality=82,method=6)
    if not os.path.exists(f'o2/{e}-people.png'): continue
    P=Image.open(f'o2/{e}-people.png'); w,h=P.size; sh=Image.new('RGBA',P.size); dr=ImageDraw.Draw(sh); q=w//4
    bot=P.getbbox()[3]
    for i in range(4): bb=P.crop((i*q,0,i*q+q,h)).getbbox(); cx=i*q+(bb[0]+bb[2])/2; dr.ellipse((cx-q*.27,bot-h*.06,cx+q*.27,bot+h*.025),fill=(10,8,14,150))
    sh=sh.filter(ImageFilter.GaussianBlur(w*.006)); sh.alpha_composite(P); sh.save(f'{D}/{e}-people.webp',quality=86,method=6); print(e,P.size,'feet',bot/h,open(f'o2/{e}.json').read())
if len(sys.argv)>2: sys.exit()
c=Image.open('o2/capsule.png'); c=c.crop(c.getbbox()); c.save(f'{D}/capsule.webp',quality=88,method=6); print('capsule',c.size)
