// La chapa que se rompe, para cualquier malla de auto (models.js, vehicles.js): sin índice o con índice (se le saca), trompa a -z, piso en
// y = 0. No sabe de qué modelo es: mide el frente, el parabrisas, el paragolpes y los espejos con la forma y con los atributos `rm`
// (vidrio: aspereza menor a 0,06), `head` y `tint`; lo que falte, no se rompe.
//
// Cada golpe es un campo de corrimientos que depende sólo del lugar en la malla sana: posición = sana + suma de campos. Así las copias de una
// esquina (cada triángulo trae la suya) se mueven juntas y la chapa no se abre, y se puede volver a calcular mientras el golpe crece.
//   aplaste: una cara plana (o un poste angosto) que entró `d` metros con la normal `n`. Lo de adelante se comprime como un acordeón: contra
//            la cara mucho, y nada a ~1 m. Pliegues para arriba en el capó y para afuera en los guardabarros, y el capó en carpa.
//   bollo:   un golpe chico o el techo contra el piso: un hoyo redondeado.
import * as T from "three";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  suave = (v) => ((v = clamp(v, 0, 1)), v * v * (3 - 2 * v)),
  VIDRIO = 0.06;

// Medir y partir la malla de un modelo cuesta de 80 a 150 ms: cada función existe también de a pasos (`...De`, un generador), para repartirla en
// muchos cuadros. Un cuadro hace lo que entre en su tiempo.
const TANDA = 1200,
  todo = (g) => {
    for (;;) {
      const q = g.next();
      if (q.done) return q.value;
    }
  };
export const tesela = (g, max, vueltas) => todo(teselaDe(g, max, vueltas));
export const suelda = (p) => todo(sueldaDe(p));
export const medir = (g, hasta) => todo(medirDe(g, hasta));
export const piezasDe = (g, M) => todo(piezasDeDe(g, M));

/** Parte en dos los lados de más de `max` metros: un capó de dos triángulos no puede plegarse. Un lado compartido se parte igual en los dos. */
export function* teselaDe(g, max = 0.22, vueltas = 3) {
  const nombres = Object.keys(g.attributes),
    k = nombres.map((n) => g.attributes[n].itemSize),
    ip = nombres.indexOf("position");
  let A = nombres.map((n) => g.attributes[n].array),
    n = A[ip].length / 9,
    // Con dos materiales (la chapa y los vidrios), cada triángulo sabe de cuál es. Sólo se parte la chapa, el primero.
    grupo = new Uint8Array(n);
  g.groups.forEach((q, k) => grupo.fill(k, q.start / 3, (q.start + q.count) / 3));
  for (let v = 0; v < vueltas; v++) {
    const P = A[ip],
      largo = (i, j) => (P[3 * i] - P[3 * j]) ** 2 + (P[3 * i + 1] - P[3 * j + 1]) ** 2 + (P[3 * i + 2] - P[3 * j + 2]) ** 2 > max * max,
      cual = new Uint8Array(n);
    let mas = 0;
    for (let t = 0; t < n; t++) {
      if (t % (4 * TANDA) === 0) yield;
      if (grupo[t]) continue;
      const a = 3 * t,
        m = (cual[t] = +largo(a, a + 1) | (+largo(a + 1, a + 2) << 1) | (+largo(a + 2, a) << 2));
      mas += (m & 1) + ((m >> 1) & 1) + (m >> 2);
    }
    if (!mas) break;
    const B = [];
    for (let i = 0; i < A.length; i++) B.push(new Float32Array(A[i].length + mas * 3 * k[i])), yield;
    const G = new Uint8Array(n + mas);
    let o = 0;
    // Vértices de un triángulo partido: 0-2 las esquinas, 3-5 los medios de 01, 12 y 20.
    const pone = (a, ...vs) => {
      for (const q of vs) {
        for (let i = 0; i < A.length; i++)
          for (let c = 0; c < k[i]; c++)
            B[i][o * k[i] + c] = q < 3 ? A[i][(a + q) * k[i] + c] : (A[i][(a + q - 3) * k[i] + c] + A[i][(a + ((q - 2) % 3)) * k[i] + c]) / 2;
        o++;
      }
    };
    for (let t = 0; t < n; t++) {
      if (t % TANDA === 0) yield;
      const a = 3 * t,
        m = cual[t],
        o0 = o;
      if (!m) pone(a, 0, 1, 2);
      else if (m === 7) pone(a, 0, 3, 5, 3, 1, 4, 5, 4, 2, 3, 4, 5);
      else if (m === 1) pone(a, 0, 3, 2, 3, 1, 2);
      else if (m === 2) pone(a, 1, 4, 0, 4, 2, 0);
      else if (m === 4) pone(a, 2, 5, 1, 5, 0, 1);
      else if (m === 3) pone(a, 3, 1, 4, 0, 3, 4, 0, 4, 2);
      else if (m === 6) pone(a, 4, 2, 5, 1, 4, 5, 1, 5, 0);
      else pone(a, 5, 0, 3, 2, 5, 3, 2, 3, 1);
      G.fill(grupo[t], o0 / 3, o / 3);
    }
    A = B;
    grupo = G;
    n += mas;
  }
  const out = new T.BufferGeometry();
  nombres.forEach((q, i) => {
    out.setAttribute(q, new T.BufferAttribute(A[i], k[i]));
    // Lo que cambia mientras se hunde: que la placa no lo tome por fijo.
    if (q === "position" || q === "normal" || q === "color") out.attributes[q].setUsage(T.DynamicDrawUsage);
  });
  g.groups.forEach((q, i) => {
    const a = grupo.indexOf(i);
    if (a >= 0) out.addGroup(3 * a, 3 * (grupo.lastIndexOf(i) + 1 - a), q.materialIndex);
  });
  return out;
}

