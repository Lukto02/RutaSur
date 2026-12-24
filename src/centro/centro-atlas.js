// Atlas de la planta baja del centro porteño: 2048 × 1024 px dibujados con código (nada de fotos), celdas de 256 px.
// Fila 0: ocho locales con luz de noche. Fila 1: persianas, portales, hall, cochera y teatro. Fila 2: 32 carteles de 256 × 64.
// Fila 3: cuatro avisos de medianera, ocho banderolas (la 5 tiene abajo las lamparitas de la marquesina) y cuatro marquesinas.
// Todos los nombres son inventados. El borde de cada local lo tapa el sombreador con la pared del edificio (centro-muros.js).
const CARTELES = [
  ["KIOSCO 25 HS", "#b8322a", "#fff"], ["Farmacia Del Virrey", "#17603c", "#fff"], ["LA CASA DEL PARAGUAS", "#22262b", "#e8d9a8"], ["Librería El Tintero", "#1f3f66", "#fff"],
  ["ZAPATOS BONAFINA", "#e8e3d6", "#5c1f1b"], ["CAMBIO · PASAJES", "#d9b02c", "#1b1b1b"], ["Óptica Miralejos", "#e7ebed", "#1d4a72"], ["TRAJES SAVERIO", "#2b2320", "#d8b979"],
  ["FOTOCOPIAS", "#f0c22e", "#8d1f1f"], ["Lencería Marilú", "#7a2f52", "#fff"], ["LOTERÍA LA GRANDE", "#1f56a0", "#ffe14d"], ["TODO PARA EL MATE", "#35502f", "#efe6c4"],
  ["CELULAR YA", "#101214", "#5fd0f0"], ["Cueros Pampa Mía", "#5a3920", "#efd9b0"], ["INMOBILIARIA OCHAVA", "#eeece6", "#234b44"], ["RELOJERÍA TIC TAC", "#1a1a1c", "#d6d6d6"],
  ["DISQUERÍA SURCO", "#c8451f", "#141414"], ["MUSIMÁGICA", "#e6e3dc", "#b3251d"], ["PELUQUERÍA NINO", "#223848", "#f1efe8"], ["Regalos Don Tito", "#9e2b25", "#ffe7b0"],
  ["PERFUMERÍA AZAHAR", "#efe9ea", "#7b3a63"], ["GANGA 10", "#e2571d", "#fff"], ["Casa Beltramo", "#38322b", "#e7dcc4"], ["TELAS EL OMBÚ", "#2c5e63", "#fff"],
  ["PIZZERÍA LA FUGAZZA", "#a51d1a", "#fff3d0"], ["El Fainá de Oro", "#14509a", "#ffe06a"], ["LA MUZZA 1934", "#166037", "#fff"], ["PIZZA · MINUTAS", "#c22a1e", "#ffe28a"],
  ["CAFÉ LA OCHAVA", "#33231a", "#ead09a"], ["Bar El Bandoneón", "#1c2b22", "#e9d39c"], ["CONFITERÍA PARISINA", "#5b1f26", "#f1dcb2"], ["CAFÉ TRES ESQUINAS", "#262a30", "#f0b95a"],
];
const BANDEROLAS = ["TEATRO", "CINE", "PIZZA", "HOTEL", "LIBROS", "BAR", "PARRILLA", "CAFÉ"];
const BANDEROLA_COLOR = [["#a01418", "#ffe9a8"], ["#16233f", "#ffd34d"], ["#b3241c", "#fff"], ["#123a63", "#fff"], ["#e3b321", "#222"], ["#20302a", "#f4d58d"], ["#5a1b14", "#ffd9a0"], ["#2e2119", "#efc98a"]];
const MARQUESINAS = [["TEATRO MERCURIO", "“LA TÍA DE OLAVARRÍA” · 21 HS"], ["TEATRO ZORZAL", "“TRISTE, SOLITARIO Y TANGO”"], ["CINE TEATRO AURORA", "HOY: REVISTA “¡QUÉ NOCHE!”"], ["SALA EL BIOMBO", "“ESPERANDO EL 60” · ÚLTIMAS FUNCIONES"]];

