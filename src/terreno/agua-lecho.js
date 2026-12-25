// El canto rodado: el lecho ancho de un río de montaña, con el agua en brazos (agua.js, brazos), y la costa de piedras de los lagos andinos. Es
// una malla apoyada en el suelo; el material y su sombreador están en agua-vista.js (tipo "lecho"). Sin three, para probarlo en node.
import { brazos, cauceDe } from "./agua.js";

/**
 * La textura de los cantos: n × n, se repite cada 3 m. Una piedra por punto, de 7 a 25 cm, cada una con su tamaño y su tono.
 * r: la luz de la piedra (la panza clara, el borde en sombra); g: su tono; b: el hueco entre piedras (0 a 255); a: otro sorteo por piedra.
 */
export function pintaCantos(n = 256) {
  let seed = 41;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    c = 17,
    s = c / n,
    P = Array.from({ length: c * c }, () => {
      const g = rand() * 3.14;
      return [0.12 + 0.76 * rand(), 0.12 + 0.76 * rand(), 0.62 + 0.7 * rand() ** 2, rand(), rand(), Math.cos(g), Math.sin(g), 0.66 + 0.34 * rand()];
    }),
    data = new Uint8Array(n * n * 4);
  for (let y = 0, k = 0; y < n; y++)
    for (let x = 0; x < n; x++, k += 4) {
      const u = x * s,
        v = y * s,
        i = Math.floor(u),
        j = Math.floor(v);
      let A = 9,
        B = 9,
        q = null,
        dx = 0,
        dy = 0;
      for (let f = -2; f < 3; f++)
        for (let e = -2; e < 3; e++) {
          const p = P[((j + f + c) % c) * c + ((i + e + c) % c)],
            a = i + e + p[0] - u,
            b = j + f + p[1] - v,
            // Alargadas, cada una para su lado: con círculos parecía un empedrado.
            m = a * p[5] + b * p[6],
            w = (b * p[5] - a * p[6]) / p[7],
            d = Math.sqrt(m * m + w * w) / p[2];
          if (d < A) (B = A), (A = d), (q = p), (dx = -a / p[2]), (dy = -b / p[2]);
          else if (d < B) B = d;
        }
      const borde = Math.min(1, Math.max(0, (B - A) / 0.3)),
        panza = Math.sqrt(borde * (2 - borde)),
        hueco = Math.max(1 - borde * 1.6, Math.min(1, Math.max(0, (A - 0.58) / 0.16)));
      data[k] = 255 * Math.min(1, Math.max(0, 0.3 + 0.5 * panza + 0.22 * (dx * 0.6 - dy * 0.8) * panza));
      data[k + 1] = 255 * q[3];
      data[k + 2] = 255 * Math.min(1, Math.max(0, hueco));
      data[k + 3] = 255 * q[4];
    }
  return data;
}
/**
 * Piedras: vec3 cantosRodados(p, tono, mata). p, metros del mundo; tono, de gris (0, Patagonia) a tostado (1, NOA y Cuyo); mata, dónde crece pasto.
 * Cantos chicos en todos lados y, a manchones, piedras grandes; entre ellos, arena gruesa.
 */
