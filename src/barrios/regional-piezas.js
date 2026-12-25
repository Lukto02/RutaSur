// Piezas de los estilos regionales (regional.js): el atlas de paredes regionales (piedra Mar del
// Plata, colonial, adobe, chapa acanalada, madera alpina, frente italianizante) y las piezas 3D
// que suburb.js y barrio.js agregan con una llamada: galería con columnas, recova, balcón colonial
// de madera, cornisa, chimenea y las esculturas de las veredas de Resistencia.
//
// Las piezas reciben `add(vertices, hex)` (Chunk.add de suburb.js o Batch.quad de barrio.js) y
// arman sólo cuadriláteros: pocas caras por casa (ver README, "Rendimiento").
import * as T from "three";
import { weathered } from "./walls.js";
import { Anotador, Vidriera } from "./vidrios.js";
import { FRONTS } from "./frentes.js";
import { techoPB } from "./cuadra.js";
import { apagar, LOSA_GLSL } from "./azoteas.js"; // techos planos

// Franjas del atlas regional: frente (planta baja, con la distribución de frentes.js), alto (pisos
// de arriba, con ventanas) y costado (liso). null: el atlas de siempre de suburb.js.
export const MATERIALES = {
  piedra: { front: 0, upper: 1, side: 13, tint: false },
  colonial: { front: 2, upper: 3, side: null, tint: true },
  adobe: { front: 4, upper: 23, side: 5, tint: false },
  chapa: { front: 6, upper: 7, side: 8, tint: true },
  madera: { front: 9, upper: 10, side: 14, tint: false },
  italiano: { front: 11, upper: 12, side: null, tint: true },
  mixta: { front: 15, upper: 16, side: null, tint: false },
  ladrillo: { front: 17, upper: 18, side: 19, tint: false },
  tabla: { front: 20, upper: 21, side: 22, tint: true },
  encalada: { front: 24, upper: 25, side: 26, tint: true },
  campo: { front: 27, upper: 28, side: 29, tint: false },
  gales: { front: 30, upper: 31, side: 19, tint: false },
};
export const REGION_STRIPS = 32;
// Si se cambian los colores de la piedra o del ladrillo, actualizar MEDIO en regional.js.
// Tono de la pared cuando la franja ya trae su color (piedra, adobe, madera): casi blanco, con un
// poco de variación entre casas.
const NATURAL = [0xf4f1ea, 0xebe5da, 0xfaf8f3, 0xe6e0d6];
export const naturalTint = (seed) => NATURAL[Math.abs(seed) % NATURAL.length];

