// Lo del rally que se ve y se oye: la voz del copiloto, el panel de las notas, los arcos y la lista de tramos.
// La lógica (notas, largada, tiempos) está en rally.js.
import * as T from "three";
import { Rally, clockOf, deltaOf, metres } from "./rally.js";

/** Baja los tramos de public/rally y arma el Rally. Si alguno falta, corre con los demás. */
export async function openRally(base = "/rally/") {
  const get = (f) => fetch(base + f).then((r) => (r.ok ? r.json() : Promise.reject(Error(r.status + " " + f)))),
    ids = await get("indice.json"),
    stages = (await Promise.all(ids.map((id) => get(id + ".json").catch(() => null)))).filter(Boolean);
  let storage = null;
  try {
    storage = localStorage;
  } catch {}
  return new Rally({ stages, storage });
}

/** La voz más parecida a la de acá entre las que tiene el navegador, o null si no hay ninguna en castellano. */
export function pickVoice(voices) {
  const rank = (v) => {
    const l = v.lang.toLowerCase().replace("_", "-"),
      i = ["es-ar", "es-uy", "es-419", "es-mx", "es-us", "es"].findIndex((k) => l.startsWith(k));
    return i < 0 ? 99 : i * 2 + (v.localService ? 0 : 1);
  };
  return voices.filter((v) => /^es([-_]|$)/i.test(v.lang)).sort((a, b) => rank(a) - rank(b))[0] || null;
}
/** speechSynthesis en castellano. Sin voz en castellano queda callado: en pantalla está todo igual. */
export class Copilot {
  constructor(synth = globalThis.speechSynthesis) {
    this.synth = synth || null;
    this.on = true;
  }
  get voice() {
    return this.synth ? pickVoice(this.synth.getVoices()) : null;
  }
  get speaking() {
    return !!this.synth?.speaking;
  }
  say(text, { urgent = false } = {}) {
    const voice = this.on && this.voice;
    if (!voice) return;
    if (urgent) this.synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 1.25;
    this.synth.speak(u);
  }
  hush() {
    if (this.speaking) this.synth.cancel();
  }
}

const tag = (name, cls, text = "") => Object.assign(document.createElement(name), { className: cls, textContent: text });
const SVG = "http://www.w3.org/2000/svg";
function drawing(note) {
  const svg = document.createElementNS(SVG, "svg"),
    path = document.createElementNS(SVG, "path");
  svg.setAttribute("viewBox", "0 0 100 100");
  path.setAttribute("d", note.glyph);
  svg.append(path);
  return svg;
}
const tone = (n) => (n.kind === "horquilla" || (n.side && n.n <= 2) ? "hard" : n.side && n.n <= 4 ? "mid" : "easy");
/** Pone al día el panel `box` con `rally.hud` (o lo esconde). */
export function showRally(box, hud) {
  document.body.classList.toggle("rally", !!hud && (hud.phase === "cuenta" || hud.phase === "tramo"));
  box.hidden = !hud;
  if (!hud) return (box.dataset.key = "");
  // El armado se rehace sólo cuando cambia lo que se muestra; los números, siempre.
  const key = [hud.id, hud.phase, hud.hint, hud.ready, ...hud.notes.map((n) => n.text + n.glyph)].join("|");
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    box.replaceChildren();
    const time = tag("div", "time");
    time.append(tag("b", ""), tag("small", ""));
    box.append(time);
    if (hud.notes.length) {
      const list = tag("div", "notes");
      hud.notes.forEach((n, i) => {
        const card = tag("div", `note ${tone(n)}${i ? "" : " now"}${n.side < 0 ? " izq" : ""}`);
        card.append(drawing(n));
        if (n.side && n.kind !== "horquilla") card.append(tag("b", "", n.n));
        card.append(tag("small", ""));
        list.append(card);
      });
      box.append(list, tag("p", "", hud.notes[0].text));
    }
    if (hud.hint) box.append(tag("p", "hint", hud.hint));
    if (hud.phase === "tramo") box.append(tag("i", "done"));
  }
  const [big, small] = box.querySelector(".time").children,
    pen = hud.penalty ? ` +${hud.penalty} s` : "";
  if (hud.phase === "cerca") {
    big.textContent = hud.name;
    small.textContent = hud.km.toLocaleString("es-AR") + " km" + (hud.best ? " · tu mejor " + clockOf(hud.best) : "");
  } else if (hud.phase === "cuenta") {
    big.textContent = hud.count;
    small.textContent = "Esperá el ¡Ya!" + pen;
  } else if (hud.phase === "tramo") {
    big.textContent = clockOf(hud.time) + pen;
    small.textContent = hud.split ? `Parcial ${hud.split.i}: ${clockOf(hud.split.t)}${hud.split.delta === null ? "" : " (" + deltaOf(hud.split.delta) + ")"}` : hud.best ? "Mejor " + clockOf(hud.best) : hud.name;
    small.className = !hud.split || hud.split.delta === null ? "" : hud.split.delta < 0 ? "up" : "down";
    box.querySelector(".done").style.setProperty("--k", 100 * hud.done + "%");
  } else {
    const r = hud.result;
    big.textContent = clockOf(r.t);
    small.textContent = [r.first ? "Primera marca" : r.record ? "Tu mejor marca, " + deltaOf(r.delta) : "A " + deltaOf(r.delta) + " de tu mejor", r.penalty ? `${r.penalty} s de penalización` : "", r.outs ? `${r.outs} ${r.outs > 1 ? "salidas" : "salida"}` : ""].filter(Boolean).join(" · ");
  }
  box.querySelectorAll(".note").forEach((c, i) => {
    const d = hud.notes[i].d;
    c.lastChild.textContent = d < 8 ? "ya" : metres(d) + " m";
  });
}

