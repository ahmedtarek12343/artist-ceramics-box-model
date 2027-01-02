"""Two cards for the first picture of the suburb idea: python blender/suburb/cards.py <folder> [s2 doom busS busD drag]   (then look.py web|yard|bus)"""
import json,subprocess,os,sys
S=sys.argv[1]; os.makedirs(S,exist_ok=True); B=S+"/bundle"
if not os.path.exists(B+"/index.html"): subprocess.run(f'npx remotion bundle src/index.ts --out-dir "{B}" --log=error',shell=True,check=True)
flat={"c":0.05,"s":0.5,"t":0.6}; fist={"c":1,"s":0,"t":0}
P={
 "s1":{"span":5,"men":[{"who":"spidey2","face":1,"at":[0,0.6],"pose":{"turn":30,"headTurn":22,"lean":4,"head":-4,"legR":[30,34],"legL":[-24,10]},"hands":{"armR":[0.42,1.3],"armL":[-0.55,-0.75]},"fingR":{"c":0.55,"s":0.3,"t":0.9},"fingL":{"c":0.9,"s":0,"t":0.2},"gaze":[0.3,1]}]},
 "s2":{"span":5,"men":[{"who":"spidey2","face":1,"at":[0,0.6],"pose":{"turn":10,"headTurn":14,"lean":-4,"head":6,"legR":[16,10],"legL":[-18,-4]},"hands":{"armR":[0.5,1.25],"armL":[-0.6,-0.7]},"fingR":{"c":0.55,"s":0.3,"t":0.9},"fingL":{"c":0.9,"s":0,"t":0.2},"gaze":[0.3,1]}]},
 "s3":{"span":5,"men":[{"who":"spidey2","face":1,"at":[0,0.6],"pose":{"turn":34,"headTurn":26,"lean":10,"head":-12,"legR":[38,50],"legL":[-26,24]},"hands":{"armR":[0.5,1.25],"armL":[-0.85,-0.35]},"fingR":{"c":0.55,"s":0.3,"t":0.9},"fingL":{"c":0.9,"s":0,"t":0.2},"gaze":[0.3,1]}]},
 "busS":{"span":5,"men":[{"who":"spidey2","face":1,"at":[0,0.6],"pose":{"turn":8,"headTurn":30,"head":7},"hands":{"armR":[0.16,-1.0],"armL":[-0.2,-1.0]},"fingR":fist,"fingL":fist,"gaze":[1,0.1]}]},
 "busD":{"span":5,"men":[{"who":"doom2","face":1,"at":[0,0.9],"pose":{"turn":0,"headTurn":4,"head":0},"hands":{"armR":[0.16,-1.0],"armL":[-0.16,-1.0]},"fingR":fist,"fingL":fist,"gaze":[-1,0],"brow":1,"mood":"angry"}]},
 "drag":{"span":6.4,"men":[{"who":"spidey2","face":1,"at":[-0.5,0.5],"rot":22,"pose":{"turn":36,"headTurn":20,"lean":-6,"head":10,"legR":[72,78],"legL":[58,66]},"hands":{"armR":[0.3,1.3],"armL":[-0.9,0.1]},"fingR":fist,"fingL":flat,"gaze":[0.5,-0.6]}]},
 "doom":{"span":5,"men":[{"who":"doom2","face":-1,"at":[0,0.9],"pose":{"turn":14,"headTurn":18,"lean":0,"head":9,"legR":[7,1],"legL":[-7,-1]},"fingR":flat,"fingL":flat,"gaze":[0.6,0.9],"brow":0.8,"wind":0.15}]},
}
for k in (sys.argv[2:] or P):
  for p in ("color","matte"):
    f=f"{S}/{k}-{p}"; json.dump({**P[k],"only":0,"pass":p},open(f+".json","w"))
    r=subprocess.run(f'npx remotion still "{B}" NextLook "{f}.png" --props="{f}.json" --gl=angle --log=error',shell=True,capture_output=True,text=True,encoding="utf-8"); print(k,p,os.path.exists(f+".png"),r.stderr[-300:])
