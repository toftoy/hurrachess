/* Nordlysekko: en vinterdal som sover til stemmen din vekker den.
   Lav tone: mose, sopp og lystrær vokser. Høy tone: nordlyset danser og skifter farge.
   Klapp: lysbølge over dalen, og fjellene svarer. Blås / shhh: vind og fokksnø.
   Stillhet: revene kommer nærmere. Kort «hu»: ugla svarer. Melodi: himmelen synger tilbake.
   Lastes av index.html og kalles som buildNordlys(X), der X er hjelpere fra hovedskriptet. */
window.buildNordlys=function(X){
'use strict';
const {T,C,TAU,clamp,glowTex,glowSprite,std,rig,head,AU,toast,discover,starField,cabinKit,toneEnv,noiseTick}=X;
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
let seed=20261217;
const R=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const rr=(a,b)=>a+R()*(b-a),rnd=(a,b)=>a+Math.random()*(b-a);
const V3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

/* ---------- støy ---------- */
const perm=new Uint8Array(512);{const p=[...Array(256).keys()];for(let i=255;i>0;i--){const j=Math.floor(R()*(i+1));[p[i],p[j]]=[p[j],p[i]];}for(let i=0;i<512;i++)perm[i]=p[i&255];}
const G2=[[1,1],[-1,1],[1,-1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
function sn(x,y){
  const F=.366025403,G=.211324865,s=(x+y)*F,i=Math.floor(x+s),j=Math.floor(y+s),t=(i+j)*G,x0=x-(i-t),y0=y-(j-t);
  const i1=x0>y0?1:0,j1=1-i1,x1=x0-i1+G,y1=y0-j1+G,x2=x0-1+2*G,y2=y0-1+2*G,ii=i&255,jj=j&255;let n=0,q,g;
  q=.5-x0*x0-y0*y0;if(q>0){g=G2[perm[ii+perm[jj]]&7];q*=q;n+=q*q*(g[0]*x0+g[1]*y0);}
  q=.5-x1*x1-y1*y1;if(q>0){g=G2[perm[ii+i1+perm[jj+j1]]&7];q*=q;n+=q*q*(g[0]*x1+g[1]*y1);}
  q=.5-x2*x2-y2*y2;if(q>0){g=G2[perm[ii+1+perm[jj+1]]&7];q*=q;n+=q*q*(g[0]*x2+g[1]*y2);}
  return 70*n;
}
const fbm=(x,y,o=4)=>{let a=1,f=1,s=0,n=0;for(let i=0;i<o;i++){s+=a*sn(x*f,y*f);n+=a;a*=.5;f*=2.03;}return s/n;};

/* ---------- landskap ---------- */
const LAKE={x:-24,z:-30,r:14},CAB={x:14,z:-20},WOLF={x:-43.3,z:-1.6};
function Hb(x,z){
  const r=Math.hypot(x,z);
  let h=fbm(x*.011+3.1,z*.011-1.7,4)*7+fbm(x*.045+7,z*.045,2)*.9;
  h*=.3+.7*sstep(8,50,r);
  const m=sstep(120,340,r);
  if(m>0){const q=sn(x*.0036+9,z*.0036-4),rid=1-Math.sqrt(q*q+.014); /* myk rygg: ikke knivskarpe kammer */h+=m*(18+105*rid*rid*(.6+.4*fbm(x*.009,z*.009,3)));}
  return h;
}
const LAKEY=Hb(LAKE.x,LAKE.z)-1.2,CABY=Hb(CAB.x,CAB.z);
function H(x,z){
  let h=Hb(x,z);
  const dl=Math.hypot(x-LAKE.x,z-LAKE.z),lb=1-sstep(LAKE.r-3,LAKE.r+9,dl);h=h*(1-lb)+(LAKEY-1)*lb;
  if(dl>LAKE.r-1)h=Math.max(h,LAKEY+.5*sstep(LAKE.r-1,LAKE.r+5,dl)*(1-sstep(LAKE.r+16,LAKE.r+30,dl)));
  const dc=Math.hypot(x-CAB.x,z-CAB.z),cf=1-sstep(5.5,11,dc);h=h*(1-cf)+CABY*cf;
  return h;
}
const ground=(x,z)=>Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.r+5?Math.max(H(x,z),LAKEY+.03):H(x,z);

const scene=new T.Scene();
const HZ=new T.Color(0x13233c);
scene.background=HZ.clone();scene.fog=new T.FogExp2(C(0x13233c),.0034);

/* ---------- teksturer ---------- */
function noiseTex(){
  const S=256,d=new Uint8Array(S*S*4);
  const vn=P=>{const L=new Float32Array(P*P);for(let i=0;i<P*P;i++)L[i]=R();
    return(x,y)=>{const fx=x/S*P,fy=y/S*P,ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty);
      const a=L[(iy%P)*P+ix%P],b=L[(iy%P)*P+(ix+1)%P],c=L[((iy+1)%P)*P+ix%P],e=L[((iy+1)%P)*P+(ix+1)%P];return a+(b-a)*sx+(c-a)*sy+(a-b-c+e)*sx*sy;};};
  const o=[4,8,16,32,64].map(vn),o2=[8,16,32,64].map(vn),v1=vn(6),v2=vn(12);
  const st=v=>clamp((v-.5)*1.9+.5,0,1)*255;
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){
    const k=(y*S+x)*4;
    d[k]=st(o[0](x,y)*.45+o[1](x,y)*.25+o[2](x,y)*.15+o[3](x,y)*.09+o[4](x,y)*.06);
    d[k+1]=st(o2[0](x,y)*.45+o2[1](x,y)*.28+o2[2](x,y)*.17+o2[3](x,y)*.1);
    d[k+2]=R()*255;
    d[k+3]=clamp(v1(x,y)*.72+v2(x,y)*.28,0,1)*255;
  }
  const t=new T.DataTexture(d,S,S,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
const NT=noiseTex();

// livskart: r = mose, g = nylig vekst (gløder), dekker 240x240 m rundt sentrum
const LS=128,LBOX=240,life=new Float32Array(LS*LS),fresh=new Float32Array(LS*LS),lifeD=new Uint8Array(LS*LS*4);
const lifeTex=new T.DataTexture(lifeD,LS,LS,T.RGBAFormat);lifeTex.magFilter=T.LinearFilter;lifeTex.minFilter=T.LinearFilter;lifeTex.needsUpdate=true;
let lifeDirty=true;
function paintLife(cx,cz,R0,soft=6){
  const s=LBOX/LS,x0=Math.floor((cx-R0+LBOX/2)/s),x1=Math.ceil((cx+R0+LBOX/2)/s),z0=Math.floor((cz-R0+LBOX/2)/s),z1=Math.ceil((cz+R0+LBOX/2)/s);
  for(let j=Math.max(0,z0);j<=Math.min(LS-1,z1);j++)for(let i=Math.max(0,x0);i<=Math.min(LS-1,x1);i++){
    const wx=(i+.5)*s-LBOX/2,wz=(j+.5)*s-LBOX/2,d=Math.hypot(wx-cx,wz-cz),v=clamp((R0-d)/soft,0,1),k=j*LS+i;
    if(v>life[k])life[k]=v;
    if(d<R0&&d>R0-5)fresh[k]=Math.max(fresh[k],1-Math.abs(d-(R0-2.5))/2.5);
  }
  lifeDirty=true;
}
function lifeAt(x,z){const s=LBOX/LS,i=Math.floor((x+LBOX/2)/s),j=Math.floor((z+LBOX/2)/s);return(i<0||j<0||i>=LS||j>=LS)?0:life[j*LS+i];}
function flushLife(dt){
  let any=false;
  for(let k=0;k<LS*LS;k++){if(fresh[k]>0){fresh[k]=Math.max(0,fresh[k]-dt*.35);any=true;}lifeD[k*4]=life[k]*255;lifeD[k*4+1]=fresh[k]*255;}
  if(any||lifeDirty){lifeTex.needsUpdate=true;lifeDirty=false;}
}

/* ---------- felles uniforms ---------- */
// Poly Haven (CC0) snow_02: normalkart gir snøen struktur, fargen brukes svakt
const snowT=(u,col)=>{const t=new T.TextureLoader().load(u);if(col)t.encoding=T.sRGBEncoding;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;};
const U={uSnowN:{value:snowT('assets/tex/snow_nor.jpg',0)},uSnowD:{value:snowT('assets/tex/snow_diff.jpg',1)},uTime:{value:0},uNoise:{value:NT},uLife:{value:lifeTex},uLifeBox:{value:new T.Vector4(0,0,LBOX,0)},
  uPulse:{value:[0,1,2,3].map(()=>new T.Vector4(0,0,-100,0))},uPulseC:{value:[0,1,2,3].map(()=>new T.Vector3())},
  uGlow:{value:new T.Color(.1,.9,.75)},uSpark:{value:1},uWind:{value:0},uAur:{value:new T.Color(.1,1,.5)},uE:{value:.3}};
const pulses=[];
function pulse(x,z,col,str){pulses.push({x,z,t0:U.uTime.value,col,str});if(pulses.length>4)pulses.shift();
  pulses.forEach((p,i)=>{U.uPulse.value[i].set(p.x,p.z,p.t0,p.str);U.uPulseC.value[i].set(p.col.r,p.col.g,p.col.b);});}

/* ---------- himmel ---------- */
const sky=new T.Group();scene.add(sky);
const dome=new T.Mesh(new T.SphereGeometry(1600,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
  uniforms:{uNoise:U.uNoise,uAur:U.uAur,uE:U.uE,uHz:{value:new T.Vector3(HZ.r,HZ.g,HZ.b)}},
  vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D uNoise;uniform vec3 uAur,uHz;uniform float uE;varying vec3 vP;
  void main(){
    vec3 d=normalize(vP);float h=d.y;
    vec3 col=mix(uHz,vec3(.005,.010,.028),smoothstep(-.02,.5,h));
    vec3 ax=normalize(vec3(.35,.5,.79));float b=dot(d,ax);
    float n=texture2D(uNoise,d.xz*.9+.3).r*.6+texture2D(uNoise,d.xy*2.1).g*.4;
    col+=vec3(.055,.06,.085)*exp(-b*b*16.)*(.25+n*1.1)*smoothstep(-.02,.25,h);
    float north=smoothstep(.3,-.9,d.z);
    col+=uAur*uE*.16*north*exp(-max(h,0.)*2.2)*smoothstep(-.06,.08,h);
    gl_FragColor=vec4(col,1.);
  }`}));
dome.renderOrder=-10;dome.frustumCulled=false;sky.add(dome);
const stars=starField(2600,1500,1.5);stars.renderOrder=-9;stars.material.depthWrite=false;sky.add(stars);
const MOONDIR=V3(.62,.33,.71).normalize();
const moon=new T.Mesh(new T.SphereGeometry(22,24,16),new T.MeshBasicMaterial({color:C(0xf2efe2),fog:false,toneMapped:false}));moon.position.copy(MOONDIR).multiplyScalar(1200);sky.add(moon);
const mglow=glowSprite('200,215,255',380,.45);mglow.position.copy(moon.position);sky.add(mglow);

// nordlysgardiner: formen regnes ut i verteksskyggen, så de kan danse fritt
const aurVS=`attribute vec2 aUV;uniform float uTime,uWave,uPh,uR,uSpan,uTh0,uY0,uH;varying vec2 vUV;
void main(){
  float u=aUV.x,v=aUV.y,w=1.+uWave*2.6;
  float th=uTh0+(u-.5)*uSpan;
  float fold=sin(u*8.+uTime*.12*w+uPh)*16.+sin(u*21.-uTime*.33*w+uPh*2.)*5.*(.4+uWave)+sin(u*2.7+uTime*.04+uPh)*28.;
  fold+=v*sin(u*13.+uTime*.5*w)*10.*(.3+uWave);
  float r=uR+fold+v*uH*.3;
  vec3 p=vec3(sin(th)*r,uY0+v*uH*(.75+.5*sin(u*3.3+uPh*1.7))+sin(u*4.+uTime*.15+uPh)*(14.+uWave*18.)+sin(u*1.7+uPh)*30.,-cos(th)*r)+cameraPosition;
  vUV=aUV;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const aurFS=`uniform sampler2D uNoise;uniform vec3 uC1,uC2,uC3;uniform float uE,uTime,uSurge,uSurgeA,uPh,uRed,uYel,uPink;uniform vec4 uRip[6];uniform vec3 uRipC[6];varying vec2 vUV;
void main(){
  float u=vUV.x,v=vUV.y;
  float r1=texture2D(uNoise,vec2(u*2.3+uTime*.004+uPh,.13)).r;
  float r2=texture2D(uNoise,vec2(u*7.-uTime*.012,.57+uPh)).g;
  float r3=texture2D(uNoise,vec2(u*19.+uTime*.02,.81)).r;
  float rays=.12+.88*smoothstep(.3,.95,r1*.45+r2*.35+r3*.35);
  float pat=.15+.85*smoothstep(.25,.75,texture2D(uNoise,vec2(u*1.1+uTime*.006,.37+uPh*.1)).r);
  float prof=smoothstep(0.,.025,v)*(exp(-v*3.4)*1.1+.18*exp(-pow((v-.62)*3.5,2.)));
  float lower=exp(-v*14.);
  vec3 col=mix(uC1,uC2,smoothstep(.04,.4,v));col=mix(col,uC3,smoothstep(.38,.95,v));
  col+=vec3(.5,.6,.2)*lower*.5;
  col=mix(col,vec3(.95,.1,.3),smoothstep(.4,.9,v)*uRed);          // mørk vokal: rød topp
  col=mix(col,vec3(.8,1.,.25),smoothstep(.4,.0,v)*uYel*.85);       // lys vokal: gulgrønn underkant
  col=mix(col,vec3(1.,.32,.78),uPink*.8);                           // plystring: rosa
  float edge=smoothstep(0.,.14,u)*smoothstep(1.,.86,u);
  float surge=exp(-pow((u-uSurge)*6.,2.))*uSurgeA;
  vec3 rc=vec3(0.);
  for(int i=0;i<6;i++){float age=uTime-uRip[i].y;if(age<0.||age>2.6)continue;
    float d=abs(u-uRip[i].x)-age*.2;rc+=uRipC[i]*exp(-d*d*1800.)*exp(-age*1.6)*uRip[i].w*.75;}
  vec3 c=col*prof*rays*edge*pat*(uE+surge*1.2)+rc*prof*(.4+rays)*edge*1.5;
  gl_FragColor=vec4(1.-exp(-c*1.25),1.);
}`;
const curtains=[];
const AURX={uRed:{value:0},uYel:{value:0},uPink:{value:0},uRip:{value:[0,1,2,3,4,5].map(()=>new T.Vector4(0,-99,0,0))},uRipC:{value:[0,1,2,3,4,5].map(()=>new T.Color())}};
let ripI=0,ripHue=0;const RIPPAL=[[1,.3,.75],[1,.75,.2],[.6,.35,1],[1,.25,.25],[.3,.9,1],[.6,1,.3]];
function addRipple(str){const r=AURX.uRip.value[ripI];r.set(rnd(.2,.8),U.uTime.value,0,clamp(.5+str*.6,.5,1.1));AURX.uRipC.value[ripI].setRGB(...RIPPAL[ripHue%RIPPAL.length]);ripI=(ripI+1)%6;ripHue++;}
function curtain(o){
  const N=220,M=5,uv=new Float32Array((N+1)*(M+1)*2),idx=[];
  for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){const k=(j*(N+1)+i)*2;uv[k]=i/N;uv[k+1]=j/M;if(i<N&&j<M){const a=j*(N+1)+i,b=a+1,c=a+N+1,d=c+1;idx.push(a,b,c,b,d,c);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array((N+1)*(M+1)*3),3));g.setAttribute('aUV',new T.BufferAttribute(uv,2));g.setIndex(idx);
  const u={uTime:U.uTime,uNoise:U.uNoise,uE:{value:.3},uWave:{value:0},uPh:{value:o.ph},uR:{value:o.r},uSpan:{value:o.span},uTh0:{value:o.th},uY0:{value:o.y},uH:{value:o.h},
    uC1:{value:new T.Color()},uC2:{value:new T.Color()},uC3:{value:new T.Color()},uSurge:{value:-1},uSurgeA:{value:0}};Object.assign(u,AURX);
  const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:u,vertexShader:aurVS,fragmentShader:aurFS,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false}));
  m.frustumCulled=false;m.renderOrder=5;scene.add(m);curtains.push({m,u,gain:o.gain,ph:o.ph});
}
curtain({r:380,span:1.5,th:-.15,y:125,h:190,ph:0,gain:1});
curtain({r:470,span:1.2,th:.5,y:150,h:170,ph:2.1,gain:.8});
curtain({r:330,span:.9,th:-.8,y:120,h:140,ph:4.2,gain:.7});
curtain({r:560,span:1.7,th:.05,y:175,h:210,ph:5.3,gain:.55});
// nordlyskrone rett over deg
const corU={uTime:U.uTime,uNoise:U.uNoise,uCor:{value:0},uC1:{value:new T.Color()},uC3:{value:new T.Color()}};
const corona=new T.Mesh(new T.CylinderGeometry(1,240,300,96,1,true),new T.ShaderMaterial({uniforms:corU,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D uNoise;uniform float uTime,uCor;uniform vec3 uC1,uC3;varying vec2 vUv;
  void main(){float r=texture2D(uNoise,vec2(vUv.x*4.+uTime*.01,.3)).r*.6+texture2D(uNoise,vec2(vUv.x*13.-uTime*.02,.7)).b*.4;
    float rays=smoothstep(.6,.95,r);float a=rays*smoothstep(0.,.25,vUv.y)*(1.-smoothstep(.4,.95,vUv.y))*uCor*.45;
    gl_FragColor=vec4(mix(uC1,uC3,vUv.y)*a,1.);}`}));
corona.position.y=300;corona.frustumCulled=false;corona.renderOrder=6;sky.add(corona);

/* ---------- lys ---------- */
const hemi=new T.HemisphereLight(C(0x5a74b0),C(0x1a2236),.42);scene.add(hemi);
const moonL=new T.DirectionalLight(C(0xa9bfff),.95);moonL.castShadow=true;
moonL.shadow.mapSize.set(1024,1024);Object.assign(moonL.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:20,far:320});
moonL.shadow.bias=-.0006;moonL.shadow.normalBias=.03;scene.add(moonL,moonL.target);

/* ---------- terreng ---------- */
function terrainGeo(){
  const NA=330,NR=210,RM=950,pos=new Float32Array((NR+1)*NA*3),idx=[];
  for(let i=0;i<=NR;i++){const r=RM*Math.pow(i/NR,1.6);for(let j=0;j<NA;j++){const a=j/NA*TAU,x=Math.cos(a)*r,z=Math.sin(a)*r,k=(i*NA+j)*3;pos[k]=x;pos[k+1]=H(x,z);pos[k+2]=z;}}
  for(let i=0;i<NR;i++)for(let j=0;j<NA;j++){const a=i*NA+j,b=i*NA+(j+1)%NA,c=a+NA,d=b+NA;idx.push(a,b,c,b,d,c);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  /* glatte normaler langt unna: høydefunksjonen derivert over et bredere steg, så fjellsidene ikke blir fasetter */
  const nr=g.attributes.normal;
  for(let i=0;i<nr.count;i++){const x=pos[i*3],z=pos[i*3+2],r=Math.hypot(x,z);if(r<45)continue;
    const e=Math.max(1.5,r*.016),hx=(H(x+e,z)-H(x-e,z))/(2*e),hz=(H(x,z+e)-H(x,z-e))/(2*e),l=Math.hypot(hx,1,hz),w=sstep(45,80,r);
    const ox=nr.getX(i),oy=nr.getY(i),oz=nr.getZ(i);let nx=ox+(-hx/l-ox)*w,ny=oy+(1/l-oy)*w,nz=oz+(-hz/l-oz)*w;const L=Math.hypot(nx,ny,nz);nr.setXYZ(i,nx/L,ny/L,nz/L);}
  return g;
}
const tMat=new T.MeshStandardMaterial({color:C(0xb9c6e2),roughness:.9,metalness:0});
const WPV=['#include <common>','#include <common>\nvarying vec3 vWP;varying vec3 vWN;'],WPV2=['#include <project_vertex>','#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*objectNormal);'];
tMat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,U);
  sh.vertexShader=sh.vertexShader.replace(...WPV).replace(...WPV2);
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vWP;varying vec3 vWN;uniform float uTime,uSpark;uniform sampler2D uNoise,uLife,uSnowN,uSnowD;uniform vec4 uLifeBox;uniform vec4 uPulse[4];uniform vec3 uPulseC[4];uniform vec3 uGlow;
float gMoss=0.,gLife=0.,gDist=0.;vec4 gL;vec2 gGrad;
float hsh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}`).replace('#include <color_fragment>',`#include <color_fragment>
  vec2 wp=vWP.xz;gDist=distance(cameraPosition,vWP);
  vec4 nA=texture2D(uNoise,wp*.031),nB=texture2D(uNoise,wp*.13);
  gL=texture2D(uLife,(wp-uLifeBox.xy)/uLifeBox.z+.5);
  float thr=.12+.8*(nA.r*.65+nB.g*.35);
  gLife=gL.r-thr;
  float gSoft=smoothstep(-.15,.25,gLife);                       // lys under snøen
  gMoss=0.;                                                    // ingen mose: snøen skal bli
  float rock=smoothstep(.78,.6,vWN.y);
  vec3 mossC=mix(vec3(.025,.06,.045),vec3(.06,.13,.07),nB.r)*(.8+.4*nA.g);
  diffuseColor.rgb*=.82+.22*nA.g;
  {float sd=dot(texture2D(uSnowD,wp*.33).rgb,vec3(.33));diffuseColor.rgb*=mix(1.,sd/.8,.35*(1.-smoothstep(8.,40.,gDist)));}
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.1,.13)*(.7+.6*nB.r),rock);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*mix(vec3(1.),uGlow*.35+.75,.5),gSoft*(1.-rock)*.35);
  diffuseColor.rgb=mix(diffuseColor.rgb,mossC,gMoss);`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.6,gMoss);')
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {float e=.35;vec2 q=wp*.21;float h0=texture2D(uNoise,q).g,hx=texture2D(uNoise,q+vec2(.004,0.)).g,hz=texture2D(uNoise,q+vec2(0.,.004)).g;
   vec2 q2=wp*.9;float k0=texture2D(uNoise,q2).r,kx=texture2D(uNoise,q2+vec2(.004,0.)).r,kz=texture2D(uNoise,q2+vec2(0.,.004)).r;
   vec3 pw=vec3((h0-hx)*2.2+(k0-kx)*.5,0.,(h0-hz)*2.2+(k0-kz)*.5)*(1.-smoothstep(20.,90.,gDist));
   vec3 sa=texture2D(uSnowN,wp*.33).xyz*2.-1.,sb=texture2D(uSnowN,wp*.071+.37).xyz*2.-1.;
   float sf=1.-smoothstep(6.,45.,gDist);
   pw+=vec3(sa.x+sb.x*.6,0.,-(sa.y+sb.y*.6))*.55*sf*(1.-smoothstep(.6,.78,1.-vWN.y+.2));
   normal=normalize(normal+mat3(viewMatrix)*pw);}`)
  .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  float vn=texture2D(uNoise,wp*.05).a,vn2=texture2D(uNoise,wp*.16+.3).a;
  float fade=1.-smoothstep(25.,70.,gDist);
  float vein=(1.-smoothstep(0.,.06,abs(vn-.5)))*fade; // bred og myk: lysårer under snøen, ikke streker
  float lifeV=smoothstep(-.06,.12,gLife);
  float flow=pow(.5+.5*sin(uTime*1.6-vn*60.+vn2*10.),3.);
  vec2 cell=floor(wp*9.);float hc=hsh(cell);
  float dots=step(.93,hc)*smoothstep(.2,.04,length(fract(wp*9.)-.5-vec2(hsh(cell+5.)-.5,hsh(cell+9.)-.5)*.5))*gSoft*(1.-smoothstep(6.,35.,gDist));
  float under=gSoft*(.55+.45*nA.r);
  totalEmissiveRadiance+=uGlow*(under*(.065+gL.g*.22)+vein*lifeV*(.03+.14*flow)+dots*(.9+.65*pow(.5+.5*sin(uTime*1.7+hc*40.),4.))+gMoss*(.03+gL.g*.1))*(1.-rock*.7);
  vec3 Vd=normalize(cameraPosition-vWP);
  vec2 sc=floor(wp*18.);float hs=hsh(sc);float grain=smoothstep(.22,.05,length(fract(wp*18.)-.5-vec2(hsh(sc+3.)-.5,hsh(sc+7.)-.5)*.5));
  float tw=pow(max(0.,sin(hs*900.+dot(Vd,vec3(31.,17.,23.)))),10.);
  totalEmissiveRadiance+=vec3(.75,.85,1.)*step(.955,hs)*grain*tw*uSpark*(1.-gMoss)*(1.-rock)*(1.-smoothstep(3.,16.,gDist))*1.6;
  for(int i=0;i<4;i++){float age=uTime-uPulse[i].z;if(age<0.||age>8.)continue;
    float d=distance(wp,uPulse[i].xy),r=age*26.;
    float ring=exp(-pow((d-r)/(1.2+age*.8),2.));
    totalEmissiveRadiance+=uPulseC[i]*ring*exp(-age*.5)*uPulse[i].w*(.35+vein*2.+gMoss*.4);}`);
};
const terrain=new T.Mesh(terrainGeo(),tMat);terrain.receiveShadow=true;terrain.frustumCulled=false;scene.add(terrain);

// isen på vannet
const iceMat=new T.MeshStandardMaterial({color:C(0x0d1a2e),roughness:.12,metalness:.1});
iceMat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,U);
  sh.vertexShader=sh.vertexShader.replace(...WPV).replace(...WPV2);
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform sampler2D uNoise;uniform vec3 uAur;uniform float uE,uTime;')
  .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  vec2 wp=vWP.xz;vec3 Vd=normalize(cameraPosition-vWP);float fr=pow(1.-max(Vd.y,0.),3.);
  float cr=texture2D(uNoise,wp*.09).a,cr2=texture2D(uNoise,wp*.31+.5).a;
  float crack=max(1.-smoothstep(0.,.02,abs(cr-.5)),(1.-smoothstep(0.,.015,abs(cr2-.5)))*.6);
  float streak=.6+.4*texture2D(uNoise,vec2(wp.x*.02,wp.y*.15+uTime*.003)).r;
  totalEmissiveRadiance+=mix(uAur,vec3(.25,.45,.8),.45)*uE*(.01+.1*fr*streak)+vec3(.012,.025,.05)+vec3(.35,.45,.6)*crack*.1;
  `);
};
const ice=new T.Mesh(new T.CircleGeometry(LAKE.r+5,64).rotateX(-Math.PI/2),iceMat);ice.position.set(LAKE.x,LAKEY,LAKE.z);ice.receiveShadow=true;scene.add(ice);

/* ---------- granskog ---------- */
function spruceGeo(sd,detail){
  seed=sd;const pos=[],col=[],idx=[],H0=rr(7,9.5),cs=[],soft=[];
  const push=(x,y,z,c)=>{pos.push(x,y,z);col.push(c[0],c[1],c[2]);return pos.length/3-1;};
  const bark=[.12,.08,.06],dk=[.03,.075,.06],gr=[.05,.13,.09],sn=[.86,.9,1.0];
  const tr=detail?7:5;
  for(let k=0;k<=1;k++)for(let i=0;i<tr;i++){const a=i/tr*TAU,r=k?.06:.2;push(Math.cos(a)*r,k?H0*.9:0,Math.sin(a)*r,bark);}
  for(let i=0;i<tr;i++){const a=i,b=(i+1)%tr;idx.push(a,tr+a,b,b,tr+a,tr+b);}
  const W=detail?9:6,S=detail?14:8;
  for(let w=0;w<W;w++){
    const f=w/W,y=1.0+(H0-1.6)*Math.pow(f,.92),Rw=(2.5*Math.pow(1-f,.95)+.28)*rr(.85,1.1),droop=Rw*.42,rot=rr(0,TAU);
    const c=push(0,y+.32*Rw*.5+.2,0,sn),cb=push(0,y-.25,0,dk),ring=[];
    for(let i=0;i<S*2;i++){
      const a=rot+i/(S*2)*TAU,tip=i%2===0,r=tip?Rw*rr(.86,1.08):Rw*rr(.6,.74),yy=tip?y-droop*rr(.85,1.15):y-droop*.45;
      const snow=tip?(R()<.75?sn:gr):(R()<.5?sn:gr);
      ring.push([Math.cos(a)*r,yy,Math.sin(a)*r,snow]);
    }
    const top=ring.map(p=>push(p[0],p[1]+.02,p[2],p[3])),bot=ring.map(p=>push(p[0],p[1]-.03,p[2],dk));
    soft.push([c,1,0],[cb,-1,0]);top.forEach(i=>soft.push([i,1,.75]));bot.forEach(i=>soft.push([i,-1,.5]));
    for(let i=0;i<ring.length;i++){const j=(i+1)%ring.length;idx.push(c,top[j],top[i]);idx.push(cb,bot[i],bot[j]);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
  /* myke normaler på greinene: pekende ut og opp, så hver etasje skygges rundt i stedet for som en stjerne med flate fasetter */
  const nr=g.attributes.normal;soft.forEach(([i,up,out])=>{const x=pos[i*3],z=pos[i*3+2],l=Math.hypot(x,z)||1;const nx=x/l*out,ny=up,nz=z/l*out,L=Math.hypot(nx,ny,nz);nr.setXYZ(i,nx/L,ny/L,nz/L);});
  return g;
}
const spMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.9});
spMat.onBeforeCompile=sh=>{sh.uniforms.uTime=U.uTime;sh.uniforms.uWind=U.uWind;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime,uWind;').replace('#include <begin_vertex>',`#include <begin_vertex>
  #ifdef USE_INSTANCING
  float ph=instanceMatrix[3].x*.21+instanceMatrix[3].z*.17;
  #else
  float ph=0.;
  #endif
  float sw=(sin(uTime*1.3+ph)*.5+sin(uTime*2.9+ph*1.7)*.25)*(.25+uWind*3.)+uWind*2.2;
  transformed.x+=sw*position.y*position.y*.0016;transformed.z+=sw*.4*position.y*position.y*.0012;`);};
const circles=[],trees=[];
{
  let tries=0;
  while(trees.length<520&&tries++<9000){
    const a=R()*TAU,d=13+Math.pow(R(),.8)*240,x=Math.cos(a)*d,z=Math.sin(a)*d;
    if(Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.r+6)continue;
    if(Math.hypot(x-CAB.x,z-CAB.z)<13||Math.hypot(x-WOLF.x,z-WOLF.z)<11)continue;
    if(Math.hypot(x,z-6)<16)continue;
    const dens=fbm(x*.02+11,z*.02-5,3);
    if(dens<-.05+(d>110?-.25:0))continue;
    if(d<40&&Math.abs(x)<9&&z<0)continue; // en glenne rett fram
    trees.push({x,z,y:H(x,z)-.15,s:rr(.7,1.5)*(d>110?1.4:1),r:R()*TAU,v:Math.floor(R()*3),far:d>115});
  }
  const near=[0,1,2].map(v=>spruceGeo(101+v*7,true)),farG=spruceGeo(555,false);
  const dm=new T.Object3D();
  [0,1,2,3].forEach(v=>{
    const list=trees.filter(t=>v===3?t.far:!t.far&&t.v===v);if(!list.length)return;
    const m=new T.InstancedMesh(v===3?farG:near[v],spMat,list.length);m.frustumCulled=false;m.castShadow=v!==3;
    list.forEach((t,i)=>{dm.position.set(t.x,t.y,t.z);dm.rotation.set(0,t.r,0);dm.scale.setScalar(t.s);dm.updateMatrix();m.setMatrixAt(i,dm.matrix);});
    scene.add(m);
  });
  trees.forEach(t=>{if(!t.far)circles.push({x:t.x,z:t.z,r:.35*t.s});});
}

/* ---------- steiner og kvister ---------- */
function mergeV(g0){const p=g0.attributes.position,map=new Map(),pos=[],idx=[];
  for(let i=0;i<p.count;i++){const k=Math.round(p.getX(i)*1e4)+','+Math.round(p.getY(i)*1e4)+','+Math.round(p.getZ(i)*1e4);let j=map.get(k);
    if(j===undefined){j=pos.length/3;map.set(k,j);pos.push(p.getX(i),p.getY(i),p.getZ(i));}idx.push(j);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);return g;}
function rockGeo(sd){seed=sd;const g=mergeV(new T.IcosahedronGeometry(1,2)),p=g.attributes.position,col=[];const o=[rr(0,9),rr(0,9)];
  for(let i=0;i<p.count;i++){const v=V3(p.getX(i),p.getY(i),p.getZ(i)),n=1+.28*sn(v.x*1.3+o[0],v.z*1.3+v.y+o[1])+.1*sn(v.x*3.1,v.y*3.1+o[0]);v.multiplyScalar(n);v.y=v.y>0?v.y*.7:v.y*.3;p.setXYZ(i,v.x,v.y,v.z);}
  g.computeVertexNormals();const nm=g.attributes.normal;
  for(let i=0;i<p.count;i++){const sn2=sstep(.45,.75,nm.getY(i)+.12*sn(p.getX(i)*3,p.getZ(i)*3));const r=[.16,.17,.2],w=[.85,.9,1];col.push(r[0]+(w[0]-r[0])*sn2,r[1]+(w[1]-r[1])*sn2,r[2]+(w[2]-r[2])*sn2);}
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));return g;}
{const dm=new T.Object3D(),rm=new T.MeshStandardMaterial({vertexColors:true,roughness:.85});
 [0,1,2].forEach(v=>{const list=[];for(let k=0;k<26;k++){const a=R()*TAU,d=rr(7,110),x=Math.cos(a)*d,z=Math.sin(a)*d;
     if(Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.r+2||Math.hypot(x-CAB.x,z-CAB.z)<9||Math.hypot(x-WOLF.x,z-WOLF.z)<7||Math.hypot(x,z-6)<4)continue;list.push([x,z,rr(.35,1.4)*(R()<.12?2.2:1)]);}
   const m=new T.InstancedMesh(rockGeo(300+v*5),rm,list.length);m.castShadow=true;m.receiveShadow=true;
   list.forEach(([x,z,s],i)=>{dm.position.set(x,H(x,z)-.1*s,z);dm.rotation.set(0,R()*TAU,0);dm.scale.set(s*rr(.8,1.3),s,s*rr(.8,1.3));dm.updateMatrix();m.setMatrixAt(i,dm.matrix);if(s>.6)circles.push({x,z,r:s*.9});});
   scene.add(m);});
 // kvister som stikker opp av snøen
 seed=77;const pos=[],idx=[];
 const twig=(p,d,len,r,depth)=>{const e=p.clone().addScaledVector(d,len),b=pos.length/3,ax=V3(1,0,0).cross(d).normalize(),bx=V3().crossVectors(d,ax);
   for(const [q,rad] of [[p,r],[e,r*.4]])for(let k=0;k<4;k++){const a=k/4*TAU;pos.push(q.x+(ax.x*Math.cos(a)+bx.x*Math.sin(a))*rad,q.y+(ax.y*Math.cos(a)+bx.y*Math.sin(a))*rad,q.z+(ax.z*Math.cos(a)+bx.z*Math.sin(a))*rad);}
   for(let k=0;k<4;k++){const a=b+k,c=b+(k+1)%4;idx.push(a,c,a+4,c,c+4,a+4);}
   if(depth<2)for(let k=0;k<3;k++){const nd=d.clone().add(V3(rr(-.9,.9),rr(.1,.6),rr(-.9,.9))).normalize();twig(p.clone().lerp(e,rr(.35,.9)),nd,len*rr(.45,.7),r*.55,depth+1);}};
 for(let k=0;k<4;k++)twig(V3(rr(-.1,.1),-.05,rr(-.1,.1)),V3(rr(-.5,.5),1,rr(-.5,.5)).normalize(),rr(.5,.9),.025,0);
 const tg=new T.BufferGeometry();tg.setAttribute('position',new T.Float32BufferAttribute(pos,3));tg.setIndex(idx);tg.computeVertexNormals();
 const tw=new T.InstancedMesh(tg,new T.MeshStandardMaterial({color:C(0x3a2c26),roughness:.95}),140);tw.castShadow=true;
 for(let i=0;i<140;i++){const a=R()*TAU,d=rr(4,70),x=Math.cos(a)*d,z=Math.sin(a)*d;dm.position.set(x,H(x,z),z);dm.rotation.set(0,R()*TAU,0);dm.scale.setScalar(rr(.6,1.6));dm.updateMatrix();tw.setMatrixAt(i,dm.matrix);}
 scene.add(tw);}

/* ---------- hytta ---------- */
const kit=cabinKit();
const cab=kit.cabin(scene,1,CAB.x,CABY,CAB.z,Math.atan2(-(CAB.x-0),-(CAB.z-6)),0x8a2b22);
kit.props(cab);
cab.g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
const cabFire=new T.PointLight(C(0xff9a4a),0,7,2);scene.add(cabFire);
const cabLight=new T.PointLight(C(0xffb060),0,12,1.6);scene.add(cabLight);
const toWorld=(c,lx,ly,lz)=>{const s=Math.sin(c.yaw),co=Math.cos(c.yaw);return V3(c.x+lx*co+lz*s,c.gy+ly,c.z-lx*s+lz*co);};
const winGlow=cab.g.children.filter(o=>o.isSprite&&o.scale.x>3);
cabFire.position.copy(toWorld(cab,-kit.WD/2+1.1,.8,-kit.DP/2+1.2));cabLight.position.copy(toWorld(cab,0,kit.HT-.7,0));
const porch=new T.PointLight(C(0xffb066),1.1,14,1.8);porch.position.copy(toWorld(cab,kit.WD/2*.4,2.3,kit.DP/2+1.2));scene.add(porch);

/* ---------- glødeprikker (vetter, gnister, knopper) ---------- */
function glowPoints(n,tips){
  const g=new T.BufferGeometry(),pos=new Float32Array(n*3),col=new Float32Array(n*3),size=new Float32Array(n);
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('aCol',new T.BufferAttribute(col,3));g.setAttribute('aSize',new T.BufferAttribute(size,1));
  if(tips)g.setAttribute('aG',new T.BufferAttribute(new Float32Array(n),1));
  const u={uTex:{value:glowTex()},uScale:X.pxScale,uGrow:{value:1},uE:{value:0},uCol:{value:new T.Color(1,1,1)}};
  const m=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,defines:tips?{TIPS:1}:{},
    vertexShader:`attribute vec3 aCol;attribute float aSize;varying vec3 vC;uniform float uScale;
    #ifdef TIPS
    attribute float aG;uniform float uGrow,uE;uniform vec3 uCol;
    #endif
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float s=aSize;vC=aCol;
      #ifdef TIPS
      s*=smoothstep(aG-.05,aG+.01,uGrow)*(1.+uE*1.6);vC=uCol*(.7+uE);
      #endif
      gl_PointSize=min(s*uScale/max(.1,-mv.z),uScale*.05);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:'uniform sampler2D uTex;varying vec3 vC;void main(){float a=texture2D(uTex,gl_PointCoord).r;gl_FragColor=vec4(vC*a,1.);}'});
  const p=new T.Points(g,m);p.frustumCulled=false;p.renderOrder=4;return{p,pos,col,size,g,u};
}

