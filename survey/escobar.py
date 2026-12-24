"""Bake one binary package per z14 tile. Store heights in 20 cm increments and 16-bit local coordinates."""
from geo_source import HttpFile,root,pq
import numpy as np,shapely,struct,json,math
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
folder=root.parent/'public'/'escobar'
folder.mkdir(parents=True,exist_ok=True)
(root/'cache').mkdir(exist_ok=True)
f=pq.ParquetFile(HttpFile())
groups=[]
for i in range(f.num_row_groups):
    g=f.metadata.row_group(i)
    if g.column(5).statistics.min < -58.66 and g.column(7).statistics.max > -58.92 and g.column(6).statistics.min < -34.265 and g.column(8).statistics.max > -34.48:
        groups.append(i)
def load(i):
    path=root/'cache'/f'esc-{i}.parquet'
    if not path.exists():
        g=f.metadata.row_group(i)
        first=g.column(0).data_page_offset
        last=g.column(9).data_page_offset+g.column(9).total_compressed_size
        import requests
        class Region(HttpFile):
            def __init__(self):
                self.pos=0
                self.size=total_size
            def read(self,n=-1):
                if self.pos>=first and self.pos+n<=last:
                    start=self.pos-first
                    self.pos+=n
                    return data[start:start+n]
                return other.read_at(n,self)
        class Tail:
            def read_at(self,n,region):
                pos=region.pos
                region.pos+=n
                assert pos>=total_size-len(tail)
                return tail[pos-total_size:pos-total_size+n or None]
        other=Tail()
        r=requests.get(url,headers={'Range':f'bytes={first}-{last-1}'},timeout=90)
        assert r.status_code==206
        data=r.content
        t=pq.ParquetFile(Region()).read_row_group(i,columns=['geometry','height'])
        pq.write_table(t,path)
    return pq.read_table(path)
from geo_source import url
http=HttpFile()
total_size=http.size
http.seek(-max(65536,f.metadata.serialized_size+8),2)
tail=http.read()
print('groups',len(groups),flush=True)
tiles=defaultdict(bytearray)
total=0
with ThreadPoolExecutor(5) as pool:
    for ix,t in zip(groups,pool.map(load,groups)):
        polys=shapely.from_wkb(t['geometry'].to_numpy())
        h=t['height'].to_numpy()
        polys,idx=shapely.get_parts(polys,return_index=True)
        polys=shapely.simplify(polys,.000008)
        coords,ids=shapely.get_coordinates(shapely.get_exterior_ring(polys),return_index=True)
        coords[:,0]=(coords[:,0]+180)*16384/360
        coords[:,1]=(1-np.arcsinh(np.tan(np.radians(coords[:,1])))/math.pi)*8192
        starts=np.flatnonzero(np.diff(ids,prepend=-1))
        for start,end in zip(starts,[*starts[1:],len(ids)]):
            x,y=coords[start].astype(int)
            if not(5511<=x<=5521 and 9854<=y<=9864):continue
            height=h[idx[ids[start]]]
            if not math.isfinite(height):continue
            ring=np.round((coords[start:end-1]-[x,y])*24576).astype(np.int16)
            if len(ring)<3 or len(ring)>255:continue
            pack=tiles[(x,y)]
            pack.extend(struct.pack('<BB',len(ring),max(12,min(255,round(height*5)))))
            pack.extend(ring.tobytes())
            total+=1
        print(ix,total,flush=True)
for (x,y),data in tiles.items():(folder/f'{x}-{y}.bin').write_bytes(data)
print(len(tiles),total)