/** Para cada vértice, el primero que está en el mismo lugar (al décimo de milímetro). */
export function* sueldaDe(p) {
  const n = p.length / 3,
    rep = new Int32Array(n);
  let tam = 1024;
  while (tam < 2 * n) tam *= 2;
  const tabla = new Int32Array(tam).fill(-1);
  for (let i = 0; i < n; i++) {
    if (i % (6 * TANDA) === 0) yield;
    const x = Math.round(p[3 * i] * 1e4),
      y = Math.round(p[3 * i + 1] * 1e4),
      z = Math.round(p[3 * i + 2] * 1e4);
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (tam - 1);
    for (;;) {
      const k = tabla[h];
      if (k < 0) {
        tabla[h] = rep[i] = i;
        break;
      }
      if (Math.round(p[3 * k] * 1e4) === x && Math.round(p[3 * k + 1] * 1e4) === y && Math.round(p[3 * k + 2] * 1e4) === z) {
        rep[i] = k;
        break;
      }
      h = (h + 1) & (tam - 1);
    }
  }
  return rep;
}

/** Lo que hace falta saber de un auto para romperlo, en metros. `hasta`: cuántos vértices son carrocería (después, las ruedas pegadas). */
export function* medirDe(g, hasta = Infinity) {
  const p = g.attributes.position.array,
    rm = g.attributes.rm?.array,
    head = g.attributes.head?.array,
    tint = g.attributes.tint?.array,
    n = Math.min(p.length / 3, hasta);
  let z0 = 9,
    z1 = -9,
    alto = 0,
    ancho = 0;
  for (let i = 0; i < n; i++) {
    const x = Math.abs(p[3 * i]),
      y = p[3 * i + 1],
      z = p[3 * i + 2];
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
    if (y > alto) alto = y;
    if (y < 0.75 && x > ancho) ancho = x;
  }
  // Alto de la chapa cada 10 cm de largo, en el medio (el capó, el parabrisas, el techo).
  const L = z1 - z0,
    N = Math.max(8, Math.ceil(L / 0.1)),
    perfil = new Float32Array(N);
  let faro = 0;
  const vidrios = [[], [], [], []], // adelante, atrás, izquierda, derecha: triángulos
    A = new T.Vector3(),
    B = new T.Vector3(),
    C = new T.Vector3();
  let cuello = z0 + 0.32 * L,
    cola = z1 - 0.12 * L,
    base = 9;
  const frente = [];
  for (let i = 0; i < n; i += 3) {
    if (i % (3 * TANDA) === 0) yield;
    const j = 3 * i,
      x = Math.max(Math.abs(p[j]), Math.abs(p[j + 3]), Math.abs(p[j + 6])),
      y = (p[j + 1] + p[j + 4] + p[j + 7]) / 3,
      z = (p[j + 2] + p[j + 5] + p[j + 8]) / 3;
    if (head?.[i] > 0.5 && z < z0 + 0.3 * L) faro = Math.max(faro, 0) ? Math.min(faro, p[j + 1], p[j + 4], p[j + 7]) : Math.min(p[j + 1], p[j + 4], p[j + 7]);
    const esVidrio = rm && rm[2 * i] < VIDRIO && !(tint?.[i] > 0.5) && !(head?.[i] > 0.5) && y > 0.5 * alto;
    if (esVidrio) {
      A.fromArray(p, j);
      B.fromArray(p, j + 3).sub(A);
      C.fromArray(p, j + 6).sub(A);
      B.cross(C).normalize();
      const lado = Math.abs(B.x) > 0.7;
      vidrios[lado ? (p[j] < 0 ? 2 : 3) : z < z0 + 0.52 * L ? 0 : 1].push(i / 3);
      if (!lado && z < z0 + 0.52 * L) for (const c of [0, 3, 6]) frente.push([p[j + c + 1], p[j + c + 2]]);
    } else if (x < 0.62 * ancho) for (const c of [0, 3, 6]) {
      const q = clamp(Math.floor((p[j + c + 2] - z0) / L * N), 0, N - 1);
      if (p[j + c + 1] > perfil[q]) perfil[q] = p[j + c + 1];
    }
  }
  // El cuello del capó: la punta de adelante del parabrisas.
  if (frente.length) {
    cuello = Math.min(...frente.map((q) => q[1]));
    base = Math.min(...frente.map((q) => q[0]));
  }
  for (let q = 0; q < N; q++) if (!perfil[q]) perfil[q] = perfil[q - 1] || 0.6;
  const capot = (z) => {
    const u = clamp(((z - z0) / L) * N - 0.5, 0, N - 1),
      a = Math.floor(u);
    return perfil[a] + (perfil[Math.min(N - 1, a + 1)] - perfil[a]) * (u - a);
  };
  // Sin trompa (furgón, colectivo, camión): no hay capó que doblar.
  const conCapo = cuello - z0 > 0.45 && capot((z0 + cuello) / 2) < 0.8 * alto && alto < 2.3;
  return { z0, z1, L, alto, ancho, cuello, cola, perfil, capot, conCapo, baseVidrio: base, faro: faro || 0.4 * alto, vidrios, n };
}