/* ---------- lystrær som vokser av lave toner ---------- */
function treeGeo(sd){
  seed=sd;const br=[],tips=[],tmp=V3();let maxL=0;
  function grow(p,dir,len,rad,depth,L0){
    const segs=depth===0?10:depth===1?7:5,pts=[p.clone()],Ls=[L0],d=dir.clone();let cur=p.clone();
    for(let s=1;s<=segs;s++){d.x+=rr(-.24,.24);d.z+=rr(-.24,.24);d.y+=depth===0?.04:.11;d.normalize();cur=cur.clone().addScaledVector(d,len/segs);pts.push(cur);Ls.push(L0+len*s/segs);}
    br.push({pts,Ls,rad,rad1:rad*(depth===3?.3:.55),root:depth===0});maxL=Math.max(maxL,L0+len);
    if(depth<3){
      const nk=depth===0?4:3;
      for(let k=0;k<nk;k++){
        const si=Math.min(segs,Math.max(2,Math.round(segs*(.42+.58*(k+rr(0,.8))/nk))));
        const pd=pts[si].clone().sub(pts[si-1]).normalize();
        tmp.set(rr(-1,1),rr(-.2,.4),rr(-1,1));tmp.addScaledVector(pd,-tmp.dot(pd)).normalize();
        const ang=rr(.6,1.05),nd=pd.clone().multiplyScalar(Math.cos(ang)).addScaledVector(tmp,Math.sin(ang));nd.y+=.2;nd.normalize();
        grow(pts[si],nd,len*rr(.5,.68),rad*(1-.45*si/segs)*.66,depth+1,Ls[si]);
      }
    }else tips.push({p:cur.clone(),L:L0+len});
  }
  grow(V3(0,-.3,0),V3(rr(-.12,.12),1,rr(-.12,.12)).normalize(),rr(2.6,3.4),.2,0,0);
  const SIDES=6,pos=[],nor=[],ag=[],acp=[],idx=[];
  br.forEach(b=>{
    const n=b.pts.length,base=pos.length/3;let ref=V3(1,0,0);
    for(let i=0;i<n;i++){
      const tg=(i<n-1?b.pts[i+1].clone().sub(b.pts[i]):b.pts[i].clone().sub(b.pts[i-1])).normalize();
      const nrm=ref.clone().addScaledVector(tg,-ref.dot(tg)).normalize();ref.copy(nrm);
      const bn=V3().crossVectors(tg,nrm);let r=b.rad+(b.rad1-b.rad)*i/(n-1);if(b.root&&i<2)r*=i?1.3:2.1;
      for(let k=0;k<SIDES;k++){const a=k/SIDES*TAU,c=Math.cos(a),s=Math.sin(a),nx=nrm.x*c+bn.x*s,ny=nrm.y*c+bn.y*s,nz=nrm.z*c+bn.z*s;
        pos.push(b.pts[i].x+nx*r,b.pts[i].y+ny*r,b.pts[i].z+nz*r);nor.push(nx,ny,nz);ag.push(b.Ls[i]/maxL);acp.push(b.pts[i].x,b.pts[i].y,b.pts[i].z);}
      if(i<n-1)for(let k=0;k<SIDES;k++){const a=base+i*SIDES+k,b2=base+i*SIDES+(k+1)%SIDES,c=a+SIDES,d=b2+SIDES;idx.push(a,b2,c,b2,d,c);}
    }
  });
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  g.setAttribute('aG',new T.Float32BufferAttribute(ag,1));g.setAttribute('aCP',new T.Float32BufferAttribute(acp,3));g.setIndex(idx);
  g.boundingSphere=new T.Sphere(V3(0,3,0),7);
  return{g,tips:tips.map(t=>({p:t.p,g:t.L/maxL}))};
}
const TREEV=[0,1,2,3,4].map(i=>treeGeo(900+i*13));
function treeMat(u){
  const m=new T.MeshStandardMaterial({color:C(0x5f6474),roughness:.8});
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u,{uTime:U.uTime,uWind:U.uWind});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aG;attribute vec3 aCP;uniform float uGrow,uTime,uWind;varying float vG;')
    .replace('#include <begin_vertex>',`vec3 transformed=position;float gf=1.-smoothstep(uGrow-.07,uGrow,aG);
      transformed=aCP+(position-aCP)*gf*(.45+.55*uGrow);
      float sw=sin(uTime*1.1+aCP.y*.7)*(.03+uWind*.25)*aCP.y*.25;transformed.x+=sw;transformed.z+=sw*.6;vG=aG;`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uGrow,uE,uTime;uniform vec3 uCol;varying float vG;')
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float front=exp(-pow((vG-uGrow)*16.,2.))*step(.02,1.-uGrow+.02);
      float sap=pow(.5+.5*sin(vG*38.-uTime*4.5),6.)*smoothstep(0.,.08,uGrow-vG);
      totalEmissiveRadiance+=uCol*(front*1.2+sap*(.1+uE*.8)+.02+uE*.04);`);};
  return m;
}
const gtrees=[];
function plantTree(x,z,col,grow=0){
  if(gtrees.length>=16){const o=gtrees.shift();scene.remove(o.mesh,o.tips.p);const ci=circles.indexOf(o.circ);if(ci>=0)circles.splice(ci,1);}
  const v=TREEV[Math.floor(Math.random()*TREEV.length)],u={uGrow:{value:grow},uE:{value:0},uCol:{value:col.clone()}};
  const mesh=new T.Mesh(v.g,treeMat(u));const s=rnd(1,1.45);mesh.scale.setScalar(s);mesh.rotation.y=rnd(0,TAU);mesh.position.set(x,H(x,z),z);mesh.castShadow=true;scene.add(mesh);
  const tp=glowPoints(v.tips.length,true);tp.p.position.copy(mesh.position);tp.p.rotation.copy(mesh.rotation);tp.p.scale.copy(mesh.scale);
  const ag=tp.g.attributes.aG.array;v.tips.forEach((t,i)=>{tp.pos.set([t.p.x,t.p.y,t.p.z],i*3);tp.size[i]=rnd(.05,.1);ag[i]=t.g;});
  tp.u.uGrow=u.uGrow;tp.u.uE=u.uE;tp.u.uCol=u.uCol;scene.add(tp.p);
  const circ={x,z,r:.4*s};circles.push(circ);
  const o={mesh,tips:tp,u,x,z,s,circ,tipW:v.tips.map(t=>t.p.clone().applyEuler(mesh.rotation).multiplyScalar(s).add(mesh.position))};gtrees.push(o);return o;
}

/* ---------- sopp ---------- */
function mushGeo(){
  const lathe=(pts,seg)=>new T.LatheGeometry(pts.map(([x,y])=>new T.Vector2(x,y)),seg);
  const capP=[[.001,1.0],[.2,.985],[.38,.92],[.52,.8],[.6,.66],[.6,.585],[.5,.58],[.32,.62],[.12,.655],[.001,.66]].reverse(),nc=capP.length;
  const cap=lathe(capP,14),stem=lathe([[.001,0],[.11,0],[.09,.22],[.075,.45],[.08,.64],[.001,.64]],7);
  const parts=[[cap,j=>j<=4?1:.28,nc],[stem,()=>.12,6]],pos=[],nor=[],em=[],idx=[];
  parts.forEach(([g,f,np])=>{const b=pos.length/3,p=g.attributes.position,n=g.attributes.normal;
    for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(n.getX(i),n.getY(i),n.getZ(i));em.push(f(i%np));}
    const ix=g.index.array;for(let i=0;i<ix.length;i++)idx.push(ix[i]+b);});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('aEm',new T.Float32BufferAttribute(em,1));g.setIndex(idx);
  return g;
}
const MUSHN=320,mU={uMG:{value:.6}};
const mMat=new T.MeshStandardMaterial({color:C(0x5c5670),roughness:.45});
mMat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,mU);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aEm;varying float vEm;varying vec3 vLP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvEm=aEm;vLP=position;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uMG;varying float vEm;varying vec3 vLP;')
  .replace('#include <color_fragment>','#include <color_fragment>\n#ifdef USE_COLOR\ndiffuseColor.rgb=mix(diffuse*.55,vColor*.5+.08,smoothstep(.55,.75,vLP.y));\n#endif')
  .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  #ifdef USE_COLOR
  float spots=smoothstep(.18,.1,length(fract(vec2(atan(vLP.z,vLP.x)*1.6,vLP.y*7.))-.5))*step(.72,vLP.y)*.8;
  float rim=smoothstep(.45,.6,length(vLP.xz))*step(.55,vLP.y);
  float under=smoothstep(.62,.56,vLP.y)*step(.5,vLP.y);
  float capG=smoothstep(.6,.9,vLP.y)*(.35+.65*(1.-length(vLP.xz)/.62));
  totalEmissiveRadiance+=vColor*uMG*(vEm*vEm*1.1+spots*1.4+rim*.9+under*1.1+capG*.75+.1);
  #endif`);};