function regionalAtlas(ultra) {
  const rec = ultra || new Vidriera(1024, 256 * REGION_STRIPS);
  // 512 × 128 por franja (el atlas de suburb.js es 1024 × 256): se dibuja en coordenadas de 1024 × 256
  // con la escala a la mitad, así las aberturas usan las mismas medidas de frentes.js.
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128 * REGION_STRIPS;
  const g = c.getContext("2d");
  g.scale(0.5, 0.5);
  let state = 91;
  const rnd = () => (state = (state * 1664525 + 1013904223) >>> 0) / 4294967296;
  const rect = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
    rec?.tapa(x, y, w, h, color);
  };
  const glass = (x, y, w, h) => {
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, "#6e808a");
    gr.addColorStop(0.7, "#33424c");
    gr.addColorStop(1, "#1c2425");
    rect(x, y, w, h, gr);
    if (h > 55) rec?.hueco(x, y, w, h);
    rec?.vidrio(x, y, w, h);
  };
  // Ventana con marco de madera (o del color dado) y, opcional, postigos abiertos a los costados.
  const windowAt = (x, y, w, h, frame = "#5a3b26", shutters = null) => {
    rect(x - 7, y - 7, w + 14, h + 14, frame);
    glass(x, y, w, h);
    rect(x + w / 2 - 3, y, 6, h, frame);
    rect(x, y + h * 0.45, w, 5, frame);
    if (shutters) {
      rect(x - 7 - w / 2, y - 7, w / 2, h + 14, shutters);
      rect(x + w + 7, y - 7, w / 2, h + 14, shutters);
      for (let q = y; q < y + h; q += 9) {
        rect(x - 4 - w / 2, q, w / 2 - 6, 2, "#00000030");
        rect(x + w + 10, q, w / 2 - 6, 2, "#00000030");
      }
    }
  };
  const doorAt = (x, y, wood = "#4a2f1e", glassTop = true) => {
    rect(x - 6, y + 48, 102, 208, "#2e241c");
    rect(x, y + 54, 90, 202, wood);
    rect(x + 8, y + 64, 32, 90, "#00000025");
    rect(x + 50, y + 64, 32, 90, "#00000025");
    rect(x + 8, y + 166, 32, 80, "#00000025");
    rect(x + 50, y + 166, 32, 80, "#00000025");
    if (glassTop) glass(x + 14, y + 70, 62, 60);
    rect(x + 72, y + 160, 7, 6, "#d8c27f");
  };
  // Piedra Mar del Plata: lajas irregulares beige, ocre y gris con junta oscura.
  const stones = (y0, y1, x0 = 0, x1 = 1024) => {
    rect(x0, y0, x1 - x0, y1 - y0, "#6b5d4c");
    const tones = ["#cbb690", "#b89f78", "#d8c49d", "#a88f6c", "#c1ab85", "#9d8b70", "#d2bd96", "#b3a07f"];
    for (let y = y0; y < y1; ) {
      const h = 16 + Math.floor(rnd() * 18);
      for (let x = x0 - Math.floor(rnd() * 40); x < x1; ) {
        const w = 28 + Math.floor(rnd() * 56);
        rect(x + 2, y + 2, w - 4, Math.min(h, y1 - y) - 4, tones[Math.floor(rnd() * tones.length)]);
        rect(x + 2, y + 2, w - 4, 3, "#ffffff22");
        x += w;
      }
      y += h;
    }
  };
  const planks = (y0, y1, tones, gap = "#3b2a1e", h = 22) => {
    for (let y = y0; y < y1; y += h) {
      rect(0, y, 1024, h, tones[Math.floor(rnd() * tones.length)]);
      for (let k = 0; k < 40; k++) rect(rnd() * 1024, y + 3 + rnd() * (h - 6), 20 + rnd() * 90, 1.5, "#00000018");
      rect(0, y + h - 3, 1024, 3, gap);
    }
  };
  const corrugated = (y0, y1) => {
    rect(0, y0, 1024, y1 - y0, "#e9e9e6");
    for (let x = 0; x < 1024; x += 14) {
      const gr = g.createLinearGradient(x, 0, x + 14, 0);
      gr.addColorStop(0, "#c9c9c4");
      gr.addColorStop(0.5, "#ffffff");
      gr.addColorStop(1, "#bdbdb7");
      rect(x, y0, 14, y1 - y0, gr);
    }
  };
  // Pirca: piedras de río o de cerro, desparejas, asentadas en barro.
  const pirca = (y0, y1, tonos = ["#8f7256", "#7e6650", "#a08063", "#75604f", "#94785e", "#8a6a58"]) => {
    rect(0, y0, 1024, y1 - y0, "#5f4d3d");
    for (let k = 0; k < (y1 - y0) * 6; k++) {
      const rx = 8 + rnd() * 15, ry = 5 + rnd() * 8, x = rnd() * 1024, y = y0 + ry + rnd() * Math.max(1, y1 - y0 - 2 * ry);
      g.fillStyle = tonos[Math.floor(rnd() * tonos.length)];
      g.beginPath(), g.ellipse(x, y, rx, ry, (rnd() - 0.5) * 0.7, 0, 7), g.fill();
      g.strokeStyle = "#4b3c3088", (g.lineWidth = 1.5), g.stroke();
    }
  };
  // Ventana chica de la Puna y los valles, hundida en el muro: dintel de madera, postigo o reja y el alféizar.
  const ventanita = (x, y, w, h, madera = "#5a4028") => {
    rect(x - 12, y - 13, w + 24, 11, "#6a5038");
    rect(x - 2, y - 2, w + 4, h + 4, "#2b2219");
    glass(x + 4, y + 4, w - 8, h - 6);
    for (const q of [x, x + w / 2 - 3, x + w - 7]) rect(q, y, 7, h, madera);
    rect(x, y + h / 2 - 3, w, 5, madera);
    for (let q = x + 6; q < x + w; q += 13) rect(q, y, 2.5, h, "#1f2122");
    rect(x - 8, y + h, w + 16, 6, "#00000030");
  };
  const portal = (x, y, madera) => {
    rect(x - 14, y + 46, 118, 13, "#64492f");
    rect(x - 3, y + 59, 96, 197, "#241b13");
    rect(x, y + 60, 90, 196, madera);
    for (let q = x + 10; q < x + 90; q += 11) rect(q, y + 62, 2, 194, "#0000003a");
    rect(x + 44, y + 60, 3, 196, "#00000066");
    for (const q of [84, 150, 216]) rect(x + 2, y + q, 86, 4, "#00000030");
  };
  // Muro de adobe encalado: la mano de cal deja el revoque ondulado, y abajo la lluvia salpica barro. Se tiñe con el color de la casa.
  const cal = (y, zocalo) => {
    rect(0, y, 1024, 256, "#f3efe7");
    for (let k = 0; k < 260; k++) rect(rnd() * 1024, y + rnd() * 256, 20 + rnd() * 90, 3 + rnd() * 9, rnd() < 0.5 ? "#fbf8f20f" : "#d8cdb814");
    for (let k = 0; k < 5; k++) rect(0, y + 30 + k * 42 + rnd() * 8, 1024, 2, "#cbbda020");
    for (let k = 0; k < 60; k++) { // chorreado desde el borde de arriba
      const x = rnd() * 1024, h = 14 + rnd() * 70;
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, "#b4906c55"), gr.addColorStop(1, "#b4906c00");
      rect(x, y, 3 + rnd() * 12, h, gr);
    }
    for (let x = 0; x < 1024; x += 6) {
      const h = 34 + 20 * Math.sin(x * 0.021) + 12 * Math.sin(x * 0.067 + 2) + rnd() * 16,
        gr = g.createLinearGradient(0, y + 256, 0, y + 256 - h * 1.7);
      gr.addColorStop(0, "#a9825ecc"), gr.addColorStop(0.45, "#b9956e66"), gr.addColorStop(1, "#c4a27c00");
      rect(x, y + 256 - h * 1.7, 6, h * 1.7, gr);
    }
    if (zocalo) pirca(y + 226, y + 256);
  };
  // Ladrillo de campo: aparejo común, tonos parejos y desvaídos, junta de barro ancha; más oscuro abajo.
  const deCampo = (y) => {
    rect(0, y, 1024, 256, "#a58f79");
    const tonos = ["#94644e", "#9d6d54", "#8a5b48", "#a5755a", "#8f6350", "#9a7560"];
    for (let r = 0, yy = y; yy < y + 256; r++, yy += 5.5)
      for (let x = r % 2 ? -13 : 0; x < 1024; x += 26) rect(x + 1, yy + 1, 24, 3.6, tonos[Math.floor(rnd() * tonos.length)]);
    for (let k = 0; k < 40; k++) rect(rnd() * 1024, y + rnd() * 200, 20 + rnd() * 70, 10 + rnd() * 30, rnd() < 0.5 ? "#c9b89a1c" : "#4a352a1c");
  };
  const earth = (y0, y1) => {
    rect(0, y0, 1024, y1 - y0, "#b49572");
    for (let k = 0; k < 900; k++) rect(rnd() * 1024, y0 + rnd() * (y1 - y0), 3 + rnd() * 14, 2 + rnd() * 6, ["#a3845f", "#c2a682", "#9b7d5c", "#bb9d78"][k % 4]);
    // Hiladas de adobe sólo donde se cayó el revoque de barro: parejas en toda la pared parecían bloques de fábrica.
    for (let k = 0; k < 7; k++) {
      const cx = rnd() * 1024, cy = y0 + 30 + rnd() * (y1 - y0 - 60), rx = 50 + rnd() * 120, ry = 18 + rnd() * 45;
      for (let j = Math.ceil((cy - ry) / 11); j * 11 < cy + ry; j++) {
        const an = rx * Math.sqrt(Math.max(0, 1 - ((j * 11 - cy) / ry) ** 2)) * (0.7 + 0.5 * rnd());
        for (let x = Math.floor((cx - an) / 38) * 38 + (j % 2) * 19; x < cx + an; x += 38) rect(x + 1, j * 11, 36, 9.5, ["#a98a66", "#b39470", "#9e8060"][Math.floor(rnd() * 3)]), rect(x + 1, j * 11 + 9, 36, 1.5, "#8a6f5166");
      }
    }
    // Paja del barro y rajaduras finas.
    for (let k = 0; k < 260; k++) rect(rnd() * 1024, y0 + rnd() * (y1 - y0), 3 + rnd() * 8, 1, rnd() < 0.6 ? "#d3b88e66" : "#7d644866");
    for (let k = 0; k < 5; k++) for (let x = rnd() * 1024, y = y0 + rnd() * 90, q = 0; q < 22; q++) rect(x, y, 1.6, 5, "#6f583f88"), (x += (rnd() - 0.5) * 6), (y += 4.5);
  };
  // Revoque símil piedra con buñas horizontales (frente italianizante).
  const buñas = (y0, y1) => {
    rect(0, y0, 1024, y1 - y0, "#f2efe8");
    for (let y = y0 + 22; y < y1; y += 24) rect(0, y, 1024, 2, "#c9c3b8");
  };
  for (let i = 0; i < REGION_STRIPS; i++) {
    const y = i * 256;
    g.save();
    g.beginPath();
    g.rect(0, y, 1024, 256);
    g.clip();
    const F1 = FRONTS[1],
      F2 = FRONTS[2];
    if (i === 0 || i === 1 || i === 13) {
      stones(y, y + 256);
      if (i === 0) {
        doorAt(F1.door, y, "#5a3520");
        for (const [wx, wy, ww, wh] of F1.win) {
          windowAt(wx, y + wy, ww, wh, "#f1ede4", "#4a3222");
          rect(wx - 12, y + wy + wh + 7, ww + 24, 10, "#e8e2d4");
        }
      } else if (i === 1) for (const x of [180, 640]) windowAt(x, y + 60, 180, 120, "#f1ede4", "#4a3222");
    } else if (i === 2 || i === 3) {
      // Colonial: pared encalada, zócalo ocre, puertas-ventana altas con postigos de madera y
      // marco de molduras; la puerta de madera tallada. Arriba, puertas al balcón.
      rect(0, y, 1024, 256, "#f6f3ec");
      for (let k = 0; k < 120; k++) rect(rnd() * 1024, y + rnd() * 256, 10 + rnd() * 40, 3 + rnd() * 10, "#e9e3d6");
      rect(0, y + 222, 1024, 34, "#c0a37a");
      rect(0, y + 218, 1024, 4, "#9c8560");
      // Abertura colonial (tanda 4): vidrio repartido en paños por un marco de madera, con los
      // postigos de tablillas abiertos a los costados (angostos: no son la ventana). Antes eran
      // tablas marrones del ancho entero y en el piso alto se leían como puertas enormes (Salta).
      const colonialAt = (x, y0, w, h) => {
        const s = Math.round(w * 0.22),
          gw = w - 2 * s;
        rect(x - 12, y0 - 12, w + 24, h + 20, "#d9c9a8");
        rect(x - 3, y0 - 3, w + 6, h + 6, "#3d2a1c");
        for (const sx of [x, x + w - s]) {
          rect(sx, y0, s, h, "#5c3a22");
          for (let q = 6; q < h - 6; q += 9) rect(sx + 3, y0 + q, s - 6, 2, "#3f2716");
        }
        glass(x + s, y0, gw, h);
        rect(x + s + gw / 2 - 2, y0, 4, h, "#4a3222");
        for (let q = 1; q < 4; q++) rect(x + s, y0 + (h * q) / 4 - 2, gw, 4, "#4a3222");
      };
      if (i === 2) {
        doorAt(F2.door, y, "#4a2c18", false);
        rect(F2.door - 14, y + 40, 118, 14, "#d8c7a4");
        for (const [wx, wy, ww, wh] of F2.win) colonialAt(wx, y + wy, ww, wh);
      } else
        // Piso alto: balconeras de 1 m por 2,2 m con baranda de hierro forjado.
        for (const x of [150, 462, 774]) {
          colonialAt(x, y + 50, 100, 170);
          rect(x - 10, y + 176, 120, 4, "#26292a");
          for (let q = x - 8; q < x + 110; q += 8) rect(q, y + 176, 2, 44, "#26292a");
          rect(x - 10, y + 198, 120, 2, "#26292a");
        }
    } else if (i === 4 || i === 5) {
      earth(y, y + 256);
      // Zócalo de piedra colorada, como en casi todas las calles de Humahuaca y Tilcara.
      for (let yy = y + 206; yy < y + 256; yy += 17) for (let x = -rnd() * 30; x < 1024; ) {
        const w = 18 + rnd() * 34;
        rect(x, yy, w, 17, "#5d4636"), rect(x + 1.5, yy + 1.5, w - 3, 14, ["#9a6248", "#8a5842", "#a8765a", "#7f5b49", "#94705a"][Math.floor(rnd() * 5)]);
        x += w;
      }
      if (i === 4) {
        const R = FRONTS[6];
        portal(R.door, y, "#6b4a2e");
        for (const [wx, wy, ww, wh] of R.win) ventanita(wx, y + wy, ww, wh);
      }
    } else if (i === 23) {
      earth(y, y + 256);
      for (const x of [215, 700]) ventanita(x, y + 74, 100, 96);
    } else if (i >= 24 && i <= 26) {
      // Adobe encalado o pintado (Quebrada, Valles Calchaquíes).
      cal(y, i !== 25);
      if (i === 24) {
        const R = FRONTS[6];
        portal(R.door, y, "#5a3d26");
        for (const [wx, wy, ww, wh] of R.win) ventanita(wx, y + wy, ww, wh, "#4d3622");
      } else if (i === 25) for (const x of [215, 700]) ventanita(x, y + 74, 100, 96, "#4d3622");
    } else if (i >= 27 && i <= 29) {
      // Frente de ladrillo de campo sin revocar, del 1900: pilastras, dos impostas en relieve, puertas altas con arco rebajado.
      deCampo(y);
      if (i !== 29) {
        const relieve = (x, yy, w, h) => {
          rect(x, yy, w, h, "#ffffff16");
          rect(x, yy + h, w, 4, "#00000055");
        };
        relieve(0, y + 4, 1024, 12);
        relieve(0, y + 24, 1024, 6);
        for (const x of [0, 984]) rect(x, y, 40, 256, "#ffffff12"), rect(x ? x - 3 : 40, y, 3, 256, "#00000050");
        const arco = (x, yy, w) => {
          g.strokeStyle = "#7c4b39", (g.lineWidth = 15);
          g.beginPath(), g.moveTo(x - 10, yy + 2), g.quadraticCurveTo(x + w / 2, yy - 20, x + w + 10, yy + 2), g.stroke();
        };
        if (i === 27) {
          arco(F2.door, y + 52, 90), doorAt(F2.door, y, "#4c3a2c", false);
          for (const [wx, wy, ww, wh] of F2.win) {
            arco(wx, y + wy, ww);
            windowAt(wx, y + wy, ww, wh, "#54402f");
          }
          rect(0, y + 226, 1024, 30, "#7d776b"), rect(0, y + 224, 1024, 3, "#00000040");
        } else for (const x of [170, 640]) arco(x, y + 54, 130), windowAt(x, y + 54, 130, 160, "#54402f");
      }
    } else if (i >= 30) {
      // Casa galesa del Chubut: ladrillo rojo parejo, dinteles, esquinas y alféizares de piedra clara, marcos blancos, base de piedra.
      rect(0, y, 1024, 256, "#c4b5a4");
      const tonos = ["#9b4534", "#a34d3a", "#92402f", "#aa5540", "#9e4937"];
      for (let r = 0, yy = y; yy < y + 256; r++, yy += 6)
        for (let x = r % 2 ? -12 : 0; x < 1024; x += 24) rect(x + 0.7, yy + 0.7, 22.8, 5, tonos[Math.floor(rnd() * tonos.length)]);
      for (let q = 0, yy = y; yy < y + 256; q++, yy += 26) for (const l of [0, 1]) rect(l ? 1024 - (q % 2 ? 34 : 54) : 0, yy + 1, q % 2 ? 34 : 54, 24, "#ddd3bf");
      const marco = (x, yy, w, h) => {
        rect(x - 24, yy - 26, w + 48, 22, "#ddd3bf");
        rect(x + w / 2 - 12, yy - 32, 24, 28, "#e8dfcd");
        windowAt(x, yy, w, h, "#f3f0e8");
        rect(x - 16, yy + h + 7, w + 32, 11, "#ddd3bf");
      };
      if (i === 30) {
        rect(0, y + 230, 1024, 26, "#8f887a");
        rect(F1.door - 22, y + 26, 134, 22, "#ddd3bf");
        doorAt(F1.door, y, "#2f4a3c");
        for (const [wx, wy, ww, wh] of F1.win) marco(wx + 12, y + wy, ww - 24, wh);
      } else for (const x of [200, 680]) marco(x, y + 62, 140, 130);
    } else if (i >= 6 && i <= 8) {
      // Chapa acanalada (se tiñe con el color de la casa), marcos blancos, zócalo de hormigón.
      corrugated(y, y + 256);
      rect(0, y + 238, 1024, 18, "#9a9893");
      rect(0, y, 1024, 8, "#d8d8d4");
      if (i === 6) {
        rect(F1.door - 8, y + 46, 106, 210, "#f4f4f2");
        rect(F1.door, y + 54, 90, 202, "#7d6a58");
        glass(F1.door + 18, y + 70, 54, 70);
        for (const [wx, wy, ww, wh] of F1.win) windowAt(wx, y + wy, ww, wh, "#f4f4f2");
      } else if (i === 7) for (const x of [190, 650]) windowAt(x, y + 60, 170, 120, "#f4f4f2");
    } else if (i >= 9 && i <= 10 || i === 14) {
      // Madera alpina: tablas o troncos horizontales sobre un zócalo de piedra.
      planks(y, y + 256, ["#8a6242", "#93694a", "#7f5a3c", "#9a7150"]);
      stones(y + 196, y + 256);
      if (i === 9) {
        doorAt(F1.door, y, "#4a2f1e");
        for (const [wx, wy, ww, wh] of F1.win) windowAt(wx, y + wy, ww, wh, "#3e2a1c", "#6b2f26");
      } else if (i === 10) for (const x of [190, 650]) windowAt(x, y + 60, 170, 110, "#3e2a1c", "#6b2f26");
    } else if (i === 15 || i === 16) {
      // Chalet marplatense mixto (tanda 4): revoque blanco con la piedra en el zócalo, los esquineros
      // trabados y el marco de las ventanas, que es como se ve la mayoría (no todo de piedra).
      rect(0, y, 1024, 256, "#f3efe6");
      for (let k = 0; k < 160; k++) rect(rnd() * 1024, y + rnd() * 256, 8 + rnd() * 30, 3 + rnd() * 8, "#e7e1d4");
      // Piedra sólo dentro del recuadro (stones() arranca un poco a la izquierda de x0).
      const stonesIn = (x0, y0, x1, y1) => {
        g.save();
        g.beginPath();
        g.rect(x0, y0, x1 - x0, y1 - y0);
        g.clip();
        stones(y0, y1, x0, x1);
        g.restore();
      };
      stonesIn(0, y + 200, 1024, y + 256);
      for (let q = 0, yy = y; yy < y + 200; q++, yy += 34) {
        const wq = q % 2 ? 70 : 46;
        stonesIn(0, yy, wq, Math.min(yy + 34, y + 200));
        stonesIn(1024 - wq, yy, 1024, Math.min(yy + 34, y + 200));
      }
      const framed = (wx, wy, ww, wh) => {
        stonesIn(wx - 26, wy - 22, wx + ww + 26, wy + wh + 22);
        windowAt(wx, wy, ww, wh, "#f1ede4", "#4a3222");
      };
      if (i === 15) {
        stonesIn(F1.door - 24, y + 34, F1.door + 114, y + 256);
        doorAt(F1.door, y, "#5a3520");
        for (const [wx, wy, ww, wh] of F1.win) framed(wx, y + wy, ww, wh);
      } else for (const x of [200, 650]) framed(x, y + 60, 170, 120);
    } else if (i >= 20) {
      // Tabla vertical pintada con tapajuntas (Misiones, Tierra del Fuego): se tiñe con el color de la casa;
      // esquineros y marcos blancos, zócalo de hormigón o de tabla oscura.
      rect(0, y, 1024, 256, "#e6e5e0");
      for (let x = 0; x < 1024; x += 18) {
        rect(x, y, 18, 256, ["#e9e8e3", "#dfded8", "#f1f0ec", "#e2e0d8"][Math.floor(rnd() * 4)]);
        rect(x, y, 2, 256, "#a9a69d");
        rect(x + 2, y, 4, 256, "#ffffff");
        rect(x + 6, y, 1.5, 256, "#b5b2a9");
        for (let k = 0; k < 3; k++) rect(x + 8 + rnd() * 8, y + rnd() * 200, 1, 20 + rnd() * 50, "#0000001c");
      }
      rect(0, y + 234, 1024, 22, "#8d8a83");
      for (const x of [0, 1006]) rect(x, y, 18, 234, "#ffffff");
      if (i === 20) {
        rect(F1.door - 12, y + 42, 114, 214, "#ffffff");
        rect(F1.door, y + 54, 90, 202, "#6e4a32");
        rect(F1.door + 10, y + 150, 70, 90, "#00000028");
        glass(F1.door + 16, y + 68, 58, 66);
        for (const [wx, wy, ww, wh] of F1.win) windowAt(wx, y + wy, ww, wh, "#ffffff");
      } else if (i === 21) for (const x of [190, 650]) windowAt(x, y + 60, 170, 120, "#ffffff");
    } else if (i >= 17) {
      // Ladrillo visto (tanda 5): aparejo común de 25 × 5,5 cm con junta clara, ladrillos de tonos
      // apenas distintos, dintel de hormigón sobre las aberturas y marcos blancos.
      rect(0, y, 1024, 256, "#cfc6b8");
      const tones = ["#a85a40", "#b4654a", "#9c5038", "#ae5e3f", "#a2563c", "#b86c4e"];
      // Hilada de 6 px (8 cm con el piso de 3,4 m en 256 px) y ladrillo de 24 px (26 cm con la pared
      // de 11 m en 1024): con 8 × 46 px parecían bloques de medio metro.
      for (let r = 0, yy = y; yy < y + 256; r++, yy += 6)
        for (let x = r % 2 ? -12 : 0; x < 1024; x += 24) rect(x + 1, yy + 1, 22, 4.5, tones[Math.floor(rnd() * tones.length)]);
      const lintel = (wx, wy, ww) => rect(wx - 14, wy - 22, ww + 28, 14, "#c9c4ba");
      if (i === 17) {
        lintel(F1.door, y + 54, 90);
        doorAt(F1.door, y, "#4a2f1e");
        for (const [wx, wy, ww, wh] of F1.win) {
          lintel(wx, y + wy, ww);
          windowAt(wx, y + wy, ww, wh, "#f1ede4");
          rect(wx - 12, y + wy + wh + 7, ww + 24, 10, "#c9c4ba");
        }
      } else if (i === 18)
        for (const x of [200, 650]) {
          lintel(x, y + 60, 170);
          windowAt(x, y + 60, 170, 120, "#f1ede4");
        }
    } else if (i === 11 || i === 12) {
      // Italianizante: buñas, pilastras en las puntas, ventanas altas con molduras y frontón,
      // zócalo y, arriba, el friso de la cornisa (la cornisa saliente la pone la pieza).
      buñas(y, y + 256);
      rect(0, y, 1024, 26, "#e4ded3");
      rect(0, y + 26, 1024, 6, "#c5bdb0");
      for (const x of [0, 990]) {
        rect(x, y, 34, 256, "#e8e3da");
        rect(x + 4, y, 3, 256, "#cfc8bc");
      }
      if (i === 11) {
        rect(0, y + 214, 1024, 42, "#cbc3b5");
        doorAt(F2.door, y, "#4a3020");
        rect(F2.door - 18, y + 36, 126, 18, "#ddd6ca");
        for (const [wx, wy, ww, wh] of F2.win) {
          rect(wx - 16, y + wy - 16, ww + 32, wh + 30, "#ddd6ca");
          rect(wx - 6, y + wy - 6, ww + 12, wh + 12, "#b9b0a2");
          glass(wx, y + wy, ww, wh);
          rect(wx + ww / 2 - 3, y + wy, 6, wh, "#e9e4da");
          // Frontón triangular sobre la ventana.
          g.fillStyle = "#e6e0d5";
          g.beginPath();
          g.moveTo(wx - 22, y + wy - 16);
          g.lineTo(wx + ww / 2, y + wy - 38);
          g.lineTo(wx + ww + 22, y + wy - 16);
          g.closePath();
          g.fill();
        }
      } else
        for (const x of [110, 440, 770]) {
          rect(x - 16, y + 44, 172, 200, "#ddd6ca");
          glass(x, y + 58, 140, 160);
          rect(x + 67, y + 58, 6, 160, "#e9e4da");
          rect(x - 22, y + 44, 184, 12, "#e6e0d5");
          // Balconcito de hierro.
          rect(x - 20, y + 196, 180, 4, "#2a2d2e");
          for (let q = x - 18; q < x + 158; q += 9) rect(q, y + 196, 2, 48, "#2a2d2e");
        }
    }
    // Sombra arriba y abajo (como el atlas de suburb.js) y grano.
    const shade = g.createLinearGradient(0, y, 0, y + 256);
    shade.addColorStop(0, "#1a151188");
    shade.addColorStop(0.12, "#241b1600");
    shade.addColorStop(0.94, "#3c302400");
    shade.addColorStop(1, "#211e1c99");
    rect(0, y, 1024, 256, shade);
    g.restore();
  }
  if (ultra) return ultra.texturas(c);
  const img = g.getImageData(0, 0, c.width, c.height);
  for (let k = 0; k < img.data.length; k += 4) {
    const v = (rnd() - 0.5) * 16;
    for (let q = 0; q < 3; q++) img.data[k + q] += v;
  }
  g.putImageData(img, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = T.RepeatWrapping;
  return rec.marcar(g, tex);
}
let material;
// El material de las paredes regionales; se arma la primera vez que una celda lo usa.
export function regionalWalls() {
  if (!material) {
    material = weathered(new T.MeshLambertMaterial({ userData: { huecos: () => regionalAtlas(new Anotador(1024, 256 * REGION_STRIPS)) }, map: regionalAtlas(), vertexColors: true, side: T.DoubleSide }));
    material.userData.regional = true;
  }
  return material;
}

