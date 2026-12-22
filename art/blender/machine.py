"""The time machine, drawn at the scene's own camera, light and size so it is exactly as soft as the picture behind it.
python machine.py day|night lo|hi"""
import sys
from canopy import *
from look import imp
def glow(k):
    """Lights the windows and dial by brightening the pale parts of the painted texture."""
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        N=m.node_tree.nodes; L=m.node_tree.links; b=next((n for n in N if n.type=='BSDF_PRINCIPLED'),None)
        if not b or not b.inputs['Base Color'].is_linked: continue
        c=b.inputs['Base Color'].links[0].from_socket; g=N.new('ShaderNodeRGBToBW'); L.new(c,g.inputs[0]); r=N.new('ShaderNodeMapRange'); r.inputs[1].default_value=.26; r.inputs[2].default_value=.46; r.inputs[4].default_value=k; L.new(g.outputs[0],r.inputs[0])
        t=N.new('ShaderNodeMix'); t.data_type='RGBA'; t.blend_type='MULTIPLY'; t.inputs[0].default_value=1; L.new(c,t.inputs[6]); t.inputs[7].default_value=rgb('#ffd08a'); L.new(t.outputs[2],b.inputs['Emission Color']); L.new(r.outputs[0],b.inputs['Emission Strength'])
if __name__=='__main__':
    time_,q=sys.argv[1:3]; night=time_=='night'; hi=q=='hi'
    for n,p,h,bd in(('main',(0,-1.3,.17),3.3,(.4,.6,.2,.8)),('gate',(3.3,-1.0,.18),2.42,(.58,.76,.2,.75))):
        reset(); sky(night); e,d=imp('meshy/tm2.glb',h=h); e.location=p; glow(2.6 if night else .4); print(n,d)
        cam(); r=bpy.context.scene.render; r.use_border=True; r.use_crop_to_border=False; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=bd
        render(f'o2/machine-{time_}-{n}.png',*((1920,883) if hi else (1280,589)),96 if hi else 24)
