import sys
from PIL import Image, ImageDraw
out=sys.argv[1]; cols=int(sys.argv[2]); ts=sys.argv[3:]
ims=[Image.open(f'out/stills/t_{t}.jpg') for t in ts]
w,h=ims[0].size; rows=(len(ims)+cols-1)//cols
S=Image.new('RGB',(cols*w,rows*h),'black'); d=ImageDraw.Draw(S)
for i,(im,t) in enumerate(zip(ims,ts)):
    x,y=(i%cols)*w,(i//cols)*h; S.paste(im,(x,y)); d.rectangle([x,y,x+70,y+22],fill='black'); d.text((x+4,y+4),t,fill='yellow')
S.save(out,quality=85)