// ---------------------------------------------------------------------------------------------
// Techos de teja (tanda 7). Antes eran caras lisas del color medido en la ortofoto, que con el sol
// de la foto sale naranja vivo (Los Troncos). Ahora:
// - `tejaColor` lleva el color a terracota apagada (pardo rojizo), con variación entre casas;
// - `tejado(material)` dibuja las tejas en el sombreador de las caras inclinadas de ese color: canales
//   de 25 cm a lo largo de la pendiente, hiladas de 33 cm con el labio claro y su sombra abajo, tono
//   distinto por teja, musgo y mugre, y el relieve en la normal (responde al sol). Sin textura, sin
//   mallas ni draw calls nuevos: un barrio de teja tiene miles de faldones y el presupuesto de draw
//   calls ya está justo (README, "Rendimiento").
// Lo que marca una teja es el color: rojizo (r > 1,25 g, r > 1,45 b en sRGB) y saturación HSV de
// hasta 0,64. `tejaColor` deja la saturación HSL en 0,46 como mucho (HSV 0,63); la chapa roja de la
// Patagonia (0x9c3a2e, HSV 0,70) y la de Bariloche (0x6b2f26, 0,645) quedan afuera.
const _hsl = {};
// ¿Es de teja un techo de este color (T.Color lineal)? En la Patagonia y la cordillera el techo rojo es
// de chapa pintada.
export function isTeja(color, style) {
  if (style === "patagonia" || style === "andino" || style === "fueguino" || style === "gales") return false;
  const c = color.clone().convertLinearToSRGB();
  return c.r > 0.16 && c.r > c.g * 1.25 && c.r > c.b * 1.45;
}
// Terracota apagada a partir del color medido o elegido (T.Color lineal); seed: variación por casa.
export function tejaColor(color, seed) {
  color.getHSL(_hsl, T.SRGBColorSpace);
  const j = ((seed >>> 3) % 9) / 8 - 0.5;
  const hue = Math.min(0.065, Math.max(0.015, _hsl.h > 0.5 ? 0.015 : _hsl.h)) + j * 0.012,
    s = Math.min(0.46, Math.max(0.28, _hsl.s * 0.7)),
    l = Math.min(0.46, Math.max(0.24, _hsl.l)) + j * 0.03;
  return new T.Color().setHSL(hue, s, l, T.SRGBColorSpace);
}

