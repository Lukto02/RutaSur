// Lo que se dibuja del agua: mar, ríos y lagos (la malla de agua.js), los cauces de los arroyos, el agua de lejos, el
// murallón con baranda de las ciudades y los juncos. Una sola pasada: el reflejo del cielo, las olas y la rompiente salen
// del sombreador, sin volver a dibujar la escena (la placa es una Intel integrada).
//
// Antes el agua iba en el lote de la calle con un color marca (0x1f4552) para todo el país: el Río de la Plata salía azul, el
// mar quieto como un vidrio y sin rompiente.
import { AFUERA, distCentro, NIVEL, pesoCentro } from "../centro/centro.js";
import * as T from "three";
import { rainUniforms } from "../cielo/rain.js";
import { zonedInstances } from "../graficos/instancing.js";
import { aspecto, BAJA_CENTRO, mallaPasos, meseta, TOPE } from "./agua.js";

// Olas: la pendiente (r, g) de una suma de ondas que se repite cada 256 texeles, y en b un encaje para la espuma. Una
// textura con mipmaps no titila lejos, donde las olas miden menos que un píxel.
let waves = null;
export function texturaOlas(n = 256) {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    list = [];
  for (let k = 0; k < 26; k++) {
    // Rumbos en un abanico de ±60°: el viento.
    const f = 2 + Math.floor(rand() ** 1.6 * 22),
      a = 0.5 + (rand() - 0.5) * 2.1,
      kx = Math.round(Math.cos(a) * f),
      kz = Math.round(Math.sin(a) * f);
    if (kx || kz) list.push([kx, kz, rand() * 6.28, 1 / Math.hypot(kx, kz) ** 0.9]);
  }
  const dots = Array.from({ length: 90 }, () => [rand() * n, rand() * n]),
    gx = new Float32Array(n * n),
    gz = new Float32Array(n * n),
    lace = new Float32Array(n * n);
  let top = 0;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let u = 0,
        v = 0;
      for (const [kx, kz, ph, amp] of list) {
        const c = Math.cos(((kx * i + kz * j) / n) * 2 * Math.PI + ph) * amp;
        u += c * kx;
        v += c * kz;
      }
      const p = j * n + i;
      gx[p] = u;
      gz[p] = v;
      top = Math.max(top, Math.abs(u), Math.abs(v));
      // Celdas de Voronoi: el borde entre dos puntos es el hilo de espuma.
      let a = 1e9,
        b = 1e9;
      for (const [x, z] of dots) {
        let dx = Math.abs(x - i),
          dz = Math.abs(z - j);
        if (dx > n / 2) dx = n - dx;
        if (dz > n / 2) dz = n - dz;
        const d = dx * dx + dz * dz;
        if (d < a) (b = a), (a = d);
        else if (d < b) b = d;
      }
      lace[p] = Math.max(0, 1 - (Math.sqrt(b) - Math.sqrt(a)) / 9);
    }
  const data = new Uint8Array(n * n * 4);
  for (let p = 0; p < n * n; p++) data.set([127.5 + (127 * gx[p]) / top, 127.5 + (127 * gz[p]) / top, 255 * lace[p], 255], p * 4);
  const t = new T.DataTexture(data, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
// El cielo que se refleja: el mismo de main.js (hora y clima). Sin él (pruebas), el de la tarde.
const cielo = (k, r, g, b) => {
  const d = new T.Vector3(r, g, b);
  return {
    get value() {
      return globalThis.__sky?.material?.uniforms?.[k]?.value ?? d;
    },
  };
};
const uniforms = {
  aguaCenit: cielo("zenith", 0.022, 0.1, 0.5),
  aguaMedio: cielo("middle", 0.075, 0.25, 0.85),
  aguaHorizonte: cielo("horizon", 0.24, 0.48, 1.05),
  aguaNubes: { get value() { return Math.max(0, globalThis.__sky?.material?.uniforms?.clouds?.value ?? 0.25); } },
  aguaNube: cielo("cloudLight", 1, 1, 1),
  aguaCerca: { value: Array.from({ length: 16 }, () => new T.Vector4(0, 0, -1, -1)) },
};
// playo: los arroyos angostos, transparentes: el fondo es el terreno de verdad (o el camino, en un vado).
function material(lejos, playo = false) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, transparent: playo, depthWrite: !playo });
  if (lejos) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  m.name = lejos ? "agua lejos" : playo ? "arroyo" : "agua";
  m.customProgramCacheKey = () => (lejos ? "aguaLejos" : playo ? "aguaPlaya" : "agua");
  m.onBeforeCompile = (s) => {
    waves ??= texturaOlas();
    Object.assign(s.uniforms, uniforms, { aguaOlas: { value: waves }, rainTime: rainUniforms.rainTime, wet: rainUniforms.wet });
    s.vertexShader =
      "attribute vec4 agua; varying vec4 vAgua; varying vec3 aguaPos; uniform float rainTime;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 // La ola que sube por la playa: unos centímetros, cerca de la orilla del mar.
 transformed.y+=agua.z*.11*sin(rainTime*.75+position.x*.021+position.z*.017)*(1.-smoothstep(4.,22.,agua.x));
 vAgua=agua; aguaPos=transformed;`,
      );
    s.fragmentShader =
      `varying vec4 vAgua; varying vec3 aguaPos; uniform sampler2D aguaOlas; uniform float rainTime, wet, aguaNubes;
 uniform vec3 aguaCenit, aguaMedio, aguaHorizonte, aguaNube; ${lejos ? "uniform vec4 aguaCerca[16];" : ""}\n` +
      s.fragmentShader
        .replace("void main() {", lejos ? "void main() {\n for(int k=0;k<16;k++){ vec4 r=aguaCerca[k]; if(aguaPos.x>r.x&&aguaPos.x<r.z&&aguaPos.z>r.y&&aguaPos.z<r.w) discard; }" : "void main() {")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 {
  float t=rainTime,sd=vAgua.x,ole=vAgua.y,esp=vAgua.z;
  vec2 p=aguaPos.xz;
  vec3 toEye=cameraPosition-aguaPos; float dist=length(toEye); vec3 V=toEye/max(dist,.01);
  // Tres tamaños de ola que corren a distinta velocidad.
  vec3 w1=texture2D(aguaOlas,p/19.+t*vec2(.022,.014)).rgb,w2=texture2D(aguaOlas,p.yx/7.3+t*vec2(-.03,.045)).rgb;
  vec2 w3=texture2D(aguaOlas,p/83.+t*vec2(.006,.009)).rg;
  vec2 n=(w1.rg-.5)*1.1+(w2.gr-.5)*.7+(w3-.5)*1.2;
  n*=.1+.42*ole+.12*wet;
  // Manchas de viento y de corriente: el agua no es pareja.
  float mancha=texture2D(aguaOlas,p/410.+t*.001).r*.6+texture2D(aguaOlas,p.yx/173.).g*.4;
  vec3 N=normalize(vec3(-n.x,1.,-n.y));
  // El fondo se ve cerca de la orilla; en lo turbio, casi nada.
  // Lo turbio (barro en suspensión) refleja menos cielo: el Plata y el Paraná se ven marrones y no arena.
  vec3 body=diffuseColor.rgb*(.8+.4*mancha)*mix(.7,1.,smoothstep(0.,.3,vAgua.w));
  float shore=exp(-max(sd,0.)*mix(.75,.16,vAgua.w));
  // El fondo: arena y piedras, que se mueven apenas con la ola.
  vec2 fp=p+n*.25; float piedra=texture2D(aguaOlas,fp/2.9).b*.6+texture2D(aguaOlas,fp.yx/1.1).r*.5;
  float cercaF=1.-smoothstep(12.,70.,dist);
  body=mix(body,mix(vec3(.23,.17,.095),vec3(.24,.24,.165),vAgua.w)*mix(1.,.55+.85*piedra,cercaF),shore*.8);
  // Cielo: con Fresnel; las olas inclinadas reflejan menos de lo que daría un espejo quieto al ras.
  // Lejos las olas son más chicas que un píxel: lo que se lee son las fajas de viento (rugosas, más del color del agua)
  // y los espejos lisos entre ellas (más cielo), estiradas contra el horizonte.
  float lejos=smoothstep(30.,350.,dist),
   faja=texture2D(aguaOlas,p/vec2(1300.,900.)+t*.0006).r*.5+texture2D(aguaOlas,p.yx/vec2(370.,290.)-t*.0011).g*.5;
  faja=smoothstep(.36,.62,faja);
  float turbia=1.-smoothstep(0.,.3,vAgua.w);
  float nv=max(dot(N,V),0.);
  // Un río ancho y barroso nunca es un espejo al ras: a lo lejos se ven las caras de las olas que miran al que mira. Con el
  // Fresnel de un plano, desde arriba de un puente el Paraná lejano era blanco como nieve.
  nv=mix(nv,sqrt(nv*nv+.055),lejos*turbia);
  float F=.02+.98*pow(1.-nv,5.); F=min(F,mix(.72,.5,ole)*mix(1.,mix(.6,1.15,lejos),turbia));
  F*=mix(1.,mix(.5,1.3,faja),lejos*mix(.45,1.,turbia));
  vec3 R=reflect(-V,N); float up=abs(R.y);
  vec3 sky=mix(aguaHorizonte,aguaMedio,smoothstep(0.,.28,up)); sky=mix(sky,aguaCenit,smoothstep(.18,1.,up));
  sky=mix(sky,vec3(.62,.66,.72)*aguaNube,min(.75,aguaNubes*.55));
  // Las olas mezclan pedazos de todo el cielo: más gris que un espejo.
  sky=mix(sky,dot(sky,vec3(.3,.59,.11))*vec3(.93,1.,1.08),.5);
  // En el agua turbia, cálido: el celeste sobre el marrón daba un lila que ningún río tiene.
  sky=mix(dot(sky,vec3(.3,.59,.11))*mix(vec3(.87,.865,.86),vec3(.9,.96,1.03),lejos),sky,1.-turbia);
  vec3 brillo=vec3(0.);
  #if NUM_DIR_LIGHTS > 0
  { vec3 L=directionalLights[0].direction; vec3 H=normalize(L+normalize((viewMatrix*vec4(V,0.)).xyz));
    float nh=max(dot(normalize((viewMatrix*vec4(N,0.)).xyz),H),0.);
    brillo=directionalLights[0].color*(.5*pow(nh,240.)+.03*pow(nh,24.)); }
  #endif
  // Rompiente: frentes que avanzan hacia la orilla cada ~11 m, rotos por el encaje, y la resaca al borde.
  float f=0.;
  if(esp>.01){
   float lace=max(w1.b,w2.b),wob=(w3.x-.5)*9.+(mancha-.5)*8.,s=sd+wob*smoothstep(0.,9.,sd);
   float ph=fract(s/11.+t*.12),front=smoothstep(0.,.05,ph)*(1.-smoothstep(.05,.55,ph));
   float zona=smoothstep(25.,12.,s)*smoothstep(-1.,2.5,sd);
   f=front*zona*(.35+.9*lace)*smoothstep(.25,.6,w3.y+.35*esp);
   float run=2.2+1.5*sin(t*.75+p.x*.021+p.y*.017)+wob*.12;
   f=max(f,(1.-smoothstep(run*.35,run,sd))*(.55+.5*lace));
   // Corderitos mar adentro.
   f=max(f,smoothstep(.71,.8,w1.r*.6+w3.y*.5)*smoothstep(.75,1.,esp)*lace*.38*(1.-smoothstep(150.,500.,dist)));
   f=clamp(f*esp,0.,.92);
  }
  // Un hilo de espuma y resaca en cualquier orilla.
  f=max(f,(1.-smoothstep(.1,.7,sd))*.16);
  ${playo ? `// Poca agua: apenas verdosa y oscurece el lecho; el cielo, sólo mirando al ras; hilos de corriente claros donde se arruga.
  float hondoA=smoothstep(-.15,.75,sd),hilo=.55*smoothstep(.54,.74,texture2D(aguaOlas,p/vec2(5.3,2.6)+t*vec2(.07,.05)).r*.5+texture2D(aguaOlas,p.yx/vec2(1.9,3.7)-t*vec2(.05,.09)).g*.5)*(1.-smoothstep(15.,60.,dist)); // con el canal del encaje (b) parecía barro agrietado
  float cieloA=dot(sky,vec3(.3,.59,.11)); sky=mix(sky,vec3(.95,1.,1.04)*cieloA,.6);
  float Fa=min(.68,.14+F*1.25); // un mínimo de cielo: de arriba, sin eso, no se veía que había agua
  float tinte=(.46+.3*hondoA)*(1.-Fa),aa=clamp(tinte+Fa+.3*hilo+f,.001,1.)*smoothstep(-.28,.02,sd);
  diffuseColor=vec4((vec3(.105,.145,.12)*(.8+.4*mancha)*tinte+vec3(.7,.74,.74)*(.3*hilo+f))/max(tinte+Fa+.3*hilo+f,.001),aa);
  totalEmissiveRadiance+=(sky*Fa*.85+brillo*.7)/max(tinte+Fa+.3*hilo+f,.001);` : `diffuseColor.rgb=mix(body*(1.-F),vec3(.78,.8,.78),f);
  totalEmissiveRadiance+=(sky*F*.82+brillo)*(1.-f);`}
 }`,
        );
  };
  return m;
}
const mat = material(false),
  matLejos = material(true),
  matPlayo = material(false, true);

