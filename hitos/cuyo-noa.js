// Fichas de la zona (formato en hitos.js). Los modelos, en cuyo-noa-modelos.js.
export default [
  {
    // El hueco grande va sobre la calzada que sale (dos carriles) y el lateral del sur sobre la que entra: entre ejes hay 9,7 m en el mapa.
    id: "portones-mendoza", nombre: "Portones del Parque General San Martín", provincia: "Mendoza", lat: -32.888703, lon: -68.861866, rumbo: 103.4, alto: 9.4, radio: 700,
    mirador: [-32.88883, -68.86129], plano: false,
    huella: [{ x: -11, z: 0, w: 13, d: 2.4 }, { x: 5.6, z: 0, w: 3, d: 2.4 }, { x: 14.6, z: 0, w: 5.2, d: 2.4 }],
    choques: [{ x: -3.6, z: 1.4, w: 0.9, d: 3.6 }, { x: 3.6, z: 1.4, w: 0.9, d: 3.6 }, { x: -5.6, z: 0, w: 3.8, d: 0.8 }, { x: 5.6, z: 0, w: 3.8, d: 0.8 }, { x: 14.6, z: 0, w: 5.2, d: 0.8 }, { x: -14.6, z: 0, w: 5.2, d: 0.8 }],
    fuente: "Gobierno de Mendoza (6,30 × 6,70 m el central; 3,90 × 4,71 m los laterales; zócalo 0,85; alto 9,40); fotos de mendoza.gov.ar; calzadas de OSM",
  },
  {
    id: "casa-historica-tucuman", nombre: "Casa Histórica de la Independencia", provincia: "Tucumán", lat: -26.833077, lon: -65.203939, rumbo: 103, alto: 6.5, radio: 500,
    mirador: [-26.83400, -65.20391],
    huella: [{ x: 0, z: 0, w: 29.2, d: 37 }], choques: [{ x: 0, z: -0.3, w: 29.2, d: 36.8 }],
    fuente: "Planta y rumbo de OSM (way 87896967); alturas por fotos de Commons",
  },
  {
    id: "casa-gobierno-tucuman", nombre: "Casa de Gobierno de Tucumán", provincia: "Tucumán", lat: -26.830003, lon: -65.205085, rumbo: 102, alto: 29, radio: 1500, cerca: 190,
    mirador: [-26.83051, -65.20457],
    huella: [{ x: 1, z: 1, w: 62, d: 77 }], choques: [{ x: 1, z: 1.5, w: 62, d: 76 }],
    fuente: "Planta y rumbo de OSM (way 98347976); alturas por fotos (Commons y Flickr), sin medida publicada",
  },
  {
    id: "catedral-salta", nombre: "Catedral Basílica de Salta", provincia: "Salta", lat: -24.788142, lon: -65.410406, rumbo: 186, alto: 38, radio: 1500, cerca: 190,
    mirador: [-24.78956, -65.40970],
    huella: [{ x: 0, z: -41, w: 41, d: 12 }, { x: -1, z: 6, w: 36, d: 82 }], choques: [{ x: 0, z: -40.5, w: 41, d: 12 }, { x: -1, z: 6, w: 36, d: 82 }],
    fuente: "Planta y rumbo de OSM (way 110346974); alturas por fotos (Commons y Flickr), sin medida publicada",
  },
  {
    id: "cabildo-salta", nombre: "Cabildo de Salta", provincia: "Salta", lat: -24.789998, lon: -65.410617, rumbo: 4.4, alto: 22, radio: 900,
    mirador: [-24.78914, -65.41082],
    huella: [{ x: 0, z: -10, w: 53.4, d: 14 }, { x: 21.7, z: 14, w: 10, d: 34 }, { x: -13, z: 14, w: 26, d: 9 }],
    choques: [{ x: 0, z: -10, w: 53.4, d: 14 }, { x: 21.7, z: 14, w: 10, d: 34 }, { x: -13, z: 14, w: 26, d: 9 }],
    fuente: "Planta y rumbo de OSM (way 183042010); 14 arcos abajo y 15 arriba contados en foto de Commons; alturas por fotos",
  },
  {
    id: "san-francisco-salta", nombre: "Basílica San Francisco", provincia: "Salta", lat: -24.790143, lon: -65.407786, rumbo: 273.8, alto: 54, radio: 2000, cerca: 190,
    mirador: [-24.79008, -65.40832],
    huella: [{ x: 0, z: 0, w: 18, d: 70 }, { x: -13.2, z: -37.9, w: 9.4, d: 8.6 }], choques: [{ x: 0, z: 0, w: 18, d: 70 }, { x: -13.2, z: -37.9, w: 9.4, d: 9.4 }],
    fuente: "Planta y rumbo de OSM (way 626789522); torre de 53 a 54 m (Frommer's, C5N); lo demás por fotos",
  },
  {
    id: "heroes-humahuaca", nombre: "Monumento a los Héroes de la Independencia", provincia: "Jujuy", lat: -23.204009, lon: -65.350617, rumbo: 83, alto: 24, radio: 1800, cerca: 220,
    mirador: [-23.20455, -65.34903], plano: false,
    huella: [{ x: 0, z: 1, w: 34, d: 30 }, { x: 0, z: -23.5, w: 40, d: 20 }, { x: 2, z: -68, w: 21, d: 69 }],
    choques: [{ x: 0, z: 2, w: 31, d: 27 }, { x: 0, z: -23, w: 40, d: 21 }, { x: 2, z: -68, w: 21.6, d: 69 }],
    fuente: "Planta, escalinata (72 × 20 m) y rumbo de OSM (ways 198776416, 591223136); figura central de 8 a 9 m (Cámara de Diputados 1538-D-2022, TodoJujuy); lo demás por fotos",
  },
  {
    id: "iglesia-purmamarca", nombre: "Iglesia Santa Rosa de Lima", provincia: "Jujuy", lat: -23.747309, lon: -65.49932, rumbo: 7, alto: 12, radio: 600,
    mirador: [-23.74670, -65.49903], talud: 8,
    huella: [{ x: 0.5, z: 0, w: 16, d: 28 }, { x: 0.5, z: -16.5, w: 13, d: 5 }],
    choques: [{ x: -0.5, z: 0, w: 8.4, d: 28 }, { x: 6, z: -11.4, w: 4.8, d: 5 }, { x: -6, z: -7, w: 3.4, d: 10 }, { x: 0.4, z: -16.6, w: 13, d: 4.4 }],
    fuente: "Lugar de OSM (nodo 595486456) y planta medida sobre foto aérea; alturas por fotos (Commons y Flickr)",
  },
  {
    id: "cerro-gloria", nombre: "Monumento al Ejército de los Andes", provincia: "Mendoza", lat: -32.888696, lon: -68.891221, rumbo: 4, alto: 19, radio: 1800, cerca: 200,
    mirador: [-32.88775, -68.89111], plano: false,
    huella: [{ x: 3.3, z: 3.8, r: 30 }, { x: 2.7, z: -50.5, w: 16, d: 48 }],
    choques: [{ x: 3.3, z: 3.8, r: 29.5 }, { x: 2.7, z: -50, w: 14.6, d: 48 }],
    fuente: "Planta, plazoleta (31 m de radio) y escalinata medidas sobre foto aérea y OSM; alturas por fotos (Commons y Flickr), sin medida publicada",
  },
];