const mush=new T.InstancedMesh(mushGeo(),mMat,MUSHN);mush.frustumCulled=false;
{const dm=new T.Object3D();dm.scale.setScalar(0);dm.updateMatrix();for(let i=0;i<MUSHN;i++){mush.setMatrixAt(i,dm.matrix);mush.setColorAt(i,new T.Color(1,1,1));}mush.count=0;}
scene.add(mush);
const shrooms=[];let mNext=0;
function spawnMush(x,z,col,s){
  const i=mNext;mNext=(mNext+1)%MUSHN;mush.count=Math.max(mush.count,i+1);
  shrooms[i]={x,z,y:H(x,z)-.03,s,t0:U.uTime.value,rot:Math.random()*TAU,tx:rnd(-.18,.18),tz:rnd(-.18,.18),done:false};
  mush.setColorAt(i,col);mush.instanceColor.needsUpdate=true;
  sfxPop(x,z,s);
}
const dmM=new T.Object3D();
function updMush(t){
  let ch=false;
  for(let i=0;i<shrooms.length;i++){const m=shrooms[i];if(!m||m.done)continue;
    const a=(t-m.t0)/1.6;const k=a>=1?1:1-Math.exp(-5*a)*Math.cos(9*a);m.done=a>=1;
    dmM.position.set(m.x,m.y,m.z);dmM.rotation.set(m.tx,m.rot,m.tz);dmM.scale.set(m.s*k,m.s*Math.max(0,k*(1+.15*Math.sin(a*12)*(1-a))),m.s*k);dmM.updateMatrix();mush.setMatrixAt(i,dmM.matrix);ch=true;}
  if(ch)mush.instanceMatrix.needsUpdate=true;
}

/* ---------- vetter ---------- */
const WN=110,wisp=glowPoints(WN,false),wv=new Float32Array(WN*3),whome=[],wbase=[];
for(let i=0;i<WN;i++){
  const a=R()*TAU,d=rr(6,34),x=Math.cos(a)*d,z=Math.sin(a)*d-6;
  whome.push(V3(x,H(x,z)+rr(.5,3.2),z));wisp.pos.set([whome[i].x,whome[i].y,whome[i].z],i*3);wisp.size[i]=rr(.05,.11);wbase.push({ph:R()*TAU,k:R()});
}
scene.add(wisp.p);

/* ---------- revebål: gnister fra halen ---------- */
const SPN=260,spark=glowPoints(SPN,false),spv=new Float32Array(SPN*3),spl=new Float32Array(SPN);let spNext=0;scene.add(spark.p);
function emitSpark(p,v,col){const i=spNext;spNext=(spNext+1)%SPN;spark.pos.set([p.x,p.y,p.z],i*3);spv.set([v.x,v.y,v.z],i*3);spl[i]=1;spark.col.set([col.r,col.g,col.b],i*3);spark.size[i]=rnd(.08,.2);}

