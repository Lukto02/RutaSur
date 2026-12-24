"""Transform the sparse reconstruction to local east, up, south in metres."""
import pycolmap as pc
from source import cache, data, np, cv2
import math
rec=max((pc.Reconstruction(p) for p in (cache/'models').iterdir() if p.is_dir()),key=lambda r:r.num_reg_images())
images={int(i.name[:3]):i for i in rec.images.values()}
ids=sorted(images)
gps=np.array([[(float(data[i]['lng'])+58.381627)*91628,(float(data[i]['lat'])+34.603709)*-111320] for i in ids])
centers=np.array([images[i].projection_center() for i in ids])
def unit(v):return v/np.linalg.norm(v)
def rotation(i):return images[i].cam_from_world().rotation.matrix()
up=unit(-np.mean([rotation(i)[1] for i in ids],0))
along=unit(centers[-1]-centers[0])
up=unit(up-up.dot(along)*along)
right=unit(np.cross(along,up))
axes=np.array([right,up,-along])
source=(centers-centers.mean(0))@axes.T
m,mask=cv2.estimateAffinePartial2D(source[:,[0,2]],gps,ransacReprojThreshold=5)
scale=np.linalg.norm(m[0,:2])
R=np.eye(3)*scale
R[np.ix_([0,2],[0,2])]=m[:,:2]
R=R@axes
offset=np.array([m[0,2],1.55,m[1,2]])-R@centers.mean(0)
def transform(x):return x@R.T+offset
def project(x,i):
    pose=images[i].cam_from_world()
    return images[i].camera.img_from_cam((x-offset)@np.linalg.inv(R.T)@rotation(i).T+pose.translation)
p3=[p for p in rec.points3D.values() if p.track.length()>=3 and p.error<2.5]
points=transform(np.array([p.xyz for p in p3]))
if __name__=='__main__':
    print(rec.summary(),images[ids[0]].camera,len(points))
    for i,a,b in zip(ids,transform(centers),gps):
        print(i,a.round(1),b.round(1))
    h=np.zeros((250,220))
    for x,y,z in points:
        if 2<y<70 and -30<x<188 and -145<z<100:h[round(z+146),round(x+30)]+=1
    heat=cv2.resize(np.uint8(255*np.clip(np.log(1+h)/3,0,1)),None,fx=4,fy=4,interpolation=0)
    for a in range(0,220,10):
        heat[:,a*4]=60
        cv2.putText(heat,str(a-30),(a*4,18),0,.4,210)
    for b in range(6,250,10):
        heat[b*4,:]=60
        cv2.putText(heat,str(b-146),(0,b*4),0,.4,210)
    cv2.imwrite(str(cache/'heat.jpg'),heat)
