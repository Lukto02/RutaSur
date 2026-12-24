// Clima por región: arma public/clima.json con observaciones públicas (nada de esto corre en el juego).
//   node survey/clima-datos.mjs [carpeta de descargas]
// - METAR/SPECI de aeropuertos argentinos, 2021 a 2025: archivo ASOS/METAR del Iowa Environmental Mesonet (dominio público).
//   Son los informes de siempre: niebla, tormenta, polvo levantado por el viento, nieve, nubes, viento y temperatura.
// - La montaña y lo que no tiene aeropuerto: ERA5 (Copernicus) servido por Open-Meteo, CC BY 4.0, 2022 a 2025. No trae niebla.
// Cada lugar: [lat, lon, alto] y, por mes y por bloque de cuatro horas (0-4, 4-8...), diez enteros (CAMPOS). Las fracciones, en
// milésimos de las horas observadas en ese bloque.
import fs from "node:fs";
export const CAMPOS = ["nublado", "llovizna", "lluvia", "tormenta", "niebla", "nieve", "polvo", "ventoso", "viento", "rumbo", "temp", "humedad"];
const D = (process.argv[2] || new URL("./cache/clima", import.meta.url).pathname.replace(/^\/(\w:)/, "$1")) + "/";
const AERO = "SABE SAEZ SAZM SACO SAME SASA SASJ SANT SARE SARP SARI SARC SAAV SAAR SAAP SAZN SAZS SAVC SAWG SAWH SAWC SAVT SARF SAWE SAZB SANU SADP".split(" ");
const ERA = { cuevas: [-32.813, -70.049], uspallata: [-32.593, -69.348], sieteLagos: [-40.45, -71.56], caviahue: [-37.87, -71.05], chalten: [-49.333, -72.886], garibaldi: [-54.689, -67.841], cachi: [-25.12, -66.162], obispo: [-25.18, -65.857], humahuaca: [-23.204, -65.349], achala: [-31.611, -64.72], miranda: [-29.445, -67.846], gregores: [-48.75, -70.25], bolson: [-41.965, -71.535], iruya: [-22.79, -65.21], quiaca: [-22.1, -65.6], charata: [-27.2, -61.2] };
fs.mkdirSync(D + "metar", { recursive: true });
fs.mkdirSync(D + "era", { recursive: true });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
for (const s of AERO) {
  if (fs.existsSync(D + `metar/${s}.csv`)) continue;
  const r = await fetch(`https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?station=${s}&data=tmpf,relh,drct,sknt,gust,vsby,skyc1,skyc2,skyc3,wxcodes&year1=2021&month1=1&day1=1&year2=2026&month2=1&day2=1&tz=America/Argentina/Buenos_Aires&format=onlycomma&latlon=yes&elev=yes&missing=empty&trace=0.0001&direct=no&report_type=3&report_type=4`);
  if (r.ok) fs.writeFileSync(D + `metar/${s}.csv`, await r.text());
  await espera(1500);
}
for (const [n, [a, b]] of Object.entries(ERA)) {
  if (fs.existsSync(D + `era/${n}.json`)) continue;
  const r = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${a}&longitude=${b}&start_date=2022-01-01&end_date=2025-11-30&hourly=temperature_2m,relative_humidity_2m,precipitation,snowfall,cloud_cover_low,cloud_cover,wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code&wind_speed_unit=ms&timezone=America%2FArgentina%2FBuenos_Aires`);
  if (r.ok) fs.writeFileSync(D + `era/${n}.json`, JSON.stringify(await r.json()));
  await espera(4000);
}

/** Horas [mes 0-11, hora, {campo: valor}] → la tabla del lugar. */
function resumir(horas) {
  const m = Array.from({ length: 12 }, () => Array.from({ length: 6 }, () => ({ n: 0, s: new Float64Array(8), v: 0, u: 0, w: 0, t: [], h: 0 })));
  for (const [mes, hora, o] of horas) {
    const c = m[mes][Math.floor(hora / 4)];
    c.n++;
    CAMPOS.slice(0, 8).forEach((k, i) => (c.s[i] += o[k] ? 1 : 0));
    c.v += o.viento;
    // El rumbo que manda es el de los vientos fuertes.
    c.u += o.viento ** 2 * Math.sin((o.rumbo * Math.PI) / 180);
    c.w += o.viento ** 2 * Math.cos((o.rumbo * Math.PI) / 180);
    c.t.push(o.temp);
    c.h += o.humedad;
  }
  if (m.flat().some((c) => c.n < 60)) return null;
  // Suavizado con el mes de antes y el de después: cinco años son pocos para un mes solo.
  const mezcla = (i, b, f) => (f(m[(i + 11) % 12][b]) + 2 * f(m[i][b]) + f(m[(i + 1) % 12][b])) / 4;
  return m.map((_, i) =>
    m[i].flatMap((_, b) => [
      ...Array.from({ length: 8 }, (_, k) => Math.round(1000 * mezcla(i, b, (c) => c.s[k] / c.n))),
      Math.round(10 * mezcla(i, b, (c) => c.v / c.n)),
      Math.round(((Math.atan2(mezcla(i, b, (c) => c.u / c.n), mezcla(i, b, (c) => c.w / c.n)) * 180) / Math.PI + 360) % 360),
      Math.round(mezcla(i, b, (c) => c.t.reduce((a, x) => a + x, 0) / c.n)),
      Math.round(mezcla(i, b, (c) => c.h / c.n)),
    ]),
  );
}
const out = {};
for (const s of AERO) {
  const filas = fs.readFileSync(D + `metar/${s}.csv`, "utf8").trim().split("\n").slice(1),
    horas = new Map();
  let donde;
  for (const f of filas) {
    const [, t, lon, lat, alto, tf, rh, dr, kt, gu, , c1, c2, c3, wx = ""] = f.split(",");
    donde ??= [+(+lat).toFixed(3), +(+lon).toFixed(3), Math.round(+alto)];
    const k = t.slice(0, 13),
      o = horas.get(k) || { viento: 0, rumbo: 0, temp: null, humedad: null };
    horas.set(k, o);
    const v = +kt * 0.5144 || 0,
      r = +gu * 0.5144 || 0;
    if (v >= o.viento) (o.viento = v), (o.rumbo = +dr || 0);
    if (tf !== "") o.temp = ((+tf - 32) * 5) / 9;
    if (rh !== "") o.humedad = +rh;
    if (v >= 10 || r >= 15) o.ventoso = 1;
    if (/BKN|OVC|VV/.test(c1 + c2 + c3)) o.nublado = 1;
    for (const w of wx.trim().split(" ")) {
      if (!w || w.startsWith("VC")) continue;
      if (/TS/.test(w)) o.tormenta = 1;
      else if (/SN|SG|PL/.test(w)) o.nieve = 1;
      else if (/RA/.test(w)) o.lluvia = 1;
      else if (/DZ/.test(w)) o.llovizna = 1;
      // Niebla de verdad: ni bancos sueltos ni la de medio metro (BCFG, MIFG, PRFG).
      if (/^\+?(FZ)?FG/.test(w)) o.niebla = 1;
      if (/BLDU|DS|SS|BLSA|^\+?DU|^SA/.test(w)) o.polvo = 1;
    }
  }
  const lista = [...horas].filter(([, o]) => o.temp !== null && o.humedad !== null).map(([k, o]) => [+k.slice(5, 7) - 1, +k.slice(11, 13), o]),
    m = resumir(lista);
  if (m) out[s] = { en: donde, m };
  else console.log(s, "no alcanza:", lista.length, "horas");
}
for (const n of Object.keys(ERA)) {
  if (!fs.existsSync(D + `era/${n}.json`)) { console.log("falta", n); continue; }
  const r = JSON.parse(fs.readFileSync(D + `era/${n}.json`, "utf8")),
    h = r.hourly;
  const m = resumir(
    h.time.map((t, i) => {
      const agua = h.precipitation[i],
        nieva = h.snowfall[i] > 0.05,
        v = h.wind_speed_10m[i],
        g = h.wind_gusts_10m[i];
      return [+t.slice(5, 7) - 1, +t.slice(11, 13), {
        nublado: h.cloud_cover[i] > 70 && (h.cloud_cover_low[i] > 25 || agua > 0), nieve: nieva,
        // ERA5 reparte lluvia fina por toda la celda: lo de menos de 0,2 mm/h es llovizna o nada.
        lluvia: !nieva && agua >= 0.5, llovizna: !nieva && agua >= 0.2 && agua < 0.5, tormenta: !nieva && agua >= 3 && h.temperature_2m[i] > 12,
        ventoso: v >= 10 || g >= 17, viento: v, rumbo: h.wind_direction_10m[i], temp: h.temperature_2m[i], humedad: h.relative_humidity_2m[i],
      }];
    }),
  );
  out[n] = { en: [ERA[n][0], ERA[n][1], Math.round(r.elevation)], m };
}
const f = process.argv[3] || new URL("../public/clima.json", import.meta.url);
fs.writeFileSync(f, JSON.stringify({ fuente: "METAR: Iowa Environmental Mesonet. Montaña: ERA5 (Copernicus) por Open-Meteo, CC BY 4.0. survey/clima-datos.mjs", campos: CAMPOS, lugares: out }));
console.log(Object.keys(out).length, "lugares,", (fs.statSync(f).size / 1024).toFixed(0), "KB");
if (process.env.VER) for (const [n, l] of Object.entries(out)) console.log(n.padEnd(11), [0, 6].map((mes) => [1, 3].map((b) => CAMPOS.map((c, i) => c.slice(0, 3) + l.m[mes][b * 12 + i]).join(" ")).join(" | ")).join("\n            "));
