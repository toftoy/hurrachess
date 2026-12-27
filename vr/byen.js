/* Byen: ekte steder i Bergen bygd fra åpne kartdata.
   Terreng: Kartverket DTM 1 m (CC BY 4.0). Bygninger, veier, vann og trær: Overture Maps / OpenStreetMap (ODbL). Bilveier og gangfelt: Statens vegvesen NVDB (NLOD).
   Bryggen-fasadene (assets/city/bryggen_fasader.jpg): «Bryggen panorama» av Petr Šmerkl, Wikimedia Commons, CC BY-SA 3.0, bearbeidet (CC BY-SA 3.0).
   Dataene er forhåndsbehandlet til assets/city/<navn>.json og <navn>_g.jpg (malt bakketekstur).
   Bygningene lages her: vegger med vinduer i shaderen (etasjer á 3 m), saltak, valmtak, pulttak eller flatt tak.
   Lastes av index.html og kalles som buildByen(X,'bryggen'|'hellen'). */
window.buildByen=function(X,name){
'use strict';
const {T,C,TAU,clamp,glowTex,rig,head,AU,toast,discover,starField,pxScale,toneEnv,noiseTick}=X;
const V3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
/* teksten hentes asynkront av index.html (cityPre) mens skjermen er svart; synkron XHR bare som reserve */
let txt=(window.__cityTxt||{})[name];
if(!txt){const xhr=new XMLHttpRequest();xhr.open('GET','assets/city/'+name+'.json',false);xhr.send();if(xhr.status!==200&&xhr.status!==0)throw new Error('HTTP '+xhr.status);txt=xhr.responseText;}
if(window.__cityTxt)delete window.__cityTxt[name];
const D=JSON.parse(txt);txt=null;
const half=D.half,G=D.G,step=D.step;
const raw=atob(D.terr),hbuf=new Int16Array(raw.length/2);for(let i=0;i<hbuf.length;i++)hbuf[i]=(raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8))<<16>>16;
const HG=new Float32Array(hbuf.length);for(let i=0;i<hbuf.length;i++)HG[i]=hbuf[i]/20;
function H(x,z){
  const fx=clamp((x+half)/step,0,G-1.001),fz=clamp((z+half)/step,0,G-1.001),ix=Math.floor(fx),iz=Math.floor(fz),ax=fx-ix,az=fz-iz,i=iz*G+ix;
  return (HG[i]*(1-ax)+HG[i+1]*ax)*(1-az)+(HG[i+G]*(1-ax)+HG[i+G+1]*ax)*az;
}
let far=null,sigPoles=[],sigLamps=null,sigGroup=[],traffic=null;const sigPhase=(t,g)=>{const p=(t+(g?8:0))%16;return p<7?2:p<8?1:0;};const busStops=[];const SEA=0,QS=new URLSearchParams(location.search); /* ?veier=0 ?relieff=0 ?brostein=0 for å finne hva som koster på telefonen */
/* kaia foran Bryggen (fra tools/city/frontrow.py): u=x·a, s=x·s', fronten er u=f(s). E = avstand ut til vannkanten, Y = kaihøyde */
const Q=D.quay?(()=>{const q=D.quay,ax=q.a[0],az=q.a[1],sx=-az,sz=ax,f=s=>(q.c[0]*s+q.c[1])*s+q.c[2];
  const sA=Math.floor(q.s0-14),N=Math.ceil(q.s1+14-sA)+1,E0=new Float32Array(N),Y0=new Float32Array(N),E=new Float32Array(N),Y=new Float32Array(N);
  const at=(s,d)=>{const u=f(s)-d;return [ax*u+sx*s,az*u+sz*s];};
  for(let i=0;i<N;i++){const s=sA+i;for(let d=1;d<90;d+=.25){const [x,z]=at(s,d);if(H(x,z)<.12){E0[i]=d;break;}}
    if(E0[i]){let m=0;for(let d=3;d<=7;d++){const [x,z]=at(s,E0[i]-d);m+=H(x,z)/5;}Y0[i]=m;}}
  for(let i=0;i<N;i++){let m=0,ok=E0[i]>0;for(let k=-3;k<=3;k++){const e=E0[Math.min(N-1,Math.max(0,i+k))];if(!e)ok=false;m=Math.max(m,e);}E[i]=ok?m:0;}
  for(let i=0;i<N;i++){let a=0,n=0,b=0,nb=0;for(let k=-5;k<=5;k++){const j=Math.min(N-1,Math.max(0,i+k));if(E[j]){a+=E[j];n++;b+=Y0[j];nb++;}}if(E[i])E[i]=a/n+.6;Y[i]=Math.max(.5,b/nb);}
  const lerp=(A,t)=>{const i=Math.floor(t),k=t-i;return A[i]*(1-k)+A[i+1]*k;};
  const deck=(x,z,m=0)=>{const s=x*sx+z*sz,t=s-sA;if(t<0||t>=N-1)return -99;const e=lerp(E,t);if(E[Math.floor(t)]===0||E[Math.floor(t)+1]===0)return -99;
    const d=f(s)-(x*ax+z*az);return d>e-11+m&&d<e?lerp(Y,t)+.06:-99;};
  return {ax,az,sx,sz,f,sA,N,E,Y,at,deck};})():null;
const ground=(x,z)=>Math.max(H(x,z),SEA+.15,Q?Q.deck(x,z):-99);

const scene=new T.Scene();
/* blåtime: lys horisont i vest, mørkere oppover */
const FOGC=new T.Color(.125,.155,.255);const FOGD=D.hz&&QS.get('fjell')!=='0'?.0011:.0019;scene.fog=new T.FogExp2(FOGC,FOGD);scene.background=FOGC;
const skyM=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{uR:{value:0}},
  vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform float uR;varying vec3 vD;void main(){float y=vD.y;vec3 hz=vec3(.15,.185,.3),lo=vec3(.2,.2,.31),zen=vec3(.04,.06,.145);
    float w=max(0.,dot(normalize(vD.xz+1e-4),normalize(vec2(-.8,.2))));
    vec3 c=mix(hz,zen,smoothstep(0.,.5,y));c=mix(c,lo+vec3(.3,.13,.0)*pow(w,4.),(1.-smoothstep(-.02,.22,y))*(.5+.5*pow(w,2.)));
    /* skydekke når det regner: grått, svakt lyst av byen nederst */c=mix(c,mix(vec3(.15,.16,.225),vec3(.06,.068,.1),smoothstep(-.02,.45,y)),uR*.85);
    gl_FragColor=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.,1.);}`}); /* målet er allerede sRGB: ingen gamma her (ga svart himmel før). Støyen hindrer striper */
const sky=new T.Mesh(new T.SphereGeometry(3000,32,16),skyM);scene.add(sky);
const stars=starField(900,2600,2);stars.material.opacity=.26;scene.add(stars);
scene.add(new T.HemisphereLight(C(0x7c8cb4),C(0x3a3630),.44));
const moon=new T.DirectionalLight(C(0xb8c8ec),.36);moon.position.set(-300,420,-200);scene.add(moon);
scene.add(new T.AmbientLight(C(0x404860),.2));

let terrM;
/* ---------- bakt lys: uAO = himmelsikt fra laserdata (tools/city/canopy.py), uLM = lyskart fra lykter og butikker (canvas, fylles nederst når alle lykter er kjent) ----------
   lit() legger dem inn i et Lambert-materiale: mørkt i smug, hjørner og under trær, og lampelys på bakke og vegger nær lyktene. */
const LMN=1024,lmC=document.createElement('canvas');lmC.width=lmC.height=LMN;const lmT=new T.CanvasTexture(lmC);lmT.flipY=false;lmT.generateMipmaps=false;lmT.minFilter=T.LinearFilter;
const aoT=new T.TextureLoader().load('assets/city/'+name+'_ao.jpg');aoT.flipY=false;aoT.generateMipmaps=false;aoT.minFilter=T.LinearFilter;
const LIT=QS.get('lys')!=='0',litU={uLM:{value:lmT},uAO:{value:aoT},uLH:{value:half},uLK:{value:LIT?1:0},uWet:{value:0},uRain:{value:0},uRT:{value:0}};let roadMask=null,regn=null;
function lit(sh,wall,road){Object.assign(sh.uniforms,litU);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vLP,vLN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvLP=position;vLN=normal;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uLM,uAO;uniform float uLH,uLK;varying vec3 vLP,vLN;uniform float uWet,uRain,uRT;vec2 lmUV(vec2 p){return (p+uLH)/(2.*uLH);}vec3 lamp(vec2 p){vec3 l=texture2D(uLM,lmUV(p)).rgb;return l/(1.+1.1*l.g);}')
    .replace('#include <aomap_fragment>',wall?`{vec2 n=normalize(vLN.xz+1e-5);float ao=texture2D(uAO,lmUV(vLP.xz+n*1.3)).r;ao=mix(ao*ao,1.,smoothstep(0.,1.,vWin.y/max(vWin.w,6.))*.75);
      float ev=(1.-smoothstep(0.,.55,vWin.w-vWin.y))*mod(floor(vB.y+.5),2.);ao*=1.-.45*ev; /* skygge under takskjegget på trehus */
      vec3 l1=lamp(vLP.xz+n*1.2),l2=lamp(vLP.xz+n*4.5);
      float dir=clamp(l2.g/(l1.g+.02),0.,1.4);reflectedLight.indirectDiffuse*=mix(1.,ao,uLK);reflectedLight.directDiffuse*=mix(1.,.45+.55*ao,uLK);
      totalEmissiveRadiance+=uLK*diffuseColor.rgb*max(l1,l2)*dir*(1.-.85*smoothstep(3.5,11.,vWin.y))*2.1;}`
    :`{float ao=texture2D(uAO,lmUV(vLP.xz)).r;ao*=ao;reflectedLight.indirectDiffuse*=mix(1.,ao,uLK);reflectedLight.directDiffuse*=mix(1.,.35+.65*ao,uLK);
      totalEmissiveRadiance+=uLK*diffuseColor.rgb*lamp(vLP.xz)*7.;
      /* vått: mørkere bakke; på vei og fortau himmelspeil med Fresnel, sølepytter og ringer fra dråpene */
      reflectedLight.indirectDiffuse*=1.-.34*uWet;reflectedLight.directDiffuse*=1.-.34*uWet;totalEmissiveRadiance*=1.-.3*uWet;
      ${road?`{float dv=length(vVD);vec3 V=vVD/max(dv,.01);float kd=floor(vR.w+.5),hard=(kd<1.5||(kd>6.5&&kd<8.5))?1.:(kd>2.5&&kd<3.5?.15:.4),F=.03+.97*pow(1.-clamp(-V.y,0.,1.),5.);
        float pud=smoothstep(.5,.72,.7*vn(vLP.xz*.42)+.3*vn(vLP.xz*1.7))*hard;vec3 lm=lamp(vLP.xz);
        vec3 rf=(vec3(.02,.028,.06)+lm*.10)*F*(.3+1.1*pud)*hard*ao;
        float nr=1.-smoothstep(4.,9.,dv);if(nr>0.&&uRain>.05){vec2 q=vLP.xz*3.2,c=floor(q);float a=rh(c),t=fract(uRT*(1.1+a)+a*7.),b=rh(c+floor(uRT*(1.1+a)+a*7.)+3.);vec2 o=fract(q)-.5-.3*(vec2(b,fract(b*17.))-.5);
          float d=length(o),rg=smoothstep(.045,.0,abs(d-t*.34))*(1.-t)*step(b,uRain*.75);rf+=nr*rg*(vec3(.012,.015,.025)+lm*.09)*(.4+pud)*hard;}
        totalEmissiveRadiance+=rf*uWet*uLK;reflectedLight.indirectDiffuse*=1.-.35*pud*uWet;}`:''}}`);}
/* ett stort mesh → ruter som deler de samme punktene, men har hver sin indeks og grensekule, så det som er bak deg ikke tegnes */
function tiles(geo,mat,n=6){if(QS.get('ruter')==='0'){const m=new T.Mesh(geo,mat);scene.add(m);return m;}
  const P=geo.attributes.position.array,ix=geo.index?geo.index.array:null,N=ix?ix.length:P.length/3,B=Array.from({length:n*n},()=>[]);
  for(let i=0;i<N;i+=3){const a=ix?ix[i]:i,b=ix?ix[i+1]:i+1,c=ix?ix[i+2]:i+2,q=v=>clamp(Math.floor(((P[a*3+v]+P[b*3+v]+P[c*3+v])/3+half)/(2*half)*n),0,n-1);B[q(2)*n+q(0)].push(a,b,c);}
  const grp=new T.Group(),lo=V3(),hi=V3(),v=V3();
  B.forEach(L=>{if(!L.length)return;const g=new T.BufferGeometry();for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);g.setIndex(L);
    lo.setScalar(1e9);hi.setScalar(-1e9);for(const k of L){v.fromArray(P,k*3);lo.min(v);hi.max(v);}g.boundingSphere=new T.Sphere(lo.clone().add(hi).multiplyScalar(.5),lo.distanceTo(hi)/2);grp.add(new T.Mesh(g,mat));});
  scene.add(grp);return grp;}
/* høyden i terrengets hjørnepunkter (sjø senket, bakken under kaidekket senket), og eksakt høyde på trekantene (samme diagonal som meshet) */
/* bilveier skjærer/fyller terrenget: hjørnepunkter innen bredde/2 + fortau + 1,15 rute fra en bilvei (så ingen trekant som berører veien eller fortauet heller inn over dem) får veiens høyde −.18 (nærmeste vei vinner) */
const RO=new Float32Array(G*G).fill(NaN),RD=new Float32Array(G*G).fill(1e9);
if(D.roads&&QS.get('veier')!=='0')D.roads.forEach(([kind,w,f,yy,br])=>{if(kind>1||br||!yy)return;const R=w/2+1.9+step*1.15;
  for(let i=0;i<f.length-2;i+=2){const ax=f[i]/10,az=f[i+1]/10,bx=f[i+2]/10,bz=f[i+3]/10,ya=yy[i/2]/100,yb=yy[i/2+1]/100,ex=bx-ax,ez=bz-az,l2=ex*ex+ez*ez||1;
    const i0=Math.max(0,Math.floor((Math.min(ax,bx)-R+half)/step)),i1=Math.min(G-1,Math.ceil((Math.max(ax,bx)+R+half)/step)),j0=Math.max(0,Math.floor((Math.min(az,bz)-R+half)/step)),j1=Math.min(G-1,Math.ceil((Math.max(az,bz)+R+half)/step));
    for(let j=j0;j<=j1;j++)for(let k=i0;k<=i1;k++){const x=-half+k*step,z=-half+j*step,t=Math.min(1,Math.max(0,((x-ax)*ex+(z-az)*ez)/l2)),d=Math.hypot(x-ax-ex*t,z-az-ez*t);
      const n=j*G+k,yv=ya+(yb-ya)*t-.18;if(d>=R)continue;
      /* nær veien (veibredde+fortau+.5 m): laveste vei vinner, så ingen vei får terreng opp gjennom seg; lenger ut: nærmeste vei */
      if(d<w/2+2.4){if(RD[n]>=0||yv<RO[n]){RD[n]=-1;RO[n]=yv;}}else if(RD[n]>=0&&d<RD[n]){RD[n]=d;RO[n]=yv;}}}});
function vtxH(x,z){let y=H(x,z);{const k=Math.round((x+half)/step),j=Math.round((z+half)/step);if(k>=0&&j>=0&&k<G&&j<G&&!isNaN(RO[j*G+k])&&y>=.12)y=RO[j*G+k];}if(y<.12)y=-.8;if(Q&&y>-.5){const dk=Q.deck(x,z);if(dk>-90)y=Math.min(y,dk-.3);}return y;}
function Ht(x,z){const fx=clamp((x+half)/step,0,G-1.001),fz=clamp((z+half)/step,0,G-1.001),ix=Math.floor(fx),iz=Math.floor(fz),ax=fx-ix,az=fz-iz;
  const X=-half+ix*step,Z=-half+iz*step,ha=vtxH(X,Z),hb=vtxH(X+step,Z),hc=vtxH(X,Z+step),hd=vtxH(X+step,Z+step);
  return ax+az<=1?ha+(hb-ha)*ax+(hc-ha)*az:hd+(hc-hd)*(1-ax)+(hb-hd)*(1-az);}
/* ---------- terreng med malt bakketekstur, og en kant som går ut i tåka ---------- */
{
  const gT=new T.TextureLoader().load('assets/city/'+name+'_g.jpg');gT.encoding=T.sRGBEncoding;gT.anisotropy=8;
  const EXT=1600,N=G+2,pos=new Float32Array(N*N*3),uv=new Float32Array(N*N*2);
  const cx=i=>i===0?-half-EXT:i===N-1?half+EXT:-half+(i-1)*step;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=cx(i),z=cx(j),k=j*N+i;
    let y=vtxH(x,z);if(i===0||j===0||i===N-1||j===N-1)y=y>1?y*.9+6:-.5;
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
  const m=new T.MeshLambertMaterial({map:gT});terrM=m;
  m.onBeforeCompile=sh=>{lit(sh);sh.uniforms.uDet={value:dT};sh.uniforms.uCob={value:name==='bryggen'&&QS.get('brostein')!=='0'?1:0};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;varying float vNy,vDd;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;vNy=objectNormal.y;vDd=length(mvPosition.xyz);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uDet;uniform float uCob;varying vec3 vWp;varying float vNy,vDd;')
      .replace('#include <map_fragment>',`#include <map_fragment>
      /* vannfarge i bakketeksturen over havnivå (strandkant, kaidekk) blir stein */
      {vec3 c=diffuseColor.rgb;if(c.b>c.r*1.8&&vWp.y>.05)diffuseColor.rgb=vec3(.12,.116,.108);}
      /* vintergress: demp sommergrønt mot gulbrunt */
      {vec3 c=diffuseColor.rgb;float gr=smoothstep(1.08,1.4,c.g/max(c.r,.004))*step(c.b,c.g);diffuseColor.rgb=mix(c,dot(c,vec3(.3,.6,.1))*vec3(1.12,1.02,.62),.62*gr);}
      {float dd=vDd; /* cameraPosition finnes ikke i Lambert (r128) */float k=1.-smoothstep(25.,90.,dd);
       float a=texture2D(uDet,vWp.xz/2.3).r,b=texture2D(uDet,vWp.xz/11.).r;
       diffuseColor.rgb*=mix(1.,.72+.56*a,.55*k)*mix(1.,.8+.4*b,.6)*.85;
       /* brostein nær kameraet der bakken er malt som stein (grå, lite metning, flat) */
       {vec3 dc=diffuseColor.rgb;float l=dot(dc,vec3(.333)),sat=max(dc.r,max(dc.g,dc.b))-min(dc.r,min(dc.g,dc.b));
        float pav=uCob*(1.-smoothstep(6.,15.,dd))*step(.05,l)*step(l,.3)*step(sat,.05)*smoothstep(.95,.99,vNy);
        vec2 q=mat2(.8,-.6,.6,.8)*vWp.xz*vec2(1./.17,1./.15);float row=floor(q.y);q.x+=fract(sin(row*91.7)*437.5);vec2 id=floor(q),f=fract(q)-.5;
        float tone=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5);vec2 g=abs(f)*vec2(1.+.12*tone,1.06-.1*tone);
        float e=pow(pow(g.x,3.)+pow(g.y,3.),1./3.),gap=smoothstep(.36,.47,e);
        diffuseColor.rgb*=mix(1.,(.75+.28*tone)*(1.-.38*gap)*(1.04-.3*e*e),pav);}
       /* bratte skråninger og kaikanter: mørk stein, svakt murt mønster nederst */
       float st=smoothstep(.95,.82,vNy);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.155,.15)*(.75+.5*a)*(.85+.15*step(.5,fract(vWp.y*2.5))),st*(1.-smoothstep(4.,9.,vWp.y)));}`);};
  tiles(g,m);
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
  vec3 sky=mix(vec3(.16,.19,.3),vec3(.04,.06,.145),smoothstep(0.,.5,r.y))+vec3(.2,.1,.03)*pow(w,4.)*(1.-smoothstep(0.,.2,r.y));
  vec3 c=mix(vec3(.02,.035,.06),sky,f);
  /* bylys som glitrer i krusningene */
  float gl=pow(max(0.,sin(p.x*9.+t*1.3+sin(p.y*3.))*sin(p.y*8.-t*1.1+sin(p.x*2.7))),14.);
  c+=vec3(1.,.7,.38)*gl*(.35+.65*f)*.9*(1.-smoothstep(20.,70.,dd));
  gl_FragColor=vec4(c,1.);
#include <fog_fragment>
}`});
const waterU=waterM.uniforms;
const sea=new T.Mesh(new T.PlaneGeometry(9000,9000).rotateX(-Math.PI/2),waterM);sea.position.y=SEA;scene.add(sea);
/* fjernterreng: fjellene rundt Bergen (DTM 50 m, polart fra byens kant til 14,5 km, se horizon.py).
   Vertex-shaderen trekker punkter lenger unna enn 1500 m inn mot kameraet langs synslinja, så vinkelen er den samme men alt får plass innenfor far-planet (3000 m).
   Inne i byens kvadrat og over sjøen forkastes fragmentene (byterrenget og sjøplanet tar over). Egen dis gjør at fjellene synes selv om byens tåke er tettere. */
