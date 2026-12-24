// Viajes sugeridos: recorridos reales por rutas que están en el juego, con sus paradas para mirar. Sin puntajes ni tiempos: se
// empieza en cualquier parada, se deja y se retoma. Acá está la lista y por dónde va cada uno (sin nada del navegador salvo la
// descarga: viajes.test.js); la pantalla, en viajes-panel.js. El trazado de cada viaje está en public/viajes/<id>.json y lo arma
// survey/viajes-armar.mjs sobre las mismas calles que usa el juego: al agregar una parada hay que correrlo otra vez.
//
// `pasa`: por dónde tiene que ir el trazado, en orden: el número de una parada o un punto. Si no está, de la primera a la última. lat, lon de la parada: el lugar que se
// mira; el auto se detiene en el punto de la ruta más cercano. Los textos, cortos y sólo con lo que se puede comprobar.
export const VIAJES = [
  {
    id: "siete-lagos", nombre: "Camino de los Siete Lagos", ruta: "RN 40", zona: "Neuquén",
    texto: "Bosque, montaña y un lago atrás de otro, de Villa La Angostura a San Martín de los Andes.",
    paradas: [
      { nombre: "Villa La Angostura", lat: -40.76207, lon: -71.64723, texto: "Arranca acá, a orillas del Nahuel Huapi. La 40 sigue para el norte." },
      { nombre: "Lago Espejo", lat: -40.6461, lon: -71.70294, texto: "Se llama así porque, los días sin viento, refleja el bosque y los cerros." },
      { nombre: "Lago Correntoso", lat: -40.61112, lon: -71.67766, texto: "Desagua en el Nahuel Huapi por un río de pocos cientos de metros." },
      { nombre: "Lago Escondido", lat: -40.45962, lon: -71.57936, texto: "Chico y metido en el bosque: hay que buscarlo entre los árboles." },
      { nombre: "Lago Falkner", lat: -40.44278, lon: -71.53917, texto: "La ruta pasa justo entre el Falkner y el Villarino, que queda enfrente." },
      { nombre: "Cascada Vullignanco", lat: -40.43059, lon: -71.5272, texto: "Un salto de unos veinte metros que se ve desde el mirador de la ruta." },
      { nombre: "Lago Machónico", lat: -40.33263, lon: -71.41768, texto: "El último antes de empezar a bajar para San Martín." },
      { nombre: "San Martín de los Andes", lat: -40.15688, lon: -71.35256, texto: "En la punta este del lago Lácar. Fin del viaje." },
    ],
  },
  {
    id: "altas-cumbres", nombre: "Altas Cumbres", ruta: "RP 34", zona: "Córdoba",
    texto: "De Punilla a Traslasierra por arriba: se cruza la Pampa de Achala, a más de 2.000 metros.",
    paradas: [
      { nombre: "Villa Carlos Paz", lat: -31.41529, lon: -64.50309, texto: "El reloj cucú, inaugurado en 1958, es la postal de la ciudad." },
      { nombre: "Quebrada del Condorito", lat: -31.61134, lon: -64.71197, texto: "La entrada al parque nacional, creado en 1996. Acá anidan cóndores, lejos de los Andes." },
      { nombre: "Pampa de Achala", lat: -31.610959, lon: -64.824454, texto: "Pastizal de altura y piedra, pelado y frío, arriba de las Sierras Grandes." },
      { nombre: "Los Mimbres", lat: -31.70406, lon: -64.89666, texto: "Empieza la bajada: abajo, todo el valle de Traslasierra." },
      { nombre: "Mina Clavero", lat: -31.72095, lon: -65.00388, texto: "El pueblo del río, del otro lado de las sierras. Fin del viaje." },
    ],
  },
  {
    id: "quebrada-humahuaca", nombre: "Quebrada de Humahuaca", ruta: "RN 9", zona: "Jujuy",
    texto: "Del verde de San Salvador a los cerros de colores. Desde 2003 es Patrimonio de la Humanidad.",
    pasa: [0, 1, 6],
    paradas: [
      { nombre: "San Salvador de Jujuy", lat: -24.18562, lon: -65.29992, texto: "La capital, a unos 1.250 metros. Desde acá es todo subida." },
      { nombre: "Purmamarca", lat: -23.74679, lon: -65.49943, texto: "El cerro de los Siete Colores está pegado al pueblo; en la plaza, la iglesia de Santa Rosa de Lima." },
      { nombre: "Maimará", lat: -23.62484, lon: -65.41213, texto: "Enfrente, la Paleta del Pintor: una ladera entera a franjas de colores." },
      { nombre: "Tilcara", lat: -23.5769, lon: -65.3934, texto: "Al lado del pueblo está el Pucará, un poblado fortificado de los omaguacas, en parte reconstruido." },
      { nombre: "Trópico de Capricornio", lat: -23.44775, lon: -65.35168, texto: "El monolito de Huacalera marca por dónde pasa el trópico." },
      { nombre: "Uquía", lat: -23.30297, lon: -65.35571, texto: "La iglesia es de fines del siglo XVII y guarda cuadros de ángeles con arcabuces." },
      { nombre: "Humahuaca", lat: -23.20455, lon: -65.34903, texto: "Arriba de la escalinata, el monumento a los Héroes de la Independencia. Fin del viaje." },
    ],
  },
  {
    id: "quebrada-conchas", nombre: "Quebrada de las Conchas", ruta: "RN 68", zona: "Salta",
    texto: "De los viñedos de Cafayate a Salta, entre paredones colorados tallados por el agua y el viento.",
    paradas: [
      { nombre: "Cafayate", lat: -26.07292, lon: -65.97603, texto: "Valles Calchaquíes, tierra de torrontés, a unos 1.700 metros." },
      { nombre: "Los Castillos", lat: -26.00444, lon: -65.80843, texto: "Una muralla de piedra colorada del otro lado del río." },
      { nombre: "Tres Cruces", lat: -25.89092, lon: -65.7115, texto: "Un mirador en alto: se ve el río y la quebrada para los dos lados." },
      { nombre: "El Anfiteatro", lat: -25.85506, lon: -65.70232, texto: "Un hueco redondo en la roca con tan buena acústica que ahí se hacen conciertos." },
      { nombre: "Garganta del Diablo", lat: -25.84863, lon: -65.69941, texto: "La grieta que dejó una cascada que ya no está." },
      { nombre: "Alemanía", lat: -25.62366, lon: -65.61311, texto: "Un caserío con la estación del tren vacía: las vías llegaban hasta acá." },
      { nombre: "Coronel Moldes", lat: -25.28001, lon: -65.47875, texto: "De acá sale el camino al dique Cabra Corral." },
      { nombre: "Salta", lat: -24.7894, lon: -65.4101, texto: "La plaza 9 de Julio, con el Cabildo y la Catedral enfrentados. Fin del viaje." },
    ],
  },
  {
    id: "cuesta-obispo", nombre: "Cuesta del Obispo", ruta: "RP 33", zona: "Salta",
    texto: "De la ciudad a Cachi: se sube por la cornisa a más de 3.300 metros y se baja entre cardones.",
    paradas: [
      { nombre: "Salta", lat: -24.7894, lon: -65.4101, texto: "Se sale para el sur, por el valle de Lerma." },
      { nombre: "Cuesta del Obispo", lat: -25.17319, lon: -65.84791, texto: "Curva y contracurva por la ladera. Abajo queda la quebrada de Escoipe." },
      { nombre: "Piedra del Molino", lat: -25.18053, lon: -65.85806, texto: "El punto más alto del camino, a más de 3.300 metros. Hay una capilla y, al lado, la piedra." },
      { nombre: "Los Cardones", lat: -25.17545, lon: -65.98324, texto: "Parque nacional desde 1996. Un cardón crece apenas unos centímetros por año." },
      { nombre: "Recta del Tin Tin", lat: -25.13768, lon: -65.99776, texto: "Casi veinte kilómetros derecho, sobre un camino que ya usaban los incas." },
      { nombre: "Cachi", lat: -25.11989, lon: -66.16194, texto: "Casas de adobe blancas y, si está despejado, el nevado atrás. Fin del viaje." },
    ],
  },
  {
    id: "cuesta-miranda", nombre: "Ruta 40: Cuesta de Miranda", ruta: "RN 40", zona: "La Rioja",
    texto: "El tramo riojano más lindo de la 40, tallado en la piedra colorada entre las sierras de Famatina y Sañogasta.",
    paradas: [
      { nombre: "Chilecito", lat: -29.165, lon: -67.49536, texto: "De acá salía el cablecarril a la mina La Mejicana, en pleno Famatina." },
      { nombre: "Nonogasta", lat: -29.30227, lon: -67.50636, texto: "Acá nació Joaquín V. González, el de «Mis montañas»." },
      { nombre: "Mirador de la cuesta", lat: -29.33995, lon: -67.7661, texto: "Empieza la parte brava. El río Miranda queda allá abajo, muy verde." },
      { nombre: "Cuesta de Miranda", lat: -29.44525, lon: -67.84567, texto: "Lo colorado es por el hierro de la roca." },
      { nombre: "Villa Unión", lat: -29.31777, lon: -68.22788, texto: "En el valle del Bermejo, la base para ir a Talampaya. Fin del viaje." },
    ],
  },
  {
    id: "alta-montana", nombre: "Alta montaña", ruta: "RN 7", zona: "Mendoza",
    texto: "De la ciudad al límite con Chile, junto al río Mendoza y al lado del Aconcagua.",
    pasa: [0, [-32.905, -68.8194], 7],
    paradas: [
      { nombre: "Mendoza", lat: -32.8896, lon: -68.8447, texto: "La plaza Independencia. Se sale por el Acceso Sur." },
      { nombre: "Potrerillos", lat: -32.96304, lon: -69.19662, texto: "El embalse del río Mendoza, con el Cordón del Plata atrás." },
      { nombre: "Uspallata", lat: -32.59093, lon: -69.34796, texto: "Un valle ancho entre la precordillera y los Andes. Conviene cargar nafta." },
      { nombre: "Picheuta", lat: -32.68375, lon: -69.52205, texto: "Un puente de piedra de la colonia. Acá hubo un combate en enero de 1817, durante el cruce de los Andes." },
      { nombre: "Los Penitentes", lat: -32.84111, lon: -69.84117, texto: "Le dicen así por las agujas de piedra del cerro, que parecen monjes en fila." },
      { nombre: "Puente del Inca", lat: -32.8265, lon: -69.9112, texto: "Un puente natural teñido por las aguas termales. Al lado, las ruinas de un hotel." },
      { nombre: "Mirador del Aconcagua", lat: -32.82274, lon: -69.94045, texto: "La montaña más alta de América: 6.961 metros." },
      { nombre: "Las Cuevas", lat: -32.81352, lon: -70.04854, texto: "El último pueblo antes del túnel a Chile, a más de 3.000 metros. Fin del viaje." },
    ],
  },
  {
    id: "ruta40-comarca", nombre: "Ruta 40: Bariloche a Esquel", ruta: "RN 40", zona: "Río Negro y Chubut",
    texto: "Lagos, bosque y la Comarca Andina, hasta donde empieza la estepa.",
    paradas: [
      { nombre: "Bariloche", lat: -41.1333, lon: -71.31042, texto: "El Centro Cívico, de piedra y madera, es de 1940." },
      { nombre: "Lago Gutiérrez", lat: -41.20409, lon: -71.40951, texto: "Se lo bordea entero por la costa este." },
      { nombre: "Villa Mascardi", lat: -41.35047, lon: -71.51062, texto: "A orillas del Mascardi. De acá sale el camino al cerro Tronador." },
      { nombre: "El Bolsón", lat: -41.9649, lon: -71.53482, texto: "Lúpulo, fruta fina y una feria de artesanos, al pie del Piltriquitrón." },
      { nombre: "El Hoyo", lat: -42.06085, lon: -71.53523, texto: "Ya en Chubut. El valle vive de la fruta fina." },
      { nombre: "Esquel", lat: -42.9115, lon: -71.319, texto: "La estación de La Trochita, el tren a vapor de trocha angosta. Fin del viaje." },
    ],
  },
  {
    id: "ruta40-chalten", nombre: "Ruta 40: Calafate a El Chaltén", ruta: "RN 40", zona: "Santa Cruz",
    texto: "Estepa, viento y dos lagos enormes, con el Fitz Roy creciendo adelante.",
    paradas: [
      { nombre: "El Calafate", lat: -50.3379, lon: -72.2648, texto: "Sobre el lago Argentino, el más grande del país." },
      { nombre: "Río Santa Cruz", lat: -50.18917, lon: -71.95951, texto: "Mirador sobre el valle. El río nace en el lago y cruza toda la provincia." },
      { nombre: "La Leona", lat: -49.80941, lon: -72.05319, texto: "Un parador de campo de fines del siglo XIX, al lado del río del mismo nombre." },
      { nombre: "Lago Viedma", lat: -49.71745, lon: -71.96653, texto: "Al fondo baja el glaciar Viedma. Si está claro, ya se ve el Fitz Roy." },
      { nombre: "El Chaltén", lat: -49.3337, lon: -72.88371, texto: "Fundado en 1985, al pie del Fitz Roy (3.405 metros). Fin del viaje." },
    ],
  },
  {
    id: "costa-atlantica", nombre: "Costa Atlántica", ruta: "RP 11", zona: "Buenos Aires",
    texto: "Playas, médanos y acantilados, de San Clemente a Miramar por la Interbalnearia.",
    pasa: [0, [-37.4492, -57.2608], [-37.5209, -57.3287], [-37.6629, -57.4334], [-37.98, -57.545], 5, 6, 7],
    paradas: [
      { nombre: "San Clemente del Tuyú", lat: -36.35605, lon: -56.71943, texto: "La primera playa del Partido de La Costa, donde termina la bahía de Samborombón." },
      { nombre: "Santa Teresita", lat: -36.53349, lon: -56.71462, texto: "El arco de entrada. La playa queda a unas cuadras." },
      { nombre: "Pinamar", lat: -37.109, lon: -56.861, texto: "Por acá se entra: un bosque de pinos plantado sobre los médanos." },
      { nombre: "Villa Gesell", lat: -37.25566, lon: -56.96794, texto: "La entrada queda acá. Carlos Gesell fijó estos médanos a fuerza de plantar árboles, desde 1931." },
      { nombre: "Mar Chiquita", lat: -37.7447, lon: -57.4409, texto: "A la izquierda, una laguna que se junta con el mar: una albufera, reserva de la biosfera." },
      { nombre: "Mar del Plata", lat: -38.00605, lon: -57.542207, texto: "La rambla, el Casino y los lobos marinos de piedra, de José Fioravanti." },
      { nombre: "Los Acantilados", lat: -38.12272, lon: -57.59773, texto: "La ruta va por el borde, con el mar abajo." },
      { nombre: "Miramar", lat: -38.27044, lon: -57.8388, texto: "Le dicen la ciudad de las bicicletas. Fin del viaje." },
    ],
  },
  {
    id: "ruta3-fin", nombre: "Ruta 3: el último tramo", ruta: "RN 3", zona: "Tierra del Fuego",
    texto: "De la estepa de Río Grande al canal Beagle, cruzando los Andes por el paso Garibaldi.",
    paradas: [
      { nombre: "Río Grande", lat: -53.7877, lon: -67.709, texto: "Llanura, viento y mar. La cordillera todavía no se ve." },
      { nombre: "Tolhuin", lat: -54.51135, lon: -67.1954, texto: "En la punta del lago Fagnano, a mitad de camino. Empieza el bosque de lengas." },
      { nombre: "Lago Fagnano", lat: -54.58503, lon: -67.34309, texto: "Tiene unos cien kilómetros de largo y la punta oeste queda en Chile." },
      { nombre: "Paso Garibaldi", lat: -54.68929, lon: -67.84092, texto: "Por acá se cruza la cordillera. Abajo, el lago Escondido." },
      { nombre: "Valle Carbajal", lat: -54.72535, lon: -68.17006, texto: "Un valle largo de turba y castoreras entre dos cadenas de cerros." },
      { nombre: "Ushuaia", lat: -54.8067, lon: -68.30323, texto: "El cartel del fin del mundo, frente al canal Beagle. Fin del viaje." },
    ],
  },
  {
    id: "misiones", nombre: "Misiones, de punta a punta", ruta: "RN 12", zona: "Misiones",
    texto: "Tierra colorada y selva, siempre cerca del Paraná, de Posadas a las tres fronteras.",
    pasa: [0, 1, [-26.925037, -55.059888], [-26.820878, -55.025673], [-26.40048, -54.633941], 5],
    paradas: [
      { nombre: "Posadas", lat: -27.36648, lon: -55.8943, texto: "Del otro lado del Paraná está Encarnación, en Paraguay." },
      { nombre: "San Ignacio", lat: -27.2551, lon: -55.5328, texto: "Las ruinas de San Ignacio Miní, la misión jesuítica mejor conservada de la Argentina." },
      { nombre: "Salto Capioví", lat: -26.92451, lon: -55.06199, texto: "Una cascada a doscientos metros de la ruta, al lado del pueblo." },
      { nombre: "Puerto Rico", lat: -26.81679, lon: -55.02669, texto: "Colonia de inmigrantes alemanes fundada en 1919." },
      { nombre: "Eldorado", lat: -26.4035, lon: -54.6245, texto: "Una ciudad larga y finita: creció a los costados de una sola avenida." },
      { nombre: "Puerto Iguazú", lat: -25.59505, lon: -54.59036, texto: "El Hito Tres Fronteras: donde el Iguazú llega al Paraná se juntan la Argentina, Brasil y Paraguay. Fin del viaje." },
    ],
  },
];
export const viaje = (id) => VIAJES.find((v) => v.id === id);

