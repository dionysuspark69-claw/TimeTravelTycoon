import sys; sys.path.insert(0,'..')
from k2 import *
def imp(path,h=None,L=None,rz=0):
    pre=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); new=[o for o in bpy.data.objects if o not in pre]
    ms=[o for o in new if o.type=='MESH']; bpy.context.view_layer.update()
    P=[o.matrix_world@v.co for o in ms for v in o.data.vertices]; mn=[min(p[i] for p in P) for i in range(3)]; mx=[max(p[i] for p in P) for i in range(3)]
    s=(h/(mx[2]-mn[2])) if h else L/(mx[0]-mn[0]); e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e)
    T=Matrix.Scale(s,4)@Matrix.Translation((-(mn[0]+mx[0])/2,-(mn[1]+mx[1])/2,-mn[2]))
    for o in new:
        if o.parent is None: w=o.matrix_world.copy(); o.parent=e; o.matrix_basis=T@w
    e.rotation_euler[2]=rz; return e,[ (mx[i]-mn[i])*s for i in range(3)]
if __name__=='__main__':
    n=sys.argv[1].split(','); reset(); world('#a8c4dc',.8); light('SUN',(-6,-9,9),4,'#ffe0b0'); light('AREA',(6,2,5),300,'#ffc090',3); light('AREA',(-2,-8,3),120,'#ffffff',4)
    for i,k in enumerate(n):
        e,d=imp(k+'.glb',h=1.8) if k[-1].isdigit() and k[:3] not in("car","sta") else imp(k+".glb",L=1.7); e.location.x=(i-(len(n)-1)/2)*2; print(k,[round(x,2) for x in d])
    kit.camera((0,-16,2),(0,0,.95),2.1*len(n)+.2); kit.render(sys.argv[2],int(560*max(1,len(n)*.6)),int(600 if len(n)==1 else 560*max(1,len(n)*.6)*2.1/(2.1*len(n)+.2)),40)