if(D.hz&&QS.get('fjell')!=='0'){const Z=D.hz,NA=Z.na,NR=Z.nr,rw=atob(Z.h),hz=new Float32Array(NA*NR);
  for(let i=0;i<hz.length;i++)hz[i]=((rw.charCodeAt(i*2)|(rw.charCodeAt(i*2+1)<<8))<<16>>16)/10;
  const rr=k=>Z.r0*Math.pow(Z.r1/Z.r0,k/(NR-1)),pos=new Float32Array(NA*NR*3),idx=[];
  for(let a=0;a<NA;a++){const th=a/NA*TAU,c=Math.cos(th),sn=Math.sin(th);for(let k=0;k<NR;k++){const r=rr(k),o=(a*NR+k)*3;pos[o]=c*r;pos[o+1]=hz[a*NR+k];pos[o+2]=sn*r;}}
  for(let a=0;a<NA;a++){const b=(a+1)%NA;for(let k=0;k<NR-1;k++){const p0=a*NR+k,p1=b*NR+k;idx.push(p0,p1,p0+1,p1,p1+1,p0+1);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const n=g.attributes.normal.array;for(let i=0;i<n.length;i+=3)if(n[i+1]<0){n[i]*=-1;n[i+1]*=-1;n[i+2]*=-1;}
  const SQ=`vec3 squeeze(vec3 w){vec3 d=w-cameraPosition;float L=length(d);float L2=L<1500.?L:1500.+(L-1500.)*.09;return cameraPosition+d*(L2/max(L,1.));}`;
  const AIR=`float air(float L){float s=1.-exp(-pow(L*${FOGD},2.));float m=(1.-exp(-L/5200.))*.93;return mix(s,m,smoothstep(650.,1500.,L));}`;
  const fm=new T.ShaderMaterial({uniforms:{uF:{value:FOGC},uHalf:{value:half-1},uMoon:{value:moon.position.clone().normalize()}},fog:false,
    vertexShader:SQ+`varying vec3 vW,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(squeeze(w.xyz),1.);}`,
    fragmentShader:AIR+`uniform vec3 uF,uMoon;uniform float uHalf;varying vec3 vW,vN;
      float h2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
      void main(){if(max(abs(vW.x),abs(vW.z))<uHalf||vW.y<.6)discard;vec3 N=normalize(vN);
        float sn=smoothstep(330.,520.,vW.y+vn(vW.xz*.012)*90.-45.)*smoothstep(.45,.75,N.y);
        float rock=1.-smoothstep(.62,.82,N.y);
        vec3 c=mix(vec3(.065,.085,.125),vec3(.1,.105,.125),rock);c=mix(c,vec3(.42,.47,.62),sn);
        float l=.55+.45*max(dot(N,uMoon),0.);c*=l*(.85+.3*vn(vW.xz*.004));
        float L=length(vW-cameraPosition);vec3 hz=mix(uF,vec3(.13,.16,.27),smoothstep(900.,2500.,L));gl_FragColor=vec4(mix(c,hz,air(L)),1.);}`});
  const fm0=new T.Mesh(g,fm);fm0.frustumCulled=false;fm0.renderOrder=-1;scene.add(fm0);
  /* lys i liene: flest nær sjøen, færre oppover (ingen data for hus her, bare tetthet etter høyde) */
  let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647,lp=[],lc=[];
  const hAt=(a,k)=>hz[((a%NA+NA)%NA)*NR+Math.max(0,Math.min(NR-1,k))];
  for(let a=0;a<NA;a++)for(let k=1;k<NR-1;k++){const h=hAt(a,k);if(h<2||h>360)continue;const r=rr(k),ar=r*TAU/NA*(rr(k+1)-r);
    const want=ar*6e-4*Math.exp(-h/140)*Math.min(1,Math.pow(3500/r,1.6));let m=Math.floor(want+rnd());
    while(m-->0){const fa=a+rnd(),fk=k+rnd(),th=fa/NA*TAU,R=rr(fk),hh=(hAt(a,k)*(1-(fk-k))+hAt(a,k+1)*(fk-k));if(hh<2)continue;
      const x=Math.cos(th)*R,z=Math.sin(th)*R;if(Math.max(Math.abs(x),Math.abs(z))<half)continue;lp.push(x,hh+4,z);
      const q=rnd();lc.push(...(q<.55?[1,.62,.3]:q<.85?[1,.85,.62]:[.8,.88,1]).map(v=>v*(.6+.6*rnd())));}}
  const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(lp,3));lg.setAttribute('color',new T.Float32BufferAttribute(lc,3));
  const lm=new T.ShaderMaterial({uniforms:{uF:{value:FOGC},uPx:pxScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:SQ+AIR+`attribute vec3 color;uniform float uPx;varying vec3 vC;varying float vA;void main(){vec4 w=modelMatrix*vec4(position,1.);float L=length(w.xyz-cameraPosition);
      vA=1.-air(L)*.8;vC=color;gl_Position=projectionMatrix*viewMatrix*vec4(squeeze(w.xyz),1.);gl_PointSize=clamp(uPx*7./L,2.2,4.5)*uPx/500.;}`,
    fragmentShader:`varying vec3 vC;varying float vA;void main(){vec2 p=gl_PointCoord-.5;float d=1.-smoothstep(.15,.5,length(p));gl_FragColor=vec4(vC*vA*d*2.4,1.);}`});
  const lpts=new T.Points(lg,lm);lpts.frustumCulled=false;scene.add(lpts);far={mesh:fm0,lights:lpts,n:lp.length/3};
}

D.water.forEach(w=>{const pts=[];for(let i=0;i<w.r.length;i+=2)pts.push(new T.Vector2(w.r[i]/10,-w.r[i+1]/10));
  const g=new T.ShapeGeometry(new T.Shape(pts)).rotateX(-Math.PI/2);const m=new T.Mesh(g,waterM);m.position.y=w.y;scene.add(m);});

/* ---------- veier som geometri: skarpe bånd over den malte bakken. Bilveier har egen høyde fra DTM 1 m (glattet langs veien, build.py),
   og terrenget tilpasses dem (RO, se vtxH). Asfalt med kantstein og midtstripe, fortau, heller, grus, treplanker, gangfelt og broer
   (dekke, sider, rekkverk og søyler). Alt i ett mesh; mønstrene tegnes i shaderen ---------- */
if(D.roads&&QS.get('veier')!=='0'){
  const RP=[],RA=[],RN=[],RI=[],MAXL=step*.7;
  /* lag: høyere tall vinner i kryss (bilvei over fortau, gangfelt over bilvei) */
  const LIFT=[.11,.1,.07,.05,.075,.065,0,.125,.105,.2];
  const terrY=(x,z)=>Math.max(Ht(x,z),Q?Q.deck(x,z)-.03:-99,SEA+.1);
  function dense(pts,ys){const P=[],Y=[];for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/MAXL));
      for(let k=0;k<n;k++){const t=k/n;P.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);if(ys)Y.push(ys[i]+(ys[i+1]-ys[i])*t);}}
    P.push(pts[pts.length-1]);if(ys)Y.push(ys[ys.length-1]);return [P,ys?Y:null];}
  /* sideretning per punkt (snitt av naboretningene, forlenget med 1/cos, maks 2) */
  function sides(P){return P.map((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)];let dx=b[0]-a[0],dz=b[1]-a[1];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
      let m=1;if(i>0&&i<P.length-1){const ex=p[0]-a[0],ez=p[1]-a[1],el=Math.hypot(ex,ez)||1;m=Math.min(2,1/Math.max(.5,(ex*dx+ez*dz)/el));}return [-dz*m,dx*m,dx,dz];});}
  /* bilveiflater for høydetilpasning: et punkt som ligger inne på en viktigere vei (hovedvei > bilvei, bredere > smalere)
     får den veiens høyde, så sideveier og fortau følger hovedveien i kryss og ikke stikker opp i bakker */
  const CR=[],CG2=16,cgrid=new Map();
  D.roads.forEach(([kind,w,f,yy,br],id)=>{if(kind>1||!yy)return;const pri=(2-kind)*100+w;
    for(let i=0;i<f.length-2;i+=2){const sg={id,pri,w,ax:f[i]/10,az:f[i+1]/10,bx:f[i+2]/10,bz:f[i+3]/10,ya:yy[i/2]/100,yb:yy[i/2+1]/100},r=w/2+.5;
      for(let gx=Math.floor((Math.min(sg.ax,sg.bx)-r)/CG2);gx<=Math.floor((Math.max(sg.ax,sg.bx)+r)/CG2);gx++)
        for(let gz=Math.floor((Math.min(sg.az,sg.bz)-r)/CG2);gz<=Math.floor((Math.max(sg.az,sg.bz)+r)/CG2);gz++){const k=gx+','+gz;(cgrid.get(k)||cgrid.set(k,[]).get(k)).push(sg);}}});
  function surfY(x,z,id,pri,y){const L=cgrid.get(Math.floor(x/CG2)+','+Math.floor(z/CG2));if(!L)return y;let bp=-1,bi=1e9,out=y;
    for(const sg of L){if(sg.id===id||sg.pri<pri||(sg.pri===pri&&sg.id>id))continue;if(sg.pri<bp||(sg.pri===bp&&sg.id>bi))continue;
      const ex=sg.bx-sg.ax,ez=sg.bz-sg.az,t=Math.min(1,Math.max(0,((x-sg.ax)*ex+(z-sg.az)*ez)/(ex*ex+ez*ez||1)));
      if(Math.hypot(x-sg.ax-ex*t,z-sg.az-ez*t)>sg.w/2)continue;const yy=sg.ya+(sg.yb-sg.ya)*t;if(Math.abs(yy-y)>1.5)continue;bp=sg.pri;bi=sg.id;out=yy;}
    return out;}
  function ribbon(pts,ys,o0,o1,kind,w,snap){
    const [P,Y]=dense(pts,ys),S=sides(P),base=RP.length/3;let u=0;
    for(let i=0;i<P.length;i++){const p=P[i];if(i>0)u+=Math.hypot(p[0]-P[i-1][0],p[1]-P[i-1][1]);
      [o0,o1].forEach((o,k)=>{const x=p[0]+S[i][0]*o,z=p[1]+S[i][1]*o;let y=Y?Y[i]:terrY(x,z);if(snap)y=surfY(x,z,snap[0],snap[1],y);RP.push(x,y+LIFT[kind],z);RA.push(u,k,w,kind);RN.push(0,1,0);});
      if(i<P.length-1){const q=base+i*2;RI.push(q,q+1,q+2,q+1,q+3,q+2);}}
    return [P,Y,S];}
  function disc(c,y,r,kind,w,g=[0,0]){const base=RP.length/3;y+=LIFT[kind]-.002;
    RP.push(c[0],y,c[1]);RA.push(0,.5,w,kind);RN.push(0,1,0);
    for(let k=0;k<12;k++){const a=k/12*Math.PI*2,dx=Math.cos(a)*r,dz=Math.sin(a)*r;RP.push(c[0]+dx,y+g[0]*dx+g[1]*dz,c[1]+dz);RA.push(0,.5,w,kind);RN.push(0,1,0);RI.push(base,base+1+k,base+1+(k+1)%12);}}
  function quadR(a,b,c,d,kind){/* a,b,c,d mot klokka sett fra forsiden; normal fra kryssproduktet */
    const e1=V3().subVectors(b,a),e2=V3().subVectors(d,a),n=V3().crossVectors(e1,e2).normalize(),base=RP.length/3;
    [a,b,c,d].forEach(p=>{RP.push(p.x,p.y,p.z);RA.push(0,.5,1,kind);RN.push(n.x,n.y,n.z);});RI.push(base,base+1,base+2,base,base+2,base+3);}
  function boxR(c,X,Y,Z,kind){const P=(i,j,k)=>V3().copy(c).addScaledVector(X,i).addScaledVector(Y,j).addScaledVector(Z,k);
    quadR(P(-1,-1,1),P(1,-1,1),P(1,1,1),P(-1,1,1),kind);quadR(P(1,-1,-1),P(-1,-1,-1),P(-1,1,-1),P(1,1,-1),kind);
    quadR(P(1,-1,1),P(1,-1,-1),P(1,1,-1),P(1,1,1),kind);quadR(P(-1,-1,-1),P(-1,-1,1),P(-1,1,1),P(-1,1,-1),kind);quadR(P(-1,1,1),P(1,1,1),P(1,1,-1),P(-1,1,-1),kind);}
  /* bro: sider og underside av dekket, rekkverk (betong), søyler ned til bakken der det er luft under */
  function bridge(P,Y,S,w){const h=w>4?.9:.45,hw=w/2+.3;let lastP=-99,u=0;
    for(let i=0;i<P.length-1;i++){const A=P[i],B=P[i+1],ya=Y[i]+LIFT[0],yb=Y[i+1]+LIFT[0];u+=Math.hypot(B[0]-A[0],B[1]-A[1]);
      const L=(p,s,o,y)=>V3(p[0]+s[0]*o,y,p[1]+s[1]*o);
      [-1,1].forEach(sd=>{const o=sd*hw;
        const a=L(A,S[i],o,ya-h),b=L(B,S[i+1],o,yb-h),c=L(B,S[i+1],o,yb+.95),d=L(A,S[i],o,ya+.95);
        if(sd>0)quadR(a,b,c,d,6);else quadR(b,a,d,c,6);
        const o2=sd*(hw-.25),a2=L(A,S[i],o2,ya),b2=L(B,S[i+1],o2,yb),c2=L(B,S[i+1],o2,yb+.95),d2=L(A,S[i],o2,ya+.95);
        if(sd>0)quadR(b2,a2,d2,c2,6);else quadR(a2,b2,c2,d2,6);
        quadR(L(A,S[i],o2,ya+.95),L(B,S[i+1],o2,yb+.95),L(B,S[i+1],o,yb+.95),L(A,S[i],o,ya+.95),6);});
      quadR(L(B,S[i+1],hw,yb-h),L(A,S[i],hw,ya-h),L(A,S[i],-hw,ya-h),L(B,S[i+1],-hw,yb-h),6);
      if(u-lastP>18&&i>0){const g=Ht(A[0],A[1]);if(ya-h-g>2.5){lastP=u;const top=ya-h,hh=(top-g+1)/2;
        boxR(V3(A[0],top-hh,A[1]),V3(.45,0,0),V3(0,hh,0),V3(0,0,.45),6);}}}}
  /* veiender samles i noder; hver node får én skive som heller som veiene rundt (minste kvadrater), ikke en flat skive per vei */
  const nodes=new Map();
  D.roads.forEach(([kind,w,f,yy,br,div],id)=>{
    const pts=[];for(let i=0;i<f.length;i+=2)pts.push([f[i]/10,f[i+1]/10]);
    const car=kind<2,ys=(car||br)&&yy?yy.map(v=>v/100):null,pri=car?(2-kind)*100+w:-1;
    if(kind===4)w=Math.max(w,2.4);
    const k=br&&!car?6:kind; /* gangbruer i betong (heller ville blitt skåret bort av bilvei-masken under) */
    const [P,Y,S]=ribbon(pts,ys,-w/2,w/2,k,w,car&&!br?[id,pri]:null);
    if(br&&Y)bridge(P,Y,S,w);
    const sw=(kind===0||(kind===1&&w>=5))&&!br&&!div?1.9:0;
    /* fortau langs bilveier som er brede nok (ikke på broer eller i midtdeleren) */
    if(sw){ribbon(pts,ys,-w/2-sw,-w/2+.15,5,sw,[id,-1]);ribbon(pts,ys,w/2-.15,w/2+sw,5,sw,[id,-1]);}
    if(car&&ys)[0,1].forEach(e=>{const order=e?pts.map((_,i)=>pts.length-1-i):pts.map((_,i)=>i),c=pts[order[0]];let d=0,j=1;
      for(;j<order.length-1;j++){d+=Math.hypot(pts[order[j]][0]-pts[order[j-1]][0],pts[order[j]][1]-pts[order[j-1]][1]);if(d>=5)break;}
      j=Math.min(j,order.length-1);const q=pts[order[j]],key=Math.round(c[0]*2)+','+Math.round(c[1]*2);
      (nodes.get(key)||nodes.set(key,[]).get(key)).push({c,y:ys[order[0]],dx:q[0]-c[0],dz:q[1]-c[1],dy:ys[order[j]]-ys[order[0]],w,kind,sw});});
  });
  nodes.forEach(L=>{const c=L[0].c,y0=L.reduce((a,e)=>a+e.y,0)/L.length;let a=1,b=0,d=1,r1=0,r2=0;
    L.forEach(e=>{a+=e.dx*e.dx;b+=e.dx*e.dz;d+=e.dz*e.dz;r1+=e.dx*e.dy;r2+=e.dz*e.dy;});
    const det=a*d-b*b,g=[(d*r1-b*r2)/det,(a*r2-b*r1)/det],kind=Math.min(...L.map(e=>e.kind)),r=Math.max(...L.map(e=>e.w/2));
    disc(c,y0,r,kind,r*2,g);const sr=Math.max(...L.map(e=>e.sw?e.w/2+e.sw:0));if(sr)disc(c,y0,sr,5,1.9,g);});
  /* gangfelt: hvite striper over veien, 3 m dype */
  (D.crossings||[]).forEach(([x,z,y,a,w])=>{const dx=Math.cos(a),dz=Math.sin(a);ribbon([[x-dx*1.5,z-dz*1.5],[x+dx*1.5,z+dz*1.5]],[y,y],-w/2+.3,w/2-.3,7,w-.6);});
  /* busslommer (asfalt utenfor kjørebanen, smalner av i endene, stiplet kantlinje) og holdeplasser (hevet plattform med kantstein og taktil stripe) */
  function strip(p,fIn,fOut,s,kind){const n=p.length/3,P=[],base=RP.length/3;for(let i=0;i<n;i++)P.push([p[3*i],p[3*i+1]]);
    const S=sides(P);let L=0;for(let i=1;i<n;i++)L+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);let u=0;const E=[];
    for(let i=0;i<n;i++){if(i)u+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);const a=fIn(u,L),b=fOut(u,L),wd=Math.max(.01,b-a),o=s>0?[a,b]:[-b,-a],y=p[3*i+2]+LIFT[kind];
      o.forEach((oo,k)=>{RP.push(P[i][0]+S[i][0]*oo,y,P[i][1]+S[i][1]*oo);RA.push(u,s>0?k:1-k,wd,kind);RN.push(0,1,0);});
      E.push([P[i][0]+S[i][0]*s*a,P[i][1]+S[i][1]*s*a,y]);
      if(i<n-1){const q=base+i*2;RI.push(q,q+1,q+2,q+1,q+3,q+2);}}
    return {E,P,S,L};}
  (D.bays||[]).forEach(b=>{const tp=b.b?12:8,dep=(u,L)=>3.2*Math.max(0,Math.min(1,u/tp,(L-u)/tp));
    strip(b.p,()=>b.w/2-.25,(u,L)=>b.w/2+dep(u,L),b.s,8);
    strip(b.p,(u,L)=>b.w/2+dep(u,L)-.1,(u,L)=>b.w/2+dep(u,L)+1.9,b.s,5);});
  const stopSigns=[];
  (D.stops||[]).forEach(st=>{const r=strip(st.p,()=>st.w/2+st.bd,()=>st.w/2+st.bd+2.4,st.s,9);
    /* kantsteinsflate mot veien */
    for(let i=0;i<r.E.length-1;i++){const A=r.E[i],B=r.E[i+1],y0=A[2]-LIFT[9]+LIFT[5]-.06,y1=B[2]-LIFT[9]+LIFT[5]-.06;
      let a=V3(A[0],y0,A[1]),b=V3(B[0],y1,B[1]),c=V3(B[0],B[2],B[1]),d=V3(A[0],A[2],A[1]);
      const nx=-(B[1]-A[1]),nz=B[0]-A[0],S=r.S[i],tow=-(st.s)*(S[0]*nx+S[1]*nz);if(tow<0){[a,b]=[b,a];[c,d]=[d,c];}quadR(a,b,c,d,9);}
    const k=Math.min(r.E.length-1,Math.max(0,Math.round(r.E.length*.2))),S=r.S[k],o=st.s*(st.w/2+st.bd+.45);
    stopSigns.push({x:r.P[k][0]+S[0]*o,z:r.P[k][1]+S[1]*o,y:r.E[k][2],a:Math.atan2(S[3],S[2]),n:st.n,rt:st.rt,s:st.s});
    if(st.n)busStops.push([r.P[k][0],r.P[k][1],st.n]);});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(RP,3));g.setAttribute('aR',new T.Float32BufferAttribute(RA,4));
  g.setAttribute('normal',new T.Float32BufferAttribute(RN,3));g.setIndex(RI);
  /* bilvei-maske: fortau, heller og stier tegnes ikke der det er bilvei (ellers stikker de opp gjennom asfalten i kryss i bakker) */
  const MK=2048,mkc=document.createElement('canvas');mkc.width=mkc.height=MK;{const c=mkc.getContext('2d'),sc=MK/(2*half);c.fillStyle='#000';c.fillRect(0,0,MK,MK);
    c.strokeStyle='#fff';c.lineCap='round';c.lineJoin='round';
    D.roads.forEach(([kind,w,f,yy,br])=>{if(kind>1||br)return;c.lineWidth=Math.max(1,w-.8)*sc;c.beginPath();for(let i=0;i<f.length;i+=2){const x=(f[i]/10+half)*sc,y=(f[i+1]/10+half)*sc;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();});}
  const mkTex=new T.CanvasTexture(mkc);mkTex.flipY=false;mkTex.generateMipmaps=false;mkTex.minFilter=T.LinearFilter;
  const m=new T.MeshLambertMaterial({color:0xffffff});
  roadMask=mkTex;m.onBeforeCompile=sh=>{lit(sh,false,true);sh.uniforms.uMask={value:mkTex};sh.uniforms.uHalf={value:half};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aR;varying vec4 vR;varying float vDd;varying vec2 vXZ;varying vec3 vVD;')
      .replace('#include <project_vertex>','#include <project_vertex>\nvVD=position+transpose(mat3(viewMatrix))*viewMatrix[3].xyz;vR=aR;vDd=length(mvPosition.xyz);vXZ=position.xz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vVD;varying vec4 vR;varying float vDd;varying vec2 vXZ;uniform sampler2D uMask;uniform float uHalf;
float rh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
      {float u=vR.x,w=vR.z,k=floor(vR.w+.5),x=(vR.y-.5)*w,ax=abs(x);
       if((k>1.5&&k<3.5)||(k>4.5&&k<5.5)){if(texture2D(uMask,(vXZ+uHalf)/(2.*uHalf)).r>.5)discard;}
       float nf=1.-smoothstep(10.,40.,vDd),ln=1.-smoothstep(30.,110.,vDd);
       float g1=.5*vn(vec2(u,x)*7.)+.5*vn(vec2(u,x)*2.3+17.);
       vec2 sp=vec2(u,x)*.7,si=floor(sp),sf=fract(sp);sf=sf*sf*(3.-2.*sf);
       float g2=mix(mix(rh(si),rh(si+vec2(1,0)),sf.x),mix(rh(si+vec2(0,1)),rh(si+vec2(1,1)),sf.x),sf.y);
       vec3 c;
       if(k<1.5){ /* asfalt, kantstein, stiplet midtstripe på hovedveier */
         c=vec3(.042,.043,.047)*mix(1.,.9+.2*g1,nf)*(.92+.16*g2);
         if(w>5.4){c=mix(c,vec3(.5,.38,.08),step(ax,.06)*step(.6,fract(u/12.))*ln); /* gul midtlinje */
           c=mix(c,vec3(.45,.45,.43),step(abs(ax-(w*.5-.3)),.05)*step(.5,fract(u/3.))*ln);}} /* hvit stiplet kantlinje */
       else if(k<2.5){ /* heller 60x40 cm */
         vec2 q=vec2(u/.6,x/.4);vec2 f=abs(fract(q)-.5);float gap=step(.46,max(f.x,f.y));
         c=vec3(.15,.145,.14)*mix(1.,(.85+.3*rh(floor(q)))*(1.-.4*gap),nf);}
       else if(k<3.5){c=vec3(.16,.14,.11)*mix(1.,.75+.5*g1,nf);}
       else if(k<4.5){ /* treplanker på tvers */
         float pl=floor(u/.24),gap=step(.88,fract(u/.24));
         c=vec3(.11,.07,.04)*mix(1.,(.75+.5*rh(vec2(pl,0.)))*(1.-.6*gap),nf);}
       else if(k<5.5){ /* fortau: betongheller, kantstein mot veien */
         vec2 q=vec2(u/.5,x/.5);vec2 f=abs(fract(q)-.5);float gap=step(.47,max(f.x,f.y));
         c=vec3(.17,.165,.155)*mix(1.,(.9+.2*rh(floor(q)))*(1.-.3*gap),nf);c=mix(c,vec3(.21,.205,.195),step(w*.5-.15,ax));}
       else if(k<6.5){c=vec3(.2,.2,.21);}  /* betong (broer) */
       else if(k<7.5){ /* gangfelt: hvite striper på tvers */
         c=mix(vec3(.042,.043,.047),vec3(.5,.49,.45),step(.5,fract(x/1.))*ln);}
       else if(k<8.5){ /* busslomme: asfalt med stiplet kantlinje mot kjørebanen (vR.y=0 er innerkanten) */
         float xi=vR.y*w;c=vec3(.046,.047,.051)*mix(1.,.9+.2*g1,nf)*(.92+.16*g2);
         c=mix(c,vec3(.42,.41,.37),step(.27,xi)*step(xi,.42)*step(.5,fract(u/3.))*ln);}
       else{ /* holdeplass: lyse heller, granittkant og taktil stripe */
         float xi=vR.y*w;vec2 q=vec2(u/.4,xi/.4);vec2 f=abs(fract(q)-.5);float gap=step(.47,max(f.x,f.y));
         c=vec3(.2,.195,.185)*mix(1.,(.9+.2*rh(floor(q)))*(1.-.3*gap),nf);
         c=mix(c,vec3(.24,.235,.225),step(xi,.18));
         float tk=step(.45,xi)*step(xi,.95);c=mix(c,vec3(.3,.29,.27)*mix(1.,.8+.4*step(.5,fract(u/.05)),nf*(1.-smoothstep(4.,8.,vDd))),tk);}
       diffuseColor.rgb=c;}`);};
  tiles(g,m);
  /* lyskryss: stolpe på høyre side med lyshode; rødt, gult og grønt skifter i takt (16 s) */
  const sig=D.signals||[];
  /* to grupper per kryss: veier på tvers av hverandre har grønt etter tur (gruppe 0 grønt 0–7 s, gruppe 1 grønt 8–15 s av 16) */
  sigGroup=sig.map(()=>0);{const done=sig.map(()=>false);sig.forEach((a,i)=>{if(done[i])return;const a0=a[3];sig.forEach((b,j)=>{if(!done[j]&&Math.hypot(a[0]-b[0],a[1]-b[1])<45){done[j]=true;sigGroup[j]=Math.abs(Math.sin(b[3]-a0))>.707?1:0;}});});}
  if(sig.length){const pole=[],head=[];sig.forEach(([x,z,y,a,w],i)=>{const nx=-Math.sin(a),nz=Math.cos(a),o=w/2+.7;pole.push([x+nx*o,z+nz*o,y,a,sigGroup[i]]);});
    const mk=(geo,mat,dy,g)=>{const L=g==null?pole:pole.filter(p=>p[4]===g),m=new T.InstancedMesh(geo,mat,Math.max(1,L.length)),o=new T.Object3D();m.count=L.length;L.forEach((p,k)=>{o.position.set(p[0],p[2]+dy,p[1]);o.rotation.set(0,-p[3],0);o.updateMatrix();m.setMatrixAt(k,o.matrix);});scene.add(m);return m;};
    mk(new T.CylinderGeometry(.06,.07,3.3,8).translate(0,1.65,0),new T.MeshLambertMaterial({color:C(0x2a2d30)}),0);
    mk(new T.BoxGeometry(.34,1.0,.28),new T.MeshLambertMaterial({color:C(0x1a1c1e)}),2.9);
    sigPoles=pole;sigLamps=[0,1].map(g=>[[0xff2a1a,3.22],[0xffb020,2.9],[0x30ff70,2.58]].map(([c,dy])=>{const mat=new T.MeshBasicMaterial({color:C(c)});mat.userData.c=C(c);mk(new T.BoxGeometry(.2,.2,.32),mat,dy,g);return mat;}));}
  /* holdeplasskilt: stolpe med skilt (buss på blått og navnet), sanntidsskjerm der NVDB sier det finnes */
  if(stopSigns.length){const cv=document.createElement('canvas'),CW=256,CH=160,cols=8,rows=Math.ceil(stopSigns.length/cols);cv.width=CW*cols;cv.height=CH*rows;const x2=cv.getContext('2d');
    stopSigns.forEach((s,i)=>{const ox=(i%cols)*CW,oy=Math.floor(i/cols)*CH;
      x2.fillStyle='#1d4f9a';x2.fillRect(ox,oy,CW,CH);x2.fillStyle='#f4f4f0';x2.fillRect(ox+8,oy+8,CW-16,CH-16);
      x2.fillStyle='#1d4f9a';x2.fillRect(ox+16,oy+16,CW-32,92);
      /* buss-piktogram */
      x2.fillStyle='#fff';const bx=ox+CW/2-46,by=oy+30;x2.beginPath();x2.roundRect?x2.roundRect(bx,by,92,58,10):x2.rect(bx,by,92,58);x2.fill();
      x2.fillStyle='#1d4f9a';for(let w=0;w<3;w++)x2.fillRect(bx+8+w*27,by+8,22,20);x2.fillRect(bx+6,by+50,16,10);x2.fillRect(bx+70,by+50,16,10);
      x2.fillStyle='#16233a';let fs=34;x2.font='bold '+fs+'px sans-serif';while(x2.measureText(s.n).width>CW-30&&fs>14){fs-=2;x2.font='bold '+fs+'px sans-serif';}
      x2.textAlign='center';x2.textBaseline='middle';x2.fillText(s.n||'Holdeplass',ox+CW/2,oy+132);});
    const tex=new T.CanvasTexture(cv);tex.anisotropy=4;
    const P=[],N=[],U=[],I=[];stopSigns.forEach((s,i)=>{const u0=(i%cols)/cols,u1=u0+1/cols,v1=1-Math.floor(i/cols)/rows,v0=v1-1/rows;
      const ca=Math.cos(s.a),sa=Math.sin(s.a),W=.7,H=.44,y0=s.y+2.05;
      [1,-1].forEach(f=>{const b=P.length/3,nx=ca*f,nz=sa*f,px=s.x+nx*.025,pz=s.z+nz*.025,ex=nz*W/2,ez=-nx*W/2;
        /* skiltet står på tvers av veien (leses av bussen og folk langs fortauet), med trykk på begge sider */
        P.push(px-ex,y0,pz-ez, px+ex,y0,pz+ez, px+ex,y0+H,pz+ez, px-ex,y0+H,pz-ez);for(let k=0;k<4;k++)N.push(nx,0,nz);
        U.push(u0,v0,u1,v0,u1,v1,u0,v1);I.push(b,b+1,b+2,b,b+2,b+3);});});
    const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(P,3));sg.setAttribute('normal',new T.Float32BufferAttribute(N,3));sg.setAttribute('uv',new T.Float32BufferAttribute(U,2));sg.setIndex(I);
    scene.add(new T.Mesh(sg,new T.MeshLambertMaterial({map:tex,emissive:C(0xffffff),emissiveMap:tex,emissiveIntensity:.28})));
    const pole=new T.InstancedMesh(new T.CylinderGeometry(.035,.04,2.55,6).translate(0,1.27,0),new T.MeshLambertMaterial({color:C(0x8a8f94)}),stopSigns.length),o=new T.Object3D();
    stopSigns.forEach((s,i)=>{o.position.set(s.x,s.y-.1,s.z);o.updateMatrix();pole.setMatrixAt(i,o.matrix);});scene.add(pole);
    const rts=stopSigns.filter(s=>s.rt);if(rts.length){const c2=document.createElement('canvas');c2.width=256;c2.height=64;const y2=c2.getContext('2d');y2.fillStyle='#050505';y2.fillRect(0,0,256,64);
      y2.fillStyle='#ffa21a';y2.font='bold 30px monospace';y2.textBaseline='middle';y2.fillText('20  2 min',12,33);
      const rm=new T.InstancedMesh(new T.BoxGeometry(.06,.16,.6),[0,1,2,3,4,5].map(f=>f<2?new T.MeshBasicMaterial({map:new T.CanvasTexture(c2),color:C(0xbbbbbb)}):new T.MeshLambertMaterial({color:C(0x222426)})),rts.length);
      rts.forEach((s,i)=>{o.position.set(s.x,s.y+1.62,s.z);o.rotation.set(0,-s.a,0);o.updateMatrix();rm.setMatrixAt(i,o.matrix);});scene.add(rm);}}
  /* leskur: glassvegger, tak, benk og lys under taket */
  const SH=D.shelters||[];
  if(SH.length){const o=new T.Object3D(),n=SH.length;
    const metal=new T.MeshLambertMaterial({color:C(0x30353a)}),glass=new T.MeshBasicMaterial({color:C(0x9cc3d6),transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide});
    const im=(geo,mat,cnt)=>{const m=new T.InstancedMesh(geo,mat,cnt);scene.add(m);return m;};
    const posts=im(new T.BoxGeometry(.07,2.7,.07),metal,n*4),roof=im(new T.BoxGeometry(1,.1,1),metal,n),bench=im(new T.BoxGeometry(1,.06,.38),new T.MeshLambertMaterial({color:C(0x5b4632)}),n),
      back=im(new T.PlaneGeometry(1,1),glass,n),side=im(new T.PlaneGeometry(1,1),glass,n),ad=im(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:C(0x71848f),side:T.DoubleSide}),n),
      light=im(new T.PlaneGeometry(1,1).rotateX(Math.PI/2),new T.MeshBasicMaterial({color:C(0xfff0c8)}),n);
    SH.forEach(([x,z,ang,L,Dp,fx,fz],i)=>{let ux=Math.cos(ang),uz=Math.sin(ang),vx=-uz,vz=ux;if(vx*fx+vz*fz<0){vx=-vx;vz=-vz;}
      const y=Math.max(Ht(x,z),SEA+.1),rot=Math.atan2(-uz,ux),put=(m,k,lx,ly,lz,sx,sy,sz,ry=0)=>{o.position.set(x+ux*lx+vx*lz,y+ly,z+uz*lx+vz*lz);o.rotation.set(0,rot+ry,0);o.scale.set(sx,sy,sz);o.updateMatrix();m.setMatrixAt(k,o.matrix);};
      [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b],k)=>put(posts,i*4+k,a*L/2,1.0,b*Dp/2,1,1,1));
      put(roof,i,0,2.36,0,L+.3,1,Dp+.35);put(bench,i,0,.46,-Dp/2+.3,L*.6,1,1);
      put(back,i,0,1.2,-Dp/2,L,2.0,1);put(side,i,-L/2,1.2,-Dp/2+Dp*.35,Dp*.7,2.0,1,Math.PI/2);put(ad,i,L/2,1.2,-Dp/2+Dp*.35,Dp*.7,1.75,1,Math.PI/2);
      put(light,i,0,2.3,0,L*.8,1,Dp*.5);D.lamps.push([x,z,2.35]);});}
}

/* biler og busser (trafikk.js); ?trafikk=0 slår av */
if(window.makeTraffic&&D.roads&&QS.get('veier')!=='0'&&QS.get('trafikk')!=='0')traffic=makeTraffic(X,{scene,roads:D.roads,signals:D.signals,sigGroup,phase:sigPhase,stops:D.stops,glowTex,nCars:Math.min(Math.max(Math.round(+QS.get('biler')||36),0),120),nBus:5});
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
function wallQuad(ax,az,bx,bz,y0,ya,yb,col,id,fl,u0,u1,len){
  WP.push(ax,y0,az, bx,y0,bz, bx,yb,bz, ax,ya,az);
  for(let k=0;k<4;k++){WC.push(col[0],col[1],col[2]);WB.push(id,fl);}
  WA.push(u0,0,len,ya-y0, u1,0,len,yb-y0, u1,yb-y0,len,yb-y0, u0,ya-y0,len,ya-y0);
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
/* pynt (vindskier, hjørnebord, heisebjelker, inngangstak): bokser og prismer i ett mesh med vertex-farger */
const TP=[],TC=[],TN=[];
function quadT(a,b,c,d,col){const e1=V3().subVectors(b,a),e2=V3().subVectors(d,a),n=V3().crossVectors(e2,e1).normalize();
  [a,b,c,a,c,d].forEach(p=>{TP.push(p.x,p.y,p.z);TN.push(n.x,n.y,n.z);TC.push(col[0],col[1],col[2]);});}
function boxT(c,X,Y,Z,col){/* c sentrum, X/Y/Z halve akser (vektorer) */
  const P=(i,j,k)=>V3().copy(c).addScaledVector(X,i).addScaledVector(Y,j).addScaledVector(Z,k);
  quadT(P(-1,-1,1),P(1,-1,1),P(1,1,1),P(-1,1,1),col);quadT(P(1,-1,-1),P(-1,-1,-1),P(-1,1,-1),P(1,1,-1),col);
  quadT(P(1,-1,1),P(1,-1,-1),P(1,1,-1),P(1,1,1),col);quadT(P(-1,-1,-1),P(-1,-1,1),P(-1,1,1),P(-1,1,-1),col);
  quadT(P(-1,1,1),P(1,1,1),P(1,1,-1),P(-1,1,-1),col);quadT(P(-1,-1,-1),P(1,-1,-1),P(1,-1,1),P(-1,-1,1),col);}
function beamT(a,b,w,t,side,col){/* bjelke fra a til b, w bredde langs side, t tykkelse */
  const c=V3().addVectors(a,b).multiplyScalar(.5),X=V3().subVectors(b,a).multiplyScalar(.5),S=side.clone().normalize().multiplyScalar(w/2),N=V3().crossVectors(X,S).normalize().multiplyScalar(t/2);
  boxT(c,X,S,N,col);}
const WHITE=[.9,.88,.83];let schoolB=null;
/* butikker (Overture places): bygget som inneholder punktet får butikkvinduer i første etasje (flagg 2) og skilt */
const BIGSHOP=/REMA|KIWI|COOP|EXTRA|MENY|BUNNPRIS|JOKER|SPAR/i;
const shopB=[];(D.shops||[]).slice().sort((a,b)=>BIGSHOP.test(b[2])-BIGSHOP.test(a[2])).forEach(([x,z,nm])=>{const B=D.b.find(B=>B.w>=2&&!(B.f&128)&&B.r.length&&inPoly(B.r[0],x,z));if(!B||B.shopN)return; /* ett skilt per bygg: kjedebutikken vinner */B.f|=2;B.shopN=nm;B.used=B.used||[];shopB.push({B,x,z,nm});});
/* boligblokker (flagg 256, balkongside +512) og murgårder (1024): vindusinndelingen ligger i vegg-shaderen, balkonger, innganger og lysslynger er geometri.
   En leilighet er A = len/round(len/7,2) m bred, annenhver er speilvendt, etasjehøyden er FH = (vegg−.45)/n. Samme formler i shaderen. */
const BP=[],BC=[],BN=[],DP=[],DC=[],SP=[],hs=k=>{const q=Math.sin(k*127.1+3.7)*43758.5453;return q-Math.floor(q);};
const RAILC=[[.62,.6,.56],[.36,.2,.14],[.2,.27,.36],[.5,.52,.54],[.46,.38,.22],[.22,.3,.24]];
function blockSide(a,b,B,bi,ei,nx,nz,bal){const len=Math.hypot(b[0]-a[0],b[1]-a[1]),wh=blockH(B),tx=(b[0]-a[0])/len,tz=(b[1]-a[1])/len,nM=Math.max(1,Math.floor(len/7.2+.5)),A=len/nM,nF=Math.max(1,Math.floor((wh-.45)/2.85+.3)),FH=(wh-.45)/nF;
  const at=(u,y,o)=>V3(a[0]+tx*u+nx*o,B.b+y,a[1]+tz*u+nz*o),q=(p0,p1,p2,p3,c)=>{const e=V3().subVectors(p1,p0),f=V3().subVectors(p3,p0),n=e.cross(f).normalize();[p0,p1,p2,p0,p2,p3].forEach(v=>{BP.push(v.x,v.y,v.z);BN.push(n.x,n.y,n.z);BC.push(c[0],c[1],c[2]);});};
  if(bal){const col=RAILC[Math.floor(hs(bi)*RAILC.length)],slab=[.42,.41,.39],sty=hs(bi+.5);
    for(let m=0;m<nM;m++)for(let f=1;f<nF;f++){let u0=.3,u1=Math.min(4.2,A-.4);if(m%2){[u0,u1]=[A-u1,A-u0];}u0+=m*A;u1+=m*A;const y=f*FH,D=1.45,R=1.02;
      const g=ground(a[0]+tx*(u0+u1)/2+nx*2,a[1]+tz*(u0+u1)/2+nz*2);if(B.b+y<g+1.6)continue;
      q(at(u0,y-.17,D),at(u1,y-.17,D),at(u1,y,D),at(u0,y,D),slab);q(at(u0,y-.17,0),at(u1,y-.17,0),at(u1,y-.17,D),at(u0,y-.17,D),slab);q(at(u0,y,D),at(u1,y,D),at(u1,y,0),at(u0,y,0),slab);
      const k=hs(bi*31+m*7+f*3.3),c=sty>.75?col.map(v=>v*(.8+.4*k)):col;
      q(at(u0,y+.06,D),at(u1,y+.06,D),at(u1,y+R,D),at(u0,y+R,D),c);q(at(u1,y+.06,D-.05),at(u0,y+.06,D-.05),at(u0,y+R,D-.05),at(u1,y+R,D-.05),c.map(v=>v*.8));
      q(at(u0,y-.17,0),at(u0,y-.17,D),at(u0,y+R,D),at(u0,y+R,0),c);q(at(u1,y-.17,D),at(u1,y-.17,0),at(u1,y+R,0),at(u1,y+R,D),c);
      if(k>.84){const w=u1-u0;for(let i=0;i<=11;i++){const t=i/11,v=at(u0+w*t,y+R+.02-.1*Math.sin(t*Math.PI*3)**2,D+.03);SP.push(v.x,v.y,v.z);}}}}
  else for(let m=1;m<nM||m===1;m+=2){const u=nM===1?len/2:m*A,g=ground(a[0]+tx*u+nx*1.2,a[1]+tz*u+nz*1.2),y=g-B.b;if(y>FH*2)continue;
      /* inngang: opplyst glassdør, karm og et lite tak */
      const w=.95;[[u-w,u-.04],[u+.04,u+w]].forEach(([c,d])=>{const Pq=[at(c,y+.1,.07),at(d,y+.1,.07),at(d,y+2.15,.07),at(c,y+2.15,.07)];[0,1,2,0,2,3].forEach(i=>{const v=Pq[i];DP.push(v.x,v.y,v.z);const l=i<2?.42:.8;DC.push(l,l*.8,l*.55);});});
      boxT(at(u,y+1.1,.03),V3(tx*1.1,0,tz*1.1),V3(0,1.15,0),V3(nx*.03,0,nz*.03),[.2,.2,.21]);
      boxT(at(u,y+2.5,.75),V3(tx*1.5,0,tz*1.5),V3(0,.08,0),V3(nx*.75,0,nz*.75),[.5,.49,.47]);if(nM===1)break;}
}
const blockH=B=>(B.e!=null?B.e:B.b+B.top*.55+B.w)-B.b+(B.t==='f'?.45:0);
const isBlock=B=>D.name==='hellen'&&B.w>=10.4&&B.W>=7&&B.L>=14&&!(B.f&(1|4|16|32|128))&&B.t!=='g'&&B.t!=='s';
/* fotofasader (Bryggen-fronten): rektangel + trekant per gavl, uv inn i atlaset (6x2 celler, veggen t<.62, gavlen over) */
const FP=[],FU=[],FN=[],FT=[],FS=[],TE=.62;
const shade=(c,k)=>[c[0]/255*k,c[1]/255*k,c[2]/255*k];
D.b.forEach((B,bi)=>{
  if(B.w+B.h>40&&B.W<4)return; /* master og piper */
  const rings=B.r.map((r,k)=>{const p=[];for(let i=0;i<r.length;i+=2)p.push([r[i]/10,r[i+1]/10]);
    /* fast omløpsretning (ytterring negativt areal i x,z, hull motsatt), ellers vender veggene innover */
    let a=0;for(let i=0;i<p.length;i++){const q=p[(i+1)%p.length];a+=p[i][0]*q[1]-q[0]*p[i][1];}
    if((k===0)!==(a<0))p.reverse();return p;});
  const ax=B.a[0],az=B.a[1],cx=B.c[0],cz=B.c[1];
  const toU=(x,z)=>(x-cx)*ax+(z-cz)*az,toV=(x,z)=>-(x-cx)*az+(z-cz)*ax;
  const Wd=B.W/2,Ld=B.L/2,rh=B.h,type=B.t;
  const eave=B.e!=null?B.e:B.b+B.top*.55+B.w;
  const roofY=(x,z)=>{const u=toU(x,z),v=toV(x,z);
    if(type==='g')return eave+rh*Math.max(0,1-Math.abs(v)/Wd);
    if(type==='h'){const dd=Math.max(0,Ld-Wd);return eave+rh*Math.max(0,Math.min((Wd-Math.abs(v))/Wd,(Ld-Math.abs(u))/Wd));}
    if(type==='s')return eave+rh*(v+Wd)/(2*Wd);
    return eave;};
  const fc=shade(B.fc,1),rc=shade(B.rc,B.f&4?.72:.95);
  const id=((bi*73)%973)/10,bryg=B.f&4,school=B.f&16,blk=isBlock(B),mur=!blk&&name==='bryggen'&&B.w>=7&&B.W>=7&&!(B.f&(1|4|16|32|128))&&(type!=='f'||hs(bi+.2)<.55);
  const wallTop=(x,z)=>roofY(x,z)+(type==='f'?.45:0); /* flate tak får brystning */
  /* vegger: sett inn punkter der gavlen knekker (v=0) */
  if(!(B.f&128))rings.forEach(ring=>{
    let pts=ring;
    if(type==='g'){const q=[];for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],va=toV(...a),vb=toV(...b);q.push(a);
      if((va>0&&vb<0)||(va<0&&vb>0)){const t=va/(va-vb);q.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}pts=q;}
    let u=0;
    for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.05)continue;
      const gab=bryg&&type==='g'&&Math.abs(((b[0]-a[0])*ax+(b[1]-a[1])*az)/len)<.4;
      if(gab)wallQuad(a[0],a[1],b[0],b[1],B.b,wallTop(...a),wallTop(...b),fc,id,B.f+8,toV(...a),toV(...b),B.W);
      else{let f=B.f;if(B.gm&&Math.hypot((a[0]+b[0])/2-B.gm[0],(a[1]+b[1])/2-B.gm[1])<.6)f+=64;
        if(mur)f+=1024;
        if(blk){f+=256;const nx=-(b[1]-a[1])/len,nz=(b[0]-a[0])/len,sun=nz*.75-nx*.66>.1;if(len>12.5){ /* balkonger mot sør og vest */if(sun)f+=512;blockSide(a,b,B,bi,i,nx,nz,sun);}}
        wallQuad(a[0],a[1],b[0],b[1],B.b,wallTop(...a),wallTop(...b),fc,id+i*.4,f,0,len,len);}}
  });
  /* carport: stolper og takkant, ingen vegger */
  if(B.f&128&&rings[0].length<=10){const r=rings[0];
    r.forEach((p,i)=>{const g=ground(p[0],p[1])-.1,q=r[(i+1)%r.length];
      const cx2=p[0]+(cx-p[0])*.06,cz2=p[1]+(cz-p[1])*.06;boxT(V3(cx2,(g+eave)/2,cz2),V3(.06,0,0),V3(0,(eave-g)/2,0),V3(0,0,.06),[.75,.73,.7]);
      quadT(V3(p[0],eave+.07,p[1]),V3(q[0],eave+.07,q[1]),V3(q[0],eave-.12,q[1]),V3(p[0],eave-.12,p[1]),[.8,.78,.74]);});}
  /* Bryggen-gård: vindskier, hjørnebord og heisebjelke med kappe på gavlen mot Vågen (u=-L/2) */
  if(bryg&&type==='g'){
    const A=V3(ax,0,az),Vv=V3(-az,0,ax),Y=V3(0,1,0),P=(u,v,y)=>V3(cx+u*ax-v*az,y,cz+u*az+v*ax);
    const top=eave+rh;
    const photo=B.fa!=null;
    if(photo){const u=-Ld-.05,col=B.fa%6,row=Math.floor(B.fa/6),uvA=(sx,t)=>[(col+.004+sx*.992)/6,1-(row+1-t)/2];
      const C=[[-Wd,B.b,0,0],[Wd,B.b,1,0],[Wd,eave,1,TE],[-Wd,eave,0,TE],[0,eave+rh,.5,1]];
      const sx=.992/6/B.W,sy=TE/2/Math.max(1,eave-B.b);
      [[0,1,2],[0,2,3],[3,2,4]].forEach(tr=>tr.forEach(k=>{const c=C[k],p=P(u,c[0],c[1]),q=uvA(c[2],c[3]);FP.push(p.x,p.y,p.z);FU.push(q[0],q[1]);FN.push(-ax,0,-az);FT.push(-az,0,ax);FS.push(sx,sy);}));
      /* takutstikk foran gavlen: takflate, mørk underside, endebord og hvite vindskier som stikker ut foran fotoet */
      const OV=.6,ue=-Ld-OV,vE=Wd+.2,yE=top-rh*vE/Wd,dn=-.17,SOF=[.1,.085,.07],rk=[rc[0]*.42,rc[1]*.42,rc[2]*.42];
      [-1,1].forEach(sd=>{
        const q=[P(-Ld+.05,0,top+.03),P(ue,0,top+.03),P(ue,sd*vE,yE+.03),P(-Ld+.05,sd*vE,yE+.03)];
        quadT(...q,rk);quadT(P(-Ld,0,top+dn),P(ue,0,top+dn),P(ue,sd*vE,yE+dn),P(-Ld,sd*vE,yE+dn),SOF);
        quadT(P(-Ld,sd*vE,yE+.03),P(ue,sd*vE,yE+.03),P(ue,sd*vE,yE+dn),P(-Ld,sd*vE,yE+dn),SOF);
        const e0=P(ue-.03,sd*(vE+.03),yE-.08),e1=P(ue-.03,0,top+.07),S=V3().subVectors(e1,e0).normalize();
        beamT(e0,e1,.36,.07,V3().crossVectors(S,A),WHITE);});
      /* sokkel av stein langs foten */
      boxT(P(-Ld-.09,0,B.b+.1),A.clone().multiplyScalar(.1),V3(0,.22,0),Vv.clone().multiplyScalar(Wd+.02),[.25,.245,.235]);}
    [-1,1].forEach(e=>{if(photo&&e<0)return;const u=e*(Ld+.06);
      [-1,1].forEach(sd=>{beamT(P(u,sd*(Wd+.18),eave-.15),P(u,0,top+.12),.32,.08,A,WHITE);
        beamT(P(u,sd*(Wd-.05),B.b+.4),P(u,sd*(Wd-.05),eave),.22,.1,Vv,WHITE);});});
    if(!photo){
    const u0=-Ld,yb=eave+rh*.42,bc=shade(B.fc,.7);
    beamT(P(u0,0,yb),P(u0-1.15,0,yb),.26,.26,Vv,[.32,.24,.18]);
    /* kappe: lite saltak over bjelken */
    const kh=.5,kw=.7,y1=yb+.12;
    [-1,1].forEach(sd=>{const a=P(u0+.05,sd*kw,y1),b=P(u0-1.35,sd*kw,y1),c=P(u0-1.35,0,y1+kh),d=P(u0+.05,0,y1+kh);
      if(sd>0)quadT(a,b,c,d,rc);else quadT(b,a,d,c,rc);});
    quadT(P(u0-1.35,-kw,y1),P(u0-1.35,kw,y1),P(u0-1.35,0,y1+kh),P(u0-1.35,0,y1+kh),WHITE);
    quadT(P(u0-1.33,kw,y1),P(u0-1.33,-kw,y1),P(u0+.05,-kw,y1),P(u0+.05,kw,y1),bc);
    }
  }
  if(school)schoolB=B;
  /* tak */
  const ext=rings[0];
  if(type==='f'||ext.length<3){
    const sh=new T.Shape(ext.map(p=>new T.Vector2(p[0],p[1])));
    let tris;try{tris=T.ShapeUtils.triangulateShape(ext.map(p=>new T.Vector2(p[0],p[1])),rings.slice(1).map(r=>r.map(p=>new T.Vector2(p[0],p[1]))));}catch(e){tris=[];}
    const all=ext.concat(...rings.slice(1));
    tris.forEach(t=>{const P=t.map(k=>all[k]);const cr=(P[1][0]-P[0][0])*(P[2][1]-P[0][1])-(P[1][1]-P[0][1])*(P[2][0]-P[0][0]);
      const o=cr>0?[0,2,1]:[0,1,2];o.forEach(k=>{RP.push(P[k][0],eave+.05,P[k][1]);RN.push(0,1,0);RC.push(rc[0]*.85,rc[1]*.85,rc[2]*.85);});
      if(B.f&128)[o[0],o[2],o[1]].forEach(k=>{RP.push(P[k][0],eave-.1,P[k][1]);RN.push(0,-1,0);RC.push(.2,.19,.18);});});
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
D.b.forEach(B=>{if(B.w<2||B.f&128)return;B.r.forEach(r=>{for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length;addSeg(r[i]/10,r[i+1]/10,r[j]/10,r[j+1]/10);}});});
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
  lit(sh,true);Object.assign(sh.uniforms,winU);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aW;attribute vec2 aB;varying vec4 vWin;varying vec2 vB;varying vec3 vVD;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvWin=aW;vB=aB;vVD=position+transpose(mat3(viewMatrix))*viewMatrix[3].xyz; /* fra kameraet til punktet (cameraPosition settes ikke for Lambert) */');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform float uLit,uTime;varying vec4 vWin;varying vec2 vB;
float hsh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
varying vec3 vVD;
/* rommet bak et opplyst vindu: strålen treffer bakvegg, sidevegg, tak eller gulv i en boks (gir ekte dybde i stereo) */
vec3 room(vec2 p,vec2 a,vec2 b,vec3 d,float s,float s2){
  d+=step(abs(d),vec3(1e-4))*2e-4;const float D=3.8;
  vec3 t=vec3(((d.x>0.?b.x:a.x)-p.x)/d.x,((d.y>0.?b.y:a.y)-p.y)/d.y,D/max(d.z,.02));
  float k=min(t.x,min(t.y,t.z));vec3 h=vec3(p,0.)+d*k;float mx=(a.x+b.x)*.5;
  vec3 pal=mix(vec3(.82,.76,.66),mix(vec3(.62,.7,.66),vec3(.78,.6,.5),step(.5,s2)),step(.45,s)*.8),c=pal;
  if(k==t.y)c=d.y>0.?vec3(.95,.93,.88):vec3(.42,.28,.17)*(.85+.15*step(.5,fract(h.x*3.)));
  else if(k==t.z){vec2 q=vec2(h.x-mx+(s-.5),h.y-a.y);
    c=mix(c,vec3(.2,.26,.34)+.4*vec3(s,s2,.3),step(abs(q.x),.42)*step(abs(q.y-1.62),.3)); /* bilde */
    c=mix(c,vec3(.3,.26,.24)*(.6+s2),step(abs(q.x+.2),.95)*step(q.y,.82));} /* sofa */
  float l=length(h-vec3(mx,b.y-.55,1.9));return c*(.28+1.05/(1.+.42*l*l));}`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
{
  float u=vWin.x,v=vWin.y,len=vWin.z,wh=vWin.w,fl=floor(vB.y+.5);
  float wood=mod(fl,2.),shop=mod(floor(fl/2.),2.),bryg=mod(floor(fl/4.),2.),gab=mod(floor(fl/8.),2.),school=mod(floor(fl/16.),2.);
  float ob=mod(floor(fl/32.),2.),gport=mod(floor(fl/64.),2.),blk=mod(floor(fl/256.),2.),bal=mod(floor(fl/512.),2.),mur=mod(floor(fl/1024.),2.);
  float curt=0.,stair=0.,seam=0.,dd=length(vVD),nearK=1.-smoothstep(45.,80.,dd);vec2 vU2=vec2(.5),ws=vec2(1.2,1.4),rA=vec2(0.),rB=vec2(1.),wn=vec2(.5);
  float id=floor(vB.x*10.+.5);
  vec3 base=diffuseColor.rgb,glass=vec3(.05,.07,.1),white=vec3(.9,.88,.83);
  float inWin=0.,frame=0.,mull=0.,door=0.,cell=0.,flr=0.,big=0.;
  if(gab>.5){
    /* Bryggen-gavl: loftsdører i midten, små sprossevinduer på hver side, butikkdør nede */
    float uc=abs(u),Wd=len*.5;flr=floor(v/2.8);float fv=v-flr*2.8;float okH=step(v,wh-.45);
    if(flr<.5){
      float dr=step(uc,.85)*step(.15,fv)*step(fv,2.3);door=dr;frame=step(uc,1.)*step(fv,2.45)*(1.-dr);
      float sw=step(1.5,uc)*step(uc,2.6)*step(.85,fv)*step(fv,2.15)*step(uc,Wd-.45);inWin=sw;
      frame=max(frame,step(1.38,uc)*step(uc,2.72)*step(.73,fv)*step(fv,2.27)*step(uc,Wd-.35)*(1.-sw));
      float wx=(uc-1.5)/1.1,wy=(fv-.85)/1.3;mull=sw*max(step(abs(wx-.5),.045),step(.86,abs(fract(wy*2.)*2.-1.)));
      cell=step(1.,uc);
    }else{
      float dr=step(uc,.55)*step(.3,fv)*step(fv,2.25)*okH;door=dr;frame=step(uc,.68)*step(.18,fv)*step(fv,2.37)*(1.-dr)*okH;
      float sw=step(1.25,uc)*step(uc,2.05)*step(.85,fv)*step(fv,2.05)*step(uc,Wd-.4)*okH;inWin=sw;
      frame=max(frame,step(1.13,uc)*step(uc,2.17)*step(.73,fv)*step(fv,2.17)*step(uc,Wd-.3)*(1.-sw)*okH);
      float wx=(uc-1.25)/.8,wy=(fv-.85)/1.2;mull=sw*max(step(abs(wx-.5),.06),step(.84,abs(fract(wy*3.)*2.-1.)));
      cell=1.+step(1.,uc)+step(0.,u)*2.;
    }
  }else if(blk>.5){
    /* boligblokk: leiligheter på ca. 7,2 m, annenhver speilvendt */
    float nM=max(1.,floor(len/7.2+.5)),A=len/nM,nF=max(1.,floor((wh-.45)/2.85+.3)),fh=(wh-.45)/nF;
    float m=floor(u/A),mo=mod(m,2.),fu=u-m*A;fu=mo>.5?A-fu:fu;float bv=v;
    float lng=step(12.5,len);
    float pu=mod(u,2.*A)-A;stair=lng*(1.-bal)*step(1.5,nM)*step(abs(pu),1.05)*step(A,u+1.1)*step(u,len-1.);
    if(stair>.5)bv=v+fh*.5;
    flr=floor(bv/fh);float fv=bv-flr*fh;float okv=step(fh*.3,v)*step(v,wh-.75);
    vec4 w=vec4(0.,0.,.85,2.25);
    if(stair>.5){w=vec4(-.8,.8,.7,2.3);fu=pu;cell=200.+floor(u/(2.*A));rA=vec2(-1.3,0.);rB=vec2(1.3,fh);}
    else if(lng<.5){float c=len*.5;fu=u-c;float two=step(8.5,len);fu=two>.5?abs(fu)-len*.22:fu;w=vec4(-.55,.55,.95,2.2);cell=step(0.,u-c);rA=vec2(-1.6,0.);rB=vec2(1.6,fh);}
    else if(bal>.5){if(fu<4.55){w=vec4(.7,3.75,.12,2.3);cell=m*3.;rA=vec2(.2,0.);rB=vec2(4.4,fh);}
      else{w=vec4(4.95,min(6.45,A-.35),.9,2.25);cell=m*3.+1.;rA=vec2(4.6,0.);rB=vec2(A,fh);}}
    else{if(fu<2.9){w=vec4(.75,2.35,.9,2.25);cell=m*3.;rA=vec2(.1,0.);rB=vec2(2.9,fh);}
      else if(fu<4.7){w=vec4(3.25,4.35,1.1,2.25);cell=m*3.+1.;rA=vec2(2.9,0.);rB=vec2(4.7,fh);}
      else{w=vec4(5.05,5.6,1.5,2.25);cell=m*3.+2.;rA=vec2(4.7,0.);rB=vec2(6.,fh);}}
    inWin=step(w.x,fu)*step(fu,w.y)*step(w.z,fv)*step(fv,w.w)*okv;
    frame=step(w.x-.09,fu)*step(fu,w.y+.09)*step(w.z-.09,fv)*step(fv,w.w+.09)*okv*(1.-inWin);
    wn=vec2((fu-w.x)/(w.y-w.x),(fv-w.z)/(w.w-w.z));
    ws=w.yw-w.xz;float W=w.y-w.x;mull=inWin*max(step(abs(fu-w.x-(bal>.5&&fu<4.55?.95:W*.5)),.035)*step(1.,W),step(fv-w.z,.04)+step(w.w-fv,.04)+step(fu-w.x,.04)+step(w.y-fu,.04));
    mull=min(mull,1.);rA.y=0.;
    /* elementskjøter og et tynt dekkeforkant-bånd per etasje */
    float ph=hsh(vec3(id,3.,7.));float e1=min(fract(v/fh),1.-fract(v/fh))*fh,e2=min(fract(u/A),1.-fract(u/A))*A;
    seam=nearK*step(.4,ph)*max(step(e1,.02),step(e2,.02))*.4+step(.75,ph)*step(e1,.11)*.22;
    seam+=lng*bal*step(fu,4.3)*smoothstep(fh-.75,fh-.1,mod(v,fh))*.35*step(fh*.5,v); /* skygge under balkongen over */
    vU2=vec2(fu,fv);
    if(shop>.5&&v<3.5&&len>5.){ /* dagligvare i første etasje: glassfasade med poster hver 1,8 m */
      float px=mod(u,1.8);inWin=step(.55,v)*step(v,3.05)*step(.3,u)*step(u,len-.3);frame=0.;stair=0.;seam=0.;big=inWin;cell=floor(u/1.8);flr=0.;mull=inWin*max(step(px,.07),step(abs(v-2.45),.035));}
  }else if(mur>.5){
    /* murgård: høye vinduer med losholt, lyse omramminger, gesimser og kvaderstein nede */
    float nF=max(1.,floor((wh-.3)/3.35+.35)),fh=(wh-.3)/nF,cw=2.35,nC=max(1.,floor(len/cw)),off=(len-nC*cw)*.5,lu=u-off;
    cell=floor(lu/cw);float fu=lu-cell*cw;flr=floor(v/fh);float fv=v-flr*fh,top=fh-.62;
    float ok=step(0.,lu)*step(lu,nC*cw)*step(v,wh-.5)*step(2.2,len)*step(.5,v);
    inWin=step(.62,fu)*step(fu,1.73)*step(.72,fv)*step(fv,top)*ok;frame=step(.47,fu)*step(fu,1.88)*step(.6,fv)*step(fv,top+.2)*ok*(1.-inWin);
    wn=vec2((fu-.62)/1.11,(fv-.72)/(top-.72));ws=vec2(1.11,top-.72);mull=inWin*max(step(abs(wn.x-.5),.035),max(step(abs(wn.y-.68),.022),max(step(.94,abs(wn.x*2.-1.)),step(.97,abs(wn.y*2.-1.)))));
    rA=vec2(0.);rB=vec2(cw,fh);vU2=vec2(fu,fv);
    float shopW=shop*step(v,fh-.4)*step(.5,v)*step(.2,fu)*step(fu,2.15)*ok;big=shopW;inWin=max(inWin,shopW);mull=mix(mull,max(step(abs(fu-1.17),.04),step(abs(v-2.5),.04)),shopW);frame*=1.-shop*step(v,fh);
    seam=-.35*(step(abs(v-fh),.13)+step(wh-.42,v))*step(1.5,nF); /* gesimser: lysere */
    seam+=nearK*.3*step(v,fh-.13)*max(step(.95,fract(v/.42)),step(.97,fract(u/.9+.5*floor(v/.42))))*(1.-frame);
  }else{
    float fh=school>.5?3.6:3.;
    float cw=school>.5?3.:2.7,nC=max(1.,floor(len/cw));
    float off=(len-nC*cw)*.5;float lu=u-off;
    cell=floor(lu/cw);float fu=lu-cell*cw;
    flr=floor(v/fh);float fv=v-flr*fh;
    float inside=step(0.,lu)*step(lu,nC*cw)*step(v,wh-.7)*step(2.2,len)*step(.5,v);
    float x0=school>.5?.25:.75,x1=school>.5?2.75:1.95,y0=school>.5?.95:.95,y1=school>.5?2.75:2.35;
    inWin=step(x0,fu)*step(fu,x1)*step(y0,fv)*step(fv,y1)*inside;
    frame=step(x0-.13,fu)*step(fu,x1+.13)*step(y0-.13,fv)*step(fv,y1+.13)*inside*(1.-inWin);
    float wx=(fu-x0)/(x1-x0),wy=(fv-y0)/(y1-y0);
    vU2=vec2(fu,fv);rA=vec2(0.);rB=vec2(cw,fh);wn=vec2(wx,wy);ws=vec2(x1-x0,y1-y0);
    if(school>.5)mull=inWin*max(step(.93,abs(fract(wx*3.)*2.-1.)),step(abs(wy-.72),.02));
    else mull=inWin*wood*max(step(abs(wx-.5),.035),step(.88,abs(fract(wy*3.)*2.-1.)));
    inWin*=1.-ob;frame*=1.-ob;mull*=1.-ob;
    if(gport>.5){ /* garasjeport(er): leddport med liggende felt, mørk karm */
      float nD=max(1.,floor(len/3.)),sw=len/nD,fd=u-floor(u/sw)*sw,dw=min(2.5,sw-.5),d0=(sw-dw)*.5;
      float inD=step(d0,fd)*step(fd,d0+dw)*step(v,2.1)*step(2.,len);
      float fr=step(d0-.1,fd)*step(fd,d0+dw+.1)*step(v,2.2)*step(2.,len)*(1.-inD);
      door=inD;frame=max(frame,fr);}
    float shopW=shop*step(v,3.)*step(.5,v)*step(.3,fu)*step(fu,2.4)*step(0.,lu)*step(lu,nC*cw)*step(2.2,len);
    big=shopW;inWin=max(inWin,shopW);mull=mix(mull,max(step(abs(fu-1.35),.04),step(abs(v-2.35),.04)),shopW);frame*=1.-shop*step(v,3.);
  }
  float r=hsh(vec3(id,flr,cell));
  float lit=step(r,mix(uLit*(1.-.55*school)+big*mix(.25,.6,blk),.92,stair));
  vec3 warm=mix(vec3(1.,.62,.3),vec3(1.,.8,.55),hsh(vec3(cell,id,flr+3.)));
  float h1=hsh(vec3(id+5.,flr,cell+2.)),h2=hsh(vec3(cell+9.,flr+1.,id));
  if(gab<.5&&stair<.5&&big<.5){
    /* gardiner i sidene, av og til trukket helt for; noen få kjølige pærer */
    float cs=h1>.86?.5:h1>.35?.1+.14*h2:0.,ed=min(wn.x,1.-wn.x);curt=step(ed,cs)*inWin*(1.-mull);
    warm=mix(warm,vec3(.86,.92,1.),step(.9,h2));}
  if(stair>.5)warm=vec3(.95,.95,.86);
  vec3 wall=base*(1.-wood*.18*step(.82,mix(fract(u/.22),fract(v/.19),bryg)));
  vec3 doorC=mix(base*.35,vec3(.16,.11,.08),.5);
  vec3 c=mix(wall,glass,inWin);
  c=mix(c,doorC*(1.-.25*step(.94,fract(u/.14))),door*(1.-gport));
  c=mix(c,vec3(.5,.5,.48)*(1.-.3*step(.9,fract(v/.52))),door*gport);
  c=mix(c,vec3(.12,.12,.12),frame*gport*(1.-door));
  vec3 frC=mix(white,vec3(.2,.34,.24),bryg*step(dot(base,vec3(.3,.59,.11)),.55));
  c=mix(c,frC,max(frame*max(wood,school),mull));
  c=mix(c,mix(vec3(.72,.71,.68),vec3(.13,.13,.14),step(.62,hsh(vec3(id,11.,2.)))),blk*max(frame,mull));
  c=mix(c,vec3(.72,.69,.62),mur*frame);c=mix(c,mix(vec3(.5,.47,.42),vec3(.45,.3,.27),step(.6,h2))*(.8+.2*sin(vU2.x*42.)),curt);
  c*=1.-seam*(1.-inWin)*(1.-frame);
  diffuseColor.rgb=c;
  {float em=.5+.35*hsh(vec3(id,cell,flr));vec3 L=vec3(em);
   if(gab<.5&&lit>.5&&inWin>.5&&dd<80.){vec3 d=vVD/max(dd,.01);vec2 n=normalize(vLN.xz+1e-5);vec3 q=vec3(dot(d.xz,vec2(n.y,-n.x)),d.y,max(-dot(d.xz,n),.02));if((blk>.5&&stair<.5)&&hsh(vec3(id,1.,1.))>=0.&&mod(floor(u/(len/max(1.,floor(len/7.2+.5)))),2.)>.5&&len>=12.5)q.x=-q.x;
     vec3 rm=room(vU2,rA,rB,q,h1,h2)*(.62+.4*em);L=mix(L,rm,nearK);}
   L=mix(L,vec3(em*.55)*(.8+.2*sin(vU2.x*42.)),curt);
   totalEmissiveRadiance+=inWin*(1.-mull)*lit*warm*L*(1.-.4*big);
   /* TV-lys i noen mørke vinduer */
   float tv=step(.93,h1)*(1.-lit)*inWin*(1.-mull)*(1.-big)*(1.-stair)*step(gab,.5);totalEmissiveRadiance+=tv*vec3(.1,.16,.3)*(.7+.3*sin(uTime*3.+id)*sin(uTime*7.3+cell));
   /* adventsstake: sju lys i en trekant nederst i vinduet */
   float ad=step(.88,h2)*step(gab,.5)*inWin*(1.-big)*(1.-stair)*(1.-school)*step(.9,ws.x)*(1.-smoothstep(25.,45.,dd));
   if(ad>.01){vec2 q=vec2((wn.x-.5)*ws.x,wn.y*ws.y)*1.25;float k=floor(q.x/.085+.5);vec2 o=vec2(q.x-k*.085,q.y-(.42-.055*abs(k)));float on=step(abs(k),3.);
     totalEmissiveRadiance+=ad*on*vec3(1.,.72,.36)*(1.3*smoothstep(.026,.012,length(o))+.35*smoothstep(.09,.0,length(o)));
     float arm=on*step(abs(o.x),.007)*step(o.y,0.)*step(.12,q.y)+step(abs(q.x),.27)*step(abs(q.y-.12),.012);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.55,.5),ad*min(1.,arm));totalEmissiveRadiance*=1.-.6*ad*min(1.,arm);}}
  /* Bryggen er flomlyst om kvelden: varmt lys nedenfra som tones ut oppover */
  totalEmissiveRadiance+=bryg*c*vec3(1.,.78,.52)*.55*(1.-smoothstep(0.,13.,v))*(1.-inWin)*mix(1.,smoothstep(.35,.8,texture2D(uAO,lmUV(vLP.xz+normalize(vLN.xz+1e-5)*2.5)).r),uLK); /* bare mot åpen plass, ikke i smugene */
  /* brystning på flate tak: lys beslagkant */
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.6,.6),step(wh-.12,v)*step(wh,1e4)*(1.-wood));
  /* sokkel og mørkere nede */
  diffuseColor.rgb*=mix(.75,1.,step(.45,v))*(.62+.38*smoothstep(0.,4.,v));
}`);
};
const walls=tiles(wallG,wallM);
if(BP.length){const g=new T.BufferGeometry();[['position',BP],['normal',BN],['color',BC]].forEach(([k,v])=>g.setAttribute(k,new T.Float32BufferAttribute(v,3)));tiles(g,new T.MeshLambertMaterial({vertexColors:true}));}
if(DP.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(DP,3));g.setAttribute('color',new T.Float32BufferAttribute(DC,3));scene.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true})));}
if(SP.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(SP,3));
  const m=new T.ShaderMaterial({uniforms:{uPx:pxScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'uniform float uPx;varying float vA;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float s=.13*uPx/-mv.z;vA=min(1.,s/1.6);vA*=vA;gl_PointSize=clamp(s,1.6,14.);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.74,.38)*vA*(smoothstep(.5,.1,d)*.5+smoothstep(.2,.08,d)),1.);}'});
  const q=new T.Points(g,m);q.frustumCulled=false;scene.add(q);}
/* ---------- kaia: dekk i samme materiale som bakken (skjuler den hakkete strandkanten), kaimur, kantstein, pullerter og lyktestolper ---------- */
if(Q){
  const {E,Y,N,sA,at}=Q,dp=[],du=[],di=[],uvOf=(x,z)=>[clamp((x+half)/(2*half),0,1),1-clamp((z+half)/(2*half),0,1)];
  const DARK=[.09,.085,.08],GRAN=[.25,.245,.235];
  for(let i=0;i<N;i++){const y=Y[i]+.06,e=E[i]||.01;const [ux,uz]=at(sA+i,e-12.5);[[e-11],[e]].forEach(([d])=>{const [x,z]=at(sA+i,d);dp.push(x,y,z);du.push(...uvOf(ux,uz));});
    if(i<N-1&&E[i]&&E[i+1]){const k=i*2;di.push(k,k+1,k+2,k+1,k+3,k+2);
      const P=(j,d,yy)=>{const [x,z]=at(sA+j,d);return V3(x,yy,z);},y1=Y[i+1]+.03;
      quadT(P(i,E[i],y),P(i+1,E[i+1],y1),P(i+1,E[i+1],-1.3),P(i,E[i],-1.3),DARK);
      quadT(P(i,E[i]-.38,y+.07),P(i+1,E[i+1]-.38,y1+.07),P(i+1,E[i+1]+.02,y1+.07),P(i,E[i]+.02,y+.07),GRAN);
      quadT(P(i,E[i]-.38,y),P(i+1,E[i+1]-.38,y1),P(i+1,E[i+1]-.38,y1+.07),P(i,E[i]-.38,y+.07),GRAN);
      quadT(P(i,E[i]+.02,y+.07),P(i+1,E[i+1]+.02,y1+.07),P(i+1,E[i+1]+.02,y),P(i,E[i]+.02,y),GRAN);
      const a=at(sA+i,E[i]-.15),b=at(sA+i+1,E[i+1]-.15);addSeg(a[0],a[1],b[0],b[1]);}}
  /* endene av dekket: en kort mur ned til vannet */
  for(let i=0;i<N;i++){if(!E[i])continue;const pe=i===0||!E[i-1],ne=i===N-1||!E[i+1];if(!pe&&!ne)continue;
    const P=d=>{const [x,z]=at(sA+i,d);return [x,z];},[x0,z0]=P(E[i]-11),[x1,z1]=P(E[i]);quadT(V3(x0,Y[i]+.03,z0),V3(x1,Y[i]+.03,z1),V3(x1,-1.3,z1),V3(x0,-1.3,z0),DARK);}
  const dg=new T.BufferGeometry();dg.setAttribute('position',new T.Float32BufferAttribute(dp,3));dg.setAttribute('uv',new T.Float32BufferAttribute(du,2));dg.setIndex(di);dg.computeVertexNormals();
  scene.add(new T.Mesh(dg,terrM));
  /* pullerter og lyktestolper (dreide profiler, instansiert) */
  const lathe=(pts,seg)=>new T.LatheGeometry(pts.map(([r,y])=>new T.Vector2(r,y)),seg);
  const iron=new T.MeshLambertMaterial({color:C(0x1d2124)});
  const bol=[],lam=[];
  for(let s=8;s<N-8;s+=15){const i=Math.round(s);if(E[i]){const [x,z]=at(sA+i,E[i]-1.2);lam.push([x,z,Y[i]+.03]);}}
  for(let s=4;s<N-4;s+=6.5){const i=Math.round(s);if(!E[i])continue;const [x,z]=at(sA+i,E[i]-.55);if(lam.some(l=>Math.hypot(l[0]-x,l[1]-z)<2))continue;bol.push([x,z,Y[i]+.1]);}
  const inst=(geo,mat,list,sc)=>{const m=new T.InstancedMesh(geo,mat,list.length),o=new T.Object3D();list.forEach((p,k)=>{o.position.set(p[0],p[2]+(sc||0),p[1]);o.rotation.y=Math.atan2(Q.ax,Q.az);o.updateMatrix();m.setMatrixAt(k,o.matrix);});scene.add(m);return m;};
  inst(lathe([[0,0],[.17,0],[.17,.07],[.13,.11],[.115,.42],[.15,.47],[.155,.53],[.1,.6],[.0,.63]],10),iron,bol);
  inst(lathe([[0,0],[.17,0],[.17,.35],[.12,.42],[.075,.6],[.06,3.2],[.08,3.26],[.05,3.32],[0,3.33]],8),iron,lam);
  inst(lathe([[0,0],[.1,0],[.19,.48],[.0,.48]],4),new T.MeshBasicMaterial({color:C(0xffd39a)}),lam,3.33);
  inst(lathe([[0,0],[.24,0],[.24,.05],[.05,.3],[.03,.42],[0,.44]],4),iron,lam,3.81);
  bol.concat(lam).forEach(p=>{const r=.2;addSeg(p[0]-r,p[1],p[0]+r,p[1]);addSeg(p[0],p[1]-r,p[0],p[1]+r);});
  lam.forEach(p=>D.lamps.push([p[0],p[1],3.6]));
}
const trimG=new T.BufferGeometry();trimG.setAttribute('position',new T.Float32BufferAttribute(TP,3));trimG.setAttribute('normal',new T.Float32BufferAttribute(TN,3));trimG.setAttribute('color',new T.Float32BufferAttribute(TC,3));
const trim=new T.Mesh(trimG,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));scene.add(trim);
if(FP.length){
  const fT=new T.TextureLoader().load('assets/city/'+name+'_fasader.jpg');fT.encoding=T.sRGBEncoding;fT.anisotropy=8;
  const fg=new T.BufferGeometry();fg.setAttribute('position',new T.Float32BufferAttribute(FP,3));fg.setAttribute('uv',new T.Float32BufferAttribute(FU,2));fg.setAttribute('normal',new T.Float32BufferAttribute(FN,3));
  fg.setAttribute('aT',new T.Float32BufferAttribute(FT,3));fg.setAttribute('aS',new T.Float32BufferAttribute(FS,2));
  /* relieff fra fotoet (tools/city/relief.py): R,G tangentnormal, B høyde. Parallakse (vinduene ligger 12 cm inne, ulikt for hvert øye),
     normal per piksel og flomlys nedenfra som treffer karmer og bordkanter. Dagslysfoto i blåtimen: dempet diffus + varmt emissivt flomlys. */
  const rT=new T.TextureLoader().load('assets/city/'+name+'_fasader_n.jpg');rT.anisotropy=8;
  const fm=new T.MeshPhongMaterial({map:fT,emissiveMap:fT,emissive:C(0xffc890),shininess:8,specular:C(0x0c0c0c)});
  const sw=c=>c.replace(/vUv/g,'pUv');
  if(QS.get('relieff')==='0')fm.emissive=C(0x5a4c38);else fm.onBeforeCompile=sh=>{sh.uniforms.uRel={value:rT};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aT;attribute vec2 aS;varying vec3 vVT,vTv;varying vec2 vS;varying float vY;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      {vec3 wP=(modelMatrix*vec4(transformed,1.)).xyz,Vw=cameraPosition-wP,Nw=cross(aT,vec3(0.,1.,0.));
       vVT=vec3(dot(Vw,aT),Vw.y,dot(Vw,Nw));vTv=(viewMatrix*vec4(aT,0.)).xyz;vS=aS;vY=uv.y;}`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uRel;varying vec3 vVT,vTv;varying vec2 vS;varying float vY;vec2 pUv;vec3 gNt;float gH;')
      .replace('#include <map_fragment>',`{vec3 v=normalize(vVT);vec2 off=v.xy/max(v.z,.3)*vS*.12;
        float h=texture2D(uRel,vUv).b;pUv=vUv-off*(1.-h);h=texture2D(uRel,pUv).b;pUv=vUv-off*(1.-h);
        vec3 r=texture2D(uRel,pUv).rgb;gH=r.b;gNt.xy=r.rg*2.-1.;gNt.z=sqrt(max(.05,1.-dot(gNt.xy,gNt.xy)));gNt=normalize(gNt);}
      `+sw(T.ShaderChunk.map_fragment))
      .replace('#include <normal_fragment_maps>',`{vec3 Tv=normalize(vTv);vec3 Bv=cross(normal,Tv);normal=normalize(Tv*gNt.x+Bv*gNt.y+normal*gNt.z);}`)
      .replace('#include <emissivemap_fragment>',sw(T.ShaderChunk.emissivemap_fragment)+`
      {float ao=mix(.45,1.,smoothstep(.15,.65,gH));float fl=clamp(dot(gNt,normalize(vec3(0.,-.5,.87))),0.,1.)/.87;
       totalEmissiveRadiance*=.46*(1.-smoothstep(.15,.95,fract(vY*2.)))*fl*fl*ao;diffuseColor.rgb*=.8*ao;}`);};
  scene.add(new T.Mesh(fg,fm));
}
/* Hellen skole: inngang med tak, opplyst glassdør og navneskilt på veggen som vender mot startpunktet */
function inPoly(r,x,z){let c=false;const n=r.length/2;for(let i=0,j=n-1;i<n;j=i++){const xi=r[i*2]/10,zi=r[i*2+1]/10,xj=r[j*2]/10,zj=r[j*2+1]/10;
  if(((zi>z)!==(zj>z))&&(x<(xj-xi)*(z-zi)/(zj-zi)+xi))c=!c;}return c;}