const RAD = Math.PI / 180;
export const metros = ([a, b], [c, d]) => Math.hypot((c - a) * 111195, (d - b) * 111195 * Math.cos(((a + c) / 2) * RAD));
/** La línea en texto (el formato de polilíneas de siempre, 5 decimales): ~1 m de error y diez veces menos que en JSON. */
export function codificar(pts) {
  let out = "",
    antes = [0, 0];
  for (const p of pts) {
    const q = p.map((v) => Math.round(v * 1e5));
    q.forEach((v, i) => {
      let d = v - antes[i];
      d = d < 0 ? ~(d << 1) : d << 1;
      for (; d >= 0x20; d >>= 5) out += String.fromCharCode((0x20 | (d & 0x1f)) + 63);
      out += String.fromCharCode(d + 63);
    });
    antes = q;
  }
  return out;
}
export function decodificar(s) {
  const out = [],
    v = [0, 0];
  for (let i = 0; i < s.length; ) {
    for (let k = 0; k < 2; k++) {
      let r = 0,
        b,
        n = 0;
      do {
        b = s.charCodeAt(i++) - 63;
        r |= (b & 0x1f) << n;
        n += 5;
      } while (b >= 0x20);
      v[k] += r & 1 ? ~(r >> 1) : r >> 1;
    }
    out.push([v[0] / 1e5, v[1] / 1e5]);
  }
  return out;
}

