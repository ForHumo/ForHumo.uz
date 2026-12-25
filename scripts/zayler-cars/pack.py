import glob,os,re
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
W='C:/Users/abduv/Desktop/ForHumo.uz-zayler/'; D=W+'public/zayler/cars/'
def job(f):
    i=os.path.basename(f)[:-4]; im=Image.open(f).convert('RGBA'); a=im.getchannel('A').point(lambda v:0 if v<70 else min(255,round((v-70)*255/170))); im.putalpha(a)
    im=im.crop(a.point(lambda v:255 if v>90 else 0).getbbox())
    b=im.resize((960,round(960*im.height/im.width)),Image.LANCZOS); b.save(f'{D}{i}.webp',quality=84,method=6)
    t=im.copy(); t.thumbnail((300,196),Image.LANCZOS); t.save(f'{D}{i}-s.webp',quality=82,method=6); return i,round(im.width/im.height,3)
with ThreadPoolExecutor(6) as ex: R=dict(ex.map(job,glob.glob('d3/*.png')))
p=W+'src/lib/zayler/cars.ts'; s=open(p,encoding='utf8').read(); n=0
def rep(m):
    global n; n+=1; return f'{m[1]}{R[m[2]]:g}'
s=re.sub(r'(\["([\w-]+)", "[^"]+", "[^"]+", )[\d.]+',rep,s).replace('?v=2','?v=3'); open(p,'w',encoding='utf8',newline='\n').write(s); print(len(R),n,min(R.values()),max(R.values()))
# brend logotiplari: yozuvli bo'lsa faqat belgisi olinadi (nomi yonida bor)
C=dict(chery=(0,0,1,.62),chevrolet=(0,0,1,.65),hyundai=(0,0,1,.66),geely=(0,0,1,.6),gaz=(0,0,1,.74),lexus=(0,0,1,.6),exeed=(0,0,.7,1),leapmotor=(0,0,1,.68),tesla=(0,0,1,.72),changan=(0,0,.31,1),zeekr=(0,0,.27,1)); C['mercedes-benz']=(0,0,1,.64); C['li-auto']=(0,0,.5,1)
os.makedirs(W+'public/zayler/brands',exist_ok=True); sh=Image.new('RGB',(8*120,3*70),'#f2f2f4')
for k,f in enumerate(sorted(glob.glob('../logos/d/*.png'))):
    b=os.path.basename(f)[:-4]; im=Image.open(f).convert('RGBA')
    if b in ('jetour','lada'):
        from PIL import ImageChops
        g=im.convert('L').point(lambda v:max(0,min(255,(250-v)*3))); im.putalpha(ImageChops.multiply(g,im.getchannel('A')))
    im=im.crop(im.getchannel('A').getbbox()); c=C.get(b)
    if c: im=im.crop((int(c[0]*im.width),int(c[1]*im.height),int(c[2]*im.width),int(c[3]*im.height))); im=im.crop(im.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox())
    im.thumbnail((170,66),Image.LANCZOS); im.save(f'{W}public/zayler/brands/{b}.webp',quality=90,method=6); j=im.copy(); j.thumbnail((100,33)); sh.paste(j,(k%8*120+8,k//8*70+15),j)
sh.save('br.png')