// ---- Lo que corre en el cuadro del choque: funciones sueltas y sólo arreglos de números. Adentro de la clase, con los campos de los objetos, V8 tiraba
// lo compilado cada vez que un golpe era distinto al anterior y ese cuadro tardaba 50 ms en vez de 4 (`calienta` las deja compiladas al cargar).
// Un golpe son 10 números desde G[g]: de una cara, [0, nx, nz, c, t0, t1, y0, d, y1]; un bollo, [1, x, y, z, dx, dy, dz, d, rh, rv].
const altoEn = (perfil, z, z0, L) => {
  const n = perfil.length,
    u = clamp(((z - z0) / L) * n - 0.5, 0, n - 1),
    a = Math.floor(u);
  return perfil[a] + (perfil[Math.min(n - 1, a + 1)] - perfil[a]) * (u - a);
};
// Corrimiento de un lugar de la malla sana por el golpe de G[g], en `o` (x, y, z y cuánto se aplastó, 0 a 1). m: [conCapo, z0, ancho, alto, cuello, L].
function campo(G, g, m, perfil, x, y, z, o) {
  o[0] = o[1] = o[2] = o[3] = 0;
  if (G[g] === 1) {
    const kx = G[g + 1],
      ky = G[g + 2],
      kz = G[g + 3],
      hondo = G[g + 7],
      rh = G[g + 8],
      rv = G[g + 9];
    const ex = x - kx,
      ey = y - ky,
      ez = z - kz,
      q = (ex * ex + ez * ez) / (rh * rh) + (ey * ey) / (rv * rv);
    if (q >= 1) return false;
    const w = (1 - q) * (1 - q) * (1 + 0.16 * Math.sin(x * 23 + y * 11) + 0.14 * Math.sin(z * 19 - y * 17 + 1.3) + 0.1 * Math.sin((x + z) * 41));
    o[0] = G[g + 4] * hondo * w;
    o[1] = G[g + 5] * hondo * w;
    o[2] = G[g + 6] * hondo * w;
    o[3] = Math.min(1, w * Math.min(1, hondo / 0.12));
    return true;
  }
  const nx = G[g + 1],
    nz = G[g + 2],
    kc = G[g + 3],
    t0 = G[g + 4],
    t1 = G[g + 5],
    y0 = G[g + 6],
    D = G[g + 7],
    y1 = G[g + 8],
    Z = 1.7 * D + 0.32,
    u = x * nx + z * nz - kc;
  if (u > Z) return false;
  const t = -x * nz + z * nx,
    fuera = Math.max(t0 - t, t - t1, 0),
    ancho = 0.2 + 1.1 * D;
  if (fuera > ancho) return false;
  const vert = Math.max(y0 - y, y - y1, 0),
    w = suave(1 - fuera / ancho) * suave(1 - vert / (0.3 + 0.6 * D));
  if (w <= 0) return false;
  // Acordeón: lo que estaba entre la cara y Z queda entre D y Z. Un poco disparejo, según el lugar.
  const queda = u > 0 ? 1 - u / Z : 1,
    raro = 1 + 0.13 * Math.sin(x * 9.1 + z * 7.3) * Math.sin(y * 11.7 + 1.1),
    entra = (D * queda * raro + (u < 0 ? Math.min(0.15, -u) : 0)) * w;
  // Pliegues, para arriba o para afuera según de qué lado del auto está.
  const conCapo = m[0] > 0,
    z0m = m[1],
    ancho_ = m[2],
    alto = m[3],
    cuello = m[4],
    largo = m[5],
    tm = -nz * x + nx * z,
    medio = Math.abs(nz) > 0.7 ? ancho_ : largo / 2,
    lt = clamp((tm / medio) * (tm / medio) * (tm / medio), -1, 1),
    ly = clamp((y - 0.5 * alto) / (0.35 * alto) + 0.35, -0.3, 1),
    r = Math.sqrt(lt * lt + ly * ly) || 1,
    fase = u * (24 - 9 * D) + 1.7 * Math.sin(tm * 2.9 + y * 2.3),
    onda = 1 - 2 * Math.abs((((fase / 6.2832) % 1) + 1) % 1 * 2 - 1),
    pliegue = Math.min(0.05, 0.2 * D) * queda * w * onda * suave((u + 0.03) / 0.1);
  o[0] = nx * entra - nz * pliegue * (lt / r);
  o[1] = pliegue * (ly / r);
  o[2] = nz * entra + nx * pliegue * (lt / r);
  // El capó en carpa: no entra en lo que queda de largo y se dobla para arriba.
  if (conCapo && nz > 0.6 && z < cuello && D > 0.05) {
    const v = clamp((z - z0m) / (cuello - z0m), 0, 1),
      filo = 0.52 + 0.05 * Math.sin(x * 5.3),
      carpa = v < filo ? v / filo : (1 - v) / (1 - filo),
      arriba = suave((y - altoEn(perfil, z, z0m, largo) + 0.16) / 0.12),
      q4 = clamp(Math.abs(x) / (0.92 * ancho_), 0, 1),
      costado = 1 - q4 * q4 * q4 * q4,
      cerca = 0.45 + 0.55 * suave(1 - fuera / 0.9);
    o[1] += Math.min(0.24, 0.62 * D) * carpa * arriba * costado * cerca * suave(1 - Math.max(y0 - 0.9, 0) / 0.3);
  }
  o[3] = Math.min(1, w * queda * queda * Math.min(1, D / 0.1));
  return true;
}
// La chapa que primero encuentra una cara con esa normal, en esa franja: su lugar a lo largo de n (9: nada).
function primera(p, n, nx, nz, t0, t1, y0, y1) {
  let c = 9;
  for (let i = 0; i < n; i += 3) {
    const y = p[i + 1];
    if (y < y0 || y > y1) continue;
    const t = p[i + 2] * nx - p[i] * nz;
    if (t < t0 || t > t1) continue;
    const q = p[i] * nx + p[i + 2] * nz;
    if (q < c) c = q;
  }
  return c;
}
// El corrimiento de los lugares i0 a nU de U, en F (cuatro por lugar).
function corrimientos(U, i0, nU, O, F, raya, G, nG, m, perfil, o) {
  for (let i = i0; i < nU; i++) {
    const r = U[i],
      x = O[3 * r],
      y = O[3 * r + 1],
      z = O[3 * r + 2];
    let dx = 0,
      dy = 0,
      dz = 0,
      w = 0;
    for (let g = 0; g < nG; g += 10)
      if (campo(G, g, m, perfil, x, y, z, o)) {
        dx += o[0];
        dy += o[1];
        dz += o[2];
        if (o[3] > w) w = o[3];
      }
    // Varios golpes juntos: nada se corre más de 75 cm.
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz),
      c = l > 0.75 ? 0.75 / l : 1;
    F[4 * r] = dx * c;
    F[4 * r + 1] = dy * c;
    F[4 * r + 2] = dz * c;
    F[4 * r + 3] = w;
    // Rayones: siempre los mismos en cada lugar.
    if (raya[r] === 0) raya[r] = Math.sin(x * 61 + y * 37) * Math.sin(z * 53 - y * 71) > 0.25 ? 0.64 : 0.34;
  }
}
// Lugar, color (C, de k por vértice) y normal de los triángulos que empiezan en los vértices q0 a nL de lista.
function aplica(lista, q0, nL, rep, F, raya, S, P, C, C0, k, N, N0) {
  for (let q = q0; q < nL; q++) {
    const i = lista[q],
      j = 3 * i;
    let algo = 0;
    for (let v = 0; v < 3; v++) {
      const e = j + 3 * v,
        r = rep[i + v],
        f = 4 * r,
        w = F[f + 3],
        y = S[e + 1];
      P[e] = S[e] + F[f];
      P[e + 1] = Math.max(Math.min(0.05, y), y + F[f + 1]);
      P[e + 2] = S[e + 2] + F[f + 2];
      if (w > algo) algo = w;
      if (k > 0) {
        // Pintura saltada: más oscura donde más se aplastó.
        const m = 1 - w * raya[r],
          c = k * (i + v);
        C[c] = C0[c] * m;
        C[c + 1] = C0[c + 1] * m;
        C[c + 2] = C0[c + 2] * m;
      }
    }
    if (algo === 0) {
      for (let c = j; c < j + 9; c++) N[c] = N0[c];
      continue;
    }
    const ax = P[j + 3] - P[j], ay = P[j + 4] - P[j + 1], az = P[j + 5] - P[j + 2],
      bx = P[j + 6] - P[j], by = P[j + 7] - P[j + 1], bz = P[j + 8] - P[j + 2],
      nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx,
      cx = S[j + 3] - S[j], cy = S[j + 4] - S[j + 1], cz = S[j + 5] - S[j + 2],
      ex = S[j + 6] - S[j], ey = S[j + 7] - S[j + 1], ez = S[j + 8] - S[j + 2],
      // El triángulo puede estar al revés de la normal que traía: se respeta el lado, mirando la chapa sana.
      al = (cy * ez - cz * ey) * N0[j] + (cz * ex - cx * ez) * N0[j + 1] + (cx * ey - cy * ex) * N0[j + 2] < 0 ? -1 : 1,
      l = al / (Math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-12);
    for (let v = 0; v < 3; v++) {
      const e = j + 3 * v,
        w = 0.85 * Math.min(1, 2 * F[4 * rep[i + v] + 3]),
        X = N0[e] + (nx * l - N0[e]) * w,
        Y = N0[e + 1] + (ny * l - N0[e + 1]) * w,
        Z = N0[e + 2] + (nz * l - N0[e + 2]) * w,
        m = 1 / (Math.sqrt(X * X + Y * Y + Z * Z) + 1e-12);
      N[e] = X * m;
      N[e + 1] = Y * m;
      N[e + 2] = Z * m;
    }
  }
}
// Suma a la lista los triángulos (y a U los lugares) que puede alcanzar el golpe de G[g]. Devuelve en `cuantos` [triángulos, lugares].
function alcanza(G, g, O, i0, n, rep, toca, visto, lista, U, cuantos) {
  let nL = cuantos[0],
    nU = cuantos[1];
  const cara = G[g] === 0,
    a = G[g + 1],
    b = G[g + 2],
    c = G[g + 3],
    t0 = G[g + 4] - 1.1,
    t1 = G[g + 5] + 1.1,
    Z = 1.7 * Math.max(G[g + 7], 0.64) + 0.57,
    R = Math.max(G[g + 8], G[g + 9]) + 0.3;
  for (let i = i0; i < n; i += 3) {
    if (toca[i / 3] === 1) continue;
    // Con una esquina adentro alcanza: mirando sólo la primera, un panel largo no se movía con el de al lado y se abría la chapa.
    let adentro = false;
    for (let j = 3 * i; j < 3 * i + 9 && !adentro; j += 3) {
      const x = O[j],
        z = O[j + 2],
        t = -x * b + z * a;
      adentro = cara ? x * a + z * b - c <= Z && t >= t0 && t <= t1 : Math.abs(x - a) <= R && Math.abs(z - c) <= R;
    }
    if (!adentro) continue;
    toca[i / 3] = 1;
    lista[nL++] = i;
    for (let v = i; v < i + 3; v++) {
      const r = rep[v];
      if (visto[r] === 1) continue;
      visto[r] = 1;
      U[nU++] = r;
    }
  }
  cuantos[0] = nL;
  cuantos[1] = nU;
}

