/* Byen: ekte steder i Bergen bygd fra åpne kartdata.
   Terreng: Kartverket DTM 1 m (CC BY 4.0). Bygninger, veier, vann og trær: Overture Maps / OpenStreetMap (ODbL).
   Dataene er forhåndsbehandlet til assets/city/<navn>.json og <navn>_g.jpg (malt bakketekstur).
   Bygningene lages her: vegger med vinduer i shaderen (etasjer á 3 m), saltak, valmtak, pulttak eller flatt tak.
   Lastes av index.html og kalles som buildByen(X,'bryggen'|'hellen'). */
window.buildByen=function(X,name){
'use strict';
const {T,C,TAU,clamp,glowTex,rig,head,AU,toast,discover,starField,pxScale,toneEnv,noiseTick}=X;
const V3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
/* synkron lasting: verdenen må kjenne stjerner og startpunkt før enter() */
const xhr=new XMLHttpRequest();xhr.open('GET','assets/city/'+name+'.json',false);xhr.send();
const D=JSON.parse(xhr.responseText);
const half=D.half,G=D.G,step=D.step;
const raw=atob(D.terr),hbuf=new Int16Array(raw.length/2);for(let i=0;i<hbuf.length;i++)hbuf[i]=(raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8))<<16>>16;
const HG=new Float32Array(hbuf.length);for(let i=0;i<hbuf.length;i++)HG[i]=hbuf[i]/20;
function H(x,z){
  const fx=clamp((x+half)/step,0,G-1.001),fz=clamp((z+half)/step,0,G-1.001),ix=Math.floor(fx),iz=Math.floor(fz),ax=fx-ix,az=fz-iz,i=iz*G+ix;
  return (HG[i]*(1-ax)+HG[i+1]*ax)*(1-az)+(HG[i+G]*(1-ax)+HG[i+G+1]*ax)*az;
}
const SEA=0;
const ground=(x,z)=>Math.max(H(x,z),SEA+.15);

