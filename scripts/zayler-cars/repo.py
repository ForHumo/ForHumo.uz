import json,re
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
W='C:/Users/abduv/Desktop/ForHumo.uz-zayler/'; D=W+'public/zayler/cars/'
def job(i):
    im=Image.open(f'out/{i}.png').convert('RGBA'); im=im.crop(im.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox())
    im.resize((960,round(960*im.height/im.width)),3).save(f'{D}{i}.webp',quality=86,method=6)
    t=im.copy(); t.thumbnail((300,220),3); t.save(f'{D}{i}-s.webp',quality=84,method=6); return i,round(im.width/im.height,3)
if __name__=='__main__':
    with ProcessPoolExecutor() as ex: R=dict(ex.map(job,json.load(open('ids.json'))))
    p=W+'src/lib/zayler/cars.ts'; s=open(p,encoding='utf8').read(); n=0
    def rep(m):
        global n; n+=1; return f'{m[1]}{R[m[2]]:g}'
    s=re.sub(r'(\["([\w-]+)", "[^"]+", "[^"]+", )[\d.]+',rep,s).replace('?v=3','?v=4'); open(p,'w',encoding='utf8',newline='\n').write(s); print(len(R),n,min(R.values()),max(R.values()))