export const CANTOS_GLSL = `
uniform sampler2D aguaCantos;
vec3 cantosRodados(vec2 p, float tono, out float mata){
  vec4 zona=texture2D(aguaOlas,p/47.+.11),zona2=texture2D(aguaOlas,p/13.7+.6);
  vec4 a=texture2D(aguaCantos,p/3.),b=texture2D(aguaCantos,mat2(.8,.6,-.6,.8)*p/6.7+.31);
  // Las grandes: de cada manchón, algunas.
  float gr=(1.-smoothstep(.35,.7,b.b))*smoothstep(.52,.6,b.a*.55+zona.a*.5+.1*(zona2.a-.5)),arena=smoothstep(.52,.72,zona2.a*.55+zona.g*.2+.3*(1.-zona.a));
  vec4 q=mix(a,b,gr);
  vec3 gris=mix(vec3(.205,.2,.18),vec3(.26,.222,.17),tono),suelta=gris*mix(vec3(.62,.6,.56),vec3(.98,.9,.78),arena);
  vec3 una=gris*mix(vec3(.62,.66,.72),vec3(1.32,1.24,1.12),q.g)*(.35+1.05*q.r)*mix(vec3(1.),vec3(1.12,.94,.84),step(.8,q.a));
  mata=smoothstep(.56,.7,zona.a*.55+zona2.a*.45)*(1.-gr);
  // La arena de las juntas está abajo y a la sombra: igual de clara que la de arriba, un arroyo parecía una red blanca (vado de Copina).
  return mix(una,suelta*(.7+.5*a.r)*(1.-.5*q.b),max(q.b,arena*(1.-gr)*.8))*(.8+.4*zona.a);
}
`;
/** Los datos por vértice del material: { nombre: cuántos números }. */
export const DATOS = { position: 3, color: 3, lado: 4, brazo: 4, corre: 2 };
export const nuevoLecho = () => ({ ...Object.fromEntries(Object.keys(DATOS).map((k) => [k, []])), index: [] });

/** Cuánto cae el agua en unos 30 m para cada lado: entre dos puntos seguidos, un escaloncito de 30 cm pintaba de espuma todo el tramo (Jujuy). */
export function caida(run, k, lejos = 30) {
  const hasta = (paso) => {
    let i = k, d = 0;
    while (run[i + paso] && d < lejos) (d += Math.hypot(run[i + paso][1][0] - run[i][1][0], run[i + paso][1][2] - run[i][1][2])), (i += paso);
    return [run[i][1][1], d];
  };
  const [a, da] = hasta(-1), [b, db] = hasta(1);
  return Math.abs(a - b) / Math.max(da + db, 20);
}
/**
 * Una cinta de `Relief.cintas` con `lecho` pasa a `m` (nuevoLecho). suelo(x, z): la altura del suelo dibujado; tapado(x, z): si hay una calzada
 * cerca, donde las piedras no se suben a la barranca; ver(x, z): { color, claridad }; tono: el de las piedras.
 * lado: [a la derecha del eje (m), adentro del borde de las piedras (m), claridad del agua, tono].
 */
export function cintaDeLecho(m, run, { suelo, tapado, ver, tono }) {
  let antes = -1;
  // Metros hasta la punta que entra en otra agua: ahí las piedras se pierden de a poco.
  const largo = [0];
  for (let k = 1; k < run.length; k++) largo.push(largo[k - 1] + Math.hypot(run[k][1][0] - run[k - 1][1][0], run[k][1][2] - run[k - 1][1][2]));
  run.forEach((sec, k) => {
    const punta = Math.min(run.desde ? largo[k] : 99, run.hasta ? largo.at(-1) - largo[k] : 99);
    const q = run.lecho?.[k] ?? 0,
      [x, y, z] = sec[1],
      v = ver(x, z),
      // Sin `lecho` es un arroyo: un hilo de agua con piedras a los costados.
      w = run.lecho ? cauceDe(q).w / 2 : run.half - 0.4,
      afuera = run.lecho ? 1.2 + 4 * q : 1.3,
      L = Math.hypot(sec[2][0] - sec[0][0], sec[2][2] - sec[0][2]) || 1,
      nx = (sec[2][0] - sec[0][0]) / L,
      nz = (sec[2][2] - sec[0][2]) / L,
      cae = caida(run, k),
      rapido = Math.min(2.4, 0.6 + 8 * Math.sqrt(cae)),
      // Aun angosto (contra un puente o una casa) asoman piedras en las orillas: agua de lado a lado era una cinta marrón, como un camino de tierra.
      B = run.lecho ? brazos(x, z, Math.max(q, 0.3)).map((v) => (q < 0.3 ? (v * cauceDe(q).w) / cauceDe(0.3).w : v)) : [0.35 * Math.sin(x / 7 + z / 9), 0.95 + 0.3 * Math.sin(x / 11 - z / 6), 0, -9],
      at = m.position.length / 3;
    for (const u of [-w - afuera, -w, -w / 2, 0, w / 2, w, w + afuera]) {
      const a = x + nx * u,
        b = z + nz * u,
        orilla = Math.abs(u) > w,
        // En la barranca, sobre el suelo; con una calle al lado, enterrada como la cinta de siempre.
        h = orilla ? (tapado?.(a, b) ? y - 0.3 : Math.min(y + 2.5, Math.max(y, suelo(a, b) + 0.05))) : y;
      m.position.push(a, h, b);
      m.color.push(...v.color);
      m.lado.push(u, Math.min(w + afuera - Math.abs(u), punta), v.claridad, tono);
      m.brazo.push(...B);
      m.corre.push(nz * rapido, -nx * rapido); // el eje: la normal, girada
    }
    if (antes >= 0) for (let s = 0; s < 6; s++) m.index.push(antes + s, antes + s + 1, at + s + 1, antes + s, at + s + 1, at + s);
    antes = at;
  });
}

