import { CARTEL, HALL, PORTON, VENTANA, VIDRIERA } from "./vidrios.js";
// Dibujo de la planta baja comercial y de los carteles en el atlas de paredes de suburb.js: medios módulos de
// 512 × 256 px (5,5 m de frente por un piso), los de LOCALES (cuadra.js), y la franja CARTELES con 16 rubros.
// Antes había una sola vidriera y una sola persiana, con cajas marrones y grises flotando adentro.
const NOMBRES = [
  ["KIOSCO", "#c9332b", "#fff"], ["FARMACIA", "#1d6b45", "#fff"], ["PANADERÍA", "#e9dfc6", "#6b3a1c"], ["FERRETERÍA", "#e0b531", "#222"],
  ["PELUQUERÍA", "#1f2022", "#e9e5da"], ["ÓPTICA", "#e8ebec", "#24496e"], ["VERDULERÍA", "#3b7a35", "#f6f0c8"], ["LIBRERÍA", "#27507e", "#fff"],
  ["CALZADOS", "#e9e6df", "#7a2b26"], ["ROTISERÍA", "#8a2a24", "#f4d98a"], ["INMOBILIARIA", "#f1efe9", "#1f5a5e"], ["INDUMENTARIA", "#2b2b2f", "#fff"],
  ["ESTACIONAMIENTO", "#24527f", "#fff"], ["CELULARES", "#4a2f66", "#fff"], ["PINTURERÍA", "#f3d23c", "#a1322b"], ["CAFÉ · BAR", "#3a2a20", "#e6cfa0"],
];

export function pintarCarteles(g, y, rec) {
  NOMBRES.forEach(([text, back, ink], i) => {
    const x = (i % 4) * 256,
      t = y + (i >> 2) * 64;
    g.fillStyle = back;
    g.fillRect(x, t, 256, 64);
    rec?.hueco(x, t, 256, 64, CARTEL);
    g.fillStyle = "#00000022";
    g.fillRect(x, t + 56, 256, 8);
    g.fillStyle = ink;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = (i % 3 ? "bold " : "italic bold ") + (text.length > 13 ? 22 : text.length > 9 ? 27 : 33) + "px Arial";
    g.fillText(text, x + 128, t + 27);
    g.fillRect(x + 78, t + 47, 100, 3);
  });
  g.textBaseline = "alphabetic";
}

