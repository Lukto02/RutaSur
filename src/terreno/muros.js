// Muros de contención y defensas metálicas de las rutas de montaña. El relieve (montana.js) corta y rellena la ladera con
// una pendiente límite; donde aun así queda más parada de lo que aguanta la tierra, en la ruta hay un muro: de gaviones
// en el noroeste, los Andes y la Patagonia, de piedra en las sierras y de hormigón en el resto. Del lado del vacío, en el
// asfalto, la defensa de doble onda; en el ripio, un parapeto de piedra donde hay muro abajo.
// Lo que choca (defensas.js) sale de los mismos puntos que lo dibujado.
import * as T from "three";
import { at, chains } from "../rutas/roadside-plan.js";

const PASO = 4,
  BANQUINA = 1.25,
  // Pendientes (m por metro) desde las que va muro; con menos es talud de tierra o roca.
  // La roca firme queda a la vista (casi todos los cortes de ruta): el muro va en lo más parado, o antes si arriba pasa
  // otra calzada (el otro brazo de una herradura).
  CORTE = 1.95,
  CORTE_CON_RUTA = 1.4,
  TALUD = 1.05,
  ALTO = 3, // de a hiladas de 1 m
  CLASES = new Set(["trunk", "primary", "secondary", "tertiary"]);
export const TIPOS = { gavion: 0, piedra: 1, hormigon: 2 };
const POR_BIOMA = { puna: 0, altosAndes: 0, monte: 0, yungas: 0, bosque: 0, estepa: 0, serrano: 1, pastizal: 1 };
export const tipoDeMuro = (bioma) => POR_BIOMA[bioma] ?? 2;

/** Tramos [a, b] (índices) donde `v` es cierto: se tapan huecos de hasta `hueco` y se sacan los de menos de `min`. */
export function rachas(v, min, hueco) {
  const out = [];
  for (let k = 0; k < v.length; k++) {
    if (!v[k]) continue;
    const u = out.at(-1);
    if (u && k - u[1] <= hueco + 1) u[1] = k;
    else out.push([k, k]);
  }
  return out.filter(([a, b]) => b - a + 1 >= min);
}

/**
 * Dónde va cada cosa. abajo: también los muros del lado del vacío y el parapeto del ripio. Apagado: en la Cuesta del Obispo
 * asomaban pedazos por la ladera del brazo de abajo. roads: con ancho [4], campo (campo-ruta.js), dirt, bridge; height(x, z): lo que se pisa;
 * metalica: false si las defensas ya las pone rutas-detalle.js; inside(x, z): de esta tesela; libre(x, z, pad): sin otra calzada ni casa. Devuelve [{ que: "corte" | "talud" |
 * "defensa", dirt, puntos: [{ x, z, nx, nz, hw, y, k }] }]: (nx, nz) hacia afuera de la ruta, k el alto (0 a 1) en las puntas.
 */
export function* planMuros({ roads, height, inside, libre, abajo = false, metalica = true }) {
  const out = [];
  const rutas = chains(roads, (r) => CLASES.has(r[5]) && !r.ramp && !r.bridge && !r.viaduct && !r.bajo && (r.campo ?? 1) > 0.5);
  for (const c of rutas) {
    if (c.length < 24) continue;
    const n = Math.floor(c.length / PASO),
      P = [];
    for (let k = 0; k <= n; k++) {
      const d = k * PASO,
        p = at(c, d),
        a = at(c, d - 3),
        b = at(c, d + 3),
        L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      P.push({ x: p.x, z: p.z, dx: (b.x - a.x) / L, dz: (b.z - a.z) / L, hw: p.seg[4] / 2 });
      if ((k & 63) === 63) yield true;
    }
    for (const s of [-1, 1]) {
      const corte = [],
        talud = [],
        vacio = [];
      const L = P.map((p, k) => {
        const nx = -s * p.dz,
          nz = s * p.dx,
          H = (o) => height(p.x + nx * (p.hw + o), p.z + nz * (p.hw + o)),
          q = { x: p.x, z: p.z, nx, nz, hw: p.hw, y: height(p.x + nx * p.hw, p.z + nz * p.hw) };
        const ok = inside(p.x, p.z) && libre(p.x + nx * (p.hw + 2.2), p.z + nz * (p.hw + 2.2), 1.2);
        const lejos = q.y - H(8);
        corte[k] = ok && H(6) - q.y > 2.6 && H(6) - H(3) > 3 * (H(6) - H(3) > 3 * CORTE_CON_RUTA && !libre(p.x + nx * (p.hw + 10), p.z + nz * (p.hw + 10), 5) ? CORTE_CON_RUTA : CORTE);
        talud[k] = abajo && ok && q.y - H(4.5) > 2.2 && H(1.4) - H(4.4) > TALUD * 3;
        // La curva hacia el otro lado (este es el de afuera), con radio de menos de 250 m.
        const a = P[Math.max(0, k - 4)],
          b = P[Math.min(n, k + 4)],
          afuera = (a.dx * b.dz - a.dz * b.dx) * -s > 0.12;
        vacio[k] = ok && !c.segs[0].dirt && q.y - H(3) > 0.8 && (lejos > 7 || (lejos > 3.5 && afuera));
        return q;
      });
      yield true;
      for (const [que, v, min, hueco] of [["corte", corte, 4, 2], ["talud", talud, 4, 2]])
        for (const [a, b] of rachas(v, min, hueco)) {
          out.push({ que, dirt: !!c.segs[0].dirt, puntos: L.slice(a, b + 1).map((q, k, l) => ({ ...q, k: Math.min(1, (Math.min(k, l.length - 1 - k) + 1) / 3) })) });
          // Donde el muro baja, la defensa sigue.
          if (que === "talud" && !c.segs[0].dirt) for (let k = a; k <= b; k++) vacio[k] = true;
        }
      // La defensa no se corta en la tesela de al lado ni frente a un camino que entra.
      if (metalica) for (const [a, b] of rachas(vacio, 7, 4)) {
        const puntos = L.slice(a, b + 1);
        if (puntos.every((q) => inside(q.x, q.z) && libre(q.x + q.nx * (q.hw + 1), q.z + q.nz * (q.hw + 1), 0.6))) out.push({ que: "defensa", puntos });
      }
    }
  }
  return out;
}

