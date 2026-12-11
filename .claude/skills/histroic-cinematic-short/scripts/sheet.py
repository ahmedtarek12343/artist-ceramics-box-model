import sys,glob,re
from PIL import Image,ImageDraw
d=sys.argv[1]; out=sys.argv[2]; frames=[int(x) for x in sys.argv[3].split(',')]; cols=int(sys.argv[4]) if len(sys.argv)>4 else 6; sc=float(sys.argv[5]) if len(sys.argv)>5 else 0.5
ims=[(f,Image.open(f'{d}/s{f}.png').convert('RGB')) for f in frames]
w,h=ims[0][1].size; W,H=int(w*sc),int(h*sc)
rows=(len(ims)+cols-1)//cols
sheet=Image.new('RGB',(cols*(W+4),rows*(H+4)),'white'); dr=ImageDraw.Draw(sheet)
for i,(f,im) in enumerate(ims):
    x=(i%cols)*(W+4); y=(i//cols)*(H+4)
    sheet.paste(im.resize((W,H)),(x,y)); dr.rectangle([x,y,x+40,y+16],fill='black'); dr.text((x+3,y+2),str(f),fill='yellow')
sheet.save(out,quality=85); print(sheet.size)
