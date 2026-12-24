"""Precompute above-ground occlusion from the district LoD1 elevation grid.
Encode the height of the western skyline at each receiver for afternoon light."""
import cv2 as cv, numpy as np,json
from pathlib import Path
base=Path(__file__).resolve().parent
folder=base.parent/'public'/'nueve'
rows=json.loads((folder/'blocks.json').read_text())
N=3072
center=N//2
h=np.zeros((N,N),np.float32)
for row in sorted(rows):
    dm,*coords=row
    pts=np.array(coords).reshape(-1,2)/10
    x,z=pts.mean(axis=0)
    if abs(x)<50 and abs(z)<185 or 61<x<104 and -142<z<40:continue
    cv.fillPoly(h,[np.int32(np.round(pts+center))],float(dm)/10)
for wall in json.loads((base/'walls.json').read_text()):
    a=np.array(wall['a'])
    b=np.array(wall['b'])
    u=(a-b)/np.linalg.norm(a-b)
    d=8*np.array([u[1],-u[0]])
    cv.fillPoly(h,[np.int32(np.round(np.array([a,b,b+d,a+d])+center))],float(wall['height']))
cv.rectangle(h,(center-3,center-3),(center+3,center+3),62,-1)
occ=(h>1).astype(np.float32)
near=cv.GaussianBlur(occ,(0,0),3)
far=cv.GaussianBlur(occ,(0,0),14)
# Scan east in the sun direction; keep the current building out of its own shadow.
shadow=np.zeros_like(h)
for x in range(1,N):
    prev=np.maximum(shadow[:,x-1],h[:,x-1])
    shift=round(x*76/170)-round((x-1)*76/170)
    shadow[:-1,x]=np.maximum(0,prev[shift:N-1+shift]-91/170)
atlas=np.uint8(np.clip(np.stack([h*2,255*(near*.6+far*.4),shadow*2],axis=2),0,255))
cv.imwrite(str(folder/'horizon.png'),atlas,[cv.IMWRITE_PNG_COMPRESSION,9])