/**
 * Los dibuja. muro y metal: Batch (world.js) con quad(a, b, c, d, color, w, h); tri con uv. suelo(x, z): lo dibujado.
 * defensas: Defensas donde se anota lo que choca. colores: { muro, tipo }.
 */
export function* murosSteps({ roads, height, suelo = height, inside, libre, muro, metal, defensas, tipo, color, abajo, metalica }) {
  const plan = yield* planMuros({ roads, height, inside, libre, abajo, metalica });
  const pt = (q, o, y) => [q.x + q.nx * (q.hw + o), y, q.z + q.nz * (q.hw + o)];
  const lado = [];
  const cara = (a, b, c, d, u0, u1, v0, v1) => {
    // Para afuera de la ruta o hacia ella da igual: el material es de dos caras y la normal mira a la cámara.
    const m = tipo * 100;
    muro.tri(a, b, c, color, [u0, m + v0, u1, m + v0, u1, m + v1]);
    muro.tri(a, c, d, color, [u0, m + v0, u1, m + v1, u0, m + v1]);
  };
  const choca = (q, r, o, grueso) => {
    const a = pt(q, o, 0),
      b = pt(r, o, 0);
    defensas.add(a[0], a[2], b[0], b[2], grueso, (q.y + r.y) / 2);
  };
  for (const { que, dirt, puntos } of plan) {
    let u = 0;
    lado.length = 0;
    for (const q of puntos) {
      const H = (o) => suelo(q.x + q.nx * (q.hw + o), q.z + q.nz * (q.hw + o));
      if (que === "corte") {
        // Al pie del corte, pasada la cuneta: la cara va por delante de la ladera y arriba llega hasta ella.
        const pie = BANQUINA + 1.45,
          y = Math.min(H(pie), q.y);
        let o = pie + 0.6;
        const tope = () => y + Math.max(0.6, ALTO * q.k);
        while (o < pie + 5 && H(o) < tope()) o += 0.2;
        lado.push({ q, pie, y, alto: Math.min(ALTO * q.k, H(o) - y + 0.4), fin: o + 0.3 });
      } else if (que === "talud") {
        const y = q.y - 0.12;
        let o = BANQUINA + 0.5;
        while (o < BANQUINA + 2.6 && H(o) > y - 2.6 * q.k) o += 0.15;
        lado.push({ q, pie: o, y, base: H(o) - 0.5 });
      } else lado.push({ q });
    }
    for (let k = 1; k < lado.length; k++) {
      const A = lado[k - 1],
        B = lado[k],
        a = A.q,
        b = B.q,
        L = Math.hypot(b.x + b.nx * (b.hw + 2) - a.x - a.nx * (a.hw + 2), b.z + b.nz * (b.hw + 2) - a.z - a.nz * (a.hw + 2));
      // Por adentro de una horquilla los puntos se cruzan: ahí no entra.
      if ((b.x - a.x) * -a.nz + (b.z - a.z) * a.nx === 0 || L < 0.5) continue;
      const v = u + L;
      if (que === "corte") {
        const filas = tipo === 2 ? 1 : ALTO,
          paso = tipo === 2 ? 0.25 : 0.32;
        let oa = A.pie,
          ob = B.pie,
          ya = A.y - 0.5,
          yb = B.y - 0.5;
        for (let f = 0; f < filas; f++) {
          const ta = A.y + (A.alto * (f + 1)) / filas,
            tb = B.y + (B.alto * (f + 1)) / filas,
            incl = tipo === 2 ? paso : 0.04;
          cara(pt(a, oa, ya), pt(b, ob, yb), pt(b, ob + incl, tb), pt(a, oa + incl, ta), u, v, f ? 0 : -0.5, A.alto / filas);
          const fin = f === filas - 1;
          cara(pt(a, oa + incl, ta), pt(b, ob + incl, tb), pt(b, fin ? B.fin : ob + paso, tb), pt(a, fin ? A.fin : oa + paso, ta), u, v, 0, fin ? A.fin - oa : paso);
          // El primer y el último paño, tapados de costado.
          if (k === 1) cara(pt(a, oa + incl, ta), pt(a, A.fin, ta), pt(a, A.fin, ya), pt(a, oa, ya), 0, 1, 0, 1);
          if (k === lado.length - 1) cara(pt(b, ob + incl, tb), pt(b, B.fin, tb), pt(b, B.fin, yb), pt(b, ob, yb), 0, 1, 0, 1);
          oa += paso;
          ob += paso;
          ya = ta;
          yb = tb;
        }
        choca(a, b, (A.pie + B.pie) / 2 + 0.25, 0.25);
      } else if (que === "talud") {
        // Coronamiento desde la banquina y la cara de afuera, hasta el suelo.
        cara(pt(a, BANQUINA - 0.2, a.y - 0.06), pt(b, BANQUINA - 0.2, b.y - 0.06), pt(b, B.pie, B.y), pt(a, A.pie, A.y), u, v, 0, A.pie - BANQUINA);
        cara(pt(a, A.pie, A.y), pt(b, B.pie, B.y), pt(b, B.pie + 0.12, B.base), pt(a, A.pie + 0.12, A.base), u, v, A.y - A.base, 0);
        if (k === 1) cara(pt(a, BANQUINA - 0.2, a.y - 0.06), pt(a, A.pie, A.y), pt(a, A.pie, A.base), pt(a, BANQUINA - 0.2, A.base), 0, 1, 0, 1);
        if (k === lado.length - 1) cara(pt(b, BANQUINA - 0.2, b.y - 0.06), pt(b, B.pie, B.y), pt(b, B.pie, B.base), pt(b, BANQUINA - 0.2, B.base), 0, 1, 0, 1);
        if (dirt) {
          // Parapeto de piedra de 55 cm.
          const o = BANQUINA - 0.15,
            g = 0.4,
            m = TIPOS.piedra * 100,
            Q = (p0, p1, p2, p3, v0, v1) => {
              muro.tri(p0, p1, p2, color, [u, m + v0, v, m + v0, v, m + v1]);
              muro.tri(p0, p2, p3, color, [u, m + v0, v, m + v1, u, m + v1]);
            };
          for (const e of [o, o + g]) Q(pt(a, e, a.y - 0.3), pt(b, e, b.y - 0.3), pt(b, e, b.y + 0.55), pt(a, e, a.y + 0.55), -0.3, 0.55);
          Q(pt(a, o, a.y + 0.55), pt(b, o, b.y + 0.55), pt(b, o + g, b.y + 0.55), pt(a, o + g, a.y + 0.55), 0, g);
          choca(a, b, o + g / 2, g / 2);
        }
      } else {
        const o = 0.95,
          R = (q, e, h) => pt(q, o + e, q.y + h);
        metal.quad(R(a, 0, 0.5), R(b, 0, 0.5), R(b, -0.05, 0.6), R(a, -0.05, 0.6), 0xaab0b3);
        metal.quad(R(a, -0.05, 0.6), R(b, -0.05, 0.6), R(b, 0.02, 0.66), R(a, 0.02, 0.66), 0x8d9396);
        metal.quad(R(a, 0.02, 0.66), R(b, 0.02, 0.66), R(b, -0.05, 0.72), R(a, -0.05, 0.72), 0xb6bcbf);
        metal.quad(R(a, -0.05, 0.72), R(b, -0.05, 0.72), R(b, 0, 0.82), R(a, 0, 0.82), 0xaab0b3);
        const w = 0.06;
        metal.quad(R(a, 0.05, -0.4), R(a, 0.17, -0.4), R(a, 0.17, 0.78), R(a, 0.05, 0.78), 0x5d6163);
        const tx = -a.nz * w,
          tz = a.nx * w,
          c0 = R(a, 0.12, -0.4),
          c1 = R(a, 0.12, 0.78);
        metal.quad([c0[0] - tx, c0[1], c0[2] - tz], [c0[0] + tx, c0[1], c0[2] + tz], [c1[0] + tx, c1[1], c1[2] + tz], [c1[0] - tx, c1[1], c1[2] - tz], 0x6f7375);
        // Las puntas bajan a tierra.
        if (k === 1 || k === lado.length - 1) {
          const q = k === 1 ? a : b,
            z = k === 1 ? -1 : 1,
            g = [q.nz * -z * 2.2, q.nx * z * 2.2],
            s = Math.sign((b.x - a.x) * -a.nz + (b.z - a.z) * a.nx) || 1,
            baja = (p, h) => [p[0] + g[0] * s, p[1] + h, p[2] + g[1] * s];
          metal.quad(R(q, 0, 0.5), baja(R(q, 0, 0.5), -0.7), baja(R(q, 0, 0.82), -0.7), R(q, 0, 0.82), 0xaab0b3);
        }
        choca(a, b, o + 0.04, 0.09);
      }
      u = v;
    }
    yield true;
  }
  return plan;
}