// Los de `lista` (triángulos, `k` números cada uno) en un arreglo nuevo.
function saca(de, lista, k) {
  const n = lista.length,
    out = new Float32Array(n * k);
  for (let i = 0; i < n; i++) for (let c = 0, a = lista[i] * k, b = i * k; c < k; c++) out[b + c] = de[a + c];
  return out;
}
// Lo que queda en el auto donde estaba una pieza: más adentro y oscuro (modo 0, el motor bajo el capó; 1, atrás del paragolpes, x: el medio del
// auto) o juntado en un punto (2, el espejo).
function hueco(lista, S, P, C, k, C0, rm, modo, x, y, z) {
  for (let i = 0; i < lista.length; i++)
    for (let v = 3 * lista[i], fin = v + 3; v < fin; v++) {
      const j = 3 * v,
        sx = S[j],
        sy = S[j + 1],
        sz = S[j + 2];
      let X = x,
        Y = y,
        Z = z;
      if (modo === 0) (X = sx), (Y = sy - 0.11 - 0.04 * Math.abs(Math.sin(sx * 17) * Math.sin(sz * 13))), (Z = sz);
      else if (modo === 1) (X = sx * 0.93), (Y = sy), (Z = sz + (x > sz ? 0.09 : -0.09));
      P[j] += X - sx;
      P[j + 1] += Y - sy;
      P[j + 2] += Z - sz;
      S[j] = X;
      S[j + 1] = Y;
      S[j + 2] = Z;
      if (k === 0) continue;
      const q = 0.02 + 0.03 * Math.abs(Math.sin(X * 31 + Y * 47));
      for (let c = k * v; c < k * v + 3; c++) C[c] = C0[c] = q;
      if (rm) (rm[2 * v] = 0.85), (rm[2 * v + 1] = 0);
    }
}

