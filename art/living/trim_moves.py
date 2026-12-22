"""Cuts the converted recordings down to what the game uses: 15 poses a second, walks as seamless loops."""
import json,numpy as np
m=json.load(open('web/mocap.json')); b=open('web/mocap.bin','rb').read(); B=m['bones']; n=len(B)
def clip(k): c=m['clips'][k]; return np.frombuffer(b,'<i2',c['f']*n*4,c['q']).reshape(-1,n,4)/32767., np.frombuffer(b,'<f4',c['f']*3,c['p']).reshape(-1,3).astype(float)
def nl(a,b_,t):
    s=np.sign((a*b_).sum(-1,keepdims=True)); s[s==0]=1; q=a*(1-t)+b_*s*t; return q/np.linalg.norm(q,axis=-1,keepdims=True)
def mul(a,b_):
    x,y,z,w=np.moveaxis(a,-1,0); X,Y,Z,W=np.moveaxis(b_,-1,0); return np.stack([w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z],-1)
out={}; blob=b''
def add(name,Q,P,**k):
    global blob
    for t in range(1,len(Q)): f=(Q[t]*Q[t-1]).sum(1)<0; Q[t][f]*=-1
    q=(Q*32767).round().astype('<i2').tobytes(); p=(P*4000).round().clip(-32767,32767).astype('<i2').tobytes(); out[name]=dict(n=len(Q),q=len(blob),p=len(blob)+len(q),**k); blob+=q+p
STAND=dict(lady=('137_23',1,16),strong=('137_41',1,16),talk=('18_08',8.5,8.5),teen=('137_19',1,16),normal=('137_28',1,16),bus=('40_10',1,18),happy=('79_69',.8,5),wave=('113_27',.1,2.8),old=('137_32',2,14))
for k,(c,a,l) in STAND.items():
    Q,P=clip(c); i=slice(int(a*30),int((a+l)*30),2); p=P[i].copy(); p[:,[0,2]]-=p[0,[0,2]]; add(k,Q[i].copy(),p,fps=15)
for k,c,lo,hi in(('walkLady','137_24',2,7),('walkStrong','137_42',3,15),('walk','137_29',2,7),('walkTeen','137_20',2,7),('walkOld','137_33',4,20)):
    Q,P=clip(c); best=None
    for a in range(lo*30,hi*30-24,1):
        for L in range(30,70):
            if a+L+6>=hi*30: break
            d=sum((1-np.abs((Q[a+j]*Q[a+L+j]).sum(1))).sum() for j in(0,3))
            sp=np.linalg.norm((P[a+L]-P[a])[[0,2]])
            if sp<.5: continue
            if best is None or d<best[0]: best=(d,a,L)
    d,a,L=best; q=Q[a:a+L].copy(); p=P[a:a+L].copy(); v=(P[a+L]-P[a])
    # face forward, take out the travel, spread what's left of the seam over the cycle
    h=np.arctan2(v[0],v[2]); y=np.array([0,np.sin(-h/2),0,np.cos(h/2)])
    for t in range(L): q[t]=nl(q[t],q[t] if t==0 else nl(q[t],Q[a+t-L] if a+t-L>=0 else q[t],1) , max(0,(t-L+8)/8)*1.0) if t>L-8 else q[t]
    q=mul(np.broadcast_to(y,q.shape),q); p=p-P[a]-np.outer(np.arange(L)/L,v); p[:,1]+=P[a,1]; c_,s_=np.cos(-h),np.sin(-h); X=p[:,0]*c_+p[:,2]*s_; Z=-p[:,0]*s_+p[:,2]*c_; p[:,0]=X; p[:,2]=Z
    add(k,q,p,fps=30,loop=1,stride=round(float(np.hypot(v[0],v[2])),4)); print(k,'frames',L,'mismatch',round(d,3),'stride',out[k]['stride'],'speed',round(out[k]['stride']/L*30,2))
json.dump(dict(bones=B,dirs=m['dirs'],clips=out),open('moves.json','w')); open('moves.bin','wb').write(blob); print(len(blob)//1000,'k',{k:round(v['n']/v['fps'],1) for k,v in out.items()})