// Chapa acanalada (techos.js): `chapaColor` marca el color con +4 en el verde (son floats); el vértice saca la
// marca y el fragmento dibuja la onda, las hojas de un metro con su solape y el óxido que baja.
export function chapaColor(color, seed) {
  // La pintura de chapa se lava con el sol: el rojo oscuro de la cordillera (0x6b2f26) salía bermellón puro al mediodía (El Bolsón, Esquel).
  const c = apagar(color.clone(), 0.27).multiplyScalar(0.92 + (((seed >>> 4) % 9) / 8) * 0.16);
  c.g += 4;
  return c;
}
const tejaVertex = `
chapaK = 0.;
#ifdef USE_COLOR
chapaK = floor(vColor.g * .25 + .001); // 1: chapa; de 2 en adelante, losa y su rumbo (azoteas.js)
vColor.g -= 4. * chapaK;
#endif
tejaPos = (modelMatrix * vec4(transformed, 1.)).xyz;
tejaN = normalize(mat3(modelMatrix) * objectNormal);
#include <fog_vertex>`;
const tejaFragment = `
#include <normal_fragment_maps>
#ifdef USE_COLOR
// Un techo blanco medido por el satélite no es papel: tiene tierra y refleja un tercio (con la mitad seguía saliendo quemado). Al sol, media manzana de Rosario era un blanco quemado.
if (chapaK > .5) diffuseColor.rgb *= min(1., .3 / max(max(diffuseColor.r, diffuseColor.g), max(diffuseColor.b, .001)));
if (chapaK > 1.5 && abs(tejaN.y) > .7) {${LOSA_GLSL}
} else if (chapaK > .5 && chapaK < 1.5) {
  vec3 tn = normalize(tejaN);
  tn *= tn.y < 0. ? -1. : 1.;
  vec2 down = normalize(tn.xz + 1e-5), along = vec2(-down.y, down.x);
  float u = dot(tejaPos.xz, along), v = -dot(tejaPos.xz, down) / max(tn.y, .2);
  float dist = length(cameraPosition - tejaPos), near = 1. - smoothstep(22., 75., dist);
  // Mirada rasante: con menos de cuatro píxeles por onda (13 cm) hacía aguas en vez de chapa.
  near *= 1. - smoothstep(.03, .06, dist * .0013 / max(.05, abs(dot(tn, cameraPosition - tejaPos)) / dist));
  // Hojas de 1 m por 3 m: cada una con su brillo; el solape, una línea oscura.
  vec2 hoja = floor(vec2(u, v / 3.));
  float h1 = fract(sin(dot(hoja, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(sin(dot(floor(vec2(u * 2.3, 1.)), vec2(39.346, 11.135))) * 24634.63);
  float onda = sin(u * 48.33), corte = smoothstep(.97, 1., fract(v / 3.)) * .3;
  vec3 oxido = vec3(.33, .17, .09);
  // Cuánto se oxida: la edad del techo (desgaste.js) y el clima. Lejos queda el promedio: las franjas de 43 cm titilaban.
  float edad = .28, sal = .5;
  #ifdef WALL_USO
  if (wallUso.x >= 0.) edad = wallUso.x;
  sal = wallClima.w;
  #endif
  float oxida = clamp(edad * (.35 + 1.1 * sal), 0., 1.), lejosO = smoothstep(45., 130., dist);
  float franja = smoothstep(1. - .8 * oxida, 1.15 - .5 * oxida, h2) * smoothstep(.15, 1., fract(v / 3. + h1));
  float gasto = mix(franja, .3 * oxida, lejosO) * (.35 + .5 * oxida);
  // Hojas enteras ya picadas en los techos más viejos.
  // Con medio tono: a 0,4-0,7 el techo de un galpón era un damero de chapas naranjas.
  gasto = max(gasto, step(h1, .4 * oxida - .12) * (.16 + .24 * fract(h1 * 31.)));
  // Sobre pintura oscura el óxido es oscuro: a .5 de base, los techos verdes y negros de Esquel eran un camuflaje naranja.
  diffuseColor.rgb = mix(diffuseColor.rgb, oxido * (.1 + dot(diffuseColor.rgb, vec3(1.))), gasto);
  diffuseColor.rgb *= (.88 + .2 * h1) * (1. + near * (.16 * onda - corte));
  normal = normalize(normal + normalize(mat3(viewMatrix) * vec3(along.x, 0., along.y)) * cos(u * 48.33) * .4 * near);
} else {
  vec3 tn = normalize(tejaN);
  tn *= tn.y < 0. ? -1. : 1.;
  vec3 tc = pow(max(vColor.rgb, vec3(0.)), vec3(1. / 2.2));
  float tmx = max(tc.r, max(tc.g, tc.b)), tmn = min(tc.r, min(tc.g, tc.b));
  float isTeja = step(.16, tc.r) * step(tc.g * 1.25, tc.r) * step(tc.b * 1.45, tc.r) * step((tmx - tmn) / max(tmx, 1e-3), .64)
    * step(.45, tn.y) * step(tn.y, .985);
  if (isTeja > 0.) {
    // Abajo de la pendiente (horizontal) y a lo largo del alero; v: metros sobre la pendiente.
    vec2 down = normalize(tn.xz + 1e-5);
    vec2 along = vec2(-down.y, down.x);
    float u = dot(tejaPos.xz, along) / .25;
    float v = -dot(tejaPos.xz, down) / tn.y / .33;
    vec2 id = floor(vec2(u, v));
    float fu = fract(u), fv = fract(v);
    float hsh = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
    float hsh2 = fract(hsh * 37.17);
    float dist = length(cameraPosition - tejaPos);
    float near = 1. - smoothstep(35., 110., dist);
    // Teja curva: oscura en los canales, luz un poco a un lado del lomo.
    float across = .62 + .5 * sin(3.1416 * fu) - .12 * cos(3.1416 * fu);
    // Labio claro abajo de cada teja y la sombra que deja sobre la de abajo.
    float lip = 1. + .16 * (1. - smoothstep(.0, .07, fv)) - .3 * smoothstep(.82, 1., fv);
    vec3 tone = hsh < .55 ? vec3(1.) : hsh < .72 ? vec3(1.06, .97, .93) : hsh < .86 ? vec3(.92, .89, .87) : hsh < .93 ? vec3(.78, .76, .74) : vec3(1.08, 1.05, 1.);
    // Musgo y mugre cerca del labio, más en las hiladas bajas de cada tramo.
    float moss = step(.8, hsh2) * (1. - smoothstep(.0, .45, fv));
    tone = mix(tone, vec3(.82, .9, .62), moss * .75);
    vec3 near3 = tone * across * lip;
    // Lejos el dibujo se promedia (0,86) y queda la variación grande, de unos 2 m.
    float big = fract(sin(dot(floor(vec2(u / 8., v / 6.)), vec2(39.3468, 11.135))) * 24634.6345);
    diffuseColor.rgb *= mix(vec3(.86), near3, near) * (.93 + .14 * big);
    // Relieve: la normal sigue el lomo de la teja y el escalón del labio.
    vec3 alongV = normalize(mat3(viewMatrix) * vec3(along.x, 0., along.y));
    vec3 upV = normalize(mat3(viewMatrix) * normalize(vec3(-down.x * tn.y, length(tn.xz), -down.y * tn.y)));
    float du = -.55 * cos(3.1416 * fu), dv = .35 * (1. - smoothstep(.0, .1, fv)) - .25 * smoothstep(.85, 1., fv);
    normal = normalize(normal + (alongV * du + upV * dv) * near);
  }
}
#endif`;
/**
 * Tejas dibujadas en el sombreador de un material Lambert con color por vértice (el `solid` de
 * suburb.js): sólo en las caras inclinadas de color de teja (ver arriba). Se encadena con lo que ya
 * tenga el material (weathered de walls.js).
 */
