"""Trims the station pieces, notes where each one goes, and makes the crew strip.
python pack_station.py <game assets folder>"""
import sys,json,os
from PIL import Image
D=sys.argv[1]; os.makedirs(D,exist_ok=True); pos={}
P='wood stone booth rope shelter sign arch gate2 gate3'.split()
for p in P:
    a={t:Image.open(f'o2/st-{t}-{p}.png').convert('RGBA') for t in('day','night')}
    bb=[i.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox() for i in a.values()]
    b=(min(x[0] for x in bb),min(x[1] for x in bb),max(x[2] for x in bb),max(x[3] for x in bb)); W,H=a['day'].size
    pos[p]=dict(left=round(b[0]/W*100,2),top=round(b[1]/H*100,2),width=round((b[2]-b[0])/W*100,2))
    for t,i in a.items(): i.crop(b).save(f'{D}/{t}-{p}.webp',quality=84,method=6)
json.dump(pos,open(f'{D}/positions.json','w'),indent=2)
cells=[('egypt',2),('cyberpunk',3),('dinosaur',3),('egypt',1),('cyberpunk',1),('dinosaur',1)]
s=Image.new('RGBA',(1800,450))
for k,(e,i) in enumerate(cells):
    im=Image.open(f'web3/{e}-people.webp').convert('RGBA'); s.paste(im.crop((i*300,0,i*300+300,450)),(k*300,0))
s.save(f'{D}/crew.webp',quality=86,method=6)
print({f:os.path.getsize(f'{D}/{f}')//1000 for f in sorted(os.listdir(D))})