if(schoolB){
  const B=schoolB,r=B.r[0],n=r.length/2,cx=B.c[0],cz=B.c[1],S=D.start;let best=null,bs=-1e9;
  for(let i=0;i<n;i++){const j=(i+1)%n,ax=r[i*2]/10,az=r[i*2+1]/10,bx=r[j*2]/10,bz=r[j*2+1]/10,len=Math.hypot(bx-ax,bz-az);if(len<12)continue;
    const mx=(ax+bx)/2,mz=(az+bz)/2;let nx=(bz-az)/len,nz=-(bx-ax)/len;if(inPoly(r,mx+nx*.5,mz+nz*.5)){nx=-nx;nz=-nz;}
    const dx=S[0]-mx,dz=S[1]-mz,dl=Math.hypot(dx,dz),sc=(nx*dx+nz*dz)/dl*Math.pow(len,.3);if(sc>bs){bs=sc;best={mx,mz,nx,nz,tx:(bx-ax)/len,tz:(bz-az)/len};}}
  if(best){const {mx,mz,nx,nz,tx,tz}=best,g=H(mx,mz),N=V3(nx,0,nz),Tg=V3(tx,0,tz),P=(t,o,y)=>V3(mx+tx*t+nx*o,y,mz+tz*t+nz*o);
    const gB=new T.BufferGeometry();TP.length=TC.length=TN.length=0;
    boxT(P(0,1.0,g+3.05),Tg.clone().multiplyScalar(3.2),V3(0,.14,0),N.clone().multiplyScalar(1.05),[.72,.72,.7]);
    [-2.9,2.9].forEach(t=>boxT(P(t,1.85,g+1.5),Tg.clone().multiplyScalar(.09),V3(0,1.5,0),N.clone().multiplyScalar(.09),[.5,.5,.5]));
    gB.setAttribute('position',new T.Float32BufferAttribute(TP,3));gB.setAttribute('normal',new T.Float32BufferAttribute(TN,3));gB.setAttribute('color',new T.Float32BufferAttribute(TC,3));
    scene.add(new T.Mesh(gB,new T.MeshLambertMaterial({vertexColors:true})));
    /* glassdør: to fløyer som lyser varmt innenfra */
    const door=new T.Mesh(new T.PlaneGeometry(2.6,2.4),new T.MeshBasicMaterial({color:C(0xd9a060)}));door.position.copy(P(0,.04,g+1.2));door.lookAt(P(0,5,g+1.2));scene.add(door);
    const post=new T.Mesh(new T.PlaneGeometry(.12,2.4),new T.MeshBasicMaterial({color:C(0x333333)}));post.position.copy(P(0,.06,g+1.2));post.lookAt(P(0,5,g+1.2));scene.add(post);
    /* skilt */
    const cv=document.createElement('canvas');cv.width=1024;cv.height=160;const x=cv.getContext('2d');
    x.fillStyle='#f4f1ea';x.font='bold 112px Helvetica, Arial, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('HELLEN SKOLE',512,84);
    const tx2=new T.CanvasTexture(cv);tx2.encoding=T.sRGBEncoding;tx2.anisotropy=4;
    const sign=new T.Mesh(new T.PlaneGeometry(9,1.4),new T.MeshBasicMaterial({map:tx2,transparent:true,depthWrite:false,color:C(0xf0ece4)}));
    sign.position.copy(P(0,.08,g+3.75));sign.lookAt(P(0,5,g+3.75));scene.add(sign);
  }
}
/* butikkskilt (ett atlas, ett mesh) og opplyste dører på veggen nærmest butikkpunktet (Overture legger det ofte ved inngangen) */
if(shopB.length){
  const n=shopB.length,cv=document.createElement('canvas');cv.width=1024;cv.height=200*n;const x=cv.getContext('2d');
  const SP=[],SU=[],DP=[],DC=[];
  shopB.forEach(({B,x:px,z:pz,nm},k)=>{
    const r=B.r[0],m=r.length/2;let best=null,bd=1e9,bi=-1;
    for(let i=0;i<m;i++){const j=(i+1)%m,ax=r[i*2]/10,az=r[i*2+1]/10,bx=r[j*2]/10,bz=r[j*2+1]/10,len=Math.hypot(bx-ax,bz-az);if(len<6)continue;
      if(B.used.includes(i))continue;
      const t=clamp(((px-ax)*(bx-ax)+(pz-az)*(bz-az))/(len*len),0,1),qx=ax+(bx-ax)*t,qz=az+(bz-az)*t;let nx=(bz-az)/len,nz=-(bx-ax)/len;const mx=(ax+bx)/2,mz=(az+bz)/2;if(inPoly(r,mx+nx*.5,mz+nz*.5)){nx=-nx;nz=-nz;}
      /* foretrekk vegger der første etasje står fritt (bakken utenfor ikke høyere enn foten) */
      const dd=Math.hypot(px-qx,pz-qz)-Math.min(len,30)*.05+Math.max(0,H(mx+nx*3,mz+nz*3)-H(mx-nx*2,mz-nz*2))*4;
      if(dd<bd){bd=dd;bi=i;
        best={cx:mx,cz:mz,nx,nz,tx:(bx-ax)/len,tz:(bz-az)/len,len};}}
    if(!best)return;B.used.push(bi);shopB[k].wall=best;
    const {cx,cz,nx,nz,tx,tz,len}=best,g=Math.min(H(cx+nx*1.5,cz+nz*1.5),H(cx,cz))+.05;
    const big=BIGSHOP.test(nm),txt=nm.length>22?nm.slice(0,21)+'…':nm;
    /* skiltet: farget plate med hvit tekst */
    const y0=200*k;x.fillStyle=big?'#1f3f8f':'#2b2f38';x.fillRect(0,y0,1024,200);x.fillStyle=big?'#e8343a':'#8a7a5a';x.fillRect(0,y0+176,1024,24);
    x.fillStyle='#ffffff';x.textAlign='center';x.textBaseline='middle';let fs=120;x.font='bold '+fs+'px Helvetica, Arial, sans-serif';while(x.measureText(txt).width>960&&fs>30){fs-=4;x.font='bold '+fs+'px Helvetica, Arial, sans-serif';}x.fillText(txt,512,y0+90);
    const W=Math.min(len*.78,big?7:4.5),Hs=W/5.12,o=.12,y=g+3.25,P=(t,yy)=>[cx+tx*t+nx*o,yy,cz+tz*t+nz*o];
    const a1=P(-W/2,y-Hs/2),a2=P(W/2,y-Hs/2),a3=P(W/2,y+Hs/2),a4=P(-W/2,y+Hs/2),v0=1-(k+1)/n,v1=1-k/n;
    SP.push(...a1,...a2,...a3,...a1,...a3,...a4);SU.push(0,v0,1,v0,1,v1,0,v0,1,v1,0,v1);
    /* glassdør som lyser varmt innenfra, litt til siden for skiltets midte */
    const dw=big?2.4:1.4,dh=2.3,dt=0,Q=(t,yy)=>[cx+tx*(dt+t)+nx*.06,yy,cz+tz*(dt+t)+nz*.06];
    const d1=Q(-dw/2,g),d2=Q(dw/2,g),d3=Q(dw/2,g+dh),d4=Q(-dw/2,g+dh);DP.push(...d1,...d2,...d3,...d1,...d3,...d4);
    for(let i=0;i<6;i++)DC.push(.5,.41,.29); /* under bloom-terskelen, ellers blir døra en hvit flekk */
  });
  const tx3=new T.CanvasTexture(cv);tx3.encoding=T.sRGBEncoding;tx3.anisotropy=4;
  const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(SP,3));sg.setAttribute('uv',new T.Float32BufferAttribute(SU,2));
  scene.add(new T.Mesh(sg,new T.MeshBasicMaterial({map:tx3,side:T.DoubleSide,toneMapped:false})));
  const dg=new T.BufferGeometry();dg.setAttribute('position',new T.Float32BufferAttribute(DP,3));dg.setAttribute('color',new T.Float32BufferAttribute(DC,3));
  scene.add(new T.Mesh(dg,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
}
const roofG=new T.BufferGeometry();roofG.setAttribute('position',new T.Float32BufferAttribute(RP,3));roofG.setAttribute('normal',new T.Float32BufferAttribute(RN,3));roofG.setAttribute('color',new T.Float32BufferAttribute(RC,3));
const roofs=tiles(roofG,new T.MeshLambertMaterial({vertexColors:true}));

/* ---------- trær: målt i laserdata (x, z, høyde, krone), tegnet som bilder fra 8 retninger (assets/tex/trees.webp, tools/trees/bake.js) ----------
   Langt unna: ett kvadrat som snur seg mot deg. Nærmere enn ca. 26 m: fire faste plan i kryss, hvert med sitt eget bilde, så treet får dybde i brillene. */
let trees=null;
if(D.tr&&QS.get('traer')!=='0'){
  const rw=atob(D.tr),n=rw.length/8,u8=new Uint8Array(rw.length);for(let i=0;i<rw.length;i++)u8[i]=rw.charCodeAt(i);const A=new Int16Array(u8.buffer);
  const P=new Float32Array(n*4),K=new Float32Array(n*3),FR=[[320/220,.599],[320/310,.33],[320/310,.285],[320/310,.291]]; /* rutehøyde per trehøyde, kroneradius per høyde */
  for(let i=0;i<n;i++){const x=A[i*4]/10,z=A[i*4+1]/10,h=A[i*4+2]/10,w=A[i*4+3]/10,q=Math.abs(Math.sin(i*12.9898)*43758.5453)%1,kd=w<0?(q<.7?2:3):(h>9||q<.35?1:0);
    P[i*4]=x;P[i*4+1]=Ht(x,z)-.12;P[i*4+2]=z;P[i*4+3]=h*FR[kd][0];K[i*3]=kd;K[i*3+1]=q*TAU;K[i*3+2]=clamp(Math.abs(w)/2/(h*FR[kd][1]),.8,1.35);}
  const tT=new T.TextureLoader().load('assets/tex/trees.webp');tT.premultiplyAlpha=true;tT.anisotropy=4;
  const mk=near=>new T.ShaderMaterial({uniforms:Object.assign({uT:{value:tT},uF:{value:FOGC}},litU),defines:near?{NEAR:1}:{},alphaToCoverage:true,side:T.DoubleSide,
    vertexShader:`attribute vec4 iP;attribute vec3 iK;attribute float aK;uniform sampler2D uLM,uAO;uniform float uLH;
      varying vec4 vU;varying vec3 vA,vLi;varying float vM,vF,vH;
      void main(){vec2 d=cameraPosition.xz-iP.xz;float L=length(d);d/=max(L,.01);
        #ifdef NEAR
          float a=aK*.7853982+iK.y;vec2 nn=vec2(-sin(a),cos(a));if(dot(nn,d)<0.){a+=3.1415927;nn=-nn;}vF=smoothstep(.3,.8,dot(nn,d))*(1.-smoothstep(22.,28.,L));
        #else
          float a=atan(-d.x,d.y);vF=smoothstep(20.,25.,L);
        #endif
        vec2 r=vec2(cos(a),sin(a));float v=mod((a-iK.y)/.7853982,8.),v0=floor(v);vM=v-v0;
        #ifdef NEAR
          v0=mod(floor(v+.5),8.);vM=0.;
        #endif
        float w=iP.w*.8*iK.z;vec3 p=vec3(iP.x,iP.y+(uv.y-.01)*iP.w,iP.z);p.xz+=r*(uv.x-.5)*w;
        float ty=1.-(iK.x+1.-uv.y)/4.;vU=vec4((v0+uv.x)/8.,ty,(mod(v0+1.,8.)+uv.x)/8.,ty);
        vec2 q=(iP.xz+uLH)/(2.*uLH);float ao=texture2D(uAO,q).r;vA=mix(vec3(.05,.058,.085),vec3(.17,.2,.31),uv.y*.75+.25*ao);vLi=texture2D(uLM,q).rgb*3.2;vH=uv.y*iP.w;
        vec4 mv=viewMatrix*vec4(p,1.);float D=length(mv.xyz);vK_F=1.-exp(-${(FOGD*FOGD).toExponential(6)}*D*D);gl_Position=projectionMatrix*mv;}`.replace('varying float vM','varying float vK_F,vM'),
    fragmentShader:`uniform sampler2D uT;uniform vec3 uF;varying vec4 vU;varying vec3 vA,vLi;varying float vK_F,vM,vF,vH;
      void main(){vec4 t=texture2D(uT,vU.xy);
        #ifndef NEAR
          t=mix(t,texture2D(uT,vU.zw),smoothstep(.3,.7,vM));
        #endif
        float a=clamp(t.a*1.35,0.,1.)*vF;if(a<.1)discard;vec3 c=pow(t.rgb/max(t.a,.01),vec3(2.2));
        c*=vA*1.9+vLi*(1.-.9*smoothstep(3.,12.,vH));gl_FragColor=vec4(mix(pow(c,vec3(.4545)),uF,vK_F),a);}`});
  const quad=ks=>{const g=new T.InstancedBufferGeometry(),p=[],uv=[],k=[],ix=[];ks.forEach((q,i)=>{[[0,0],[1,0],[1,1],[0,1]].forEach(([u,v])=>{p.push(u,v,0);uv.push(u,v);k.push(q);});ix.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);});
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('aK',new T.Float32BufferAttribute(k,1));g.setIndex(ix);return g;};
  const fg=quad([0]);fg.setAttribute('iP',new T.InstancedBufferAttribute(P,4));fg.setAttribute('iK',new T.InstancedBufferAttribute(K,3));fg.instanceCount=n;
  const MX=96,ng=quad([0,1,2,3]),nP=new T.InstancedBufferAttribute(new Float32Array(MX*4),4),nK=new T.InstancedBufferAttribute(new Float32Array(MX*3),3);nP.usage=nK.usage=T.DynamicDrawUsage;ng.setAttribute('iP',nP);ng.setAttribute('iK',nK);ng.instanceCount=0;
  const fm=new T.Mesh(fg,mk(false)),nm=new T.Mesh(ng,mk(true));fm.frustumCulled=nm.frustumCulled=false;scene.add(fm,nm);
  let lx=1e9,lz=1e9;
  trees={n,far:fm,near:nm,update(p){if(Math.hypot(p.x-lx,p.z-lz)<2)return;lx=p.x;lz=p.z;let c=0;
    for(let i=0;i<n&&c<MX;i++){const dx=P[i*4]-lx,dz=P[i*4+2]-lz;if(dx*dx+dz*dz<900){for(let k=0;k<4;k++)nP.array[c*4+k]=P[i*4+k];for(let k=0;k<3;k++)nK.array[c*3+k]=K[i*3+k];c++;}}
    ng.instanceCount=c;nP.needsUpdate=nK.needsUpdate=true;}};
}