/** Geometría de three con lo que arma agua.js (arreglos comunes). */
function geometria({ position, agua, color, index }) {
  const g = new T.BufferGeometry(),
    normal = new Int8Array(position.length);
  for (let k = 1; k < normal.length; k += 3) normal[k] = 127;
  g.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new T.BufferAttribute(normal, 3, true));
  g.setAttribute("agua", new T.Float32BufferAttribute(agua, 4));
  g.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}
const quieta = (m, group) => {
  m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
  group.add(m);
  return m;
};

/**
 * El agua de una tesela, en pasos (generador, como relieve.js). relief: con `fromLayers` hecho; ll(x, z): [lat, lon];
 * solid: lote para el murallón; defensas: Defensas donde choca la baranda; inside(x, z): si es de esta tesela.
 */
export function* aguaDeTesela({ relief, group, ll, solid, defensas, inside }) {
  const A = relief.agua,
    ver = (cls, x, z, area) => aspecto(cls, ...ll(x, z), area);
  const m = A ? yield* mallaPasos(A, ver) : { position: [], agua: [], color: [], index: [] };
  // Cauces: una cinta con el eje más hondo que los bordes.
  const chico = { position: [], agua: [], color: [], index: [] },
    grande = m;
  for (const run of relief.cintas(-0.12)) {
    const m = run.half < 4.5 ? chico : grande;
    const [, y] = run[0],
      v = ver("stream", run[0][1][0], run[0][1][2]);
    run.forEach((sec, k) => {
      const at = m.position.length / 3;
      sec.forEach((q, side) => {
        m.position.push(...q);
        // Un arroyo angosto es playo: en el medio también se ve el fondo.
        m.agua.push(side === 1 ? (run.half < 4.5 ? Math.min(run.half, 1.1) : run.half) : -0.3, v.oleaje, 0, v.claridad);
        m.color.push(...v.color);
      });
      if (k) for (const s of [0, 1]) m.index.push(at - 3 + s, at + 1 + s, at - 2 + s, at - 3 + s, at + s, at + 1 + s);
    });
  }
  yield true;
  if (chico.index.length) {
    const mesh = new T.Mesh(geometria(chico), matPlayo);
    mesh.receiveShadow = true;
    mesh.renderOrder = 3;
    mesh.userData.agua = true;
    quieta(mesh, group);
  }
  if (m.index.length) {
    const mesh = new T.Mesh(geometria(m), mat);
    mesh.receiveShadow = true;
    mesh.userData.agua = true;
    quieta(mesh, group);
  }
  if (!A) return;
  yield* costanera({ relief, solid, defensas, inside, ll });
  yield true;
  juncos({ relief, group, ll, inside });
}

