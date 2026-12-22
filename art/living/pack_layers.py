from PIL import Image,ImageFilter; import os,sys,shutil
S=os.environ.get('WORK','.')+'/'
for n,b in dict(far=1.6,mid=.5,boat=0,plants=0,station=0,tent=0,front=9).items():
    f=S+f'art/o4/{n}-hi.png'
    if not os.path.exists(f): print('missing',n); continue
    i=Image.open(f).convert('RGBA')
    if b: i=i.convert('RGBa').filter(ImageFilter.GaussianBlur(b)).convert('RGBA')
    i.save(S+f'live/web/{n}.webp',quality=88,method=4); print(n,os.path.getsize(S+f'live/web/{n}.webp')//1000,'k')
shutil.copy(S+'art/o4.json',S+'live/web/o4.json')