/* ---------- snø og tåke ---------- */
const SNN=1400,snG=new T.BufferGeometry(),snP=new Float32Array(SNN*3),snS=new Float32Array(SNN);
for(let i=0;i<SNN;i++){snP[i*3]=rnd(-22,22);snP[i*3+1]=rnd(0,18);snP[i*3+2]=rnd(-22,22);snS[i]=rnd(.5,1.3);}
snG.setAttribute('position',new T.BufferAttribute(snP,3));
const snow=new T.Points(snG,new T.PointsMaterial({map:glowTex('255,255,255'),size:.11,transparent:true,opacity:.75,depthWrite:false}));snow.frustumCulled=false;scene.add(snow);
/* korn på grafikkortet (korn.js): erstatter snøfallet over når telefonen kan rendre til flyttall. ?korn=0 slår av */
const korn=/[?&]korn=0/.test(location.search)?null:window.makeKorn&&makeKorn(X,{ground,center:V3(0,H(0,6),6),size:[64,128,256].find(n=>n>=+(location.search.match(/korn=(\d+)/)||[0,256])[1])||256});
if(korn){scene.add(korn.points);snow.visible=false;}
const mistTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
  for(let i=0;i<26;i++){const px=rr(30,98),py=rr(30,98),r=rr(14,34),g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,'rgba(255,255,255,.22)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);}
  return new T.CanvasTexture(c);})();
const mists=[];
for(let i=0;i<14;i++){
  const a=R()*TAU,d=rr(14,90),x=Math.cos(a)*d+(i<4?LAKE.x-Math.cos(a)*d*.85:0),z=Math.sin(a)*d+(i<4?LAKE.z-Math.sin(a)*d*.85:0);
  const m=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:mistTex,color:C(0x9fb8e8),transparent:true,opacity:.5,depthWrite:false}));
  const s=rr(26,48);m.scale.set(s,1,s*.7);m.position.set(x,ground(x,z)+rr(.6,2.2),z);m.rotation.y=R()*TAU;m.renderOrder=3;scene.add(m);mists.push({m,y0:m.position.y,ph:R()*TAU,x,z});
}

/* ---------- ugle ---------- */
const owlTree=trees.filter(t=>!t.far&&Math.hypot(t.x,t.z-6)>22&&Math.hypot(t.x,t.z-6)<34).sort((a,b)=>Math.abs(Math.atan2(a.x,-(a.z-6))+.9)-Math.abs(Math.atan2(b.x,-(b.z-6))+.9))[0]||{x:-20,z:-8,y:H(-20,-8),s:1};
const owl=new T.Group();owl.position.set(owlTree.x,owlTree.y+3.6*owlTree.s,owlTree.z);scene.add(owl);
{const body=new T.Mesh(new T.SphereGeometry(.28,12,10),std(0x2a2a30));body.scale.set(1,1.3,.9);owl.add(body);
 const hd=new T.Mesh(new T.SphereGeometry(.22,12,10),std(0x34343c));hd.position.y=.38;owl.add(hd);
 [-1,1].forEach(s=>{const e=new T.Mesh(new T.ConeGeometry(.06,.16,6),std(0x2a2a30));e.position.set(s*.12,.58,0);e.rotation.z=-s*.3;owl.add(e);});}
const owlEyes=[-1,1].map(s=>{const e=glowSprite('255,200,90',.28,0);e.position.set(s*.085,.42,.2);owl.add(e);return e;});
const owlBranch=new T.Mesh(new T.CylinderGeometry(.04,.05,1.4,6).rotateZ(Math.PI/2),std(0x3a2a1e));owlBranch.position.y=-.36;owl.add(owlBranch);
let owlLook=0,owlLast=-99,owlBlink=0;

/* ---------- rever ---------- */
const foxes=[],FOXS=.0072;
const prints=new T.InstancedMesh(new T.CircleGeometry(.055,8).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:C(0x6a7894),transparent:true,opacity:.55,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),400);
prints.frustumCulled=false;{const dm=new T.Object3D();dm.scale.setScalar(0);dm.updateMatrix();for(let i=0;i<400;i++)prints.setMatrixAt(i,dm.matrix);}scene.add(prints);
let prNext=0;const prT=new Float32Array(400).fill(-1e9),prM=new T.Object3D();
function footprint(x,z,yaw){const i=prNext;prNext=(prNext+1)%400;prM.position.set(x,ground(x,z)+.02,z);prM.rotation.set(0,yaw,0);prM.scale.set(1,1,1.4);prM.updateMatrix();prints.setMatrixAt(i,prM.matrix);prints.instanceMatrix.needsUpdate=true;prT[i]=U.uTime.value;}
function foxMaterial(src,arctic){
  const m=src.clone();m.roughness=.85;
  if(arctic)m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.94,1.)*(.55+lum*.9),.86);');};
  return m;
}
new T.GLTFLoader().load('assets/fox.glb',gl=>{
  [[-28,-2,false],[20,-44,true],[-8,-60,false]].forEach(([x,z,arctic],k)=>{
    const o=T.SkeletonUtils.clone(gl.scene);o.scale.setScalar(FOXS*(arctic?.92:1));
    let headB=null,tail=null;
    o.traverse(n=>{if(n.isMesh||n.isSkinnedMesh){n.castShadow=true;n.material=foxMaterial(n.material,arctic);n.frustumCulled=false;}if(n.name==='b_Head_05')headB=n;if(n.name==='b_Tail03_014')tail=n;});
    const mixer=new T.AnimationMixer(o),acts={};
    gl.animations.forEach(a=>{const ac=mixer.clipAction(a);ac.play();ac.setEffectiveWeight(a.name==='Survey'?1:0);acts[a.name]={ac,w:a.name==='Survey'?1:0};});
    o.position.set(x,ground(x,z),z);scene.add(o);
    foxes.push({o,mixer,acts,cur:'Survey',x,z,yaw:Math.random()*TAU,state:'roam',tx:x,tz:z,timer:rnd(1,4),head:headB,tail,arctic,stepAcc:0,side:1,near:0,calm:0,k});
  });
},undefined,()=>{});
const AY=V3(0,1,0),AR=V3(),_q1=new T.Quaternion(),_q2=new T.Quaternion();
function boneWorld(b,axis,ang){b.parent.getWorldQuaternion(_q1);_q2.setFromAxisAngle(axis,ang);b.quaternion.premultiply(_q1.clone().invert().multiply(_q2).multiply(_q1));}
function foxAnim(f,name,dt,rate=1){
  f.cur=name;for(const k in f.acts){const a=f.acts[k],tg=k===name?1:0;a.w+=(tg-a.w)*Math.min(1,dt*5);a.ac.setEffectiveWeight(a.w);}
  f.acts[name].ac.timeScale=rate;
}

/* ---------- lyd ---------- */
let rev=null;
function reverb(){
  if(rev||!AU.ctx)return rev;const c=AU.ctx,len=c.sampleRate*3.2,b=c.createBuffer(2,len,c.sampleRate);
  for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3.2);}
  const cv=c.createConvolver();cv.buffer=b;const g=c.createGain();g.gain.value=.55;cv.connect(g);g.connect(AU.master);
  rev={in:cv};return rev;
}
const hp=V3(),hd=V3(),hr=V3();
/* med HRTF blir «pan» et punkt i verden (lydkilden står fast mens du snur hodet), ellers et tall -1..1 */
function panTo(x,z,y){if(AU.hrtf&&AU.ctx&&AU.ctx.createPanner)return{x,y:y===undefined?H(x,z)+1.4:y,z};return panL(x,z);}
function panL(x,z){head.getWorldPosition(hp);hr.set(1,0,0).applyQuaternion(head.getWorldQuaternion(new T.Quaternion()));const dx=x-hp.x,dz=z-hp.z,l=Math.hypot(dx,dz)||1;return clamp((dx*hr.x+dz*hr.z)/l,-1,1);}
function out(pan,wet=.5){
  const c=AU.ctx;if(pan&&typeof pan==='object'){const g=AU.at(pan.x,pan.y,pan.z);if(wet>0&&reverb()){const s=c.createGain();s.gain.value=wet;g.connect(s);s.connect(rev.in);}return g;}
  const g=c.createGain();let o=g;
  if(c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=pan;g.connect(p);o=p;}
  o.connect(AU.master);if(wet>0&&reverb()){const s=c.createGain();s.gain.value=wet;o.connect(s);s.connect(rev.in);}
  return g;
}
function bell(f,when,dur,gain,pan){
  const c=AU.ctx,t=c.currentTime+when,o=c.createOscillator(),m=c.createOscillator(),mg=c.createGain(),g=c.createGain(),dst=out(pan,.9);
  o.frequency.value=f;m.frequency.value=f*2.005;mg.gain.setValueAtTime(f*1.6,t);mg.gain.exponentialRampToValueAtTime(f*.05,t+dur);
  m.connect(mg);mg.connect(o.frequency);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g);g.connect(dst);o.start(t);m.start(t);o.stop(t+dur+.1);m.stop(t+dur+.1);
  const o2=c.createOscillator(),g2=c.createGain();o2.type='sine';o2.frequency.value=f*2;g2.gain.setValueAtTime(0,t);g2.gain.linearRampToValueAtTime(gain*.35,t+.02);g2.gain.exponentialRampToValueAtTime(.0001,t+dur*.6);o2.connect(g2);g2.connect(dst);o2.start(t);o2.stop(t+dur);
}
const PENTA=[0,3,5,7,10];
function quant(f){const m=12*Math.log2(f/146.83);const o=Math.floor(m/12),r=m-o*12;let best=0,bd=99;PENTA.concat(12).forEach(p=>{if(Math.abs(p-r)<bd){bd=Math.abs(p-r);best=p;}});return 146.83*Math.pow(2,(o*12+best)/12);}
function sfxPop(x,z,s){if(!AU.ctx)return;const c=AU.ctx,t=c.currentTime,o=c.createOscillator(),g=c.createGain(),f=rnd(500,900)/(.6+s);
  o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.55,t+.12);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.022,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+.16);
  o.connect(g);g.connect(out(panTo(x,z),.3));o.start(t);o.stop(t+.2);}
function echoClap(){
  if(!AU.ctx)return;ear&&ear.mute(1.9);
  head.getWorldDirection(hd);const yaw=Math.atan2(-hd.x,-hd.z);
  [[.36,0,.3],[.62,-1.3,.2],[.9,1.4,.15],[1.35,3.1,.09]].forEach(([dl,ang,g],k)=>{
    setTimeout(()=>{if(!AU.ctx)return;const c=AU.ctx,a=yaw+ang,x=rig.position.x-Math.sin(a)*200,z=rig.position.z-Math.cos(a)*200;
      noiseTick(out(panTo(x,z),.6),.09,'bandpass',1600-k*300,g,.8);
      pulse(rig.position.x-Math.sin(a)*120,rig.position.z-Math.cos(a)*120,new T.Color(.35,.7,1),.5-k*.08);},dl*1000);
  });
}
function owlCall(){
  if(!AU.ctx)return;const pan=panTo(owl.position.x,owl.position.z,owl.position.y+.4);
  if(SND.owl){ear&&ear.mute(4.6);playS('owl',(Math.random()<.5?0:4.6),4.3,.55,pan,rnd(.97,1.03),.75);owlLast=U.uTime.value;return;}
  ear&&ear.mute(2.4);const c=AU.ctx;
  [[.55,410,370],[1.1,395,350]].forEach(([w,f0,f1])=>{const t=c.currentTime+w,o=c.createOscillator(),g=c.createGain(),lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=900;
    o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+.45);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.16,t+.09);g.gain.exponentialRampToValueAtTime(.0001,t+.55);
    o.connect(lp);lp.connect(g);g.connect(out(pan,.7));o.start(t);o.stop(t+.6);});
  owlLast=U.uTime.value;
}
function skySing(notes){
  if(!AU.ctx||!notes.length)return 0;
  const seq=[];notes.forEach(f=>{const q=quant(f);if(!seq.length||Math.abs(seq[seq.length-1].f-q)>1)seq.push({f:q,n:1});else seq[seq.length-1].n++;});
  const mel=seq.filter(s=>s.n>=1).slice(0,7);let t=.35;const total=mel.reduce((a,s)=>a+Math.min(.6,.12+s.n*.05),0)+.35;
  ear&&ear.mute(total+1.6);
  mel.forEach((s,i)=>{let f=s.f;while(f<520)f*=2;while(f>1700)f/=2;const d=Math.min(.6,.12+s.n*.05);
    bell(f,t,2.4,.07,Math.sin(i*1.3)*.6);
    setTimeout(()=>{aurSurge(.9);},t*1000);t+=d;});
  return total;
}
/* «Sang-Simon»: når himmelen har sunget tilbake, synger dalen en kort melodi som du skal synge etter.
   Vi sammenligner konturen (opp/ned/lik), ikke absolutt tonehøyde. Hver runde blir én tone lengre. */
const simon={round:0,want:null,until:0,next:30,notes:null,miss:0};
function contour(notes){const seq=[];notes.forEach(f=>{const q=quant(f);if(!seq.length||Math.abs(seq[seq.length-1]-q)>1)seq.push(q);});const c=[];for(let i=1;i<seq.length;i++)c.push(Math.sign(Math.round(12*Math.log2(seq[i]/seq[i-1]))));return c;}
function simonPlay(){
  const n=Math.min(3+simon.round,7),base=440,steps=[0,2,4,7,9,12];let k=2+Math.floor(Math.random()*2);const f=[];
  for(let i=0;i<n;i++){if(i)k=clamp(k+(Math.random()<.5?-1:1)*(1+Math.floor(Math.random()*2)),0,steps.length-1);if(i&&steps[k]===f[i-1].s)k=clamp(k+(k<3?1:-1),0,steps.length-1);f.push({s:steps[k]});}
  simon.notes=f.map(o=>base*Math.pow(2,o.s/12));simon.want=[];for(let i=1;i<n;i++)simon.want.push(Math.sign(f[i].s-f[i-1].s));
  let t=.3;ear&&ear.mute(n*.55+1.8);simon.notes.forEach((q,i)=>{bell(q*1.5,t,1.6,.08,Math.sin(i)*.4);setTimeout(()=>aurSurge(.6),t*1000);t+=.55;});
  simon.until=tNow+t+9;X.toast('🎶 Syng melodien tilbake ('+n+' toner)',4);
}
function simonHear(notes){
  const c=contour(notes);if(c.length<1)return;
  let ok=0;const L=simon.want.length;for(let i=0;i<Math.min(L,c.length);i++)if(c[i]===simon.want[i])ok++;
  if(Math.abs(c.length-L)<=1&&ok>=Math.ceil(L*.66)){
    simon.round++;simon.want=null;simon.miss=0;simon.next=tNow+18;aurSurge(1.3);for(let i=0;i<4;i++)setTimeout(lightNext,i*250);
    ear&&ear.mute(2.4);simon.notes.forEach((q,i)=>bell(q*2,.2+i*.12,1.4,.05,0));X.toast('🎶 Riktig! Runde '+simon.round+' klart',3.5);
    if(simon.round>=3)discover('simon');
  }else{simon.miss++;if(simon.miss>=2){simon.want=null;simon.miss=0;simon.next=tNow+40;X.toast('🎶 Nesten! Dalen prøver igjen senere',3);}
    else{X.toast('🎶 Nesten. Hør en gang til',2.5);setTimeout(()=>{if(simon.want)simonPlay();},1800);}}
}
function simonTick(){
  if(!(mic||w.fake)||!w.found.has('song'))return;
  if(simon.want&&tNow>simon.until){simon.want=null;simon.next=tNow+45;}
  if(!simon.want&&tNow>simon.next&&singCool<=0&&S.silent>2.5)simonPlay();
}
/* Freesound CC0-opptak (se assets/snd/CREDITS.txt). Lastes når AudioContext finnes. */
const SND={};const SNDLOOP={wind:1,gust:1,fire:1};
function loopify(b){const c=AU.ctx,sr=b.sampleRate,src=b.getChannelData(0),cut=Math.floor(.06*sr),X=Math.floor(1.5*sr),n=src.length-2*cut,L=n-X;
  const o=c.createBuffer(1,L,sr),d=o.getChannelData(0);for(let i=0;i<L;i++)d[i]=src[cut+i];
  for(let i=0;i<X;i++){const a=i/X;d[i]=src[cut+i]*Math.sqrt(a)+src[cut+L+i]*Math.sqrt(1-a);}return o;}
function loadSnd(){if(!AU.ctx||SND._req)return;SND._req=1;
  Object.keys({wind:1,gust:1,fire:1,owl:1,howl:1,ice:1,steps:1,foxbark:1}).forEach(n=>fetch('assets/snd/'+n+'.mp3').then(r=>r.arrayBuffer())
    .then(ab=>new Promise((res,rej)=>AU.ctx.decodeAudioData(ab,res,rej))).then(b=>{SND[n]=SNDLOOP[n]?loopify(b):b;}).catch(e=>console.warn('lyd',n,e)));}