/* ---------- gangfeltskilt (516): blått kvadrat, hvit trekant, sort fotgjenger, på begge sider av veien ---------- */
if((D.crossings||[]).length){const cv=document.createElement('canvas');cv.width=cv.height=128;const x=cv.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,128,128);x.fillStyle='#1e5bc6';x.fillRect(5,5,118,118);
  x.fillStyle='#fff';x.beginPath();x.moveTo(64,14);x.lineTo(116,108);x.lineTo(12,108);x.closePath();x.fill();
  x.fillStyle='#111';x.beginPath();x.arc(66,44,7,0,TAU);x.fill();x.lineWidth=7;x.lineCap='round';x.strokeStyle='#111';
  x.beginPath();x.moveTo(64,54);x.lineTo(60,76);x.lineTo(48,98);x.moveTo(60,76);x.lineTo(72,98);x.moveTo(63,58);x.lineTo(50,70);x.moveTo(64,58);x.lineTo(78,68);x.stroke();
  x.fillStyle='#111';for(let i=0;i<4;i++)x.fillRect(30+i*18,100,10,5);
  const tx=new T.CanvasTexture(cv),cr=D.crossings,N=cr.length*2;
  const sg=new T.InstancedMesh(new T.PlaneGeometry(.62,.62),new T.MeshBasicMaterial({map:tx,side:T.DoubleSide,color:C(0x8c8c8c)}),N);
  const po=new T.InstancedMesh(new T.CylinderGeometry(.035,.035,1,5,1,true).translate(0,.5,0),new T.MeshLambertMaterial({color:C(0x8a8f94)}),N);
  const o=new T.Object3D(),sp=[];let i=0;
  cr.forEach(([cx,cz,cy,a,w])=>{const dx=Math.cos(a),dz=Math.sin(a);[-1,1].forEach(sd=>{const px=cx-dz*sd*(w/2+1.1),pz=cz+dx*sd*(w/2+1.1),g=ground(px,pz);if(sp.some(q=>Math.hypot(q[0]-px,q[1]-pz)<9))return;sp.push([px,pz]); /* ett skilt per hjørne */
    o.position.set(px,g,pz);o.rotation.set(0,Math.atan2(dx,dz),0);o.scale.set(1,2.55,1);o.updateMatrix();po.setMatrixAt(i,o.matrix);
    o.position.y=g+2.25;o.scale.set(1,1,1);o.updateMatrix();sg.setMatrixAt(i,o.matrix);i++;});});
  sg.count=po.count=i;scene.add(sg,po);}
