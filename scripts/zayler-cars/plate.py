import json,cv2,numpy as np,os
from PIL import Image
from draw import draw
from pose import load
from concurrent.futures import ProcessPoolExecutor
V1='bmw-5 343 183,byd-chazor 1069 178,byd-e2 327 410,byd-han 708 411,byd-leopard-5 1067 396,byd-qin-plus 1434 412,byd-seagull 327 636,byd-seal 706 638,byd-sealion-7 1067 636,byd-song-plus 1435 648,changan-cs75 1075 1113,changan-uni-k 1434 1104,chery-tiggo-7 704 1331,damas 342 1567,epica 697 1560,equinox 1074 1569,exeed-vx 1436 1567,gazel 329 1802,geely-coolray 707 1808,geely-monjaro 1069 1800,gentra 1434 1808,haval-jolion 704 2037,hyundai-creta 1064 2034,hyundai-elantra 1434 2044,hyundai-porter 709 2270,hyundai-sonata 1431 2274,hyundai-tucson 338 2502,isuzu-npr 694 2517'
V2='jetour-x70 340 163,kia-carnival 1068 185,kia-k5 1437 188,kia-sorento 1069 406,kia-sportage 1434 401,lada-largus 335 866,lexus-lx 340 1099,malibu-2 1436 1110,labo 330 629,matiz 335 1332,mercedes-e 692 1346,mercedes-s 1429 1354,nexia-1 342 1586,nexia-2 704 1577,onix 1436 1580,tahoe 1049 1797,tahoe-2 1438 1795,tesla-3 327 2040,tico 1049 2035,toyota-camry 1434 2045,toyota-corolla 343 2278,toyota-lc300 709 2270,toyota-prado 1057 2257,trailblazer 335 2494'
P=json.load(open('plates.json')); seeds={}
for V in (V1,V2):
    for t in V.split(','):
        i,x,y=t.split(); x,y=int(x)*1500/1456,int(y)*1500/1456; col,row=int(x//375),int(y//240); H=P[i]['size'][1]; h=min(218,int(370*H/1500))
        seeds[i]=((x-col*375-2)*1500/370,(y-row*240-(222-h)+max(0,int(370*H/1500)-218)*0)*1500/370)
def quad(m):
    c=max(cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=cv2.contourArea).reshape(-1,2).astype(float)
    # qiya to'rtburchak: chap/o'ng qirralar tik, yuqori/past qirralar bir xil qiyalikda
    xs=c[:,0]; x0,x1=np.percentile(xs,[2,98]); cols=np.arange(int(x0)+4,int(x1)-3)
    if len(cols)<12: return None
    t=np.array([c[np.abs(xs-x)<=1,1].min() for x in cols]); b=np.array([c[np.abs(xs-x)<=1,1].max() for x in cols])
    k=np.median([np.polyfit(cols,t,1)[0],np.polyfit(cols,b,1)[0]]); k=np.clip(k,-.32,.02); ti=np.median(t-k*cols); bi=np.median(b-k*cols)
    return [[x0,k*x0+ti],[x1,k*x1+ti],[x1,k*x1+bi],[x0,k*x0+bi]]
FIX={'epica':(350,460,428,378,495),'byd-seal':(342,451,394,369,461),'byd-song-plus':(345,450,355,337,418),'changan-uni-k':(356,446,435,411,496),'geely-coolray':(342,443,352,337,409),'toyota-camry':(342,415,363,351,425),'nexia-1':(357,455,398,372,445),'hyundai-santa-fe':(312,427,401,388,433),'lada-largus':(307,437,452,437,501),'labo':(308,394,505,489,580),'kia-k5':(355,453,353,331,399),'isuzu-npr':(277,349,548,535,593),'malibu-2':(364,430,340,330,394)}
def find(o,i):
    if i in FIX:
        a,b,tl,tr,bl=FIX[i]; a+=1020; b+=1020; return [[a,tl],[b,tr],[b,bl+tr-tl],[a,bl]],'aniq'
    g=cv2.cvtColor(o[...,:3],cv2.COLOR_BGR2GRAY)
    if i in seeds:
        sx,sy=map(int,seeds[i]); sx=min(sx,o.shape[1]-8); best=None
        for tol in (5,8,12,18):
            for dx,dy in ((0,0),(-18,0),(12,0),(0,-9),(0,9),(-30,6)):
                x,y=sx+dx,sy+dy
                if not(0<=y<g.shape[0] and 0<=x<g.shape[1]): continue
                M=np.zeros((g.shape[0]+2,g.shape[1]+2),np.uint8); cv2.floodFill(g.copy(),M,(x,y),255,tol,tol,4|cv2.FLOODFILL_FIXED_RANGE|cv2.FLOODFILL_MASK_ONLY|(1<<8)); m=M[1:-1,1:-1]
                X,Y,w,h=cv2.boundingRect(m)
                if 60<w<240 and 26<h<130 and m.sum()/(w*h)>.45:
                    sc=m.sum()/(w*h)+min(w,150)/900
                    if best is None or sc>best[0]: best=(sc,m)
        if best: return quad(best[1]),'topildi'
        w,h=62,30; k=-.13; return [[sx-w,sy-h-k*w],[sx+w,sy-h+k*w],[sx+w,sy+h+k*w],[sx-w,sy+h-k*w]],'taxmin'
    q=P[i]['q']
    if q:
        m=np.zeros(g.shape,np.uint8); cv2.fillPoly(m,[np.int32(q)],1); return quad(m),'avto'
    return None,'yoq'
Z='C:/Users/abduv/Desktop/ForHumo.uz-zayler/public/zayler/'
def plateimg():
    B=Image.new('RGBA',(640,240),(196,198,204,255)); B.paste((17,18,21,255),(9,9,631,231))
    mk=Image.open(Z+'mark.webp').convert('RGBA'); wd=Image.open(Z+'word.webp').convert('RGBA')
    def white(im,all_):
        a=np.array(im); r=a[...,0].astype(int)-a[...,1]; s=np.ones_like(r,bool) if all_ else r<60; a[s,:3]=245; return Image.fromarray(a)
    mk=white(mk,False); wd=white(wd,True); mk.thumbnail((205,130)); wd=wd.resize((345,int(345*wd.height/wd.width)))
    B.alpha_composite(mk,(34,120-mk.height//2)); B.alpha_composite(wd,(262,120-wd.height//2)); return cv2.cvtColor(np.array(B),cv2.COLOR_RGBA2BGRA)
def put(o,q,pl):
    q=np.float32(q); c=q.mean(0); w=q[1,0]-q[0,0]; h=q[3,1]-q[0,1]; hh=np.clip(h,w*.40,w*.62)
    k=(q[1,1]-q[0,1])/w; W=w/2+5; Hh=max(h,hh)/2+4; W=max(W,Hh*1.25)
    cx=min(c[0],o.shape[1]-W-12); q=np.float32([[cx-W,c[1]-Hh-k*W],[cx+W,c[1]-Hh+k*W],[cx+W,c[1]+Hh+k*W],[cx-W,c[1]+Hh-k*W]])
    S=4; x0,y0=np.floor(q.min(0))-3; x1,y1=np.ceil(q.max(0))+3; w,h=int(x1-x0),int(y1-y0)
    M=cv2.getPerspectiveTransform(np.float32([[0,0],[640,0],[640,240],[0,240]]),(q-[x0,y0]).astype(np.float32)*S)
    r=cv2.resize(cv2.warpPerspective(pl.astype(np.float32)*np.dstack([pl[...,3:]/255.]*3+[np.ones(pl.shape[:2]+(1,))]).astype(np.float32),M,(w*S,h*S),flags=cv2.INTER_AREA),(w,h),interpolation=cv2.INTER_AREA)
    x0,y0=int(x0),int(y0); H,WW=o.shape[:2]; a0,b0=max(0,-x0),max(0,-y0); a1,b1=min(w,WW-x0),min(h,H-y0); r=r[b0:b1,a0:a1]; R=o[y0+b0:y0+b1,x0+a0:x0+a1]; al=r[...,3:]/255.
    R[...,3]=np.maximum(R[...,3],(al[...,0]*255).astype(np.uint8)) # alpha to'ldiriladi
    R[...,:3]=(r[...,:3]+R[...,:3]*(1-al)).clip(0,255).astype(np.uint8)
def decal(o,mask):
    # Damas: yon tomondagi ko'k-qizil nakleyka, faqat bo'yoq ustida (oyna, tutqich, tirqish ochiq qoladi)
    H,W=o.shape[:2]; paint=np.clip((cv2.cvtColor(o[...,:3],cv2.COLOR_BGR2GRAY).astype(np.float32)-120)/50,0,1)*mask
    def band(pts,col):
        S=4; m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.int32(np.array(pts)*[W,H]*16)],255,cv2.LINE_AA,4); a=(m/255.*paint)[...,None]*.96
        sh=(cv2.cvtColor(o[...,:3],cv2.COLOR_BGR2GRAY)/235.).clip(0,1.05)[...,None]; o[...,:3]=(o[...,:3]*(1-a)+np.array(col)*sh*a).clip(0,255).astype(np.uint8)
    BLUE=(150,78,28); SKY=(214,150,70); RED=(48,42,205)
    band([(.012,.60),(.33,.60),(.52,.535),(.66,.50),(.60,.575),(.42,.665),(.012,.665)],BLUE)
    band([(.012,.565),(.31,.565),(.49,.50),(.62,.47),(.575,.503),(.33,.583),(.012,.583)],SKY)
    band([(.45,.672),(.62,.59),(.70,.505),(.735,.505),(.66,.625),(.53,.70),(.43,.70)],RED)
def job(i):
    cv2.setNumThreads(1); o,p,fx,mask=draw(i); r=np.where((o[...,3]>90).any(1))[0]; o=o[r[0]:r[-1]+1].copy()
    if i=='damas': decal(o,mask[r[0]:r[-1]+1])
    q,how=find(o,i)
    if q: put(o,q,plateimg())
    cv2.imwrite(f'd3/{i}.png',o); return i,how
if __name__=='__main__':
    os.makedirs('d3',exist_ok=True)
    if 'hyundai-santa-fe' not in seeds: seeds['hyundai-santa-fe']=(1500-(755*1500/1456-752)*1500/370,P['hyundai-santa-fe']['size'][1]*.70)
    with ProcessPoolExecutor(6) as ex: R=list(ex.map(job,sorted(P)))
    print('taxmin/yoq:',[r for r in R if r[1] in('taxmin','yoq')])
    n=0
    for a,b,f in ((0,45,'w1.jpg'),(45,88,'w2.jpg')):
        out=[]
        for i in sorted(P)[a:b]:
            o=cv2.imread(f'd3/{i}.png',-1); al=o[...,3:]/255.; c=(o[...,:3]*al+235*(1-al)).astype(np.uint8); H=c.shape[0]; c=cv2.resize(c,(490,int(490*H/1500)),interpolation=cv2.INTER_AREA); B=np.full((315,500,3),235,np.uint8); h=min(290,c.shape[0]); B[295-h:295,5:495]=c[-h:]; cv2.putText(B,i,(5,311),0,.45,0,1); out.append(B)
        while len(out)%3: out.append(np.full((315,500,3),235,np.uint8))
        cv2.imwrite(f,np.vstack([np.hstack(out[k:k+3]) for k in range(0,len(out),3)]))