/** Qué triángulos son cada pieza que se puede soltar. */
export function* piezasDeDe(g, M) {
  const p = g.attributes.position.array,
    rm = g.attributes.rm?.array,
    head = g.attributes.head?.array,
    lamp = g.attributes.lamp?.array,
    out = { paragolpesD: [], paragolpesT: [], capo: [], espejoI: [], espejoD: [] },
    techoP = clamp(M.faro - 0.01, 0.3 * M.alto, 0.46 * M.alto),
    hondoP = 0.3;
  // El costado de la puerta, para saber qué sobresale: el espejo.
  let puerta = 0;
  for (let i = 0; i < M.n; i++) {
    const y = p[3 * i + 1],
      z = p[3 * i + 2];
    if (y > 0.42 * M.alto && y < 0.55 * M.alto && z > M.cuello && z < M.cuello + 1.2) puerta = Math.max(puerta, Math.abs(p[3 * i]));
  }
  for (let i = 0; i < M.n; i += 3) {
    if (i % (3 * TANDA) === 0) yield;
    const j = 3 * i,
      ys = [p[j + 1], p[j + 4], p[j + 7]],
      zs = [p[j + 2], p[j + 5], p[j + 8]],
      xs = [p[j], p[j + 3], p[j + 6]],
      y1 = Math.max(...ys),
      z0 = Math.min(...zs),
      z1 = Math.max(...zs);
    if (head?.[i] > 0.5 || lamp?.[i] > 0.5) continue;
    if (y1 < techoP && z1 < M.z0 + hondoP) out.paragolpesD.push(i / 3);
    else if (y1 < techoP && z0 > M.z1 - hondoP) out.paragolpesT.push(i / 3);
    else if (M.conCapo && z1 < M.cuello - 0.02 && z0 > M.z0 + 0.1 && Math.max(...xs.map(Math.abs)) < 0.8 * M.ancho) {
      const zm = (zs[0] + zs[1] + zs[2]) / 3,
        ux = xs[1] - xs[0], uy = ys[1] - ys[0], uz = zs[1] - zs[0],
        vx = xs[2] - xs[0], vy = ys[2] - ys[0], vz = zs[2] - zs[0],
        nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (Math.min(...ys) > M.capot(zm) - 0.13 && Math.abs(ny) > 0.75 * Math.hypot(nx, ny, nz)) out.capo.push(i / 3);
    } else if (puerta && z0 > M.cuello - 0.25 && z1 < M.cuello + 0.95 && Math.min(...ys) > 0.5 * M.alto && y1 < 0.85 * M.alto && !(rm?.[2 * i] < VIDRIO && Math.min(...xs.map(Math.abs)) < puerta - 0.02) && Math.min(...xs.map(Math.abs)) > puerta - 0.03)
      out[xs[0] < 0 ? "espejoI" : "espejoD"].push(i / 3);
  }
  // Con muy poco, no es la pieza: quedaría colgando una astilla.
  for (const [q, min] of [["paragolpesD", 6], ["paragolpesT", 6], ["capo", 4], ["espejoI", 3], ["espejoD", 3]]) if (out[q].length < min) out[q] = [];
  return out;
}

/**
 * Un auto que se puede romper. mallas: la chapa primero y lo que se abolla con ella (las ópticas de car.js). `base` = { M, piezas } si ya se
 * midió ese modelo. ruedas: en una malla con las ruedas pegadas, [desde, hasta) de cada una (vértices): se corren enteras.
 */