/* ---------- gatelys: glød i lyktene og lyse flekker på bakken (én Points-sky + én mesh) ---------- */
{
  const n=D.lamps.length,p=new Float32Array(n*3),LED=D.name==='hellen',lc=LED?'235,242,255':'255,214,150',pc=LED?'215,228,255':'255,200,130';
  const lampY=l=>(l[4]===0?ground(l[0]-Math.cos(l[3])*1.3,l[1]-Math.sin(l[3])*1.3):ground(l[0],l[1]))+(l[2]||5.2);
  D.lamps.forEach((l,i)=>{p[i*3]=l[0];p[i*3+1]=lampY(l)-(l[4]===0?.12:0);p[i*3+2]=l[1];});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));
  const m=new T.ShaderMaterial({uniforms:{uTex:{value:glowTex(lc)},uPx:pxScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'uniform float uPx;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(.4*uPx/-mv.z,1.5,40.);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform sampler2D uTex;void main(){vec4 t=texture2D(uTex,gl_PointCoord);gl_FragColor=vec4(t.rgb*t.a*1.3,1.);}'});
  const pts=new T.Points(g,m);pts.frustumCulled=false;scene.add(pts);
  /* lyskartet: en myk flekk per lykt (jo høyere lykt, jo større), varmt lys foran butikkdørene */
  {const c=lmC.getContext('2d'),k=LMN/(2*half);c.fillStyle='#000';c.fillRect(0,0,LMN,LMN);c.globalCompositeOperation='lighter';
    const spot=(x,z,r,rgb,a)=>{const X=(x+half)*k,Y=(z+half)*k,R=r*k,g=c.createRadialGradient(X,Y,0,X,Y,R);
      for(let i=0;i<=8;i++){const t=i/8;g.addColorStop(t,`rgba(${rgb},${(a*(1-t)*(1-t)/(1+3*t*t)).toFixed(4)})`);}c.fillStyle=g;c.fillRect(X-R,Y-R,2*R,2*R);};
    D.lamps.forEach(l=>{const h=l[2]||5.2;spot(l[0],l[1],8+h*2.1,pc,.34+.03*h);});
    shopB.forEach(q=>spot(q.x,q.z,17,'255,190,120',.5));lmT.needsUpdate=true;}
  /* lyktestolper (NVDB og OSM): stolpe med arm mot veien og lyshode; parklykter uten arm; lys i vaier/på vegg har ingen stolpe */
  const PL=D.lamps.filter(l=>l.length>=5&&l[4]!==1);
  if(PL.length){const o=new T.Object3D(),metal=new T.MeshLambertMaterial({color:C(0x5d6266)}),na=PL.filter(l=>l[4]===0).length;
    const pole=new T.InstancedMesh(new T.CylinderGeometry(.055,.085,1,5,1,true).translate(0,.5,0),metal,PL.length),
      arm=new T.InstancedMesh(new T.BoxGeometry(1,.06,.06).translate(.5,0,0),metal,Math.max(1,na)),
      head=new T.InstancedMesh(new T.BoxGeometry(.55,.1,.22),new T.MeshBasicMaterial({color:C(0xffe4b8)}),PL.length);
    let ai=0;PL.forEach((l,i)=>{const a=l[3],A=l[4]===0?1.3:0,bx=l[0]-Math.cos(a)*A,bz=l[1]-Math.sin(a)*A,g=ground(bx,bz),h=l[2];
      o.rotation.set(0,0,0);o.position.set(bx,g-.1,bz);o.scale.set(1,h+.1-(A?0:.15),1);o.updateMatrix();pole.setMatrixAt(i,o.matrix);
      if(A){o.position.set(bx,g+h+.06,bz);o.rotation.set(0,-a,0);o.scale.set(A+.05,1,1);o.updateMatrix();arm.setMatrixAt(ai++,o.matrix);}
      o.position.set(l[0],g+h,l[1]);o.rotation.set(0,-a,0);if(A)o.scale.set(1,1,1);else o.scale.set(.45,2.6,1.5);o.updateMatrix();head.setMatrixAt(i,o.matrix);});
    arm.count=ai;scene.add(pole,arm,head);}
  /* rekkverk (NVDB): betongmur, New Jersey, stålskinne på stolper, stabbesteiner */
  if(D.rails&&D.rails.length){const P=[],N=[],Cc=[],I=[],posts=[],stones=[],CON=[.24,.24,.235],TOP=[.2,.2,.195],STL=[.4,.42,.44];
    const quad=(a,b,c,d,dir,col)=>{let e1=V3().subVectors(b,a),e2=V3().subVectors(d,a),n=V3().crossVectors(e1,e2);if(n.dot(dir)<0){[b,d]=[d,b];n.negate();}n.normalize();
      const s=P.length/3;[a,b,c,d].forEach(p=>{P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);Cc.push(...col);});I.push(s,s+1,s+2,s,s+2,s+3);};
    D.rails.forEach(([k,f])=>{const Q=[];for(let i=0;i<f.length;i+=2)Q.push([f[i]/10,f[i+1]/10]);
      const pts=[];for(let i=0;i<Q.length-1;i++){const a=Q[i],b=Q[i+1],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(k===2?2:4)));for(let j=0;j<n;j++)pts.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);}
      pts.push(Q[Q.length-1]);const Y=pts.map(p=>Ht(p[0],p[1]));let run=0;
      for(let i=0;i<pts.length-1;i++){const A=pts[i],B=pts[i+1],dx=B[0]-A[0],dz=B[1]-A[1],l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l,ya=Y[i],yb=Y[i+1];
        if(k<=1){const tb=k?.3:.12,tt=k?.1:.12,h=k?.82:.85;
          for(const sd of[-1,1])quad(V3(A[0]+nx*sd*tb,ya-1.2,A[1]+nz*sd*tb),V3(B[0]+nx*sd*tb,yb-1.2,B[1]+nz*sd*tb),V3(B[0]+nx*sd*tt,yb+h,B[1]+nz*sd*tt),V3(A[0]+nx*sd*tt,ya+h,A[1]+nz*sd*tt),V3(nx*sd,0,nz*sd),CON);
          quad(V3(A[0]-nx*tt,ya+h,A[1]-nz*tt),V3(B[0]-nx*tt,yb+h,B[1]-nz*tt),V3(B[0]+nx*tt,yb+h,B[1]+nz*tt),V3(A[0]+nx*tt,ya+h,A[1]+nz*tt),V3(0,1,0),TOP);}
        else if(k===2){for(const sd of[-1,1])quad(V3(A[0]+nx*sd*.03,ya+.5,A[1]+nz*sd*.03),V3(B[0]+nx*sd*.03,yb+.5,B[1]+nz*sd*.03),V3(B[0]+nx*sd*.03,yb+.8,B[1]+nz*sd*.03),V3(A[0]+nx*sd*.03,ya+.8,A[1]+nz*sd*.03),V3(nx*sd,0,nz*sd),STL);
          posts.push([A[0]-nx*.12,ya,A[1]-nz*.12]);}
        else{run+=l;if(run>=2.4||i===0){run=0;stones.push([A[0],ya,A[1]]);}}}
      if(k===2){const e=pts[pts.length-1];posts.push([e[0],Y[Y.length-1],e[1]]);}});
    if(I.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(Cc,3));g.setIndex(I);
      scene.add(new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true})));}
    const inst=(arr,geo,col)=>{if(!arr.length)return;const m=new T.InstancedMesh(geo,new T.MeshLambertMaterial({color:C(col)}),arr.length),o=new T.Object3D();arr.forEach((p,i)=>{o.position.set(p[0],p[1],p[2]);o.updateMatrix();m.setMatrixAt(i,o.matrix);});scene.add(m);};
    inst(posts,new T.BoxGeometry(.1,1.1,.1).translate(0,.4,0),0x555a5e);inst(stones,new T.BoxGeometry(.38,.75,.38).translate(0,.2,0),0x6a6762);}
}