/** El trazado de un viaje: puntos, metros acumulados y a cuántos metros está cada parada. */
export class Trazado {
  constructor({ linea, paradas, horas, ripio = 0 }) {
    this.pts = decodificar(linea);
    this.cum = [0];
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + metros(this.pts[i - 1], this.pts[i]));
    this.largo = this.cum.at(-1);
    this.paradas = paradas; // metros desde el comienzo
    this.horas = horas;
    this.ripio = ripio;
  }
  /** Punto a k metros del comienzo y hacia dónde va la ruta ahí (rad, 0 al norte). */
  en(k) {
    k = Math.max(0, Math.min(this.largo, k));
    let a = 1,
      b = this.pts.length - 1;
    while (a < b) {
      const m = (a + b) >> 1;
      if (this.cum[m] < k) a = m + 1;
      else b = m;
    }
    const p = this.pts[a - 1],
      q = this.pts[a],
      t = (k - this.cum[a - 1]) / (this.cum[a] - this.cum[a - 1] || 1);
    return { lat: p[0] + (q[0] - p[0]) * t, lon: p[1] + (q[1] - p[1]) * t, h: Math.atan2((q[1] - p[1]) * Math.cos(p[0] * RAD), q[0] - p[0]) };
  }
  /** Los puntos entre los metros a y b. */
  pedazo(a, b) {
    const p = this.en(a),
      q = this.en(b);
    return [[p.lat, p.lon], ...this.pts.filter((_, i) => this.cum[i] > a + 1 && this.cum[i] < b - 1), [q.lat, q.lon]];
  }
  /** Lo más cerca de (lat, lon) entre los metros [k0, k1]: { k, d }. cerca: dónde se esperaba estar, para las vueltas que se tocan. */
  busca(lat, lon, k0 = 0, k1 = Infinity, cerca = null) {
    const K = 111195 * Math.cos(lat * RAD);
    let best = { k: 0, d: Infinity },
      puntos = Infinity;
    for (let i = 1; i < this.pts.length; i++) {
      if (this.cum[i] < k0 || this.cum[i - 1] > k1) continue;
      const ax = (this.pts[i - 1][1] - lon) * K,
        ay = (this.pts[i - 1][0] - lat) * 111195,
        bx = (this.pts[i][1] - lon) * K - ax,
        by = (this.pts[i][0] - lat) * 111195 - ay,
        L = bx * bx + by * by,
        t = L ? Math.max(0, Math.min(1, -(ax * bx + ay * by) / L)) : 0,
        d = Math.hypot(ax + bx * t, ay + by * t),
        k = this.cum[i - 1] + (this.cum[i] - this.cum[i - 1]) * t,
        s = d + (cerca === null ? 0 : Math.abs(k - cerca) * 0.02);
      if (s < puntos) [puntos, best] = [s, { k, d }];
    }
    return best;
  }
}

