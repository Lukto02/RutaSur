// Costado de la ruta de campo (roadMat, world.js): el talud y la cuneta que dibuja roadside.js después de la banquina. Eran dos cintas de pasto de borde
// recto, de otro color que el campo (RN 38, RP 11, RP 36). En las fotos la tierra pisada entra a manchones en el pasto y del otro lado las matas se mezclan
// con el pastizal: acá la tierra se mete en el talud y el borde de afuera se deshace en matas, con el suelo de verdad asomando.
// uv.y: 43 contra la banquina, 44 contra el campo; el color del vértice es el de la banquina. La banquina, de 1 a 2.
// uv.x: metros que faltan para donde se corta la tira (hasta 6), más 10 por el ancho en decímetros si la banquina termina contra el campo (sin talud).
// Con MEZCLA (mezcla-suelo.js) los dos bordes, el de afuera y el de las puntas, se mezclan con lo que hay abajo.
export const bordeDeRuta = `
 float costado=step(42.9,roadUV.y)*step(roadUV.y,44.1), pastoCostado=1.;
 vec3 tierraCostado=d;
#if defined(MEZCLA)&&!defined(BORDE_RUTA)
 if(roadUV.y<-.5&&roadUV.y>-1.5) discard; // el borde ya no se ve: el faldón sobra
 if(costado>0.||(roadUV.y>.5&&roadUV.y<2.1)){
   float decima=floor(roadUV.x/10.),punta=roadUV.x-10.*decima,adentroB=costado>0.?(44.-roadUV.y)*3.4:(2.-roadUV.y)*decima*.1,altoB=altoPasto(lawn,worldXZ*.29);
   float tapaB=costado>0.||decima>0.?mezclaSuelo(worldXZ,adentroB,costado>0.?2.8:min(1.5,decima*.08),altoB):1.;
   if(punta<4.) tapaB*=mezclaSuelo(worldXZ+37.,punta,4.,altoB);
   if(tapaB<.02) discard;
   diffuseColor.a=tapaB;
 }
#endif
 if(costado>0.){
   float cu=roadUV.y-43., lejosC=smoothstep(25.,90.,length(cameraPosition.xz-worldXZ)),
     mata=roadNoise(worldXZ/3.7)*.45+roadNoise(worldXZ/1.1+5.)*.33+mix(roadNoise(worldXZ/.23+11.),.5,lejosC)*.22;
#ifndef MEZCLA
   if(cu>.12+1.15*mata) discard;
#endif
   pastoCostado=smoothstep(.02,.4,cu+.16-.4*(roadNoise(worldXZ/2.3+21.)*.6+roadNoise(worldXZ/.5+3.)*.4));
   // Arranca en el color con que termina la banquina (la rama de la tierra, uv.y = 2): con la tierra pelada quedaba una raya clara a lo largo de la ruta.
   float w0=1.+(roadNoise(worldXZ/1.7)-.5)*.7+(roadNoise(worldXZ/.45+9.)-.5)*.45-(ripioK>.5?.42:0.);
   vec3 yuyo=texture2D(lawn,uv0*.65).rgb*vec3(.34,.45,.31)*grassRegion.rgb;
   yuyo=mix(yuyo,vec3(1.08,1.,.68)*dot(yuyo,vec3(.3,.59,.11)),grassRegion.w*2.5);
   tierraCostado=d*(.74+dot(texture2D(paving,uv0*.55).rgb,vec3(.333))*.75)*(.78+dot(texture2D(paving,worldXZ/61.).rgb,vec3(.333))*.9)
     *(.55+clamp(dot(texture2D(asphaltColor,worldXZ/2.7).rgb,vec3(.333))/.227,.3,1.8)*.45)*(.85+.3*roadNoise(worldXZ/2.3));
   tierraCostado=mix(tierraCostado,yuyo,smoothstep(.45,.8,w0)*.85);
   d=vec3(.1,.2,.05); // por la rama del pasto
 }`;