function playS(n,off,dur,gain,pan,rate=1,wet=.5,lp=0){const b=SND[n];if(!b||!AU.ctx)return false;const c=AU.ctx,s=c.createBufferSource(),g=c.createGain();
  s.buffer=b;s.playbackRate.value=rate;g.gain.value=gain;let o=s;if(lp){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=lp;s.connect(f);o=f;}
  o.connect(g);g.connect(out(pan,wet));s.start(c.currentTime,off,dur);return true;}
function loopS(n,dest,lp){const c=AU.ctx,s=c.createBufferSource(),g=c.createGain();s.buffer=SND[n];s.loop=true;g.gain.value=0;let o=s;
  if(lp){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=lp;s.connect(f);o=f;}o.connect(g);g.connect(dest);s.start(c.currentTime,Math.random()*5);return g;}
let stepAcc=0,stepI=0,iceT=12;const lastP={x:0,z:0,ok:false};
function snowStep(dt){
  const dx=rig.position.x-lastP.x,dz=rig.position.z-lastP.z,d=Math.hypot(dx,dz);lastP.x=rig.position.x;lastP.z=rig.position.z;
  if(!lastP.ok||d>3){lastP.ok=true;return;}if(indoor>.5){stepAcc=0;return;}
  stepAcc+=d;if(stepAcc>.8&&SND.steps){stepAcc=0;stepI=(stepI+1+Math.floor(Math.random()*3))%12;ear&&ear.mute(.2);
    playS('steps',stepI*.45,.44,.12,(stepI%2?.12:-.12),rnd(.92,1.06),0,3200);}
}
function iceTick(dt){iceT-=dt;if(iceT>0)return;iceT=rnd(14,38);const d=Math.hypot(rig.position.x-LAKE.x,rig.position.z-LAKE.z);if(d>160||indoor>.5||!SND.ice)return;
  const k=Math.floor(Math.random()*4),x=LAKE.x+rnd(-LAKE.r,LAKE.r),z=LAKE.z+rnd(-LAKE.r,LAKE.r);ear&&ear.mute(2.6);
  playS('ice',k*2.5,2.45,.42*(1-.75*d/160),panTo(x,z),rnd(.85,1.05),.85);}
function layer(){
  loadSnd();
  const c=AU.ctx,o=c.createGain();o.gain.value=0;o.connect(AU.master);
  const wf=c.createBiquadFilter();wf.type='lowpass';wf.frequency.value=420;const wg=c.createGain();wg.gain.value=.35;
  const s=c.createBufferSource();s.buffer=AU.brown;s.loop=true;s.start();s.connect(wf);wf.connect(wg);wg.connect(o);
  const hf=c.createBiquadFilter();hf.type='bandpass';hf.frequency.value=2600;hf.Q.value=.6;const hg=c.createGain();hg.gain.value=0;
  const s2=c.createBufferSource();s2.buffer=AU.white;s2.loop=true;s2.start();s2.connect(hf);hf.connect(hg);hg.connect(o);
  let crack=0,gW=null,gG=null,gF=null;
  return{out:o,tick(t,dt){
    if(!gW&&SND.wind)gW=loopS('wind',o);if(!gG&&SND.gust)gG=loopS('gust',o,1800);if(!gF&&SND.fire){cab.g.updateMatrixWorld(true);const fp=cab.fireGlow.getWorldPosition(V3());gF=loopS('fire',AU.at(fp.x,fp.y,fp.z,{dest:o}),2200);}
    const w=U.uWind.value,ind=indoor;
    wf.frequency.value=(380+900*w)*(1-.6*ind);wg.gain.value=(.28+.5*w+.06*Math.sin(t*.13))*(1-.6*ind);hg.gain.value=.08*w*(1-ind);
    const dc=Math.hypot(rig.position.x-CAB.x,rig.position.z-CAB.z);crack-=dt;
    if(gW){gW.gain.value=(.42+.35*w+.05*Math.sin(t*.09))*(1-.7*ind);wg.gain.value*=.45;hg.gain.value*=.35;}
    if(gG)gG.gain.value=.4*Math.pow(w,1.6)*(1-.8*ind);
    if(gF)gF.gain.value=(.05*clamp(1-dc/14,0,1)+.32*ind)*(1+fireBoost*.7);
    snowStep(dt);iceTick(dt);
    if(!gF&&dc<14&&crack<0){crack=rnd(.15,.6);ear&&ear.mute(.06);noiseTick(o,.02+Math.random()*.03,'bandpass',rnd(700,1400),(.02+.05*ind)*(1-dc/14)*(1+fireBoost),1.2);}
  }};
}

/* ---------- mikrofon og øre ---------- */
let mic=null,ear=null,micAsk=false;const zero={lvl:0,loud:0,low:0,high:0,blow:0,pitch01:.5,voiced:false,active:false,silent:0,voicedTime:0,events:[],bright:.5,whistle:0};
let S=zero;const fakeQ=[];
let auReady=false;
function startMic(){
  if(mic||micAsk)return;
  if(!AU.ctx){AU.micErr='venter på Start';return;} // låses opp av Start-trykket (onStart); ikke mas før det
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){X.say('Ingen mikrofon her. Trykk på skjermen for å klappe.',8000);return;}
  // iOS: play-and-record holder lyden i gang mens mikrofonen er på, og ignorerer stillemodus-bryteren
  try{if(navigator.audioSession)navigator.audioSession.type='play-and-record';}catch(e){}
  micAsk=true;const gen=++micGen;
  navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}}).then(st=>{
    if(gen!==micGen||AU.away){st.getTracks().forEach(t=>t.stop());return;} /* svaret kom etter at vi forlot verdenen: slå av med en gang */
    micAsk=false;const c=AU.ctx;
    const src=c.createMediaStreamSource(st),an=c.createAnalyser();an.fftSize=2048;an.smoothingTimeConstant=0;src.connect(an);
    // Safari prosesserer bare noder som henger på destination: koble til via stum gain
    const z=c.createGain();z.gain.value=0;an.connect(z);z.connect(c.destination);
    AU.micErr='';X.toast('🎤 Dalen lytter',2.5);
    mic={st,an,z,src,buf:new Float32Array(2048),zeroT:0,warned:false};ear=Ear.make(c.sampleRate);
    if(c.state!=='running')c.resume().catch(()=>{});
    X.say('Mikrofonen er på. Dalen lytter.',6000);
  }).catch(e=>{if(gen!==micGen)return;micAsk=false;AU.micErr=(e&&e.name)||'feil';const nm=(e&&e.name)||'feil',no=nm==='NotFoundError';micTried=/NotAllowed|NotFound|Security/.test(nm);X.toast(no?'🎤 Fant ingen mikrofon. Trykk på skjermen for å klappe.':'🎤 Fikk ikke mikrofonen. Trykk på skjermen for å klappe.',5);X.say(no?'Fant ingen mikrofon. Trykk på skjermen for å klappe.':'Fikk ikke mikrofon ('+nm+'). Sjekk Innstillinger › Safari › Mikrofon og last siden på nytt. Trykk på skjermen for å klappe.',10000);});
}
let micGen=0,micTried=false,noMicHW=!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);
/* modus uten stemme: se opp mot himmelen = lys tone (fargen følger retningen), se litt ned på snøen = nynning, trykk = klapp */
const gv={low:0,high:0,vt:0,told:false},gd=V3();
function gazeVoice(dt){
  X.head.getWorldDirection(gd);gd.negate();
  const up=gd.y>.4,down=gd.y<-.22&&gd.y>-.72;
  gv.high+=((up?.85:0)-gv.high)*Math.min(1,dt*1.5);gv.low+=((down?.85:0)-gv.low)*Math.min(1,dt*1.5);
  gv.vt=(gv.high>.4||gv.low>.4)?gv.vt+dt:0;
  if(!gv.told){gv.told=true;X.toast('Uten mikrofon: se opp = syng, se ned = nynn, trykk = klapp',6);}
  const v=Math.max(gv.low,gv.high),pitch01=up?(Math.atan2(gd.x,gd.z)/TAU+.5):(down?.15:.5);
  return Object.assign({},zero,{low:gv.low,high:gv.high,lvl:v*.5,loud:v*.5,pitch01,voiced:v>.4,active:v>.2,voicedTime:gv.vt,events:fakeQ.splice(0),silent:(w._fs=(v>.05?0:(w._fs||0)+dt))});
}
/* øre-måler nederst i synsfeltet: viser hva dalen hører (dyp/lys og hold-tonen-ring) */
const emC=document.createElement('canvas');emC.width=256;emC.height=64;const emT=new T.CanvasTexture(emC);
const emS=new T.Sprite(new T.SpriteMaterial({map:emT,transparent:true,depthTest:false,depthWrite:false,fog:false,toneMapped:false,opacity:.75}));
emS.scale.set(.72,.18,1);emS.position.set(0,-1.05,-2.6);emS.renderOrder=1002;let emK='',emDt=0;
function earMeter(dt){
  emDt+=dt;if(emDt<.1)return;emDt=0;
  const lo=Math.round((S.low||0)*8),hi=Math.round((S.high||0)*8),hold=Math.min(1,(S.voicedTime||0)/2.2),k=lo+','+hi+','+Math.round(hold*10);
  emS.visible=(lo+hi>0)||hold>0;if(k===emK)return;emK=k;
  const x=emC.getContext('2d');x.clearRect(0,0,256,64);x.fillStyle='rgba(6,12,28,.55)';x.fillRect(0,8,256,48);
  const bar=(x0,n,col)=>{for(let i=0;i<8;i++){x.fillStyle=i<n?col:'rgba(255,255,255,.12)';x.fillRect(x0+i*12,20+(7-i)*2,9,24-(7-i)*2);}};
  bar(10,lo,'#4fe3c1');bar(150,hi,'#b48cff');
  x.strokeStyle='rgba(255,255,255,.2)';x.lineWidth=5;x.beginPath();x.arc(128,32,16,0,TAU);x.stroke();
  x.strokeStyle='#ffd75e';x.beginPath();x.arc(128,32,16,-Math.PI/2,-Math.PI/2+hold*TAU);x.stroke();emT.needsUpdate=true;
}
function stopMic(){micGen++;micAsk=false;if(mic){mic.st.getTracks().forEach(t=>t.stop());try{mic.src.disconnect();mic.z.disconnect();}catch(e){}mic=null;ear=null;}AU.micLevel=-1;}

/* ---------- tilstand ---------- */
const aur={e:.32,hue:0,wave:0,cor:0,surge:-1,surgeA:0};
function aurSurge(a){aur.surge=0;aur.surgeA=Math.max(aur.surgeA,a);}
let indoor=0,fireBoost=0,front=null,highRun=0,lowAcc=0,highAcc=0,blowAcc=0,lastDisc=0,hintI=0,nextHint=3,tNow=0,lastClap=-99,singCool=0;
const DISC=[
  {id:'aurora',icon:'🌌',text:'Nordlyset våknet',hint:'Syng en lys tone mot nordlyset'},
  {id:'grow',icon:'🌱',text:'Det vokser liv i snøen',hint:'Nynn en dyp tone, så vokser det'},
  {id:'echo',icon:'👏',text:'Fjellene svarer',hint:'Klapp i hendene'},
  {id:'fox',icon:'🦊',text:'En rev kom for å hilse',hint:'Vær helt stille en stund …'},
  {id:'wind',icon:'🌬️',text:'Vinden våknet',hint:'Blås, eller si shhh'},
  {id:'owl',icon:'🦉',text:'Ugla svarer deg',hint:'Rop et kort, dypt «hu»'},
  {id:'song',icon:'🎶',text:'Himmelen synger tilbake',hint:'Syng en liten melodi, og lytt'},
  {id:'simon',icon:'🎼',text:'Du synger med dalen (3 runder Sang-Simon)',hint:'Når dalen synger en melodi, syng den tilbake'},
  {id:'corona',icon:'👑',text:'Nordlyskrona',hint:'Hold en lys tone lenge'},
  {id:'lights',icon:'🎄',text:'Det tennes lys i dalen',hint:'Syng videre, så tennes lysene'},
  {id:'holo',icon:'✨',text:'Nordlysreven står fram av lys',hint:'Syng mot det islagte vannet'},
  {id:'herd',icon:'🦌',text:'Reinflokken lytter til deg',hint:'Syng lyst for flokken i glenna'},
  {id:'husky',icon:'🐕',text:'Hunden hyler med deg',hint:'Gå til hytta og syng for hunden'},
  {id:'wolves',icon:'🐺',text:'Ulvene svarer deg',hint:'Snu deg til venstre og hold en lang tone mot høyden'},
  {id:'whistle',icon:'🌸',text:'Rosa nordlys: du plystret',hint:'Plystre mot himmelen'},
  {id:'vowel',icon:'🎨',text:'Fargene følger vokalene',hint:'Syng «ooo», så «iii»'},
  {id:'clicks',icon:'💥',text:'Nordlyset gnistrer',hint:'Smatt eller klikk med tunga, raskt'}
];
const hueCol=(h,s,l)=>new T.Color().setHSL(((h%1)+1)%1,s,l);

