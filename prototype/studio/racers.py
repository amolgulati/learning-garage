"""New unlockable racers, built with the game's own modelling helpers. Usage: people.py name... [--fast]"""
import sys,os,time
names=[a for a in sys.argv[1:] if a!='--fast'];fast='--fast' in sys.argv
sys.argv=['x','--']
exec(open('mockup/studio/models.py').read())
if fast: scene.cycles.samples=16;scene.render.resolution_percentage=45
black=mat("10131f",0.5,0.22);chrome=mat("cfd8ea",0.9,0.14);green=mat("12c25a",0.05,0.3);dgreen=mat("067a48",0.05,0.35);belly=mat("d8f58a",0,0.4)
lava=mat("ff3a00",0,0.35,1.0);hot=mat("ffb300",0,0.35,1.1);rock=mat("3b3044",0.05,0.62);rock2=mat("5a4a63",0.05,0.6)
pink=mat("ff2f9d",0.15,0.2);purple=mat("5b1fd6",0.25,0.2);neon=mat("ff3b30",0,0.2,4);volt=mat("ffc400",0,0.3,.9);tan=mat("8d4a2b",0,0.5)
def cone(m,p,q,r,r2=0.0,v=32,e=0.02):
    d=Vector(q)-Vector(p)
    b.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r2,depth=d.length,location=Vector(p)+d*.5)
    return finish(m,d.to_track_quat("Z","Y").to_euler(),e)
def boots(m,sole,trim,leg,w=0.55):
    for i in[-1,1]:
        x=w*i
        pipe(leg,(i*.33,0,.98),(x,0,.4),.27,.1)
        box(m,(x,-.139,.3),(.76,1.16,.55),.23);box(sole,(x,-.12,.11),(.84,1.26,.23),.1);box(trim,(x,-.32,.5),(.6,.2,.16),.07)
def arm(i,sleeve,cuff,glove,up,r=.22):
    s=(i*.5,0,1.72);e=(i*1.12,-.2,1.62 if up else 1.35);h=(i*1.42,-.55,2.2) if up else (i*1.0,-.62,1.12)
    tube(sleeve,[s,e,h],r);pipe(cuff,Vector(e).lerp(Vector(h),.55),Vector(e).lerp(Vector(h),.8),r+.08,.05);ball(glove,h,.34)
    for k in range(3): ball(glove,(h[0]-.17+k*.17,h[1]-.24,h[2]+.1),(.12,.14,.17))
def eyes(y,z,dx,sx,sz,iris,brow,tilt=.42):
    for i in[-1,1]:
        ball(white,(i*dx,y,z),(sx,.16,sz));ball(iris,(i*dx*.9,y-.12,z-.02),(sx*.58,.08,sz*.66));ball(ink,(i*dx*.88,y-.16,z),(sx*.36,.06,sz*.48));ball(white,(i*dx*.88-.07,y-.215,z+sz*.25),.065)
        box(brow,(i*dx,y-.1,z+sz*.92),(sx*2.3,.26,.17),.07,(0,-i*tilt,0))
def smirk(y,z,w=.4):
    tube(ink,[(-w*.7,y+.05,z+.02),(0,y,z-.07),(w,y+.06,z+.15)],.05)
