"""python pack_layers.py egypt|dinosaur|rome  -> live/<era>/*.webp"""
from PIL import Image,ImageFilter; import os,sys
S=os.environ.get('WORK','.')+'/'; era=sys.argv[1]; src=S+('art/o4' if era=='egypt' else f'art/o5/{era}'); out=S+f'live/{era}'; os.makedirs(out,exist_ok=True)
for n,b in dict(far=1.6,mid=.5,boat=0,plants=0,station=0,tent=0).items():
    f=f'{src}/{n}-hi.png'
    if not os.path.exists(f): print('missing',n); continue
    i=Image.open(f).convert('RGBA')
    if b: i=i.convert('RGBa').filter(ImageFilter.GaussianBlur(b)).convert('RGBA')
    if n=='far': i=i.resize((1280,588),Image.LANCZOS)
    i.save(f'{out}/{n}.webp',quality=86 if n=='far' else 88,method=4); print(n,os.path.getsize(f'{out}/{n}.webp')//1000,'k')