/** Material de los muros: piedras o tablas de encofrado calculadas en el shader, en metros (uv), con luz por piedra. */
export function materialMuro(common = {}) {
  const m = new T.MeshLambertMaterial({ ...common, vertexColors: true, side: T.DoubleSide });
  m.customProgramCacheKey = () => "muroMontana";
  m.onBeforeCompile = (s) => {
    s.vertexShader = "varying vec2 muroUV;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n muroUV=uv;");
    s.fragmentShader =
      `varying vec2 muroUV;
       vec2 mh(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
       float mn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mh(i).x,mh(i+vec2(1,0)).x,f.x),mix(mh(i+vec2(0,1)).x,mh(i+1.).x,f.x),f.y); }
       // x: distancia a la junta; y: tono de la piedra; zw: hacia dónde mira la cara de la piedra.
       vec4 piedras(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,t=0.; vec2 d=vec2(0.);
         for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),h=mh(i+g),r=g+.15+.7*h-f; float q=dot(r,r); if(q<a){ b=a; a=q; t=h.x; d=r; } else b=min(b,q); }
         return vec4(sqrt(b)-sqrt(a),t,-d); }\n` +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        { float tipo=floor((muroUV.y+10.)/100.); vec2 p=vec2(muroUV.x,muroUV.y-tipo*100.);
          float lejos=smoothstep(25.,90.,length(vViewPosition)); vec3 c=diffuseColor.rgb;
          if(tipo<1.5){
            float gav=1.-step(.5,tipo); vec4 k=piedras(p*mix(vec2(2.6,3.1),vec2(5.2,6.),gav));
            float junta=smoothstep(.03,.2,k.x);
            float luz=1.+.55*clamp(k.w,-.6,.6)+.2*clamp(k.z,-.6,.6);
            vec3 cerca=c*(.62+.7*k.y)*luz*mix(mix(.75,.22,gav),1.,junta)*(.85+.3*mn(p*23.));
            c=mix(cerca,c*.8,lejos);
            if(gav>.5){ // canastos de 2 m y la malla de alambre
              float caja=min(abs(fract(p.x/2.+.5)-.5)*2.,min(abs(p.y),abs(p.y-1.)));
              c*=mix(1.,.55+.45*smoothstep(.02,.07,caja),1.-lejos*.6);
              vec2 q=abs(fract(vec2(p.x+p.y,p.x-p.y)/.16)-.5); float al=1.-smoothstep(.0,.035,min(q.x,q.y));
              c=mix(c,vec3(.32,.33,.33),al*.45*(1.-smoothstep(5.,18.,length(vViewPosition)))); }
          } else {
            // Hormigón: juntas cada 3 m, tablas del encofrado y chorreaduras.
            float j=smoothstep(.0,.03,abs(fract(p.x/3.+.5)-.5)*3.),t=smoothstep(.0,.012,abs(fract(p.y/.6+.5)-.5)*.6);
            c*=mix(.45,1.,j)*mix(.86,1.,t)*(.8+.22*mn(p*vec2(1.7,.35))+.14*mn(p*9.));
            c*=1.-.3*smoothstep(.35,.8,mn(vec2(p.x*2.3,p.y*.25+7.)))*smoothstep(0.,2.,p.y);
          }
          diffuseColor.rgb=c*(.82+.36*mn(muroUV/2.7)); }`,
      );
  };
  return m;
}
