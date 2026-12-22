import json,os,sys,time,threading,urllib.request
from m import *
P=[f'{e}{i}' for e in('dino','egypt','cyber') for i in range(4)]
F='rig.json'; R=json.load(open(F)) if os.path.exists(F) else {}; S={**json.load(open('state.json')),**(json.load(open('seer.json')) if os.path.exists('seer.json') else {})}; L=threading.Lock(); G=threading.Semaphore(3)
def save():
    with L: json.dump(R,open(F,'w'),indent=1)
def tid(v): return v if isinstance(v,str) else v.get('refine') or v.get('r') or v.get('id')
def wait1(path,i):
    while True:
        d=call(f'{path}/{i}')
        if d.get('status') in('SUCCEEDED','FAILED','CANCELED','EXPIRED'): return d
        time.sleep(5)
def one(n):
    with G:
        r=R.setdefault(n,{})
        try:
            if 'rig' not in r: r['rig']=call('/v1/rigging',{'input_task_id':tid(S[n]),'height_meters':1.75})['result']; save()
            d=wait1('/v1/rigging',r['rig'])
            if d['status']!='SUCCEEDED': print(n,'RIG',d['status'],d.get('task_error'),flush=True); r.pop('rig'); save(); return
            u=d['result']['basic_animations']['walking_glb_url']; get(u,f'{n}-walk.glb')
            if 'idle' not in r: r['idle']=call('/v1/animations',{'rig_task_id':r['rig'],'action_id':0})['result']; save()
            d=wait1('/v1/animations',r['idle'])
            if d['status']!='SUCCEEDED': print(n,'IDLE',d['status'],d.get('task_error'),flush=True); return
            get(d['result']['animation_glb_url'],f'{n}-idle.glb'); print(n,'ok',flush=True)
        except Exception as e: print(n,'ERR',repr(e)[:300],getattr(e,'read',lambda:b'')()[:300],flush=True)
def get(u,f):
    if not os.path.exists(f): urllib.request.urlretrieve(u,f+'.t'); os.rename(f+'.t',f)
if __name__=='__main__':
    T=[threading.Thread(target=one,args=(n,)) for n in (sys.argv[1:] or P)]; [t.start() for t in T]; [t.join() for t in T]; print('ALL',call('/v1/balance'),flush=True)