export function tejado(material) {
  if (material.userData.tejado) return material;
  material.userData.tejado = true;
  const prev = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    if (prev) prev.call(material, shader, renderer);
    shader.vertexShader = "varying vec3 tejaPos; varying vec3 tejaN; varying float chapaK;\n" + shader.vertexShader.replace("#include <fog_vertex>", tejaVertex);
    shader.fragmentShader = "varying vec3 tejaPos; varying vec3 tejaN; varying float chapaK;\n" + shader.fragmentShader.replace("#include <normal_fragment_maps>", tejaFragment);
  };
  material.customProgramCacheKey = () => prevKey.call(material) + "|tejas-chapa-losa";
  material.needsUpdate = true;
  return material;
}

// Pared de una casa con material regional (look de regional.js `lookFor`): la dibuja en `local` (un
// Chunk de REGION_STRIPS franjas con el material de regionalWalls) y devuelve true; false si la casa
// no lleva material regional o esa pared no tiene franja (sigue con el atlas de siempre).
export function regionalWall(local, look, corners, color, level, front, repeat, mirror, seed) {
  const m = look?.material && MATERIALES[look.material];
  if (!m) return false;
  const strip = !front ? m.side : level ? m.upper : m.front;
  if (strip == null) return false;
  local.add(corners, m.tint ? color : (look.tint ?? naturalTint(seed)), strip, repeat, mirror);
  return true;
}

// Aristas de choque de una columna (formato de cell.edges de suburb.js: segmento + recuadro).
function postEdges(edges, x, z, r) {
  for (const [a, b, c, d] of [
    [x - r, z, x + r, z],
    [x, z - r, x, z + r],
  ])
    edges.push([a, b, c, d, Math.min(a, c) - 1.1, Math.max(a, c) + 1.1, Math.min(b, d) - 1.1, Math.max(b, d) + 1.1]);
}