/** El arco de largada o llegada: dos postes afuera del camino y un cartel arriba, mirando al que viene. */
export function gate(width, color, word) {
  const g = new T.Group(),
    side = width / 2 + 1.5,
    post = new T.MeshLambertMaterial({ color: 0xe9ecee }),
    cloth = new T.MeshLambertMaterial({ color }),
    pole = new T.CylinderGeometry(0.09, 0.09, 6.4, 8);
  // Un metro enterrados: a los costados el terreno baja.
  for (const x of [-side, side]) g.add(new T.Mesh(pole, post).translateX(x).translateY(2.2));
  const banner = new T.Mesh(new T.BoxGeometry(2 * side, 0.9, 0.08), cloth);
  banner.position.y = 4.9;
  g.add(banner);
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas"),
      k = c.getContext("2d");
    c.width = 512;
    c.height = 64;
    k.fillStyle = "#" + new T.Color(color).getHexString();
    k.fillRect(0, 0, 512, 64);
    k.fillStyle = "#0b1520";
    k.font = "700 52px Bahnschrift, Arial";
    k.textAlign = "center";
    k.textBaseline = "middle";
    k.fillText(word, 256, 35);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    const text = new T.Mesh(new T.PlaneGeometry(Math.min(2 * side, 7), 0.86), new T.MeshLambertMaterial({ map }));
    text.position.set(0, 4.9, 0.05);
    g.add(text);
  }
  for (const m of g.children) m.castShadow = true;
  return g;
}
export class Gates {
  constructor(scene) {
    this.root = new T.Group();
    scene.add(this.root);
    this.id = null;
  }
  /** Los arcos del tramo que se corre o, si no, los del más cercano (a menos de 1,5 km de la largada). */
  update(rally, world, p) {
    if (!rally?.stages.length || !rally.stages[0].xz || !world || !p) return;
    let stage = rally.stage,
      near = 1500;
    if (!stage)
      for (const s of rally.stages) {
        const [x, z] = s.xz[0],
          d = Math.hypot(x - p.x, z - p.z);
        if (d < near) [near, stage] = [d, s];
      }
    if (this.id !== (stage?.id ?? null)) {
      this.id = stage?.id ?? null;
      this.root.traverse((m) => {
        m.geometry?.dispose();
        m.material?.map?.dispose();
        m.material?.dispose();
      });
      this.root.clear();
      if (stage) this.root.add(gate(stage.width, 0xd5fa48, "LARGADA"), gate(stage.width, 0xff6a4d, "LLEGADA"));
    }
    this.root.children.forEach((g, i) => {
      const at = rally.pointAt(stage, i ? stage.end : stage.start);
      // Sin la tesela cargada no se sabe el alto.
      g.visible = !!world.tile(at.x, at.z) && Math.hypot(at.x - p.x, at.z - p.z) < 900;
      if (!g.visible) return;
      g.position.set(at.x, world.height(at.x, at.z) + (world.nearest(at.x, at.z, 8).lift || 0), at.z);
      g.rotation.y = -at.h;
    });
  }
}
