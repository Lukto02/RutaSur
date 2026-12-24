"""Estimate wall planes from SfM landmarks and bake multi-view ortho-textures."""
from align import *
from source import out
import sys,json
from functools import lru_cache
from scipy.optimize import least_squares
density=int(sys.argv[1]) if len(sys.argv)>1 else 22
@lru_cache(maxsize=6)
def source(i):
    return cv2.imread(str(cache/f'{i}.jpg'))
def fit(a,b):
    a,b=np.array(a,float),np.array(b,float)
    direction=unit(b-a)
    normal=np.array([-direction[1],direction[0]])
    delta=points[:,[0,2]]-a
    along=delta@direction
    off=delta@normal
    mask=(along>.2)&(along<np.linalg.norm(b-a)-.2)&(abs(off)<2.2)&(points[:,1]>2.8)
    if mask.sum()<8:return a,b,0
    def residual(v):
        return off[mask]-v[0]-along[mask]*v[1]
    intercept,slope=least_squares(residual,[0,0],loss='soft_l1',f_scale=.25,bounds=([-1.4,-.09],[1.4,.09])).x
    return a+normal*intercept,b+normal*(intercept+slope*np.linalg.norm(b-a)),int(mask.sum())
def bake(name,start,end,h,views):
    a,b,count=fit(start,end)
    length=np.linalg.norm(a-b)
    w=int(length*density)
    rows=int(h*density)
    v,u=np.mgrid[0:rows,0:w]
    xs=a[0]+(b[0]-a[0])*u/(w-1)
    zs=a[1]+(b[1]-a[1])*u/(w-1)
    xyz=np.stack([xs,h*(1-v/(rows-1)),zs],axis=2).reshape(-1,3)
    best=np.zeros((rows,w),np.float32)
    result=np.zeros((rows,w,3),np.uint8)
    for i in views:
        pos=transform(images[i].projection_center())
        if np.max((xyz[::200]-pos)@(rotation(i)[2]@R.T))<0:continue
        xy=project(xyz,i).reshape(rows,w,2).astype(np.float32)
        x,y=xy.transpose(2,0,1)
        valid=(x>12)&(x<3060)&(y>8)&(y<1710)
        margin=np.minimum(np.minimum(3072-x,x),np.minimum(1728-y,y))
        score=np.where(valid,np.clip(margin/100,.01,1)/np.hypot(xs-pos[0],zs-pos[2]),0)
        keep=score>best
        if not keep.any():continue
        raw=cv2.remap(source(i),xy,None,cv2.INTER_LINEAR)
        best[keep]=score[keep]
        result[keep]=raw[keep]
    print(name,a.round(2),b.round(2),count,round((best>0).mean(),3),flush=True)
    cv2.imwrite(str(out/(name+'.webp')),result[:,::-1],[cv2.IMWRITE_WEBP_QUALITY,92])
    return dict(name=name,a=a.tolist(),b=b.tolist(),height=h,points=count)
walls=[
 ('diagonal',[91,33],[72,25],22,range(380,391)),
 ('esquina',[72,25],[69.4,21],23,range(379,391)),
 ('pellegrini',[69.4,21],[69,0],23,range(378,394)),
 ('corrientes',[85,-28],[70,-27],29,range(378,400)),
 ('norte',[70,-27],[68,-39],28,range(378,400)),
 ('teatro',[66,-39],[66,-61],29,range(379,402)),
 ('carteles',[66,-61],[65,-92],31,range(379,406)),
 ('torre',[65,-92],[64,-130],28,range(383,409))]
if __name__=='__main__':
    walls=[bake(*w) for w in walls]
    for i in [0,1,3,4,5,6]:
        joint=((np.array(walls[i]['b'])+np.array(walls[i+1]['a']))/2).tolist()
        walls[i]['b']=joint
        walls[i+1]['a']=joint
    stats=dict(images=len(images),points=rec.num_points3D(),mean_reprojection_error=rec.compute_mean_reprojection_error(),gps_rmse_m=float(np.mean(np.sum((transform(centers)[:,[0,2]]-gps)**2,axis=1))**.5))
    (out/'metrics.json').write_text(json.dumps(stats,indent=2))
    (cache.parent/'walls.json').write_text(json.dumps(walls,indent=2))
    tiles=[cv2.imread(str(out/(w['name']+'.webp'))) for w in walls]
    thumb=[cv2.resize(t,(int(t.shape[1]*300/t.shape[0]),300)) for t in tiles]
    for n in range(2):cv2.imwrite(str(cache/f'wall{n}.jpg'),np.hstack(thumb[4*n:4*n+4]))
