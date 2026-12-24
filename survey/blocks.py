from geo_source import HttpFile,root,pq
f=pq.ParquetFile(HttpFile())

import numpy as np,shapely,json
groups=[]
for i in range(f.num_row_groups):
    g=f.metadata.row_group(i)
    if g.column(5).statistics.min < -58.364 and g.column(7).statistics.max > -58.4 and g.column(6).statistics.min < -34.59 and g.column(8).statistics.max > -34.618:
        groups.append(i)
print(len(groups),groups[:15],flush=True)
if len(groups)>30:exit()
for i in groups:
    t=f.read_row_group(i,columns=['geometry','height','source'])
    print(i,shapely.from_wkb(t['geometry'][0].as_py()).bounds,flush=True)
    if i==groups[0]: result=[];sources=set()
    for raw,h,s in zip(*[t[k].to_pylist() for k in ('geometry','height','source')]):
        poly=shapely.from_wkb(raw)
        x,y=poly.bounds[:2]
        if not (-58.397<x<-58.366 and -34.616<y<-34.591):continue
        for p in shapely.get_parts(poly):
            if p.geom_type!='Polygon':continue
            ring=np.array(p.simplify(.000006).exterior.coords)[:-1,:2]
            ring=np.round((ring-[-58.381627,-34.603709])*[916280,-1113200]).astype(int)
            if len(ring)<3 or not h or not np.isfinite(h):continue
            cx,cy=ring.mean(axis=0)
            if abs(cx)>13500 or abs(cy)>13500 or abs(shapely.Polygon(ring).area)<2200:continue
            result.append([round(max(3,min(h,220))*10),*ring.flatten().tolist()])
            sources.add(s)
print(len(result),sources,np.percentile([r[0]*.1 for r in result],[10,50,75,95,99]))
print([(r[0]/10,int(np.mean(r[1::2])/10),int(np.mean(r[2::2])/10)) for r in result if abs(np.mean(r[1::2]))<1050 and abs(np.mean(r[2::2]))<1100][:26])
(root.parent/'public/nueve/blocks.json').write_text(json.dumps(result,separators=(',',':')))

