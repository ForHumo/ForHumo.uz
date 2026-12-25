import sys,numpy as np,cv2
from pose import load,pose,warp
def paint(b,i):
    a=b[...,3]; lab=cv2.cvtColor(b[...,:3],cv2.COLOR_BGR2LAB).astype(np.float32); L=lab[...,0]; C=np.hypot(lab[...,1]-128,lab[...,2]-128)
    M=a>200; col=C[M&(L>40)]
    chroma=np.percentile(col,60); mask=None
    if chroma>14 or i in ('labo','haval-h6'):                      # rangli bo'yoq: rangi bo'yicha ajratib oqartiramiz
        h=np.arctan2(lab[...,2]-128,lab[...,1]-128); hm=np.angle(np.exp(1j*h[M&(C>14)]).mean()); d=np.abs(np.angle(np.exp(1j*(h-hm))))
        if i in ('labo','haval-h6'): C=C*2.2
        mask=(np.clip((C-7)/9,0,1)*np.clip((1.0-d)/.35,0,1)).astype(np.float32); mask=cv2.GaussianBlur(mask,(0,0),1.2)
        v=L[(mask>.6)&M]; med=np.median(v); lo,hi=np.percentile(v,[4,97])
        n=np.interp(L,[0,lo,med,hi,255],[60,150,206,238,250]); L=L*(1-mask)+n*mask
    else:
        v=L[M]; body=np.median(v[v>np.percentile(v,45)]); T=214 if body>95 else 150
        if body<T: L=np.interp(L,[0,30,body,min(250,body+60),255],[10,30,T,244,252])
    return L,C,mask
def ink(L,a):
    f=L.astype(np.float32); g1=cv2.GaussianBlur(f,(0,0),1.3); g2=cv2.GaussianBlur(f,(0,0),2.6); d=g1-g2
    return np.clip(-d-1.6,0,9)/9
def flat(L):
    u=L.clip(0,255).astype(np.uint8)
    for _ in range(3): u=cv2.bilateralFilter(u,9,26,7)
    f=u.astype(np.float32); n=11.; q=f/255*n; k=np.floor(q); r=q-k; r=1/(1+np.exp(-(r-.5)*13)); return (k+r)/n*255
import dark
def draw(i,extra=None):
    im=load(i); im,p,fx=pose(im,F=.27); p['Y']=.74; b=warp(im,p,fx)
    L,C,mask=paint(b,i)
    e=ink(L,b[...,3])
    if i in dark.S: L=dark.lift(L,b,i); e=np.maximum(e*.85,ink(L,b[...,3])*.6)
    F=flat(L)*(1-.72*e)
    # kulrang + sovuq tus; chiroq/belgi rangi ozgina qoladi
    lab=cv2.cvtColor(b[...,:3],cv2.COLOR_BGR2LAB).astype(np.float32); keep=np.clip((C-22)/20,0,1)
    if mask is not None: keep=keep*(1-np.clip(mask*1.6,0,1))
    o=np.dstack([F,128+(lab[...,1]-128)*keep,128+(lab[...,2]-128)*keep-1.2]).clip(0,255).astype(np.uint8)
    o=cv2.cvtColor(o,cv2.COLOR_LAB2BGR); return np.dstack([o,b[...,3]]).astype(np.uint8),p,fx,mask
if __name__=='__main__':
    out=[]
    for i in sys.argv[1:]:
        o,p,_,_=draw(i); al=np.where(o[...,3]>90); o=o[al[0].min():al[0].max()+1]
        a=o[...,3:]/255.; c=(o[...,:3]*a+240*(1-a)).astype(np.uint8); c=cv2.resize(c,(740,int(740*c.shape[0]/c.shape[1])),interpolation=cv2.INTER_AREA)
        B=np.full((420,750,3),240,np.uint8); h=min(415,c.shape[0]); B[415-h:415,5:745]=c[-h:]; out.append(B)
    if len(out)%2: out.append(np.full_like(out[0],240))
    cv2.imwrite('draw.jpg',np.vstack([np.hstack(out[k:k+2]) for k in range(0,len(out),2)]))
