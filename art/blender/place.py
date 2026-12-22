"""Where the Meshy models stand in each scene."""
def dinosaur(put,H):
    put('brachio',(5.9,3.2,H(5.9,3.2)-.08),h=5.1,rz=-1.1); put('trice',(-8.3,-1.2,H(-8.3,-1.2)-.03),h=2.0,rz=.7)
    for x,y,z,h,r in ((-.8,6,5.3,.75,-.5),(1.6,9,6.0,.6,-.3),(9.6,8,5.7,.6,.4)): put('ptero',(x,y,z),h=h,rz=r)
def egypt(put,H):
    put('temple',(7.4,3.2,H(7.4,3.2)-.05),h=4.3,rz=-.12); put('sphinx',(2.7,4.6,H(2.7,4.6)-.1),h=2.7,rz=-.75)
    put('boat',(-8.0,-1.5,-.32),h=2.7,rz=.1); put('camel',(8.7,-.9,H(8.7,-.9)-.02),h=2.1,rz=-.35)
def cyberpunk(put,H,light):
    for n,x,h,r in (('stall1',-8.3,2.5,.25),('stall2',4.6,2.5,-.15),('stall1',8.6,2.4,-.3)): put(n,(x,1.3,0),h=h,rz=r); light('POINT',(x,-.6,1.6),75,'#ffd0a0',.4)
    light('POINT',(2.0,-1.8,1.6),35,'#bfe8ff',.4)
    put('robot',(2.3,-.3,0),h=1.15,rz=-.3)
    for n,x,y,z,h,r in (('car1',-2.6,1.4,3.4,.62,0),('car2',8.4,.6,4.2,.75,0),('car2',1.0,8,5.3,.7,0),('car1',-9.4,1.5,4.4,.5,0)): put(n,(x,y,z),h=h,rz=r)
PLACE=dict(dinosaur=dinosaur,egypt=egypt,cyberpunk=cyberpunk,turn={})
