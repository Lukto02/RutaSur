// Lo que hace reconocible a un edificio común desde la calle: el letrero, el mástil, la marquesina, la luz, los portones. La casa de
// atrás es la de suburb.js. Devuelve los choques [[x, z, r], ...]. Ejes de `en`: -z hacia la calle, el origen sobre la pared.
import { MAT } from "./pueblos-kit.js";
import { pick } from "../barrios/regional.js";

const { luz: LUZ, piedra: PIE, chapa: CHA, tabla: TAB, vidrio: VID, revoque: REV } = MAT;
const de = (seed, sal, lista) => lista[pick(seed, sal, lista.length)];
const corto = (s, n) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, ""));

function bandera(k, x, z, h = 6) {
  k.torno(x, 0, z, [[0.06, -0.3], [0.035, h], [0.07, h + 0.05], [0, h + 0.15]], 0xe9e9e4, { lados: 5 });
  // Con el viento (panos.js), a lo largo de la pared: para el otro lado la barría.
  const [ax, az] = k.mundo(x, z),
    [bx, bz] = k.mundo(x + 1, z);
  (k.panos ||= []).push({ p: [ax, k.o[1] + h - 0.05, az], w: 1.5, h: 0.96, u: [bx - ax, bz - az] });
}
export function frente(k, l, e) {
  const { tipo, seed, largo, alto, calle, nombre = "" } = e,
    n = nombre.toUpperCase(),
    y = Math.min(3.15, Math.max(2.5, alto - 0.75)),
    W = Math.min(largo - 0.6, 7.5),
    choques = [];
  k.en(e.x, e.y, e.z, e.h);
  const mastil = (x) => {
      if (calle < 1.6) return;
      const z = -Math.min(1.1, calle - 0.7);
      bandera(k, x, z, 6);
      choques.push([...k.mundo(x, z), 0.1]);
    },
    letrero = (t, w, h, color, fondo, yy = y + h / 2) => {
      w = Math.min(largo - 0.4, w);
      k.caja(0, yy - h / 2 - 0.05, -0.08, w + 0.1, h + 0.1, 0.12, fondo, { abajo: true, foco: 0.35 });
      e.cartel?.(t, 0, yy, -0.16, w, h, { color });
    },
    alero = (w, sale, color, yy = 2.75) => k.caja(0, yy, -sale / 2, Math.min(w, largo), 0.16, sale, color, { abajo: true });
  const sale = Math.min(1.5, Math.max(0.5, calle - 0.6));
  if (tipo === 4) {
    letrero(corto(n || "ESCUELA", 40), W, 0.55, "#1f4f86", 0xf2f0e8);
    mastil(Math.min(largo / 2 - 0.8, 3.4));
    alero(3, sale, 0xe9e6dc, y - 0.32);
  } else if (tipo === 5) {
    letrero(/COMISAR|POLIC|DESTAC/.test(n) ? corto(n, 34) : "POLICÍA", Math.min(W, 5.5), 0.55, "#f4f4f0", 0x1d3558);
    // Franja azul y la luz.
    k.caja(0, 0, -0.03, largo - 0.1, 0.9, 0.07, 0x27466f);
    for (const x of [-1, 1]) k.caja(x * Math.min(largo / 2 - 0.4, 1.7), 2.1, -0.2, 0.22, 0.32, 0.22, 0x3a78e0, { mat: LUZ });
    mastil(-Math.min(largo / 2 - 0.6, 3));
  } else if (tipo === 6) {
    letrero(corto(n || "HOSPITAL", 40), W, 0.6, "#1c5c4a", 0xf4f4ef);
    // Techo de la entrada de ambulancias y la cruz.
    alero(5.5, sale, 0xe6e8e6);
    const yy = Math.min(alto - 0.9, y + 1.4);
    if (yy > y + 0.7) k.caja(largo / 2 - 1.2, yy - 0.55, -0.1, 0.36, 1.1, 0.14, 0x2f9a62, { mat: LUZ }).caja(largo / 2 - 1.2, yy - 0.18, -0.1, 1.1, 0.36, 0.14, 0x2f9a62, { mat: LUZ });
    mastil(Math.min(largo / 2 - 0.6, 4));
  } else if (tipo === 7) {
    const p = Math.min(3, Math.max(1, Math.floor((largo - 1) / 4.3)));
    for (let i = 0; i < p; i++) k.abertura((i - (p - 1) / 2) * 4.2, 0, 0, 3.6, Math.min(3.6, alto - 0.9), { pano: 0xb3241c, mat: TAB, marco: 0xf2f0e8, ancho: 0.2 });
    const yy = Math.min(alto - 0.35, Math.min(3.6, alto - 0.9) + 0.6);
    letrero(corto(/BOMBER/.test(n) ? n : "BOMBEROS VOLUNTARIOS", 34), W, 0.6, "#fff3c8", 0xb3241c, yy);
    k.torno(largo / 2 - 0.6, alto, 0.8, [[0.05, 0], [0.05, 2.2], [0.22, 2.25], [0.3, 2.6], [0, 2.75]], 0xc9ccc8, { lados: 7 }); // la sirena
  } else if (tipo === 8) {
    const [a, b] = de(seed, 1, [["#ffffff", 0x1f4f9e], ["#f6d23a", 0x1c3f7a], ["#ffffff", 0xb3241c], ["#ffffff", 0x1f7a45], ["#111111", 0xf0eee6], ["#ffffff", 0x5a2a7a]]);
    letrero(corto(n || "CLUB SOCIAL Y DEPORTIVO", 38), W, 0.75, a, b, Math.min(alto - 0.5, y + 0.45));
    k.caja(0, 0, -0.03, largo - 0.1, 1.05, 0.07, b);
    alero(3.4, sale, 0xe9e6dc, 2.65);
  } else if (tipo === 9) {
    // Terminal: marquesina larga sobre columnas, si hay vereda para apoyarla.
    const an = Math.min(4.2, calle - 0.7);
    if (an > 1.6) {
      const w = Math.min(largo, 26);
      k.caja(0, 3.5, -an / 2, w, 0.3, an, 0xe2e0d8, { abajo: true }).caja(0, 3.45, -an, w, 0.45, 0.1, 0x2f6fb5);
      const c = Math.max(2, Math.round(w / 5));
      for (let i = 0; i < c; i++) {
        const x = (i / (c - 1) - 0.5) * (w - 1);
        k.cilindro(x, -0.3, -an + 0.4, 0.13, 0.13, 3.8, 0xd8d5cc, { lados: 6 });
        choques.push([...k.mundo(x, -an + 0.4), 0.15]);
      }
      e.cartel?.("TERMINAL DE ÓMNIBUS", 0, 4.15, -an + 0.02, Math.min(w, 9), 0.7, { color: "#2f6fb5", doble: true });
    } else letrero("TERMINAL DE ÓMNIBUS", W, 0.6, "#ffffff", 0x2f6fb5);
  } else if (tipo === 10) {
    const nac = /NACI[OÓ]N/.test(n),
      [a, b] = nac ? ["#ffffff", 0x1b6b8f] : /PROVINCIA|BAPRO/.test(n) ? ["#ffffff", 0x1c7a4e] : de(seed, 2, [["#ffffff", 0xb3241c], ["#ffffff", 0x1f3f7a], ["#1f3f7a", 0xf0eee6], ["#ffffff", 0x2f7a4a]]);
    letrero(corto(n || "BANCO", 32), Math.min(W, 6), 0.6, a, b);
    if (nac && largo > 7) {
      // Las sucursales viejas del Nación: revestimiento de piedra y dos columnas en la ochava o la puerta.
      const h = Math.min(alto - 0.2, 6);
      for (const x of [-1.9, 1.9]) k.torno(x, 0, -0.2, [[0.36, -0.3], [0.36, 0.25], [0.28, 0.35], [0.25, h - 0.4], [0.38, h - 0.2], [0.38, h]], 0xd9d2c0, { lados: 10, foco: 0.5 });
    }
    k.caja(Math.min(largo / 2 - 0.7, 2.6), 0.6, -0.05, 0.9, 1.4, 0.08, b, { mat: LUZ }); // el cajero
  } else if (tipo === 3) {
    letrero(corto(n || "MUNICIPALIDAD", 34), W, 0.6, "#3b3a36", 0xefe9da);
    mastil(Math.min(largo / 2 - 0.6, 3.2));
    alero(3.2, sale, 0xe9e6dc, y - 0.34);
  } else if (tipo === 2) {
    letrero(corto(n || "IGLESIA EVANGÉLICA", 36), W, 0.6, "#ffffff", de(seed, 3, [0x2b4d86, 0x6a2f6f, 0x1f6a72, 0x7a2f2a]));
    if (alto > 3.6) k.cruz(0, alto - 0.1, 0.3, 1.5, 0xe9e6dc);
  }
  return choques;
}
