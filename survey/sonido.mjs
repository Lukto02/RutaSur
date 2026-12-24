// Prueba del sonido en el juego (con el servidor en 5194): graba la salida sin pérdida (un worklet
// grabador colgado del volumen general de sound.js) mientras maneja una secuencia de teclas, y mide:
// que la frecuencia del motor siga las rpm de la física (pico de la FFT cerca de rpm/30 Hz en cada
// ventana), el nivel (RMS y pico: sin clipping), los saltos entre muestras (clicks) y la zona que
// eligió (paredes, autos, mezcla). Escribe survey/cache/sonido/<nombre>.wav para escuchar.
//   node survey/sonido.mjs nombre [lat lon rumbo] [--puerto 5197]
// Con --puerto 5197 usa el servidor sin recarga en vivo (survey/vite-medir.config.mjs): en 5194 cada
// archivo que guarda otro agente recarga la página y la grabación vuelve a empezar.
// Sin lat/lon arranca en la 9 de Julio. Secuencia: 2 s quieto, 7 s a fondo (W), 2 s soltando,
// frenada a fondo (S), 3 s con freno de mano doblando (Espacio + A), 1 s de bocina (Q).
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { gameWait, intentos } from "./juego.mjs";
import { encendido } from "../src/sonido/sound.js";

const args = process.argv.slice(2),
  ip = args.indexOf("--puerto"),
  puerto = ip >= 0 ? args.splice(ip, 2)[1] : 5194;