/** Dibuja la franja `strip` (10, 11, 15 a 18) con su esquina superior en `y`. */
export function pintarLocales(g, strip, y, rec) {
  let state = 1000 + strip;
  const rnd = () => (state = (state * 1664525 + 1013904223) >>> 0) / 4294967296;
  const R = (x, t, w, h, c) => {
    g.fillStyle = c;
    g.fillRect(x, y + t, w, h);
    rec?.tapa(x, y + t, w, h, c);
  };
  // Vidrio con el interior en penumbra: luces del techo, estantes con mercadería chica y poco contraste, y
  // arriba el reflejo claro de la vereda de enfrente. Azulado: walls.js lo reconoce como vidrio.
  function vidrio(x, t, w, h, { estantes = 3, claro = 0 } = {}) {
    const gr = g.createLinearGradient(0, y + t, 0, y + t + h);
    gr.addColorStop(0, claro ? "#7f929c" : "#5d6e78");
    gr.addColorStop(0.45, claro ? "#4d5f69" : "#2f3c44");
    gr.addColorStop(1, claro ? "#3a4951" : "#1b2429");
    g.fillStyle = gr;
    g.fillRect(x, y + t, w, h);
    for (let k = 0; k < w / 60; k++) R(x + 14 + k * 60, t + h * 0.13, 26, 3, "#c8d6da");
    for (let e = 0; e < estantes; e++) {
      const s = t + h * (0.42 + (0.46 * e) / Math.max(1, estantes - 1 || 1));
      for (let q = x + 5; q < x + w - 12; ) {
        const pw = 5 + rnd() * 9,
          ph = 7 + rnd() * h * 0.09;
        R(q, s - ph, pw, ph, ["#56646b", "#49565f", "#5f6468", "#3f4f5c", "#67696a", "#53605a"][Math.floor(rnd() * 6)]);
        q += pw + 1 + rnd() * 5;
      }
      R(x + 3, s, w - 6, 2, "#64737a");
    }
    // Reflejos en diagonal, muy suaves.
    g.save();
    g.beginPath();
    g.rect(x, y + t, w, h);
    g.clip();
    g.fillStyle = "#cfe0ea16";
    for (const q of [0.12, 0.62]) {
      g.beginPath();
      g.moveTo(x + w * q, y + t + h);
      g.lineTo(x + w * (q + 0.25), y + t);
      g.lineTo(x + w * (q + 0.42), y + t);
      g.lineTo(x + w * (q + 0.17), y + t + h);
      g.fill();
    }
    g.restore();
    rec?.hueco(x, y + t, w, h, estantes ? VIDRIERA : strip === 16 ? HALL : VENTANA);
    rec?.vidrio(x, y + t, w, h);
  }
  function persiana(x, t, w, h, a, b) {
    if (h > 60) rec?.hueco(x, y + t, w, h, PORTON);
    for (let q = 0; q < h; q += 5) R(x, t + q, w, 5, (q / 5) % 2 ? a : b);
    R(x - 4, t, 5, h, "#54575a");
    R(x + w - 1, t, 5, h, "#54575a");
    R(x, t + h - 7, w, 7, "#5c5f61");
  }
  // Fondo del local: pilares a los costados, el lugar del cartel y el dintel.
  const marco = (x, tone = "#e4e0d8", dintel = "#5a5c5e") => {
    R(x, 0, 512, 256, tone);
    // El cartel pintado, para lo que se ve de lejos (de cerca lo tapa el de chapa, suburb.js).
    const [text, back, ink] = NOMBRES[(strip * 3 + (x ? 5 : 0)) % 16];
    R(x + 16, 8, 480, 58, back);
    rec?.hueco(x + 16, y + 8, 480, 58, CARTEL);
    g.fillStyle = ink;
    g.textAlign = "center";
    g.font = "bold 38px Arial";
    g.fillText(text, x + 256, y + 50);
    R(x + 16, 66, 480, 6, dintel);
  };
  const pares = {
    10: [
      (x) => {
        marco(x, "#dcd7cd");
        vidrio(x + 20, 74, 300, 134);
        R(x + 118, 74, 4, 134, "#9aa0a2");
        R(x + 220, 74, 4, 134, "#9aa0a2");
        R(x + 16, 208, 308, 48, "#57524e");
        R(x + 16, 208, 308, 4, "#85807a");
        // Puerta de vidrio a la derecha, hasta el piso.
        R(x + 330, 70, 6, 186, "#8d9395");
        vidrio(x + 336, 74, 150, 176, { estantes: 2 });
        R(x + 408, 74, 5, 180, "#9aa0a2");
        R(x + 396, 160, 4, 34, "#d5d9da");
      },
      (x) => {
        marco(x, "#e9e5dc");
        vidrio(x + 20, 74, 472, 158, { claro: 1 });
        for (const q of [166, 330]) R(x + q, 74, 5, 166, "#c9ccca");
        // Ofertas y afiches pegados al vidrio, de tamaños distintos.
        for (const [q, t, w, h, c] of [[30, 90, 58, 40, "#e8e3d4"], [96, 84, 44, 62, "#c94a3a"], [40, 146, 80, 30, "#e5c84c"], [186, 100, 70, 50, "#ece9e0"], [264, 92, 40, 56, "#3d6fa5"]]) {
          R(x + q, t, w, h, c);
          R(x + q + 6, t + h * 0.25, w - 12, 4, "#33333388");
          R(x + q + 6, t + h * 0.55, w - 22, 4, "#33333366");
        }
        R(x + 16, 232, 480, 24, "#6d6a65");
      },
    ],
    11: [
      (x) => {
        marco(x, "#d9d3c8");
        persiana(x + 24, 72, 464, 178, "#989c9d", "#85898a");
        R(x + 236, 214, 26, 12, "#4a4d4f");
      },
      (x) => {
        marco(x, "#d2ccc0");
        persiana(x + 24, 72, 300, 178, "#5f6f7a", "#536069");
        // Grafiti: trazos gruesos.
        g.lineCap = "round";
        for (const [c, w, seed] of [["#d8d3c4", 13, 0], ["#b5443a", 7, 9]]) {
          g.strokeStyle = c;
          g.lineWidth = w;
          g.beginPath();
          g.moveTo(x + 50, y + 200 - seed);
          for (let q = 0; q < 5; q++) g.quadraticCurveTo(x + 62 + q * 50, y + 96 + seed + (q % 2) * 34, x + 90 + q * 50, y + 196 - seed - (q % 3) * 18);
          g.stroke();
        }
        // La puerta de la casa de arriba, al lado.
        R(x + 352, 70, 118, 186, "#b9b2a4");
        R(x + 362, 80, 98, 176, "#3a2b20");
        R(x + 374, 92, 74, 92, "#33434c");
        for (let q = 380; q < 448; q += 11) R(x + q, 92, 2, 92, "#17191a");
      },
    ],
    15: [
      (x) => {
        marco(x, "#efece6", "#8b9092");
        vidrio(x + 14, 72, 484, 180, { claro: 1, estantes: 2 });
        for (const q of [14, 173, 336, 494]) R(x + q, 72, 4, 180, "#d9dcdc");
        R(x + 14, 250, 484, 6, "#b5b8b8");
        R(x + 330, 150, 3, 44, "#e8ebeb");
      },
      (x) => {
        marco(x, "#d8cbb5", "#4b3324");
        for (const [q, w] of [[20, 150], [344, 148]]) {
          R(x + q, 72, w, 184, "#5a3b28");
          vidrio(x + q + 8, 80, w - 16, 104, { estantes: 1 });
          R(x + q + w / 2 - 3, 80, 6, 104, "#5a3b28");
          R(x + q + 12, 196, w - 24, 46, "#6b4832");
        }
        // Puerta abierta: el salón en penumbra con las luces cálidas al fondo.
        const gr = g.createLinearGradient(0, y + 72, 0, y + 256);
        gr.addColorStop(0, "#1e1712");
        gr.addColorStop(0.7, "#382a1f");
        gr.addColorStop(1, "#6c5b49");
        g.fillStyle = gr;
        g.fillRect(x + 178, y + 72, 158, 184);
        for (const q of [200, 252, 300]) R(x + q, 104, 9, 7, "#f2c27a");
        R(x + 192, 178, 130, 5, "#7a5c40");
      },
    ],
    16: [
      (x) => {
        // Hall: revestimiento de granito, puerta de dos hojas de vidrio y portero eléctrico.
        R(x, 0, 512, 256, "#8e867c");
        for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) R(x + a * 104 + 1, b * 64 + 1, 101, 61, ["#6e6760", "#746d65", "#69625b"][Math.floor(rnd() * 3)]);
        // Puerta de 2,1 × 2,3 m (antes 3 × 2,7: al lado de un auto parecía de un galpón), con el hall en penumbra detrás.
        R(x + 156, 58, 200, 198, "#3a3f42");
        vidrio(x + 163, 65, 87, 184, { estantes: 0 });
        vidrio(x + 262, 65, 87, 184, { estantes: 0 });
        R(x + 163, 226, 87, 23, "#4a4238");
        R(x + 262, 226, 87, 23, "#4a4238");
        R(x + 251, 58, 10, 198, "#3a3f42");
        R(x + 243, 128, 4, 62, "#d5b76a");
        R(x + 265, 128, 4, 62, "#d5b76a");
        R(x + 378, 122, 22, 50, "#c4c6c4");
        for (let q = 0; q < 6; q++) R(x + 382, 127 + q * 7, 14, 3, "#4a4c4c");
      },
      (x) => {
        // Cochera de edificio: portón levadizo de chapa, con la rampa oscura detrás de la reja.
        R(x, 0, 512, 256, "#cbc6bb");
        R(x + 40, 40, 432, 216, "#3a3d3f");
        for (let q = 0; q < 18; q++) R(x + 48 + q * 23.4, 48, 19, 200, q % 2 ? "#6d7275" : "#666b6e");
        R(x + 40, 142, 432, 5, "#4b4f51");
        R(x + 420, 160, 36, 84, "#585d60");
        R(x + 60, 16, 60, 18, "#c9a227");
      },
    ],
    17: [
      (x) => {
        // Casa vieja con local: dos aberturas altas con cortina enrollada, molduras.
        for (const q of [40, 282]) {
          R(x + q - 12, 60, 214, 196, "#d3ccbf");
          R(x + q, 72, 190, 184, "#4b4d4e");
          vidrio(x + q + 6, 92, 178, 130, { estantes: 2 });
          persiana(x + q + 6, 72, 178, 22, "#8f9394", "#7d8182");
          R(x + q + 6, 222, 178, 34, "#5d4a3a");
          R(x + q + 92, 92, 5, 164, "#5d4a3a");
        }
      },
      (x) => {
        // Kiosco: ventana con reja y mostrador, heladera de publicidad y puerta de chapa.
        R(x + 34, 82, 250, 112, "#e3ddd0");
        vidrio(x + 42, 90, 234, 96, { estantes: 3 });
        for (let q = 46; q < 276; q += 15) R(x + q, 86, 2, 104, "#2a2e30");
        R(x + 34, 194, 250, 9, "#aaa498");
        R(x + 306, 128, 58, 128, "#b8372e");
        R(x + 312, 136, 46, 96, "#465860");
        R(x + 388, 62, 98, 194, "#4a4f52");
        R(x + 396, 72, 82, 184, "#666d70");
        R(x + 396, 160, 82, 4, "#4a4f52");
      },
    ],
    18: [
      (x) => {
        // Departamento en planta baja: ventana ancha con persiana a medias y reja.
        R(x + 96, 62, 320, 128, "#e9e4da");
        vidrio(x + 106, 72, 300, 108, { estantes: 0 });
        for (let q = 0; q < 54; q += 6) R(x + 106, 72 + q, 300, 5, "#cbc5b8");
        R(x + 253, 72, 6, 108, "#d6d2c8");
        for (let q = 108; q < 406; q += 14) R(x + q, 66, 2, 120, "#2b2f31");
        for (const t of [70, 128, 182]) R(x + 100, t, 312, 2, "#2b2f31");
        R(x + 92, 190, 328, 8, "#bdb6a9");
        R(x, 206, 512, 50, "#a8a196");
      },
      (x) => {
        marco(x, "#ddd7cb");
        persiana(x + 24, 72, 464, 84, "#a2a6a7", "#8f9394");
        const gr = g.createLinearGradient(0, y + 156, 0, y + 256);
        gr.addColorStop(0, "#1a1f22");
        gr.addColorStop(1, "#4c4c48");
        g.fillStyle = gr;
        g.fillRect(x + 24, y + 156, 464, 100);
        for (let q = 40; q < 460; ) {
          const w = 16 + rnd() * 26,
            h = 14 + rnd() * 30;
          R(x + q, 246 - h, w, h, ["#5a5a50", "#6a5844", "#4d5a5c", "#6b6352"][Math.floor(rnd() * 4)]);
          q += w + 6 + rnd() * 22;
        }
      },
    ],
  };
  pares[strip]?.forEach((dibujar, k) => dibujar(k * 512));
}
