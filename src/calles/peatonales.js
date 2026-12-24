// Las peatonales del centro de cualquier ciudad (San Martín en Mar del Plata, Córdoba en Rosario, Congreso en Tucumán, Sarmiento en Mendoza): el
// mapa las trae como sendas ("path", pedestrian), que no entran en `roads`, y el juego dejaba ahí el suelo pelado de la foto entre dos
// filas de locales. Acá va el piso de baldosa, en una sola malla por tesela.
import * as T from "three";

let piso;
/** Baldosa gris con dos guías oscuras y paños en damero; ancho entero de vereda a vereda y 9,2 m a lo largo. */
export function baldosas() {
  if (piso) return piso;
  const N = 256,
    c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d"),
    u = N / 23;
  for (let j = 0; j < 23; j++)
    for (let i = 0; i < 23; i++) {
      const guia = i === 5 || i === 17,
        pano = i > 5 && i < 17 && ((Math.floor((i - 6) / 4) + Math.floor(j / 6)) & 1) === 0 && j < 22,
        v = (guia ? 88 : pano ? 118 : 158) + ((i * 37 + j * 91) % 13) - 6;
      g.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
      g.fillRect(i * u, j * u, u + 1, u + 1);
      g.strokeStyle = "rgba(60,58,54,.35)";
      g.strokeRect(i * u, j * u, u, u);
    }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return (piso = new T.MeshStandardMaterial({ map: t, roughness: 0.82, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
}

/**
 * Tiras de piso a lo largo de cada línea ([[x, z], ...] o { v, medio }): { position, uv, index } (sin three, para las pruebas). medio: medio ancho;
 * y(x, z): la altura; libre(x, z): dónde se puede (no sobre una calzada); paso: cada cuánto se apoya en el suelo.
 */
export function tiras(lineas, { medio: comun = 4.6, y = () => 0, libre = () => true, paso = 4 } = {}) {
  const position = [], uv = [], index = [];
  for (const linea of lineas) {
    const l = linea.v || linea,
      medio = linea.medio || comun;
    // La normal de cada punto es el promedio de sus dos tramos: sin cuñas abiertas en los quiebres.
    const P = [];
    let s = 0;
    for (let k = 1; k < l.length; k++) {
      const [a, b] = [l[k - 1], l[k]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.05) continue;
      const n = Math.max(1, Math.ceil(L / paso)), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      for (let i = P.length ? 1 : 0; i <= n; i++) P.push({ x: a[0] + ((b[0] - a[0]) * i) / n, z: a[1] + ((b[1] - a[1]) * i) / n, s: s + (L * i) / n, d });
      s += L;
    }
    let antes = -1;
    P.forEach((p, k) => {
      if (!libre(p.x, p.z)) return void (antes = -1);
      const q = P[k + 1] || p;
      let dx = p.d[0] + q.d[0], dz = p.d[1] + q.d[1];
      const L = Math.hypot(dx, dz) || 1;
      (dx /= L), (dz /= L);
      const i = position.length / 3;
      for (const u of [1, -1]) {
        const x = p.x - dz * medio * u, z = p.z + dx * medio * u;
        position.push(x, y(x, z), z);
        uv.push(u > 0 ? 0 : 1, p.s / 9.2);
      }
      if (antes >= 0) index.push(antes, i, antes + 1, antes + 1, i, i + 1);
      antes = i;
    });
  }
  return { position, uv, index };
}
export function mallaPeatonal(lineas, opciones) {
  const { position, uv, index } = tiras(lineas, opciones);
  if (!index.length) return null;
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("normal", new T.Float32BufferAttribute(position.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(index);
  const m = new T.Mesh(g, baldosas());
  m.name = "peatonales";
  m.receiveShadow = true;
  return m;
}

/**
 * De las sendas peatonales del mapa, las que son una calle de comercios: con edificios a menos de 9 m de los dos lados en la mitad del largo o
 * más. Las de una plaza o un monoblock no. Devuelve [{ v, medio }], con el medio ancho hasta la pared (3 a 6 m).
 */
export function comerciales(lineas, enCasa) {
  const out = [];
  for (const v of lineas) {
    let n = 0, si = 0;
    const anchos = [];
    for (let k = 1; k < v.length; k++) {
      const [a, b] = [v[k - 1], v[k]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.05) continue;
      const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
      for (let s = Math.min(4, L / 2); s < L; s += 8) {
        const x = a[0] + ((b[0] - a[0]) * s) / L, z = a[1] + ((b[1] - a[1]) * s) / L,
          pared = (u) => { for (let d = 2.5; d <= 9; d += 0.5) if (enCasa(x + nx * d * u, z + nz * d * u)) return d; return 0; },
          p = pared(1), q = pared(-1);
        n++;
        if (p && q) si++, anchos.push(Math.min(p, q));
      }
    }
    if (n && si / n >= 0.5) anchos.sort((a, b) => a - b), out.push({ v, medio: Math.max(3, Math.min(6, anchos[anchos.length >> 1])) });
  }
  return out;
}