export class Chapa {
  constructor(mallas, { base = null, ruedas = [] } = {}) {
    this.mallas = mallas.map((m) => ({ g: m.geometry, m, sana: null, rep: null }));
    this.propias = mallas.length;
    const g = mallas[0].geometry;
    this.M = base?.M || medir(g, ruedas.length ? ruedas[0][0] : Infinity);
    this.piezas = base?.piezas || piezasDe(g, this.M);
    this.ruedas = ruedas;
    this.golpes = [];
    this.o = new Float64Array(4);
    // Lo caro que no depende del golpe, ahora y no en el cuadro del choque.
    this.mallas[0].rep = base?.rep || suelda(g.attributes.position.array);
    this.vidrios = [0, 0, 0, 0]; // 0 sano, 1 astillado, 2 sin vidrio
    this.sueltas = new Set();
    this.faros = [0, 0];
  }
  /** Una malla que acompaña a la chapa sin ser parte (labio, alerón...): se abolla con ella. Se cambia por otra, o por nada. */
  agrega(m) {
    if (this.extra === (m || null)) return;
    this.extra = m || null;
    this.mallas.length = this.propias;
    if (!m) return;
    this.mallas.push({ g: m.geometry, m, sana: null, rep: null });
    // Con golpes de antes: que los tome.
    if (this.golpes.length) (this.sucia = true), this.guarda();
  }
  get rota() {
    return this.golpes.length > 0;
  }
  // Las copias de la malla sana, recién con el primer golpe.
  guarda() {
    for (const q of this.mallas) {
      if (q.sana) continue;
      const a = q.g.attributes,
        copia = (n) => a[n]?.array.slice();
      q.sana = { position: copia("position"), normal: copia("normal"), color: copia("color"), rm: copia("rm"), tint: copia("tint"), head: copia("head") };
      // De dónde salen los campos: la sana, con las piezas que ya no están corridas para adentro.
      q.pos = q.sana.position.slice();
      q.col = q.sana.color?.slice();
      q.m.userData.orig = q.sana;
    }
  }
  /**
   * Una cara que entró hasta `d` m: e = { nx, nz (hacia adentro), c (lugar de la chapa sana a lo largo de n), t0, t1 (a lo largo de la
   * tangente (-nz, nx)), y0, y1 }. Con la misma `id` crece el mismo golpe. Devuelve el golpe.
   */
  aplaste(id, e, d) {
    this.guarda();
    let k = this.golpes.find((q) => q.id === id);
    if (!k) {
      k = { id, tipo: 0, nx: e.nx, nz: e.nz, c: e.c, y0: e.y0 ?? -1, y1: e.y1 ?? 9, d: 0 };
      // La planta de los choques es más grande o más chica que la malla: se arranca de la chapa de verdad.
      const c = primera(this.mallas[0].sana.position, 3 * this.M.n, k.nx, k.nz, e.t0 - 0.08, e.t1 + 0.08, k.y0, k.y1);
      if (c < 9) k.c = e.libre ? c : clamp(c, e.c - 0.25, e.c + 0.4);
      this.golpes.push(k);
      if (this.golpes.length > 10) this.golpes.splice(1, 1);
    }
    k.t0 = Math.min(k.t0 ?? 9, e.t0);
    k.t1 = Math.max(k.t1 ?? -9, e.t1);
    k.d = Math.max(k.d, d);
    return k;
  }
  /** Un bollo de `d` m en (x, y, z) para el lado de `dir` (unitario). Cerca de otro, lo ahonda. */
  bollo(x, y, z, dir, d, rh = 0.5, rv = 0.38) {
    this.guarda();
    const cerca = this.golpes.find((q) => q.tipo === 1 && Math.hypot(q.x - x, q.y - y, q.z - z) < 0.45 && q.dx * dir.x + q.dy * dir.y + q.dz * dir.z > 0.7);
    if (cerca) {
      cerca.d = Math.min(0.42, Math.max(cerca.d, d) + 0.35 * Math.min(cerca.d, d));
      cerca.rh = Math.max(cerca.rh, rh);
      cerca.rv = Math.max(cerca.rv, rv);
      return cerca;
    }
    const k = { tipo: 1, x, y, z, dx: dir.x, dy: dir.y, dz: dir.z, d, rh, rv };
    this.golpes.push(k);
    if (this.golpes.length > 10) this.golpes.splice(1, 1);
    return k;
  }
  // Corrimiento de un lugar de la malla sana por un golpe, en `o` (x, y, z y cuánto se aplastó, 0 a 1).
  // Los golpes en números, para lo de arriba.
  numeros() {
    const G = (this.G ||= new Float64Array(120)),
      M = this.M;
    this.m ||= Float64Array.of(+M.conCapo, M.z0, M.ancho, M.alto, M.cuello, M.L);
    this.golpes.forEach((k, i) => {
      G.set(k.tipo === 1 ? [1, k.x, k.y, k.z, k.dx, k.dy, k.dz, k.d, k.rh, k.rv] : [0, k.nx, k.nz, k.c, k.t0, k.t1, k.y0, k.d, k.y1, 0], 10 * i);
    });
    return 10 * this.golpes.length;
  }
  /** Lo que se corrió un punto (las ruedas del auto propio): [x, y, z]. */
  corrido(x, y, z) {
    const o = this.o,
      s = [0, 0, 0],
      n = this.numeros();
    for (let g = 0; g < n; g += 10) if (campo(this.G, g, this.m, this.M.perfil, x, y, z, o)) for (let c = 0; c < 3; c++) s[c] += o[c];
    return s;
  }
  /** Deja lista la primera vuelta: copias, listas y el código compilado. Se llama mientras carga, no en el choque. */
  calienta(vueltas = 14) {
    const M = this.M;
    for (let i = 0; i < vueltas; i++) {
      this.aplaste(this, { nx: 0.02, nz: 0.98, c: M.z0 + 0.01, t0: -0.9 * M.ancho, t1: 0.9 * M.ancho, y0: 0.1, y1: 2.9 }, 0.05 + 0.04 * i);
      primera(this.mallas[0].sana.position, 3 * M.n, 0.1 * i, 0.9, -0.9 + 0.05 * i, 0.5, 0.1, 0.9);
      if (i > 1) this.bollo(0.3, 0.9 * M.alto, M.cuello + 0.8, { x: 0.1, y: -0.98, z: 0.1 }, 0.11, 0.9, 0.5);
      this.rehace();
    }
    for (const n of Object.keys(this.piezas)) this.suelta(n)?.dispose();
    for (const k of [0, 1, 2, 3]) this.vidrio(k, 2), this.faro(k & 1);
    this.arregla();
    this.guarda();
    for (const q of this.mallas) q.m.userData.orig = null;
  }
  /** Rehace lo que tocan los golpes. Cada lugar de la chapa se calcula una vez, no una por cada triángulo que lo comparte (unos seis). */
  rehace() {
    this.trabajo = null;
    for (const _ of this.pasos());
  }
  /**
   * Lo mismo, hasta `ms` por llamada: el cuadro del golpe no puede esperar toda la malla. Trabaja en los arreglos y los sube a la placa recién al
   * final: mientras tanto se ve la chapa anterior, entera. true cuando no queda nada; si hubo otro golpe en el medio, vuelve a empezar.
   */
  adelanta(ms = 4) {
    if (!this.trabajo && !this.sucia) return true;
    const t = performance.now();
    for (;;) {
      if (!this.trabajo) (this.sucia = false), (this.trabajo = this.pasos());
      if (this.trabajo.next().done) {
        this.trabajo = null;
        if (!this.sucia) return true;
      }
      if (performance.now() - t > ms) return false;
    }
  }
  *pasos() {
    const nG = this.numeros(),
      G = this.G.slice(),
      golpes = this.golpes.slice(),
      TANDA = 2048; // triángulos (o lugares) entre una mirada al reloj y otra
    for (const q of this.mallas) {
      if (!q.sana) continue;
      const a = q.g.attributes,
        total = a.position.array.length / 3,
        n = q === this.mallas[0] ? Math.min(this.M.n, total) : total,
        rep = (q.rep ||= suelda(q.sana.position));
      this.listas(q, total);
      for (let i = 0; i < golpes.length; i++) {
        if (q.vio.has(golpes[i])) continue;
        q.vio.add(golpes[i]);
        for (let v = 0; v < n; v += 9 * TANDA) alcanza(G, 10 * i, q.sana.position, v, Math.min(n, v + 9 * TANDA), rep, q.toca, q.visto, q.lista, q.U, q.cuantos), yield;
      }
      const [nL, nU] = q.cuantos;
      if (!nL) continue;
      const P = a.position.array;
      for (let i = 0; i < nU; i += TANDA) corrimientos(q.U, i, Math.min(nU, i + TANDA), q.sana.position, q.mueve, q.raya, G, nG, this.m, this.M.perfil, this.o), yield;
      for (let i = 0; i < nL; i += TANDA) aplica(q.lista, i, Math.min(nL, i + TANDA), rep, q.mueve, q.raya, q.pos, P, q.col ? a.color.array : P, q.col || P, q.col ? a.color.itemSize : 0, a.normal.array, q.sana.normal), yield;
      let i0 = total,
        i1 = 0;
      for (let k = 0; k < nL; k++) {
        const i = q.lista[k];
        if (i < i0) i0 = i;
        if (i > i1) i1 = i;
      }
      this.sube(q, ["position", "normal", "color"], i0, i1 + 3);
      if (q === this.mallas[0]) this.corre(q);
    }
  }
  // Lo que usa `pasos`. Pedirlo en el choque era un tirón: `lista` lo deja hecho.
  listas(q, total) {
    if (q.lista) return;
    q.toca = new Uint8Array(total / 3);
    q.visto = new Uint8Array(total);
    q.lista = new Int32Array(total / 3);
    q.U = new Int32Array(total);
    q.mueve = new Float32Array(4 * total);
    q.raya = new Float32Array(total);
    q.cuantos = new Int32Array(2);
    q.vio = new Set();
  }
  /** Copias y listas, de a una por paso: una chapa que todavía no chocó queda lista para el primer golpe. */
  *lista() {
    for (const q of this.mallas) {
      this.listas(q, q.g.attributes.position.array.length / 3);
      yield;
    }
    this.guarda();
  }
  // Las ruedas pegadas a la malla se corren enteras, con lo que se corrió su centro, y quedan chuecas.
  corre(q) {
    const P = q.g.attributes.position.array,
      S = q.sana.position;
    for (const [a, b] of this.ruedas) {
      let x = 0, y = 0, z = 0;
      const n = b - a;
      for (let i = a; i < b; i++) (x += S[3 * i] / n), (y += S[3 * i + 1] / n), (z += S[3 * i + 2] / n);
      const [dx, , dz] = this.corrido(x, y, z);
      if (Math.abs(dx) + Math.abs(dz) < 0.005) continue;
      const giro = clamp(dx * 1.1, -0.3, 0.3),
        s = Math.sin(giro),
        c = Math.cos(giro),
        mz = clamp(dz, -0.16, 0.16),
        mx = clamp(dx, -0.12, 0.12);
      for (let i = a; i < b; i++) {
        const X = S[3 * i] - x,
          Y = S[3 * i + 1];
        P[3 * i] = x + mx + X * c - (Y - 0.02) * s * 0.5;
        P[3 * i + 1] = Y + X * s * 0.5;
        P[3 * i + 2] = S[3 * i + 2] + mz;
      }
      this.sube(q, ["position"], a, b);
    }
  }
  sube(q, nombres, i0, i1) {
    for (const n of nombres) {
      const a = q.g.attributes[n];
      if (!a) continue;
      a.addUpdateRange(i0 * a.itemSize, (i1 - i0) * a.itemSize);
      a.needsUpdate = true;
    }
  }
  /** El vidrio `k` (0 adelante, 1 atrás, 2 izquierda, 3 derecha): 1 astillado, 2 estallado. true si cambió. */
  vidrio(k, estado) {
    if (estado <= this.vidrios[k] || !this.M.vidrios[k].length) return false;
    this.guarda();
    this.vidrios[k] = estado;
    const q = this.mallas[0],
      a = q.g.attributes;
    let i0 = Infinity,
      i1 = 0;
    for (const t of this.M.vidrios[k]) {
      i0 = Math.min(i0, 3 * t);
      i1 = Math.max(i1, 3 * t + 3);
      // Astillado: blanquecino y opaco, cada pedazo distinto. Estallado: el hueco oscuro de la cabina.
      if (estado === 2 && Array.isArray(q.m.material)) {
        // Vidrio de verdad, con la cabina atrás: se va.
        for (let v = 9 * t + 3; v < 9 * t + 9; v++) q.pos[v] = a.position.array[v] = q.pos[9 * t + (v % 3)];
      }
      const tono = estado === 2 ? 0.012 : 0.09 + (Math.abs(Math.sin(t * 12.9898) * 43758.5) % 0.17);
      for (let v = 3 * t; v < 3 * t + 3; v++) {
        for (let c = 0; c < 3; c++) a.color.array[a.color.itemSize * v + c] = q.col[a.color.itemSize * v + c] = tono;
        a.rm.array[2 * v] = estado === 2 ? 0.95 : 0.3;
        a.rm.array[2 * v + 1] = 0;
      }
    }
    this.sube(q, ["position", "color", "rm"], i0, i1);
    return true;
  }
  /** Apaga y rompe el faro de un lado (0 izquierda, 1 derecha). */
  faro(lado) {
    if (this.faros[lado]) return false;
    this.guarda();
    this.faros[lado] = 1;
    const q = this.mallas[0],
      a = q.g.attributes,
      p = q.sana.position,
      h = a.head?.array;
    if (!h) return false;
    let i0 = Infinity,
      i1 = 0;
    for (let i = 0; i < this.M.n; i += 3) {
      if (q.sana.head[i] < 0.5 || p[3 * i] + p[3 * i + 3] + p[3 * i + 6] > 0 !== !!lado) continue;
      i0 = Math.min(i0, i);
      i1 = Math.max(i1, i + 3);
      for (let v = i; v < i + 3; v++) {
        h[v] = 0;
        for (let c = 0; c < 3; c++) a.color.array[a.color.itemSize * v + c] = q.col[a.color.itemSize * v + c] *= 0.18;
        if (a.rm) a.rm.array[2 * v] = Math.max(0.55, a.rm.array[2 * v]);
      }
    }
    if (i1) this.sube(q, ["color", "rm", "head"], i0, i1);
    return i1 > 0;
  }
  /**
   * Suelta una pieza: devuelve su geometría como está ahora (abollada, en los ejes del auto) y deja en el auto lo que hay abajo (oscuro y
   * más adentro). null si no la tiene o ya se soltó.
   */
  suelta(nombre) {
    const lista = this.piezas[nombre];
    if (!lista?.length || this.sueltas.has(nombre)) return null;
    this.guarda();
    this.sueltas.add(nombre);
    const q = this.mallas[0],
      a = q.g.attributes,
      out = new T.BufferGeometry();
    for (const [n, at] of Object.entries(a)) {
      if (at.isInstancedBufferAttribute) continue;
      out.setAttribute(n, new T.BufferAttribute(saca(at.array, lista, 3 * at.itemSize), at.itemSize));
    }
    const S = q.pos,
      P = a.position.array,
      M = this.M,
      espejo = nombre.startsWith("espejo"),
      medio = (M.z0 + M.z1) / 2;
    let i0 = Infinity,
      i1 = 0,
      cx = 0,
      cy = 0,
      cz = 0;
    if (espejo) for (const t of lista) for (let v = 3 * t; v < 3 * t + 3; v++) (cx += S[3 * v]), (cy += S[3 * v + 1]), (cz += S[3 * v + 2]);
    const n = 3 * lista.length;
    for (const t of lista) {
      if (3 * t < i0) i0 = 3 * t;
      if (3 * t + 3 > i1) i1 = 3 * t + 3;
    }
    if (espejo) hueco(lista, S, P, null, 0, null, null, 2, (0.97 * cx) / n, cy / n, cz / n);
    else hueco(lista, S, P, a.color.array, a.color.itemSize, q.col, a.rm?.array || null, nombre === "capo" ? 0 : 1, medio, 0, 0);
    if (!espejo && a.tint) for (const t of lista) a.tint.array.fill(0, 3 * t, 3 * t + 3);
    this.sube(q, ["position", "color", "rm", "tint"], i0, i1);
    // Lo que estaba agarrado a la pieza se va con ella.
    const x = this.extra && this.mallas.at(-1);
    for (const [a, b] of (x && x.m.userData.de?.[nombre]) || []) {
      const P = x.g.attributes.position.array;
      for (let v = 3 * a; v < 3 * b; v++) x.pos[v] = P[v] = x.pos[3 * a + (v % 3)];
      this.sube(x, ["position"], a, b);
    }
    return out;
  }
  /** Como salió de fábrica. */
  arregla() {
    for (const q of this.mallas) {
      if (!q.sana) continue;
      for (const [n, arr] of Object.entries(q.sana)) {
        const a = arr && q.g.attributes[n];
        if (!a) continue;
        a.array.set(arr);
        a.clearUpdateRanges();
        a.needsUpdate = true;
      }
      q.sana = q.pos = q.col = null;
      // Las listas se guardan: pedirlas de nuevo en el choque era un tirón.
      if (q.lista) q.toca.fill(0), q.visto.fill(0), q.cuantos.fill(0), q.vio.clear();
      q.m.userData.orig = null;
    }
    this.golpes.length = 0;
    this.trabajo = null;
    this.sucia = false;
    this.vidrios.fill(0);
    this.faros.fill(0);
    this.sueltas.clear();
  }
}

