// Descarga la ortofoto del IGN de una tesela z14 y la mide: color y forma de cada techo,
// copas de árboles y piletas. Todo en píxeles de la imagen (fila 0 = norte de la tesela).
import {
  classifyRoof,
  roofStats,
  isPoolColor,
  classifySurface,
  fillHoles,
  SIDE,
} from "./ortho-analysis.js";

const images = new Map();

// Píxeles en tiras blancas horizontales de 48 px o más: el WMS del IGN a veces devuelve una banda
// blanca de lado a lado (falla de una de sus teselas internas al armar la imagen de 2048 px; la
// misma zona a 1024 sale bien). Ningún techo da 48 m de blanco puro seguido.
function whiteRuns(d, size, mark) {
  let total = 0;
  for (let y = 0; y < size; y++) {
    let run = 0;
    for (let x = 0; x <= size; x++) {
      const p = 4 * (y * size + x);
      if (x < size && d[p] > 249 && d[p + 1] > 249 && d[p + 2] > 249) {
        run++;
        continue;
      }
      if (run >= 48) {
        total += run;
        if (mark) for (let k = x - run; k < x; k++) mark[y * size + k] = 1;
      }
      run = 0;
    }
  }
  return total;
}

// De a cuatro: el navegador permite seis descargas por servidor y con nueve teselas a la vez no quedaba lugar para las fotos de la
// pantalla de carga (swoop.worker.js), que pasan primero; el servidor, además, contesta mejor.
let bajando = 0;
const espera = [];
const lugar = () => (bajando < 4 ? (bajando++, Promise.resolve()) : new Promise((ok) => espera.push(ok)));
const libre = () => (espera.length ? espera.shift()() : bajando--);

async function decode(url, fallback, size) {
  const t0 = performance.now();
  const load = async (u) => {
    await lugar();
    let blob;
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(45000), priority: "low" });
      if (!r.ok) throw Error(r.status + " " + u);
      blob = await r.blob();
    } finally {
      libre();
    }
    const photo = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(size, size);
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.drawImage(photo, 0, 0, size, size);
    photo.close();
    return { canvas, g, image: g.getImageData(0, 0, size, size) };
  };
  let got = await load(url),
    bands = whiteRuns(got.image.data, size);
  // Con una banda blanca adentro del vuelo, se pide otra vez (con otro parámetro, para no recibir
  // la copia guardada) y se queda la que tenga menos blanco. Con un solo reintento la tesela
  // 5516,9858 (Escobar) quedó igual con 11 % de franja tapada por el satélite de 10 m: la falla
  // del servidor se repite cuando está cargado (nueve teselas a la vez), así que se espera un poco
  // más antes de cada intento, hasta tres.
  for (let k = 1; k <= 3 && bands > size * 2; k++) {
    await new Promise((ok) => setTimeout(ok, 700 * k * k));
    try {
      const again = await load(url + "&reintento=" + k),
        b2 = whiteRuns(again.image.data, size);
      if (b2 < bands) [got, bands] = [again, b2];
    } catch {}
  }
  const { canvas, g, image } = got;
  const d = image.data;
  // El WMS pinta de blanco puro lo que queda fuera de los vuelos y algunos vuelos tienen cuadros
  // negros sin dato (AMBA 2013 en Escobar: cuadros de 130 m que salían como pozos negros llenos de
  // árboles). Se mide por bloques de 16 px para no confundir un techo blanco o una sombra con
  // falta de datos.
  const B = 16,
    blocks = size / B,
    valid = new Uint8Array(blocks * blocks);
  let empty = 0;
  for (let by = 0; by < blocks; by++)
    for (let bx = 0; bx < blocks; bx++) {
      let white = 0,
        black = 0;
      for (let y = by * B; y < by * B + B; y++)
        for (let x = bx * B, p = 4 * (y * size + x); x < bx * B + B; x++, p += 4) {
          if (d[p] > 249 && d[p + 1] > 249 && d[p + 2] > 249) white++;
          else if (d[p] < 7 && d[p + 1] < 7 && d[p + 2] < 7) black++;
        }
      const ok = white < B * B * 0.97 && black < B * B * 0.97;
      valid[by * blocks + bx] = ok;
      if (!ok) empty++;
    }
  if (empty > blocks * blocks * 0.985) return null;
  // Lo que queda de las bandas blancas dentro de bloques válidos (los bordes de la banda), píxel a
  // píxel: antes quedaban dos rayas blancas de lado a lado de la tesela.
  const patch = bands ? new Uint8Array(size * size) : null;
  if (patch) whiteRuns(d, size, patch);
  if ((empty || patch) && fallback) {
    // Donde no hay vuelo, la imagen satelital de siempre, estirada.
    try {
      const s = await fetch(fallback, { signal: AbortSignal.timeout(15000) });
      const sat = await createImageBitmap(await s.blob());
      const c2 = new OffscreenCanvas(size, size);
      const g2 = c2.getContext("2d", { willReadFrequently: true });
      g2.imageSmoothingQuality = "high";
      g2.drawImage(sat, 0, 0, size, size);
      sat.close();
      const f = g2.getImageData(0, 0, size, size).data;
      for (let by = 0; by < blocks; by++)
        for (let bx = 0; bx < blocks; bx++) {
          const whole = !valid[by * blocks + bx];
          for (let y = by * B; y < by * B + B; y++)
            for (let x = bx * B, p = 4 * (y * size + x); x < bx * B + B; x++, p += 4) {
              if (!whole && !(patch && patch[y * size + x])) continue;
              d[p] = f[p];
              d[p + 1] = f[p + 1];
              d[p + 2] = f[p + 2];
            }
        }
      g.putImageData(image, 0, 0);
    } catch {}
  }
  return {
    canvas,
    image,
    valid,
    blocks,
    empty: empty / (blocks * blocks),
    bands: +(bands / (size * size)).toFixed(4),
    download: performance.now() - t0,
  };
}

