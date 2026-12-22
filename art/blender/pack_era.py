"""Trims each era's tent and booth and the time machine, and notes where they go.
python pack_era.py <game assets folder>"""
import sys,json,os
from PIL import Image,ImageFilter
SOFT,LIFT=.6,.13
D=sys.argv[1]; pos=json.load(open(f'{D}/positions.json')); E='dinosaur egypt rome medieval viking renaissance industrial wildwest cyberpunk'.split()
def settle(i,night):
    """Softens the model's fine metal detail and lifts its blacks, to the level of the people and buildings."""
    p=i.convert('RGBa').filter(ImageFilter.GaussianBlur(SOFT)).convert('RGBA'); a=p.getchannel('A'); c=p.convert('RGB')
    c=Image.blend(c,Image.new('RGB',c.size,(70,52,110) if night else (205,180,150)),LIFT*(.5 if night else 1)); c.putalpha(a); return c
def trim(key,files):
    a={o:Image.open(f).convert('RGBA') for o,f in files.items()}
    if key.startswith('machine'): a={o:settle(i,o.startswith('night')) for o,i in a.items()}
    bb=[i.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox() for i in a.values()]
    b=(min(x[0] for x in bb),min(x[1] for x in bb),max(x[2] for x in bb),max(x[3] for x in bb)); W,H=next(iter(a.values())).size
    pos[key]=dict(left=round(b[0]/W*100,2),top=round(b[1]/H*100,2),width=round((b[2]-b[0])/W*100,2))
    for o,i in a.items(): i.crop(b).save(f'{D}/{o}.webp',quality=84,method=6); print(o,os.path.getsize(f'{D}/{o}.webp')//1000,end='k ')
for p in('shelter','booth'): trim(p,{f'{e}-{p}':f'o2/{p}-{e}.png' for e in E})
for n in('main','gate'): trim('machine-'+n,{f'{t}-machine-{n}':f'o2/machine-{t}-{n}.png' for t in('day','night')})
json.dump(pos,open(f'{D}/positions.json','w'),indent=2)
