# Una pasada (2,5 min) por el extracto: todas las calles y vías con sus etiquetas y puntos, a un JSONL comprimido (160 MB).
# survey/osm-calles.py saca de ahí los pasos bajo nivel, los carriles continuos y las veredas sin volver a leer el pbf.
#   python -P survey/osm-vias.py survey/cache/osm/argentina-latest.osm.pbf survey/cache/osm-vias.jsonl.gz
import sys, json, gzip, osmium
R={"motorway","motorway_link","trunk","trunk_link","primary","primary_link","secondary","secondary_link","tertiary","tertiary_link","unclassified","residential","living_street","service","road","track"}
K=("name","ref","oneway","junction","lanes","width","est_width","sidewalk","sidewalk:left","sidewalk:right","sidewalk:both","tunnel","bridge","layer","covered","surface","service","access","parking:both","parking:left","parking:right","maxheight","footway","embankment","cutting")
out=gzip.open(sys.argv[2],"wt",encoding="utf8",compresslevel=3); n=0
class H(osmium.SimpleHandler):
    def way(self,w):
        global n
        t=w.tags; h=t.get("highway"); r=t.get("railway"); 
        if h=="footway" and t.get("footway")=="sidewalk": pass
        elif h not in R and r not in ("rail","light_rail"): return
        try: p=[(round(q.lon*1e7),round(q.lat*1e7)) for q in w.nodes]
        except osmium.InvalidLocationError: return
        d={"i":w.id,"h":h or "","r":r or "","t":{k:t[k] for k in K if k in t},"a":w.nodes[0].ref,"b":w.nodes[-1].ref,"p":p}
        out.write(json.dumps(d,separators=(",",":"),ensure_ascii=False)+"\n"); n+=1
H().apply_file(sys.argv[1],locations=True,idx="flex_mem"); out.close(); print(n)