export function pintarCentro(g) {
  let estado = 7919;
  const rnd = () => (estado = (estado * 1664525 + 1013904223) >>> 0) / 4294967296,
    R = (x, y, w, h, c) => {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    },
    texto = (t, x, y, ancho, px, c, f = "bold", fam = "Arial, sans-serif") => {
      g.fillStyle = c;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `${f} ${px}px ${fam}`;
      g.fillText(t, x, y, ancho);
    },
    grad = (x, y, w, h, ...cs) => {
      const q = g.createLinearGradient(0, y, 0, y + h);
      cs.forEach((c, i) => q.addColorStop(i / (cs.length - 1), c));
      g.fillStyle = q;
      g.fillRect(x, y, w, h);
    };
  R(0, 0, 2048, 1024, "#777");
  // Vidriera: interior en penumbra, luces del techo, estantes y el reflejo en diagonal.
  const vidrio = (x, y, w, h, { a = "#56666f", b = "#27333a", c = "#161d21", estantes = 3, colores = ["#8a7a62", "#6c7a80", "#94867a", "#5f6f7c", "#a06a50"] } = {}) => {
    grad(x, y, w, h, a, b, c);
    for (let k = 0; k < w / 34; k++) R(x + 8 + k * 34, y + h * 0.1, 15, 3, "#f3e6c4");
    for (let e = 0; e < estantes; e++) {
      const s = y + h * (0.42 + (0.5 * e) / Math.max(1, estantes - 1 || 1));
      for (let q = x + 4; q < x + w - 9; ) {
        const pw = 4 + rnd() * 9, ph = 5 + rnd() * h * 0.12;
        R(q, s - ph, pw, ph, colores[Math.floor(rnd() * colores.length)]);
        q += pw + 1 + rnd() * 4;
      }
      R(x + 2, s, w - 4, 2, "#8a959a");
    }
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.fillStyle = "#d8e8f01c";
    for (const q of [0.05, 0.55]) {
      g.beginPath();
      g.moveTo(x + w * q, y + h);
      g.lineTo(x + w * (q + 0.3), y);
      g.lineTo(x + w * (q + 0.5), y);
      g.lineTo(x + w * (q + 0.2), y + h);
      g.fill();
    }
    g.restore();
  };
  const persiana = (x, y, w, h, a, b) => {
    for (let q = 0; q < h; q += 5) R(x, y + q, w, 5, (q / 5) % 2 ? a : b);
    R(x, y + h - 6, w, 6, "#4c4f51");
  };
  // Cada local ocupa toda la celda; arriba (y 8 a 62) la faja del cartel, que de cerca tapa la chapa.
  const faja = (x, y, fondo, tinta, t) => {
    R(x, y, 256, 256, "#3a3733");
    R(x + 10, y + 10, 236, 50, fondo);
    texto(t, x + 128, y + 36, 214, 30, tinta);
    R(x + 10, y + 60, 236, 5, "#22201e");
  };
  const maniqui = (x, y, c) => {
    R(x - 6, y, 12, 13, "#cbb9a4");
    R(x - 12, y + 14, 24, 38, c);
    R(x - 9, y + 52, 8, 38, "#2e2f36");
    R(x + 1, y + 52, 8, 38, "#2e2f36");
  };
  const lit = [
    (x, y) => {
      faja(x, y, "#e9e5dc", "#26231f", "MODA");
      vidrio(x + 12, y + 66, 150, 160, { a: "#8d8a80", b: "#5f594e", c: "#3a352e", estantes: 0 });
      [["#a63d32"], ["#d9d2c2"], ["#35557e"], ["#46513c"]].forEach(([c], i) => maniqui(x + 34 + i * 35, y + 118, c));
      R(x + 12, y + 210, 150, 16, "#b9ad97");
      vidrio(x + 172, y + 66, 72, 186, { a: "#7d776a", b: "#4a443a", estantes: 2 });
      R(x + 206, y + 66, 3, 186, "#c2c6c7");
      R(x + 10, y + 226, 154, 30, "#6b645b");
    },
    (x, y) => {
      faja(x, y, "#c9332b", "#fff", "KIOSCO");
      vidrio(x + 12, y + 66, 232, 122, { estantes: 4, a: "#837a5c", b: "#5a5240", colores: ["#d9b02c", "#c9443a", "#3f7fbf", "#e8e3d6", "#4f9a55", "#e07b2a"] });
      R(x + 12, y + 188, 150, 68, "#a12a24");
      for (let i = 0; i < 6; i++) R(x + 18 + i * 24, y + 196, 19, 50, ["#e8dfc8", "#d6b84a", "#8db3cf", "#d8dcdf"][i % 4]);
      R(x + 176, y + 118, 58, 138, "#d5dadb");
      vidrio(x + 181, y + 130, 48, 116, { a: "#a9c4cf", b: "#7f9ba8", c: "#5d7682", estantes: 5, colores: ["#c9332b", "#2f7d4f", "#e0a92e", "#2d5c9c"] });
    },
    (x, y) => {
      faja(x, y, "#33231a", "#ead09a", "CAFÉ · BAR");
      for (const [q, w] of [[12, 76], [168, 76]]) {
        R(x + q, y + 66, w, 190, "#4f3220");
        vidrio(x + q + 6, y + 74, w - 12, 116, { a: "#8a6a40", b: "#5b4026", c: "#33241a", estantes: 1 });
        R(x + q + 6, y + 112, w - 12, 3, "#4f3220");
        R(x + q + 10, y + 200, w - 20, 44, "#66432b");
      }
      grad(x + 92, y + 66, 72, 190, "#3a2817", "#6a4b2a", "#8f6a40");
      for (const q of [104, 126, 148]) R(x + q, y + 88, 8, 7, "#ffd994");
      R(x + 96, y + 186, 64, 5, "#2c1d12");
      R(x + 126, y + 66, 4, 190, "#4f3220");
    },
    (x, y) => {
      faja(x, y, "#a51d1a", "#ffe9b0", "PIZZERÍA");
      grad(x + 12, y + 66, 232, 190, "#d8b06a", "#a8743a", "#5b3a20");
      // El horno, el mostrador con las pizzas y los mozos.
      R(x + 24, y + 84, 82, 66, "#c9c2b2");
      R(x + 42, y + 104, 46, 30, "#3b1c10");
      R(x + 48, y + 118, 34, 12, "#ff9a35");
      for (const q of [132, 168, 204]) {
        R(x + q, y + 104, 12, 12, "#a87b5c");
        R(x + q - 6, y + 117, 24, 34, "#e9e6de");
      }
      R(x + 12, y + 158, 160, 34, "#e4dccb");
      for (let i = 0; i < 5; i++) {
        g.fillStyle = "#e8b64a";
        g.beginPath();
        g.ellipse(x + 30 + i * 31, y + 160, 13, 5, 0, 0, 7);
        g.fill();
        R(x + 24 + i * 31, y + 158, 4, 3, "#b13a22");
      }
      R(x + 12, y + 192, 160, 64, "#8f1d19");
      for (let i = 0; i < 9; i++) R(x + 16 + i * 17.5, y + 200, 15, 50, i % 2 ? "#9c2621" : "#84201b");
      for (const q of [12, 90, 172, 240]) R(x + q, y + 66, 4, 190, "#c6a24a");
      texto("AL PASO", x + 208, y + 82, 60, 13, "#fff4d2");
    },
    (x, y) => {
      faja(x, y, "#1c4a73", "#fff", "BANCO DEL ESTUARIO");
      vidrio(x + 12, y + 66, 232, 190, { a: "#93a7b0", b: "#5c717b", c: "#33434b", estantes: 0 });
      for (const q of [12, 70, 128, 186, 241]) R(x + q, y + 66, 3, 190, "#c5cacb");
      R(x + 20, y + 130, 44, 66, "#1c4a73");
      R(x + 27, y + 142, 30, 22, "#a9d3ea");
      R(x + 146, y + 176, 88, 30, "#8a7c68");
      R(x + 100, y + 160, 3, 34, "#eceeee");
    },
    (x, y) => {
      faja(x, y, "#17603c", "#fff", "FARMACIA");
      vidrio(x + 12, y + 66, 232, 180, { a: "#aebdb6", b: "#7d938a", c: "#4a5d55", estantes: 4, colores: ["#eef0ea", "#8fc3a6", "#d7e2ea", "#e6b8b0", "#6fa3c4"] });
      R(x + 88, y + 66, 4, 190, "#dfe4e1");
      R(x + 164, y + 66, 4, 190, "#dfe4e1");
      R(x + 120, y + 92, 16, 48, "#2fbf6e");
      R(x + 104, y + 108, 48, 16, "#2fbf6e");
      R(x + 10, y + 246, 236, 10, "#5d6660");
    },
    (x, y) => {
      faja(x, y, "#e3b321", "#2a221a", "LIBRERÍA");
      vidrio(x + 12, y + 66, 148, 128, { a: "#8f8468", b: "#61573f", c: "#3d3527", estantes: 5, colores: ["#b5443a", "#35618c", "#d8cfb6", "#4f7a52", "#c99a35", "#6d4a7a"] });
      // Mesas de saldos en la vereda.
      R(x + 12, y + 196, 148, 14, "#7a5a3c");
      for (let i = 0; i < 17; i++) R(x + 15 + i * 8.5, y + 184 - rnd() * 5, 7, 14, ["#b5443a", "#d8cfb6", "#35618c", "#c99a35"][i % 4]);
      R(x + 12, y + 210, 148, 46, "#4b3a2a");
      grad(x + 168, y + 66, 76, 190, "#a08f66", "#7a6a48", "#574a33");
      for (let e = 0; e < 5; e++) for (let i = 0; i < 9; i++) R(x + 171 + i * 8, y + 92 + e * 26, 6.5, 20, ["#8c3b32", "#33557a", "#c9bf9f", "#486b47"][Math.floor(rnd() * 4)]);
    },
    (x, y) => {
      faja(x, y, "#5a1b14", "#ffd9a0", "PARRILLA");
      R(x + 12, y + 66, 232, 190, "#6d3a26");
      vidrio(x + 20, y + 74, 98, 128, { a: "#9a713f", b: "#6a4727", c: "#3d2817", estantes: 0 });
      R(x + 34, y + 160, 26, 5, "#e7dfcf");
      R(x + 76, y + 160, 26, 5, "#e7dfcf");
      R(x + 40, y + 140, 14, 20, "#b9a184");
      R(x + 82, y + 140, 14, 20, "#7d6a58");
      vidrio(x + 176, y + 74, 60, 128, { a: "#9a713f", b: "#6a4727", c: "#3d2817", estantes: 2 });
      grad(x + 126, y + 74, 44, 182, "#4a2f1b", "#8a5f35");
      for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) R(x + 14 + i * 19.4 + (j % 2) * 9, y + 206 + j * 16, 17, 13, i % 3 ? "#7b4330" : "#8c4f39");
    },
  ];
  const apagados = [
    (x, y) => {
      faja(x, y, "#8d8a83", "#3b3934", "ALQUILA");
      persiana(x + 12, y + 66, 232, 190, "#8f9496", "#7a7f81");
      R(x + 116, y + 226, 24, 8, "#3d4042");
      R(x + 170, y + 120, 40, 28, "#e6dfc9");
      R(x + 176, y + 128, 28, 3, "#8a3b33");
    },
    (x, y) => {
      faja(x, y, "#46586a", "#d9d6cb", "CERRADO");
      persiana(x + 12, y + 66, 232, 190, "#59707c", "#4c616c");
      g.lineCap = "round";
      for (const [c, w, o] of [["#e4ddcb", 11, 0], ["#c8413a", 6, 7]]) {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(x + 34, y + 216 - o);
        for (let q = 0; q < 5; q++) g.quadraticCurveTo(x + 42 + q * 36, y + 104 + o + (q % 2) * 26, x + 62 + q * 36, y + 208 - o - (q % 3) * 16);
        g.stroke();
      }
    },
    (x, y) => {
      // Portal académico: sillares, arco con clave y puerta de madera de dos hojas con hierro.
      R(x, y, 256, 256, "#b9b9b9");
      for (let q = 0; q < 8; q++) R(x, y + q * 32, 256, 3, "#7d7d7d");
      g.fillStyle = "#d2d2d2";
      g.beginPath();
      g.arc(x + 128, y + 118, 84, Math.PI, 0);
      g.lineTo(x + 212, y + 256);
      g.lineTo(x + 44, y + 256);
      g.fill();
      g.fillStyle = "#1c1511";
      g.beginPath();
      g.arc(x + 128, y + 120, 66, Math.PI, 0);
      g.lineTo(x + 194, y + 256);
      g.lineTo(x + 62, y + 256);
      g.fill();
      R(x + 114, y + 24, 28, 38, "#dedede");
      for (const q of [66, 131]) {
        R(x + q, y + 122, 59, 134, "#4a2c1a");
        R(x + q + 9, y + 134, 41, 74, "#1d2224");
        for (let i = 0; i < 5; i++) R(x + q + 13 + i * 8, y + 134, 2, 74, "#6e6a5a");
        R(x + q + 9, y + 216, 41, 30, "#5d3a24");
      }
      for (let i = -3; i < 4; i++) {
        g.strokeStyle = "#77705a";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x + 128, y + 118);
        g.lineTo(x + 128 + Math.sin(i * 0.4) * 62, y + 118 - Math.cos(i * 0.4) * 62);
        g.stroke();
      }
    },
    (x, y) => {
      // Hall de edificio u oficina: granito, puerta de vidrio y luz adentro.
      R(x, y, 256, 256, "#5e5954");
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) R(x + a * 64 + 1, y + b * 64 + 1, 62, 62, ["#4d4945", "#55504b", "#4a4642"][Math.floor(rnd() * 3)]);
      R(x + 40, y + 50, 176, 206, "#b7bbbb");
      grad(x + 44, y + 54, 168, 202, "#a89a7c", "#7d7260", "#5c5548");
      R(x + 60, y + 70, 136, 5, "#fff0cc");
      R(x + 60, y + 150, 56, 40, "#6b4a30");
      R(x + 150, y + 120, 34, 62, "#8f979b");
      R(x + 126, y + 54, 4, 202, "#d0d4d4");
      R(x + 118, y + 150, 3, 40, "#f0f2f2");
      R(x + 135, y + 150, 3, 40, "#f0f2f2");
      R(x + 224, y + 130, 14, 34, "#c8cac8");
      R(x + 96, y + 26, 64, 9, "#c9b98c");
    },
    (x, y) => {
      R(x, y, 256, 256, "#99958c");
      R(x + 18, y + 48, 220, 208, "#2c2e2f");
      for (let q = 0; q < 12; q++) R(x + 22 + q * 18, y + 52, 15, 204, q % 2 ? "#63686b" : "#5b6063");
      R(x + 18, y + 140, 220, 5, "#3a3d3f");
      R(x + 60, y + 14, 136, 26, "#d9b02c");
      texto("ESTACIONAMIENTO", x + 128, y + 28, 124, 17, "#1c1c1c");
    },
    (x, y) => {
      // Basamento sin local: sillares y dos ventanas altas con reja.
      R(x, y, 256, 256, "#b4b4b4");
      for (let q = 0; q < 8; q++) {
        R(x, y + q * 32, 256, 3, "#7c7c7c");
        for (let i = 0; i < 4; i++) R(x + i * 64 + (q % 2) * 32, y + q * 32, 3, 32, "#8a8a8a");
      }
      for (const q of [34, 150]) {
        R(x + q - 8, y + 50, 88, 150, "#cfcfcf");
        grad(x + q, y + 58, 72, 134, "#4a565c", "#20282c");
        for (let i = 0; i < 7; i++) R(x + q + 4 + i * 10.6, y + 58, 2.5, 134, "#101213");
        for (const t of [84, 160]) R(x + q, y + t, 72, 3, "#101213");
        R(x + q - 12, y + 194, 96, 9, "#dcdcdc");
      }
      R(x, y + 222, 256, 34, "#6e6e6e");
    },
    (x, y) => {
      // Teatro: puertas de vidrio y bronce, afiches con luces.
      R(x, y, 256, 256, "#4a1214");
      R(x, y, 256, 40, "#2a0b0c");
      for (const [q, c, t] of [[12, "#d8c48a", "HOY"], [196, "#c9d3d8", "ÉXITO"]]) {
        R(x + q - 4, y + 70, 56, 104, "#d6ac4a");
        R(x + q, y + 74, 48, 96, c);
        R(x + q + 12, y + 92, 24, 34, "#6a2a2a");
        R(x + q + 17, y + 84, 14, 14, "#c79a7a");
        texto(t, x + q + 24, y + 144, 42, 15, "#8a1a1a");
        R(x + q + 6, y + 156, 36, 4, "#333");
      }
      grad(x + 72, y + 62, 112, 194, "#ffe2a0", "#c98f48", "#7a4a26");
      for (const q of [72, 108, 145, 181]) R(x + q, y + 62, 4, 194, "#d6ac4a");
      R(x + 72, y + 100, 112, 3, "#d6ac4a");
      for (let i = 0; i < 16; i++) R(x + 6 + i * 16, y + 46, 6, 6, "#fff2c0");
    },
    (x, y) => {
      // Casa vieja: zaguán con puerta alta y ventana con postigos y reja.
      R(x, y, 256, 256, "#bcbcbc");
      R(x, y + 214, 256, 42, "#8f8f8f");
      R(x + 24, y + 44, 84, 212, "#d8d8d8");
      R(x + 32, y + 52, 68, 204, "#33241a");
      R(x + 32, y + 84, 68, 4, "#6a4c33");
      R(x + 38, y + 58, 56, 24, "#3d4a50");
      for (const q of [38, 68]) {
        R(x + q, y + 96, 26, 70, "#4d3524");
        R(x + q, y + 176, 26, 70, "#4d3524");
      }
      R(x + 140, y + 44, 92, 166, "#d8d8d8");
      grad(x + 148, y + 52, 76, 150, "#49555b", "#22292d");
      R(x + 148, y + 52, 20, 150, "#5b6f5f");
      R(x + 204, y + 52, 20, 150, "#5b6f5f");
      for (let i = 0; i < 7; i++) R(x + 150 + i * 11.6, y + 52, 2.5, 150, "#121415");
      for (const t of [58, 124, 194]) R(x + 148, y + t, 76, 3, "#121415");
      R(x + 134, y + 204, 104, 9, "#e2e2e2");
    },
  ];
  lit.forEach((f, i) => f(i * 256, 0));
  apagados.forEach((f, i) => f(i * 256, 256));
  CARTELES.forEach(([t, fondo, tinta], i) => {
    const x = (i % 8) * 256, y = 512 + (i >> 3) * 64, serif = t !== t.toUpperCase();
    R(x, y, 256, 64, fondo);
    R(x, y + 58, 256, 6, "#0003");
    texto(t, x + 128, y + 33, 234, serif ? 36 : 32, tinta, serif ? "italic bold" : "bold", serif ? "Georgia, serif" : "Arial Narrow, Arial, sans-serif");
  });
  // Avisos inventados, 256 × 256.
  const av = [
    (x, y) => {
      grad(x, y, 256, 256, "#ffd23a", "#f08a1d");
      g.fillStyle = "#e4573a";
      g.beginPath();
      g.arc(x + 178, y + 158, 66, 0, 7);
      g.fill();
      g.fillStyle = "#ffb05c";
      g.beginPath();
      g.arc(x + 178, y + 158, 54, 0, 7);
      g.fill();
      for (let i = 0; i < 8; i++) {
        g.strokeStyle = "#fff0d0";
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(x + 178, y + 158);
        g.lineTo(x + 178 + Math.cos(i * 0.785) * 52, y + 158 + Math.sin(i * 0.785) * 52);
        g.stroke();
      }
      R(x + 48, y + 96, 44, 132, "#1f7a4b");
      R(x + 60, y + 72, 20, 28, "#1f7a4b");
      R(x + 48, y + 136, 44, 46, "#fff");
      texto("Pomelada", x + 128, y + 40, 230, 54, "#b3261c", "italic bold", "Georgia, serif");
    },
    (x, y) => {
      grad(x, y, 256, 256, "#143a2a", "#2c6b45");
      texto("YERBA", x + 128, y + 48, 200, 42, "#f0e2b0");
      texto("El Ceibal", x + 128, y + 98, 230, 56, "#fff", "italic bold", "Georgia, serif");
      g.fillStyle = "#8a5a30";
      g.beginPath();
      g.ellipse(x + 128, y + 186, 44, 50, 0, 0, 7);
      g.fill();
      R(x + 88, y + 142, 80, 12, "#c9ccc8");
      g.strokeStyle = "#d8dbd8";
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(x + 138, y + 146);
      g.lineTo(x + 178, y + 116);
      g.stroke();
    },
    (x, y) => {
      R(x, y, 256, 256, "#e9e9e6");
      R(x, y + 150, 256, 106, "#1d2c4d");
      texto("TRANCO", x + 128, y + 54, 230, 64, "#d1342a", "italic 900");
      g.fillStyle = "#1d2c4d";
      g.beginPath();
      g.moveTo(x + 40, y + 136);
      g.lineTo(x + 60, y + 92);
      g.lineTo(x + 116, y + 96);
      g.lineTo(x + 218, y + 128);
      g.lineTo(x + 220, y + 142);
      g.lineTo(x + 40, y + 142);
      g.fill();
      R(x + 38, y + 140, 184, 9, "#d1342a");
      texto("ZAPATILLAS PARA", x + 128, y + 186, 220, 25, "#fff");
      texto("TODOS LOS BARRIOS", x + 128, y + 218, 220, 25, "#ffd24a");
    },
    (x, y) => {
      grad(x, y, 256, 256, "#0c1c3c", "#2a4f8f", "#e08a4a");
      texto("RADIO", x + 128, y + 60, 200, 40, "#cfe2ff");
      texto("ESTUARIO", x + 128, y + 108, 226, 48, "#fff");
      texto("93.9", x + 128, y + 180, 220, 86, "#ffd24a", "italic 900");
      texto("de la mañana a la madrugada", x + 128, y + 236, 230, 17, "#fff", "");
    },
  ];
  av.forEach((f, i) => f(i * 256, 768));
  BANDEROLAS.forEach((t, i) => {
    const x = 1024 + i * 64, y = 768, [fondo, tinta] = BANDEROLA_COLOR[i], paso = 178 / t.length;
    R(x, y, 64, 190, fondo);
    g.strokeStyle = tinta;
    g.lineWidth = 3;
    g.strokeRect(x + 4, y + 4, 56, 182);
    [...t].forEach((l, k) => texto(l, x + 32, y + 8 + paso * (k + 0.5), 46, Math.min(42, paso * 0.98), tinta, "900"));
    // Lamparitas (parte baja de la columna 5 a 6).
    R(x, y + 192, 64, 64, "#5a3c1c");
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) R(x + 5 + a * 16, y + 197 + b * 16, 6, 6, "#fff0c0");
  });
  MARQUESINAS.forEach(([a, b], i) => {
    const x = 1536, y = 768 + i * 64;
    R(x, y, 512, 64, "#f3ead2");
    R(x, y, 512, 34, ["#9c1519", "#16305c", "#14613c", "#4a1f5c"][i]);
    texto(a, x + 256, y + 18, 440, 29, "#ffe9a8", "900");
    texto(b, x + 256, y + 49, 480, 23, "#1c1a18");
    for (let k = 0; k < 32; k++) for (const t of [1, 59]) R(x + 4 + k * 16, y + t, 6, 4, "#fff6d0");
  });
}
export function lienzo() {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 1024;
  pintarCentro(c.getContext("2d"));
  return c;
}
