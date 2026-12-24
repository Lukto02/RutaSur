# Paso 1 de los centros de los pueblos: saca del extracto de OpenStreetMap de Argentina (el de survey/osm-detalles.py) todo lo que
# hay de equipamiento: plazas, templos, municipios, escuelas, comisarías, hospitales, bomberos, clubes, terminales, bancos,
# estaciones, tanques de agua y lo que hay adentro de las plazas (senderos, fuentes, monumentos, juegos, pérgolas).
#   python -P -X utf8 survey/pueblos-crudo.py survey/cache/osm/argentina-latest.osm.pbf survey/cache/pueblos/crudo.jsonl
# Una línea por elemento: { t: "n" | "w", id, g: [[lon, lat], ...], p: {etiquetas} }. Datos © OpenStreetMap contributors, ODbL.
import json, sys, time
import osmium

AMENITY = {"place_of_worship", "townhall", "school", "kindergarten", "police", "hospital", "clinic", "doctors", "fire_station", "bus_station", "bank", "social_centre", "community_centre", "fountain", "courthouse", "library", "theatre", "post_office", "monastery"}
LEISURE = {"park", "garden", "playground", "bandstand", "sports_centre", "stadium", "pitch"}
MAN_MADE = {"water_tower", "silo", "flagpole", "tower", "storage_tank"}
RAILWAY = {"station", "halt"}
CLAVES = ("name", "amenity", "leisure", "man_made", "railway", "building", "religion", "denomination", "historic", "memorial", "tourism", "artwork_type", "place", "landuse", "highway", "height", "building:levels", "building:material", "building:colour", "architect", "start_date", "sport", "wikidata", "tower:type", "shelter_type", "abandoned", "disused", "train", "surface", "social_facility", "club", "government", "office", "natural", "public_transport", "population", "capacity", "operator", "isced:level", "abandoned:railway", "disused:railway", "content")

def sirve(t):
    return (t.get("amenity") in AMENITY or t.get("leisure") in LEISURE or t.get("man_made") in MAN_MADE or t.get("railway") in RAILWAY or t.get("abandoned:railway") in RAILWAY or t.get("disused:railway") in RAILWAY
            or t.get("historic") in ("monument", "memorial", "church", "railway_station") or t.get("tourism") == "artwork" or t.get("place") in ("square", "city", "town", "village", "hamlet")
            or t.get("building") in ("church", "chapel", "cathedral", "train_station", "civic", "townhall", "government") or t.get("club") or t.get("office") == "government" or t.get("shelter_type") == "gazebo")

ini = time.time()
n = 0
with open(sys.argv[2], "w", encoding="utf-8", newline="\n") as f:
    fp = osmium.FileProcessor(sys.argv[1], osmium.osm.NODE | osmium.osm.WAY).with_locations("flex_mem").with_filter(osmium.filter.KeyFilter("amenity", "leisure", "man_made", "railway", "abandoned:railway", "disused:railway", "historic", "tourism", "place", "building", "club", "office", "shelter_type"))
    for o in fp:
        t = o.tags
        if not sirve(t):
            continue
        if o.is_node():
            g = [[round(o.location.lon, 7), round(o.location.lat, 7)]]
        else:
            try:
                g = [[round(q.lon, 7), round(q.lat, 7)] for q in o.nodes]
            except osmium.InvalidLocationError:
                continue
        f.write(json.dumps({"t": "n" if o.is_node() else "w", "id": o.id, "g": g, "p": {k: t[k] for k in CLAVES if k in t}}, ensure_ascii=False, separators=(",", ":")) + "\n")
        n += 1
print(n, "elementos", round(time.time() - ini), "s")
