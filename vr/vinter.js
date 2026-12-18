/* Vinterlandsby: en liten julelandsby om natta. Bål på plassen, julegran, hytter du kan gå inn i, kirke, reinsdyr og nordlys.
   Lastes av index.html og kalles som buildVinter(X), der X er hjelpere fra hovedskriptet. */
window.buildVinter=function(X){
'use strict';
const {T,C,TAU,clamp,glowTex,glowSprite,std,bas,rig,head,AU,cabinKit,starField,setSlow}=X;
let seed=4242;
const R=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const rr=(a,b)=>a+R()*(b-a),rnd=(a,b)=>a+Math.random()*(b-a),V3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const U={uTime:{value:0}};
const texL=(u,col)=>{const t=new T.TextureLoader().load(u);if(col)t.encoding=T.sRGBEncoding;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;};
U.uSnowN={value:texL('assets/tex/snow_nor.jpg',0)};U.uSnowD={value:texL('assets/tex/snow_diff.jpg',1)};

/* ---------- himmel, måne, lys ---------- */
const BG=0x0a1226,scene=new T.Scene();scene.background=C(BG);scene.fog=new T.FogExp2(C(0x101c36),.0055);
scene.add(starField(3000,1800,1.7));
const moonPos=V3(420,330,-560);
const moon=new T.Mesh(new T.SphereGeometry(24,24,16),new T.MeshBasicMaterial({color:0xf4f1de,fog:false,toneMapped:false}));moon.position.copy(moonPos);scene.add(moon);
const mg=glowSprite('230,235,255',300,.45);mg.position.copy(moonPos);scene.add(mg);
const hemi=new T.HemisphereLight(C(0x5a74b0),C(0x1a2236),.42);scene.add(hemi);
const moonL=new T.DirectionalLight(C(0xa9bfff),.9);moonL.position.set(42,33,-56);moonL.castShadow=true;
moonL.shadow.mapSize.set(1024,1024);Object.assign(moonL.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:5,far:200});moonL.shadow.bias=-.0006;moonL.shadow.normalBias=.03;
scene.add(moonL,moonL.target);moonL.target.position.set(0,0,-6);

/* ---------- terreng ---------- */
const PLAZA=V3(0,0,-4.5),LAKE=V3(-55,0,-10);
const Hs=(x,z)=>{const d=Math.hypot(x,z+10),flat=sstep(55,100,d);
  let h=flat*(3.4*Math.sin(x*.022)*Math.cos(z*.027)+2.2*Math.sin(x*.055+z*.04)+1.2*Math.cos(x*.11-z*.09));
  h+=sstep(140,320,d)*(10+30*Math.pow(.5+.5*Math.sin(x*.012+1)*Math.cos(z*.015),2));
  h-=1.7*(1-sstep(20,34,Math.hypot(x-LAKE.x,z-LAKE.z)));
  h+=.12*Math.sin(x*.9+z*.4)*Math.sin(z*.7-x*.3)*(1-sstep(5,12,Math.hypot(x-PLAZA.x,z-PLAZA.z))*.8);
  return h;};
const cabinAt=[[-18,-28],[16,-30],[32,-10],[-24,14],[10,28],[-8,-44],[30,18],[46,-28]];
const CHURCH={x:34,z:-44};
/* stier: fra plassen til hver dør (og kirka). Avstand til nærmeste linjestykke */
const segs=cabinAt.concat([[CHURCH.x,CHURCH.z]]).map(([x,z])=>{const d=Math.hypot(x-PLAZA.x,z-PLAZA.z),ux=(x-PLAZA.x)/d,uz=(z-PLAZA.z)/d;return[PLAZA.x+ux*3,PLAZA.z+uz*3,x-ux*3.2,z-uz*3.2];});
function pathAt(x,z){let m=99;segs.forEach(([ax,az,bx,bz])=>{const vx=bx-ax,vz=bz-az,t=clamp(((x-ax)*vx+(z-az)*vz)/(vx*vx+vz*vz),0,1),dx=ax+vx*t-x,dz=az+vz*t-z;m=Math.min(m,Math.hypot(dx,dz)+.35*Math.sin(t*9+ax));});
  const pl=Math.hypot(x-PLAZA.x,z-PLAZA.z);return Math.max(1-sstep(.6,1.6,m),1-sstep(5.5,8,pl));}
