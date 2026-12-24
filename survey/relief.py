"""Recover shallow surface relief from reliable triangulated points.
Keep edges fixed where independently observed planes meet."""
import json
from scipy.spatial import cKDTree
from align import *
file=cache.parent/'walls.json'
walls=json.loads(file.read_text())
for wall in walls:
    a,b=np.array(wall['a']),np.array(wall['b'])
    h=wall['height']
    L=np.linalg.norm(a-b)
    tangent=(a-b)/L
    normal=np.array([-tangent[1],tangent[0]])
    xz=points[:,[0,2]]-b
    u,d=xz@tangent,xz@normal
    y=points[:,1]
    ok=(u>0)&(u<L)&(y>1)&(y<h)&(abs(d)<.8)
    cols=int(np.ceil(L))
    rows=h
    yy,xx=np.mgrid[h:0:complex(rows+1),0:L:complex(cols+1)]
    dist,idx=cKDTree(np.stack([u[ok],y[ok]],axis=1)).query(np.stack([xx,yy],axis=-1),k=min(6,ok.sum()))
    weight=np.exp(-.5*(dist/1.25)**2)
    depth=np.sum(d[ok][idx]*weight,axis=-1)/(1.5+weight.sum(axis=-1))
    depth=np.clip(depth,-.34,.34)
    depth[[0,-1],:]=0
    depth[:,[0,-1]]=0
    wall.update(cols=cols,rows=rows,reliefCm=np.rint(100*depth).astype(int).flatten().tolist())
    print(wall['name'],int(ok.sum()),round(depth.min(),2),round(depth.max(),2))
file.write_text(json.dumps(walls,separators=(',',':')))