/** Murallón, vereda y baranda en las orillas de ciudad (`murallon` de agua.js). */
function* costanera({ relief, solid, defensas, inside }) {
  const A = relief.agua,
    GRIS = 0x9b978c,
    CLARO = 0xc9c5b8,
    OSCURO = 0x6f6c63,
    CAÑO = 0x3f5148;
  let n = 0;
  for (const [ax, az, bx, bz, nx, nz, k] of A.murallon) {
    if (!inside((ax + bx) / 2, (az + bz) / 2)) continue;
    if ((++n & 31) === 0) yield true;
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 0.3) continue;
    const mar = A.polys[k - 1].area > 4e5,
      P = (x, z, o) => [x + nx * o, z + nz * o],
      alto = (x, z) => relief.at(...P(x, z, 2.6)) - 0.02,
      ya = alto(ax, az),
      yb = alto(bx, bz),
      agua = A.nivel(ax, az) ?? 0,
      q = (o1, h1, o2, h2, col) => {
        const a1 = P(ax, az, o1),
          b1 = P(bx, bz, o1),
          a2 = P(ax, az, o2),
          b2 = P(bx, bz, o2);
        solid.quad([a1[0], h1(ya), a1[1]], [b1[0], h1(yb), b1[1]], [b2[0], h2(yb), b2[1]], [a2[0], h2(ya), a2[1]], col);
      },
      up = (d) => (y) => y + d;
    // Una calle que baja al agua o la cruza corta el murallón.
    const canal = A.polys[k - 1].hondo,
      pisa = (sinBajos, de = [0, 3]) => [0, 0.5, 1].some((f) => de.some((o) => relief.onRoad(...P(ax + (bx - ax) * f, az + (bz - az) * f, o), sinBajos)));
    if (canal) {
      // Cuánto adentro va la pared en cada punta: 1,6 m, o más si una calle se mete en el polígono (en el juego son más
      // anchas que las de verdad). Depende sólo del punto, así los pedazos seguidos pegan.
      const calle = (x, z, o) => [0, 0.5, 1].some((f) => relief.onRoad(...P(x, z, -o * f - (1 - f) * Math.max(0, o - 1.6)), true)),
        metida = (x, z) => {
          let o = 1.6;
          while (o < 7 && calle(x, z, o - 1.6 + 0.1)) o += 0.5;
          return o > 1.6 ? o + 1.5 : o;
        },
        ia = metida(ax, az),
        ib = metida(bx, bz);
      if (Math.min(ia, ib) > 7) continue; // la calle lo cruza sin puente
      piedra({ solid, defensas, P, o: [ax, az, bx, bz], L, ya, yb, agua, ia, ib, puente: pisa(false, [-ia, 0]) && !pisa(true, [-ia, 0]), vereda: pisa(true, [-1, 1]) ? 0 : 2.6 });
      continue;
    }
    if (pisa(false) || Math.max(ya, yb) - agua > 9) continue;
    q(-0.1, () => agua - 1.6, 0, up(0.12), GRIS);
    q(0, up(0.12), 0.5, up(0.12), CLARO);
    q(0.5, up(0.12), 0.5, up(-0.5), OSCURO);
    if (mar) {
      // Frente a un río ancho o al mar, parapeto macizo de 80 cm.
      q(0.08, up(0.12), 0.1, up(0.86), CLARO);
      q(0.1, up(0.86), 0.4, up(0.86), CLARO);
      q(0.4, up(0.86), 0.42, up(0.12), GRIS);
    } else {
      for (const h of [0.55, 1.02]) q(0.25, up(h), 0.25, up(h + 0.06), CAÑO);
      const m = Math.max(1, Math.round(L / 2));
      for (let s = 0; s < m; s++) {
        const f = (s + 0.5) / m,
          x = ax + (bx - ax) * f + nx * 0.25,
          z = az + (bz - az) * f + nz * 0.25,
          y = ya + (yb - ya) * f + 0.1,
          ux = ((bx - ax) / L) * 0.04,
          uz = ((bz - az) / L) * 0.04;
        solid.quad([x - ux, y, z - uz], [x + ux, y, z + uz], [x + ux, y + 0.98, z + uz], [x - ux, y + 0.98, z - uz], CAÑO);
      }
    }
    const a = P(ax, az, 0.25),
      b = P(bx, bz, 0.25);
    defensas?.add(a[0], a[1], b[0], b[1], 0.2, (ya + yb) / 2);
  }
}

