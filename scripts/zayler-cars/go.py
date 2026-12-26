# python go.py id... : chizadi, rasmga oladi, haqiqiysi bilan yonma-yon varaq (v.jpg)
import sys,subprocess; from lib import draw,src; from PIL import Image,ImageDraw
ids=sys.argv[1:]; ok=[]
for i in ids:
    try: draw(i); ok.append(i)
    except Exception as e: print('XATO',i,type(e).__name__,e)
subprocess.run(['node','render.mjs',*ok],check=True,timeout=100)
S=Image.new('RGB',(2000,0+660*len(ok)),'#ededf0')
for n,i in enumerate(ok):
    a=Image.open(f'out/{i}.png').convert('RGBA'); a.thumbnail((1200,650)); S.paste(a,(0,n*660),a); r,m=src(i); b=m.point(lambda v:255*(v>127)).getbbox(); r=r.crop(b); r.thumbnail((780,500)); S.paste(r,(1210,n*660+40)); ImageDraw.Draw(S).text((1215,n*660+10),i,fill='red')
S.save('v.jpg',quality=88)