const [nombre = "prueba", lat, lon, rumbo = 0] = args;
const dir = new URL("./cache/sonido/", import.meta.url);
mkdirSync(dir, { recursive: true });
const base = `http://localhost:${puerto}/`,
  url = lat ? `${base}?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=baja` : `${base}?calidad=baja`;
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });
try {
  const p = await browser.newPage({ viewport: { width: 800, height: 500 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  p.on("console", (m) => m.type() === "warning" && /sonido/i.test(m.text()) && console.log("consola:", m.text()));
  const res = await intentos(p, url, async () => {
    // Un gesto (tecla) para que arranque el audio, y el grabador.
    await p.keyboard.press("Shift");
    await p.waitForFunction(() => globalThis.__sonido?.nodo && globalThis.__sonido.ctx.state === "running", undefined, { timeout: 30000 });
    await p.evaluate(async () => {
      const s = globalThis.__sonido,
        ctx = s.ctx;
      const code = `registerProcessor("grabador", class extends AudioWorkletProcessor {
        process(i) { const c = i[0]; if (c && c[0]) this.port.postMessage([c[0].slice(), (c[1] || c[0]).slice()]); return true; }
      });`;
      await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: "application/javascript" })));
      const g = new AudioWorkletNode(ctx, "grabador", { numberOfInputs: 1, numberOfOutputs: 1 });
      const cero = ctx.createGain();
      cero.gain.value = 0;
      s.master.connect(g).connect(cero).connect(ctx.destination);
      globalThis.__grab = { L: [], R: [], t0: ctx.currentTime, tel: [] };
      g.port.onmessage = (m) => {
        globalThis.__grab.L.push(m.data[0]);
        globalThis.__grab.R.push(m.data[1]);
      };
      // Telemetría cada 50 ms con la hora del audio.
      globalThis.__grabTel = setInterval(() => {
        const c = globalThis.__car;
        globalThis.__grab.tel.push({ t: ctx.currentTime - globalThis.__grab.t0, rpm: c.rpm, v: Math.hypot(c.vx, c.vz), gear: c.gear, thr: c.throttle, slip: c.slip, shift: c.shift });
      }, 50);
    });
    const paso = async (teclas, s) => {
      for (const k of teclas) await p.keyboard.down(k);
      await gameWait(p, s);
      for (const k of teclas) await p.keyboard.up(k);
    };
    await gameWait(p, 2);
    await paso(["KeyW"], 7);
    await gameWait(p, 2);
    await paso(["KeyS"], 1.5);
    await paso(["KeyW"], 2);
    await paso(["Space", "KeyA"], 2.5);
    await paso(["KeyQ"], 1);
    await gameWait(p, 1);
    return await p.evaluate(() => {
      clearInterval(globalThis.__grabTel);
      const G = globalThis.__grab,
        s = globalThis.__sonido;
      const junta = (a) => {
        const n = a.reduce((x, b) => x + b.length, 0),
          out = new Int16Array(n);
        let k = 0;
        for (const b of a) for (const v of b) out[k++] = Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
        return out;
      };
      const b64 = (i16) => {
        const u8 = new Uint8Array(i16.buffer);
        let s = "";
        for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
        return btoa(s);
      };
      let max = 0,
        nan = 0;
      for (const b of G.L) for (const v of b) Number.isFinite(v) ? (max = Math.max(max, Math.abs(v))) : nan++;
      return { sr: s.ctx.sampleRate, L: b64(junta(G.L)), R: b64(junta(G.R)), tel: G.tel, max, nan, medida: s.medida, mezcla: s.mezcla };
    });
  });
  const L = new Int16Array(Buffer.from(res.L, "base64").buffer.slice(0)),
    R = new Int16Array(Buffer.from(res.R, "base64").buffer.slice(0));
  // WAV estéreo de 16 bits.
  const n = Math.min(L.length, R.length),
    wav = Buffer.alloc(44 + n * 4);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + n * 4, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(res.sr, 24);
  wav.writeUInt32LE(res.sr * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    wav.writeInt16LE(L[i], 44 + i * 4);
    wav.writeInt16LE(R[i], 46 + i * 4);
  }
  writeFileSync(new URL(nombre + ".wav", dir), wav);
  console.log(`${(n / res.sr).toFixed(1)} s grabados, pico ${res.max.toFixed(3)}, NaN ${res.nan}`);
  console.log("zona:", JSON.stringify(res.medida), JSON.stringify(res.mezcla));
  // Por ventana de 0,17 s: rpm de la física, pico de la FFT cerca de la frecuencia de encendido, nivel y salto.
  const W = 8192,
    sr = res.sr,
    x = Float64Array.from(L.subarray(0, n), (v) => v / 32767);
  const tel = res.tel;
  const rpmEn = (t) => {
    let best = tel[0];
    for (const r of tel) if (Math.abs(r.t - t) < Math.abs(best.t - t)) best = r;
    return best;
  };
  let bien = 0,
    total = 0,
    saltoMax = 0;
  const filas = [];
  for (let i = 0; i + W < n; i += W) {
    const t = (i + W / 2) / sr,
      r = rpmEn(t),
      f = encendido(r.rpm || 850);
    const mag = fft(x.subarray(i, i + W));
    const hz = sr / W;
    let at = 0,
      m = 0;
    for (let k = Math.ceil((f * 0.7) / hz); k <= (f * 1.4) / hz; k++)
      if (mag[k] > m) {
        m = mag[k];
        at = k * hz;
      }
    let e = 0,
      s = 0;
    for (let k = i; k < i + W; k++) {
      e += x[k] * x[k];
      if (k) s = Math.max(s, Math.abs(x[k] - x[k - 1]));
    }
    saltoMax = Math.max(saltoMax, s);
    const ok = Math.abs(at - f) <= hz * 1.5 + f * 0.04;
    total++;
    if (ok) bien++;
    filas.push(`${t.toFixed(2).padStart(6)} s  ${String(Math.round(r.rpm)).padStart(5)} rpm  marcha ${r.gear}  ${(r.v * 3.6).toFixed(0).padStart(3)} km/h  acel ${r.thr?.toFixed(2)}  slip ${r.slip?.toFixed(1)}  encendido ${f.toFixed(1)} Hz  pico ${at.toFixed(1)} Hz ${ok ? "ok" : "--"}  rms ${(20 * Math.log10(Math.sqrt(e / W) + 1e-9)).toFixed(1)} dB  salto ${s.toFixed(3)}`);
  }
  console.log(filas.join("\n"));
  console.log(`frecuencia del motor en la de encendido: ${bien}/${total} ventanas; salto máximo ${saltoMax.toFixed(3)}`);
} finally {
  await browser.close();
}

// Magnitud de la FFT (Hann) de una ventana de largo potencia de 2.
function fft(x) {
  const n = x.length,
    re = new Float64Array(n),
    im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len)
      for (let k = 0; k < len / 2; k++) {
        const cr = Math.cos(a * k),
          ci = Math.sin(a * k),
          p = i + k,
          q = p + len / 2;
        const vr = re[q] * cr - im[q] * ci,
          vi = re[q] * ci + im[q] * cr;
        re[q] = re[p] - vr;
        im[q] = im[p] - vi;
        re[p] += vr;
        im[p] += vi;
      }
  }
  const mag = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) mag[i] = Math.hypot(re[i], im[i]);
  return mag;
}