/* ---------- regn og våte gater (regn.js) ---------- */
if(window.makeRegn&&roadMask){const HV=new Float32Array(G*G);for(let j=0;j<G;j++)for(let i=0;i<G;i++)HV[j*G+i]=vtxH(-half+i*step,-half+j*step);
  const L=[],lc=D.name==='hellen'?[.86,.93,1]:[1,.76,.45];
  D.lamps.forEach(l=>{const arm=l[4]===0,g=arm?ground(l[0]-Math.cos(l[3])*1.3,l[1]-Math.sin(l[3])*1.3):ground(l[0],l[1]);L.push([l[0],g+(l[2]||5.2),l[1],g,...lc,-1]);});
  shopB.forEach(q=>{const w=q.wall;if(w){const x=w.cx+w.nx*.3,z=w.cz+w.nz*.3,g=ground(x,z);L.push([x,g+1.6,z,g,.9,.62,.34,-1]);}});
  /* fasadelyset på Bryggen: varme butikkvinduer langs kaifronten */
  if(Q)for(let i=16;i<Q.N-16;i+=3.6){const [x,z]=Q.at(Q.sA+i,.4),g=ground(x,z),k=.8+.5*hs(i);L.push([x,g+2+1.4*hs(i+.3),z,g,k,k*.62,k*.33,-1]);}
  sigPoles.forEach(([x,z,y,a,g])=>[[1,.13,.08,3.22],[1,.6,.1,2.9],[.15,1,.42,2.58]].forEach((c,k)=>L.push([x,y+c[3],z,y,c[0],c[1],c[2],g*3+k])));
  regn=makeRegn(X,{scene,H:HV,G,step,half,lights:L,mask:roadMask,stone:name==='bryggen'?.3:0,far:name==='bryggen'?430:130,litU,skyU:skyM.uniforms,stars,traffic});}

