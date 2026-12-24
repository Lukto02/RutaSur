# datos/: fuentes públicas para el terreno

Herramientas para bajar, comparar y preparar datos públicos de elevación, cobertura del suelo y agua
de una zona, y elegir qué usa el juego. El juego no lee nada de esta carpeta: baja sus teselas en el
navegador (dem.js, cobertura.js, el mapa base). Lo de acá sirve para probar fuentes nuevas antes de
cambiar el juego, y para preprocesar las que no se pueden pedir desde el navegador.

## Instalar

```sh
python -m venv datos/.venv
datos/.venv/Scripts/pip install numpy rasterio pillow scipy requests mapbox-vector-tile
```

`datos/.venv/` y `datos/cache/` no van a git. Lo bajado queda en `datos/cache/<fuente>/` y es dato
no confiable: se lee con numpy, rasterio o PIL y nunca se ejecuta (los zip del IGN se abren sólo para
sacar los `.img/.ige/.rrd/.xml`, con el nombre saneado).

Correr siempre con `python -I -X utf8` (aislado y en UTF-8): los scripts agregan su propia carpeta al
`sys.path`.

## Herramientas

| Script | Qué hace |
|---|---|
| `fuentes.py` | Módulo con las zonas de prueba (`ZONAS`) y una clase por fuente con `.muestrear(lat, lon)`: Terrarium (AWS), Mapterhorn, Copernicus GLO-30 (COG en S3 con ventanas por `/vsicurl/`), MDE-Ar del IGN (busca la hoja por WMS GetFeatureInfo y baja el zip), WorldCover (tiler de Planetary Computer) y las capas del mapa base de OpenFreeMap (`ofm_lineas`). |
| `comparar_dem.py [zona…]` | Compara las fuentes de elevación en una grilla de 10 m: diferencia y RMS contra Copernicus, ruido (laplaciano a 30 m) y, sobre las calles del mapa base, quiebre del perfil (`curv`, segunda diferencia de la pendiente cada 30 m), pendiente p95 y máxima y fracción de tramos de más de 8 %. Escribe `cache/informes/dem-<zona>.json` y un sombreado lado a lado (`.png`). |
| `cobertura_zona.py [zona…]` | Fracción de cada clase de WorldCover y cursos de agua del mapa base en la zona; imagen con la leyenda oficial en `cache/informes/cobertura-<zona>.png`. |

Zonas: `escobar`, `cordoba`, `mendoza`, `potrerillos`, `bariloche`, `jujuy`, `quebrada`, `pampa`
(RN 5 cerca de Chivilcoy). Para otra, agregarla a `ZONAS` con `(lat, lon, radio_m)`.

## Pruebas en el juego

- `node survey/terreno.mjs nombre lat lon [radio] ["relieve=0&dem=terrarium"]`: recorre las calles
  como el auto (cada 1 m) y mide salto, pendiente, quiebre, metros "en el aire" a 100/50 km/h y puntos
  donde el suelo tapa la calzada; además triángulos, llamadas de dibujo y lo que tardó el relieve por
  tesela. El extra de la dirección apaga el relieve nuevo y fuerza el DEM viejo, para comparar.
- `?dem=terrarium` / `?dem=mapterhorn` y `?relieve=0` en la dirección del juego hacen lo mismo a mano.

## Extender a una fuente que no se puede pedir desde el navegador

Copernicus en S3, el MDE-Ar del IGN y WorldCover en S3 no tienen CORS. Si alguna vez conviene una de
ésas en el juego:

1. Muestrearla con `fuentes.py` en una grilla Web Mercator (las teselas z12 del juego: 512 × 512).
2. Codificarla en Terrarium (`R = floor((h + 32768) / 256)`, `G = floor(h + 32768) % 256`,
   `B = frac · 256`) y guardarla como PNG sin pérdida en `public/dem/<fuente>/12/x/y.png`.
3. Agregar la fuente a `DEM_SOURCES` de dem.js antes de Mapterhorn (con su `size`).

Hoy no hace falta: Mapterhorn ya sirve Copernicus con CORS, y el MDE-Ar de 30 m no le gana fuera de
Escobar (ver la tabla del README, "Datos públicos y terreno conducible").