function terrainGeo(){const NA=260,NR=150,RM=700,pos=new Float32Array((NR+1)*NA*3),pa=new Float32Array((NR+1)*NA),idx=[];
  for(let i=0;i<=NR;i++){const r=RM*Math.pow(i/NR,1.9);for(let j=0;j<NA;j++){const a=j/NA*TAU,x=PLAZA.x+Math.cos(a)*r,z=PLAZA.z+Math.sin(a)*r,k=i*NA+j;pos[k*3]=x;pos[k*3+1]=Hs(x,z);pos[k*3+2]=z;pa[k]=r<70?pathAt(x,z):0;}}
  for(let i=0;i<NR;i++)for(let j=0;j<NA;j++){const a=i*NA+j,b=i*NA+(j+1)%NA,c=a+NA,d=b+NA;idx.push(a,b,c,b,d,c);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('aPath',new T.BufferAttribute(pa,1));g.setIndex(idx);g.computeVertexNormals();return g;}
const tMat=new T.MeshStandardMaterial({color:C(0xb9c6e2),roughness:.9});
tMat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aPath;varying float vPath;varying vec3 vWP;varying vec3 vWN;')
    .replace('#include <project_vertex>','#include <project_vertex>\nvPath=aPath;vWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*objectNormal);');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying float vPath;varying vec3 vWP;varying vec3 vWN;uniform float uTime;uniform sampler2D uSnowN,uSnowD;
float hsh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}`)
  .replace('#include <color_fragment>',`#include <color_fragment>
  vec2 wp=vWP.xz;float gDist=distance(cameraPosition,vWP);
  float sd=dot(texture2D(uSnowD,wp*.33).rgb,vec3(.33)),sd2=dot(texture2D(uSnowD,wp*.041+.2).rgb,vec3(.33));
  diffuseColor.rgb*=mix(1.,sd/.8,.35*(1.-smoothstep(8.,40.,gDist)))*(.88+.18*sd2);
  float pth=vPath*(.75+.25*sd);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.74,.8),pth*.8);`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {vec3 sa=texture2D(uSnowN,wp*.33).xyz*2.-1.,sb=texture2D(uSnowN,wp*.071+.37).xyz*2.-1.;float sf=1.-smoothstep(6.,45.,gDist);
   float fp=vPath*step(.5,fract(wp.x*1.3+sin(wp.y*2.)*.3))*.6;
   vec3 pw=vec3(sa.x+sb.x*.6,0.,-(sa.y+sb.y*.6))*(.55+.5*vPath)*sf;normal=normalize(normal+mat3(viewMatrix)*pw);}`)
  .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  {vec3 Vd=normalize(cameraPosition-vWP);vec2 sc=floor(wp*18.);float hs=hsh(sc);float grain=smoothstep(.22,.05,length(fract(wp*18.)-.5-vec2(hsh(sc+3.)-.5,hsh(sc+7.)-.5)*.5));
   float tw=pow(max(0.,sin(hs*900.+dot(Vd,vec3(31.,17.,23.)))),10.);
   totalEmissiveRadiance+=vec3(.8,.88,1.)*step(.95,hs)*grain*tw*(1.-vPath)*(1.-smoothstep(3.,18.,gDist))*1.4;}`);
};
const terrain=new T.Mesh(terrainGeo(),tMat);terrain.receiveShadow=true;terrain.frustumCulled=false;scene.add(terrain);

/* ---------- isen ---------- */
const iceMat=new T.MeshStandardMaterial({color:C(0x16283e),roughness:.1,metalness:.1});
iceMat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>','#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;uniform float uTime;')
  .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  {vec3 Vd=normalize(cameraPosition-vWP);float fr=pow(1.-max(Vd.y,0.),3.);vec2 q=vWP.xz;
   float cr=abs(sin(q.x*.31+sin(q.y*.27)*2.)*sin(q.y*.23+sin(q.x*.19)*2.));float crack=1.-smoothstep(0.,.03,cr);
   totalEmissiveRadiance+=vec3(.1,.45,.35)*fr*(.25+.15*sin(uTime*.4+q.x*.05))+vec3(.012,.025,.05)+vec3(.35,.45,.6)*crack*.08;}`);};
const ice=new T.Mesh(new T.CircleGeometry(27,64).rotateX(-Math.PI/2),iceMat);ice.position.set(LAKE.x,-.55,LAKE.z);ice.receiveShadow=true;scene.add(ice);

/* ---------- nordlys-bånd ---------- */
const amats=[];
{const frag=`varying vec2 vUv;uniform float time;uniform float ph;
  void main(){float cur=sin(vUv.x*22.+time*.55+sin(vUv.x*6.+time*.3+ph)*2.)*.5+.5;float rays=pow(cur,3.5);
    float fade=smoothstep(0.,.1,vUv.y)*(1.-smoothstep(.3,1.,vUv.y));float edge=smoothstep(0.,.12,vUv.x)*(1.-smoothstep(.88,1.,vUv.x));
    vec3 col=mix(vec3(.1,.85,.45),vec3(.55,.25,.85),smoothstep(.45,1.,vUv.y));gl_FragColor=vec4(col*(.3+rays*1.2),(.035+rays*.32)*fade*edge);}`;
 const ribbon=(Rr,y0,h,ph)=>{const N=90,pos=[],uv=[],idx=[];
   for(let i=0;i<=N;i++){const u=i/N,a=(u-.5)*2.4+ph*.05,s=Math.sin(a),c=Math.cos(a),r2=Rr+Math.sin(u*7+ph)*18;
     pos.push(r2*s,y0+Math.sin(u*5+ph)*14,-r2*c,r2*s*1.12,y0+h+Math.sin(u*3+ph)*30,-r2*c*1.12);uv.push(u,0,u,1);if(i<N){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
   const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,fog:false,uniforms:{time:{value:0},ph:{value:ph}},
     vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:frag});
   amats.push(m);const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=2;scene.add(mesh);};
 ribbon(380,70,170,0);ribbon(470,95,150,2.3);ribbon(300,60,120,4.1);ribbon(520,120,130,5.2);}