def rex():
    # dinosaur stunt driver: goggles up, flame crest, jet pack
    ball(green,(0,0,3.35),(1.22,1.1,1.05));ball(green,(0,-.75,2.95),(.98,.86,.62));ball(belly,(0,-.8,2.7),(.86,.78,.4))
    for i in[-1,1]: ball(dgreen,(i*.3,-1.53,3.2),(.1,.07,.07))
    box(ink,(0,-1.2,2.77),(1.35,.7,.09),.04)
    for k in range(-3,4): cone(white,(k*.2,-1.56+abs(k)*.055,2.8),(k*.2,-1.6+abs(k)*.055,2.6),.095)
    eyes(-.86,3.65,.47,.33,.35,gold,dgreen,.4)
    for k,(y,z,s) in enumerate([(-.55,4.25,.5),(-.05,4.45,.72),(.5,4.3,.66),(.9,3.8,.55)]): cone(lava if k%2 else orange,(0,y,z-.15),(0,y+.35,z+s),.3)
    pipe(black,(-1.2,-.3,4.1),(1.2,-.3,4.1),.14,.05)
    for i in[-1,1]:
        pipe(chrome,(i*.5,-.62,4.2),(i*.5,-.9,4.28),.38,.06);pipe(glow,(i*.5,-.88,4.27),(i*.5,-.95,4.29),.29,.02)
    ball(black,(0,0,1.45),(.76,.56,.8));ball(belly,(0,-.22,1.4),(.52,.42,.62));box(red,(-.5,-.3,1.6),(.42,.62,1.05),.14);box(red,(.5,-.3,1.6),(.42,.62,1.05),.14);pipe(gold,(0,0,.92),(0,0,1.08),.66,.06)
    for i in[-1,1]:
        pipe(chrome,(i*.62,.62,1.2),(i*.62,.62,2.35),.3,.12);cone(lava,(i*.62,.62,1.2),(i*.7,.62,.35),.27);cone(hot,(i*.62,.55,1.2),(i*.66,.5,.65),.17)
    tube(green,[(0,.5,1.1),(1.1,.75,.65),(1.95,.5,.95),(2.2,.3,1.5)],.24);cone(lava,(2.17,.32,1.4),(2.25,.25,2.1),.27)
    boots(black,red,gold,dgreen);arm(-1,green,red,green,False);arm(1,green,red,green,True)
def nova():
    # space racer with a glowing visor and star crest
    ball(white,(0,0,3.3),(1.4,1.2,1.32));ball(purple,(0,.12,3.42),(1.43,1.15,1.28));ball(black,(0,-.36,3.2),(1.24,.98,.92));ball(tan,(0,-.44,3.14),(1.12,.94,.86))
    eyes(-1.3,3.2,.44,.32,.37,violet,brown,.3);smirk(-1.38,2.68,.3)
    ball(tan,(0,-1.4,2.97),(.11,.09,.07))
    box(pink,(0,-1.05,3.98),(2.0,.5,.36),.17);box(glow,(0,-1.31,3.98),(1.7,.08,.2),.035)
    for a,s in[(-.62,1.0),(0,1.5),(.62,1.0)]: cone(pink if a else glow,(sin(a)*1.0,.1,3.35+cos(a)*1.0),(sin(a)*(1.1+s*.75),.25,3.35+cos(a)*(1.1+s*.75)),.27,0,4)
    for i in[-1,1]:
        pipe(pink,(i*1.25,-.1,3.2),(i*1.56,-.1,3.2),.46,.1);pipe(glow,(i*1.54,-.1,3.2),(i*1.6,-.1,3.2),.26,.02)
        cone(purple,(i*.5,.5,1.9),(i*2.05,.9,2.75),.34,0,4);cone(glow,(i*.5,.55,1.5),(i*1.8,.95,1.75),.2,0,4)
    ball(purple,(0,0,1.42),(.68,.5,.8));ball(white,(0,-.1,1.65),(.72,.5,.5))
    for k in range(5):
        a=k*2*pi/5;cone(gold,(0,-.62,1.62),(sin(a)*.3,-.62,1.62+cos(a)*.3),.13,0,12)
    pipe(pink,(0,0,.92),(0,0,1.1),.62,.06);boots(white,glow,pink,purple);arm(-1,purple,glow,white,True);arm(1,purple,glow,white,False)
