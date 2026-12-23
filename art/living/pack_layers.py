"""python pack_layers.py <era>  -> live/<era>/*.webp   (QUALITY=lo packs the quick drafts)"""
from PIL import Image,ImageDraw,ImageFilter; import json,os,sys
S=os.environ.get('WORK','.')+'/'; era=sys.argv[1]; q=os.environ.get('QUALITY','hi'); src=S+('art/o4' if era=='egypt' else f'art/o5/{era}'); out=S+f'live/{era}'; os.makedirs(out,exist_ok=True)
for n,b in dict(far=1.6,mid=.5,boat=0,flags=0,plants=0,station=0,tent=0).items():
    f=f'{src}/{n}-{q}.png'
    if not os.path.exists(f): print('missing',n); continue
    i=Image.open(f).convert('RGBA')
    if n=='mid' and os.path.exists(f'{src}/patch-hi.png'):  # sunlit ground where the platform stood
        k=Image.new('L',i.size); w,h=i.size; ImageDraw.Draw(k).polygon([(x*w,y*h) for x,y in json.load(open(f'{src}/info.json'))['floor']],fill=255)
        i=Image.composite(Image.open(f'{src}/patch-hi.png').convert('RGBA'),i,k.filter(ImageFilter.GaussianBlur(5)))
    if (era,n)==('dinosaur','plants'): i.paste((0,0,0,0),(int(i.width*.945),0,i.width,int(i.height*.62)))  # leaves of a palm whose trunk is out of the picture
    if n=='far' and i.width==1280: b/=2
    if b: i=i.convert('RGBa').filter(ImageFilter.GaussianBlur(b)).convert('RGBA')
    if n=='far' and i.width>1280: i=i.resize((1280,588),Image.LANCZOS)
    i.save(f'{out}/{n}.webp',quality=86 if n=='far' else 88,method=4); print(n,os.path.getsize(f'{out}/{n}.webp')//1000,'k')
