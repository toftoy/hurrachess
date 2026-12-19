/* Korn: snø- og lyskorn som simuleres på grafikkortet (WebGL2, flyttall-teksturer med ping-pong).
   Hver partikkel er én tekselparr: posisjon (xyz, w = glød) og fart (xyz, w = frø).
   Kornene ligger i en boks rundt spilleren og går rundt kanten (wrap), så de står fast i verden.
   Lastes av index.html: makeKorn(X,{ground,size,box}). Returnerer null hvis telefonen ikke kan rendre til flyttall. */
window.makeKorn=function(X,o){
'use strict';
const {T,renderer,pxScale}=X;
const gl=renderer.getContext();
if(!renderer.capabilities.isWebGL2||!renderer.extensions.get('EXT_color_buffer_float'))return null;
const S=o.size||256,N=S*S,L=o.box||48,LY=o.boxY||22;

/* høydekart over dalen (1 m per tekstel, bilineært i shaderen fordi flyttall ikke kan filtreres på iOS) */
const HS=512,HE=o.extent||256,hd=new Float32Array(HS*HS*4);
for(let j=0;j<HS;j++)for(let i=0;i<HS;i++){const x=-HE+i*(2*HE/(HS-1)),z=-HE+j*(2*HE/(HS-1));hd[(j*HS+i)*4]=o.ground(x,z);}
const hTex=new T.DataTexture(hd,HS,HS,T.RGBAFormat,T.FloatType);hTex.needsUpdate=true;

const rt=()=>new T.WebGLRenderTarget(S,S,{type:T.FloatType,format:T.RGBAFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false,stencilBuffer:false});
let P=[rt(),rt()],V=[rt(),rt()],cur=0;

/* startverdier: spredt i boksen rundt start, frø i v.w */
const c0=o.center||new T.Vector3();
const p0=new Float32Array(N*4),v0=new Float32Array(N*4);
for(let i=0;i<N;i++){const x=c0.x+(Math.random()-.5)*L,z=c0.z+(Math.random()-.5)*L;
  p0[i*4]=x;p0[i*4+1]=c0.y+(Math.random()-.3)*LY;p0[i*4+2]=z;p0[i*4+3]=0;v0[i*4+1]=-.5;v0[i*4+3]=Math.random();}
const seedTex=(d)=>{const t=new T.DataTexture(d,S,S,T.RGBAFormat,T.FloatType);t.needsUpdate=true;return t;};

const cam=new T.OrthographicCamera(-1,1,1,-1,0,1),scn=new T.Scene(),quad=new T.Mesh(new T.PlaneGeometry(2,2));scn.add(quad);
const VS='varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
const copyM=new T.ShaderMaterial({uniforms:{uT:{value:null}},vertexShader:VS,fragmentShader:'uniform sampler2D uT;varying vec2 vU;void main(){gl_FragColor=texture2D(uT,vU);}'});
const blit=(tex,target)=>{copyM.uniforms.uT.value=tex;quad.material=copyM;renderer.setRenderTarget(target);renderer.render(scn,cam);};

const U={uP:{value:null},uV:{value:null},uH:{value:hTex},uHE:{value:HE},uC:{value:new T.Vector3()},uF:{value:new T.Vector3(0,0,-1)},
  uDt:{value:0},uTime:{value:0},uWind:{value:0},uSing:{value:0},uHum:{value:0},uPitch:{value:.5},uClap:{value:new T.Vector4(0,0,-99,0)},
  uL:{value:L},uLY:{value:LY},uIn:{value:0}};
const COMMON=`uniform sampler2D uP,uV,uH;uniform float uHE,uDt,uTime,uWind,uSing,uHum,uPitch,uL,uLY,uIn;uniform vec3 uC,uF;uniform vec4 uClap;varying vec2 vU;
float hgt(vec2 xz){vec2 g=(xz+uHE)/(2.*uHE)*${HS-1}.;vec2 f=fract(g),i=floor(g);
  vec2 s=vec2(1./${HS}.);vec2 b=(i+.5)*s;
  float a=texture2D(uH,b).r,c=texture2D(uH,b+vec2(s.x,0.)).r,d=texture2D(uH,b+vec2(0.,s.y)).r,e=texture2D(uH,b+s).r;
  return mix(mix(a,c,f.x),mix(d,e,f.x),f.y);}
float h1(float n){return fract(sin(n*91.345)*47453.5);}
vec3 swirl(vec3 p,float t){return vec3(sin(p.z*.31+t*.7)+sin(p.y*.53-t*.4),sin(p.x*.27+t*.5)*.6,cos(p.x*.29-t*.6)+sin(p.y*.47+t*.3));}`;

/* fart */
const velM=new T.ShaderMaterial({uniforms:U,vertexShader:VS,fragmentShader:COMMON+`
void main(){vec4 P=texture2D(uP,vU),V=texture2D(uV,vU);vec3 p=P.xyz,v=V.xyz;float sd=V.w;
  float g=hgt(p.xz),onG=step(p.y,g+.03);
  vec3 d=p-uC;float r=length(d.xz)+.001;vec2 rd=d.xz/r;
  /* vanlig snøfall: dalende, litt drivende */
  vec3 tgt=vec3(.25,-.45-.35*sd,.12)+swirl(p*.6,uTime+sd*6.)*.18;
  /* blåsing: vind dit du ser, løfter kornene i en kjegle foran deg */
  float cone=max(0.,dot(normalize(vec3(d.x,0.,d.z)+1e-4),uF))*exp(-r*.06);
  tgt+=uWind*(uF*(4.+9.*cone)+vec3(0.,3.8*cone*(.5+sd),0.)+swirl(p*.9,uTime*2.)*2.2);
  /* sang: kornene virvler rundt deg og stiger mot himmelen */
  float gate=step(sd,.3),near=exp(-r*.12)*uSing*gate;
  tgt+=near*(vec3(-rd.y,0.,rd.x)*(2.5+3.*sd)+vec3(0.,.9+1.2*uPitch,0.)-vec3(rd.x,0.,rd.y)*(r-4.5)*.5);
  /* nynning: korn på bakken ruller utover i bølger */
  float wave=uHum*smoothstep(.4,1.,sin(r*.9-uTime*3.))*exp(-r*.05)*step(sd,.5);
  tgt+=wave*vec3(rd.x,.9,rd.y)*1.4*onG;
  float k=onG>.5&&uWind<.15&&uHum<.1&&near<.05?1.:min(1.,uDt*(1.2+2.*uWind));
  v=mix(v,tgt,k);
  /* klapp: en ring som ruller utover fra der du stod */
  float cr=(uTime-uClap.z)*26.;vec2 cd=p.xz-uClap.xy;float cl=length(cd)+.001;
  float ring=exp(-pow((cl-cr)*.7,2.))*uClap.w*step(0.,uTime-uClap.z)*exp(-(uTime-uClap.z)*.8);
  v+=ring*vec3(cd/cl*6.,4.)*uDt*8.;
  if(onG>.5&&v.y<0.)v=vec3(0.);
  gl_FragColor=vec4(v,sd);}`});

/* posisjon */
const posM=new T.ShaderMaterial({uniforms:U,vertexShader:VS,fragmentShader:COMMON+`
void main(){vec4 P=texture2D(uP,vU),V=texture2D(uV,vU);vec3 p=P.xyz+V.xyz*uDt;float e=P.w,sd=V.w;
  float g=hgt(p.xz);if(p.y<g){p.y=g;}
  /* går rundt kanten av boksen */
  vec2 q=p.xz-uC.xz;p.xz-=floor(q/uL+.5)*uL;
  if(p.y>uC.y+uLY*.75)p.y-=uLY;
  /* korn som har ligget en stund, faller på nytt fra toppen */
  float onG=step(p.y,hgt(p.xz)+.03);
  float cyc=fract(uTime*.05+sd*13.7),pc=fract((uTime-uDt)*.05+sd*13.7);
  if(onG>.5&&cyc<pc&&uSing<.2&&uHum<.2){p.y=uC.y+uLY*(.35+.4*h1(sd+uTime));e=0.;}
  /* glød: sang og nynning lader kornene, ellers slukner de */
  float r=length(p.xz-uC.xz);
  float wave=smoothstep(.4,1.,sin(r*.9-uTime*3.));
  float ch=(uSing*exp(-r*.12)*1.6*step(sd,.3)+uHum*onG*wave*exp(-r*.05)*1.6)*step(sd,.5);
  e=clamp(e+ch*uDt*2.-uDt*.45,0.,1.);
  gl_FragColor=vec4(p,e);}`});

/* tegning */
const ref=new Float32Array(N*2);for(let i=0;i<N;i++){ref[i*2]=(i%S+.5)/S;ref[i*2+1]=(Math.floor(i/S)+.5)/S;}
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(new Float32Array(N*3),3));geo.setAttribute('ref',new T.BufferAttribute(ref,2));
const DU={uP:{value:null},uV:{value:null},uC:U.uC,uL:U.uL,uPx:pxScale,uCol:{value:new T.Color(.3,.95,.8)},uCol2:{value:new T.Color(.4,1,.85)},uSnow:{value:o.snow||.55}};
const mat=new T.ShaderMaterial({uniforms:DU,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`uniform sampler2D uP,uV;uniform vec3 uC,uCol,uCol2;uniform float uL,uPx,uSnow;attribute vec2 ref;varying vec3 vC;varying float vA;
  void main(){vec4 P=texture2D(uP,ref);float sd=texture2D(uV,ref).w;vec4 mv=modelViewMatrix*vec4(P.xyz,1.);
    float r=length(P.xz-uC.xz),edge=1.-smoothstep(uL*.36,uL*.5,r);
    float e=P.w,spd=min(length(texture2D(uV,ref).xyz),5.);vec3 gc=mix(uCol,uCol2,fract(sd*7.));
    vC=mix(vec3(.62,.68,.8)*uSnow*(1.+.25*spd),gc*1.15,e);
    float tw=.75+.25*sin(sd*80.+P.x+P.z);
    vA=edge*tw*(.55+.45*e);
    float sz=(.045+.035*fract(sd*3.1))*(1.+e+.12*spd);
    gl_PointSize=clamp(sz*uPx/-mv.z,1.,24.);
    gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying vec3 vC;varying float vA;void main(){vec2 c=gl_PointCoord-.5;float d=dot(c,c);float a=exp(-d*14.)*vA;if(a<.01)discard;gl_FragColor=vec4(vC*a,1.);}`});
const pts=new T.Points(geo,mat);pts.frustumCulled=false;pts.renderOrder=5;

let started=false;
function init(){blit(seedTex(p0),P[0]);blit(seedTex(v0),V[0]);started=true;}

function step(dt,t){
  const prev=renderer.getRenderTarget(),xr=renderer.xr.enabled,ac=renderer.autoClear;renderer.xr.enabled=false;renderer.autoClear=true;
  if(!started)init();
  U.uDt.value=Math.min(dt,.05);U.uTime.value=t;
  const n=1-cur;
  U.uP.value=P[cur].texture;U.uV.value=V[cur].texture;
  quad.material=velM;renderer.setRenderTarget(V[n]);renderer.render(scn,cam);
  U.uV.value=V[n].texture;
  quad.material=posM;renderer.setRenderTarget(P[n]);renderer.render(scn,cam);
  cur=n;DU.uP.value=P[cur].texture;DU.uV.value=V[cur].texture;
  renderer.setRenderTarget(prev);renderer.xr.enabled=xr;renderer.autoClear=ac;
}
return{points:pts,U,DU,step,clap(x,z,s){U.uClap.value.set(x,z,U.uTime.value,s);},N};
};