def cinder():
    # lava golem: dark rock plates over a glowing core
    ball(lava,(0,0,3.2),(1.18,.98,1.02))
    for x,y,z,sx,sy,sz,r in[(0,-.15,3.98,1.9,1.5,.62,0),(-.98,-.1,3.35,.75,1.5,.95,.15),(.98,-.1,3.35,.75,1.5,.95,-.15),(0,-.4,2.42,1.75,1.35,.6,0),(-.62,-.72,2.86,.72,.62,.42,.1),(.62,-.72,2.86,.72,.62,.42,-.1),(0,.6,3.2,1.8,.9,1.6,0)]: box(rock if abs(x)<.7 else rock2,(x,y,z),(sx,sy,sz),.17,(0,r,0))
    for i in[-1,1]:
        box(ink,(i*.42,-.93,3.34),(.66,.3,.5),.1);box(hot,(i*.42,-1.07,3.31),(.44,.14,.3),.08,(0,-i*.3,0));box(rock2,(i*.46,-1.05,3.62),(.86,.42,.24),.08,(0,-i*.36,0))
        cone(rock2,(i*.75,0,4.1),(i*1.35,.1,5.0),.36,0,7);cone(lava,(i*1.14,.06,4.66),(i*1.4,.1,5.1),.15,0,7)
    box(hot,(0,-1.07,2.62),(.82,.14,.13),.05)
    for k in range(-1,2): box(rock2,(k*.27,-1.12,2.62),(.09,.12,.2),.02)
    for k,(x,z) in enumerate([(-.35,.5),(0,.85),(.35,.55)]): cone(lava if k!=1 else hot,(x,.05,4.2),(x*1.4,.1,4.35+z),.27)
    ball(lava,(0,0,1.45),(.72,.55,.78))
    for x,z,sx,sz in[(-.42,1.8,.74,.6),(.42,1.8,.74,.6),(-.36,1.15,.6,.52),(.36,1.15,.6,.52)]: box(rock,(x,-.2,z),(sx,.95,sz),.13)
    cone(hot,(0,-.72,1.5),(0,-.86,1.5),.24,.16,6)
    boots(rock2,lava,rock,rock,.6)
    for i in[-1,1]:
        ball(rock2,(i*.98,0,1.98),(.42,.42,.4));h=(i*1.62,-.4,2.15) if i>0 else (i*1.3,-.5,1.0);tube(lava,[(i*.9,0,1.85),(i*1.35,-.2,1.6),h],.2);box(rock,h,(.86,.84,.8),.2,(0,.2*i,0))
        for k in range(3): box(rock2,(h[0]-.25+k*.25,h[1]-.45,h[2]+.08),(.2,.2,.36),.06)
def volt_():
    # night racer: black armour, slit visor, lightning
    ball(black,(0,0,3.25),(1.3,1.15,1.2));box(ink,(0,-.62,3.25),(1.95,1.1,.72),.32)
    for i in[-1,1]:
        box(volt,(i*.45,-1.2,3.27),(.7,.1,.25),.045,(0,-i*.36,0));cone(chrome,(i*.85,.05,3.9),(i*1.75,.35,5.0),.3,0,4);cone(volt,(i*.62,-.15,4.15),(i*1.0,.05,4.95),.17,0,4)
        box(chrome,(i*.78,-.86,2.72),(.62,.5,.36),.12,(0,-i*.35,0));pipe(volt,(i*1.22,-.15,3.2),(i*1.38,-.15,3.2),.33,.05);pipe(black,(i*1.36,-.15,3.2),(i*1.44,-.15,3.2),.2,.03)
        box(chrome,(i*.86,0,2.02),(.72,.85,.4),.15,(0,i*.4,0));cone(volt,(i*1.1,0,2.1),(i*1.72,.1,2.62),.17,0,4)
    box(chrome,(0,-.98,2.6),(.86,.44,.44),.12)
    for k in(-1,0,1): box(volt,(k*.2,-1.21,2.6),(.08,.06,.26),.025);box(volt,(0,-.55,4.25),(.16,1.1,.3),.06,(.5,0,0))
    ball(black,(0,0,1.42),(.7,.52,.8));box(ink,(0,-.3,1.6),(1.05,.6,.75),.18)
    box(volt,(.03,-.63,1.8),(.19,.1,.48),.02,(0,.55,0));box(volt,(.0,-.63,1.6),(.5,.1,.15),.02,(0,-.2,0));box(volt,(-.03,-.63,1.4),(.19,.1,.48),.02,(0,.55,0))
    pipe(chrome,(0,0,.92),(0,0,1.07),.62,.05)
    ball(red,(-1.15,.5,1.95),(1.35,.12,.3),(0,.2,.1));ball(red,(-1.05,.55,1.6),(1.2,.12,.22),(0,.45,.07));pipe(red,(0,0,2.0),(0,0,2.22),.7,.08)
    boots(black,volt,chrome,black);arm(-1,black,volt,black,False);arm(1,black,volt,black,True)
for n in names:
    t=time.time();{'rex':rex,'nova':nova,'cinder':cinder,'volt':volt_}[n]();render(n,900,990,5.9,(0.05,-.2,2.45),-11,4,True);print(n,time.time()-t,flush=True)