const scene=new T.Scene();
/* blåtime: lys horisont i vest, mørkere oppover */
const FOGC=C(0x33405e);scene.fog=new T.FogExp2(FOGC,.0019);scene.background=FOGC;
const skyM=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{},
  vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 vD;void main(){float y=vD.y;vec3 hz=vec3(.27,.31,.45),lo=vec3(.42,.38,.5),zen=vec3(.07,.1,.21);
    float w=max(0.,dot(normalize(vD.xz+1e-4),normalize(vec2(-.8,.2))));
    vec3 c=mix(hz,zen,smoothstep(0.,.5,y));c=mix(c,lo+vec3(.25,.12,.02)*pow(w,4.),(1.-smoothstep(-.02,.22,y))*(.5+.5*pow(w,2.)));
    gl_FragColor=vec4(pow(c,vec3(2.2)),1.);}`});
const sky=new T.Mesh(new T.SphereGeometry(3000,32,16),skyM);scene.add(sky);
const stars=starField(900,2600,2);stars.material.opacity=.45;scene.add(stars);
scene.add(new T.HemisphereLight(C(0x7286b8),C(0x3a3428),.62));
const moon=new T.DirectionalLight(C(0xb8c8ec),.42);moon.position.set(-300,420,-200);scene.add(moon);
scene.add(new T.AmbientLight(C(0x404860),.25));

/* ---------- terreng med malt bakketekstur, og en kant som går ut i tåka ---------- */
{
  const gT=new T.TextureLoader().load('assets/city/'+name+'_g.jpg');gT.encoding=T.sRGBEncoding;gT.anisotropy=8;
  const EXT=1600,N=G+2,pos=new Float32Array(N*N*3),uv=new Float32Array(N*N*2);
  const cx=i=>i===0?-half-EXT:i===N-1?half+EXT:-half+(i-1)*step;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=cx(i),z=cx(j),k=j*N+i;
    let y=H(x,z);if(y<.12)y=-.8;if(i===0||j===0||i===N-1||j===N-1)y=y>1?y*.9+6:-.5;
    pos[k*3]=x;pos[k*3+1]=y;pos[k*3+2]=z;uv[k*2]=clamp((x+half)/(2*half),0,1);uv[k*2+1]=1-clamp((z+half)/(2*half),0,1);}
  const idx=[];for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){const a=j*N+i,b=a+1,c=a+N,d=c+1;idx.push(a,c,b,b,c,d);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  /* detalj nær kameraet: flisbar støy (asfaltkorn, gress) og en svak rute i stor skala, så bakken ikke blir et uskarpt teppe */
  const dc=document.createElement('canvas');dc.width=dc.height=128;const dx=dc.getContext('2d'),im=dx.createImageData(128,128);
  const nz=new Float32Array(128*128);for(let o=0;o<4;o++){const f=4<<o,amp=1/(1<<o),gr=[];for(let k=0;k<(f+1)*(f+1);k++)gr.push(Math.random());
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){const gx=x/128*f,gy=y/128*f,ix=Math.floor(gx),iy=Math.floor(gy),ax=gx-ix,ay=gy-iy,sm=t=>t*t*(3-2*t);
      const g=(i,j)=>gr[(j%f)*(f+1)+(i%f)];nz[y*128+x]+=amp*((g(ix,iy)*(1-sm(ax))+g(ix+1,iy)*sm(ax))*(1-sm(ay))+(g(ix,iy+1)*(1-sm(ax))+g(ix+1,iy+1)*sm(ax))*sm(ay));}}
  for(let k=0;k<128*128;k++){const v=Math.min(255,Math.max(0,(nz[k]/1.875-.5)*260+128+(Math.random()-.5)*50));im.data[k*4]=im.data[k*4+1]=im.data[k*4+2]=v;im.data[k*4+3]=255;}
  dx.putImageData(im,0,0);const dT=new T.CanvasTexture(dc);dT.wrapS=dT.wrapT=T.RepeatWrapping;
  const m=new T.MeshLambertMaterial({map:gT});
  m.onBeforeCompile=sh=>{sh.uniforms.uDet={value:dT};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uDet;varying vec3 vWp;')
      .replace('#include <map_fragment>',`#include <map_fragment>
      {float dd=length(vWp-cameraPosition);float k=1.-smoothstep(25.,90.,dd);
       float a=texture2D(uDet,vWp.xz/2.3).r,b=texture2D(uDet,vWp.xz/11.).r;
       diffuseColor.rgb*=mix(1.,.72+.56*a,.55*k)*mix(1.,.8+.4*b,.6);}`);};
  const terr=new T.Mesh(g,m);scene.add(terr);
}
/* ---------- sjø: mørkt vann med himmelrefleks og krusninger ---------- */

const waterM=new T.ShaderMaterial({uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{uTime:{value:0}}]),transparent:false,fog:true,
  vertexShader:`varying vec3 vW;
#include <fog_pars_vertex>
void main(){vec4 wp=modelMatrix*vec4(position,1.);vW=wp.xyz;vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
  fragmentShader:`uniform float uTime;varying vec3 vW;
#include <fog_pars_fragment>
void main(){vec3 v=normalize(cameraPosition-vW);
  vec2 p=vW.xz*.35;float t=uTime;float dd=length(cameraPosition-vW);float fade=1./(1.+dd/35.);
  vec3 n=normalize(vec3((sin(p.x*1.7+t*.9)*.05+sin(p.y*2.3-t*1.1)*.04+sin((p.x+p.y)*4.1+t*1.7)*.02)*fade,1.,(cos(p.y*1.9+t*.8)*.05+cos((p.x-p.y)*3.7-t*1.3)*.025)*fade));
  float f=pow(1.-max(0.,dot(n,v)),3.)*.85+.14;
  vec3 r=reflect(-v,n);float w=max(0.,dot(normalize(r.xz+1e-4),normalize(vec2(-.8,.2))));
  vec3 sky=mix(vec3(.27,.31,.45),vec3(.07,.1,.21),smoothstep(0.,.5,r.y))+vec3(.2,.1,.03)*pow(w,4.)*(1.-smoothstep(0.,.2,r.y));
  vec3 c=mix(vec3(.025,.05,.07),sky,f);
  /* bylys som glitrer i krusningene */
  float gl=pow(max(0.,sin(p.x*9.+t*1.3+sin(p.y*3.))*sin(p.y*8.-t*1.1+sin(p.x*2.7))),14.);
  c+=vec3(1.,.7,.38)*gl*(.35+.65*f)*.9*(1.-smoothstep(20.,70.,dd));
  gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
#include <fog_fragment>
}`});
const waterU=waterM.uniforms;
const sea=new T.Mesh(new T.PlaneGeometry(9000,9000).rotateX(-Math.PI/2),waterM);sea.position.y=SEA;scene.add(sea);
D.water.forEach(w=>{const pts=[];for(let i=0;i<w.r.length;i+=2)pts.push(new T.Vector2(w.r[i]/10,-w.r[i+1]/10));
  const g=new T.ShapeGeometry(new T.Shape(pts)).rotateX(-Math.PI/2);const m=new T.Mesh(g,waterM);m.position.y=w.y;scene.add(m);});