// Máscara de lo ocupado: casas en rojo, calles en verde.
function masks(size, houses, offsets, roads, lots, mpp) {
  const c = new OffscreenCanvas(size, size);
  const g = c.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#000";
  g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = "lighter";
  g.fillStyle = g.strokeStyle = "#f00";
  g.lineWidth = 1.5;
  for (let h = 0; h + 1 < offsets.length; h++) {
    g.beginPath();
    for (let k = offsets[h]; k < offsets[h + 1]; k++)
      (k === offsets[h] ? g.moveTo : g.lineTo).call(g, houses[2 * k], houses[2 * k + 1]);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.strokeStyle = "#0f0";
  g.lineCap = "round";
  for (let k = 0; k < roads.length; k += 6) {
    g.lineWidth = roads[k + 4];
    g.beginPath();
    g.moveTo(roads[k], roads[k + 1]);
    g.lineTo(roads[k + 2], roads[k + 3]);
    g.stroke();
  }
  // Estacionamientos en azul: 11 m a cada lado de sus calles internas (dos filas de cocheras).
  g.strokeStyle = "#00f";
  g.lineWidth = 22 / mpp;
  for (let k = 0; k + 3 < (lots?.length || 0); k += 4) {
    g.beginPath();
    g.moveTo(lots[k], lots[k + 1]);
    g.lineTo(lots[k + 2], lots[k + 3]);
    g.stroke();
  }
  return g.getImageData(0, 0, size, size).data;
}

// Balance de blancos de la foto con el asfalto como gris de referencia. Los vuelos del IGN
// tienen dominantes fuertes y distintas entre sí: en el de AMBA de invierno (Escobar) el asfalto
// del estacionamiento del Jumbo mide RGB 70/73/59 y el 93 % de sus píxeles pasaba la prueba de
// "verde" igual que el pasto; el playón se llenaba de árboles y el piso del juego se veía verde.
// Se toma la mediana de color sobre el eje de las calles anchas (casi siempre asfaltadas), sólo en
// los bloques que son vuelo (no el satélite de relleno), y se lleva a gris conservando el brillo.
// Si la mediana es claramente cálida (rojiza: calles de tierra o una foto que de verdad es así) no
// se toca el rojo para no volver gris la tierra. Devuelve las ganancias [r, g, b] aplicadas.
// Pasto de invierno: en el vuelo AMBA 2013 (julio) el pasto sale casi negro (29, 34, 28 en el campo
// de la Av. San Martín de Escobar, foto s3), más oscuro que el asfalto (62, 64, 51), y en el juego
// los terrenos y canteros se veían como playones grises; en las fotos de la calle son verdes. Se
// aclara y satura lo verde libre (sin casa ni calle) hasta que su brillo mediano llegue a ~80, sólo
// cuando el vuelo es oscuro: en los de verano (mediana > 80) no cambia nada. Va después del balance
// de blancos (el asfalto ya es neutro y no pasa la prueba de verde).
function greenGrass(d, size, hole, valid, blocks) {
  const exgOf = (p) => 2 * d[p + 1] - d[p] - d[p + 2];
  const hist = new Uint32Array(256);
  let n = 0,
    all = 0;
  for (let y = 0; y < size; y += 2)
    for (let x = 0; x < size; x += 2) {
      const m = y * size + x,
        p = 4 * m;
      if (!valid[(y >> 4) * blocks + (x >> 4)]) continue;
      all++;
      if (hole[m] || exgOf(p) < 8) continue;
      hist[Math.round((d[p] + d[p + 1] + d[p + 2]) / 3)]++;
      n++;
    }
  // En un centro denso (Córdoba, vuelo 2014) lo verde libre es poco y es sombra o techos sin
  // huella: con menos del 8 % de la imagen no se toca.
  if (n < 2000 || n < 0.08 * all) return 1;
  let acc = 0,
    med = 128;
  for (let i = 0; i < 256; i++)
    if ((acc += hist[i]) * 2 >= n) {
      med = Math.max(1, i);
      break;
    }
  const gain = Math.min(2, 80 / med);
  if (gain < 1.05) return 1;
  for (let m = 0; m < size * size; m++) {
    if (hole[m] === 2) continue;
    const p = 4 * m,
      w = Math.max(0, Math.min(1, (exgOf(p) - 3) / 9));
    if (!w) continue;
    const r = d[p] * gain,
      g = d[p + 1] * gain,
      bl = d[p + 2] * gain,
      grey = (r + g + bl) / 3,
      k = 1 + 0.45 * w,
      mix = (c, o) => Math.max(0, Math.min(255, Math.round(o + w * (grey + (c - grey) * k - o))));
    d[p] = mix(r * 0.97, d[p]);
    d[p + 1] = mix(g * 1.04, d[p + 1]);
    d[p + 2] = mix(bl * 0.86, d[p + 2]);
  }
  return +gain.toFixed(2);
}

function whiteBalance(d, size, mpp, roads, valid, blocks) {
  const hr = new Uint32Array(256),
    hg = new Uint32Array(256),
    hb = new Uint32Array(256);
  let n = 0;
  const sample = (minHalf) => {
    for (let k = 0; k < roads.length; k += 6) {
      const x1 = roads[k],
        y1 = roads[k + 1],
        x2 = roads[k + 2],
        y2 = roads[k + 3],
        half = roads[k + 5];
      if (half * mpp < minHalf) continue;
      const L = Math.hypot(x2 - x1, y2 - y1);
      if (L < 4) continue;
      const ux = (x2 - x1) / L,
        uy = (y2 - y1) / L;
      for (let t = 2; t < L - 2; t += 3)
        for (const o of [-0.45, -0.2, 0.2, 0.45]) {
          const x = Math.round(x1 + ux * t - uy * o * half),
            y = Math.round(y1 + uy * t + ux * o * half);
          if (x < 0 || y < 0 || x >= size || y >= size || !valid[(y >> 4) * blocks + (x >> 4)]) continue;
          const p = 4 * (y * size + x),
            l = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
          // Ni sombra profunda ni pintura o techo de auto blanco.
          if (l < 30 || l > 175) continue;
          hr[d[p]]++;
          hg[d[p + 1]]++;
          hb[d[p + 2]]++;
          n++;
        }
    }
  };
  sample(4);
  if (n < 600) sample(2.5);
  if (n < 600) return [1, 1, 1];
  const med = (h) => {
    let acc = 0;
    for (let i = 0; i < 256; i++) if ((acc += h[i]) * 2 >= n) return Math.max(1, i);
    return 128;
  };
  const r = med(hr),
    g = med(hg),
    b = med(hb),
    m = (r + g + b) / 3;
  const clamp = (v) => Math.max(0.82, Math.min(1.25, v));
  // 70 % de la corrección: el asfalto viejo es apenas cálido (con el 85 % el pasto de invierno
  // quedaba lila).
  const gain = (c) => clamp(1 + 0.7 * (m / c - 1));
  const gr = r > g + 6 ? 1 : gain(r),
    gg = gain(g),
    gb = r > g + 6 ? 1 : gain(b);
  if (Math.abs(gr - 1) < 0.02 && Math.abs(gg - 1) < 0.02 && Math.abs(gb - 1) < 0.02) return [1, 1, 1];
  const lr = new Uint8Array(256),
    lg = new Uint8Array(256),
    lb = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    lr[i] = Math.min(255, Math.round(i * gr));
    lg[i] = Math.min(255, Math.round(i * gg));
    lb[i] = Math.min(255, Math.round(i * gb));
  }
  for (let by = 0; by < blocks; by++)
    for (let bx = 0; bx < blocks; bx++) {
      if (!valid[by * blocks + bx]) continue;
      for (let y = by * 16; y < by * 16 + 16; y++)
        for (let x = bx * 16, p = 4 * (y * size + x); x < bx * 16 + 16; x++, p += 4) {
          d[p] = lr[d[p]];
          d[p + 1] = lg[d[p + 1]];
          d[p + 2] = lb[d[p + 2]];
        }
    }
  return [gr, gg, gb].map((v) => +v.toFixed(3));
}