/**
 * Piezas regionales de una pared que da a la calle. w: { a, b, c, d, len, ox, oz, y, h, floors, top,
 * pitch, color, seed, storefront }; state: un objeto por casa (una galería y un balcón por casa).
 * overlaps(x, z, r) es el de Neighborhood: la galería sólo va si queda la vereda libre adelante (casa
 * retirada); la recova de un local, si no pisa la calzada.
 */
export function regionalPieces(chunk, edges, overlaps, look, w, state) {
  if (!look || w.len < 3) return;
  const add = (p, c) => chunk.add(p, c);
  const { a, b, c, d, len, ox, oz, y, h, floors, top, pitch, color, seed } = w;
  const mx = (a + c) / 2,
    mz = (b + d) / 2;
  const free = (D) => !overlaps(mx + ox * D, mz + oz * D, 0.5);
  if (look.farol && !state.farol && len > 3.5) {
    state.farol = true;
    farol(add, a, b, c, d, len, ox, oz, (w.foot?.[0] ?? y) + 2.75, seed);
  }
  if (look.galeria && look.parral && floors === 1 && !w.storefront && !state.gal && len > 4 && free(5.2)) {
    state.gal = true;
    for (const [px, pz] of parral(add, a, b, c, d, len, ox, oz, y, seed)) postEdges(edges, px, pz, 0.07);
  } else if (look.galeria && floors === 1 && !w.storefront && !state.gal && len > 4 && free(5.2)) {
    state.gal = true;
    for (const [px, pz] of galeria(add, a, b, c, d, len, ox, oz, y, Math.min(2.75, h - 0.2), 2.2, seed)) postEdges(edges, px, pz, 0.1);
  } else if (look.recova && w.storefront && !state.gal && free(3.2)) {
    state.gal = true;
    for (const [px, pz] of galeria(add, a, b, c, d, len, ox, oz, y, Math.min(3.6, h / floors - 0.15), 2.5, seed, "recova"))
      postEdges(edges, px, pz, 0.22);
  }
  if (look.balcon && floors === 2 && !state.bal && len > 4) {
    state.bal = true;
    balcon(add, a, b, c, d, len, ox, oz, y + h / 2, seed);
  }
  const house = w.house;
  if (house && !state.init) {
    state.init = true;
    house.zaguan = false;
    house.molduras = null;
  }
  // Casa chorizo con zaguán (tanda 7): puerta alta oscura con banderola, portal, zócalo y rejas
  // salientes, en la malla de la celda (se ven de lejos). No en la colonial ni en la de adobe, que
  // pintan su propia puerta.
  if (
    house?.frontStrip === 2 && !w.storefront && !pitch && floors <= 2 && !state.zag && len >= 4.5 && len <= 32 &&
    (!look.material || look.material === "italiano")
  ) {
    state.zag = house.zaguan = true;
    zaguan(add, w);
  }
  // Molduras del frente de losa (tanda 7, Echesortu): pilastras, imposta y zócalo en la celda; los
  // marcos de las ventanas de arriba, de cerca (house.molduras, los arma suburb.js con el relieve).
  const mold = look.molduras && !pitch && floors <= 3 && len >= 4;
  if (mold) {
    molduras(add, w, !state.zag && !w.storefront);
    const upper = look.material === "italiano" ? "italiano" : !look.material ? "revoque" : null;
    if (house && floors > 1 && upper && len <= 32) (house.molduras ||= []).push({ a, b, c, d, len, ox, oz, y, h, floors, mirror: w.mirror, upper });
  }
  if ((look.cornisa || mold) && !pitch && floors <= 3) cornisa(add, a, b, c, d, len, ox, oz, top + 0.85, color);
}

// Punto sobre la franja de la pared, como frontage.js: u en px del módulo de 1024 (espejado como la
// textura), t en px del piso `level` (0 arriba, 256 abajo) y `out` metros hacia afuera.
function franja(w, j, copies, level) {
  // Planta baja sobre una vereda en pendiente (w.foot, `pisadas` de cuadra.js): el tramo arranca en su suelo.
  const { a, b, c, d, ox, oz, y, h, floors, mirror } = w,
    base = (!level && w.foot?.length === copies && w.foot[j]) || y + (h / floors) * level,
    arriba = y + (h / floors) * (level + 1),
    H = (level ? arriba : techoPB(base, arriba, h / floors)) - base;
  return (u, t, out) => {
    const f = (j + (mirror ? 1024 - u : u) / 1024) / copies;
    return [a + (c - a) * f + ox * out, base + H * (1 - t / 256), b + (d - b) * f + oz * out];
  };
}
// Caja en coordenadas de la franja (t0 arriba, t1 abajo; o0..o1 hacia afuera), sólo con las caras
// pedidas: f frente, t arriba, b abajo, l y r los costados.
function cajaF(add, P, u0, u1, t0, t1, o0, o1, col, faces = "ftblr") {
  if (faces.includes("f")) add([P(u0, t1, o1), P(u1, t1, o1), P(u1, t0, o1), P(u0, t0, o1)], col);
  if (faces.includes("t")) add([P(u0, t0, o0), P(u0, t0, o1), P(u1, t0, o1), P(u1, t0, o0)], col);
  if (faces.includes("b")) add([P(u0, t1, o0), P(u1, t1, o0), P(u1, t1, o1), P(u0, t1, o1)], col);
  if (faces.includes("l")) add([P(u0, t1, o0), P(u0, t1, o1), P(u0, t0, o1), P(u0, t0, o0)], col);
  if (faces.includes("r")) add([P(u1, t1, o1), P(u1, t1, o0), P(u1, t0, o0), P(u1, t0, o1)], col);
}
const plano = (add, P, u0, u1, t0, t1, out, col) => add([P(u0, t1, out), P(u1, t1, out), P(u1, t0, out), P(u0, t0, out)], col);
const MOLDURA = 0xd9d1c3,
  HIERRO = 0x1f2122,
  ZOCALO = 0x77716a;

/**
 * Zaguán de la casa chorizo (franja 2 de frentes.js, o la italianizante): puerta de dos hojas de casi
 * todo el piso, oscura, con banderola vidriada y su travesaño; portal de jambas y dintel salientes;
 * zócalo símil piedra de 0,85 m; rejas que salen 24 cm sobre las dos puertas-ventana. Unas 55 caras
 * por módulo de 11 m. De lejos lo que se lee es el rectángulo alto oscuro en el marco claro.
 */
function zaguan(add, w) {
  const copies = Math.max(1, Math.round(w.len / 11)),
    H = w.h / w.floors,
    F = FRONTS[2],
    D = F.door,
    zt = 256 - Math.min(80, (0.85 / H) * 256);
  for (let j = 0; j < copies; j++) {
    const P = franja(w, j, copies, 0);
    cajaF(add, P, 0, D - 24, zt, 256, 0, 0.035, ZOCALO, "ft");
    cajaF(add, P, D + 114, 1024, zt, 256, 0, 0.035, ZOCALO, "ft");
    cajaF(add, P, D - 24, D - 6, 10, 256, 0, 0.09, MOLDURA, "flr");
    cajaF(add, P, D + 96, D + 114, 10, 256, 0, 0.09, MOLDURA, "flr");
    cajaF(add, P, D - 34, D + 124, -4, 12, 0, 0.17, MOLDURA, "ftb");
    plano(add, P, D - 6, D + 96, 12, 256, 0.02, 0x2b1d14);
    plano(add, P, D - 2, D + 92, 16, 60, 0.026, 0x3e4b52);
    plano(add, P, D - 6, D + 96, 60, 67, 0.03, 0x22170f);
    for (const q of [D + 28, D + 58]) plano(add, P, q, q + 3, 16, 60, 0.03, HIERRO);
    plano(add, P, D + 44, D + 46, 67, 256, 0.026, 0x140e0a);
    for (const [wx, wy, ww, wh] of F.win.slice(0, 2)) {
      const u0 = wx - 10,
        u1 = wx + ww + 10;
      cajaF(add, P, u0, u1, wy + wh, wy + wh + 7, 0, 0.24, HIERRO, "ftb");
      cajaF(add, P, u0, u1, wy - 7, wy, 0, 0.24, HIERRO, "ftb");
      const n = Math.round((u1 - u0) / 20);
      for (let i = 0; i <= n; i++) {
        const u = u0 + ((u1 - u0) * i) / n;
        plano(add, P, u - 1.5, u + 1.5, wy, wy + wh, 0.235, HIERRO);
      }
      plano(add, P, u0, u1, wy + wh * 0.5 - 1.5, wy + wh * 0.5 + 1.5, 0.238, HIERRO);
      // Costados de la reja: un barrote arriba y otro abajo de cada lado, hacia la pared.
      for (const u of [u0, u1])
        for (const t of [wy + 4, wy + wh - 4]) add([P(u, t + 1.5, 0), P(u, t + 1.5, 0.24), P(u, t - 1.5, 0.24), P(u, t - 1.5, 0)], HIERRO);
    }
  }
}