/** Marca en `brazo` de lo que no lleva brazos: la costa de un lago y las barras de un río que en el mapa tiene polígono. */
export const COSTA = -99,
  BARRAS = -50;
const ANCHA = 5.5;
/**
 * Los triángulos del agua (agua-vista.js) que llevan piedras: la costa de un lago, de 5,5 m afuera a 7 m adentro, para dibujar debajo de la orla
 * (`abajo`), y las barras de un río pedregoso, para dibujar encima (`arriba`). g: { position, color, agua, corre, index }; piedra(v): de 0 a 1;
 * rio(v): si es de un río; tono(v).
 */
export function costaDePiedra(abajo, arriba, g, { piedra, rio, tono, suelo, paso = 2 }) {
  // Lo que el suelo sobresale, a mitad de camino, de la recta entre un vértice y los de al lado: son dos mallas distintas, y donde una arista del
  // suelo pasaba por el medio asomaba una cuña de pasto entre las piedras (El Calafate).
  const lomo = (x, z, h) => {
    let v = 0;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) v = Math.max(v, suelo(x + (a * paso) / 2, z + (b * paso) / 2) - (h + suelo(x + a * paso, z + b * paso)) / 2);
    return Math.min(0.4, v);
  };
  const alto = (x, z) => {
    const h = suelo(x, z);
    return h + lomo(x, z, h);
  };
  const pasa = (m, sube) => {
    const de = new Map();
    return (v) => {
      let n = de.get(v);
      if (n !== undefined) return n;
      de.set(v, (n = m.position.length / 3));
      const s = g.agua[4 * v],
        k = piedra(v),
        x = g.position[3 * v],
        y = g.position[3 * v + 1],
        z = g.position[3 * v + 2];
      // Afuera, sobre el suelo dibujado; adentro, las barras a flor de agua y la costa siguiendo el fondo.
      m.position.push(x, s > 0 ? y + (sube ? 0.03 : -Math.min(1.2, 0.25 * s)) : k > 0 ? Math.max(y, Math.min(alto(x, z) + 0.03, y + 1.6)) : y - 0.3, z);
      m.color.push(g.color[3 * v], g.color[3 * v + 1], g.color[3 * v + 2]);
      m.lado.push(Math.min(s, 20), (s + ANCHA) * k - 1.5 * (1 - k), g.agua[4 * v + 3], tono(v));
      m.brazo.push(k, sube ? BARRAS : COSTA, 0, COSTA);
      m.corre.push(g.corre[2 * v], g.corre[2 * v + 1]);
      return n;
    };
  },
    abaja = pasa(abajo, false),
    arriba_ = pasa(arriba, true);
  for (let t = 0; t < g.index.length; t += 3) {
    const v = [g.index[t], g.index[t + 1], g.index[t + 2]];
    if (!v.some((p) => piedra(p) > 0)) continue;
    if (v.some(rio)) arriba.index.push(...v.map(arriba_));
    else if (v.some((p) => g.agua[4 * p] > -ANCHA && g.agua[4 * p] < 7)) abajo.index.push(...v.map(abaja));
  }
}
