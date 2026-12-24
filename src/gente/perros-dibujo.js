// Los perros del barrio (perros.js) en pantalla: el cuerpo de los de la ruta (rutas-vida.js) con dos cosas más, echarse y menear la cola.
import * as T from "three";
import { cuerpo } from "../rutas/rutas-vida.js";

const TOPE = 6;
// iPerro: echado (0 a 1), cola (corrimiento de costado), cabeza (1 baja), giro de la pata por paso.
const PERRO = `
void perro(inout vec3 v, float dir){
  float giro=0.;
  if(hueso.w!=0.) giro=hueso.w*iPerro.z;
  else if(hueso.y>0.) giro=mix(iPerro.w*sin(iFase+hueso.x), hueso.z<0.?1.42:1.3, iPerro.x);
  mat2 m=mat2(cos(giro),sin(giro),-sin(giro),cos(giro));
  v.yz=m*(v.yz-dir*hueso.yz)+dir*hueso.yz;
  if(dir>.5){
    float c=max(0.,position.z-.31); if(hueso.y==0.) { v.x+=iPerro.y*c*2.2; v.y-=c*1.7*iPerro.x; }
    // Las patas dobladas quedan al costado de la panza.
    if(hueso.y>0.&&hueso.w==0.) v.x*=1.+.35*iPerro.x;
    v.y+=.05*iPerro.w*abs(sin(iFase))-.335*iPerro.x;
  }
}`;
export class PerrosDibujo {
  constructor(scene) {
    this.scene = scene;
    this.malla = null;
    this.m = new T.Matrix4();
    this.q = new T.Quaternion();
    this.p = new T.Vector3();
    this.s = new T.Vector3();
    this.y = new T.Vector3(0, 1, 0);
    this.c = new T.Color();
  }
  armar() {
    const g = new T.BufferGeometry(),
      por = (n) => new T.InstancedBufferAttribute(new Float32Array(n * TOPE), n).setUsage(T.DynamicDrawUsage),
      m = new T.MeshLambertMaterial({ vertexColors: true }),
      pone = (s) => (s.vertexShader = "attribute float tinte; attribute vec4 hueso; attribute vec4 iPerro; attribute float iFase;\n" + PERRO + "\n" + s.vertexShader.replace("#include <begin_vertex>", "vec3 transformed=position; perro(transformed,1.);"));
    for (const [k, a] of Object.entries(cuerpo("perro").attributes)) g.setAttribute(k, a);
    g.setAttribute("iPerro", (this.perro = por(4)));
    g.setAttribute("iFase", (this.fase = por(1)));
    m.onBeforeCompile = (s) => {
      pone(s);
      s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n perro(objectNormal,0.);").replace("#include <color_vertex>", "vColor=vec4(color,1.); vColor.rgb*=mix(vec3(1.),instanceColor.rgb,step(.5,tinte)*step(tinte,1.5));");
    };
    m.customProgramCacheKey = () => "perros";
    const sombra = new T.MeshDepthMaterial();
    sombra.onBeforeCompile = pone;
    sombra.customProgramCacheKey = () => "perros-sombra";
    const M = (this.malla = new T.InstancedMesh(g, m, TOPE));
    M.customDepthMaterial = sombra;
    M.name = "perros";
    M.frustumCulled = false;
    M.castShadow = M.receiveShadow = true;
    M.count = 0;
    M.setColorAt(0, this.c.setRGB(1, 1, 1));
    this.scene.add(M);
  }
  update(lista) {
    if (!this.malla) {
      if (!lista.length) return;
      this.armar();
    }
    const n = Math.min(TOPE, lista.length);
    for (let k = 0; k < n; k++) {
      const q = lista[k],
        e = q.echado * q.echado * (3 - 2 * q.echado);
      this.q.setFromAxisAngle(this.y, -q.h);
      this.malla.setMatrixAt(k, this.m.compose(this.p.set(q.x, q.y, q.z), this.q, this.s.setScalar(q.talla)));
      this.malla.setColorAt(k, this.c.set(q.pelo));
      this.perro.setXYZW(k, e, q.cola * Math.sin(q.colaT), q.cabeza, q.trote);
      this.fase.setX(k, q.fase % (2 * Math.PI));
    }
    this.malla.count = n;
    this.malla.visible = n > 0;
    if (n) for (const a of [this.malla.instanceMatrix, this.malla.instanceColor, this.perro, this.fase]) a.needsUpdate = true;
  }
}