/* ---------- julelys i granene + gårder i liene: tennes når du synger ---------- */
const XN=36,XPER=30,lightItems=[];
const xU={uTime:U.uTime,uLit:{value:new Float32Array(XN).fill(1e6)},uScale:X.pxScale,uTex:{value:glowTex()}};
{
  const cand=trees.filter(t=>!t.far&&Math.hypot(t.x,t.z)<85).sort((a,b)=>Math.hypot(a.x,a.z-6)-Math.hypot(b.x,b.z-6)).slice(0,XN);
  const n=cand.length*XPER,pos=new Float32Array(n*3),col=new Float32Array(n*3),aT=new Float32Array(n),aF=new Float32Array(n),aP=new Float32Array(n);
  let q=0;
  cand.forEach((t,ti)=>{
    const turns=rr(3.2,4.2),off=rr(0,TAU),H0=8.2;
    for(let i=0;i<XPER;i++){
      const f=.06+.86*(i+rr(-.3,.3))/XPER,y=1+(H0-1.6)*Math.pow(f,.92),Rw=2.5*Math.pow(1-f,.95)+.28,a=off+f*turns*TAU;
      const r=Rw*rr(.78,.9);
      pos.set([t.x+Math.cos(a)*r*t.s,t.y+(y-Rw*.18)*t.s,t.z+Math.sin(a)*r*t.s],q*3);
      const amber=R()<.22;col.set(amber?[1,.55,.2]:[1,.78,.48],q*3);
      aT[q]=ti;aF[q]=f;aP[q]=R()*TAU;q++;
    }
    lightItems.push({type:'tree',i:ti,x:t.x,z:t.z,lit:false});
  });
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('aCol',new T.BufferAttribute(col,3));
  g.setAttribute('aT',new T.BufferAttribute(aT,1));g.setAttribute('aF',new T.BufferAttribute(aF,1));g.setAttribute('aP',new T.BufferAttribute(aP,1));
  const m=new T.ShaderMaterial({uniforms:xU,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec3 aCol;attribute float aT,aF,aP;uniform float uTime,uScale;uniform float uLit[${XN}];varying vec3 vC;
    void main(){float lt=uLit[int(aT+.5)];float on=clamp((uTime-lt)*1.4-aF*1.3,0.,1.);
      float tw=.78+.22*sin(uTime*(1.3+fract(aP)*1.6)+aP*7.);
      vec4 mv=modelViewMatrix*vec4(position,1.);vC=aCol*on*tw*(1.+2.5*exp(-(uTime-lt-aF)*4.)*step(lt,uTime));
      gl_PointSize=on>0.?min(.34*uScale/max(.5,-mv.z),uScale*.03):0.;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:'uniform sampler2D uTex;varying vec3 vC;void main(){float a=texture2D(uTex,gl_PointCoord).r;gl_FragColor=vec4(vC*a*a*1.6,1.);}'});
  const p=new T.Points(g,m);p.frustumCulled=false;p.renderOrder=4;scene.add(p);
}
// små gårder i liene, mørke vinduer som tennes
const houses=[];
{
  const bodyCols=[[.42,.09,.07],[.62,.42,.16],[.56,.55,.52],[.42,.09,.07]];
  const houseGeo=body=>{const pos=[],col=[],idx=[];
  const quad=(a,b,c,d,cl)=>{const o=pos.length/3;[a,b,c,d].forEach(p=>{pos.push(...p);col.push(...cl);});idx.push(o,o+1,o+2,o,o+2,o+3);};
  // enhetshus: 5 x 3 x 4 (x,y,z), saltak langs x, front mot +z
  const sn=[.88,.92,1],dk=[.18,.14,.13],ch=[.3,.27,.27];
  const B=(x,y,z)=>[x,y,z];
  quad(B(-W2,-.6,D2),B(W2,-.6,D2),B(W2,HB,D2),B(-W2,HB,D2),body);quad(B(W2,-.6,-D2),B(-W2,-.6,-D2),B(-W2,HB,-D2),B(W2,HB,-D2),body);
  quad(B(W2,-.6,D2),B(W2,-.6,-D2),B(W2,HB,-D2),B(W2,HB,D2),body);quad(B(-W2,-.6,-D2),B(-W2,-.6,D2),B(-W2,HB,D2),B(-W2,HB,-D2),body);
  {const o=pos.length/3;[B(W2,HB,D2),B(W2,HB,-D2),B(W2,HR,0)].forEach(p=>{pos.push(...p);col.push(...body);});idx.push(o,o+1,o+2);}
  {const o=pos.length/3;[B(-W2,HB,-D2),B(-W2,HB,D2),B(-W2,HR,0)].forEach(p=>{pos.push(...p);col.push(...body);});idx.push(o,o+1,o+2);}
  quad(B(-W2-.3,HB-.25,D2+.35),B(W2+.3,HB-.25,D2+.35),B(W2+.3,HR+.08,0),B(-W2-.3,HR+.08,0),sn);
  quad(B(W2+.3,HB-.25,-D2-.35),B(-W2-.3,HB-.25,-D2-.35),B(-W2-.3,HR+.08,0),B(W2+.3,HR+.08,0),sn);
  quad(B(-.5,-.6,D2+.01),B(.5,-.6,D2+.01),B(.5,1.5,D2+.01),B(-.5,1.5,D2+.01),dk);
  // pipe
  const cx=-1.2,cz=-.6,cw=.32;quad(B(cx-cw,2.6,cz+cw),B(cx+cw,2.6,cz+cw),B(cx+cw,HR+.6,cz+cw),B(cx-cw,HR+.6,cz+cw),ch);quad(B(cx+cw,2.6,cz-cw),B(cx-cw,2.6,cz-cw),B(cx-cw,HR+.6,cz-cw),B(cx+cw,HR+.6,cz-cw),ch);
  quad(B(cx+cw,2.6,cz+cw),B(cx+cw,2.6,cz-cw),B(cx+cw,HR+.6,cz-cw),B(cx+cw,HR+.6,cz+cw),ch);quad(B(cx-cw,2.6,cz-cw),B(cx-cw,2.6,cz+cw),B(cx-cw,HR+.6,cz+cw),B(cx-cw,HR+.6,cz-cw),ch);
  quad(B(cx-cw,HR+.6,cz+cw),B(cx+cw,HR+.6,cz+cw),B(cx+cw,HR+.6,cz-cw),B(cx-cw,HR+.6,cz-cw),sn);
  const hg=new T.BufferGeometry();hg.setAttribute('position',new T.Float32BufferAttribute(pos,3));hg.setAttribute('color',new T.Float32BufferAttribute(col,3));hg.setIndex(idx);hg.computeVertexNormals();return hg;};
  const W2=2.5,D2=2,HB=2.8,HR=4.4;
  let tries=0;
  while(houses.length<8&&tries++<4000){
    const a=R()*TAU,d=rr(38,80),x=Math.cos(a)*d,z=Math.sin(a)*d;
    if(Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.r+10||Math.hypot(x-CAB.x,z-CAB.z)<20||Math.hypot(x-WOLF.x,z-WOLF.z)<16||Math.hypot(x,z-6)<25)continue;
    if(Math.abs(x)<12&&z<0&&d<60)continue;
    const sl=Math.max(Math.abs(H(x+3,z)-H(x-3,z)),Math.abs(H(x,z+3)-H(x,z-3)));if(sl>2.2)continue;
    if(houses.some(h=>Math.hypot(h.x-x,h.z-z)<16))continue;
    if(trees.some(t=>!t.far&&Math.hypot(t.x-x,t.z-z)<4.5*t.s+2))continue;
    const yaw=Math.atan2(-x,-z+0);houses.push({x,z,y:Math.min(H(x-2,z),H(x+2,z),H(x,z-2),H(x,z+2)),yaw,ci:houses.length%4,s:rr(.8,1.1)});
  }
  const hMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.85}),hms=bodyCols.map(c=>{const m=new T.InstancedMesh(houseGeo(c),hMat,houses.length);m.count=0;m.castShadow=true;m.receiveShadow=true;return m;});
  const wg=new T.PlaneGeometry(.75,.75),wm=new T.MeshBasicMaterial({color:C(0xffffff)}),wins=new T.InstancedMesh(wg,wm,houses.length*4);
  const dm=new T.Object3D(),wl=new T.Object3D();let wi=0;
  houses.forEach((h,i)=>{dm.position.set(h.x,h.y,h.z);dm.rotation.set(0,h.yaw,0);dm.scale.setScalar(h.s);dm.updateMatrix();const hm=hms[h.ci];hm.setMatrixAt(hm.count++,dm.matrix);
    h.win=[];[[-1.6,1.2,D2+.02,0],[1.6,1.2,D2+.02,0],[W2+.02,1.3,-.7,Math.PI/2],[W2+.02,1.3,.9,Math.PI/2]].forEach(([wx,wy,wz,ry])=>{
      wl.position.set(wx,wy,wz);wl.rotation.set(0,ry,0);wl.updateMatrix();dm.updateMatrix();wl.matrix.premultiply(dm.matrix);wins.setMatrixAt(wi,wl.matrix);wins.setColorAt(wi,new T.Color(.03,.04,.07));h.win.push(wi++);});
    circles.push({x:h.x,z:h.z,r:3.2*h.s});lightItems.push({type:'house',h,x:h.x,z:h.z,lit:false});});
  wins.instanceColor.needsUpdate=true;scene.add(...hms,wins);
  var winMesh=wins;
}
const litTime=new Map();
function bellAt(x,z,g=1){if(!AU.ctx)return;ear&&ear.mute(.5);const f=quant(rnd(560,1180));bell(f,0,2.6,.035*g,panTo(x,z));bell(f*1.5,.12,2,.02*g,panTo(x,z));}
function lightNext(){
  head.getWorldDirection(gz);gz.negate();gz.y=0;gz.normalize();
  let best=null,bs=1e9;
  lightItems.forEach(it=>{if(it.lit)return;const dx=it.x-rig.position.x,dz=it.z-rig.position.z,d=Math.hypot(dx,dz),c=(dx*gz.x+dz*gz.z)/(d||1);
    const sc=d*(1.6-c)*(it.type==='house'?.8:1);if(sc<bs){bs=sc;best=it;}});
  if(!best)return;best.lit=true;
  if(best.type==='tree'){xU.uLit.value[best.i]=U.uTime.value;bellAt(best.x,best.z);}
  else{best.h.win.forEach((wi,k)=>litTime.set(wi,U.uTime.value+k*.35+Math.random()*.3));bellAt(best.x,best.z,.7);}
  const n=lightItems.filter(i=>i.lit).length;if(n>=5)discover('lights');
}
function updLights(t){
  if(!litTime.size)return;let ch=false;
  litTime.forEach((t0,wi)=>{const a=clamp((t-t0)/1.2,0,1);if(t<t0)return;const fl=a<1?(Math.random()<.5?.4:1):1;
    tmpC.setRGB(.03+.97*a*fl,.04+.66*a*fl,.07+.26*a*fl);winMesh.setColorAt(wi,tmpC);ch=true;if(a>=1)litTime.delete(wi);});
  if(ch)winMesh.instanceColor.needsUpdate=true;
}
let warm=0,clickN=0,clickLast=-9;

/* ---------- hologram: syng mot isen, så bygges nordlysreven opp av lys ---------- */
const holo={build:0,o:null,mixer:null,u:{uTime:U.uTime,uBuild:{value:0},uBase:{value:0},uHeight:{value:4},uCol:{value:new T.Color(.4,1,.9)},uA:{value:0}},done:false,yaw:0};
{
  const ix=LAKE.x,iz=LAKE.z,iy=ground(ix,iz)+.02;
  const ringU={uTime:U.uTime,uA:holo.u.uA,uCol:holo.u.uCol,uBuild:holo.u.uBuild};
  const ringM=new T.ShaderMaterial({uniforms:ringU,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uTime,uA,uBuild;uniform vec3 uCol;varying vec2 vU;void main(){vec2 p=vU-.5;float r=length(p)*2.;
      float ring=exp(-pow((r-.92)*30.,2.))+exp(-pow((r-fract(uTime*.35)*.9)*40.,2.))*.5*(1.-r);
      float grid=(step(.96,fract(p.x*24.))+step(.96,fract(p.y*24.)))*(1.-smoothstep(.6,.95,r))*.18;
      gl_FragColor=vec4(uCol*(ring+grid)*uA*(1.-step(1.,r)),1.);}`});
  const ring=new T.Mesh(new T.PlaneGeometry(22,22).rotateX(-Math.PI/2),ringM);ring.position.set(ix,iy+.05,iz);ring.renderOrder=3;scene.add(ring);
  const beamM=new T.ShaderMaterial({uniforms:ringU,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uTime,uA,uBuild;uniform vec3 uCol;varying vec2 vU;void main(){
      float a=pow(1.-vU.y,2.)*(.5+.5*sin(vU.x*60.+uTime*3.))*(1.-smoothstep(.9,1.,uBuild));
      gl_FragColor=vec4(uCol*a*uA*.07,1.);}`});
  const beam=new T.Mesh(new T.CylinderGeometry(8,10,16,32,1,true),beamM);beam.position.set(ix,iy+8,iz);beam.renderOrder=3;scene.add(beam);
  holo.ix=ix;holo.iz=iz;holo.iy=iy;
  new T.GLTFLoader().load('assets/fox.glb',gl=>{
    const o=T.SkeletonUtils.clone(gl.scene);const S0=FOXS*34;o.scale.setScalar(S0);o.position.set(ix,iy,iz);
    const hm=new T.MeshBasicMaterial({skinning:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.FrontSide});hm.extensions={derivatives:true};
    hm.onBeforeCompile=sh=>{Object.assign(sh.uniforms,holo.u);
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vHP,vVN,vVV;')
        .replace('#include <begin_vertex>','#ifndef USE_ENVMAP\n#include <beginnormal_vertex>\n#include <skinnormal_vertex>\n#endif\n#include <begin_vertex>')
        .replace('#include <project_vertex>','#include <project_vertex>\nvHP=(modelMatrix*vec4(transformed,1.)).xyz;vVV=-mvPosition.xyz;\n#ifdef USE_SKINNING\nvVN=normalize(normalMatrix*objectNormal);\n#else\nvVN=vec3(0.,0.,1.);\n#endif');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vHP,vVN,vVV;uniform float uTime,uBuild,uBase,uHeight,uA;uniform vec3 uCol;')
        .replace('#include <fog_fragment>',`float h=(vHP.y-uBase)/uHeight;if(h>uBuild)discard;
          vec3 fn=normalize(cross(dFdx(vVV),dFdy(vVV)));float fres=pow(1.-abs(dot(fn,normalize(vVV))),2.);
          float scan=.6+.4*sin(vHP.y*26.-uTime*5.);float band=exp(-pow((fract(h*.8-uTime*.3)-.5)*14.,2.));
          float edge=exp(-pow((h-uBuild)*35.,2.))*(1.-step(.999,uBuild));
          float flick=.88+.12*sin(uTime*41.)*sin(uTime*17.3);
          vec3 c=uCol*((fres*1.1+.17)*scan*flick+band*.2)+vec3(.8,1.,1.)*edge*.8;
          gl_FragColor=vec4(c*uA,1.);`);};
    o.traverse(n=>{if(n.isMesh||n.isSkinnedMesh){n.material=hm;n.frustumCulled=false;n.castShadow=false;n.renderOrder=5;}});
    const bb=new T.Box3().setFromObject(o);holo.u.uBase.value=bb.min.y;holo.u.uHeight.value=Math.max(1,bb.max.y-bb.min.y);
    o.visible=false;scene.add(o);holo.o=o;holo.mixer=new T.AnimationMixer(o);
    const sv=gl.animations.find(a=>a.name==='Survey');if(sv)holo.mixer.clipAction(sv).play();
  },undefined,()=>{});
}
function updHolo(t,dt,voice){
  const dx=holo.ix-rig.position.x,dz=holo.iz-rig.position.z,d=Math.hypot(dx,dz);
  head.getWorldDirection(gz);gz.negate();const c=(dx*gz.x+dz*gz.z)/(d||1)/Math.max(.2,Math.hypot(gz.x,gz.z));
  const aim=d<110&&c>.82;
  if(aim&&voice>.15&&!holo.done){holo.build=Math.min(1,holo.build+dt*voice*.075);if(!holo.hinted&&holo.build>.03){holo.hinted=1;toast('✨ Noe våkner på isen …',3);}}
  if(holo.build>=1&&!holo.done){holo.done=true;discover('holo');aurSurge(1.2);}
  const tgt=holo.build>0?1:0;holo.u.uA.value+=(tgt*(.75+.25*Math.min(1,voice*2))-holo.u.uA.value)*Math.min(1,dt*2);
  holo.u.uBuild.value+=(holo.build*1.02-holo.u.uBuild.value)*Math.min(1,dt*3);
  holo.u.uCol.value.copy(hueCol(.085+.03*Math.sin(t*.37),.95,.6)); /* ildreven er gyllen: kontrast mot nordlyset */
  if(holo.o){holo.o.visible=holo.build>0;if(holo.o.visible){holo.mixer.update(dt);
    const want=Math.atan2(rig.position.x-holo.ix,rig.position.z-holo.iz)+1.15; /* på skrå: profilen syns */let dy=want-holo.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));holo.yaw+=dy*Math.min(1,dt*.6);holo.o.rotation.y=holo.yaw;}}
}