/* ---------- hytter (cabinKit) med lysslynger ---------- */
const kit=cabinKit(),{WD,DP,HT}=kit;
const wallCols=[0x8a2b22,0xb7752f,0xd9d2c0,0x2f5d8a,0x7a2f2f,0xa8452a,0x5c7a4a,0xc9b27a];
const cabins=[],rooms=[],circles=[];
cabinAt.forEach(([x,z],i)=>{const cb=kit.cabin(scene,i,x,Hs(x,z),z,Math.atan2(-(x-PLAZA.x),-(z-PLAZA.z)),wallCols[i%wallCols.length]);cb.glows=cb.g.children.filter(o=>o.isSprite&&o.scale.x>3);cabins.push(cb);rooms.push(cb.room);
  /* hyttene kaster ikke skygge: ~25 vegg-biter hver ville doblet tegnekallene i skyggepasset */});
const toWorld=(c,lx,ly,lz)=>{const s=Math.sin(c.yaw),co=Math.cos(c.yaw);return V3(c.x+lx*co+lz*s,c.gy+ly,c.z-lx*s+lz*co);};
/* lyspærer: én Points-sky for hele byen, egen farge og fase per pære, blinker rolig i shaderen */
const bulbP=[],bulbC=[],bulbPh=[];
const BULB=[[1,.55,.2],[1,.2,.15],[.3,.9,.4],[.35,.55,1],[1,.85,.35]];
function bulb(p,warm){bulbP.push(p.x,p.y,p.z);const c=warm?[1,.72,.38]:BULB[bulbPh.length%BULB.length];bulbC.push(...c);bulbPh.push(Math.random()*TAU);}
cabins.forEach((c,ci)=>{const n=22,ez=DP/2*1.16+.08,ey=HT+.12;for(let k=0;k<=n;k++){const u=k/n,lx=(u-.5)*WD*1.12,sag=Math.sin(((u*4)%1)*Math.PI)*.16;bulb(toWorld(c,lx,ey-sag,ez),ci%2===0);}});

/* ---------- kirke ---------- */
{const {x,z}=CHURCH,g=new T.Group();g.position.set(x,Hs(x,z),z);g.rotation.y=Math.atan2(-(x-PLAZA.x),-(z-PLAZA.z));scene.add(g);
 const wood=std(0x3b2a1e),roofM=std(0x1b1b20),snowM=std(0xe8eef8),room={x,z,yaw:g.rotation.y,boxes:[{cx:0,cz:0,hx:3.8,hz:5.3},{cx:0,cz:-6.2,hx:1.8,hz:1.8}]};
 const nave=new T.Mesh(new T.BoxGeometry(7,5,10),wood);nave.position.y=2.5;
 const roofG=(w,h,d)=>{const s=new T.Shape();s.moveTo(-w/2,0);s.lineTo(0,h);s.lineTo(w/2,0);s.lineTo(-w/2,0);return new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false}).translate(0,0,-d/2);};
 const r1=new T.Mesh(roofG(8,3.6,10.8),roofM);r1.position.y=5;const s1=new T.Mesh(roofG(5.4,2.4,10.9),snowM);s1.position.y=6.25;
 const tw=new T.Mesh(new T.BoxGeometry(3,6,3),wood);tw.position.set(0,5,-6.2);
 const r3=new T.Mesh(new T.ConeGeometry(2.3,6,4),roofM);r3.rotation.y=Math.PI/4;r3.position.set(0,11,-6.2);
 const cs=new T.Mesh(new T.BoxGeometry(.14,1.4,.14),std(0xc9a84a,{metalness:.6,roughness:.4}));cs.position.set(0,14.6,-6.2);const cs2=new T.Mesh(new T.BoxGeometry(.7,.14,.14),cs.material);cs2.position.set(0,14.8,-6.2);
 [nave,r1,s1,tw,r3].forEach(m=>{m.castShadow=true;m.receiveShadow=true;});g.add(nave,r1,s1,tw,r3,cs,cs2);
 const wo=bas(0xffcc66);[-2.2,0,2.2].forEach(wx=>{const w=new T.Mesh(new T.PlaneGeometry(.9,1.8),wo);w.position.set(wx,2.6,5.01);g.add(w);const gl=glowSprite('255,190,90',4.5,.45);gl.position.set(wx,2.6,5.8);g.add(gl);});
 [-1,1].forEach(sd=>[-3,0,3].forEach(wz=>{const w=new T.Mesh(new T.PlaneGeometry(.8,1.6),wo);w.position.set(sd*3.51,2.6,wz);w.rotation.y=sd*Math.PI/2;g.add(w);}));
 const dr=new T.Mesh(new T.PlaneGeometry(1.4,2.4),bas(0x2a1a10));dr.position.set(0,1.2,5.02);g.add(dr);
 rooms.push(room);}

