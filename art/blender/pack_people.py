"""One sheet per person: 12 steps on top, 12 standing poses below, with a soft shadow.
python pack_people.py <game assets folder>"""
import sys,os
from PIL import Image,ImageDraw,ImageFilter
D=sys.argv[1]; os.makedirs(D,exist_ok=True); W,H=176,264; T={}
for n in [e+str(i) for e in('dino','egypt','cyber','rome','med','vik','ren','ind','west') for i in range(5)]:
    if not os.path.exists(f'o3/{n}-i11.png') or n[:-1] not in (sys.argv[2:] or [n[:-1]]): continue
    s=Image.new('RGBA',(W*12,H*2))
    for r,k in enumerate('wi'):
        for j in range(12):
            im=Image.open(f'o3/{n}-{k}{j:02d}.png').convert('RGBA'); w,h=im.size; b=im.crop((0,int(h*.86),w,h)).getbbox() or (60,0,140,1)
            c=Image.new('RGBA',im.size); y=h*.972; ImageDraw.Draw(c).ellipse((max(4,b[0]-6),y-h*.03,min(w-4,b[2]+6),y+h*.022),fill=(10,8,14,150)); c=c.filter(ImageFilter.GaussianBlur(4)); c.alpha_composite(im)
            s.paste(c.resize((W,H),Image.LANCZOS),(j*W,r*H))
    s.save(f'{D}/{n}.webp',quality=78,alpha_quality=70,method=6); T[n]=os.path.getsize(f'{D}/{n}.webp')//1000
print(T,sum(T.values()))
