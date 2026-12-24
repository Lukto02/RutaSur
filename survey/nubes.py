# Nubes de buen tiempo (nubes.js) simuladas sin placa: python survey/nubes.py carpeta -> ruido.png (va a public/tex/nubes.png) y nubes.png (4 vistas).
import numpy as np, sys
from PIL import Image
N=256
def h(ix,iy,s):
    v=np.sin(ix*127.1+iy*311.7+s*74.7)*43758.5453; return v-np.floor(v)
def val(c,s):  # ruido de valor que se repite, c celdas
    g=np.arange(N)/N*c; X,Y=np.meshgrid(g,g); i=np.floor(X).astype(int); j=np.floor(Y).astype(int); f=X-i; k=Y-j; f=f*f*(3-2*f); k=k*k*(3-2*k)
    H=lambda a,b:h(a%c,b%c,s)
    return (H(i,j)*(1-f)+H(i+1,j)*f)*(1-k)+(H(i,j+1)*(1-f)+H(i+1,j+1)*f)*k
def wor(c,s):
    g=np.arange(N)/N*c; X,Y=np.meshgrid(g,g); i=np.floor(X).astype(int); j=np.floor(Y).astype(int); d=np.full(X.shape,9.)
    for a in(-1,0,1):
        for b in(-1,0,1):
            u,v=(i+a)%c,(j+b)%c; px=i+a+h(u,v,s); py=j+b+h(u,v,s+5); d=np.minimum(d,(px-X)**2+(py-Y)**2)
    return 1-np.minimum(1,np.sqrt(d))
def nor(a): lo,hi=np.percentile(a,[1,99]); return np.clip((a-lo)/(hi-lo),0,1)
R=nor(.5*val(4,1)+.3*wor(6,2)+.2*val(9,3)); G=nor(.5*wor(10,4)+.3*wor(21,5)+.2*wor(43,6))
Image.fromarray((np.dstack([R,G,R])*255).astype('uint8')).save(sys.argv[1]+"/ruido.png")
def mips(t):
    o=[t]
    while o[-1].shape[0]>8: a=o[-1]; o.append((a[::2,::2]+a[1::2,::2]+a[::2,1::2]+a[1::2,1::2])/4)
    return o
def texl(M,u,v,l):
    l=np.clip(l,0,len(M)-1.001); i=int(0); out=np.zeros_like(u); lo=np.floor(l).astype(int); f=l-lo
    for i in range(len(M)-1):
        m=lo==i
        if m.any(): out[m]=tex(M[i],u[m],v[m])*(1-f[m])+tex(M[i+1],u[m],v[m])*f[m]
    return out
def tex(t,u,v):
    N=t.shape[0]
    x=(u%1)*N-.5; y=(v%1)*N-.5; i=np.floor(x).astype(int); j=np.floor(y).astype(int); f=x-i; k=y-j
    q=lambda a,b:t[b%N,a%N]
    return (q(i,j)*(1-f)+q(i+1,j)*f)*(1-k)+(q(i,j+1)*(1-f)+q(i+1,j+1)*f)*k
MG=mips(G)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def cielo(W,H,pitch,yaw,fov=60,sun=(.5,.75,.4),P=dict()):
    p=dict(esc=.24,thr=.66,sube=.34,esp=.30,det=.42,pasos=10,blur=.8); p.update(P)
    y,x=np.mgrid[0:H,0:W]; t=np.tan(np.radians(fov/2)); X=(x-W/2)/(H/2)*t; Y=-(y-H/2)/(H/2)*t; Z=-np.ones_like(X)
    a=np.radians(pitch); Y,Z=Y*np.cos(a)-Z*np.sin(a),Y*np.sin(a)+Z*np.cos(a); b=np.radians(yaw); X,Z=X*np.cos(b)-Z*np.sin(b),X*np.sin(b)+Z*np.cos(b)
    L=np.sqrt(X*X+Y*Y+Z*Z); X,Y,Z=X/L,Y/L,Z/L; hh=np.maximum(Y,0)
    c=np.dstack([np.interp(hh,[0,.28,1],v) for v in([.55,.2,.05],[.68,.36,.14],[.85,.62,.36])]); c=c
    s=np.array(sun)/np.linalg.norm(sun)
    qx,qz=X/(hh+.07),Z/(hh+.07); esp=p['esp']*np.minimum(1,hh*3.2+.12)
    T=np.ones_like(X); C=np.zeros(X.shape+(3,))
    n=p['pasos']; paso=esp*np.sqrt(qx*qx+qz*qz)/n; lod=np.log2(np.maximum(1e-3,paso*p['esc']*2.7*N*p['blur']))
    ign=(52.9829189*((.06711056*x+.00583715*y)%1))%1
    def dens(px,pz,k): 
        m=tex(R,px*p['esc'],pz*p['esc']); d=texl(MG,px*p['esc']*2.7+.3+.05*k,pz*p['esc']*2.7-.03*k,lod)
        return m+(d-.5)*p['det']*(.55+.9*k)-p['thr']-p['sube']*k*k
    for i in range(n):
        k=(i+.15+.7*ign)/n; px=qx*(1+esp*k); pz=qz*(1+esp*k); d=dens(px,pz,k)
        al=ss(0,.13,d)*.62
        ds=dens(px+s[0]*.16,pz+s[2]*.16,np.minimum(1,k+.25)) # hacia el sol
        luz=np.clip(.50+.42*k+.35*(1-ss(-.12,.16,ds)),0,1.12)
        col=np.dstack([luz*.97,luz*.985,.08+luz*.95])
        C+=(T*al)[...,None]*col; T*=1-al
    v=ss(.012,.07,hh); C*=v[...,None]; A=(1-T)*v
    o=c*(1-A)[...,None]+C
    hz=ss(.12,-.0,Y)[...,None]*.55; o=o*(1-hz)+np.array([.72,.8,.9])*hz
    o[Y<0]=[.12,.15,.06]
    return (np.clip(o,0,1)**(1/2.2)*255).astype('uint8')
D=sys.argv[1]
if __name__=="__main__":
    v=[cielo(820,470,6,0),cielo(820,470,6,120),cielo(820,470,28,200),cielo(820,470,6,250,P=dict(thr=.58))]
    Image.fromarray(np.vstack([np.hstack(v[:2]),np.hstack(v[2:])])).save(D+"/nubes.png")