/**
 * Molduras de un frente de losa (italianizante o de revoque): pilastras de 40 cm en las puntas,
 * imposta entre los pisos y, si `zocalo`, zócalo de 0,85 m. La cornisa la pone regionalPieces.
 */
function molduras(add, w, zocalo) {
  const { a, b, c, d, len, ox, oz, y, h, floors, top, color } = w;
  const P = (f, o, yy) => [a + (c - a) * f + ox * o, yy, b + (d - b) * f + oz * o];
  const p = Math.min(0.4, len * 0.06) / len,
    foot = w.foot || [y];
  for (const [f0, f1] of [
    [0, p],
    [1 - p, 1],
  ]) {
    const fi = f0 ? f0 : f1,
      lo = f0 ? foot[foot.length - 1] : foot[0];
    add([P(f0, 0.07, lo), P(f1, 0.07, lo), P(f1, 0.07, top), P(f0, 0.07, top)], color);
    add([P(fi, 0, lo), P(fi, 0.07, lo), P(fi, 0.07, top), P(fi, 0, top)], color);
  }
  for (let k = 1; k < floors; k++) {
    const yy = y + (h * k) / floors;
    add([P(0, 0.1, yy - 0.18), P(1, 0.1, yy - 0.18), P(1, 0.1, yy), P(0, 0.1, yy)], MOLDURA);
    add([P(0, 0, yy - 0.18), P(1, 0, yy - 0.18), P(1, 0.1, yy - 0.18), P(0, 0.1, yy - 0.18)], MOLDURA);
    add([P(0, 0, yy), P(0, 0.1, yy), P(1, 0.1, yy), P(1, 0, yy)], MOLDURA);
  }
  if (zocalo)
    for (const [j, lo] of foot.entries()) {
      const f0 = j / foot.length,
        f1 = (j + 1) / foot.length;
      add([P(f0, 0.035, lo), P(f1, 0.035, lo), P(f1, 0.035, lo + 0.85), P(f0, 0.035, lo + 0.85)], ZOCALO);
      add([P(f0, 0, lo + 0.85), P(f0, 0.035, lo + 0.85), P(f1, 0.035, lo + 0.85), P(f1, 0, lo + 0.85)], ZOCALO);
    }
}

// Ventanas de los pisos altos en cada franja (px del módulo de 1024 × 256): la italianizante
// (regional, franja 12) y la de siempre (suburb.js, franja 6).
const VENTANAS_ALTAS = {
  italiano: [
    [110, 58, 140, 160],
    [440, 58, 140, 160],
    [770, 58, 140, 160],
  ],
  revoque: [
    [70, 57, 142, 122],
    [323, 57, 142, 122],
    [580, 57, 142, 122],
    [819, 57, 142, 122],
  ],
};
/**
 * Marcos en relieve de las ventanas de los pisos altos (de cerca: suburb.js lo llama con el relieve
 * de los frentes, a menos de 168 m): guardapolvo con su sombra arriba, alféizar abajo y jambas.
 * m: lo que regionalPieces guardó en house.molduras. add: Chunk.add.
 */
export function moldurasCerca(add, m) {
  const copies = Math.max(1, Math.round(m.len / 11));
  for (let level = 1; level < m.floors; level++)
    for (let j = 0; j < copies; j++) {
      const P = franja(m, j, copies, level);
      for (const [wx, wy, ww, wh] of VENTANAS_ALTAS[m.upper]) {
        cajaF(add, P, wx - 22, wx + ww + 22, wy - 26, wy - 10, 0, 0.15, MOLDURA, "ftb");
        cajaF(add, P, wx - 14, wx + ww + 14, wy + wh + 3, wy + wh + 13, 0, 0.12, MOLDURA, "ftb");
        plano(add, P, wx - 16, wx - 4, wy - 10, wy + wh + 3, 0.045, MOLDURA);
        plano(add, P, wx + ww + 4, wx + ww + 16, wy - 10, wy + wh + 3, 0.045, MOLDURA);
      }
    }
}

// ---------------------------------------------------------------------------------------------
// Piezas. Todas reciben la pared (a, b) → (c, d) de largo len, la normal hacia afuera (ox, oz) y la
// altura del piso y.

// Caja entre dos puntos de la pared (f0..f1 a lo largo), de `o0` a `o1` hacia afuera y de y0 a y1.
function slab(add, a, b, c, d, f0, f1, o0, o1, y0, y1, ox, oz, color, top = color) {
  const P = (f, o, yy) => [a + (c - a) * f + ox * o, yy, b + (d - b) * f + oz * o];
  add([P(f0, o1, y0), P(f1, o1, y0), P(f1, o1, y1), P(f0, o1, y1)], color);
  add([P(f0, o0, y1), P(f0, o1, y1), P(f1, o1, y1), P(f1, o0, y1)], top);
  add([P(f0, o0, y0), P(f1, o0, y0), P(f1, o1, y0), P(f0, o1, y0)], color);
  add([P(f0, o0, y0), P(f0, o1, y0), P(f0, o1, y1), P(f0, o0, y1)], color);
  add([P(f1, o1, y0), P(f1, o0, y0), P(f1, o0, y1), P(f1, o1, y1)], color);
}
// Columna cuadrada de lado 2r en (x, z), de y0 a y1.
function post(add, x, z, r, y0, y1, color, ux = 1, uz = 0) {
  const vx = -uz,
    vz = ux;
  const C = (p, q, yy) => [x + (ux * p + vx * q) * r, yy, z + (uz * p + vz * q) * r];
  const sq = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (let k = 0; k < 4; k++) {
    const [p0, q0] = sq[k],
      [p1, q1] = sq[(k + 1) % 4];
    add([C(p0, q0, y0), C(p1, q1, y0), C(p1, q1, y1), C(p0, q0, y1)], color);
  }
  add(sq.map(([p, q]) => C(p, q, y1)), color);
}

/**
 * Galería con columnas (casa de pueblo pampeano, NEA, litoral) o recova (local del NEA): techo
 * liviano o losa que sale `depth` m de la pared a la altura `H`, con columnas cada ~2,8 m en el
 * borde y una viga. Devuelve las columnas [[x, z]] para los choques.
 */
export function galeria(add, a, b, c, d, len, ox, oz, y, H, depth, seed, kind = "galeria") {
  const out = [];
  const recova = kind === "recova";
  const n = Math.max(2, Math.round(len / (recova ? 3.6 : 2.8)) + 1);
  const ux = (c - a) / len,
    uz = (d - b) / len;
  const colCol = recova ? 0xe9e2d4 : [0xf1ede4, 0x2f3335, 0xe6dccb, 0x6e4b33][seed % 4];
  const roof = recova ? 0xd8d0c2 : [0x8e9295, 0x8f4a36, 0x9a9790][(seed >> 2) % 3];
  const beam = recova ? 0xe2dacb : colCol;
  const r = recova ? 0.22 : 0.1;
  // Techo: chapa o teja apenas inclinada hacia afuera; la recova, losa con la cara del frente.
  const y1 = y + H,
    drop = recova ? 0 : 0.25;
  const P = (f, o, yy) => [a + (c - a) * f + ox * o, yy, b + (d - b) * f + oz * o];
  add([P(0, 0, y1 + 0.1), P(1, 0, y1 + 0.1), P(1, depth, y1 - drop + 0.1), P(0, depth, y1 - drop + 0.1)], roof);
  add([P(0, 0, y1 - 0.02), P(0, depth, y1 - drop - 0.02), P(1, depth, y1 - drop - 0.02), P(1, 0, y1 - 0.02)], recova ? 0xcfc6b6 : 0x7d6e5d);
  // Viga del borde.
  slab(add, a, b, c, d, 0, 1, depth - r * 1.2, depth + 0.02, y1 - drop - (recova ? 0.55 : 0.22), y1 - drop + 0.1, ox, oz, beam);
  for (let k = 0; k < n; k++) {
    const f = Math.min(0.97, Math.max(0.03, k / (n - 1)));
    const x = a + (c - a) * f + ox * (depth - r),
      z = b + (d - b) * f + oz * (depth - r);
    post(add, x, z, r, y, y1 - drop - 0.1, colCol, ux, uz);
    if (recova) {
      // Base y capitel de la columna.
      post(add, x, z, r * 1.35, y, y + 0.35, 0xcfc6b6, ux, uz);
      post(add, x, z, r * 1.35, y1 - 0.75, y1 - 0.55, 0xd8d0c2, ux, uz);
    }
    out.push([x, z]);
  }
  return out;
}

