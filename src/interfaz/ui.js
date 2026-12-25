// Los componentes de la interfaz: selectores, deslizadores, muestras de color, grupos, ficha comparada, el cursor (teclado, mouse y
// joystick) y sus sonidos. Los colores y medidas salen de las variables de style.css. Cómo se usan: AGENTES.md, "Componentes de interfaz".

export const el = (tag, cls = "", ...hijos) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.append(...hijos.filter((h) => h !== null && h !== undefined && h !== false));
  return n;
};
const acotar = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- Escribir sólo lo que cambió ----------
// Poner el mismo texto también rehace el nodo y la maqueta, y el tablero se escribe 11 veces por segundo (lo de la policía, en cada cuadro).
const $ = (id) => document.getElementById(id);
export const pon = (id, texto) => {
  const n = $(id);
  texto = String(texto);
  if (n.textContent !== texto) n.textContent = texto;
};
export const oculta = (id, si) => {
  const n = $(id);
  if (n.hidden !== !!si) n.hidden = !!si;
};
export const clase = (id, c, si) => {
  const l = $(id).classList;
  if (l.contains(c) !== !!si) l.toggle(c, !!si);
};
/** Una barra (--k de 0 a 1). De a 1/250: menos no se ve. */
export const barra = (id, v, prop = "--k") => {
  const n = $(id);
  v = Math.round(v * 250) / 250;
  if (n[prop] !== v) n.style.setProperty(prop, (n[prop] = v));
};
export const dato = (id, k, v) => {
  const d = $(id).dataset;
  if (d[k] !== String(v)) d[k] = v;
};

// ---------- Filas ----------
const flecha = (lado) => el("i", "flecha " + lado);
function marco(cls, rol, label, nota) {
  const valor = el("b", "fila-valor"),
    fila = el("div", "fila " + cls, el("span", "fila-nombre", label, nota ? el("small", "", nota.replace(/(\d) %/g, "$1\u00a0%")) : null));
  fila.tabIndex = 0;
  fila.setAttribute("role", rol);
  fila.setAttribute("aria-label", label);
  return [fila, valor];
}
/**
 * Elegir entre varias con izquierda y derecha.
 * o: { label, nota, opciones: [[valor, texto]...] o función que las da, valor() → el de ahora, cambia(valor), mirar() al ponerle el cursor }.
 * Devuelve la fila, con `pintar()` para ponerla al día y `paso(±1)`.
 */
