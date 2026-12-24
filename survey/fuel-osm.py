from pathlib import Path
import json, requests
cache=Path(__file__).resolve().parent/'cache'
cache.mkdir(exist_ok=True)
def read(filename,query):
    f=cache/filename
    if not f.exists():
        r=requests.get('https://overpass-api.de/api/interpreter',params={'data':'[out:json][timeout:55];'+query},headers={'User-Agent':'RutaSurLocal/0.2 (Escobar open map rendering; Windows)','Accept':'application/json'},timeout=100)
        r.raise_for_status()
        f.write_text(json.dumps(r.json()))
    return json.loads(f.read_bytes())['elements']
stations=read('estaciones.json','nwr[amenity=fuel](-34.50,-58.93,-34.25,-58.65);out geom;')
nearby=read('estaciones-detalle.json','nwr[amenity=fuel](-34.47,-58.91,-34.27,-58.67)->.fuel;(way(around.fuel:65)[building];way(around.fuel:55)[highway];node(around.fuel:55)[amenity=fuel];);out geom;')
print(len(stations),len(nearby))
from shapely.geometry import Polygon, Point, LineString
import numpy as np, math
def geom(s):
    if 'geometry' not in s:return Point(s['lon']*91900,-s['lat']*111320)
    xy=[(p['lon']*91900,-p['lat']*111320) for p in s['geometry']]
    return Polygon(xy) if xy[0]==xy[-1] else LineString(xy)
def coords(p):return [round(-p.y/111320,7),round(p.x/91900,7)]
sites=[]
for s in stations:
    if s['type']=='relation':continue
    parcel=geom(s)
    lat,lon=coords(parcel.centroid)
    if not(-34.47<lat<-34.27 and -58.91<lon<-58.67):continue
    around=[(geom(a),a['tags']) for a in nearby if a['type']=='way' and geom(a).distance(parcel)<48]
    buildings=sorted([(p,t) for p,t in around if t.get('building') and p.area>45],key=lambda pair:pair[0].distance(parcel.centroid))
    streets=[(p,t) for p,t in around if t.get('highway') in ['motorway','trunk','primary','secondary','tertiary','residential','unclassified']]
    streets.sort(key=lambda e:e[0].distance(parcel.centroid))
    street=next((t['name'] for p,t in streets if 'name' in t),'')
    roofs=[p for p,t in buildings if t['building']=='roof' and (p.distance(parcel)<20 or parcel.contains(p.centroid))]
    if not roofs: roofs=[p for p,t in buildings if p.distance(parcel.centroid)<6 and p.area<1400 and t['building']=='yes'][:1]
    if not roofs and 70<parcel.area<1100: roofs=[parcel]
    brand=s['tags'].get('brand') or s['tags'].get('name') or 'GNC'
    if lat> -34.41: print(s['id'],brand,street,round(parcel.area),[(round(p.area),t['building'],round(p.distance(parcel.centroid))) for p,t in buildings[:5]])
    for roof in roofs or [None]:
        center=roof.centroid if roof else parcel.centroid
        angle=0
        width,depth=19,13
        if roof:
            rect=np.array(roof.minimum_rotated_rectangle.exterior.coords)
            diff=np.diff(rect,axis=0)
            sizes=np.linalg.norm(diff,axis=1)
            width,depth=sizes.max(),sizes.min()
            angle=math.atan2(*diff[np.argmax(sizes)][::-1])
        elif streets:
            line=streets[0][0]
            pos=line.project(center)
            a,b=line.interpolate(max(0,pos-2)),line.interpolate(pos+2)
            angle=math.atan2(b.y-a.y,b.x-a.x)
        if any(geom0.distance(center)<13 for geom0,_ in sites):continue
        yard=[]
        if 400<parcel.area<9000 and not s['tags'].get('building') and parcel.contains(center):
            basis=np.array([[math.cos(angle),-math.sin(angle)],[math.sin(angle),math.cos(angle)]])
            yard=np.round((np.array(parcel.exterior.coords)[:-1]-np.array([center.x,center.y]))@basis,2).tolist()
        sites.append((center,dict(yard=yard,id=s['id'],brand=brand,street=street,ll=coords(center),angle=round(angle,4),w=round(width,1),d=round(depth,1),source='roof' if any(p==roof and t['building']=='roof' for p,t in buildings) else 'estimated')))
out=cache.parent.parent/'public'/'escobar'
out.mkdir(exist_ok=True)
(out/'fuel.json').write_text(json.dumps([s for _,s in sites],ensure_ascii=False,indent=1),encoding='utf8')
