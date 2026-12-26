# Zayler mashinalari: 2D vektor chizish vositasi. Har mashina c/<id>.py da faqat o'z nuqtalari.
import math,os,sys,io,base64,re,cv2,numpy as np
from PIL import Image
sys.path.insert(0,'../cob2d')
INK='#14161a'
K=1960/1278.
T=[0,0,1/K]
X=lambda x:x*T[2]+T[0]
Y=lambda y:y*T[2]+T[1]
def geo(m):
    x0,y0,x1,y1=m.point(lambda v:255*(v>127)).getbbox(); x0,y0,x1,y1=max(0,x0-14),max(0,y0-14),min(1376,x1+14),min(768,y1+14); return x0,y0,x1,y1,1960/(x1-x0)
def pts(s):
    o=[]
    if s[0]=='=': x=y=lambda v:v; s=s[1:]
    else: x,y=X,Y
    for t in s.split():
        c=t.endswith('!'); a,b=t.rstrip('!').split(','); p=float(a),float(b); o.append((x(p[0]),y(p[1]),c))
    return o
def _path(p,close=True):
    n=len(p); g=lambda i:p[i%n] if close else p[max(0,min(n-1,i))]
    d='M%.1f %.1f'%p[0][:2]
    for i in range(n if close else n-1):
        a,b,c,e=g(i-1),g(i),g(i+1),g(i+2); L=math.hypot(c[0]-b[0],c[1]-b[1]) or 1
        def tan(u,v,w):
            l1=math.hypot(v[0]-u[0],v[1]-u[1]); l2=math.hypot(w[0]-v[0],w[1]-v[1])
            if v[2] or l1<.01 or l2<.01: return (0,0)
            return tuple(((v[k]-u[k])/l1*l2+(w[k]-v[k])/l2*l1)/(l1+l2) for k in(0,1))
        t1=tan(a,b,c); t2=tan(b,c,e)
        d+='C%.1f %.1f %.1f %.1f %.1f %.1f'%(b[0]+t1[0]*L/3,b[1]+t1[1]*L/3,c[0]-t2[0]*L/3,c[1]-t2[1]*L/3,c[0],c[1])
    return d+('Z' if close else '')
def rr(p,r=24):
    'burchaklari yumaloq ko`pburchak: piksel nuqtalar'
    q=[tuple(map(float,t.split(','))) for t in p.split()]; o=[]; n=len(q)
    for i in range(n):
        a,b,c=q[i-1],q[i],q[(i+1)%n]; la,lc=math.dist(a,b),math.dist(b,c); u=min(r,la*.45); v=min(r,lc*.45); A=(b[0]+(a[0]-b[0])/la*u,b[1]+(a[1]-b[1])/la*u); C=(b[0]+(c[0]-b[0])/lc*v,b[1]+(c[1]-b[1])/lc*v); M=lambda t:tuple((1-t)**2*A[k]+2*t*(1-t)*b[k]+t*t*C[k] for k in(0,1))
        o+=['%.1f,%.1f!'%A,'%.1f,%.1f'%M(.33),'%.1f,%.1f'%M(.67),'%.1f,%.1f!'%C]
    return ' '.join(o)
P=lambda s,close=True:_path(pts(s),close)
def _b64(f):
    a=Image.open(f).convert('RGBA'); q=np.array(a); m=(q[...,3]>0)&(q[...,0].astype(int)<q[...,1].astype(int)+50); q[m,:3]=246
    b=io.BytesIO(); Image.fromarray(q).save(b,'PNG',optimize=True); return 'data:image/png;base64,'+base64.b64encode(b.getvalue()).decode()
MARK,WORD=_b64('../cob2d/mark.webp'),_b64('../cob2d/word.webp')
FLIP={'hyundai-santa-fe'}
def src(i):
    a=Image.open(f'../ic/raw/{i}-f.png').convert('RGB'); m=Image.open([f'../ic/final/{f}' for f in os.listdir('../ic/final') if re.fullmatch(re.escape(i)+r'-[a-z0-9]+\.png',f) and f.count('-')==i.count('-')+1][0]).convert('RGBA').getchannel('A')
    if i in FLIP: a=a.transpose(0); m=m.transpose(0)
    return a,m
