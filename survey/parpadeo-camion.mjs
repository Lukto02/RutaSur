// Cuánto queda sin dibujar un camión nuevo, y si desaparece al pasar de la malla de siempre a la de cerca.
import "./turno-gpu.mjs";
import { chromium } from "playwright"; import { intentos, gameWait } from "./juego.mjs";
setTimeout(()=>{console.log("TIEMPO");process.exit(1)},165000).unref();
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try { const p = await b.newPage({ viewport: { width: 640, height: 400 } }); p.on("pageerror",e=>console.log("ERR",e.message));
 await intentos(p, `http://localhost:${process.env.PUERTO||5194}/?lat=-34.5995&lon=-58.3860&rumbo=90&hora=15&calidad=${process.env.Q||"ultra"}&gente=0&animales=0`, async () => {
  await gameWait(p, 2);
  const r = await p.evaluate(async () => {
    const city=__traffic,v=city.view,me=__car,w=__world,fx=Math.sin(me.h),fz=-Math.cos(me.h),out=[];
    for(const [k,s] of [["semi",2],["semi",9],["volcador",0],["recolector",0],["moto",3],["moto",5]]){
      const sl=v.add({kind:k,seed:s,color:0xffffff}); let d=60; const t0=performance.now(); const e=[]; let ant="";
      const real=v.flush.bind(v);
      // Se pone en cada cuadro, antes del flush del juego: lejos 4 s y después al lado.
      v.flush=()=>{const x=me.x+fx*d,z=me.z+fz*d,a=sl.art;let tr=null;if(a){const q=a.parts[0].z-a.parts[1].z;tr={x:x-fx*q,y:w.height(x,z),z:z-fz*q,h:me.h,pitch:0}}v.set(sl,x,w.height(x,z),z,me.h,0,0,0,0,tr);real();
        const g=sl.g,c=g.cerca?.mesh,W=g.brake.getW(sl.i),est=W===2?(c&&c.count&&c.layers.mask?"cerca":"NADA(cerca sin compilar)"):(g.mesh.layers.mask?"siempre":"nada(primera vez)");
        if(est!==ant){e.push([Math.round(performance.now()-t0),d,est].join(" "));ant=est}};
      await new Promise(r=>setTimeout(r,6000)); d=12; e.push(Math.round(performance.now()-t0)+" ACERCA"); await new Promise(r=>setTimeout(r,4000));
      v.flush=real; v.remove(sl); out.push(k+s+": "+e.join(" | "));
    } return out; });
  console.log(r.join("\n"));
 }); } finally { await b.close(); }
