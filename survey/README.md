# Reconstrucción del entorno del Obelisco

El juego arranca en la calzada hacia el norte junto a la Plaza de la República. Se puede girar la vista arrastrando la escena, incluso durante la conducción. El visor de secuencias de fotos sigue disponible como referencia opcional.

## Qué está medido

Se procesaron 33 fotos consecutivas de la [secuencia 1264371](https://kartaview.org/details/1264371/380) de KartaView del 11 de julio de 2018. COLMAP registró 32 vistas, con 3.210 puntos y 20.442 observaciones. La media del error de reproyección fue de 0,86 píxeles. El ajuste a las mismas posiciones GPS usadas para escalar el modelo dio un error cuadrático medio de 1,16 m. Es una medida interna de ajuste. La precisión geográfica absoluta no se validó con mediciones independientes.

El sistema local tiene origen en el Obelisco y ejes este, altura y sur. Para ocho sectores se indicaron extremos iniciales, límites de altura y rangos de cámaras manualmente. Sobre los puntos triangulados se ajustó cada plano con una pérdida robusta. Las mallas de un metro de paso aproximado interpolan el desplazamiento normal de los puntos cercanos, limitado a ±34 cm para evitar picos. El muestreo de las imágenes según distancia y margen de proyección genera las texturas WebP. Los frentes suman 163,85 metros incluyendo ochavas y laterales. Las dos agrupaciones están sobre el lado este de la plaza.

El fondo de los volúmenes, los remates, las colisiones, el arbolado, los semáforos y las sendas son aproximaciones. Una muestra de ventanas se reutiliza en las construcciones cercanas generadas. Hay sombras, vehículos y objetos de la toma original visibles en algunas texturas. La malla no recupera interiores, balcones completos o superficies ocultas por árboles. Las fotos no cubren toda la avenida ni ambas manos.

## Reproducir el procesamiento

Los datos precalculados necesarios están en `survey/walls.json` y `public/nueve`. Para jugar no se necesita Python. Para regenerarlos, desde RutaSur con Python 3.12 y conexión a internet, ejecutar en este orden:

```powershell
python -m pip install -r survey/requirements.txt
python survey/reconstruct.py
python survey/align.py
python survey/bake.py 33
python survey/relief.py
```

El proceso usa CPU. La carpeta ignorada `survey/cache` contiene las imágenes procesadas por KartaView, la base SIFT, las cámaras y la nube de puntos. Para repetir desde cero, usar una carpeta de caché nueva. COLMAP puede elegir un subconjunto de cámaras distinto. Revisar el modelo, los rangos de fotos de bake.py y las vistas previas antes de sustituir los datos del juego.

Las texturas y mallas derivadas están disponibles bajo CC BY-SA 4.0. Ver [créditos y cambios](../public/nueve/creditos.txt).

## Geometría del centro y oclusión

Para reconstruir el paquete urbano, instalar además pyarrow y shapely. Ejecutar `python survey/blocks.py` y luego `python survey/horizon.py`. Los scripts requieren la carpeta local survey/cache. El primero pide únicamente los rangos de bytes correspondientes a seis grupos de filas del GeoParquet w060_s30_w055_s35, alojado en Source Cooperative. Si se actualiza la distribución hay que renovar la caché de rangos. El recorte filtra áreas menores a 22 metros cuadrados y cuantiza coordenadas y alturas en decímetros. Los polígonos se simplifican y se conserva el anillo externo. El segundo genera un mapa de oclusión y de sombra solar de 3072 × 3072 con un metro por píxel. El motor usa esta textura junto con las sombras dinámicas de proximidad.

La malla regional es LoD1 de GlobalBuildingAtlas. Sus licencias se indican en public/nueve/creditos.txt. Las referencias a tres niveles en el código del motor se refieren a la simplificación gráfica en tiempo de ejecución.

## Escobar

Usar las dependencias de Python de requirements.txt. Desde RutaSur, ejecutar `python survey/escobar.py` para preparar las huellas y `python survey/fuel-osm.py` para consultar los elementos de OpenStreetMap por Overpass. El segundo script guarda los resultados de la consulta en la caché de survey. Para actualizar el recorte hay que utilizar una caché nueva y verificar los puntos apoyados en el trazado actual.

Cada archivo binario representa una tesela XYZ de zoom 14. Los registros empiezan con un byte para la cantidad de vértices y otro para la altura en pasos de 20 cm. Siguen pares de enteros int16 little-endian en unidades de 1/24576 de la tesela. Los vértices son relativos a la esquina noroeste. El punto de acceso de la RN 9 está orientado por el trazado de servicio y la huella de 47,8 × 14,8 m marcada como edificio. Es una interpretación del lugar, con una tienda basada en el atributo shop=convenience y en una huella contigua.