export function selector({ label, nota, opciones, valor, cambia, mirar }) {
  const [fila, texto] = marco("selector", "spinbutton", label, nota),
    marcas = el("span", "marcas"),
    todas = () => (typeof opciones === "function" ? opciones() : opciones),
    iz = flecha("iz"),
    de = flecha("de");
  fila.append(el("span", "fila-control", iz, el("span", "fila-caja", texto, marcas), de));
  fila.pintar = () => {
    const l = todas(),
      k = l.findIndex(([v]) => String(v) === String(valor()));
    texto.textContent = l[k]?.[1] ?? "";
    fila.setAttribute("aria-valuetext", texto.textContent);
    // Cuántas hay y en cuál está. Con muchas (los meses) no dice nada.
    const n = l.length <= 8 ? l.length : 0;
    if (marcas.childElementCount !== n) marcas.replaceChildren(...Array.from({ length: n }, () => el("i")));
    [...marcas.children].forEach((m, i) => m.classList.toggle("va", i === k));
  };
  fila.paso = (d) => {
    const l = todas(),
      k = l.findIndex(([v]) => String(v) === String(valor()));
    if (l.length < 2) return false;
    cambia(l[(k + d + l.length) % l.length][0]);
    fila.pintar();
    texto.animate?.([{ transform: `translateX(${d * 10}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: quieto() ? 0 : 140, easing: "ease-out" });
    return true;
  };
  iz.onclick = (e) => (e.stopPropagation(), fila.paso(-1) && sonar("cambia"));
  fila.onclick = () => fila.paso(1) && sonar("cambia");
  if (mirar) fila.addEventListener("focus", mirar);
  fila.pintar();
  return fila;
}
/**
 * Un número con izquierda y derecha, o arrastrando.
 * o: { label, nota, min, max, paso, valor(), cambia(v), suelta(v) al soltarlo, texto(v), extremos: [izquierda, derecha], mirar() }.
 */
export function deslizador({ label, nota, min, max, paso, valor, cambia, suelta, texto = String, extremos, mirar }) {
  const [fila, numero] = marco("deslizador", "slider", label, nota),
    riel = el("span", "riel", el("i")),
    // Con el teclado, de punta a punta en unos 40 toques como mucho.
    salto = Math.max(paso, Math.ceil((max - min) / 40 / paso) * paso);
  fila.append(el("span", "fila-control", numero, riel));
  if (extremos) fila.classList.add("ancho"), fila.append(el("span", "extremos", el("small", "", extremos[0]), el("small", "", extremos[1])));
  fila.setAttribute("aria-valuemin", min);
  fila.setAttribute("aria-valuemax", max);
  fila.pintar = () => {
    const v = +valor();
    numero.textContent = texto(v);
    fila.setAttribute("aria-valuenow", v);
    fila.setAttribute("aria-valuetext", numero.textContent);
    riel.style.setProperty("--k", (v - min) / (max - min));
    // Si el cero está adentro, la barra sale de ahí: se ve para qué lado se corrió.
    riel.style.setProperty("--o", min < 0 && max > 0 ? -min / (max - min) : 0);
  };
  const a = (v, fin) => {
    v = acotar(+(Math.round((v - min) / paso) * paso + min).toFixed(6), min, max);
    const igual = v === +valor();
    if (!igual) cambia(v);
    if (fin) suelta?.(v);
    fila.pintar();
    return !igual;
  };
  fila.paso = (d) => a(+valor() + d * salto, true);
  const desde = (e) => {
    const r = riel.getBoundingClientRect();
    return min + ((e.clientX - r.left) / r.width) * (max - min);
  };
  riel.onpointerdown = (e) => {
    riel.setPointerCapture(e.pointerId);
    a(desde(e));
    riel.onpointermove = (m) => a(desde(m));
  };
  riel.onlostpointercapture = () => ((riel.onpointermove = null), a(+valor(), true));
  if (mirar) fila.addEventListener("focus", mirar);
  fila.pintar();
  return fila;
}
/** Muestras de color. o: { colores: [[valor, css, nombre]...], valor(), cambia(valor), otro(valor) si además se puede elegir cualquiera }. */
export function muestras({ colores, valor, cambia, otro }) {
  const box = el("div", "muestras");
  for (const [v, css, nombre] of colores) {
    const b = el("button", "muestra");
    b.type = "button";
    b.dataset.color = v;
    b.style.setProperty("--color", css);
    b.setAttribute("aria-label", nombre);
    b.title = nombre;
    b.onclick = () => cambia(v);
    box.append(b);
  }
  let libre;
  if (otro) {
    libre = el("input", "muestra");
    libre.type = "color";
    libre.title = "Otro color";
    libre.setAttribute("aria-label", "Otro color");
    // `change` y no `input`: cada color rehace la malla del auto.
    libre.onchange = () => otro(parseInt(libre.value.slice(1), 16));
    box.append(libre);
  }
  box.pintar = () => {
    let esta = false;
    for (const b of box.querySelectorAll("button")) {
      const si = +b.dataset.color === valor();
      esta ||= si;
      b.setAttribute("aria-pressed", si);
    }
    if (libre) {
      libre.value = "#" + valor().toString(16).padStart(6, "0");
      libre.classList.toggle("va", !esta);
    }
  };
  box.pintar();
  return box;
}
/**
 * La ficha del auto, con lo de antes al lado. filas: [{ nombre, valor, antes, texto(v), mejor: "mas" | "menos", barra(v) → 0 a 1 }]; sin `antes`
 * (o igual), sólo el valor; sin `barra`, sólo el texto.
 */
export function ficha(box, filas) {
  box.classList.add("ficha");
  box.replaceChildren(
    ...filas.map(({ nombre, valor, antes = valor, texto = String, mejor = "mas", barra: b }) => {
      const cambio = texto(valor) !== texto(antes),
        d = el("div", "ficha-fila" + (cambio ? ((valor ?? Infinity) > (antes ?? Infinity) === (mejor === "mas") ? " sube" : " baja") : "")),
        num = el("b", "", cambio ? el("s", "", texto(antes)) : null, texto(valor));
      d.append(el("span", "", nombre), num);
      if (b) {
        const i = el("i"),
          k = acotar(b(valor), 0.02, 1),
          k0 = acotar(b(antes), 0.02, 1);
        i.style.setProperty("--a", Math.min(k, k0));
        i.style.setProperty("--b", Math.max(k, k0));
        d.append(i);
      }
      return d;
    }),
  );
}

// ---------- Vestir lo nativo ----------
const espiar = (n, prop, f) => {
  const d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(n), prop);
  Object.defineProperty(n, prop, {
    configurable: true,
    get: () => d.get.call(n),
    set: (v) => (d.set.call(n, v), queueMicrotask(f)),
  });
};
const avisar = (n, t) => n.dispatchEvent(new Event(t, { bubbles: true }));
/**
 * Pone la fila que corresponde en lugar de cada <label>Nombre <select | input checkbox | input range></label> de `raiz`. El control de
 * siempre queda, escondido: se lo sigue leyendo, escribiendo y escuchando igual (value, checked, onchange, oninput).
 * En el rango, data-paso es el salto con el teclado; un <output> en la misma etiqueta da el texto. En .opcion, el <small> pasa a ser la nota.
 */
export function vestir(raiz) {
  for (const n of raiz.querySelectorAll("label > select, label > input[type=checkbox], label > input[type=range]")) {
    if (n.dataset.vestido) continue;
    n.dataset.vestido = "si";
    const lab = n.parentElement,
      label = [...lab.childNodes].filter((q) => q.nodeType === 3).map((q) => q.textContent).join("").trim(),
      chica = lab.closest(".opcion")?.querySelector("small"),
      out = lab.querySelector("output"),
      base = { label, nota: chica?.textContent || lab.dataset.nota };
    let fila;
    if (n.type === "checkbox") {
      fila = selector({
        ...base,
        opciones: [["false", lab.dataset.no || "No"], ["true", lab.dataset.si || "Sí"]],
        valor: () => String(n.checked),
        cambia: (v) => ((n.checked = v === "true"), avisar(n, "change")),
      });
      espiar(n, "checked", () => fila.pintar());
    } else if (n.type === "range") {
      fila = deslizador({
        ...base,
        min: +n.min,
        max: +n.max,
        paso: +(n.dataset.paso || n.step || 1),
        valor: () => n.value,
        texto: out ? () => out.textContent : (v) => Math.round(100 * v / (+n.max || 1)) + " %",
        cambia: (v) => ((n.value = v), avisar(n, "input")),
        suelta: () => avisar(n, "change"),
      });
      espiar(n, "value", () => fila.pintar());
    } else {
      fila = selector({
        ...base,
        opciones: () => [...n.options].map((q) => [q.value, q.textContent]),
        valor: () => n.value,
        cambia: (v) => ((n.value = v), avisar(n, "change")),
      });
      espiar(n, "value", () => fila.pintar());
    }
    lab.classList.add("nativo");
    lab.setAttribute("aria-hidden", "true");
    n.tabIndex = -1;
    if (chica) chica.hidden = true;
    lab.after(fila);
  }
}

// ---------- Grupos ----------
/** Corre la tira para que se vea la solapa b, sin dejar otra cortada debajo de la tecla de la izquierda (se leía "cánica"). */
function corre(tira, b) {
  const teclas = [...tira.querySelectorAll("kbd")].filter((k) => k.offsetWidth), botones = [...tira.querySelectorAll("button")],
    // Lo que tapa la tecla: donde empieza la primera solapa con la tira sin correr.
    izq = botones[0].offsetLeft, der = (teclas.at(-1)?.offsetWidth || 0) + 12, medio = b.offsetLeft - (tira.clientWidth - b.offsetWidth) / 2;
  let x = 0;
  if (medio > 0) for (const q of botones) {
    const s = q.offsetLeft - izq;
    if (s > b.offsetLeft - izq) break;
    x = s;
    if (s >= medio && b.offsetLeft + b.offsetWidth - s < tira.clientWidth - der) break;
  }
  tira.scrollLeft = x;
}
/**
 * Parte una columna en grupos con su tira arriba: los hijos con data-grupo="Nombre". Q y E (LB y RB) pasan de uno a otro. Se puede volver a
 * llamar si se agregó alguno. Devuelve { ir(nombre), paso(±1) } y lo deja en caja.grupos.
 */
export function grupos(caja, alCambiar) {
  const todos = [...caja.querySelectorAll("[data-grupo]")],
    tira = caja.querySelector(".tira") || el("div", "tira"),
    nombres = [...new Set(todos.map((g) => g.dataset.grupo))];
  let va = caja.dataset.va && nombres.includes(caja.dataset.va) ? caja.dataset.va : nombres[0];
  tira.setAttribute("role", "tablist");
  const g = {
    ir(n, llamar = true) {
      va = caja.dataset.va = n;
      for (const q of todos) q.hidden = q.dataset.grupo !== n;
      for (const b of tira.querySelectorAll("button")) b.setAttribute("aria-selected", b.textContent === n);
      const b = tira.querySelector("[aria-selected=true]");
      if (b) corre(tira, b);
      caja.querySelector(".columna, .cuerpo")?.scrollTo?.(0, 0);
      if (llamar) alCambiar?.(n);
    },
    paso(d) {
      g.ir(nombres[(nombres.indexOf(va) + d + nombres.length) % nombres.length]);
      sonar("cambia");
      return true;
    },
    get va() {
      return va;
    },
  };
  tira.replaceChildren(
    el("kbd", "solo-teclado", "Q"),
    el("kbd", "solo-mando", "LB"),
    ...nombres.map((n) => {
      const b = el("button", "", n);
      b.type = "button";
      b.tabIndex = -1;
      b.setAttribute("role", "tab");
      b.onclick = () => (g.ir(n), sonar("cambia"));
      return b;
    }),
    el("kbd", "solo-teclado", "E"),
    el("kbd", "solo-mando", "RB"),
  );
  if (!tira.parentElement) (caja.querySelector("header") || caja.firstElementChild).after(tira);
  // Si quedan solapas a la derecha, la última que asoma se apaga antes de la tecla (style.css). A la izquierda, con la tira corrida hasta el
  // final la que cae a medias abajo de la Q no se muestra: se leía "edas" por Ruedas.
  if (!tira.mide) {
    tira.mide = () => {
      const x = tira.scrollLeft,
        botones = tira.querySelectorAll("button"),
        izq = botones[0]?.offsetLeft;
      tira.classList.toggle("sigue", x + tira.clientWidth < tira.scrollWidth - 2);
      for (const b of botones) b.classList.toggle("tapada", b.offsetLeft - x < izq - 6);
    };
    tira.addEventListener("scroll", tira.mide, { passive: true });
    new ResizeObserver(tira.mide).observe(tira);
  }
  caja.grupos = g;
  g.ir(va, false);
  return g;
}

// ---------- Sonidos ----------
let salida = () => null;
/** da(): { ctx, on } del juego (sound.js). Van directo a la salida: con el menú abierto el resto está callado. */
export const conSonido = (da) => (salida = da);
const TONOS = {
  // [frecuencia, a cuál baja o sube, dura, volumen]
  mueve: [[520, 480, 0.035, 0.035]],
  cambia: [[660, 700, 0.04, 0.045]],
  elige: [[440, 460, 0.05, 0.06], [880, 900, 0.07, 0.035, 0.03]],
  vuelve: [[420, 330, 0.07, 0.05]],
  no: [[190, 170, 0.09, 0.06]],
};
let ultimo = 0;
export function sonar(cual) {
  const s = salida(),
    ctx = s?.on && s.ctx;
  if (!ctx || ctx.state !== "running" || ctx.currentTime - ultimo < 0.03) return;
  ultimo = ctx.currentTime;
  const nivel = s.nivel ?? 1;
  for (const [f, g, dura, vol, espera = 0] of TONOS[cual] || []) {
    const t = ctx.currentTime + espera,
      o = ctx.createOscillator(),
      b = ctx.createBiquadFilter(),
      v = ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(g, t + dura);
    b.type = "lowpass";
    b.frequency.value = 2400;
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * nivel), t + 0.004);
    v.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    o.connect(b).connect(v).connect(ctx.destination);
    o.start(t);
    o.stop(t + dura + 0.02);
  }
}

// ---------- Teclado, mouse o joystick ----------
const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let aparato = "";
/** Con qué se está jugando: decide qué teclas se muestran (.solo-teclado, .solo-mando). */
export function usando(que) {
  if (que === aparato) return;
  document.body.dataset.usa = aparato = que;
}
const TEXTO = "input:not([type=range],[type=checkbox],[type=color],[type=file]), textarea",
  ENFOCABLE = 'button, a[href], input, select, summary, [tabindex="0"]';

/**
 * El cursor del menú. raiz(): dónde se mueve; o: { atras(), cerrar(), extra(botones, ejes, dt) lo propio de cada pantalla }.
 */
export class Cursor {
  constructor(raiz, o) {
    this.raiz = raiz;
    this.o = o;
    this.andando = false;
    this.antes = [];
    this.rep = null;
    addEventListener("keydown", (e) => this.tecla(e), { capture: true });
    // El mouse mueve el mismo cursor: hay uno solo. No mientras se escribe.
    addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse" && (e.movementX || e.movementY)) usando("teclado");
      if (!this.andando || e.pointerType !== "mouse" || (!e.movementX && !e.movementY) || document.activeElement?.matches?.(TEXTO)) return;
      const n = e.target.closest?.(ENFOCABLE);
      if (n && n !== document.activeElement && this.sirve(n)) this.poner(n, true);
    });
  }
  empezar() {
    if (this.andando) return;
    this.andando = true;
    // Lo que ya venía apretado no cuenta.
    this.antes = [...(this.mando()?.buttons || [])].map((b) => b.pressed);
    this.reloj = performance.now();
    const cuadro = () => {
      if (!this.andando) return;
      this.leer();
      requestAnimationFrame(cuadro);
    };
    requestAnimationFrame(cuadro);
  }
  parar() {
    this.andando = false;
  }
  sirve(n) {
    return n.tabIndex >= 0 && !n.disabled && !n.closest("fieldset:disabled, .nativo, .leaflet-container") && n.getClientRects().length > 0 && this.raiz().contains(n);
  }
  todos() {
    return [...this.raiz().querySelectorAll(ENFOCABLE)].filter((n) => this.sirve(n));
  }
  poner(n, callado) {
    if (!n) return;
    n.focus({ preventScroll: true });
    if (!callado) n.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  /** El cursor en `n`, o en lo primero que haya. */
  primero(n) {
    this.poner((n && this.sirve(n) && n) || this.todos()[0]);
  }
  mover(dir) {
    const va = document.activeElement,
      l = this.todos();
    // Una pantalla sólo para leer (Controles, las marcas): se corre la hoja. La flecha no hacía nada.
    if (!l.length) {
      const hoja = this.raiz().querySelector(".cuerpo");
      if (dir === "arriba" || dir === "abajo") hoja?.scrollBy({ top: (dir === "abajo" ? 1 : -1) * hoja.clientHeight * 0.3, behavior: quieto() ? "auto" : "smooth" });
      return;
    }
    if (!l.includes(va)) return this.poner(l[0]), sonar("mueve");
    if ((dir === "iz" || dir === "de") && va.paso) return void sonar(va.paso(dir === "de" ? 1 : -1) ? "cambia" : "no");
    // Un enlace partido en dos renglones ocupa dos cajas: se sale por la última y se entra por la primera.
    const vertical = dir === "arriba" || dir === "abajo",
      s = dir === "abajo" || dir === "de" ? 1 : -1,
      caja = (n, k) => [...n.getClientRects()].at(k),
      r = caja(va, s > 0 ? -1 : 0);
    let mejor = null,
      dist = Infinity;
    for (const n of l) {
      if (n === va) continue;
      const q = caja(n, s > 0 ? 0 : -1),
        // Lo que se avanza en la dirección, y lo que queda corrido de costado (cero si se enfrentan).
        a = vertical ? (s > 0 ? q.top - r.bottom : r.top - q.bottom) : s > 0 ? q.left - r.right : r.left - q.right,
        c = vertical ? Math.max(0, q.left - r.right, r.left - q.right) : Math.max(0, q.top - r.bottom, r.top - q.bottom),
        m = vertical ? Math.abs(q.left - r.left) : Math.abs(q.top + q.height / 2 - r.top - r.height / 2);
      if (a < -3) continue;
      const d = Math.max(0, a) + 3 * c + 0.05 * m;
      if (d < dist) (dist = d), (mejor = n);
    }
    // Una columna sola da la vuelta.
    if (!mejor && vertical && this.raiz().dataset.vuelta !== undefined) mejor = s > 0 ? l[0] : l.at(-1);
    if (mejor) this.poner(mejor), sonar("mueve");
  }
  aceptar() {
    const n = document.activeElement;
    if (!this.todos().includes(n)) return this.primero();
    if (n.matches(TEXTO)) return;
    if (!n.paso) sonar("elige");
    n.click();
  }
  atras() {
    sonar("vuelve");
    this.o.atras();
  }
  grupo(d) {
    const g = this.raiz().grupos;
    if (!g) return false;
    g.paso(d);
    this.primero(this.raiz().querySelector(".cuerpo " + "[tabindex='0'], .cuerpo button"));
    return true;
  }
  tecla(e) {
    usando("teclado");
    if (!this.andando || e.ctrlKey || e.altKey || e.metaKey) return;
    const escribe = e.target.matches?.(TEXTO),
      dir = { ArrowUp: "arriba", ArrowDown: "abajo", ArrowLeft: "iz", ArrowRight: "de" }[e.code] || (!escribe && { KeyW: "arriba", KeyS: "abajo", KeyA: "iz", KeyD: "de" }[e.code]);
    let mio = true;
    if (e.code === "Escape") !e.repeat && this.atras();
    else if (dir && !(escribe && (dir === "iz" || dir === "de")) && !e.target.closest?.(".leaflet-container")) this.mover(dir);
    else if (!escribe && (e.code === "KeyQ" || e.code === "KeyE")) mio = this.grupo(e.code === "KeyE" ? 1 : -1);
    else if (e.code === "Enter" && !escribe) !e.repeat && this.aceptar();
    else if (e.code === "Space" && !escribe) !e.repeat && this.aceptar();
    else mio = false;
    if (mio) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }
  mando() {
    return [...(navigator.getGamepads?.() || [])].find((g) => g?.connected && g.buttons.length > 9);
  }
  leer() {
    const g = this.mando(),
      ahora = performance.now(),
      dt = Math.min(0.1, (ahora - this.reloj) / 1000);
    this.reloj = ahora;
    if (!g) return;
    const b = g.buttons.map((q) => q.pressed),
      [x = 0, y = 0] = g.axes;
    if (b.some(Boolean) || g.axes.some((a) => Math.abs(a) > 0.4)) usando("mando");
    const dir = b[12] || y < -0.55 ? "arriba" : b[13] || y > 0.55 ? "abajo" : b[14] || x < -0.55 ? "iz" : b[15] || x > 0.55 ? "de" : null;
    if (dir !== this.rep?.dir) this.rep = dir && { dir, t: ahora + 380 };
    else if (dir && ahora > this.rep.t) (this.rep.t = ahora + 90), this.mover(dir);
    const antes = this.antes;
    this.antes = b;
    if (dir && this.rep.t === ahora + 380) this.mover(dir);
    if (toco(b, antes, 0)) this.aceptar();
    if (toco(b, antes, 1)) return this.atras();
    if (toco(b, antes, 4)) this.grupo(-1);
    if (toco(b, antes, 5)) this.grupo(1);
    if (toco(b, antes, 9)) return this.o.cerrar();
    this.o.extra?.({ b, toca: (i) => toco(b, antes, i), ejes: g.axes, gatillo: (g.buttons[7]?.value || 0) - (g.buttons[6]?.value || 0) }, dt);
  }
}
const toco = (b, antes, i) => b[i] && !antes[i];
