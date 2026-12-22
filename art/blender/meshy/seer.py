import batch as B, json
from batch import ST
S={}; B.S=S; B.save=lambda: json.dump(S,open('seer.json','w'))
B.J.clear(); B.J['vik4']=("Viking wise grandmother, elderly woman, soft feminine face with bare smooth chin, rosy cheeks, warm smile, silver white hair pulled back into one long braid over her left shoulder, neck and chin fully visible, deep purple wool cloak with hood down, silver brooch, long grey dress to the ankles",ST+", arms slightly away from body, no beard")
B.run('vik4')