// Pared de un canal de ciudad (La Cañada): piedra en hiladas desparejas hasta el fondo y parapeto de calicanto, macizo, con
// su tapa. Bajo un puente, sólo la pared.
const PIEDRA = [0x8f897b, 0x7d776a, 0xa19a8a, 0x86806f, 0x969082, 0x736e62];
function piedra({ solid, defensas, P, o: [ax, az, bx, bz], L, ya, yb, agua, ia, ib, puente, vereda }) {
  const n = Math.max(1, Math.round(L / 2.4)),
    // o: metros desde la cara de la pared hacia la tierra; null: el borde de la vereda, medido desde la orilla.
    at = (f, o) => P(ax + (bx - ax) * f, az + (bz - az) * f, o == null ? vereda : o - ia - (ib - ia) * f);
  for (let s = 0; s < n; s++) {
    const f = s / n,
      g = (s + 1) / n,
      y = ya + (yb - ya) * f,
      z = ya + (yb - ya) * g,
      azar = Math.abs(Math.sin(ax * 12.9 + az * 78.2 + s * 37.7) * 43758.5),
      tono = (k) => PIEDRA[Math.floor(azar * (k + 1) * 7) % PIEDRA.length],
      q = (o1, h1, H1, o2, h2, H2, col) => {
        const a = at(f, o1),
          b = at(g, o1),
          c = at(g, o2),
          d = at(f, o2);
        solid.quad([a[0], h1, a[1]], [b[0], H1, b[1]], [c[0], H2, c[1]], [d[0], h2, d[1]], col);
      },
      fondo = agua - 0.6,
      techo = puente ? -0.4 : 0.02,
      medio = agua + 0.35 + (y - agua) * 0.4;
    // Verdín al ras del agua y dos hiladas.
    // El escalón de la malla del suelo queda atrás de la cara, bajo la vereda de piedra.
    q(-0.15, fondo, fondo, -0.12, agua + 0.35, agua + 0.35, 0x59604a);
    q(-0.12, agua + 0.35, agua + 0.35, -0.06, medio, medio, tono(0));
    q(-0.06, medio, medio, 0, y + techo, z + techo, tono(1));
    if (puente) continue;
    q(0, y, z, 0.03, y + 0.82, z + 0.82, tono(2));
    q(0.03, y + 0.82, z + 0.82, 0.53, y + 0.82, z + 0.82, 0xb5ae9d);
    q(0.53, y + 0.82, z + 0.82, 0.56, y + 0.05, z + 0.05, tono(3));
    q(0.56, y + 0.05, z + 0.05, null, y + 0.05, z + 0.05, 0x9a9486);
  }
  if (puente) return;
  const a = P(ax, az, 0.28 - ia),
    b = P(bx, bz, 0.28 - ib);
  defensas?.add(a[0], a[1], b[0], b[1], 0.3, (ya + yb) / 2);
}