const LLEGA = 45, // m antes de la parada
  FUERA = 220, // m de la ruta: se fue por otro lado
  LEJOS = 6000; // tan lejos ya es otro viaje: queda en pausa
/**
 * El viaje en curso. Guarda { id, k, sigue } (metros ya hechos) para retomarlo otro día. No guía solo: le pone al GPS de siempre
 * (gps.js) un destino que va corriendo por el trazado, dentro de lo que está cargado; así el camino es el del viaje y no el que
 * parezca más corto.
 */
export class Viajes {
  constructor({ storage = null, leer = (id) => fetch(`/viajes/${id}.json`).then((r) => r.json()) } = {}) {
    this.storage = storage;
    this.leer = leer;
    this.trazados = new Map();
    this.activo = false;
    this.id = null;
    this.k = 0;
    this.meta = null;
    try {
      const s = JSON.parse(storage?.getItem("viaje") || "null");
      if (viaje(s?.id) && Number.isFinite(s.k)) Object.assign(this, { id: s.id, k: s.k, salida: s.salida || 0 });
    } catch {}
  }
  save() {
    try {
      if (this.id) this.storage?.setItem("viaje", JSON.stringify({ id: this.id, k: Math.round(this.k), salida: Math.round(this.salida || 0) }));
      else this.storage?.removeItem("viaje");
    } catch {}
  }
  get ficha() {
    return this.id && viaje(this.id);
  }
  /** El trazado de un viaje (se baja una vez). */
  async trazado(id) {
    if (!this.trazados.has(id)) this.trazados.set(id, new Trazado(await this.leer(id)));
    return this.trazados.get(id);
  }
  /** Empieza en la parada n, o a k metros. Devuelve dónde aparecer: { lat, lon, h, nombre }. */
  async empezar(id, n = 0, k = null) {
    const T = await this.trazado(id);
    this.id = id;
    this.T = T;
    // La última no es un comienzo; y un poco después de la parada, que no la anuncie apenas arranca.
    this.k = this.salida = Math.max(25, Math.min(k ?? T.paradas[Math.min(n, T.paradas.length - 2)] + 5, T.largo - 300));
    this.llegadas = T.paradas.filter((q) => q <= this.k + LLEGA + 5).length;
    this.activo = true;
    this.meta = null;
    this.save();
    const at = T.en(this.k);
    return { ...at, nombre: k === null ? viaje(id).paradas[n].nombre : viaje(id).nombre };
  }
  /** Sigue donde se dejó. */
  seguir() {
    return this.empezar(this.id, 0, this.k);
  }
  /** Lo deja guardado y saca la guía. */
  pausar() {
    this.activo = false;
    this.meta = null;
    this.save();
  }
  /** Lo abandona. */
  dejar() {
    this.pausar();
    this.id = null;
    this.k = 0;
    this.save();
  }
  /**
   * Cada ~0,1 s con el lugar del auto. hay(lat, lon): si eso está cargado; xz(lat, lon): a metros del mundo. gps: el de gps.js. Devuelve null o
   * { parada: { nombre, texto }, n, fin } al llegar a una, { lejos: true } si se fue a otra parte
   * del país u { otro: true } si se marcó otro destino.
   */
  tick(lat, lon, gps, hay, xz) {
    const T = this.T;
    if (!this.activo || !T) return null;
    // Marcaron otro destino (el mapa, la largada de un rally, un auxilio): manda ése.
    if (gps.goal && gps.goal.viaje !== this.id) {
      this.pausar();
      return { otro: true };
    }
    let q = T.busca(lat, lon, this.k - 700, this.k + 3500, this.k);
    if (q.d > FUERA) q = T.busca(lat, lon);
    if (q.d > LEJOS) {
      this.pausar();
      return { lejos: true };
    }
    this.fuera = q.d;
    const antes = this.k;
    if (q.d < FUERA) this.k = q.k;
    if (Math.abs(this.k - (this.guardado ?? -1e9)) > 400) {
      this.guardado = this.k;
      this.save();
    }
    let out = null;
    const sig = T.paradas[this.llegadas];
    // Volvió para atrás o se salteó alguna: la próxima es la que sigue desde acá.
    if (Math.abs(this.k - antes) > 3500) this.llegadas = T.paradas.filter((s) => s <= this.k + LLEGA).length;
    else if (q.d < FUERA && this.k >= sig - LLEGA) {
      const n = this.llegadas++,
        fin = this.llegadas === T.paradas.length;
      out = { parada: this.ficha.paradas[n], n, fin };
      if (fin) {
        gps.clear();
        this.dejar();
        return out;
      }
    }
    this.apunta(gps, hay, xz);
    return out;
  }
  apunta(gps, hay, xz) {
    const T = this.T,
      cual = this.ficha.paradas[Math.min(this.llegadas, T.paradas.length - 1)].nombre;
    // La meta se corre recién cuando queda poco: cada vez que cambia se busca el camino de nuevo.
    const vale = this.meta !== null && this.meta > this.k + (this.meta >= T.largo ? -1e9 : 450) && gps.goal?.viaje === this.id;
    if (!vale) {
      let k = this.k + 1500;
      for (; k > this.k + 150; k -= 150) {
        const p = T.en(k);
        if (hay(p.lat, p.lon)) break;
      }
      k = Math.min(k, T.largo);
      if (k !== this.meta || gps.goal?.viaje !== this.id) {
        this.meta = k;
        const p = T.en(k);
        gps.set(p.lat, p.lon, cual);
        gps.goal.viaje = this.id;
        // Si al grafo le falta un pedazo (gps.js), el trazado de acá hasta la meta.
        if (xz) gps.goal.linea = () => T.pedazo(this.k, this.meta).map(([a, b]) => xz(a, b));
      }
    }
    gps.goal.name = cual;
  }
  /** Lo que dice el GPS, contado hasta la próxima parada y no hasta la meta que se corre. */
  info(g) {
    const T = this.T;
    if (!g || !this.activo || !T) return;
    g.left = Math.max(0, T.paradas[Math.min(this.llegadas, T.paradas.length - 1)] - this.k) + (this.fuera > 60 ? this.fuera : 0);
    g.straight = false;
  }
  /** Para la pantalla: por dónde va. */
  get estado() {
    if (!this.id) return null;
    const T = this.trazados.get(this.id);
    return { id: this.id, activo: this.activo, k: this.k, salida: this.salida, largo: T?.largo, n: this.llegadas };
  }
}