/* ---------- graner ---------- */
function spruceGeo(sd,detail){
  seed=sd;const pos=[],col=[],idx=[],H0=rr(7,9.5),soft=[];
  const push=(x,y,z,c)=>{pos.push(x,y,z);col.push(c[0],c[1],c[2]);return pos.length/3-1;};
  const bark=[.12,.08,.06],dk=[.02,.06,.045],gr=[.04,.12,.08],sn=[.86,.9,1.0];
  const tr=detail?7:5;
  for(let k=0;k<=1;k++)for(let i=0;i<tr;i++){const a=i/tr*TAU,r=k?.06:.2;push(Math.cos(a)*r,k?H0*.9:0,Math.sin(a)*r,bark);}
  for(let i=0;i<tr;i++){const a=i,b=(i+1)%tr;idx.push(a,tr+a,b,b,tr+a,tr+b);}
  const W=detail?9:6,S=detail?14:8;
  for(let w=0;w<W;w++){
    const f=w/W,y=1.0+(H0-1.6)*Math.pow(f,.92),Rw=(2.5*Math.pow(1-f,.95)+.28)*rr(.85,1.1),droop=Rw*.42,rot=rr(0,TAU);
    const c=push(0,y+.32*Rw*.5+.2,0,sn),cb=push(0,y-.25,0,dk),ring=[];
    for(let i=0;i<S*2;i++){const a=rot+i/(S*2)*TAU,tip=i%2===0,r=tip?Rw*rr(.86,1.08):Rw*rr(.6,.74),yy=tip?y-droop*rr(.85,1.15):y-droop*.45;
      ring.push([Math.cos(a)*r,yy,Math.sin(a)*r,tip?(R()<.7?sn:gr):(R()<.45?sn:gr)]);}
    const top=ring.map(p=>push(p[0],p[1]+.02,p[2],p[3])),bot=ring.map(p=>push(p[0],p[1]-.03,p[2],dk));
    soft.push([c,1,0],[cb,-1,0]);top.forEach(i=>soft.push([i,1,.75]));bot.forEach(i=>soft.push([i,-1,.5]));
    for(let i=0;i<ring.length;i++){const j=(i+1)%ring.length;idx.push(c,top[j],top[i]);idx.push(cb,bot[i],bot[j]);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
  const nr=g.attributes.normal;soft.forEach(([i,up,out])=>{const x=pos[i*3],z=pos[i*3+2],l=Math.hypot(x,z)||1,nx=x/l*out,ny=up,nz=z/l*out,L=Math.hypot(nx,ny,nz);nr.setXYZ(i,nx/L,ny/L,nz/L);});
  g.userData.H0=H0;return g;
}
const spMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.9});
const firs=[];{let tries=0;
  while(firs.length<340&&tries++<6000){const a=rnd(0,TAU),d=Math.pow(Math.random(),.8)*240+18,x=Math.cos(a)*d,z=Math.sin(a)*d;
    if(Math.hypot(x-PLAZA.x,z-PLAZA.z)<16)continue;if(cabinAt.some(([cx,cz])=>Math.hypot(cx-x,cz-z)<9))continue;
    if(Math.hypot(x-CHURCH.x,z-CHURCH.z)<14)continue;if(Math.hypot(x-LAKE.x,z-LAKE.z)<31)continue;if(pathAt(x,z)>.05)continue;
    firs.push({x,z,y:Hs(x,z)-.15,s:rnd(.7,1.4)*(d>110?1.35:1),r:rnd(0,TAU),v:Math.floor(Math.random()*3),far:d>120});}
  const near=[0,1,2].map(v=>spruceGeo(101+v*7,true)),farG=spruceGeo(555,false),dm=new T.Object3D();
  [0,1,2,3].forEach(v=>{const list=firs.filter(t=>v===3?t.far:!t.far&&t.v===v);if(!list.length)return;
    const m=new T.InstancedMesh(v===3?farG:near[v],spMat,list.length);m.frustumCulled=false;m.castShadow=v!==3;m.receiveShadow=true;
    list.forEach((t,i)=>{dm.position.set(t.x,t.y,t.z);dm.rotation.set(0,t.r,0);dm.scale.setScalar(t.s);dm.updateMatrix();m.setMatrixAt(i,dm.matrix);});scene.add(m);});
  firs.forEach(t=>{if(!t.far)circles.push({x:t.x,z:t.z,r:.4*t.s});});}

/* ---------- julegrana på plassen ---------- */
const XT={x:-7,z:-13};
{const g=spruceGeo(777,true),s=2.1,m=new T.Mesh(g,spMat);m.scale.setScalar(s);m.position.set(XT.x,Hs(XT.x,XT.z)-.1,XT.z);m.castShadow=true;scene.add(m);circles.push({x:XT.x,z:XT.z,r:2.6});
 const H=g.userData.H0*s,base=m.position.y;
 for(let k=0;k<150;k++){const u=k/150,y=base+1.6+u*(H-2.4),rad=(2.5*Math.pow(1-(y-base)/H,.95)+.25)*s*.98,a=u*TAU*9;bulb(V3(XT.x+Math.cos(a)*rad,y-.15,XT.z+Math.sin(a)*rad),k%3===0);}
 /* stjerna i toppen */
 const sh=new T.Shape();for(let k=0;k<10;k++){const a=k/10*TAU+Math.PI/2,r=k%2?.28:.7;k?sh.lineTo(Math.cos(a)*r,Math.sin(a)*r):sh.moveTo(Math.cos(a)*r,Math.sin(a)*r);}
 const star=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:.12,bevelEnabled:true,bevelSize:.04,bevelThickness:.04,bevelSegments:1}),new T.MeshBasicMaterial({color:C(0xffe6a0),toneMapped:false}));
 star.position.set(XT.x,base+H+.35,XT.z);scene.add(star);const sg=glowSprite('255,220,140',4,.8);sg.position.copy(star.position);scene.add(sg);
 XT.star=star;}