/* ---------- stjerner og startpunkt fra dataene ---------- */
const orbs=D.orbs.map(o=>V3(o[0],ground(o[0],o[1])+1.5,o[1]));
const S0=D.start;
const credit=D.credit,told=[];

return{scene,audio:'city-'+name,start:[S0[0],ground(S0[0],S0[1])+1.7,S0[1]],orbs,post:{bloom:.75},
  move:{speed:3.4,flight:false,ground:(x,z)=>ground(x,z)+1.7,limit:half*1.5,collide:collideCity},
  help:(name==='bryggen'?'Bryggen i Bergen, bygd fra åpne kartdata. ':'Området rundt Hellen skole, bygd fra åpne kartdata. ')+'Gå med «Gå»-knappen eller ved å gå på stedet. Finn 8 stjerner ved kjente bygg. Kart: '+credit+(name==='bryggen'?' Fasadene på kairekka: «Bryggen panorama» av Petr Šmerkl (Wikimedia Commons, CC BY-SA 3.0), bearbeidet.':''),
  debug:{far,trees,regn,D,H,walls,roofs,Q,shopB,get traffic(){return traffic;}},
  /* lyd: fjern bybrus, vind, båtplask nær sjøen og måker i ulike retninger */
  audioLayer(){
    const c=AU.ctx,out=c.createGain();out.gain.value=0;out.connect(AU.master);
    const src=c.createBufferSource();src.buffer=AU.brown;src.loop=true;src.start();
    const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=260;const g=c.createGain();g.gain.value=.55;src.connect(f);f.connect(g);g.connect(out);
    const w=c.createBufferSource();w.buffer=AU.white;w.loop=true;w.start();const wf=c.createBiquadFilter();wf.type='bandpass';wf.frequency.value=600;wf.Q.value=.6;const wg=c.createGain();wg.gain.value=.025;w.connect(wf);wf.connect(wg);wg.connect(out);
    let gull=6;const rs=regn?regn.audio(out):null;
    return{out,tick(t,dt){if(rs)rs(dt);
      const p=rig.position,nearSea=clamp(1-(H(p.x,p.z)-1)/12,0,1);
      wg.gain.value=.02+.02*Math.sin(t*.13)**2;
      if(Math.random()<dt*1.6*nearSea)noiseTick(AU.around?AU.around(6,-1.5,out):out,.25+Math.random()*.3,'lowpass',380+Math.random()*300,.05+.07*Math.random());
      gull-=dt*(.4+nearSea);if(gull<0){gull=7+Math.random()*16;const d=AU.around?AU.around(30+Math.random()*40,12,out):out;
        const n=2+Math.floor(Math.random()*4);for(let i=0;i<n;i++)setTimeout(()=>AU.ctx&&toneEnv(d,'sawtooth',1500+Math.random()*200,950,.28,.035,9),i*230);}
    }};
  },
  startYaw:S0[2],onEnter(){toast(name==='bryggen'?'Bryggen i blåtimen':'Hellen i blåtimen',3);},
  update(t,dt){
    /* navnet på stedet når du nærmer deg en stjerne */
    const rp=rig.position;D.orbs.forEach((o,i)=>{if(o[2]&&!told[i]&&Math.hypot(rp.x-o[0],rp.z-o[1])<28){told[i]=1;toast('📍 '+o[2],4);}});
    /* holdeplassnavn når du kommer til en holdeplass */
    busStops.forEach(b=>{if(Math.hypot(rp.x-b[0],rp.z-b[1])<9){if(!b[3]){b[3]=1;toast('🚏 '+b[2],3);}}else if(Math.hypot(rp.x-b[0],rp.z-b[1])>40)b[3]=0;});
    waterU.uTime.value=t;winU.uTime.value=t;sky.position.copy(rig.position);stars.position.copy(rig.position);
    if(sigLamps)sigLamps.forEach((G,g)=>{const ph=sigPhase(t,g),on=[ph===0,ph===1,ph===2];G.forEach((m,i)=>m.color.copy(m.userData.c).multiplyScalar(on[i]?1:.07));});
    if(trees)trees.update(rp);
    if(regn){const s=[0,0,0,0,0,0];for(let g=0;g<2;g++)s[g*3+sigPhase(t,g)]=1;regn.update(t,dt,s);}
    if(traffic)traffic.update(t,dt);}
};
};