// Mata de juncos: hojas de un triángulo, abiertas en abanico.
let mata = null;
function junco() {
  if (mata) return mata;
  const pos = [],
    col = [],
    nor = [];
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4,
      r = 0.12 + 0.34 * ((k * 0.618) % 1),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      h = 0.65 + 0.35 * ((k * 0.37) % 1),
      ux = -Math.sin(a + 0.6) * 0.035,
      uz = Math.cos(a + 0.6) * 0.035;
    pos.push(x - ux, 0, z - uz, x + ux, 0, z + uz, x * 1.7, h, z * 1.7);
    col.push(0.1, 0.12, 0.045, 0.1, 0.12, 0.045, 0.3, 0.31, 0.12);
    for (let v = 0; v < 3; v++) nor.push(0, 1, 0);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  return (mata = { g, m: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }) });
}
/** Juncos en las orillas de ríos, arroyos y lagunas de la llanura, sin playa ni murallón. */
function juncos({ relief, group, ll, inside }) {
  const A = relief.agua,
    [lat, lon] = ll(A.X + A.S / 2, A.Z + A.S / 2);
  // En la cordillera y la meseta patagónica la orilla es de piedra.
  if (lat < -39.5 || lon < -67) return;
  const list = [],
    q = new T.Quaternion(),
    eje = new T.Vector3(0, 1, 0);
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [ax, az, bx, bz, nx, nz, k] of A.orillas) {
    if (list.length >= 1800) break;
    const cls = A.polys[k - 1].cls,
      mx = (ax + bx) / 2,
      mz = (az + bz) / 2;
    if (cls === "ocean" || !inside(mx, mz) || A.en1(A.muro, mx, mz) || A.en1(A.playa, mx + nx * 4, mz + nz * 4)) continue;
    // A manchones: hay orilla pelada y juncales.
    if (Math.sin(mx / 23) + Math.sin(mz / 31 + 1) + Math.sin((mx + mz) / 71) < 0.1) continue;
    const L = Math.hypot(bx - ax, bz - az);
    for (let s = rand() * 1.4; s < L; s += 0.9 + rand() * 1.4) {
      const f = s / L,
        o = -2.6 + rand() * 3.2,
        x = ax + (bx - ax) * f + nx * o,
        z = az + (bz - az) * f + nz * o;
      if (relief.onRoad(x, z)) continue;
      const h = 1.1 + rand() * 1.1,
        w = 1 + rand() * 0.8;
      list.push(new T.Matrix4().compose(new T.Vector3(x, Math.max(relief.at(x, z), (A.nivel(x, z) ?? 0) - 0.4) - 0.2, z), q.setFromAxisAngle(eje, rand() * 6.28).clone(), new T.Vector3(w, h, w)));
    }
  }
  const { g, m } = junco();
  for (const mesh of zonedInstances(group, g, m, list, { shadow: false, receive: true, cell: 256, far: 260, min: 1 })) mesh.userData.shared = true;
}