// Lo que choca pega a cierta altura: un auto, con el paragolpes; un camión, más arriba; una pared, un poste o un árbol, en todo.
const ALTO = { auto: [0.12, 0.82], camion: [0.45, 3], fijo: [-1, 9] };
const queEs = (con) => (Array.isArray(con) ? (con[5] ? "auto" : "fijo") : ["truck", "semi", "acoplado", "bus"].includes(con?.kind) ? "camion" : "auto");
/**
 * Pone la chapa al día con lo que cedió en los choques (`huecos`, collide.js). Devuelve los que crecieron: [{ e, golpe, antes }], con lo hundido
 * en `golpe.d`. ya: false, sólo la marca y la va haciendo `adelanta`. A más de 70 km/h se hunde algo más de lo que entró: ya no le queda paragolpes que ceda y se arruga todo lo de atrás.
 */
export function segun(chapa, huecos, ya = true) {
  const out = [];
  for (const e of huecos || []) {
    if (!(e.d > (e.visto || 0) + 0.004)) continue;
    const antes = e.golpe?.d || 0,
      [y0, y1] = ALTO[queEs(e.con)],
      d = Math.min(0.64, 1.3 * e.d + 0.02 + clamp(((e.v || 0) - 19) / 90, 0, 0.14));
    e.visto = e.d;
    e.golpe = chapa.aplaste(e, { nx: e.ns, nz: -e.na, c: e.c, t0: e.t0, t1: e.t1, y0, y1 }, d);
    out.push({ e, golpe: e.golpe, antes });
  }
  if (out.length) ya ? chapa.rehace() : (chapa.sucia = true);
  return out;
}
