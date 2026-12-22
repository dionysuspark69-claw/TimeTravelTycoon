from m import *
import os
from concurrent.futures import ThreadPoolExecutor
ST=", full body stylized animated film character, appealing expressive face with big bright eyes, slightly large head, natural relaxed standing pose with arms down, plain even skin, crisp clean colors, high detail"
OB=", stylized animated film look, crisp clean vibrant colors, high detail, single object, no base"
J={
'dino0':("Prehistoric cave woman, warm brown plain skin, long dark braid, golden leopard fur tunic, brown fur boots, tooth necklace, leather pouch",ST),
'dino1':("Prehistoric cave man, sturdy build, fair plain skin, wild ginger hair and short beard, orange tiger fur tunic over one shoulder, leather belt, holding a stone tipped wooden spear upright",ST),
'dino2':("Prehistoric teenage boy, tan plain skin, messy brown hair, grey wolf fur vest and hide shorts, bone necklace, excited grin",ST),
'dino3':("Prehistoric elder woman shaman, deep brown plain skin, silver hair with colorful feathers, cream fur cloak, red beads, wooden staff",ST),
'egypt0':("Ancient Egyptian pharaoh, bronze plain skin, blue and gold striped nemes headdress, wide jeweled collar, white linen kilt with gold belt, sandals, golden crook in hand",ST),
'egypt1':("Ancient Egyptian noble woman, deep brown plain skin, black bob hair with gold beads, kohl eyeliner, elegant pleated white linen dress, turquoise and gold collar, gold bracelets",ST),
'egypt2':("Ancient Egyptian scribe man, brown plain skin, shaved head, white linen robe with teal sash, holding rolled papyrus scroll, sandals, friendly smile",ST),
'egypt3':("Ancient Egyptian merchant woman, golden brown plain skin, long black hair with red headband, coral and white linen dress, carrying a small woven basket of dates",ST),
'cyber0':("Cyberpunk courier woman, light plain skin, short electric blue hair, glowing pink visor goggles on forehead, purple and black jacket with neon trim, cargo pants, chunky white sneakers",ST),
'cyber1':("Cyberpunk musician man, dark brown plain skin, tall hot pink mohawk, big glowing cyan headphones, magenta bomber jacket, black jeans, orange boots",ST),
'cyber2':("Cyberpunk engineer woman, tan plain skin, orange curly hair, round teal glowing glasses, navy blue tech coat with teal light strips, robotic left arm in white and silver, tall boots",ST),
'cyber3':("Cyberpunk businessman with long lavender hair in a ponytail, medium brown plain skin, sleek dark violet long coat with glowing yellow lines, futuristic briefcase, cyan shoes",ST),
'brachio':("Friendly brachiosaurus dinosaur, long raised neck, green skin with darker green spots and cream belly, detailed scales, gentle smile, standing side on",OB),
'trice':("Friendly triceratops dinosaur, orange and terracotta skin with cream belly, patterned frill, detailed scales, standing",OB),
'ptero':("Pteranodon flying dinosaur with wings fully spread gliding, rust red and cream, long beak and crest",OB),
'sphinx':("Great Sphinx of Giza newly built, lion body lying down, pharaoh head with painted blue and gold striped headdress, sandstone blocks",OB),
'camel':("Friendly camel standing, colorful red and turquoise woven saddle blanket with gold tassels, bridle",OB),
'boat':("Ancient Egyptian wooden Nile sailing boat, curved papyrus shaped prow, large cream triangular sail with a red stripe, oars and clay jars on deck",OB),
'temple':("Ancient Egyptian temple facade, two tall sloped pylon towers with painted hieroglyphs in red blue and gold, central columned gateway, flags on poles, sandstone",OB),
'car1':("Futuristic flying sports car, no wheels, glossy hot pink body, dark glass canopy, glowing cyan hover engines underneath, side view",OB),
'car2':("Futuristic flying taxi, no wheels, glossy yellow and black boxy body, roof sign light, glowing cyan hover engines underneath",OB),
'stall1':("Cyberpunk street food ramen stall, pink and white striped awning, glowing paper lanterns, counter with stools, steaming pots, neon tube lights, no text",OB),
'stall2':("Cyberpunk street market gadget stall, teal and white striped awning, shelves of glowing gadgets and bottles, neon tube lights, no text",OB),
'robot':("Cute street vendor robot with round white body, single friendly glowing teal eye screen, orange stripes, small wheels, holding a tray of drinks",OB)}
S=json.load(open('state.json')) if os.path.exists('state.json') else {}
def save(): json.dump(S,open('state.json','w'),indent=1)
def post(b):
    for k in range(40):
        r=call('/v2/text-to-3d',b)
        if r.get('result'): return r['result']
        if 'credit' in str(r).lower(): raise SystemExit(str(r))
        time.sleep(6)
    raise RuntimeError(str(r)[:300])
def run(n):
    s=S.setdefault(n,{}); p,x=J[n]
    try:
        if 'p' not in s: s['p']=post(dict(mode='preview',prompt=(p+x)[:600],ai_model='latest',topology='triangle',target_polycount=60000 if x is ST else 100000,should_remesh=True)); save()
        r=wait(s['p'],900)
        if r.get('status')!='SUCCEEDED': s['err']=str(r.get('task_error')); save(); return
        if 'r' not in s: s['r']=post(dict(mode='refine',preview_task_id=s['p'],enable_pbr=True,texture_prompt=(p+', crisp clean vibrant colors, animated film look')[:600])); save()
        r=wait(s['r'],900)
        if r.get('status')!='SUCCEEDED': s['err']=str(r.get('task_error')); save(); return
        o=subprocess.run(['curl','-s','-m','120','-o',n+'.glb','-w','%{http_code}',r['model_urls']['glb']],capture_output=True,text=True).stdout; s['done']=o; save(); print(n,o,flush=True)
    except Exception as e: s['err']=str(e)[:300]; save(); print(n,e,flush=True)
if __name__=='__main__':
    with ThreadPoolExecutor(8) as ex: list(ex.map(run,sys.argv[1:] or J))
    print('ALL',call('/v1/balance'))