/* ---------- dyr: reinflokk i glenna og husky ved hytta (Quaternius, CC0) ---------- */
const herd=[],HERD={x:2,z:-40,r:14};let husky=null;
const wolves=[];let wolfSing=0,wolfCool=0;
function animalRig(gl,scale){
  const o=T.SkeletonUtils.clone(gl.scene);o.scale.setScalar(scale);
  o.traverse(n=>{if(n.isMesh||n.isSkinnedMesh){n.castShadow=true;n.frustumCulled=false;if(n.material){n.material=n.material.clone();n.material.roughness=.9;n.material.metalness=0;}}});
  const mixer=new T.AnimationMixer(o),acts={};
  gl.animations.forEach(a=>{const ac=mixer.clipAction(a);ac.play();ac.setEffectiveWeight(0);acts[a.name]={ac,w:0};});
  return{o,mixer,acts,cur:null};
}
function animPlay(a,name,dt){
  if(!a.acts[name])name=Object.keys(a.acts).find(k=>k.startsWith('Idle'))||Object.keys(a.acts)[0];
  if(a.cur!==name){if(a.acts[name]&&a.cur===null)a.acts[name].w=1;a.cur=name;}
  for(const k in a.acts){const s=a.acts[k];s.w+=((k===name?1:0)-s.w)*Math.min(1,dt*4);s.ac.setEffectiveWeight(s.w);}
  a.mixer.update(dt);
}
// skinnede modeller: bounding-boksen til geometrien stemmer ikke (skjelettet har egen skala); mål de faktiske skinnede punktene
function sizeTo(o,h){o.updateMatrixWorld(true);const b=new T.Box3(),v=V3();
  o.traverse(n=>{if(!n.isSkinnedMesh)return;n.skeleton.update();const c=n.geometry.attributes.position.count;for(let i=0;i<c;i+=7){n.boneTransform(i,v);v.applyMatrix4(n.matrixWorld);b.expandByPoint(v);}});
  if(b.isEmpty())b.setFromObject(o);const cur=b.max.y-b.min.y||1;o.scale.multiplyScalar(h/cur);}
{
  const L=new T.GLTFLoader();
  const spawnHerd=(gl,n,h)=>{for(let i=0;i<n;i++){const a=animalRig(gl,1);sizeTo(a.o,h*rr(.92,1.06));
    const ang=R()*TAU,d=rr(2,HERD.r*.7),x=HERD.x+Math.cos(ang)*d,z=HERD.z+Math.sin(ang)*d;
    a.o.position.set(x,ground(x,z),z);scene.add(a.o);
    herd.push(Object.assign(a,{x,z,yaw:R()*TAU,state:'graze',timer:rnd(1,6),tx:x,tz:z,sp:0,look:0,ph:R()*9}));}};
  // reinsdyr er gråbrune: trekk pelsfargene mot grått
  const greyish=gl=>{gl.scene.traverse(n=>{if(n.material&&n.material.color){const c=n.material.color,l=c.r*.3+c.g*.59+c.b*.11;c.lerp(new T.Color(l,l,l*1.04),.45).multiplyScalar(.9);}});return gl;};
  L.load('assets/stag.glb',gl=>spawnHerd(greyish(gl),2,2.05),undefined,()=>{});
  L.load('assets/deer.glb',gl=>spawnHerd(greyish(gl),3,1.6),undefined,()=>{});
  /* ulveflokk på høyden til venstre for start (Quaternius, CC0, via @netforge/asset-library-files) */
  L.load('assets/wolf.glb',gl=>{gl.scene.traverse(n=>{if(n.material&&n.material.color)n.material.color.multiplyScalar(.82);});
    for(let i=0;i<3;i++){const a=animalRig(gl,1);sizeTo(a.o,(i?.86:.95)*rr(.97,1.03));
      const an=i*2.1+.4,x=WOLF.x+Math.cos(an)*rr(1.5,3.5),z=WOLF.z+Math.sin(an)*rr(1.5,3.5);a.o.position.set(x,ground(x,z),z);scene.add(a.o);
      const bones=['Neck1','Neck2','Neck3','Head'].map(n=>a.o.getObjectByName(n));
      wolves.push(Object.assign(a,{x,z,yaw:R()*TAU,state:'roam',timer:rnd(2,8),tx:x,tz:z,sp:0,look:0,howl:0,howlT:-1,bones,i}));}},undefined,()=>{});
  L.load('assets/husky.glb',gl=>{const a=animalRig(gl,1);sizeTo(a.o,.92);
    const x=CAB.x-3,z=CAB.z+6;a.o.position.set(x,ground(x,z),z);scene.add(a.o);
    husky=Object.assign(a,{x,z,yaw:0,state:'rest',home:{x,z},sp:0,singT:0,howlCool:0});},undefined,()=>{});
}
function animalsClap(){
  herd.forEach(a=>{const dx=a.x-rig.position.x,dz=a.z-rig.position.z,d=Math.hypot(dx,dz)||1;if(d>70)return;
    a.state='flee';a.timer=rnd(2.2,3.2);a.tx=a.x+dx/d*22;a.tz=a.z+dz/d*22;});
  if(husky&&husky.state!=='rest'){husky.state='startle';husky.timer=.8;}
  wolves.forEach(w=>{const dx=w.x-rig.position.x,dz=w.z-rig.position.z,d=Math.hypot(dx,dz)||1;if(d>80)return;
    w.state='flee';w.timer=rnd(2.5,3.5);w.howlT=-1;w.tx=w.x+dx/d*26;w.tz=w.z+dz/d*26;});
}
function howl(x,z,wolf){
  if(!AU.ctx)return;
  if(SND.howl){ear&&ear.mute(6.9);playS('howl',(Math.random()<.5?0:7),6.8,wolf?.42:.3,panTo(x,z),wolf?rnd(.9,1.02):rnd(1.12,1.25),wolf?.85:.6);return;}
  ear&&ear.mute(3.2);const c=AU.ctx,t=c.currentTime,o=c.createOscillator(),o2=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain(),v=c.createOscillator(),vg=c.createGain();
  o.type='sawtooth';o2.type='sine';f.type='bandpass';f.Q.value=2.2;
  const f0=rnd(380,440);[o,o2].forEach(q=>{q.frequency.setValueAtTime(f0*.8,t);q.frequency.linearRampToValueAtTime(f0*1.35,t+.7);q.frequency.linearRampToValueAtTime(f0*1.25,t+2);q.frequency.linearRampToValueAtTime(f0*.9,t+2.7);});
  f.frequency.setValueAtTime(900,t);f.frequency.linearRampToValueAtTime(1500,t+.8);f.frequency.linearRampToValueAtTime(800,t+2.7);
  v.frequency.value=5.5;vg.gain.value=9;v.connect(vg);vg.connect(o.frequency);vg.connect(o2.frequency);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.05,t+.35);g.gain.setValueAtTime(.05,t+2);g.gain.exponentialRampToValueAtTime(.0001,t+2.9);
  o.connect(f);f.connect(g);const g2=c.createGain();g2.gain.value=.35;o2.connect(g2);g2.connect(g);g.connect(out(panTo(x,z),.7));
  [o,o2,v].forEach(q=>{q.start(t);q.stop(t+3);});
}
function turnTo(a,tx,tz,dt,rate){const want=Math.atan2(tx-a.x,tz-a.z);let dy=want-a.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));a.yaw+=dy*Math.min(1,dt*rate);return Math.abs(dy);}
function updAnimals(t,dt,voice){
  const px=rig.position.x,pz=rig.position.z;
  herd.forEach(a=>{
    const dP=Math.hypot(a.x-px,a.z-pz);a.timer-=dt;let anim='Eating',spd=0;
    if(a.state==='flee'){anim='Gallop';spd=7;turnTo(a,a.tx,a.tz,dt,5);if(a.timer<=0){a.state='walk';a.tx=HERD.x+rnd(-HERD.r,HERD.r)*.6;a.tz=HERD.z+rnd(-HERD.r,HERD.r)*.6;}}
    else if(S.high>.2&&dP<75){a.look=Math.min(1,a.look+dt*1.5);}
    else a.look=Math.max(0,a.look-dt*.4);
    if(a.state!=='flee'){
      if(a.look>.3){anim='Idle';turnTo(a,px,pz,dt,1.2);if(a.look>.9&&dP<60)discover('herd');}
      else if(dP<7){a.state='walk';const dx=a.x-px,dz=a.z-pz,d=dP||1;a.tx=a.x+dx/d*8;a.tz=a.z+dz/d*8;}
      if(a.look<=.3){
        if(a.state==='walk'){anim='Walk';spd=1.1;turnTo(a,a.tx,a.tz,dt,2.5);if(Math.hypot(a.tx-a.x,a.tz-a.z)<1){a.state='graze';a.timer=rnd(4,12);}}
        else{anim=(Math.sin(t*.13+a.ph)>.2)?'Eating':(a.acts.Idle_Headlow?'Idle_Headlow':'Idle');
          if(a.timer<=0){a.state='walk';const an=R()*TAU,d=rr(0,HERD.r);a.tx=HERD.x+Math.cos(an)*d;a.tz=HERD.z+Math.sin(an)*d;}}
      }
    }
    a.sp+=(spd-a.sp)*Math.min(1,dt*3);a.x+=Math.sin(a.yaw)*a.sp*dt;a.z+=Math.cos(a.yaw)*a.sp*dt;
    a.o.position.set(a.x,ground(a.x,a.z),a.z);a.o.rotation.y=a.yaw;
    if(dP<120)animPlay(a,anim,dt);
  });
  /* ulvene: lytter når du synger, hyler etter hverandre når tonen er lang nok, flykter for klapp */
  wolfCool-=dt;const dW=Math.hypot(WOLF.x-px,WOLF.z-pz);
  wolfSing=voice>.28&&dW<120?wolfSing+dt:Math.max(0,wolfSing-dt*1.5);
  if(wolves.length&&wolfSing>2.2&&wolfCool<=0&&wolves.every(w=>w.state!=='flee')){wolfCool=20;wolfSing=0;
    wolves.forEach((w,k)=>{w.howlT=k?rnd(1.2,2.4)*k:0;});}
  wolves.forEach(w=>{const dP=Math.hypot(w.x-px,w.z-pz);let anim='Idle',spd=0;w.timer-=dt;
    if(w.howlT>=0){w.howlT-=dt;if(w.howlT<0&&w.howlT>-dt*1.5){howl(w.x,w.z,true);w.howl=5.5;if(w.i===0)setTimeout(()=>discover('wolves'),1500);}}
    w.howl=Math.max(0,w.howl-dt);
    if(w.state==='flee'){anim='Gallop';spd=7.5;turnTo(w,w.tx,w.tz,dt,5);if(w.timer<=0){w.state='away';w.timer=rnd(18,26);}}
    else if(w.state==='away'){anim='Idle_2';if(w.timer<=0){w.state='roam';w.tx=WOLF.x+rnd(-3,3);w.tz=WOLF.z+rnd(-3,3);w.timer=99;}}
    else{
      w.look+=((voice>.2&&dP<120||w.howl>0?1:0)-w.look)*Math.min(1,dt*1.5);
      if(w.look>.4||w.howl>0){turnTo(w,px,pz,dt,1.4);anim='Idle';}
      else if(Math.hypot(w.tx-w.x,w.tz-w.z)>1){anim='Walk';spd=1.2;turnTo(w,w.tx,w.tz,dt,2.5);}
      else{anim=Math.sin(t*.17+w.i*2)>0?'Idle_2':'Idle_2_HeadLow';if(w.timer<=0){w.timer=rnd(5,12);const an=R()*TAU,d=rr(1,5);w.tx=WOLF.x+Math.cos(an)*d;w.tz=WOLF.z+Math.sin(an)*d;}}
    }
    w.sp+=(spd-w.sp)*Math.min(1,dt*3);w.x+=Math.sin(w.yaw)*w.sp*dt;w.z+=Math.cos(w.yaw)*w.sp*dt;
    w.o.position.set(w.x,ground(w.x,w.z),w.z);w.o.rotation.y=w.yaw;
    if(dP<150){animPlay(w,anim,dt);
      /* hylestilling: nakke og hode bøyes bakover (ingen hyleklipp i modellen) */
      const k=sstep(0,.6,Math.min(w.howl,5.5-w.howl+.6));if(k>0)w.bones.forEach((b,j)=>{if(b)b.rotation.x+=k*[.5,.42,.32,.4][j];});}
  });
  if(husky){const h=husky,dP=Math.hypot(h.x-px,h.z-pz);let anim='Idle',spd=0;h.howlCool-=dt;
    h.singT=voice>.3?h.singT+dt:Math.max(0,h.singT-dt*2);
    if(h.state==='rest'){anim=Math.sin(t*.2)>0?'Idle_2':'Idle';if(dP<9)h.state='follow';}
    else if(h.state==='startle'){h.timer-=dt;anim='Idle';if(h.timer<=0)h.state='follow';}
    else if(h.state==='follow'){
      if(h.singT>1.2&&dP<25){anim=h.acts.Idle_2_HeadLow?'Idle':'Idle';turnTo(h,px,pz,dt,2);
        if(h.howlCool<=0){h.howlCool=SND.howl?10:6;howl(h.x,h.z);discover('husky');}}
      else if(dP>3.2){spd=dP>12?6:2.2;anim=dP>12?'Gallop':'Walk';turnTo(h,px,pz,dt,4);}
      else{turnTo(h,px,pz,dt,1.5);anim='Idle_2';}
    }
    h.sp+=(spd-h.sp)*Math.min(1,dt*4);h.x+=Math.sin(h.yaw)*h.sp*dt;h.z+=Math.cos(h.yaw)*h.sp*dt;
    h.o.position.set(h.x,ground(h.x,h.z),h.z);h.o.rotation.y=h.yaw;animPlay(h,anim,dt);}
}

// litt liv fra start, så dalen ikke er tom
paintLife(-10,-15,7,4);for(let k=0;k<9;k++){const a=rnd(0,TAU),d=rnd(1,6);spawnMush(-10+Math.cos(a)*d,-15+Math.sin(a)*d,hueCol(.48+rnd(-.04,.04),.7,.55),rnd(.12,.26));}
{const t0=plantTree(-11,-16,hueCol(.47,.85,.55),.75);t0.mesh.scale.multiplyScalar(.8);t0.tips.p.scale.copy(t0.mesh.scale);}

const gz=V3(),tmpC=new T.Color();
function gazeGround(dist){head.getWorldDirection(gz);gz.negate();gz.y=0;if(gz.lengthSq()<1e-4)gz.set(0,0,-1);gz.normalize();return{x:rig.position.x+gz.x*dist,z:rig.position.z+gz.z*dist};}

function handleEvents(evs,t){
  evs.forEach(e=>{
    if(e.type==='clap'){korn&&korn.clap(rig.position.x,rig.position.z,1+(e.strength||0)*.5);
      animalsClap();
      lastClap=t;pulse(rig.position.x,rig.position.z,new T.Color(.55,.85,1),1.1+(e.strength||0)*.4);echoClap();discover('echo');
      mU.uMG.value=3;aurSurge(.5);
      for(let i=0;i<WN;i++){const dx=wisp.pos[i*3]-rig.position.x,dz=wisp.pos[i*3+2]-rig.position.z,d=Math.hypot(dx,dz)||1;if(d<25){wv[i*3]+=dx/d*7;wv[i*3+1]+=3;wv[i*3+2]+=dz/d*7;}}
      {let nf=null,nd=60;foxes.forEach(f=>{const d=Math.hypot(f.x-rig.position.x,f.z-rig.position.z);if(d<nd){nd=d;nf=f;}});
       if(nf&&SND.foxbark)setTimeout(()=>{ear&&ear.mute(1.6);playS('foxbark',0,1.25,.3*(1-nd/70),panTo(nf.x,nf.z),rnd(.95,1.1),.6);},700);}
      foxes.forEach(f=>{if(Math.hypot(f.x-rig.position.x,f.z-rig.position.z)<45){f.state='flee';f.timer=7;const dx=f.x-rig.position.x,dz=f.z-rig.position.z,d=Math.hypot(dx,dz)||1;f.tx=f.x+dx/d*30;f.tz=f.z+dz/d*30;}});
    }else if(e.type==='click'){
      addRipple(e.strength);aur.e=Math.max(aur.e,.45);clickN=t-clickLast<1.5?clickN+1:1;clickLast=t;if(clickN>=5)discover('clicks');
    }else if(e.type==='phrase'){
      if(simon.want&&!e.low&&e.dur>.35){simonHear(e.notes);}
      else if(!e.low&&e.dur>.35&&singCool<=0){const d=skySing(e.notes);singCool=d+1.5;setTimeout(()=>discover('song'),400);}
      else if(e.low&&e.dur>.15&&e.dur<.9&&t-owlLast>5){owlCall();owlLook=2.5;setTimeout(()=>discover('owl'),900);}
    }
  });
}