class Car:
    def __init__(s,i):
        s.id=i; s.D=[]; s.L={k:[] for k in('back','wheel','body','over')}; s.n=0
        _,m=src(i); x0,y0,_,_,z=geo(m); s.G=(x0,y0,z/K); a=(np.array(m)>127).astype(np.uint8); a=cv2.morphologyEx(a,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))
        c=max(cv2.findContours(a,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=cv2.contourArea)[:,0].astype(float); k=15; w=np.hanning(k+2)[1:-1]; w/=w.sum()
        c=np.stack([np.convolve(np.r_[c[-k:,j],c[:,j],c[:k,j]],w,'same')[k:-k] for j in(0,1)],1)
        c=(c-[x0,y0])*z/K
        q=cv2.approxPolyDP(c.astype(np.float32).reshape(-1,1,2),1.0,True)[:,0]; ix=sorted(int(np.argmin(((c-p)**2).sum(1))) for p in q); jx=set(ix)
        for u,v in zip(ix,ix[1:]+[ix[0]+len(c)]):
            n=int((v-u)//34); jx|={(u+(v-u)*(j+1)//(n+1))%len(c) for j in range(n)}
        q=c[sorted(jx)]; s.sil=[(float(x),float(y),False) for x,y in q]; s.SIL=_path(s.sil); x,y=c.min(0); X,Y=c.max(0); s.box=(x,y,X,Y); s.lowp=None; s.nosil=[]
        s.grad('sky',0,y,0,Y,(0,'#ffffff'),(.55,'#f6f7f9'),(1,'#e9ecf1')); s.grad('low',0,y+(Y-y)*.35,0,Y,(0,'#e6e9ef'),(.5,'#d9dee6'),(1,'#c6cdd7')); s.grad('ws',x,y,X,y+(Y-y)*.4,(0,'#4a525d'),(.5,'#5d6671'),(1,'#454c57')); s.grad('sg',0,y,0,y+(Y-y)*.4,(0,'#4d5560'),(1,'#333a44')); s.grad('hl',x+(X-x)*.6,y,X,Y,(0,'#f4f7f9'),(.5,'#c3ccd6'),(1,'#e8edf1'))
    def grad(s,id,x1,y1,x2,y2,*st): s.D.append(f'<linearGradient id="{id}" gradientUnits="userSpaceOnUse" x1="{x1:.0f}" y1="{y1:.0f}" x2="{x2:.0f}" y2="{y2:.0f}">'+''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o,c in st)+'</linearGradient>')
    def add(s,x,l='body'): s.L[l].append(x)
    def f(s,p,fill,w=0,ink=INK,l='body',x=''): s.add(f'<path d="{P(p)}" fill="{fill}"'+(f' stroke="{ink}" stroke-width="{w}"' if w else '')+f' {x}/>',l)
    def ln(s,p,w=2,ink=INK,l='body',op=1): s.add(f'<path d="{P(p,False)}" fill="none" stroke="{ink}" stroke-width="{w}"'+(f' opacity="{op}"' if op!=1 else '')+'/>',l)
    def clip(s,p):
        s.n+=1; s.D.append(f'<clipPath id="c{s.n}"><path d="{P(p)}"/></clipPath>'); return f'c{s.n}'
    # ── kuzov ──
    def low(s,p): s.lowp=p
    def shade(s,p,t=1): s.f(p,{0:'#ffffff',1:'url(#low)',2:'#d5dae3',3:'#bac1cc',4:'#eef1f5'}[t])
    def trim(s,p,c='#2b2e34',w=1.6): s.f(p,c,w)
    def clad(s,top,c='#2b2e34'): s.f(top+' 1990,1500! -30,1500!',c,1.8)
    def sh(s,top,t=1): s.shade(top+' 1990,1500! -30,1500!',t)
    def seam(s,*ps,w=2):
        for p in ps: s.ln(p,w)
    def crease(s,*ps,w=1.6,c='#9aa3b1'):
        for p in ps: s.ln(p,w,c)
    def chrome(s,*ps,w=3,c='#eceff3'):
        for p in ps: s.ln(p,w+2.2); s.ln(p,w,c)
    def wheel(s,cx,cy,rx,ry,wall=(20,35),tread=17,n=10,kind='spoke',tilt=-3,c='#f1f3f6',tcx=None):
        k=T[2]; cx,cy,rx,ry,wall,tread=X(cx),Y(cy),rx*k,ry*k,(wall[0]*k,wall[1]*k),tread*k
        tcx=cx+wall[0]*.15 if tcx is None else tcx; a=lambda x:s.add(x,'wheel'); R,Q=rx+wall[0],ry+wall[1]; e=lambda x,y,p,q,f,st='':a(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{p:.1f}" ry="{q:.1f}" fill="{f}" {st} transform="rotate({tilt} {x:.1f} {y:.1f})"/>'); cc=cy+wall[1]*.06
        for k in range(8,-1,-1): e(tcx+tread*k/8,cc,R,Q,'#16181b' if k else '#26292e',f'stroke="{INK}" stroke-width="{2.6 if k in(0,8) else 0}"')
        e(tcx,cc,R*.93,Q*.945,'none','stroke="#3d4148" stroke-width="1.6"')
        nz='vector-effect="non-scaling-stroke"'; dark=c in('dark',); C='#4a4f58' if dark else c; S='#31353c' if dark else '#b9c0ca'
        a(f'<g transform="translate({cx} {cy}) rotate({tilt}) scale({rx} {ry})"><circle r="1" fill="{"#3b4048" if dark else "#c9ced6"}" stroke="{INK}" stroke-width="2.2" {nz}/><circle r=".92" fill="#17191d" stroke="{INK}" stroke-width="1.2" {nz}/><circle r=".6" cx=".1" fill="#2b2f35" stroke="#4b515a" stroke-width="1" {nz}/>')
        def poly(p,f,st=''): a('<path d="M'+'L'.join('%.3f %.3f'%q for q in p)+f'Z" fill="{f}" {st}/>')
        st=f'stroke="{INK}" stroke-width="1.1" {nz}'
        def pr(t): return lambda r,w:(r*math.cos(t)-w*math.sin(t),r*math.sin(t)+w*math.cos(t))
        if kind=='steel':  # shtamp disk / qalpoq
            a(f'<circle r=".9" fill="{C}" {st}/>'); a(f'<circle r=".62" fill="{S}" {st}/>'); a(f'<circle r=".5" fill="{C}" {st}/>')
            for i in range(n): t=2*math.pi*i/n; a(f'<ellipse cx="{.76*math.cos(t):.3f}" cy="{.76*math.sin(t):.3f}" rx=".075" ry=".055" fill="#1b1e22" transform="rotate({math.degrees(t):.0f} {.76*math.cos(t):.3f} {.76*math.sin(t):.3f})"/>')
        elif kind=='cap':  # plastik qalpoq: keng yaproqlar
            a(f'<circle r=".93" fill="{C}" {st}/>')
            for i in range(n):
                q=pr(2*math.pi*(i+.5)/n-1.2); poly([q(.42,-.035),q(.8,-.10),q(.8,.10),q(.42,.035)],'#2a2e34',st)
            a(f'<circle r=".93" fill="none" stroke="{S}" stroke-width="2" {nz}/>')
        else:
            for i in range(n):
                t=2*math.pi*i/n-1.45; q=pr(t)
                if kind=='spoke': w1,w2=min(.075,.55/n),min(.13,1.15/n); poly([q(.16,-w1),q(.94,-w2),q(.94,w2),q(.16,w1)],C,st); g=1 if math.sin(t-.6)>0 else -1; poly([q(.25,.02*g),q(.93,w2*.35*g),q(.93,w2*.92*g),q(.25,w1*.8*g)],S)
                elif kind=='twin':
                    for g in(-1,1): poly([q(.16,.01*g),q(.2,.085*g),q(.94,.21*g),q(.94,.09*g)],C,st)
                    poly([q(.3,.04),q(.93,.10),q(.93,.13),q(.3,.06)],S)
                elif kind=='wide': poly([q(.14,-.12),q(.55,-.13),q(.94,-.27),q(.94,.27),q(.55,.13),q(.14,.12)],C,st); poly([q(.3,.02),q(.94,.06),q(.94,.25),q(.55,.11),q(.3,.10)],S)
                elif kind=='turb': poly([q(.16,-.1),q(.5,-.14),q(.94,.02),q(.94,.3),q(.5,.08),q(.16,.1)],C,st); poly([q(.3,0),q(.5,.0),q(.94,.18),q(.94,.29),q(.5,.07),q(.3,.08)],S)
        a(f'<circle r=".95" fill="none" stroke="{"#6a717c" if dark else "#f5f6f8"}" stroke-width="2.2" {nz}/><circle r=".25" fill="{C}" {st}/>')
        for i in range(5): t=2*math.pi*i/5-1.3; a(f'<circle cx="{.17*math.cos(t):.3f}" cy="{.17*math.sin(t):.3f}" r=".035" fill="#30353c"/>')
        a(f'<circle r=".09" fill="#cfd4db" {st}/></g>')
    # ── oynalar ──
    def dlo(s,p,c='#15171b',belt=None):
        s.f(p,c,1.6)
        if belt: s.ln(belt,2.4,'#6a717c')
    def panes(s,*ps):
        for i,p in enumerate(ps):
            q=pts(p); x0,x1=min(a[0] for a in q),max(a[0] for a in q); y0,y1=min(a[1] for a in q),max(a[1] for a in q); W,H=x1-x0,y1-y0; c=s.clip(p); s.f(p,'url(#sg)'); s.add(f'<g clip-path="url(#{c})">'); F=lambda t:'='+' '.join('%.1f,%.1f%s'%(x0+a*W,y0+b*H,'!' if e else '') for a,b,e in pts('='+t))
            if W>H*.55:
                if i==len(ps)-1: s.f(F('.25,1.2! .26,.62 .32,.42 .42,.34 .58,.35 .68,.46 .82,.8! .85,1.2!'),'#1f2329')
                else: s.f(F('.3,1.2! .31,.82 .4,.66 .6,.63 .78,.66 .86,.8 .88,1.2!'),'#22262d'); s.f(F('0,.7! .4,.68! .4,1.2! 0,1.2!'),'#2b3038')
            s.add(f'<path d="M{x0+W*.42:.1f} {y0-2:.1f}h{W*.15:.1f}l{-W*.2:.1f} {H+4:.1f}h{-W*.15:.1f}zM{x0+W*.63:.1f} {y0-2:.1f}h{W*.045:.1f}l{-W*.2:.1f} {H+4:.1f}h{-W*.045:.1f}z" fill="#fff" opacity=".1"/></g>')
    def ws(s,p,tl,tr,br,bl,dark=False,line=2.4,sw=True):
        c=s.clip(p); s.f(p,'url(#ws)',line); M=cv2.getPerspectiveTransform(np.float32([(545,142),(830,152),(1000,272),(672,281)]),np.float32([(X(a),Y(b)) for a,b in(tl,tr,br,bl)]))
        def F(t): return '='+' '.join('%.1f,%.1f%s'%(*(cv2.perspectiveTransform(np.float32([[(a,b)]]),M)[0,0]),'!' if e else '') for a,b,e in pts('='+t))
        k=math.hypot(tr[0]-tl[0],tr[1]-tl[1])*T[2]/285
        s.add(f'<g clip-path="url(#{c})">'); s.f(F('600,285! 586,195 597,175 620,163 690,157 760,160 810,166 850,184 900,214 920,236 928,275!'),'#6d7783' if dark else '#8a949f')
        s.f(F('740,155! 755,158! 785,285! 735,285! 725,230! 708,180!'),'#505964'); s.f(F('676,186 676,170 686,162 720,163 745,164 742,180 700,184'),'#2b3037'); s.f(F('620,300! 622,212 630,192 650,183 672,184 688,195 692,215 690,236 712,246 722,300!'),'#262b32')
        s.f(F('880,176! 1010,275! 920,275! 921,232 890,206 840,176!'),'#3f4751')
        if sw: s.ln(F('775,285! 777,262 790,240 808,231 826,234 836,250 836,285'),6*k,'#262b32'); s.f(F('810,285! 811,255 825,243 850,240 880,250 905,285!'),'#2f353d')
        s.f(F('660,270! 800,267 940,260! 1015,268! 1010,300! 660,300!'),'#2a2f36')
        for t in('705,130! 760,130! 640,290! 585,290!','775,130! 790,130! 670,290! 655,290!'): s.f(F(t),'#fff',x='opacity=".13"')
        s.add('</g>'); s.f(p,'none',line)
    def wiper(s,*ps):
        for p in ps: s.ln(p,4.5,'#15171b')
    # ── mayda qismlar ──
    def handle(s,x,y,w=46,sl=.12,kind='bar',k=1):
        x,y,w=X(x),Y(y),w*T[2]
        if kind=='oval': s.add(f'<g transform="translate({x-14*k} {y-13*k}) scale({k})">'); s.f('=0,13 3,3 13,-1 25,3 31,12 30,23 21,29 7,25','#c3cad4',1.4); s.f('=3,14! 16,17 30,18! 29,22 22,24 9,21','#2a2e34'); s.f('=0,12 2,5 9,3 22,7 31,13! 31,18! 16,16 2,14','#ffffff',1.4); s.add('</g>')
        elif kind=='flush': h=5.5; s.add(f'<path d="M{x-w/2} {y-sl*w/2-h}l{w} {sl*w}v{2*h}l{-w} {-sl*w}z" fill="#f2f4f7" stroke="{INK}" stroke-width="1.4"/>')
        else: s.add(f'<ellipse cx="{x}" cy="{y+2}" rx="{w*.36:.1f}" ry="{w*.27:.1f}" fill="#b9c0cb"/><path d="M{x-w/2} {y-sl*w/2}l{w} {sl*w}" stroke="{INK}" stroke-width="{w*.27+2.6:.1f}"/><path d="M{x-w/2} {y-sl*w/2}l{w} {sl*w}" stroke="#fbfcfd" stroke-width="{w*.27:.1f}"/>')
    def mirror(s,cap,base=None,c='url(#sky)',sh=None):
        if base: s.f(base,'#1b1e22',2)
        s.f(cap,c,2.2)
        if sh: s.f(sh,'#cdd3dc' if c!='#1b1e22' else '#33373e')
    def tail(s,p,hi=None):
        s.f(p,'#c9141f',1.8)
        if hi: s.f(hi,'#ff7a7f')
    def lamp(s,p,fill='url(#hl)',inner=(),w=2.6,dark=False):
        c=s.clip(p); s.f(p,'#363c45' if dark else fill,w); s.add(f'<g clip-path="url(#{c})">')
        for t in inner:
            if callable(t): t()
            else: s.f(t[0],t[1],t[2] if len(t)>2 else 0)
        s.add('</g>'); s.f(p,'none',w)
    def lens(s,cx,cy,rx,ry=None,led=False):
        ry=(ry or rx*1.2)*T[2]; cx,cy,rx=X(cx),Y(cy),rx*T[2]
        s.add(f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#e6ebf0" stroke="{INK}" stroke-width="1.8"/><ellipse cx="{cx+rx*.06:.1f}" cy="{cy}" rx="{rx*.76:.1f}" ry="{ry*.79:.1f}" fill="#5c6672" stroke="{INK}" stroke-width="1.2"/><ellipse cx="{cx+rx*.09:.1f}" cy="{cy}" rx="{rx*.56:.1f}" ry="{ry*.6:.1f}" fill="#aeb9c5"/><path d="M{cx-rx*.4:.1f} {cy-ry*.25:.1f}q{rx*.45:.1f} {-ry*.35:.1f} {rx*.95:.1f} {-ry*.12:.1f}" stroke="#fff" stroke-width="{max(1.4,rx*.1):.1f}" fill="none"/><ellipse cx="{cx+rx*.1:.1f}" cy="{cy}" rx="{rx*.22:.1f}" ry="{ry*.24:.1f}" fill="#f9fbfc" stroke="#5c6672" stroke-width="1.1"/>')
    def led(s,*ps,w=5,c='#ffffff'):
        for p in ps: s.ln(p,w+2.4); s.ln(p,w,c)
    def amber(s,p): s.f(p,'#eda23c',1.4)
    def fog(s,cx,cy,rx,ry=None):
        ry=(ry or rx*1.15)*T[2]; cx,cy,rx=X(cx),Y(cy),rx*T[2]; s.add(f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#eceff3" stroke="{INK}" stroke-width="1.8"/><ellipse cx="{cx}" cy="{cy}" rx="{rx*.7:.1f}" ry="{ry*.72:.1f}" fill="#5c6672"/><ellipse cx="{cx}" cy="{cy}" rx="{rx*.45:.1f}" ry="{ry*.48:.1f}" fill="#f4f7f9"/>')
    def grille(s,p,kind='hex',sl=-.1,fr=None,g=14,c='#565c66',bg='#101215',w=1.6,b=.42):
        """kind: hex | h | v | dia | dot | mesh | none; sl = qiyalik (dy/dx); fr = xrom hoshiya yo'li; g = qadam"""
        if fr: s.f(fr,'#f3f5f7',2.2)
        s.n+=1; i=f'p{s.n}'; T=f'patternTransform="matrix(1 {sl} .05 1 {pts(p)[0][0]:.0f} {pts(p)[0][1]:.0f})" patternUnits="userSpaceOnUse"'
        A={'hex':(17,14,'<path d="M0 3.5h4l2.500 3.500h4L13 3.500h4M0 10.500h4L6.500 7M10.500 7l2.500 3.500h4" fill="none" stroke="%s" stroke-width="1.500"/>'%c),'h':(40,g,f'<rect width="40" height="{g*b:.1f}" fill="{c}"/>'),'v':(g,40,f'<rect width="{g*b:.1f}" height="40" fill="{c}"/>'),'dia':(g,g,f'<path d="M0 {g/2}L{g/2} 0L{g} {g/2}L{g/2} {g}Z" fill="none" stroke="{c}" stroke-width="1.6"/>'),'dot':(g*1.5,g,f'<path d="M1 {g*.25}h{g*.55}M{g*.75+1} {g*.75}h{g*.55}" stroke="{c}" stroke-width="{g*.24:.1f}"/>'),'mesh':(g,g*.7,f'<path d="M0 0h{g}M0 0v{g}" stroke="{c}" stroke-width="1.5"/>')}
        if kind!='none': a,b_,q=A[kind]; s.D.append(f'<pattern id="{i}" width="{a}" height="{b_}" {T}><rect width="{a+1}" height="{b_+1}" fill="{bg}"/>{q}</pattern>')
        s.f(p,bg if kind=='none' else f'url(#{i})',w)
    def plate(s,x,y,w,h,sl=-.13,sk=0):
        x,y,w,h=X(x),Y(y),w*T[2],h*T[2]
        s.add(f'<g transform="matrix(1 {sl} {sk} 1 {x} {y}) scale({w/139.5:.4f} {h/45:.4f})"><rect width="139.5" height="45" rx="4" fill="#0c0d0f" stroke="{INK}" stroke-width="5"/><rect width="139.5" height="45" rx="4" fill="#0c0d0f" stroke="#e8eaee" stroke-width="2.2"/><image href="{MARK}" x="8" y="12" width="50" height="21"/><image href="{WORD}" x="63" y="18" width="70" height="8.5"/></g>','over')
    # ── belgilar: k = yarim eni, sl = qiyalik ──
    def badge(s,t,cx,cy,k,sl=-.1,c='#e9ecf0',sx=1):
        cx,cy,k=X(cx),Y(cy),k*T[2]
        ky=k; kx=k*sx
        if t.isupper(): ky=(sx*T[2] if sx!=1 else 2.7*k/len(t)); kx=k
        s.add(f'<g transform="matrix({kx:.3f} {kx*sl:.3f} 0 {ky:.3f} {cx} {cy})">','over'); a=lambda x:s.add(x,'over'); n='vector-effect="non-scaling-stroke"'; o=f'stroke="{INK}" stroke-width="1.3" {n}'
        if t=='bow': d='M-.36-.42h.82v.24h.54l-.18.36h-.44v.24h-.82v-.24h-.54l.18-.36h.44z'; a(f'<path d="{d}" fill="#eef0f3" stroke="{INK}" stroke-width="6" {n}/><path d="{d}" fill="#d9aa3c" stroke="#eef0f3" stroke-width="3" {n}/><path d="M-.7-.1h.42v-.24h.66v.1h-.56v.24h-.6z" fill="#f0cf78"/>' if c!='dark' else f'<path d="{d}" fill="#1b1e22" stroke="#8a919c" stroke-width="1.6" {n}/>')
        elif t=='oval': a(f'<ellipse rx="1" ry=".62" fill="{c}" {o}/><ellipse rx=".78" ry=".42" fill="#3a4048"/>')
        elif t=='hyundai': a(f'<ellipse rx="1" ry=".56" fill="none" stroke="{INK}" stroke-width="5" {n}/><ellipse rx="1" ry=".56" fill="none" stroke="{c}" stroke-width="2.6" {n}/><path d="M-.3.36C-.38 0-.32-.2-.16-.38M.3-.36C.38 0 .32.2.16.38M-.34.06C-.1.1.1-.1.34-.06" fill="none" stroke="{c}" stroke-width="3" {n}/>')
        elif t=='toyota': a(''.join(f'<ellipse cx="{x}" cy="{y}" rx="{p}" ry="{q}" fill="none" stroke="{z}" stroke-width="{w}" {n}/>' for z,w in((INK,4.6),(c,2.4)) for x,y,p,q in((0,0,1,.68),(0,-.25,.66,.3),(0,0,.27,.62))))
        elif t=='lexus': a(f'<ellipse rx="1" ry=".7" fill="none" stroke="{c}" stroke-width="2.6" {n}/><path d="M.15-.6L-.35.3H.6" fill="none" stroke="{c}" stroke-width="2.8" {n}/>')
        elif t=='star': a(f'<circle r="1" fill="none" stroke="{INK}" stroke-width="5" {n}/><circle r="1" fill="none" stroke="{c}" stroke-width="2.6" {n}/><path d="M0-.95L.13-.1.86.48 0 .16-.86.48-.13-.1z" fill="{c}"/>')
        elif t=='bmw': a(f'<circle r="1" fill="#23262b" {o}/><circle r=".64" fill="#fff"/><path d="M0 0V-.64A.64.64 0 0 0-.64 0ZM0 0V.64A.64.64 0 0 0 .64 0Z" fill="#2f7fd0"/>')
        elif t=='vw': a(f'<circle r="1" fill="#1b1e22" stroke="{c}" stroke-width="2.4" {n}/><path d="M-.38-.8L0 0 .38-.8M-.86-.3L-.4.76 0 .05.4.76.86-.3" fill="none" stroke="{c}" stroke-width="2.2" {n}/>')
        elif t=='lada': a(f'<ellipse rx="1" ry=".6" fill="#1d2126" stroke="{c}" stroke-width="2.6" {n}/><path d="M-.55.3L.1-.4C.5-.35.55.1.05.3M-.7.05C-.3.2.2.2.7 0" fill="none" stroke="{c}" stroke-width="2.8" {n}/>')
        elif t=='chery': a(f'<ellipse rx="1" ry=".6" fill="none" stroke="{c}" stroke-width="3" {n}/><path d="M-.55.45L0-.4.55.45" fill="none" stroke="{c}" stroke-width="3.4" {n}/>')
        elif t=='daewoo': a(f'<ellipse rx="1" ry=".6" fill="{c}" {o}/><path d="M-.62-.3L0 .42.62-.3M-.32-.45L0 .3.32-.45M0-.5V.35" fill="none" stroke="#3a4048" stroke-width="1.8" {n}/>')
        elif t=='geely': a(f'<path d="M-.9-.6H.9C.95.1.6.55 0 .75-.6.55-.95.1-.9-.6z" fill="#1d2126" stroke="{c}" stroke-width="2.6" {n}/><path d="M-.8-.1H.8M-.3-.55V.6M.3-.55V.6" stroke="{c}" stroke-width="1.6" {n}/>')
        elif t=='tesla': a(f'<path d="M-.8-.7C-.3-.9.3-.9.8-.7L.65-.42C.4-.5.25-.52.14-.52L0 .9-.14-.52C-.25-.52-.4-.5-.65-.42z" fill="#8b939e" {o}/>')
        elif t=='kia': a(f'<path d="M-.95.42V-.42M-.95.14L-.36-.42M-.62-.14L-.2.42M-.02.42V-.42M-.02.42L.5-.42.95.42" fill="none" stroke="{c}" stroke-width="4" {n}/>')
        elif t=='v': a(f'<path d="M-.9-.6L0 .8.9-.6.5-.6 0 .2-.5-.6z" fill="{c}" {o}/>')
        else: a(f'<text text-anchor="middle" y=".36" font-family="Arial,sans-serif" font-weight="700" font-size="1" textLength="2" lengthAdjust="spacingAndGlyphs" fill="{c}">{t}</text>')
        s.add('</g>','over')
    def rail(s,*ps,w=6,c='#22252a'):
        for p in ps: s.ln(p,w+2.4,INK,'over'); s.ln(p,w,c,'over')
    def save(s):
        x,y,X,Y=s.box; lp=pts(s.lowp); top=y-60; L=f'{P(s.lowp,False)}'; reg=L+f'L{X+60:.0f} {lp[-1][1]:.0f}L{X+60:.0f} {top:.0f}L{x-60:.0f} {top:.0f}L{x-60:.0f} {lp[0][1]:.0f}Z'
        w=[a for a in s.L['wheel']]; H=Y-y; W=X-x
        s.D.append(f'<clipPath id="sil"><path d="{s.SIL}"/></clipPath><clipPath id="bd"><path d="{reg}"/></clipPath><filter id="f" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="13"/></filter>')
        ysil=[a for a in s.sil]; lo=sorted([a for a in ysil if a[1]>y+H*.62]); base=lambda f:np.interp(x+W*f,[x+W*.12,s.wf[0],X],[s.wr[1],s.wf[1],s.wf[1]-H*.17])
        sh=[(x+W*f,base(f)+d,False) for f,d in((.06,-14),(.2,-22),(.5,-40),(.8,-40),(.94,-40),(.975,-20),(.9,2),(.75,14),(.52,0),(.25,2))]
        o=[f'<path d="{_path(sh)}" fill="#0b0d11" opacity=".4" filter="url(#f)"/>',f'<path d="{s.SIL}" fill="#0c0d10"/>',*s.L['back'],*w,'<g clip-path="url(#sil)"><g clip-path="url(#bd)">',f'<path d="{s.SIL}" fill="url(#sky)"/>',*s.L['body'],f'</g><path d="{L}" fill="none" stroke="{INK}" stroke-width="2.8"/></g>',f'<path d="{s.SIL}" fill="none" stroke="{INK}" stroke-width="3.6"/>',*s.L['over']]
        v=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x-22:.0f} {y-14:.0f} {W+66:.0f} {H+50:.0f}" stroke-linejoin="round" stroke-linecap="round"><defs>'+''.join(s.D)+'</defs>'+''.join(o)+'</svg>'
        open(f'svg/{s.id}.svg','w',encoding='utf8').write(v)
def draw(i):
    c=Car(i); t=open(f'c/{i}.py',encoding='utf8').read(); x0,y0,z=c.G; T[:]=[-x0*z,-y0*z,z] if t.startswith('#ref') else [0,0,1/K]; ns={k:getattr(c,k) for k in dir(c) if not k.startswith('_')}
    def wheels(rear,front,**k):
        c.wr=(X(rear[0]),Y(rear[1]+rear[3]+k.get('rw',(11,25))[1])); c.wf=(X(front[0]),Y(front[1]+front[3]+k.get('fw',(20,35))[1])); q={a:b for a,b in k.items() if a not in('rw','fw','rt','ft')}
        c.wheel(*rear,wall=k.get('rw',(11,25)),tread=k.get('rt',36),**q); c.wheel(*front,wall=k.get('fw',(20,35)),tread=k.get('ft',17),**q)
    ns['wheels']=wheels; ns['rr']=rr; ns['INK']=INK; exec(compile(t,i,'exec'),ns); c.save()
