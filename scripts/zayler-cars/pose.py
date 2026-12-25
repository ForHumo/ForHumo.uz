import sys,numpy as np,cv2
from scipy.interpolate import PchipInterpolator as P
def load(i):
    im=cv2.imread(f'final/{i}-isne.png',-1); a=im[...,3].astype(np.float32); a=np.clip((a-70)*255/170,0,255); im[...,3]=a
    if i=='hyundai-santa-fe': im=im[:,::-1].copy(); a=im[...,3]
    n,l,st,_=cv2.connectedComponentsWithStats((a>90).astype(np.uint8)); k=1+st[1:,4].argmax(); x,y,w,h=st[k][:4]
    im[...,3][l!=k]=0 if n>2 else im[...,3][l!=k]
    return im[y:y+h,x:x+w]
def pose(im,W=1500,F=.30,corner=.13):
    h,w=im.shape[:2]; m=im[...,3]>120
    bot=np.array([np.where(m[:,x])[0].max() if m[:,x].any() else 0 for x in range(w)],float)
    fw=int(w*.2)+int(np.argmax(bot[int(w*.2):int(w*.75)])); same=np.where(bot[int(w*.2):int(w*.75)]>=bot[fw]-3)[0]+int(w*.2); fw=int(same.mean())
    # orqa g'ildirak: pastki chiziqning birinchi do'ngligi (undan keyin chiziq yuqoriga chiqadi)
    L=int(w*.23); sm=cv2.GaussianBlur(bot[None],(0,0),w*.006)[0]; pk=[x for x in range(int(w*.03),L) if sm[x]>=sm[max(0,x-int(w*.05)):x+int(w*.05)].max()-.01]
    rw=pk[0] if pk else int(w*.1); lo=max(0,rw-int(w*.06)); seg=bot[lo:rw+int(w*.03)]; same=lo+np.where(seg>=bot[rw]-3)[0]; rw=int(same.mean())
    c=min(fw+corner*w,.8*w)
    if w==1374 and h==764: fw,c=605,960 # epica: old g'ildirak qo'lda
    # x: yon tomoni cho'ziladi, old tomoni torayadi
    side=1-F
    sx=np.array([0,rw,fw,c,(c+w)/2,w]); k=side/c
    X=np.array([0,rw*k,fw*k,side,side+F*.55,1])*W
    fx=P(X,sx)
    H=h*W/w
    return im,dict(w=w,h=h,rw=rw,fw=fw,c=c,brw=bot[rw],bfw=bot[fw]),fx
def warp(im,p,fx,W=1500,ratio=None,far=1.18,drop=.05):
    # y: orqa g'ildirak yaqinlashadi (perspektiva kamayadi)
    w,h=p['w'],p['h']; scale=1
    xs=fx(np.arange(W)).astype(np.float32)
    t=np.clip((xs-p['rw'])/(p['fw']-p['rw']),-.3,1.0); u=np.clip((xs-p['c'])/(w-p['c']),0,1)
    base=p['brw']+(p['bfw']-p['brw'])*t                      # yer chizig'i
    s=far+(1-far)*t                                          # uzoqdagi qism kattalashadi
    H=int(h*1.25*W/w*p['Y']); G=H*.96; Y=W/w*p['Y']
    ys=np.arange(H)[:,None]
    lift=drop*H*(1-t)
    my=(base[None]-(G-lift[None]-ys)/(s[None]*Y)).astype(np.float32)
    mx=np.repeat(xs[None],H,0)
    big=cv2.remap(im,mx,my,cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_CONSTANT,borderValue=(0,0,0,0))
    return big
if __name__=='__main__':
    out=[]
    for i in sys.argv[1:]:
        im=load(i); im,p,fx=pose(im); p['Y']=.74; b=warp(im,p,fx); print(i,p,b.shape)
        a=b[...,3:]/255.; o=(b[...,:3]*a+238*(1-a)).astype(np.uint8); o=cv2.resize(o,(750,int(750*o.shape[0]/o.shape[1]))); c=np.full((430,750,3),238,np.uint8); hh=min(430,o.shape[0]); c[:hh]=o[:hh]; out.append(c)
    if len(out)%2: out.append(np.full_like(out[0],238))
    cv2.imwrite('pose.jpg',np.vstack([np.hstack(out[k:k+2]) for k in range(0,len(out),2)]))
