"""Trims the station pieces, notes where each one goes.
python pack_station.py <game assets folder>"""
import sys,json,os
from PIL import Image
D=sys.argv[1]; os.makedirs(D,exist_ok=True); old=f'{D}/positions.json'; pos=json.load(open(old)) if os.path.exists(old) else {}
P='wood stone rope sign arch gate2 gate3'.split()
for p in P:
    a={t:Image.open(f'o2/st-{t}-{p}.png').convert('RGBA') for t in('day','night')}
    bb=[i.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox() for i in a.values()]
    b=(min(x[0] for x in bb),min(x[1] for x in bb),max(x[2] for x in bb),max(x[3] for x in bb)); W,H=a['day'].size
    pos[p]=dict(left=round(b[0]/W*100,2),top=round(b[1]/H*100,2),width=round((b[2]-b[0])/W*100,2))
    for t,i in a.items(): i.crop(b).save(f'{D}/{t}-{p}.webp',quality=84,method=6)
json.dump(pos,open(f'{D}/positions.json','w'),indent=2)
print({f:os.path.getsize(f'{D}/{f}')//1000 for f in sorted(os.listdir(D))})
