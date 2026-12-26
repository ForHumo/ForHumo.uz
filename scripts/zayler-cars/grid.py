import sys; from lib import src,geo; from PIL import Image,ImageDraw,ImageFont
F=ImageFont.truetype('arial.ttf',15)
for i in sys.argv[1:]:
    a,m=src(i); x0,y0,x1,y1,s=geo(m); c=a.crop((x0,y0,x1,y1)).resize((1960,int((y1-y0)*s)),3).convert('RGBA'); o=Image.new('RGBA',c.size); d=ImageDraw.Draw(o)
    for x in range(0,1960,20):
        d.line([(x,0),(x,c.height)],fill=(255,30,30,150) if x%100==0 else (0,190,230,60),width=1)
    for y in range(0,c.height,20):
        d.line([(0,y),(1960,y)],fill=(255,30,30,150) if y%100==0 else (0,190,230,60),width=1)
    for x in range(0,1960,100):
        for y in range(0,c.height,200): d.text((x+2,y+1),str(x),fill=(255,255,0,255),font=F,stroke_width=2,stroke_fill=(0,0,0,220))
    for y in range(0,c.height,100):
        for x in range(0,1960,400): d.text((x+2,y+(17 if y%200==0 else 1)),str(y),fill=(120,255,255,255),font=F,stroke_width=2,stroke_fill=(0,0,0,220))
    Image.alpha_composite(c,o).convert('RGB').save(f'g/{i}.jpg',quality=90)