/* ---------- bålet: flammer i shader, steiner, benker ---------- */
const fire=new T.Group();fire.position.set(PLAZA.x,Hs(PLAZA.x,PLAZA.z),PLAZA.z);scene.add(fire);
{const logM=std(0x5a3a22),charM=std(0x1a1210);
 for(let i=0;i<7;i++){const gg=new T.Group();gg.rotation.y=i/7*TAU+.2;const l=new T.Mesh(new T.CylinderGeometry(.11,.13,1.6,8),i%2?logM:charM);l.position.set(.36,.6,0);l.rotation.z=.44;l.castShadow=true;gg.add(l);fire.add(gg);}
 const stG=new T.IcosahedronGeometry(.28,1);for(let i=0;i<12;i++){const a=i/12*TAU,s=new T.Mesh(stG,std(0x6a6e78,{flatShading:false}));s.position.set(Math.cos(a)*1.15,.1,Math.sin(a)*1.15);s.scale.set(rnd(.9,1.2),.6,rnd(.9,1.2));s.rotation.y=rnd(0,3);fire.add(s);
   const cap=new T.Mesh(stG,std(0xe8eef8));cap.position.copy(s.position);cap.position.y+=.06;cap.scale.set(s.scale.x*.75,.25,s.scale.z*.75);fire.add(cap);}
 for(let i=0;i<4;i++){const a=i/4*TAU+.4,b=new T.Group();b.position.set(Math.cos(a)*3.4,0,Math.sin(a)*3.4);b.rotation.y=-a+Math.PI/2;fire.add(b);
   const seat=new T.Mesh(new T.CylinderGeometry(.26,.26,2.3,10).rotateZ(Math.PI/2),logM);seat.position.y=.32;seat.castShadow=true;b.add(seat);
   const sn=new T.Mesh(new T.CylinderGeometry(.2,.24,2.1,10,1,false,0,Math.PI).rotateZ(Math.PI/2),std(0xe8eef8));sn.position.y=.42;sn.rotation.x=-Math.PI/2;b.add(sn);
   circles.push({x:PLAZA.x+Math.cos(a)*3.4,z:PLAZA.z+Math.sin(a)*3.4,r:.6});}}
const flameMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{uTime:U.uTime,uPh:{value:0}},
  vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform float uTime,uPh;varying vec2 vU;
    float n(vec2 p){return fract(sin(dot(floor(p),vec2(127.1,311.7)))*43758.5);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(n(i),n(i+vec2(1,0)),f.x),mix(n(i+vec2(0,1)),n(i+vec2(1,1)),f.x),f.y);}
    void main(){vec2 p=vU;float t=uTime*2.2+uPh;
      float w=vn(vec2(p.x*4.,p.y*3.-t*1.6))*.6+vn(vec2(p.x*9.,p.y*7.-t*2.6))*.4;
      float x=(p.x-.5)*2.;x+=(w-.5)*.55*p.y;
      float shape=1.-smoothstep(.0,1.,abs(x)/(.95*(1.-p.y)*(.5+p.y*1.4)+.02));
      float body=shape*smoothstep(0.,.08,p.y)*(1.-smoothstep(.55,1.,p.y+w*.25));
      vec3 c=mix(vec3(1.,.95,.6),vec3(1.,.42,.08),smoothstep(.1,.6,p.y+abs(x)*.4));c=mix(c,vec3(.6,.08,.02),smoothstep(.55,.9,p.y+w*.2));
      gl_FragColor=vec4(c*body*.85,1.);}`});
const flames=[];
[[0,0,1.9,1.1,0],[.18,.12,1.4,.8,1.7],[-.2,-.1,1.5,.85,3.1],[.05,-.2,1.1,.7,4.4]].forEach(([x,z,h,w,ph])=>{const m=flameMat.clone();m.uniforms.uTime=U.uTime;m.uniforms.uPh.value=ph;
  const p=new T.Mesh(new T.PlaneGeometry(w,h).translate(0,h/2,0),m);p.position.set(x,.45,z);fire.add(p);flames.push(p);});
const fg1=glowSprite('255,140,40',2.4,.45),fg2=glowSprite('255,90,20',6,.18);fg1.position.y=1.1;fg2.position.y=1.0;fire.add(fg1,fg2);
const fl=new T.PointLight(C(0xff8a3a),1.1,24,1.6);fl.position.set(PLAZA.x,Hs(PLAZA.x,PLAZA.z)+1.5,PLAZA.z);scene.add(fl);
circles.push({x:PLAZA.x,z:PLAZA.z,r:1.6});
const SN=90,sp=new Float32Array(SN*3),sv=new Float32Array(SN*3);
const resetSpark=i=>{sp[i*3]=rnd(-.4,.4);sp[i*3+1]=rnd(.8,1.4);sp[i*3+2]=rnd(-.4,.4);sv[i*3]=rnd(-.4,.4);sv[i*3+1]=rnd(1,2.6);sv[i*3+2]=rnd(-.4,.4);};
for(let i=0;i<SN;i++){resetSpark(i);sp[i*3+1]+=rnd(0,5);}
const spG=new T.BufferGeometry();spG.setAttribute('position',new T.BufferAttribute(sp,3));
const sparks=new T.Points(spG,new T.PointsMaterial({map:glowTex('255,170,60'),size:.14,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));sparks.frustumCulled=false;fire.add(sparks);

/* ---------- lykter rundt plassen ---------- */
{const postM=std(0x1c1f26,{metalness:.5,roughness:.5}),glassM=new T.MeshBasicMaterial({color:C(0xffd9a0),toneMapped:false});
 for(let i=0;i<6;i++){const a=i/6*TAU+.5,x=PLAZA.x+Math.cos(a)*11,z=PLAZA.z+Math.sin(a)*11;if(pathAt(x,z)>.6&&Math.hypot(x-PLAZA.x,z-PLAZA.z)>9)continue;const g=new T.Group();g.position.set(x,Hs(x,z),z);scene.add(g);
   const pole=new T.Mesh(new T.CylinderGeometry(.06,.09,2.8,8),postM);pole.position.y=1.4;pole.castShadow=true;
   const box=new T.Mesh(new T.CylinderGeometry(.18,.13,.42,6),glassM);box.position.y=3.0;const cap=new T.Mesh(new T.ConeGeometry(.28,.25,6),postM);cap.position.y=3.33;
   const sc=new T.Mesh(new T.ConeGeometry(.22,.1,6),std(0xe8eef8));sc.position.y=3.43;
   const lg=glowSprite('255,205,140',3.2,.6);lg.position.y=3.0;g.add(pole,box,cap,sc,lg);circles.push({x,z,r:.3});}}

/* ---------- snømann og slede ---------- */
{const g=new T.Group();g.position.set(6,Hs(6,-2),-2);g.rotation.y=-.5;scene.add(g);const w=std(0xeef3fb);
 [[.9,.85],[.66,1.95],[.46,2.8]].forEach(([r,y])=>{const s=new T.Mesh(new T.SphereGeometry(r,20,14),w);s.position.y=y;s.scale.y=.92;s.castShadow=true;g.add(s);});
 const nose=new T.Mesh(new T.ConeGeometry(.07,.5,10).rotateX(Math.PI/2),std(0xff8a1a));nose.position.set(0,2.8,.6);g.add(nose);
 [-.15,.15].forEach(ex=>{const e=new T.Mesh(new T.SphereGeometry(.05,8,6),std(0x111111));e.position.set(ex,2.92,.4);g.add(e);});
 [0,1,2].forEach(k=>{const b=new T.Mesh(new T.SphereGeometry(.05,8,6),std(0x111111));b.position.set(0,1.75+k*.22,.64-Math.abs(k-1)*.03);g.add(b);});
 const hat=new T.Mesh(new T.CylinderGeometry(.28,.3,.45,16),std(0x1a1a1f));hat.position.y=3.42;const br=new T.Mesh(new T.CylinderGeometry(.48,.48,.05,16),hat.material);br.position.y=3.2;g.add(hat,br);
 const sc=new T.Mesh(new T.TorusGeometry(.5,.1,8,20),std(0xc0392b));sc.position.y=2.4;sc.rotation.x=Math.PI/2;g.add(sc);
 const tail=new T.Mesh(new T.BoxGeometry(.18,.5,.05),sc.material);tail.position.set(.3,2.15,.45);tail.rotation.z=.2;g.add(tail);
 [-1,1].forEach(s=>{const a=new T.Mesh(new T.CylinderGeometry(.025,.035,1.1,5),std(0x4a3020));a.position.set(s*.85,2.1,0);a.rotation.z=s*-1.0;g.add(a);});
 circles.push({x:6,z:-2,r:.9});}
{const x=-9,z=-9,g=new T.Group();g.position.set(x,Hs(x,z),z);g.rotation.y=.6;scene.add(g);
 const red=std(0xa8262a,{roughness:.5}),dk=std(0x1a1d24,{metalness:.5,roughness:.4}),gold=std(0xc9a84a,{metalness:.7,roughness:.35});
 const prof=new T.Shape();prof.moveTo(-1.2,.35);prof.lineTo(1.0,.35);prof.quadraticCurveTo(1.35,.4,1.3,.95);prof.lineTo(1.05,.95);prof.lineTo(.9,.65);prof.lineTo(-.8,.65);prof.lineTo(-.95,1.35);prof.lineTo(-1.25,1.35);prof.lineTo(-1.2,.35);
 const body=new T.Mesh(new T.ExtrudeGeometry(prof,{depth:1.1,bevelEnabled:true,bevelSize:.04,bevelThickness:.04,bevelSegments:2}).translate(0,0,-.55),red);body.castShadow=true;g.add(body);
 [-.45,.45].forEach(rz=>{const c=new T.CatmullRomCurve3([V3(-1.5,.15,rz),V3(1,.08,rz),V3(1.5,.25,rz),V3(1.7,.6,rz),V3(1.45,.85,rz)]);g.add(new T.Mesh(new T.TubeGeometry(c,24,.04,6),gold));
   [-.8,.6].forEach(px=>{const p=new T.Mesh(new T.CylinderGeometry(.03,.03,.3,6),dk);p.position.set(px,.25,rz);g.add(p);});});
 [[0xc9a43a,.2,.5],[0x2a8a5a,-.4,.4],[0x2a5ab0,.5,-.35]].forEach(([c,bx,bz])=>{const b=new T.Mesh(new T.BoxGeometry(.5,.4,.45),std(c));b.position.set(bx,.88,bz*.6);g.add(b);
   const rb=new T.Mesh(new T.BoxGeometry(.52,.42,.07),std(0xf2f2f2));rb.position.copy(b.position);g.add(rb);const rb2=new T.Mesh(new T.BoxGeometry(.07,.42,.47),rb.material);rb2.position.copy(b.position);g.add(rb2);});
 circles.push({x,z,r:1.7});}

/* ---------- reinsdyr (Quaternius, CC0) ---------- */
const deer=[];
function animalRig(gl){const o=T.SkeletonUtils.clone(gl.scene);
  o.traverse(n=>{if(n.isMesh||n.isSkinnedMesh){n.castShadow=true;n.frustumCulled=false;if(n.material){n.material=n.material.clone();n.material.roughness=.9;n.material.metalness=0;}}});
  const mixer=new T.AnimationMixer(o),acts={};gl.animations.forEach(a=>{const ac=mixer.clipAction(a);ac.play();ac.setEffectiveWeight(0);acts[a.name]={ac,w:0};});return{o,mixer,acts,cur:null};}
function animPlay(a,name,dt){if(!a.acts[name])name=Object.keys(a.acts).find(k=>k.startsWith('Idle'))||Object.keys(a.acts)[0];
  if(a.cur!==name){if(a.acts[name]&&a.cur===null)a.acts[name].w=1;a.cur=name;}
  for(const k in a.acts){const s=a.acts[k];s.w+=((k===name?1:0)-s.w)*Math.min(1,dt*4);s.ac.setEffectiveWeight(s.w);}a.mixer.update(dt);}
function sizeTo(o,h){o.updateMatrixWorld(true);const b=new T.Box3(),v=V3();
  o.traverse(n=>{if(!n.isSkinnedMesh)return;n.skeleton.update();const c=n.geometry.attributes.position.count;for(let i=0;i<c;i+=7){n.boneTransform(i,v);v.applyMatrix4(n.matrixWorld);b.expandByPoint(v);}});
  if(b.isEmpty())b.setFromObject(o);const cur=b.max.y-b.min.y||1;o.scale.multiplyScalar(h/cur);}
{const L=new T.GLTFLoader(),greyish=gl=>{gl.scene.traverse(n=>{if(n.material&&n.material.color){const c=n.material.color,l=c.r*.3+c.g*.59+c.b*.11;c.lerp(new T.Color(l,l,l*1.04),.45).multiplyScalar(.9);}});return gl;};
 const spots=[[60,12,9],[-40,48,10],[28,-78,8],[-30,-60,7]];
 const spawn=(gl,list,h)=>list.forEach(([cx,cz,Rr])=>{const a=animalRig(gl);sizeTo(a.o,h*rnd(.92,1.06));scene.add(a.o);deer.push(Object.assign(a,{cx,cz,R:Rr,ph:rnd(0,TAU),sp:rnd(.9,1.2),graze:rnd(0,8)}));});
 L.load('assets/stag.glb',gl=>spawn(greyish(gl),[spots[0],spots[2]],2.05),undefined,()=>{});
 L.load('assets/deer.glb',gl=>spawn(greyish(gl),[spots[1],spots[3],[64,6,12]],1.6),undefined,()=>{});}

/* ---------- lyspærene som én Points-sky ---------- */
const bulbG=new T.BufferGeometry();bulbG.setAttribute('position',new T.Float32BufferAttribute(bulbP,3));bulbG.setAttribute('color',new T.Float32BufferAttribute(bulbC,3));bulbG.setAttribute('aPh',new T.Float32BufferAttribute(bulbPh,1));
const bulbs=new T.Points(bulbG,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{uTime:U.uTime,uMap:{value:glowTex('255,255,255')},uS:{value:1}},vertexColors:true,
  vertexShader:'uniform float uTime,uS;attribute float aPh;varying vec3 vC;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float tw=.75+.25*sin(uTime*1.3+aPh*7.)+.15*sin(uTime*3.1+aPh);vC=color*tw;gl_PointSize=uS*170./-mv.z;gl_Position=projectionMatrix*mv;}',
  fragmentShader:'uniform sampler2D uMap;varying vec3 vC;void main(){vec4 t=texture2D(uMap,gl_PointCoord);float core=smoothstep(.5,.0,length(gl_PointCoord-.5));gl_FragColor=vec4(vC*(t.a*.9+core*core*1.2),1.);}'}));
bulbs.frustumCulled=false;scene.add(bulbs);

/* ---------- snøfall og stjerneskudd ---------- */
const NN=2200,np=new Float32Array(NN*3),ns=new Float32Array(NN);
for(let i=0;i<NN;i++){np[i*3]=rnd(-40,40);np[i*3+1]=rnd(0,30);np[i*3+2]=rnd(-60,20);ns[i]=rnd(.7,1.8);}
const ng=new T.BufferGeometry();ng.setAttribute('position',new T.BufferAttribute(np,3));
const snowP=new T.Points(ng,new T.PointsMaterial({map:glowTex('255,255,255'),size:.12,transparent:true,opacity:.8,depthWrite:false}));snowP.frustumCulled=false;scene.add(snowP);
const trail=[];for(let k=0;k<8;k++){const s=glowSprite('220,235,255',9-k*.8,1-k*.11);s.visible=false;scene.add(s);trail.push(s);}
let nextStar=4,tStart=-10;const p0=V3(),dir=V3();

const cabinLight=new T.PointLight(C(0xffb060),0,12,1.6);scene.add(cabinLight);
let indoor=0;
const gy=(x,z)=>Hs(x,z)+1.7;
const orbs=[toWorld(cabins[0],1.2,1.35,.4),toWorld(cabins[3],-1.2,1.35,.4),V3(30,Hs(30,-34)+1.4,-34),V3(-34,Hs(-34,-10)+1.4,-10),
  V3(75,Hs(75,62)+1.4,62),V3(-75,Hs(-75,72)+1.4,72),V3(66,Hs(66,12)+1.4,12),V3(0,Hs(0,-110)+1.4,-110)];
const cp=V3();
return{scene,audio:'winter',start:[2,gy(2,7),7],orbs,shadows:true,post:{bloom:1},
  help:'Gå rundt i landsbyen, inn i hyttene og bort til julegrana og kirka. Finn 8 stjerner (følg lysstrålene). Se rett ned for å stoppe.',
  move:{speed:2.4,flight:false,ground:gy,limit:190,circles,rooms},
  debug:{cabins,deer,firs,XT,bulbs,Hs},
  update(t,dt){
    U.uTime.value=t;amats.forEach(m=>m.uniforms.time.value=t);
    head.getWorldPosition(cp);
    flames.forEach(f=>{f.rotation.y=Math.atan2(cp.x-fire.position.x,cp.z-fire.position.z);});
    fg1.scale.setScalar(2.4*(1+.1*Math.sin(t*11)));fl.intensity=1.1+.25*Math.sin(t*13)+.15*Math.sin(t*23);
    for(let i=0;i<SN;i++){sp[i*3]+=sv[i*3]*dt;sp[i*3+1]+=sv[i*3+1]*dt;sp[i*3+2]+=sv[i*3+2]*dt;if(sp[i*3+1]>7)resetSpark(i);}
    spG.attributes.position.needsUpdate=true;
    if(XT.star)XT.star.rotation.y=t*.4;
    const cx=rig.position.x,cz=rig.position.z;
    for(let i=0;i<NN;i++){np[i*3+1]-=ns[i]*dt;np[i*3]+=Math.sin(t*.5+i)*.3*dt;if(np[i*3+1]<0)np[i*3+1]=30;}
    snowP.position.set(cx,rig.position.y-1.7,cz-20);ng.attributes.position.needsUpdate=true;snowP.visible=indoor<.5;
    if(t>nextStar){tStart=t;nextStar=t+rnd(7,13);p0.set(rnd(-250,250),rnd(150,260),-rnd(250,400));dir.set(rnd(-1,1),rnd(-.5,-.2),rnd(-.3,.3)).normalize();}
    const age=t-tStart;trail.forEach((s,k)=>{const a=age-k*.035;s.visible=a>0&&a<1.3;if(s.visible)s.position.copy(p0).addScaledVector(dir,a*260);});
    cabins.forEach(c=>{c.inn.visible=Math.hypot(c.x-cx,c.z-cz)<18;
      c.smoke.forEach(o=>{const f=(t*.18+o.ph)%1;o.s.position.set(c.chim.x+f*1.6+Math.sin(t+o.ph*9)*.2,c.chim.y+f*5,c.chim.z);o.s.scale.setScalar(.8+f*2.8);o.s.material.opacity=(1-f)*.3*Math.min(1,f*6);});});
    deer.forEach(d=>{const dd=Math.hypot(d.cx-cx,d.cz-cz);if(dd>140)return;
      const cyc=(t*.05+d.ph)%1,walking=cyc<.55;if(walking)d.ph+=dt*d.sp/d.R;
      const a=d.ph*TAU,x=d.cx+Math.cos(a)*d.R,z=d.cz+Math.sin(a)*d.R;d.o.position.set(x,Hs(x,z),z);d.o.rotation.y=-a;
      animPlay(d,walking?'Walk':(cyc<.8?'Eating':'Idle'),dt);});
    let near=null,nd=1e9,inside=false;
    cabins.forEach(c=>{const d=Math.hypot(c.x-cx,c.z-cz);if(d<nd){nd=d;near=c;}});
    if(near){const s=Math.sin(near.yaw),co=Math.cos(near.yaw),dx=cx-near.x,dz=cz-near.z,lx=dx*co-dz*s,lz=dx*s+dz*co;
      inside=Math.abs(lx)<WD/2-.1&&Math.abs(lz)<DP/2-.1;cabinLight.position.copy(toWorld(near,0,HT-.7,0));}
    indoor+=((inside?1:0)-indoor)*Math.min(1,dt*4);AU.indoor=indoor;setSlow(1-.55*indoor);
    hemi.intensity=.42*(1-.4*indoor);moonL.intensity=.9*(1-.75*indoor);cabinLight.intensity=2.2*indoor;
    cabins.forEach(c=>c.glows.forEach(o=>o.visible=!(inside&&c===near)));
  }};
};