/**
 * Parral de casa cuyana: varas sobre horcones y la parra encima, en manchones de dos verdes con huecos, y los gajos que cuelgan del
 * borde. Devuelve los horcones [[x, z]].
 */
export function parral(add, a, b, c, d, len, ox, oz, y, seed) {
  const depth = 2.7, H = y + 2.35, out = [],
    P = (t, o, yy) => [a + ((c - a) * t) / len + ox * o, yy, b + ((d - b) * t) / len + oz * o],
    n = Math.max(1, Math.round(len / 3.2)),
    ux = (c - a) / len, uz = (d - b) / len,
    verde = [0x4f6b2c, 0x5f7c34, 0x435c28, 0x6f8a3e];
  for (let k = 0; k <= n; k++) {
    const t = 0.15 + ((len - 0.3) * k) / n, [x, , z] = P(t, depth, 0);
    post(add, x, z, 0.055, y - 0.3, H, 0x6b5a45, ux, uz);
    out.push([x, z]);
  }
  add([P(0, depth, H - 0.05), P(len, depth, H - 0.05), P(len, depth, H + 0.05), P(0, depth, H + 0.05)], 0x5d4d3a);
  const m = Math.max(2, Math.round(len / 1.5)), paso = len / m;
  for (let i = 0; i < m; i++) {
    const s = Math.imul(seed + i * 131, 0x9e3779b1) >>> 0;
    for (let j = 0; j < 2; j++) {
      if ((s >> (j * 3)) % 6 === 0) continue;
      const u = 0.12 + ((s >> 5) % 7) * 0.03, h0 = H + 0.04 + ((s >> (4 + j)) % 5) * 0.04, h1 = H + 0.04 + ((s >> (9 + j)) % 5) * 0.04;
      add([P(i * paso - u, j * 1.35, h0), P((i + 1) * paso + u, j * 1.35 - 0.1, h1), P((i + 1) * paso, (j + 1) * 1.35 + 0.15, h0), P(i * paso, (j + 1) * 1.35 + 0.05, h1)], verde[(s >> 7) % 4]);
    }
    const cae = 0.18 + ((s >> 11) % 6) * 0.07;
    add([P(i * paso, depth + 0.06, H + 0.1), P((i + 1) * paso, depth + 0.06, H + 0.12), P((i + 0.72) * paso, depth + 0.1, H - cae), P((i + 0.25) * paso, depth + 0.1, H - cae * 0.8)], verde[(s >> 14) % 4]);
  }
  return out;
}

/** Farol colonial de pared: el brazo de hierro y la caja de vidrio con su sombrero. */
export function farol(add, a, b, c, d, len, ox, oz, y, seed) {
  const f = seed % 2 ? 0.36 : 0.66, ux = (c - a) / len, uz = (d - b) / len,
    x = a + (c - a) * f + ox * 0.42, z = b + (d - b) * f + oz * 0.42;
  add([[x - ox * 0.42, y + 0.36, z - oz * 0.42], [x, y + 0.42, z], [x, y + 0.38, z], [x - ox * 0.42, y + 0.32, z - oz * 0.42]], 0x1f2122);
  post(add, x, z, 0.1, y, y + 0.27, 0xa88f52, ux, uz);
  post(add, x, z, 0.15, y + 0.27, y + 0.33, 0x1f2122, ux, uz);
}

/**
 * Balcón colonial de madera (Salta, Jujuy): caja de madera oscura sobre ménsulas en el piso alto,
 * con baranda de balaustres (pintada como paneles con parantes) y un tejaroz de teja arriba.
 */
export function balcon(add, a, b, c, d, len, ox, oz, yFloor, seed) {
  const w = Math.min(len * 0.6, 6.5),
    f0 = 0.5 - w / len / 2,
    f1 = 0.5 + w / len / 2,
    D = 0.85;
  const wood = [0x4a2f1e, 0x5c3a22, 0x3d2a1c][seed % 3],
    light = 0x7a5232;
  slab(add, a, b, c, d, f0, f1, 0, D, yFloor - 0.12, yFloor, ox, oz, wood);
  // Ménsulas.
  for (const f of [f0 + 0.03, (f0 + f1) / 2, f1 - 0.03]) slab(add, a, b, c, d, f - 0.012, f + 0.012, 0, D * 0.8, yFloor - 0.55, yFloor - 0.12, ox, oz, wood);
  // Baranda: panel bajo, balaustres como parantes cada ~0,6 m, pasamanos.
  slab(add, a, b, c, d, f0, f1, D - 0.06, D, yFloor, yFloor + 0.45, ox, oz, wood);
  const k = Math.max(3, Math.round((w / 0.6))) ;
  for (let i = 0; i <= k; i++) {
    const f = f0 + ((f1 - f0) * i) / k;
    slab(add, a, b, c, d, f - 0.006, f + 0.006, D - 0.05, D - 0.01, yFloor + 0.45, yFloor + 1.0, ox, oz, wood);
  }
  slab(add, a, b, c, d, f0, f1, D - 0.08, D + 0.02, yFloor + 1.0, yFloor + 1.07, ox, oz, light);
  for (const f of [f0, f1]) slab(add, a, b, c, d, f - 0.004, f + 0.004, 0, D, yFloor, yFloor + 1.07, ox, oz, wood);
  // Tejaroz: faldón de teja sobre pies derechos.
  const top = yFloor + 2.45;
  const P = (f, o, yy) => [a + (c - a) * f + ox * o, yy, b + (d - b) * f + oz * o];
  add([P(f0 - 0.02, 0, top + 0.35), P(f1 + 0.02, 0, top + 0.35), P(f1 + 0.02, D + 0.25, top), P(f0 - 0.02, D + 0.25, top)], 0x8f4a36); // teja (tejado)
  add([P(f0 - 0.02, 0, top + 0.33), P(f0 - 0.02, D + 0.25, top - 0.02), P(f1 + 0.02, D + 0.25, top - 0.02), P(f1 + 0.02, 0, top + 0.33)], 0x5c3a22);
  for (const f of [f0 + 0.01, f1 - 0.01]) slab(add, a, b, c, d, f - 0.007, f + 0.007, D - 0.08, D - 0.02, yFloor + 1.07, top, ox, oz, wood);
}

/** Cornisa saliente sobre el frente (italianizante): moldura, alero de 35 cm y remate. */
export function cornisa(add, a, b, c, d, len, ox, oz, top, color) {
  slab(add, a, b, c, d, -0.02 / len, 1 + 0.02 / len, 0, 0.14, top - 0.5, top - 0.38, ox, oz, 0xd9d2c4);
  slab(add, a, b, c, d, -0.03 / len, 1 + 0.03 / len, 0, 0.36, top - 0.12, top + 0.06, ox, oz, color, 0xcfc8bb);
}

/** Chimenea sobre el techo: caja de 0,6 m de piedra o ladrillo (o caño de chapa) con sombrerete. */
export function chimenea(add, x, z, y0, y1, seed, ux = 1, uz = 0) {
  const col = [0x9c8a70, 0xa4593c, 0x8a8f93, 0xb5a283][seed % 4];
  post(add, x, z, 0.3, y0, y1, col, ux, uz);
  post(add, x, z, 0.38, y1, y1 + 0.08, 0x5b5f63, ux, uz);
}

/**
 * Escultura de vereda (Resistencia, la ciudad de las esculturas): pedestal de hormigón y una
 * forma abstracta de bloques girados, de bronce, hierro pintado o mármol.
 * `add(vertices, hex)`; (x, y, z) el pie; (ux, uz) la dirección de la calle.
 */
export function escultura(add, x, y, z, ux, uz, seed) {
  post(add, x, z, 0.55, y, y + 0.7, 0xb9b4aa, ux, uz);
  const col = [0x8a6a3c, 0x2f3335, 0xe8e4dc, 0xa4493a, 0x3c5a85][seed % 5];
  let h = y + 0.7;
  const parts = 3 + (seed % 3);
  for (let i = 0; i < parts; i++) {
    const t = ((seed >> (i * 3)) % 7) / 7 + i * 0.9,
      cx = Math.cos(t),
      cz = Math.sin(t),
      r = 0.32 - i * 0.05,
      H = 0.5 + ((seed >> (i * 2 + 1)) % 4) * 0.2;
    const sx = x + (((seed >> i) % 3) - 1) * 0.12,
      sz = z + (((seed >> (i + 2)) % 3) - 1) * 0.12;
    post(add, sx, sz, r, h, h + H, col, cx, cz);
    h += H * 0.85;
  }
  return [x, z];
}
