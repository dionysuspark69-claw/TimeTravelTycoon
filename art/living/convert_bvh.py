"""BVH -> compact world rotations at 30 fps, facing +z, for the Meshy skeleton's bones."""
import numpy as np,json,glob,os,base64
MAP=dict(Hips='Hips',Spine02='LowerBack',Spine01='Spine',Spine='Spine1',neck='Neck1',Head='Head')
for s in('Left','Right'):
    for b in('Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase'): MAP[s+b]=s+b
B=list(MAP)
def rd(f):
    T=open(f).read().split('\n'); J=[];st=[];i=0
    while 'MOTION' not in T[i]:
        w=T[i].split()
        if w and w[0] in('ROOT','JOINT'): J.append(dict(n=w[1],p=st[-1] if st else -1)); st.append(len(J)-1)
        elif w and w[0]=='End': st.append(-9)
        elif w and w[0]=='OFFSET' and st[-1]>=0: J[st[-1]]['o']=np.array(list(map(float,w[1:])))
        elif w and w[0]=='OFFSET': J[st[-2]]['end']=np.array(list(map(float,w[1:])))
        elif w and w[0]=='CHANNELS': J[st[-1]]['c']=w[2:]
        elif w and w[0]=='}': st.pop()
        i+=1
    ft=float(T[i+2].split()[-1]); D=np.array([list(map(float,l.split())) for l in T[i+3:] if l.strip()]); return J,D,ft
def ax(a,d):
    c,s=np.cos(np.radians(d)),np.sin(np.radians(d)); o=np.zeros((len(d),3,3)); k='XYZ'.index(a); i,j=(k+1)%3,(k+2)%3; o[:,k,k]=1; o[:,i,i]=o[:,j,j]=c; o[:,i,j]=-s; o[:,j,i]=s; return o
def quat(R):
    q=np.empty((len(R),4)); t=np.trace(R,axis1=1,axis2=2)
    K=np.empty((len(R),4,4)); 
    m=R; K[:,0,0]=m[:,0,0]-m[:,1,1]-m[:,2,2]; K[:,1,1]=m[:,1,1]-m[:,0,0]-m[:,2,2]; K[:,2,2]=m[:,2,2]-m[:,0,0]-m[:,1,1]; K[:,3,3]=t
    K[:,0,1]=K[:,1,0]=m[:,1,0]+m[:,0,1]; K[:,0,2]=K[:,2,0]=m[:,2,0]+m[:,0,2]; K[:,1,2]=K[:,2,1]=m[:,2,1]+m[:,1,2]; K[:,0,3]=K[:,3,0]=m[:,2,1]-m[:,1,2]; K[:,1,3]=K[:,3,1]=m[:,0,2]-m[:,2,0]; K[:,2,3]=K[:,3,2]=m[:,1,0]-m[:,0,1]
    w,v=np.linalg.eigh(K/3); return v[:,:,3]
out={}; blob=b''
for f in sorted(glob.glob('bvh/*.bvh')):
    n=os.path.basename(f)[:-4]
    if os.path.getsize(f)<1000: print('empty',n); continue
    J,D,ft=rd(f); D=D[1:]; st=max(1,round((1/30)/ft)); D=D[::st][:1500]; W=[];k=0;P=None
    for j in J:
        R=np.eye(3)[None].repeat(len(D),0)
        for c in j['c']:
            if 'rot' in c: R=R@ax(c[0],D[:,k])
            elif P is None or 1: P=D[:,k-(k%3):k-(k%3)+3] if j['p']<0 else P
            k+=1
        W.append(R if j['p']<0 else W[j['p']]@R)
    N=[j['n'] for j in J]; dirs={}
    for b,s in MAP.items():
        i=N.index(s); ch=[j for j in J if j['p']==i]; o=(ch[-1]['o'] if ch and s not in('Hips','LeftHand','RightHand') else J[i].get('end',np.array([0,1,0.])))
        if np.linalg.norm(o)<1e-6: o=np.array([0,1,0.])
        if s in('LeftHand','RightHand'): o=np.array([1 if s[0]=='L' else -1,0,0.])
        if s=='Hips': o=np.array([0,1,0.])
        dirs[b]=(o/np.linalg.norm(o)).round(4).tolist()
    h=W[N.index('Hips')][:,:,2]; a=h[:max(5,len(h)//8)].mean(0); yaw=np.arctan2(a[0],a[2]); Y=ax('Y',np.array([-np.degrees(yaw)]))[0]
    leg=sum(np.linalg.norm(J[N.index(x)]['o']) for x in('LeftLeg','LeftFoot')); P=(P@Y.T)/leg; P=P-P[0]*[1,0,1]
    Q=np.stack([quat(Y@W[N.index(s)]) for s in MAP.values()],1)
    for t in range(1,len(Q)): fl=(Q[t]*Q[t-1]).sum(1)<0; Q[t][fl]*=-1
    q=(Q*32767).round().astype('<i2').tobytes(); p=P.astype('<f4').tobytes(); out[n]=dict(f=len(Q),q=len(blob),p=len(blob)+len(q)); blob+=q+p; blob+=b'\0'*(-len(blob)%4); out[n]['dirs']=dirs if n=='137_28' else None
    print(n,len(Q)/30,'s move',np.round(P[-1],1),'hip y',P[:,1].mean().round(2))
d=out['137_28']['dirs']; [v.pop('dirs') for v in out.values()]
json.dump(dict(bones=B,dirs=d,clips=out),open('web/mocap.json','w')); open('web/mocap.bin','wb').write(blob); print(len(blob)//1000,'k'); print(d)
