# fit-warvet.py RAW OUT stretch topshare (Militant Monkeys, Paul 2026-12-15: "mid" = 1.04 0.4): 9:16 from a taller picture: widen by stretch, then trim the extra height (topshare of it from the top).
import sys
from PIL import Image
raw,out,st,top=sys.argv[1],sys.argv[2],float(sys.argv[3]),float(sys.argv[4])
im=Image.open(raw).convert('RGB');w,h=im.size
W=round(w*st);im=im.resize((W,h),Image.LANCZOS)
H=round(W*16/9)
if H>h: H=h;W2=round(h*9/16);x=(W-W2)//2;im=im.crop((x,0,x+W2,h))
else:
  cut=h-H;y=round(cut*top);im=im.crop((0,y,W,y+H))
im.save(out)