/**
 * Agua de lejos: pasando las teselas cargadas (~1 km) sólo estaba el relieve lejano, que pinta el mar y los lagos de pasto.
 * Con las teselas z10 del mapa base (~30 km de lado) se dibuja su contorno hasta donde llega la cámara (2,8 km).
 * capas(a, b): las capas de esa tesela z10 (promesa); x, z, size: el origen del mundo en teselas z14 y su lado; ll(x, z):
 * [lat, lon]; base(): promesa de una función (x, z) → nivel del dato o null; triangula: earcut.
 */
// Parte los triángulos por el medio de sus lados largos cerca de la mezcla. Lo decide el lado solo, así que los dos
// triángulos que lo comparten lo parten igual y no quedan grietas.
function parte(a, b, c, mezcla, o, da) {
  if (mezcla) {
    const S = o.size;
    let m = 0,
      t = null;
    for (const [p, q, r] of [[a, b, c], [b, c, a], [c, a, b]]) {
      const l = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (l > Math.max(m, 500) && distCentro(o.x + (p[0] + q[0]) / 2 / S, o.z + (p[1] + q[1]) / 2 / S) < AFUERA + l / 2 / S) (m = l), (t = [p, q, r]);
    }
    if (t) {
      const [p, q, r] = t,
        w = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      parte(p, w, r, mezcla, o, da);
      parte(w, q, r, mezcla, o, da);
      return;
    }
  }
  da(a, b, c);
}
export class AguaLejana {
  constructor({ scene, triangula, capas, size, x, z, ll, base }) {
    Object.assign(this, { scene, triangula, capas, size, x, z, ll, base });
    this.group = new T.Group();
    this.group.matrixAutoUpdate = false;
    scene.add(this.group);
    this.hechas = new Map();
  }
  dispose() {
    this.dead = true;
    this.group.removeFromParent();
    for (const m of this.group.children) m.geometry.dispose();
    this.group.clear();
  }
  /** Una vez por tesela nueva y al moverse: pide lo que falta y tapa lo de las teselas cargadas. */
  update(x, z, tiles) {
    let k = 0;
    const S = this.size,
      cerca = uniforms.aguaCerca.value;
    for (const t of tiles.values()) if (k < cerca.length && Number.isFinite(t.X)) cerca[k++].set(t.X, t.Z, t.X + S, t.Z + S);
    for (; k < cerca.length; k++) cerca[k].set(0, 0, -1, -1);
    // El nivel se mide cerca de la cámara: al alejarse se rearma (el Paraná baja y el centro porteño está a 22 m fijos).
    if (this.en && Math.hypot(x - this.en[0], z - this.en[1]) > 3000) {
      for (const m of this.group.children) m.geometry.dispose();
      this.group.clear();
      this.hechas.clear();
      this.en = null;
    }
    this.en ??= [x, z];
    const R = 2900,
      cell = (v) => Math.floor(v / 16),
      a0 = cell(this.x + (x - R) / S),
      a1 = cell(this.x + (x + R) / S),
      b0 = cell(this.z + (z - R) / S),
      b1 = cell(this.z + (z + R) / S);
    for (let a = a0; a <= a1; a++)
      for (let b = b0; b <= b1; b++) {
        const key = a + "," + b;
        if (this.hechas.has(key)) continue;
        this.hechas.set(key, null);
        this.arma(a, b, this.en).catch(() => this.hechas.delete(key));
      }
    for (const [key, m] of this.hechas) {
      const [a, b] = key.split(",").map(Number);
      if (a >= a0 - 1 && a <= a1 + 1 && b >= b0 - 1 && b <= b1 + 1) continue;
      if (!m) continue;
      m.removeFromParent();
      m.geometry.dispose();
      this.hechas.delete(key);
    }
  }
  async arma(a, b, en) {
    const layers = await this.capas(a, b),
      base = await this.base();
    if (this.dead || this.en !== en) return;
    const S = this.size,
      X = (a * 16 - this.x) * S,
      Z = (b * 16 - this.z) * S,
      layer = layers.water,
      out = { position: [], agua: [], color: [], index: [] };
    for (let n = 0; n < (layer?.length || 0); n++) {
      const f = layer.feature(n);
      if (f.type !== 3) continue;
      // Exteriores con sus agujeros (el signo del área en las coordenadas de la tesela).
      const partes = [];
      for (const r of f.loadGeometry()) {
        const ring = r.map((p) => [X + (p.x * 16 * S) / layer.extent, Z + (p.y * 16 * S) / layer.extent]);
        let s = 0;
        for (let k = 1; k < ring.length; k++) s += ring[k - 1][0] * ring[k][1] - ring[k][0] * ring[k - 1][1];
        ring.pop();
        if (ring.length < 3) continue;
        if (s > 0 || !partes.length) partes.push({ rings: [ring], area: Math.abs(s) / 2 });
        else partes.at(-1).rings.push(ring);
      }
      for (const { rings, area } of partes) {
        if (area < 20000) continue;
        const nivel = this.nivel(f.properties.class, rings, X, Z, base);
        if (nivel == null) continue;
        const flat = rings.flat(),
          holes = [];
        for (let k = 1, c = rings[0].length; k < rings.length; c += rings[k++].length) holes.push(c);
        const at = new Map();
        const punto = (p) => {
          const key = p[0] + "," + p[1];
          let k = at.get(key);
          if (k !== undefined) return k;
          at.set(key, (k = out.position.length / 3));
          const [x, z] = p,
            v = aspecto(f.properties.class, ...this.ll(x, z), area),
            q = pesoCentro(this.x + x / S, this.z + z / S);
          out.position.push(x, nivel + (NIVEL - BAJA_CENTRO - nivel) * q, z);
          out.agua.push(TOPE, v.oleaje, v.espuma, v.claridad);
          out.color.push(...v.color);
          return k;
        };
        const tri = this.triangula(flat.flat(), holes);
        // Alrededor del centro porteño el nivel cambia (centro.js): ahí, triángulos de menos de 500 m.
        const mezcla = distCentro(a * 16 + 8, b * 16 + 8) < AFUERA + 12;
        for (let k = 0; k < tri.length; k += 3) parte(flat[tri[k]], flat[tri[k + 1]], flat[tri[k + 2]], mezcla, this, (...t) => out.index.push(...t.map(punto)));
      }
    }
    if (!out.index.length) return;
    const m = new T.Mesh(geometria(out), matLejos);
    m.frustumCulled = false;
    m.raycast = () => {};
    m.renderOrder = -1; // después del relieve lejano (horizon.js)
    m.userData.agua = true;
    m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
    this.hechas.set(a + "," + b, m);
    this.group.add(m);
  }
  /** Nivel de un cuerpo de agua de lejos: lo que da el terreno en puntos de adentro; sin dato, el mar a 0. */
  nivel(cls, rings, X, Z, base) {
    let hs = [];
    const
      L = 16 * this.size,
      dentro = (x, z) => {
        let w = false;
        for (const r of rings)
          for (let q = 0, m = r.length - 1; q < r.length; m = q++)
            if (r[m][1] > z !== r[q][1] > z && x < r[m][0] + ((z - r[m][1]) * (r[q][0] - r[m][0])) / (r[q][1] - r[m][1])) w = !w;
        return w;
      };
    // Primero en los 6 km de alrededor; si ahí no hay, en toda la tesela.
    for (const [u, v, w] of [[this.en[0] - 3000, this.en[1] - 3000, 6000], [X, Z, L]]) {
      for (let j = 0; j < 40; j++)
        for (let i = 0; i < 40; i++) {
          const x = u + ((i + 0.5) * w) / 40,
            z = v + ((j + 0.5) * w) / 40;
          if (x < X || z < Z || x > X + L || z > Z + L) continue;
          const h = base(x, z);
          if (h != null && dentro(x, z)) hs.push(h);
        }
      if (hs.length > 5) break;
    }
    if (hs.length) return meseta(hs);
    return cls === "ocean" ? -0.25 : null;
  }
}
