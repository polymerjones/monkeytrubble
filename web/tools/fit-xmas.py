# fit-xmas.py OUTDIR: the New Year's Tournament puzzle set (Paul 2026-12-17) as 9:16 JPEGs named xmas-<card>.jpg, from
# web/tools/puzzle-frames.json: Paul's frames (zoom, cx, bottom) cut from the full-size Christmas cards, and the Codex 9:16
# extensions (source/art/puzzles/xmas/<card>.png), framed by Paul in the lab like the rest (no frame yet: fitted to exactly 9:16 (a taller one is trimmed from the top, as the lab starts, a
# wider one is cut evenly at the sides). Run from web/.
import json, os, sys
from PIL import Image, ImageDraw, ImageFilter
import random
def sky(im):  # as holo-lab/puzzle-framing.html: each column's colour from the top 40 rows, blurred, light snow; as tall as the picture
    W,H=im.size;row=im.crop((0,0,W,40)).resize((W,1),Image.BOX);c=row.resize((W+120,H+120)).crop((60,60,W+60,H+60)).filter(ImageFilter.GaussianBlur(30))
    rnd=random.Random(7);d=ImageDraw.Draw(c)
    for _ in range(int(W*H/2500)):
        r=rnd.choice([1,1,2,2,3]);x,y=rnd.random()*W,rnd.random()*H;d.ellipse([x-r,y-r,x+r,y+r],fill=(255,255,255))
    return c
out=sys.argv[1];frames=json.load(open('tools/puzzle-frames.json'));SRC='../source/art/'
for key,f in frames.items():
    if key.startswith('_'):continue
    name='xmas-'+os.path.splitext(os.path.basename(key))[0]
    if 'codex' in f and not os.path.exists(SRC+f['codex']):print(f'{name}: skipped, {f["codex"]} is missing',file=sys.stderr);continue
    if 'codex' in f and 'zoom' not in f:
        im=Image.open(SRC+f['codex']).convert('RGB');w,h=im.size;H=round(w*16/9)
        if H<=h:y=h-H;im=im.crop((0,y,w,y+H))
        else:W=round(h*9/16);x=(w-W)//2;im=im.crop((x,0,x+W,h))
    else:
        im=Image.open(SRC+(f.get('codex') or key)).convert('RGB');W,H=im.size  # a framed Codex card is framed on the extension
        w=W/f['zoom'];h=w*16/9;x=f['cx']*W-w/2;y=f['bottom']*H-h
        if -2<y<0:h+=y;w=h*9/16;x=f['cx']*W-w/2;y=0  # rounding: a full-height frame
        if y<0:  # headroom: the lab's sky above the picture, the picture's top 60px faded in over it
            add=round(-y);sk=sky(im);tall=Image.new('RGB',(W,H+add));tall.paste(sk.crop((0,H-add,W,H)),(0,0));tall.paste(im,(0,add))
            band=60;m=Image.linear_gradient('L').resize((W,band));tall.paste(Image.composite(im.crop((0,0,W,band)),sk.crop((0,H-1-band,W,H-1)),m),(0,add))
            im,y=tall,0
        im=im.crop((round(x),round(y),round(x+w),round(y+h)))
    im.save(f'{out}/{name}.jpg',quality=95);print(name,im.size)
