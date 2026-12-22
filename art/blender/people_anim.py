"""Renders every passenger walking and standing.  python people_anim.py <era> [person numbers] -> o3/<name>-<w|i>NN.png
Needs the rigged Meshy files (<name>-walk.glb, <name>-idle.glb) in meshy/."""
import os,sys,time
import numpy as np
from scenes import *
import scenes2, scenes3
import bmesh
from mathutils import Quaternion
N=12
def load(f,turn):
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); new=[o for o in bpy.data.objects if o not in before]
    for o in [o for o in new if o.type=='MESH' and o.name.startswith('Icosphere')]: new.remove(o); bpy.data.objects.remove(o)
    e=bpy.data.objects.new('turn',None); bpy.context.collection.objects.link(e)
    for o in new:
        if not o.parent: o.parent=e
    e.rotation_euler[2]=turn; arm=next(o for o in new if o.type=='ARMATURE'); return e,new,arm.animation_data.action.frame_range
# Long clothes take shorter steps, and an arm that carries something hardly swings.
LEGS=dict(egypt1=.5,egypt2=.75,egypt3=.5,dino3=.7,cyber3=.85,cyber0=.85,rome0=.75,rome2=.5,med1=.42,vik4=.5,ren1=.42,west0=.85); HOLD=dict(dino1=.12,dino3=.12,egypt0=.12,egypt2=.35,egypt3=.3,cyber3=.3,rome3=.12,med1=.15,rome2=.2,vik4=.15)
# Staffs: (height, x, y) along each one, and where its head starts.
FREE=dict(ren1=.15,ind2=.3,med1=.15,rome2=.2,vik4=.15,egypt1=.15,egypt3=.15,cyber0=.2)
STAFF=dict(dino1=([(0,-.343,-.18),(1.75,-.343,-.18)],.034,1.38,-.27),dino3=([(0,-.257,-.2),(.4,-.265,-.205),(1.25,-.335,-.17)],.036,1.18,-.275),egypt0=([(0,-.15,.01),(.13,-.158,0),(.73,-.205,-.115),(1.23,-.257,-.2)],.026,1.14,-.215))
def fix_staff(n,new):
    """Holds the staff to the hand alone, so it stays straight."""
    o=next(o for o in new if o.type=='MESH'); keep=set(range(len(o.data.vertices)))
    if n not in STAFF: return keep
    L,r,top,xmax=STAFF[n]; zs=[p[0] for p in L]; pick=[]
    for v in o.data.vertices:
        p=o.matrix_world@v.co; x=np.interp(p.z,zs,[q[1] for q in L]); y=np.interp(p.z,zs,[q[2] for q in L])
        if (p.z<top and math.hypot(p.x-x,p.y-y)<r) or (p.z>=top and p.x<xmax and p.y<-.1): pick.append(v.index)
    for g in o.vertex_groups: g.remove(pick)
    o.vertex_groups['RightHand'].add(pick,1,'REPLACE'); P=set(pick)
    # cut it loose from the foot it was modelled against
    bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); M=o.matrix_world
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if 0<sum(v.index in P for v in f.verts)<len(f.verts) and min((M@v.co).z for v in f.verts)<.6],context='FACES_ONLY'); bm.to_mesh(o.data); bm.free(); return keep-P
def lowest(new,keep=None):
    o=next(o for o in new if o.type=='MESH'); q=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m=q.to_mesh(); c=np.empty(len(m.vertices)*3); m.vertices.foreach_get('co',c); c=c.reshape(-1,3)
    M=np.array(q.matrix_world); z=c@M[2,:3]+M[2,3]; q.to_mesh_clear(); z=z[sorted(keep)] if keep else z; return z.min(),z.max()
def amount(n,b):
    if 'Leg' in b or 'Foot' in b or 'Toe' in b: return LEGS.get(n,1)
    if 'Arm' in b or 'Hand' in b or 'Shoulder' in b: return HOLD.get(n,.5) if b.startswith('Right') else FREE.get(n,.5)
    return .6
def nudge(arm,bone,axis,deg):
    pb=arm.pose.bones[bone]; W=arm.matrix_world; M=W@pb.matrix; h=M.translation.copy()
    pb.matrix=W.inverted()@Matrix.Translation(h)@Matrix.Rotation(math.radians(deg),4,axis)@Matrix.Translation(-h)@M; bpy.context.view_layer.update()
if __name__=='__main__':
    era=sys.argv[1]; who=sys.argv[2] if len(sys.argv)>2 else '0123'; test=len(sys.argv)>3; os.makedirs('o3',exist_ok=True); getattr(scenes3,era)(); sc=bpy.context.scene
    for o in list(bpy.data.objects):
        if o.type in('MESH','CURVE') or (o.type=='LIGHT' and o.data.type=='POINT'): bpy.data.objects.remove(o)
    if era=='cyberpunk': light('AREA',(0,-6,4),220,'#d8c8ff',4)
    light('AREA',(-2,-7,3),90,'#fff4e4',4); cam(t=(0,0,.93),width=1.3); sc.camera.data.sensor_fit="HORIZONTAL"; sc.render.use_persistent_data=True
    for i in who:
        n=dict(dinosaur='dino',egypt='egypt',cyberpunk='cyber',medieval='med',viking='vik',renaissance='ren',industrial='ind',wildwest='west').get(era,era)+i; e,new,(a,b)=load(f'meshy/{n}-walk.glb',0)
        arm=next(o for o in new if o.type=='ARMATURE'); arm.data.pose_position='REST'; bpy.context.view_layer.update(); keep=fix_staff(n,new); lo,hi=lowest(new); S=1.75/(hi-lo); arm.data.pose_position='POSE'
        steps=[]
        for j in range(N):
            t=a+(b-a)*j/N; sc.frame_set(int(t),subframe=t%1); steps.append({p.name:(p.location.copy(),p.matrix_basis.to_quaternion()) for p in arm.pose.bones})
        arm.animation_data_clear(); e.scale=(S,)*3; I=Quaternion()
        for k in 'wi':
            e.rotation_euler[2]=.95 if k=='w' else .25
            for j in ((0,3,8) if test and k=='w' else (0,11) if test else range(N)):
                for p in arm.pose.bones:
                    p.rotation_mode='QUATERNION'; q=steps[j][p.name] if k=='w' else (Vector(),I); f=amount(n,p.name); p.rotation_quaternion=I.slerp(q[1],f); p.location=q[0]*f; p.scale=(1,1,1)
                bpy.context.view_layer.update()
                if k=='i':
                    u=-math.cos(math.pi*j/(N-1)); nudge(arm,'Spine02','Y',.9*u); nudge(arm,'Spine01','X',-.9*u); nudge(arm,'Head','Z',8*u); nudge(arm,'LeftArm','Y',-1.6*u)
                e.location=(0,0,0); bpy.context.view_layer.update(); e.location.z=-lowest(new,keep)[0]; out=f'o3/{n}-{k}{j:02d}.png'; render(out,200,300,40); print(out,flush=True)
        for o in new+[e]: bpy.data.objects.remove(o)
        bpy.ops.outliner.orphans_purge(do_recursive=True)
    open(f'o3/{era}{who}.done','w')
