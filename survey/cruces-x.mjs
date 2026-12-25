// Calles del mapa base que se cruzan a nivel sin vértice en común (ni nudo ni T): cuántas y dónde, por tesela z14. Sin navegador.
//   node survey/cruces-x.mjs nombre,lat,lon ...
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
const url = (await (await fetch("https://tiles.openfreemap.org/planet")).json()).tiles[0];
const CL = new Set(["trunk", "primary", "secondary", "tertiary", "minor", "service"]);
for (const q of process.argv.slice(2)) {
  const [n, lat, lon] = q.split(","), N = 2 ** 14, i = Math.floor(((+lon + 180) / 360) * N), f = (lat * Math.PI) / 180, j = Math.floor(((1 - Math.asinh(Math.tan(f)) / Math.PI) / 2) * N),
    S = (40075017 * Math.cos(f)) / N;
  const l = new VectorTile(new Pbf(new Uint8Array(await (await fetch(url.replace("{z}", 14).replace("{x}", i).replace("{y}", j))).arrayBuffer()))).layers.transportation, R = [];
  for (let k = 0; k < l.length; k++) {
    const t = l.feature(k), p = t.properties;
    if (!CL.has(p.class) || t.type !== 2 || p.brunnel === "tunnel") continue;
    for (const c of t.loadGeometry()) for (let m = 1; m < c.length; m++) R.push({ a: c[m - 1].x, b: c[m - 1].y, c: c[m].x, d: c[m].y, cl: p.class + (p.ramp ? "+rama" : ""), nv: p.brunnel === "bridge" || p.layer > 0 ? 1 : 0 });
  }
  const u = S / l.extent, X = {}, ej = [];
  for (let a = 0; a < R.length; a++) for (let b = a + 1; b < R.length; b++) {
    const A = R[a], B = R[b]; if (A.nv !== B.nv || Math.max(A.a, A.c) < Math.min(B.a, B.c) || Math.min(A.a, A.c) > Math.max(B.a, B.c) || Math.max(A.b, A.d) < Math.min(B.b, B.d) || Math.min(A.b, A.d) > Math.max(B.b, B.d)) continue;
    const rx = A.c - A.a, ry = A.d - A.b, sx = B.c - B.a, sy = B.d - B.b, den = rx * sy - ry * sx; if (!den) continue;
    const t = ((B.a - A.a) * sy - (B.b - A.b) * sx) / den, s = ((B.a - A.a) * ry - (B.b - A.b) * rx) / den, la = Math.hypot(rx, ry) * u, lb = Math.hypot(sx, sy) * u;
    if (t * la < 1.5 || (1 - t) * la < 1.5 || s * lb < 1.5 || (1 - s) * lb < 1.5 || !(t > 0 && t < 1 && s > 0 && s < 1)) continue;
    const k = [A.cl, B.cl].sort().join(" x ") + (A.nv ? " (puente)" : ""); X[k] = (X[k] || 0) + 1;
    if (ej.length < 4 && !/service|rama/.test(k)) { const x = i + (A.a + rx * t) / l.extent, y = j + (A.b + ry * t) / l.extent; ej.push(((Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / N))) * 180) / Math.PI).toFixed(6) + "," + ((x / N) * 360 - 180).toFixed(6)); }
  }
  console.log(n, R.length, "tramos;", Object.values(X).reduce((p, c) => p + c, 0), "cruces sin nudo", JSON.stringify(X), ej.join(" "));
}