/* ---------- bygninger ---------- */
function clipHalf(poly,nx,nz,d){/* behold punkter der nx*u+nz*v+d >= 0 (Sutherland–Hodgman) */
  const out=[],n=poly.length;if(!n)return out;
  for(let i=0;i<n;i++){const a=poly[i],b=poly[(i+1)%n],fa=nx*a[0]+nz*a[1]+d,fb=nx*b[0]+nz*b[1]+d;
    if(fa>=0)out.push(a);if((fa>=0)!==(fb>=0)){const t=fa/(fa-fb);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}
  return out;
}
const WP=[],WC=[],WA=[],WB=[],WI=[];  /* vegger: pos, farge, (u, v, kantlengde, vegghøyde), (id, flagg) */
const RP=[],RC=[],RN=[];               /* tak: pos, farge, normal */
let wv=0;
function wallQuad(ax,az,bx,bz,y0,ya,yb,col,id,fl,u0,len){
  const nx=bz-az,nz=-(bx-ax),l=Math.hypot(nx,nz)||1;
  WP.push(ax,y0,az, bx,y0,bz, bx,yb,bz, ax,ya,az);
  for(let k=0;k<4;k++){WC.push(col[0],col[1],col[2]);WB.push(id,fl);}
  WA.push(u0,0,len,ya-y0, u0+len,0,len,yb-y0, u0+len,yb-y0,len,yb-y0, u0,ya-y0,len,ya-y0);
  WI.push(wv,wv+1,wv+2,wv,wv+2,wv+3);wv+=4;
}
function roofTri(pts,col){/* pts: liste av [x,y,z] i et plan, triangulert av ShapeUtils */
  if(pts.length<3)return;
  const v2=pts.map(p=>new T.Vector2(p[0],p[2]));
  let tris;try{tris=T.ShapeUtils.triangulateShape(v2,[]);}catch(e){return;}
  const a=V3(...pts[0]),b=V3(),c=V3(),n=V3();
  tris.forEach(t=>{const p0=pts[t[0]],p1=pts[t[1]],p2=pts[t[2]];
    a.set(...p0);b.set(...p1).sub(a);c.set(...p2).sub(a);n.crossVectors(b,c);if(n.y<0){n.negate();RP.push(...p0,...p2,...p1);}else RP.push(...p0,...p1,...p2);
    n.normalize();for(let k=0;k<3;k++){RN.push(n.x,n.y,n.z);RC.push(col[0],col[1],col[2]);}});
}
const shade=(c,k)=>[c[0]/255*k,c[1]/255*k,c[2]/255*k];
D.b.forEach((B,bi)=>{
  if(B.w+B.h>40&&B.W<4)return; /* master og piper */
  const rings=B.r.map(r=>{const p=[];for(let i=0;i<r.length;i+=2)p.push([r[i]/10,r[i+1]/10]);return p;});
  const ax=B.a[0],az=B.a[1],cx=B.c[0],cz=B.c[1];
  const toU=(x,z)=>(x-cx)*ax+(z-cz)*az,toV=(x,z)=>-(x-cx)*az+(z-cz)*ax;
  const Wd=B.W/2,Ld=B.L/2,rh=B.h,type=B.t;
  const eave=B.b+B.top*.55+B.w;
  const roofY=(x,z)=>{const u=toU(x,z),v=toV(x,z);
    if(type==='g')return eave+rh*Math.max(0,1-Math.abs(v)/Wd);
    if(type==='h'){const dd=Math.max(0,Ld-Wd);return eave+rh*Math.max(0,Math.min((Wd-Math.abs(v))/Wd,(Ld-Math.abs(u))/Wd));}
    if(type==='s')return eave+rh*(v+Wd)/(2*Wd);
    return eave;};
  const fc=shade(B.fc,1),rc=shade(B.rc,.95);
  const id=(bi*7.31)%97.3;
  /* vegger: sett inn punkter der gavlen knekker (v=0) */
  rings.forEach(ring=>{
    let pts=ring;
    if(type==='g'){const q=[];for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],va=toV(...a),vb=toV(...b);q.push(a);
      if((va>0&&vb<0)||(va<0&&vb>0)){const t=va/(va-vb);q.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}pts=q;}
    let u=0;
    for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.05)continue;
      wallQuad(a[0],a[1],b[0],b[1],B.b,roofY(...a),roofY(...b),fc,id+i*.37,B.f,0,len);}
  });
  /* tak */
  const ext=rings[0];
  if(type==='f'||ext.length<3){
    const sh=new T.Shape(ext.map(p=>new T.Vector2(p[0],p[1])));
    let tris;try{tris=T.ShapeUtils.triangulateShape(ext.map(p=>new T.Vector2(p[0],p[1])),rings.slice(1).map(r=>r.map(p=>new T.Vector2(p[0],p[1]))));}catch(e){tris=[];}
    const all=ext.concat(...rings.slice(1));
    tris.forEach(t=>{const P=t.map(k=>all[k]);const cr=(P[1][0]-P[0][0])*(P[2][1]-P[0][1])-(P[1][1]-P[0][1])*(P[2][0]-P[0][0]);
      const o=cr>0?[0,2,1]:[0,1,2];o.forEach(k=>{RP.push(P[k][0],eave+.05,P[k][1]);RN.push(0,1,0);RC.push(rc[0]*.85,rc[1]*.85,rc[2]*.85);});});
    return;
  }
  /* skrå tak: klipp omrisset i plane biter i takets lokale ramme (u langs mønet, v på tvers) */
  const loc=ext.map(p=>[toU(...p),toV(...p)]);
  const back=(u,v)=>[cx+u*ax-v*az,cz+u*az+v*ax];
  let pieces=[];
  if(type==='g')pieces=[clipHalf(loc,0,1,0),clipHalf(loc,0,-1,0)];
  else if(type==='s')pieces=[loc];
  else{const d=Math.max(0,Ld-Wd);
    pieces=[clipHalf(clipHalf(clipHalf(loc,0,1,0),-1,1,d),1,1,d),
            clipHalf(clipHalf(clipHalf(loc,0,-1,0),-1,-1,d),1,-1,d),
            clipHalf(clipHalf(loc,1,-1,-d),1,1,-d),
            clipHalf(clipHalf(loc,-1,-1,-d),-1,1,-d)];}
  pieces.forEach(pc=>{if(pc.length<3)return;roofTri(pc.map(([u,v])=>{const [x,z]=back(u,v);return [x,roofY(x,z)+.02,z];}),rc);});
});
/* kollisjon: alle veggkanter i et rutenett på 8 m, spilleren skyves ut fra kanter nærmere enn .4 m */
const CG=8,CN=Math.ceil(2*half/CG)+1,cells=new Map();
function addSeg(ax,az,bx,bz){
  const x0=Math.floor((Math.min(ax,bx)+half-.5)/CG),x1=Math.floor((Math.max(ax,bx)+half+.5)/CG),z0=Math.floor((Math.min(az,bz)+half-.5)/CG),z1=Math.floor((Math.max(az,bz)+half+.5)/CG);
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){const k=j*CN+i;let c=cells.get(k);if(!c)cells.set(k,c=[]);c.push(ax,az,bx,bz);}
}
D.b.forEach(B=>{if(B.w<2)return;B.r.forEach(r=>{for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length;addSeg(r[i]/10,r[i+1]/10,r[j]/10,r[j+1]/10);}});});
function collideCity(p){
  const lim=half-3;p.x=clamp(p.x,-lim,lim);p.z=clamp(p.z,-lim,lim);
  const c=cells.get(Math.floor((p.z+half)/CG)*CN+Math.floor((p.x+half)/CG));if(!c)return;
  const R=.4;
  for(let i=0;i<c.length;i+=4){const ax=c[i],az=c[i+1],ex=c[i+2]-ax,ez=c[i+3]-az,l2=ex*ex+ez*ez||1;
    const t=clamp(((p.x-ax)*ex+(p.z-az)*ez)/l2,0,1),qx=ax+ex*t,qz=az+ez*t,dx=p.x-qx,dz=p.z-qz,d=Math.hypot(dx,dz);
    if(d<R&&d>1e-5){p.x=qx+dx/d*R;p.z=qz+dz/d*R;}}
}
/* vegg-shader: vinduer per etasje, opplyste vinduer varme, trehus får panel */
const winU={uLit:{value:.42},uTime:{value:0}};
const wallG=new T.BufferGeometry();
wallG.setAttribute('position',new T.Float32BufferAttribute(WP,3));wallG.setAttribute('color',new T.Float32BufferAttribute(WC,3));
wallG.setAttribute('aW',new T.Float32BufferAttribute(WA,4));wallG.setAttribute('aB',new T.Float32BufferAttribute(WB,2));wallG.setIndex(WI);wallG.computeVertexNormals();
const wallM=new T.MeshLambertMaterial({vertexColors:true});
wallM.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,winU);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aW;attribute vec2 aB;varying vec4 vWin;varying vec2 vB;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvWin=aW;vB=aB;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform float uLit,uTime;varying vec4 vWin;varying vec2 vB;
float hsh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
{
  float u=vWin.x,v=vWin.y,len=vWin.z,wh=vWin.w,fl=vB.y;
  float fl2=floor(fl+.5);float wood=mod(fl2,2.),shop=step(1.5,fl2);
  float cw=2.7,nC=max(1.,floor(len/cw));float uu=(u-floor(u/len+1e-4)*len);
  float off=(len-nC*cw)*.5;float lu=u-off;
  float cell=floor(lu/cw),fu=lu-cell*cw;
  float flr=floor(v/3.),fv=v-flr*3.;
  float inWin=step(.75,fu)*step(fu,1.95)*step(.95,fv)*step(fv,2.35)*step(0.,lu)*step(lu,nC*cw)*step(v,wh-.7)*step(2.2,len)*step(.5,v);
  /* butikker: store vinduer i første etasje */
  float shopW=shop*step(v,3.)*step(.5,v)*step(.3,fu)*step(fu,2.4)*step(0.,lu)*step(lu,nC*cw)*step(2.2,len);
  inWin=max(inWin,shopW);
  float id=floor(vB.x*10.+.5);float r=hsh(vec3(id,flr,cell));
  float lit=step(r,uLit+shopW*.25);
  vec3 warm=mix(vec3(1.,.62,.3),vec3(1.,.8,.55),hsh(vec3(cell,id,flr+3.)));
  vec3 glass=vec3(.05,.07,.1);
  diffuseColor.rgb=mix(diffuseColor.rgb*(1.-wood*.18*step(.82,fract(u/.22))),glass,inWin);
  totalEmissiveRadiance+=inWin*lit*warm*(.5+.35*hsh(vec3(id,cell,flr)))*(1.-.4*shopW);
  /* karm rundt vinduene */
  float fr=step(.6,fu)*step(fu,2.1)*step(.8,fv)*step(fv,2.5)*(1.-inWin)*step(v,wh-.55)*step(2.2,len)*step(.5,v)*step(0.,lu)*step(lu,nC*cw)*(1.-shop*step(v,3.));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.9,.86),fr*wood);
  /* sokkel */
  diffuseColor.rgb*=mix(.75,1.,step(.45,v))*(.62+.38*smoothstep(0.,4.,v));
}`);
};
const walls=new T.Mesh(wallG,wallM);scene.add(walls);
const roofG=new T.BufferGeometry();roofG.setAttribute('position',new T.Float32BufferAttribute(RP,3));roofG.setAttribute('normal',new T.Float32BufferAttribute(RN,3));roofG.setAttribute('color',new T.Float32BufferAttribute(RC,3));
const roofs=new T.Mesh(roofG,new T.MeshLambertMaterial({vertexColors:true}));scene.add(roofs);

/* ---------- trær: løvtrær (rund krone) og bartrær (kjegler), instansiert ---------- */
{
  const decid=(()=>{const tr=new T.CylinderGeometry(.12,.18,2.4,5).translate(0,1.2,0);
    const pos=[],col=[];[[tr,[.28,.22,.17]],[new T.IcosahedronGeometry(1.9,0).translate(0,3.7,0),[1,1,1]],[new T.IcosahedronGeometry(1.3,0).rotateY(.6).translate(.7,4.9,.3),[1,1,1]]].forEach(([g,c])=>{const n=g.toNonIndexed();const p=n.attributes.position.array;for(let i=0;i<p.length;i+=3){pos.push(p[i],p[i+1],p[i+2]);const j=c[0]===1?.8+.2*Math.random():1;col.push(c[0]*j,c[1]*j,c[2]*j);}});
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();return g;})();
  const conif=(()=>{const parts=[[new T.CylinderGeometry(.1,.14,1.2,5).translate(0,.6,0),[.28,.22,.17]],[new T.ConeGeometry(1.8,3.2,7).translate(0,2.4,0),[1,1,1]],[new T.ConeGeometry(1.35,2.6,7).translate(0,3.9,0),[1,1,1]],[new T.ConeGeometry(.85,2.2,7).translate(0,5.2,0),[1,1,1]]];
    const pos=[],col=[];parts.forEach(([g,c])=>{const n=g.toNonIndexed();const p=n.attributes.position.array;for(let i=0;i<p.length;i+=3){pos.push(p[i],p[i+1],p[i+2]);col.push(...c);}});
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();return g;})();
  const lists=[D.trees.filter(t=>t[3]===0),D.trees.filter(t=>t[3]===1)];
  [[decid,lists[0],[[.24,.34,.16],[.3,.38,.18],[.2,.3,.15],[.34,.36,.2]]],[conif,lists[1],[[.12,.2,.13],[.14,.22,.14],[.1,.17,.12]]]].forEach(([g,L,cols])=>{
    if(!L.length)return;const m=new T.InstancedMesh(g,new T.MeshLambertMaterial({vertexColors:true}),L.length);const d=new T.Object3D(),c=new T.Color();
    L.forEach((t,i)=>{d.position.set(t[0],H(t[0],t[1])-.1,t[1]);d.rotation.y=(i*2.39)%TAU;d.scale.setScalar(t[2]);d.updateMatrix();m.setMatrixAt(i,d.matrix);const k=cols[i%cols.length];c.setRGB(k[0],k[1],k[2]);m.setColorAt(i,c);});
    scene.add(m);});
}

/* ---------- gatelys: glød i lyktene og lyse flekker på bakken (én Points-sky + én mesh) ---------- */
{
  const n=D.lamps.length,p=new Float32Array(n*3);
  D.lamps.forEach((l,i)=>{p[i*3]=l[0];p[i*3+1]=H(l[0],l[1])+5.2;p[i*3+2]=l[1];});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));
  const m=new T.ShaderMaterial({uniforms:{uTex:{value:glowTex('255,214,150')},uPx:pxScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'uniform float uPx;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(.4*uPx/-mv.z,1.5,40.);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform sampler2D uTex;void main(){vec4 t=texture2D(uTex,gl_PointCoord);gl_FragColor=vec4(t.rgb*t.a*1.3,1.);}'});
  const pts=new T.Points(g,m);pts.frustumCulled=false;scene.add(pts);
  /* lysflekker: én kvadrat per lykt, drapert flatt like over bakken */
  const q=[],uv=[],ix=[];D.lamps.forEach((l,i)=>{const y=H(l[0],l[1])+.08,s=5.5;[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([a,b])=>{q.push(l[0]+a*s,H(l[0]+a*s*.7,l[1]+b*s*.7)+.12,l[1]+b*s);uv.push((a+1)/2,(b+1)/2);});ix.push(i*4,i*4+2,i*4+1,i*4,i*4+3,i*4+2);});
  const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(q,3));pg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));pg.setIndex(ix);
  const pm=new T.MeshBasicMaterial({map:glowTex('255,200,130'),transparent:true,opacity:.42,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2});
  scene.add(new T.Mesh(pg,pm));
}

/* ---------- stjerner og startpunkt fra dataene ---------- */
const orbs=D.orbs.map(o=>V3(o[0],ground(o[0],o[1])+1.5,o[1]));
const S0=D.start;
const credit=D.credit,told=[];

return{scene,audio:'city',start:[S0[0],ground(S0[0],S0[1])+1.7,S0[1]],orbs,post:{bloom:.75},
  move:{speed:3.4,flight:false,ground:(x,z)=>ground(x,z)+1.7,limit:half*1.5,collide:collideCity},
  help:(name==='bryggen'?'Bryggen i Bergen, bygd fra åpne kartdata. ':'Området rundt Hellen skole, bygd fra åpne kartdata. ')+'Gå med «Gå»-knappen eller ved å gå på stedet. Finn 8 stjerner ved kjente bygg. Kart: '+credit,
  debug:{D,H,walls,roofs},
  /* lyd: fjern bybrus, vind, båtplask nær sjøen og måker i ulike retninger */
  audioLayer(){
    const c=AU.ctx,out=c.createGain();out.gain.value=0;out.connect(AU.master);
    const src=c.createBufferSource();src.buffer=AU.brown;src.loop=true;src.start();
    const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=260;const g=c.createGain();g.gain.value=.55;src.connect(f);f.connect(g);g.connect(out);
    const w=c.createBufferSource();w.buffer=AU.white;w.loop=true;w.start();const wf=c.createBiquadFilter();wf.type='bandpass';wf.frequency.value=600;wf.Q.value=.6;const wg=c.createGain();wg.gain.value=.025;w.connect(wf);wf.connect(wg);wg.connect(out);
    let gull=6;
    return{out,tick(t,dt){
      const p=rig.position,nearSea=clamp(1-(H(p.x,p.z)-1)/12,0,1);
      wg.gain.value=.02+.02*Math.sin(t*.13)**2;
      if(Math.random()<dt*1.6*nearSea)noiseTick(AU.around?AU.around(6,-1.5,out):out,.25+Math.random()*.3,'lowpass',380+Math.random()*300,.05+.07*Math.random());
      gull-=dt*(.4+nearSea);if(gull<0){gull=7+Math.random()*16;const d=AU.around?AU.around(30+Math.random()*40,12,out):out;
        const n=2+Math.floor(Math.random()*4);for(let i=0;i<n;i++)setTimeout(()=>AU.ctx&&toneEnv(d,'sawtooth',1500+Math.random()*200,950,.28,.035,9),i*230);}
    }};
  },
  onEnter(){window.__vr&&window.__vr.setYaw(S0[2]);toast(name==='bryggen'?'Bryggen i blåtimen':'Hellen i blåtimen',3);},
  update(t,dt){
    /* navnet på stedet når du nærmer deg en stjerne */
    const rp=rig.position;D.orbs.forEach((o,i)=>{if(o[2]&&!told[i]&&Math.hypot(rp.x-o[0],rp.z-o[1])<28){told[i]=1;toast('📍 '+o[2],4);}});
    waterU.uTime.value=t;winU.uTime.value=t;sky.position.copy(rig.position);stars.position.copy(rig.position);}
};
};