function analyze({ canvas, image, valid, blocks }, size, mpp, houses, offsets, roads, lots) {
  const d = image.data;
  const lap = [],
    clock = () => lap.push(Math.round(performance.now() - (lap.t ??= performance.now())));
  const occupied = masks(size, houses, offsets, roads, lots, mpp);
  clock();
  const okAt = (x, y) => valid[((y >> 4) * blocks + (x >> 4)) | 0];

  // Techos: estadística dentro de cada huella, un metro hacia adentro.
  const count = offsets.length - 1,
    roofs = new Float32Array(count * 6);
  for (let h = 0; h < count; h++) {
    const a = offsets[h],
      b = offsets[h + 1];
    const stats = roofStats(d, size, houses.subarray(2 * a, 2 * b), 1 / mpp, okAt);
    const out = classifyRoof(stats, (stats.area || 0) * mpp * mpp);
    roofs.set(out, h * 6);
  }

  clock();
  // Calzadas: mediana de color sobre el eje, sin copas ni sombras.
  const surfaces = new Uint8Array(roads.length / 6),
    roadColors = new Uint8Array((roads.length / 6) * 3),
    hr = new Uint32Array(256),
    hg = new Uint32Array(256),
    hb = new Uint32Array(256);
  for (let n = 0; n < surfaces.length; n++) {
    const [x1, y1, x2, y2, , half] = roads.subarray(6 * n, 6 * n + 6);
    const L = Math.hypot(x2 - x1, y2 - y1);
    if (L < 2 || half < 1) continue;
    const ux = (x2 - x1) / L,
      uy = (y2 - y1) / L,
      reach = Math.max(0, half - 1.2 / mpp);
    hr.fill(0);
    hg.fill(0);
    hb.fill(0);
    let count = 0;
    for (let t = 1; t < L - 1; t += 1.5)
      for (const o of [-reach, -reach / 2, 0, reach / 2, reach]) {
        const x = Math.round(x1 + ux * t - uy * o),
          y = Math.round(y1 + uy * t + ux * o);
        if (x < 0 || y < 0 || x >= size || y >= size || !okAt(x, y)) continue;
        const p = 4 * (y * size + x),
          r = d[p],
          gg = d[p + 1],
          bb = d[p + 2];
        if ((2 * gg - r - bb > 18 && gg > r) || 0.299 * r + 0.587 * gg + 0.114 * bb < 40) continue;
        hr[r]++;
        hg[gg]++;
        hb[bb]++;
        count++;
      }
    if (count < 10) continue;
    const med = (h) => {
      let acc = 0;
      for (let i = 0; i < 256; i++) if ((acc += h[i]) * 2 >= count) return i;
      return 255;
    };
    const mr = med(hr),
      mg = med(hg),
      mb = med(hb);
    surfaces[n] = classifySurface(mr, mg, mb, count);
    roadColors.set([mr, mg, mb], 3 * n);
  }
  // Costados: franja de 0,9 a 3,2 m más allá del borde de la calzada, a cada lado, fuera de casas y
  // de otras calles. Vereda: gris claro, más claro que la calzada; pasto: verde liso; tierra:
  // marrón. Lo oscuro (sombra o copa) no cuenta: las veredas con árboles están casi siempre
  // tapadas, así que alcanza con un tercio de vereda a la vista para darla por vereda.
  const sides = new Uint8Array((roads.length / 6) * 2);
  // Pasto junto al cordón (0,9 y 1,6 m): porcentaje sobre lo que se ve claro; 255 sin dato. En el
  // conurbano casi todas las veredas de barrio tienen una franja de pasto ahí y las comerciales no.
  const verges = new Uint8Array((roads.length / 6) * 2).fill(255);
  // Claro junto al cordón (mismas franjas, contando también lo oscuro): porcentaje de hormigón o
  // vereda, más claro que la calzada y sin color. En el cantero de una autopista separa el New
  // Jersey (hormigón, más claro que el asfalto) del pasto seco del vuelo de invierno de 2013, que
  // sale más oscuro que el asfalto y no pasa la prueba de verde (Panamericana, Ramal Escobar).
  const pales = new Uint8Array((roads.length / 6) * 2).fill(255);
  for (let n = 0; n < surfaces.length; n++) {
    const [x1, y1, x2, y2, , half] = roads.subarray(6 * n, 6 * n + 6);
    const L = Math.hypot(x2 - x1, y2 - y1);
    if (L * mpp < 8) continue;
    const ux = (x2 - x1) / L,
      uy = (y2 - y1) / L;
    const road = surfaces[n] ? 0.299 * roadColors[3 * n] + 0.587 * roadColors[3 * n + 1] + 0.114 * roadColors[3 * n + 2] : 90;
    for (let s = 0; s < 2; s++) {
      const sign = s ? 1 : -1;
      let total = 0,
        paved = 0,
        grass = 0,
        dirt = 0,
        nearSeen = 0,
        nearGrass = 0,
        nearAll = 0,
        nearPale = 0;
      for (let t = 2 / mpp; t < L - 2 / mpp; t += 1.5 / mpp)
        for (const m of [0.9, 1.6, 2.4, 3.2]) {
          const o = sign * (half + m / mpp),
            x = Math.round(x1 + ux * t - uy * o),
            y = Math.round(y1 + uy * t + ux * o);
          if (x < 0 || y < 0 || x >= size || y >= size || !okAt(x, y)) continue;
          const p = 4 * (y * size + x);
          if (occupied[p] > 90 || occupied[p + 1] > 90) continue;
          const r = d[p],
            gg = d[p + 1],
            bb = d[p + 2],
            l = 0.299 * r + 0.587 * gg + 0.114 * bb;
          total++;
          const sat = Math.max(r, gg, bb) - Math.min(r, gg, bb);
          if (m < 2) {
            nearAll++;
            if (sat < 30 && l > road + 10) nearPale++;
          }
          if (l < 42) continue;
          const green = 2 * gg - r - bb > 14 && gg >= r;
          if (m < 2) {
            nearSeen++;
            if (green) nearGrass++;
          }
          if (green) grass++;
          else if (sat < 30 && l > road + 10) paved++;
          else if (r > gg && gg > bb && r - bb > 22) dirt++;
        }
      if (nearSeen >= 6) verges[2 * n + s] = Math.round((100 * nearGrass) / nearSeen);
      if (nearAll >= 6) pales[2 * n + s] = Math.round((100 * nearPale) / nearAll);
      if (total < 12) continue;
      const fp = paved / total,
        fg = grass / total,
        fd = dirt / total;
      sides[2 * n + s] =
        fp >= 0.33 ? SIDE.paved : fg >= 0.5 && fp < 0.12 ? SIDE.grass : fd >= 0.4 && fp < 0.12 ? SIDE.dirt : 0;
    }
  }

  clock();
  // Árboles: se trabaja a la mitad de resolución (unos 2 m por celda).
  const H = size >> 1,
    lum = new Float32Array(H * H),
    exg = new Float32Array(H * H),
    rgb = new Uint8Array(H * H * 3),
    free = new Uint8Array(H * H),
    lot = new Uint8Array(H * H),
    onRoad = new Uint8Array(H * H),
    // Brillo medio y variación de cada celda de 8 m: con eso se separa un claro del bosque cerrado (claros, en bosque.js).
    TN = 256,
    porCelda = size / TN,
    suma = new Float64Array(TN * TN),
    suma2 = new Float64Array(TN * TN),
    hay = new Uint32Array(TN * TN);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < H; x++) {
      const con = okAt(2 * x, 2 * y),
        celda = Math.floor((2 * y) / porCelda) * TN + Math.floor((2 * x) / porCelda);
      let r = 0,
        gg = 0,
        bb = 0,
        blocked = 0;
      for (let v = 0; v < 2; v++)
        for (let u = 0; u < 2; u++) {
          const p = 4 * ((2 * y + v) * size + 2 * x + u);
          r += d[p];
          gg += d[p + 1];
          bb += d[p + 2];
          if (con) {
            const l = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
            suma[celda] += l;
            suma2[celda] += l * l;
            hay[celda]++;
          }
          if (occupied[p] > 90 || occupied[p + 1] > 90) blocked = 1;
          if (occupied[p + 1] > 90 && occupied[p] <= 90) onRoad[y * H + x] = 1;
          if (occupied[p + 2] > 90) lot[y * H + x] = 1;
        }
      r /= 4;
      gg /= 4;
      bb /= 4;
      const n = y * H + x;
      lum[n] = 0.299 * r + 0.587 * gg + 0.114 * bb;
      exg[n] = 2 * gg - r - bb;
      rgb[3 * n] = r;
      rgb[3 * n + 1] = gg;
      rgb[3 * n + 2] = bb;
      free[n] = !blocked && con ? 1 : 0;
    }
  const tono = { n: TN, luz: new Uint8Array(TN * TN), grano: new Uint8Array(TN * TN) };
  for (let k = 0; k < TN * TN; k++) {
    if (!hay[k]) continue;
    const m = suma[k] / hay[k];
    tono.luz[k] = Math.max(1, m);
    tono.grano[k] = Math.sqrt(Math.max(0, suma2[k] / hay[k] - m * m));
  }
  // Copa: verde, más oscura que el pasto o con textura (luz y sombra entre hojas). Los umbrales son
  // relativos al pasto de la misma foto: antes "oscuro" era un brillo fijo (< 62) y en los vuelos
  // de invierno, oscuros (AMBA 2013), todo el pasto daba copa: el trébol de la Panamericana en
  // Escobar, que es pasto con árboles sueltos, salía como un monte cerrado (53 % de la imagen
  // marcada como copa; con la referencia del pasto, 24 %, y el golf de al lado sigue con sus árboles).
  // La referencia se arma por bloques de 64 celdas (unos 130 m) además de la de toda la imagen: la
  // tesela de Escobar Oeste (Av. San Martín, foto o1) es un mosaico del vuelo de invierno de 2013
  // (pasto liso con brillo 54) y del de 2015 (monte con brillo 72). Con una sola referencia, el
  // monte de la parte de 2015 era "más claro que el pasto" y no daba copa: ningún árbol a 60 m.
  const BS = 64,
    NB = Math.ceil(H / BS),
    bLum = new Uint32Array(NB * NB * 256),
    bSd = new Uint32Array(NB * NB * 256);
  const sdOf = new Float32Array(H * H),
    isGreen = new Uint8Array(H * H),
    hLum = new Uint32Array(256),
    hSd = new Uint32Array(256);
  let nLum = 0,
    nSd = 0,
    nFree = 0;
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < H - 1; x++) {
      const n = y * H + x;
      if (!free[n]) continue;
      nFree++;
      let s = 0,
        s2 = 0;
      for (let v = -1; v <= 1; v++)
        for (let u = -1; u <= 1; u++) {
          const l = lum[n + v * H + u];
          s += l;
          s2 += l * l;
        }
      const sd = Math.sqrt(Math.max(0, s2 / 9 - (s / 9) ** 2));
      sdOf[n] = sd;
      // Verde: 2g - r - b, o (con un vuelo azulado, donde b sube y se come esa cuenta) g bien por
      // encima de r y no por debajo de b. En el de Mendoza 2014 la copa de una plaza mide
      // (73, 86, 87): 2g - r - b = 13, no pasaba, y la plaza quedaba con un 14 % de copa en el juego
      // donde la foto es casi toda copa. El asfalto (138, 135, 130) y su sombra no pasan ninguna.
      const rr = rgb[3 * n],
        gq = rgb[3 * n + 1],
        bq = rgb[3 * n + 2];
      if (exg[n] <= 10 + lum[n] * 0.05 && !(gq - rr > 8 && gq >= bq - 4)) continue;
      isGreen[n] = 1;
      const blk = ((y / BS) | 0) * NB + ((x / BS) | 0);
      hSd[Math.min(255, Math.round(sd))]++;
      bSd[blk * 256 + Math.min(255, Math.round(sd))]++;
      nSd++;
      if (sd < 4) {
        hLum[Math.min(255, Math.round(lum[n]))]++;
        bLum[blk * 256 + Math.min(255, Math.round(lum[n]))]++;
        nLum++;
      }
    }
  const median = (h, count, fallback) => {
    if (count < 50) return fallback;
    let acc = 0;
    for (let i = 0; i < 256; i++) if ((acc += h[i]) * 2 >= count) return i;
    return fallback;
  };
  const grassLum = median(hLum, nLum, 100),
    greenSd = median(hSd, nSd, 4);
  const darkBelow = Math.min(62, grassLum * 0.75),
    texAbove = Math.max(6.5, greenSd * 1.4, grassLum * 0.09);
  // En un centro denso casi no hay pasto al sol: lo verde y liso sale de sombras y lo verde es casi
  // todo árbol. En el centro de Rosario (vuelo 2022) el pasto liso era el 0,3 % de la imagen con
  // brillo 51, los plátanos (brillo 57 a 87, con textura) quedaban afuera por el tope de brillo y
  // por un umbral de textura sacado de ellos mismos: 142 árboles en una tesela llena de arboledas.
  // Si lo verde y liso no llega al 12 % de lo verde, la referencia no vale: copa es lo verde con
  // textura y brillo < 120. En los vuelos de AMBA 2013 de Escobar lo liso es el 20-32 % de lo
  // verde; en Rosario, Córdoba, La Plata, Morón y Mendoza, el 2-9 % (Mendoza 2014, en verano:
  // las arboledas son tan claras como la "referencia" y salían 58 árboles en una tesela llena).
  const lawnOk = nLum > 0.12 * nSd;
  // Umbrales de cada bloque con los histogramas de él y sus 8 vecinos. Con poco pasto liso alrededor
  // (menos de 300 celdas, o lo liso por debajo del 12 % de lo verde) quedan los de toda la imagen.
  const local = [];
  {
    const hl = new Uint32Array(256),
      hs = new Uint32Array(256);
    for (let by = 0; by < NB; by++)
      for (let bx = 0; bx < NB; bx++) {
        hl.fill(0);
        hs.fill(0);
        let cl = 0,
          cs = 0;
        for (let v = -1; v <= 1; v++)
          for (let u = -1; u <= 1; u++) {
            const X = bx + u,
              Y = by + v;
            if (X < 0 || Y < 0 || X >= NB || Y >= NB) continue;
            const o = (Y * NB + X) * 256;
            for (let i = 0; i < 256; i++) {
              hl[i] += bLum[o + i];
              hs[i] += bSd[o + i];
              cl += bLum[o + i];
              cs += bSd[o + i];
            }
          }
        // Si en toda la imagen casi no hay pasto liso (centros densos: Córdoba, Rosario) manda la
        // regla de toda la imagen: con la de cada bloque, los bloques junto a una plaza se volvían
        // más estrictos y en el centro de Córdoba se perdía el 30 % de los árboles.
        if (!lawnOk || cl < 300 || cl <= 0.12 * cs) {
          local.push([lawnOk, grassLum, darkBelow, texAbove]);
          continue;
        }
        const gl = median(hl, cl, grassLum),
          gs = median(hs, cs, greenSd);
        local.push([true, gl, Math.min(62, gl * 0.75), Math.max(6.5, gs * 1.4, gl * 0.09)]);
      }
  }
  const canopy = new Uint8Array(H * H);
  for (let n = 0; n < H * H; n++) {
    if (!isGreen[n] || lum[n] > 150 || lum[n] < 8) continue;
    const [lawnOk, grassLum, darkBelow, texAbove] =
      local[(((n / H) | 0) / BS | 0) * NB + (((n % H) / BS) | 0)];
    // En un estacionamiento la textura no prueba nada (autos y sus sombras sobre asfalto, que en
    // los vuelos de invierno tiene casi el mismo tono que el pasto): sólo cuenta lo bien oscuro.
    // La textura sola marca cualquier borde (cordones, caminos, bordes de techo y de campo, autos):
    // una copa con textura no es más clara que el pasto de la foto (con un piso de 58 para los
    // centros donde casi no hay pasto al sol y la referencia sale de la sombra). En el Jumbo de
    // Escobar bajó la copa marcada del 41 % al 22 % de la imagen sin perder la arboleda del Temaikèn.
    // Sin pasto liso de referencia (centros, vuelos de verano), lo verde liso y no muy claro también
    // es copa: la copa cerrada de una plaza de Mendoza (brillo 82-100) es pareja a 2 m por celda y
    // no pasaba la prueba de textura.
    const textured = lawnOk
      ? sdOf[n] > texAbove && lum[n] < Math.max(grassLum * 0.95, 58)
      : (sdOf[n] > 6.5 && lum[n] < 120) || lum[n] < 95;
    if (lot[n] ? lum[n] < darkBelow * 0.8 : textured || lum[n] < darkBelow) canopy[n] = 1;
  }
  let canopyN = 0,
    greenN = 0;
  for (let n = 0; n < H * H; n++) {
    canopyN += canopy[n];
    greenN += isGreen[n];
  }
  // Para las pruebas: qué parte de lo libre es verde y qué parte copa.
  const shares = [+(greenN / Math.max(1, nFree)).toFixed(3), +(canopyN / Math.max(1, nFree)).toFixed(3)];
  // Fracción de copa en ventanas (imagen integral).
  // Copa sobre la calzada: la prueba de verde no sirve ahí (en los vuelos de invierno el asfalto
  // pasa por verde), así que se compara con la calzada misma: más verde que la mediana de las
  // calles por 12 y más oscura. No da árboles (un tronco no va en medio de la calle) pero cuenta
  // para la fracción de copa de los de vereda: en Mendoza (foto me1), con las calles cerradas de
  // plátanos y moreras, la copa sobre la calle contaba como "no copa", los de vereda no llegaban
  // al 42 % o salían chicos (radio mediano 2,4 m) y la calle quedaba casi pelada.
  const hRe = new Uint32Array(512),
    hRl = new Uint32Array(256);
  let nR = 0;
  for (let n = 0; n < H * H; n++)
    if (onRoad[n]) {
      hRe[Math.max(0, Math.min(511, Math.round(exg[n]) + 256))]++;
      hRl[Math.min(255, Math.round(lum[n]))]++;
      nR++;
    }
  const midOf = (h) => {
    let acc = 0;
    for (let i = 0; i < h.length; i++) if ((acc += h[i]) * 2 >= nR) return i;
    return 0;
  };
  const roadExg = midOf(hRe) - 256,
    roadLum = midOf(hRl),
    overRoad = new Uint8Array(H * H);
  if (nR > 500)
    for (let n = 0; n < H * H; n++)
      if (onRoad[n] && exg[n] > roadExg + 12 && lum[n] < roadLum) overRoad[n] = 1;
  shares.push(+(overRoad.reduce((a, v) => a + v, 0) / Math.max(1, nR)).toFixed(3));
  // La fracción se cuenta sobre lo que se puede medir (lo libre y la calzada): con menos del 30 % de
  // la ventana medible se cuenta como si lo fuera (una franja de un píxel entre calle y casa no
  // alcanza para decir nada).
  const I = new Int32Array((H + 1) * (H + 1)),
    F = new Int32Array((H + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let row = 0,
      rowF = 0;
    for (let x = 0; x < H; x++) {
      row += canopy[y * H + x] || overRoad[y * H + x];
      rowF += free[y * H + x] || onRoad[y * H + x];
      I[(y + 1) * (H + 1) + x + 1] = I[y * (H + 1) + x + 1] + row;
      F[(y + 1) * (H + 1) + x + 1] = F[y * (H + 1) + x + 1] + rowF;
    }
  }
  const frac = (x, y, r) => {
    const x0 = Math.max(0, x - r),
      y0 = Math.max(0, y - r),
      x1 = Math.min(H, x + r + 1),
      y1 = Math.min(H, y + r + 1),
      box = (A) => A[y1 * (H + 1) + x1] - A[y0 * (H + 1) + x1] - A[y1 * (H + 1) + x0] + A[y0 * (H + 1) + x0];
    return box(I) / Math.max(box(F), 0.3 * (x1 - x0) * (y1 - y0), 1);
  };
  let seed = 12345;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const cellM = 2 * mpp; // metros por celda de trabajo
  // Candidatos cada ~4 m con un corrimiento al azar; la separación mínima entre copas
  // (≥ 2,4 m) hace innecesario probar cada celda.
  const step = Math.max(1, Math.round(3.6 / cellM));
  const r3 = Math.round(3 / cellM),
    r4 = Math.round(4 / cellM),
    r8 = Math.round(8 / cellM);
  let cx = [],
    cy = [],
    cw = [];
  for (let y = 2; y < H - 2; y += step)
    for (let x = 2; x < H - 2; x += step) {
      const jx = Math.min(H - 3, x + Math.floor(rand() * step)),
        jy = Math.min(H - 3, y + Math.floor(rand() * step));
      if (!canopy[jy * H + jx] || frac(jx, jy, r3) < 0.42) continue;
      cx.push(jx);
      cy.push(jy);
      cw.push(frac(jx, jy, r8));
    }
  // Primero los árboles sueltos (los de vereda y los de los fondos) y al final el monte cerrado:
  // si se llega al tope, se ralea el monte y no la calle.
  const order = Array.from(cx.keys()).sort((p, q) => cw[p] - cw[q] || p - q);
  const G = Math.max(2, Math.round(6 / cellM)),
    GW = Math.ceil(H / G) + 1,
    cellsOf = new Array(GW * GW),
    trees = [],
    limit = 30000;
  for (const id of order) {
    const x = cx[id],
      y = cy[id],
      wide = cw[id];
    // Radio de copa en metros: árbol suelto de vereda ~2,5 m, monte cerrado ~5 m.
    let radius = Math.min(5.5, 1.9 + 3.6 * wide * wide + 0.8 * frac(x, y, r4));
    // Copa sobre la calle: si a menos de 6 m hay calzada y más del 35 % de esa calzada está tapada de
    // copa, el árbol de vereda se abre hacia la calle. La copa se corre hacia donde está esa copa (70 %
    // de la distancia, 3,5 m como mucho) y crece 1,5 m de radio. En Mendoza (me1) los plátanos y las
    // moreras cierran la calle y el juego los ponía como árboles sueltos y altos en la vereda.
    let lx = 0,
      ly = 0;
    if (wide < 0.6) {
      const R6 = Math.round(6 / cellM);
      let sx = 0,
        sy = 0,
        ln = 0,
        rn = 0;
      for (let v = -R6; v <= R6; v++)
        for (let u = -R6; u <= R6; u++) {
          if (u * u + v * v > R6 * R6) continue;
          const xx = x + u,
            yy = y + v;
          if (xx < 0 || yy < 0 || xx >= H || yy >= H) continue;
          const n = yy * H + xx;
          if (!onRoad[n]) continue;
          rn++;
          if (overRoad[n]) (sx += u), (sy += v), ln++;
        }
      if (rn >= 8 && ln > 0.35 * rn) {
        const ax = sx / ln,
          ay = sy / ln,
          L = Math.hypot(ax, ay) || 1,
          shift = Math.min(3.5, 0.7 * L * cellM);
        lx = (ax / L) * shift;
        ly = (ay / L) * shift;
        radius = Math.min(7, radius + 1.5);
      }
    }
    const gx = Math.floor(x / G),
      gy = Math.floor(y / G);
    let ok = true;
    for (let v = -2; v <= 2 && ok; v++)
      for (let u = -2; u <= 2 && ok; u++) {
        const list = cellsOf[(gy + v) * GW + gx + u];
        if (!list) continue;
        for (let q = 0; q < list.length; q += 3) {
          const dx = list[q] - x,
            dy = list[q + 1] - y,
            min = ((radius + list[q + 2]) * 0.62) / cellM;
          if (dx * dx + dy * dy < min * min) {
            ok = false;
            break;
          }
        }
      }
    if (!ok) continue;
    // Color medio de la copa alrededor del centro.
    let r = 0,
      gg = 0,
      bb = 0,
      k = 0;
    for (let v = -1; v <= 1; v++)
      for (let u = -1; u <= 1; u++) {
        const n = (y + v) * H + x + u;
        if (!canopy[n]) continue;
        r += rgb[3 * n];
        gg += rgb[3 * n + 1];
        bb += rgb[3 * n + 2];
        k++;
      }
    (cellsOf[gy * GW + gx] ||= []).push(x, y, radius);
    trees.push(2 * x + 1, 2 * y + 1, radius, r / k, gg / k, bb / k, wide, lx, ly);
    if (trees.length >= limit * 9) break;
  }

  clock();
  // Piletas fuera de las huellas: manchas celestes de 8 a 300 m².
  const isPool = (p) => isPoolColor(d[p], d[p + 1], d[p + 2]);
  const seen = new Uint8Array(size * size),
    pools = [],
    stack = [];
  for (let y = 1; y < size - 1; y++)
    for (let x = 1; x < size - 1; x++) {
      const n = y * size + x;
      if (seen[n] || !isPool(4 * n)) continue;
      seen[n] = 1;
      stack.push(n);
      let c = 0,
        sx = 0,
        sy = 0,
        sxx = 0,
        syy = 0,
        sxy = 0,
        inside = 0;
      while (stack.length) {
        const m = stack.pop(),
          px = m % size,
          py = (m - px) / size;
        c++;
        sx += px;
        sy += py;
        sxx += px * px;
        syy += py * py;
        sxy += px * py;
        if (occupied[4 * m] > 127) inside++;
        if (c > 2000) continue;
        for (const o of [m - 1, m + 1, m - size, m + size]) {
          const ox = o % size;
          if (o < 0 || o >= size * size || Math.abs(ox - px) > 1 || seen[o]) continue;
          if (!isPool(4 * o)) continue;
          seen[o] = 1;
          stack.push(o);
        }
      }
      const area = c * mpp * mpp;
      if (area < 8 || area > 300 || inside > c * 0.3) continue;
      const mx = sx / c,
        my = sy / c,
        cxx = sxx / c - mx * mx,
        cyy = syy / c - my * my,
        cxy = sxy / c - mx * my;
      const angle = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
      const tr = cxx + cyy,
        det = cxx * cyy - cxy * cxy,
        l1 = tr / 2 + Math.sqrt(Math.max(0, (tr * tr) / 4 - det)),
        l2 = tr / 2 - Math.sqrt(Math.max(0, (tr * tr) / 4 - det));
      // Semiejes de un rectángulo con la misma varianza.
      const a = Math.sqrt(3 * Math.max(l1, 0.3)),
        b = Math.sqrt(3 * Math.max(l2, 0.3));
      if (a / b > 6) continue;
      pools.push(mx + 0.5, my + 0.5, a, b, angle);
    }
  clock();
  // Piso limpio: los techos (corridos por la perspectiva de la foto) y las copas ya están en 3D;
  // pintados en el suelo se ven como manchas al lado de cada casa y debajo de cada árbol.
  const cover = new OffscreenCanvas(size, size),
    g = cover.getContext("2d", { willReadFrequently: true });
  g.fillStyle = g.strokeStyle = "#f00";
  g.lineWidth = 2.4 / mpp;
  g.lineJoin = "round";
  for (let h = 0; h + 1 < offsets.length; h++) {
    g.beginPath();
    for (let k = offsets[h]; k < offsets[h + 1]; k++)
      (k === offsets[h] ? g.moveTo : g.lineTo).call(g, houses[2 * k], houses[2 * k + 1]);
    g.closePath();
    g.fill();
    g.stroke();
  }
  for (let k = 0; k < trees.length; k += 9) {
    g.beginPath();
    g.arc(trees[k], trees[k + 1], (trees[k + 2] * 0.9) / mpp, 0, 2 * Math.PI);
    g.fill();
  }
  const red = g.getImageData(0, 0, size, size).data,
    hole = new Uint8Array(size * size);
  for (let m = 0; m < size * size; m++)
    hole[m] = red[4 * m] > 127 ? 1 : occupied[4 * m + 1] > 127 ? 2 : 0;
  fillHoles(d, size, hole);
  // El balance va al final y sólo para la imagen que se ve: los umbrales de copas y techos están
  // medidos sobre los colores de cada vuelo tal cual (en el de invierno el pasto casi no es verde:
  // neutralizando antes, se perdía el 90 % de los árboles y todo el pasto de los costados).
  const balance = whiteBalance(d, size, mpp, roads, valid, blocks);
  const grassGain = greenGrass(d, size, hole, valid, blocks);
  canvas.getContext("2d").putImageData(image, 0, 0);
  clock();
  return {
    lap,
    roofs,
    surfaces,
    roadColors,
    sides,
    verges,
    pales,
    balance,
    grassGain,
    shares,
    tono,
    trees: new Float32Array(trees),
    pools: new Float32Array(pools),
  };
}