const w={scene,audio:'nordlys',audioLayer:layer,help:'Nynn dypt så dalen vokser, syng lyst mot nordlyset, klapp (eller trykk på skjermen) for ekko, vær stille for revene. 17 ting å oppdage. Se rett ned for å stoppe.',start:[0,ground(0,6)+1.7,6],orbs:[],disc:DISC,post:{bloom:1},shadows:true,
  move:{speed:2.1,flight:false,ground:(x,z)=>ground(x,z)+1.7,limit:125,circles,rooms:[cab.room]},
  onEnter(){startMic();nextHint=tNow+2.5;toast('Dalen sover. Stemmen din vekker den.',4.5);},
  onLeave(){stopMic();},
  onStart(){startMic();if(AU.ctx){auReady=true;}},
  onTap(){if(!mic&&!micAsk&&!w.fake&&!micTried){startMic();return;}fakeQ.push({type:'clap',strength:.6});},
  get ear(){return ear;},
  fake:null,headObjects:[emS],
  onDone(){ /* finale: nordlyskrone, alle lys og en melodi fra himmelen */
    aurSurge(2);let i=0;const iv=setInterval(()=>{lightNext();if(++i>40)clearInterval(iv);},120);
    setTimeout(()=>skySing([294,330,392,440,392,494,587]),1200);setTimeout(()=>X.toast('🌌 Hele dalen synger. Takk for at du vekket den',6),5200);},
  debug:{SND,owl,korn,wolves,WOLF,sfx:{owl:()=>owlCall(),howl:()=>howl(CAB.x,CAB.z),ice:()=>{iceT=0;iceTick(0);},bark:()=>playS('foxbark',0,1.25,.3,0,1,.6)},fakePhrase:(notes,low)=>fakeQ.push({type:'phrase',notes,low:!!low,dur:notes.length*.4}),simon,fakeClick:()=>fakeQ.push({type:'click',strength:.9}),herd,get husky(){return husky;},holo,lightItems,lightNext,houses,foxes,gtrees,aur,H,ground,LAKE,CAB,pulse,plantTree,spawnMush,paintLife,lifeAt,lifeTex,lifeD,tMat,U,mush,mU,get S(){return S;}},
  update(t,dt){
    tNow=t;U.uTime.value=t;sky.position.copy(rig.position);
    // ---- lytt ----
    if(w.fake){S=Object.assign({},zero,w.fake,{events:fakeQ.splice(0)});S.silent=(w._fs=(S.low+S.high+S.blow>.05?0:(w._fs||0)+dt));}
    else if(mic&&ear){mic.an.getFloatTimeDomainData(mic.buf);
      let pk=0;for(let i=0;i<2048;i+=8){const a=Math.abs(mic.buf[i]);if(a>pk)pk=a;}AU.micLevel=pk;
      mic.zeroT=pk===0?mic.zeroT+dt:0;
      if(mic.zeroT>4&&!mic.warned){mic.warned=true;if(AU.ctx.state!=='running')AU.ctx.resume().catch(()=>{});X.say('Mikrofonen gir ingen lyd. Trykk på skjermen én gang.',8000);}
      if(mic.zeroT>12&&mic.warned!==2){mic.warned=2;const tr=mic.st.getAudioTracks()[0];X.say('Fortsatt stille fra mikrofonen ('+(tr?tr.readyState:'?')+', lyd: '+AU.ctx.state+'). Last siden på nytt.',10000);}
      S=ear.process(mic.buf,dt);if(fakeQ.length)S.events=S.events.concat(fakeQ.splice(0));}
    else if(micTried||noMicHW){S=gazeVoice(dt);} /* uten mikrofon: blikket synger */
    else{S=Object.assign({},zero,{events:fakeQ.splice(0),silent:(w._fs=(w._fs||0)+dt)});}
    earMeter(dt);simonTick();
    handleEvents(S.events,t);
    singCool-=dt;
    const voice=Math.max(S.low,S.high);
    warm+=dt*voice*.55;while(warm>=1){warm-=1;lightNext();}updLights(t);updHolo(t,dt,voice);updAnimals(t,dt,voice);

    // ---- nordlys ----
    if(S.high>.15){highRun+=dt;highAcc+=dt;}else highRun=Math.max(0,highRun-dt*2);
    const eT=.34+S.high*1.05+aur.cor*.25;aur.e+=(eT-aur.e)*Math.min(1,dt*(eT>aur.e?2.5:.25));
    aur.wave+=((S.high*1.2+U.uWind.value*.6)-aur.wave)*Math.min(1,dt*(S.high>aur.wave?2:.3));
    if(S.high>.15)aur.hue+=((S.pitch01-.25)*.75-aur.hue)*Math.min(1,dt*2);else aur.hue*=1-dt*.05;
    if(S.high>.3&&Math.random()<dt*1.5)aurSurge(.5+S.high*.6);
    aur.surge+=dt*.35;aur.surgeA*=1-dt*.4;
    aur.cor+=((highRun>3.5?1:0)-aur.cor)*Math.min(1,dt*(highRun>3.5?.6:.12));
    if(highAcc>1.5)discover('aurora');if(aur.cor>.6)discover('corona');
    // vokalfarge og plystring
    const singV=S.voiced&&voice>.12&&!(S.whistle>.3);
    const redT=singV?clamp((.4-S.bright)/.3,0,1):0,yelT=singV?clamp((S.bright-.55)/.3,0,1):0;
    AURX.uRed.value+=(redT-AURX.uRed.value)*Math.min(1,dt*(redT>AURX.uRed.value?1.2:.15));
    AURX.uYel.value+=(yelT-AURX.uYel.value)*Math.min(1,dt*(yelT>AURX.uYel.value?1.2:.15));
    AURX.uPink.value+=(S.whistle-AURX.uPink.value)*Math.min(1,dt*(S.whistle>AURX.uPink.value?1.5:.2));
    if(S.whistle>.3){aur.wave=Math.min(1.6,aur.wave+dt*1.2);if(Math.random()<dt*3)aurSurge(.6);}
    if(AURX.uPink.value>.6)discover('whistle');if(AURX.uRed.value>.6||AURX.uYel.value>.6)discover('vowel');
    const h0=.36+aur.hue*.35,c1=hueCol(h0,.85,.5),c2=hueCol(h0+.06+aur.hue*.3,.75,.42),c3=hueCol(.8+aur.hue*.25,.7,.42);
    if(korn){korn.DU.uCol.value.copy(c1);korn.DU.uCol2.value.copy(c3);}
    curtains.forEach((c,i)=>{c.u.uE.value=aur.e*c.gain*(1+.15*Math.sin(t*.4+c.ph));c.u.uWave.value=aur.wave;c.u.uC1.value.copy(c1);c.u.uC2.value.copy(c2);c.u.uC3.value.copy(c3);
      c.u.uSurge.value=((aur.surge+i*.13)%1.6)-.2;c.u.uSurgeA.value=aur.surgeA;});
    corU.uCor.value=aur.cor*.9;corU.uC1.value.copy(c1);corU.uC3.value.copy(c3);
    U.uAur.value.copy(c1);U.uE.value=aur.e;
    hemi.color.setRGB(.34,.42,.66).lerp(tmpC.copy(c1).multiplyScalar(.9),clamp(aur.e*.22,0,.45));hemi.intensity=(.4+aur.e*.1)*(1-.4*indoor);
    moonL.intensity=.95*(1-.6*indoor);

    // ---- vekst ----
    if(S.low>.18){
      lowAcc+=dt;
      if(!front||t-front.last>1.6||Math.hypot(front.x-rig.position.x,front.z-rig.position.z)>22){
        const g=gazeGround(rnd(4,7));const col=hueCol(.42+(S.pitch01-.2)*.5+rnd(-.03,.03),.85,.55);
        front={x:g.x,z:g.z,R:1,col,last:t,tree:null,n:0,ph:Math.random()};
        if(lifeAt(g.x,g.z)<.9||!gtrees.some(o=>Math.hypot(o.x-g.x,o.z-g.z)<5))front.tree=plantTree(g.x,g.z,col,0);
      }
      front.last=t;front.R=Math.min(26,front.R+dt*(1.4+4*S.low));paintLife(front.x,front.z,front.R);
      if(front.tree){front.tree.u.uGrow.value=Math.min(1,front.tree.u.uGrow.value+dt*(.1+.12*S.low));}
      if(Math.random()<dt*(2+5*S.low)){const a=rnd(0,TAU),d=front.R*rnd(.55,.95),x=front.x+Math.cos(a)*d,z=front.z+Math.sin(a)*d;
        if(Math.hypot(x-LAKE.x,z-LAKE.z)>LAKE.r+1&&Math.hypot(x-CAB.x,z-CAB.z)>6){const n=Math.random()<.35?3:1;for(let k=0;k<n;k++)spawnMush(x+rnd(-.6,.6),z+rnd(-.6,.6),tmpC.copy(front.col).offsetHSL(rnd(-.07,.07),0,rnd(-.1,.05)).clone(),rnd(.1,.24));}}
      if(front.R>12&&front.n<2&&Math.random()<dt*.5&&gtrees.length<16){const a=rnd(0,TAU),x=front.x+Math.cos(a)*front.R*.7,z=front.z+Math.sin(a)*front.R*.7;
        if(Math.hypot(x-LAKE.x,z-LAKE.z)>LAKE.r+2&&Math.hypot(x-CAB.x,z-CAB.z)>8){front.n++;const tr=plantTree(x,z,front.col,0);tr.auto=true;}}
      if(lowAcc>2)discover('grow');
      fireBoost=Math.min(.8,fireBoost+dt*2*S.low*indoor);
    }
    gtrees.forEach(o=>{if(o.auto&&o.u.uGrow.value<1)o.u.uGrow.value=Math.min(1,o.u.uGrow.value+dt*.05*(.3+S.low*3));
      o.u.uE.value+=((front&&o===front.tree?S.low*1.3:0)+voice*.5-o.u.uE.value)*Math.min(1,dt*4);});
    fireBoost*=1-dt*.4;
    flushTimer-=dt;if(flushTimer<0){flushTimer=.06;flushLife(.06);}
    mU.uMG.value+=((.9+voice*1.6)-mU.uMG.value)*Math.min(1,dt*2.5);
    updMush(t);

    // ---- vind ----
    if(S.blow>.3)blowAcc+=dt;if(blowAcc>1)discover('wind');
    U.uWind.value+=(S.blow-U.uWind.value)*Math.min(1,dt*(S.blow>U.uWind.value?3:.7));
    const wind=U.uWind.value;
    head.getWorldDirection(gz);gz.negate();gz.y=0;gz.normalize();
    const cx=rig.position.x,cz=rig.position.z,cy=rig.position.y;
    for(let i=0;i<SNN;i++){
      snP[i*3+1]-=snS[i]*dt*(1+wind*2);snP[i*3]+=(Math.sin(t*.5+i)*.3+gz.x*wind*9)*dt;snP[i*3+2]+=(gz.z*wind*9)*dt;
      if(snP[i*3+1]<-2)snP[i*3+1]+=20;
      for(const k of [0,2]){if(snP[i*3+k]>22)snP[i*3+k]-=44;if(snP[i*3+k]<-22)snP[i*3+k]+=44;}
    }
    snG.attributes.position.needsUpdate=true;snow.position.set(cx,cy-3,cz);snow.visible=!korn&&indoor<.5;
    if(korn){const K=korn.U;K.uC.value.set(cx,cy,cz);K.uF.value.copy(gz);K.uWind.value=wind;K.uSing.value=S.high*(1-indoor);K.uHum.value=S.low*(1-indoor);K.uPitch.value=S.pitch01;
      korn.points.visible=indoor<.5;korn.step(dt,t);}
    snow.material.size=.11+wind*.05;
    mists.forEach((m,i)=>{m.m.position.y=m.y0+Math.sin(t*.07+m.ph)*.4;m.m.rotation.y+=dt*.01*(i%2?1:-1);m.m.material.opacity=.42+.12*Math.sin(t*.1+m.ph)-wind*.25;});

    // ---- vetter ----
    const sing=S.high,hum=S.low,act=front&&front.tree&&t-front.last<2?front.tree:null;
    for(let i=0;i<WN;i++){
      const b=wbase[i];let tx,ty,tz;
      if(sing>.12){const a=b.ph+t*(.5+sing*.9)*(i%2?1:-1),r=2.2+b.k*2.5;tx=cx+Math.cos(a)*r;tz=cz+Math.sin(a)*r;ty=cy-.6+b.k*2.8*sing+Math.sin(t*1.3+b.ph)*.4;}
      else if(hum>.12&&act){const tp=act.tipW[i%act.tipW.length];tx=tp.x+Math.sin(t+b.ph)*.6;ty=tp.y*act.u.uGrow.value+(1-act.u.uGrow.value)*(act.mesh.position.y+1)+Math.cos(t*1.3+b.ph)*.4;tz=tp.z+Math.cos(t+b.ph)*.6;}
      else{const h=whome[i];tx=h.x+Math.sin(t*.3+b.ph)*1.2;ty=h.y+Math.sin(t*.5+b.ph*2)*.5-(S.silent>6?.5:0);tz=h.z+Math.cos(t*.27+b.ph)*1.2;}
      const k=sing>.12?2.2:1.1;
      wv[i*3]+=((tx-wisp.pos[i*3])*k+gz.x*wind*6)*dt;wv[i*3+1]+=(ty-wisp.pos[i*3+1])*k*dt;wv[i*3+2]+=((tz-wisp.pos[i*3+2])*k+gz.z*wind*6)*dt;
      const damp=Math.pow(.25,dt);for(let j=0;j<3;j++){wv[i*3+j]*=damp;wisp.pos[i*3+j]+=wv[i*3+j]*dt;}
      const glow=.35+sing*1.1+hum*.4+.25*Math.sin(t*2+b.ph);
      const hc=hueCol(.42+aur.hue*.6+b.k*.1,.75,.6);wisp.col[i*3]=hc.r*glow;wisp.col[i*3+1]=hc.g*glow;wisp.col[i*3+2]=hc.b*glow;
    }
    wisp.g.attributes.position.needsUpdate=true;wisp.g.attributes.aCol.needsUpdate=true;

    // ---- gnister ----
    for(let i=0;i<SPN;i++){if(spl[i]<=0)continue;spl[i]-=dt*.33;spv[i*3+1]+=dt*.8;for(let j=0;j<3;j++){spark.pos[i*3+j]+=spv[i*3+j]*dt;spv[i*3+j]*=1-dt*.5;}
      const f=Math.max(0,spl[i]);spark.size[i]=f*.22;if(spl[i]<=0)spark.pos[i*3+1]=-999;}
    spark.g.attributes.position.needsUpdate=true;spark.g.attributes.aSize.needsUpdate=true;spark.g.attributes.aCol.needsUpdate=true;

    // ---- rever ----
    const px=rig.position.x,pz=rig.position.z;
    foxes.forEach((f,fi)=>{
      const dx=px-f.x,dz=pz-f.z,dist=Math.hypot(dx,dz);let spd=0,anim='Survey',rate=1;
      f.timer-=dt;
      if(f.state!=='flee'&&S.loud>.75&&dist<12){f.state='flee';f.timer=6;f.tx=f.x-dx/dist*25;f.tz=f.z-dz/dist*25;}
      if(f.state==='roam'){
        if(f.timer<0||Math.hypot(f.tx-f.x,f.tz-f.z)<1){const a=rnd(0,TAU),d=rnd(22,40);f.tx=px+Math.cos(a)*d;f.tz=pz+Math.sin(a)*d;f.timer=rnd(5,10);f.pause=rnd(0,1)<.4?rnd(1,3):0;}
        if(f.pause>0){f.pause-=dt;}else{spd=1.05;anim='Walk';rate=.9;}
        if(S.silent>3.5+fi*1.5&&t-lastClap>8)f.state='approach';
      }else if(f.state==='approach'){
        const g=gazeGround(3.4+fi*1.3);const side=(fi%2?1:-1)*1.2;f.tx=g.x+gz.z*side;f.tz=g.z-gz.x*side;
        if(S.active){anim='Survey';f.pause=1.2;}
        else if(f.pause>0)f.pause-=dt;
        else{const dd=Math.hypot(f.tx-f.x,f.tz-f.z);if(dd>.6){spd=Math.min(1,.4+dd*.1);anim='Walk';rate=.75;}else{f.state='sit';}}
      }else if(f.state==='sit'){
        anim='Survey';rate=.8;if(dist<5)discover('fox');
        if(dist<1.6||dist>9){f.state='roam';f.timer=0;}
      }else if(f.state==='flee'){
        spd=6;anim='Run';rate=1.3;
        if(f.timer<0||Math.hypot(f.tx-f.x,f.tz-f.z)<1.5){f.state='roam';f.timer=0;}
        if(f.tail&&Math.random()<dt*40){f.tail.getWorldPosition(hp);emitSpark(hp,V3(rnd(-.6,.6),rnd(1.5,3.5),rnd(-.6,.6)),hueCol(.4+aur.hue+rnd(-.05,.08),.9,.6));aur.e+=dt*.25;}
      }
      if(spd>0){
        const want=Math.atan2(f.tx-f.x,f.tz-f.z);let d=want-f.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));f.yaw+=clamp(d,-dt*3,dt*3);
        let nx=f.x+Math.sin(f.yaw)*spd*dt,nz=f.z+Math.cos(f.yaw)*spd*dt;const r=Math.hypot(nx,nz);if(r>135){nx*=135/r;nz*=135/r;}
        f.stepAcc+=spd*dt;if(f.stepAcc>.32){f.stepAcc=0;f.side*=-1;footprint(f.x+Math.cos(f.yaw)*.07*f.side,f.z-Math.sin(f.yaw)*.07*f.side,f.yaw);}
        f.x=nx;f.z=nz;
      }else if(f.state==='sit'||f.state==='approach'){const want=Math.atan2(dx,dz);let d=want-f.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));f.yaw+=clamp(d,-dt*1.5,dt*1.5);}
      foxAnim(f,anim,dt,rate);f.mixer.update(dt*rate);
      f.o.position.set(f.x,ground(f.x,f.z),f.z);f.o.rotation.y=f.yaw;
      if(f.head&&dist<14&&f.state!=='flee'){f.o.updateMatrixWorld(true);let a=Math.atan2(dx,dz)-f.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));
        f.look=(f.look||0)+(clamp(a,-.9,.9)*.75-(f.look||0))*Math.min(1,dt*3);
        boneWorld(f.head,AY,f.look);
        if(S.high>.2)boneWorld(f.head,AR.set(Math.cos(f.yaw),0,-Math.sin(f.yaw)),-.45*S.high);
        if(S.low>.2)boneWorld(f.head,AR.set(Math.sin(f.yaw),0,Math.cos(f.yaw)),Math.sin(t*1.5)*.3*S.low);}
    });

    // ---- ugle ----
    owlLook-=dt;owlBlink-=dt;if(owlBlink<-3)owlBlink=rnd(.1,.2);
    const eyeOn=(S.silent>2||owlLook>0)&&t-lastClap>4;owlEyes.forEach(e=>{e.material.opacity+=((eyeOn&&owlBlink<0?(owlLook>0?1:.75):0)-e.material.opacity)*Math.min(1,dt*6);});
    owl.lookAt(px,owl.position.y,pz);

    // ---- hytta ----
    {const s=Math.sin(cab.yaw),co=Math.cos(cab.yaw),dx=px-cab.x,dz=pz-cab.z,lx=dx*co-dz*s,lz=dx*s+dz*co;
     const inside=Math.abs(lx)<kit.WD/2-.1&&Math.abs(lz)<kit.DP/2-.1;indoor+=((inside?1:0)-indoor)*Math.min(1,dt*4);
     cab.inn.visible=Math.hypot(dx,dz)<18;AU.indoor=indoor;X.setSlow(1-.5*indoor);
     cabLight.intensity=.75*indoor;cabFire.intensity=(.55+.25*Math.sin(t*13)+.15*Math.sin(t*23))*(1+fireBoost)*(.4+.6*indoor);
     cab.fireGlow.scale.setScalar(1.05*(1+fireBoost*.6)*(1+.08*Math.sin(t*11)));;cab.fireGlow.material.opacity=.55;winGlow.forEach(o=>o.visible=indoor<.3);
     cab.smoke.forEach(o=>{const f=(t*.16+o.ph)%1;o.s.position.set(cab.chim.x+f*1.4*(1+wind*3)+Math.sin(t+o.ph*9)*.2,cab.chim.y+f*5,cab.chim.z);o.s.scale.setScalar(.8+f*2.6);o.s.material.opacity=(1-f)*.3*Math.min(1,f*6);});
     porch.intensity=1.1+.08*Math.sin(t*7);}

    // ---- lysbølger ----
    // ---- skygge følger spilleren ----
    const sx=Math.round(px/.5)*.5,sz=Math.round(pz/.5)*.5;moonL.target.position.set(sx,ground(sx,sz),sz);moonL.position.copy(moonL.target.position).addScaledVector(MOONDIR,180);

    // ---- hint ----
    if(t>nextHint&&w.got<DISC.length){
      const left=DISC.filter(d=>!w.found.has(d.id));const d=left[hintI++%left.length];
      if(!(d.id==='fox'&&S.silent>2)){toast(d.hint,4);}nextHint=t+22;
    }
  }
};
let flushTimer=0;
w.found=new Set();
return w;
};
