import json,subprocess,sys,time
A='https://api.meshy.ai/openapi'
def call(p,body=None):
    c=['curl','-s','-m','40',A+p]+(['-H','Content-Type: application/json','-d',json.dumps(body)] if body else [])
    o=subprocess.run(c,capture_output=True,text=True).stdout
    try: return json.loads(o)
    except Exception: return {'raw':o[:300]}
def wait(i,t=100):
    e=time.time()+t
    while time.time()<e:
        r=call('/v2/text-to-3d/'+i)
        if r.get('status') in('SUCCEEDED','FAILED','CANCELED'): return r
        time.sleep(4)
    return r