onmessage = async ({ data }) => {
  const { type, id } = data;
  if (type === "load") {
    images.set(id, decode(data.url, data.fallback, data.size).catch(() => null));
    return;
  }
  if (type === "drop") {
    images.delete(id);
    return;
  }
  if (type === "analyze") {
    const ortho = await images.get(id);
    images.delete(id);
    if (!ortho) return postMessage({ id, result: null });
    let result;
    const t0 = performance.now();
    try {
      result = analyze(ortho, data.size, data.mpp, data.houses, data.offsets, data.roads, data.lots);
    } catch (e) {
      console.warn(e);
      result = {
        roofs: new Float32Array(0),
        surfaces: new Uint8Array(0),
        roadColors: new Uint8Array(0),
        sides: new Uint8Array(0),
        verges: new Uint8Array(0),
        pales: new Uint8Array(0),
        trees: new Float32Array(0),
        pools: new Float32Array(0),
      };
    }
    const bitmap = ortho.canvas.transferToImageBitmap();
    const timing = [Math.round(ortho.download), Math.round(performance.now() - t0), ...(result.lap || [])];
    postMessage({ id, result: { ...result, bitmap, empty: ortho.empty, bands: ortho.bands, timing } }, [
      bitmap,
      result.roofs.buffer,
      result.trees.buffer,
      result.pools.buffer,
      result.surfaces.buffer,
      result.roadColors.buffer,
      result.sides.buffer,
    ]);
  }
};
