/* Bergensregn for byene: regndråper, våt asfalt med speiling av lyktene, vær som kommer og går, og lyden av det.
   makeRegn(X,{scene,H:høyde i terrenghjørner,G,step,half,lights:[[x,y,z,bakke,r,g,b,signalgruppe|-1]],mask,litU,skyU,stars,traffic})
   Speilingen regnes ut, den tegnes ikke på nytt: hver lykt får en smal stripe på bakken langs linja mot kameraet, og lysstyrken i hvert punkt
   følger av halvvektoren mellom lykt og øye (ruhet) og Fresnel. Riktig for hvert øye, så stripene har dybde i brillene. */
window.makeRegn=function(X,o){
'use strict';
const {T,rig,pxScale,AU}=X,{scene,G,step,half,litU,mask}=o,QS=new URLSearchParams(location.search),q=QS.get('regn');
if(q==='0')return null;
const V3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
/* høydekart til vertex-shaderen (flyttall, bilineært for hånd) */
const hT=new T.DataTexture(o.H,G,G,T.RedFormat,T.FloatType);hT.minFilter=hT.magFilter=T.NearestFilter;hT.generateMipmaps=false;hT.needsUpdate=true;
const U={uH:{value:hT},uG:{value:new T.Vector3(G,step,half)},uMask:{value:mask},uWet:litU.uWet,uRain:litU.uRain,uTime:{value:0},uSig:{value:Array.from({length:6},()=>0)},uPx:pxScale,uSt:{value:new T.Vector2(o.stone||0,o.far||130)}};
const HGT=`uniform sampler2D uH;uniform vec3 uG;float hg(vec2 p){vec2 f=clamp((p+uG.z)/uG.y,vec2(0.),vec2(uG.x-1.01)),i=floor(f);f-=i;
  #define TX(a) texture2D(uH,(i+a+.5)/uG.x).r
  return mix(mix(TX(vec2(0.)),TX(vec2(1.,0.)),f.x),mix(TX(vec2(0.,1.)),TX(vec2(1.)),f.x),f.y);}`;
const SEG=10;
function streaks(iL,iC,dyn){const g=new T.InstancedBufferGeometry(),p=[],ix=[];
  for(let i=0;i<=SEG;i++){p.push(-1,i/SEG,0,1,i/SEG,0);if(i<SEG){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2);}}
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.setAttribute('iL',iL);g.setAttribute('iC',iC);g.instanceCount=iL.count;
  const m=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,defines:dyn?{DYN:1}:{},
    vertexShader:HGT+`
      #ifdef DYN
      attribute vec3 iL,iC;
      #else
      attribute vec4 iL,iC;
      #endif
      uniform float uSig[6];uniform float uWet;uniform vec2 uSt;varying vec3 vP,vL,vC;varying float vG;
      void main(){vec3 L=iL.xyz;vec2 d=L.xz-cameraPosition.xz;float D=length(d);d/=max(D,.01);
        #ifdef DYN
          float base=L.y-.65,on=1.-smoothstep(70.,95.,D);
        #else
          float base=iL.w,on=1.-smoothstep(uSt.y*.7,uSt.y,D);if(iC.w>-.5)on*=uSig[int(iC.w+.5)];
        #endif
        vL=L;vC=iC.rgb*on*uWet;vG=1.;
        if(on*uWet<.01||D<1.2){gl_Position=vec4(2.,2.,2.,1.);vP=L;return;}
        float s=mix(.6,D-.15,pow(position.y,.8)),e=max(cameraPosition.y-hg(cameraPosition.xz),.6),h=max(L.y-base,.3);
        float w=.3*(h/length(vec2(h,D-s))+e/length(vec2(e,s)))/(1./s+1./max(D-s,.15));w=max(w,.0022*s);
        vec2 q=cameraPosition.xz+d*s+vec2(-d.y,d.x)*w*position.x;vG=hg(q);vec3 P=vec3(q.x,vG<.1?.04:mix(vG+.27,base+.05,smoothstep(.85,1.,position.y)),q.y);vP=P;
        P=cameraPosition+(P-cameraPosition)*.985;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader:`uniform sampler2D uMask;uniform vec3 uG;uniform float uTime,uRain;uniform vec2 uSt;varying vec3 vP,vL,vC;varying float vG;
      float h2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
      float mk(vec2 p){return texture2D(uMask,(p+uG.z)/(2.*uG.z)).r;}
      void main(){vec2 p=vP.xz;float road=mk(p),near=max(max(mk(p+vec2(2.4,0.)),mk(p-vec2(2.4,0.))),max(mk(p+vec2(0.,2.4)),mk(p-vec2(0.,2.4))));
        float sea=step(vG,.1)*step(.01,uSt.x),srf=max(max(road,.34*near),max(uSt.x,sea*1.3));if(srf<.03)discard;
        vec3 V=cameraPosition-vP;float dv=length(V);V/=dv;vec3 L=vL-vP;float dl=length(L);L/=dl;vec3 H=L+V;srf*=mix(1.-smoothstep(90.,130.,dv+dl),1.,sea);vec2 sl=H.xz/max(H.y,.02);
        float pud=smoothstep(.5,.72,.7*vn(p*.42)+.3*vn(p*1.7))*road,nr=1.-smoothstep(6.,22.,dv);
        sl+=nr*(vec2(vn(p*9.+uTime*.8),vn(p*9.+31.-uTime*.7))-.5)*(.05+.07*uRain);if(sea>.5)sl+=vec2(vn(p*vec2(.9,1.3)+uTime*.5),vn(p*1.1+9.-uTime*.4))*.16-.08;
        float sg=mix(mix(.105,.045,pud),.075,sea),F=.05+.95*pow(1.-clamp(dot(V,normalize(H)),0.,1.),4.);
        float I=exp(-dot(sl,sl)/(sg*sg))*F*mix(1.,3.2,pud)*(.7+.6*vn(p*vec2(5.)))*srf*5.2/(1.+dl*mix(.045,.012,sea));
        gl_FragColor=vec4(vC*(I/(1.+.55*I)),1.);}`});
  const me=new T.Mesh(g,m);me.frustumCulled=false;me.renderOrder=3;scene.add(me);return me;}
const n=o.lights.length,A=new Float32Array(n*4),B=new Float32Array(n*4);o.lights.forEach((l,i)=>{A.set(l.slice(0,4),i*4);B.set(l.slice(4,8),i*4);});
const still=streaks(new T.InstancedBufferAttribute(A,4),new T.InstancedBufferAttribute(B,4),false);
let cars=null,cA=null,cC=null;if(o.traffic&&o.traffic.lp){cA=new T.InstancedBufferAttribute(o.traffic.lp,3);cC=new T.InstancedBufferAttribute(o.traffic.lc,3);cA.usage=cC.usage=T.DynamicDrawUsage;cars=streaks(cA,cC,true);}
/* regndråper: står fast i verden og pakkes rundt kameraet i en boks; lyser opp nær lyktene */
const N=2600,BX=V3(22,13,22),VEL=V3(1.3,-8.6,.7),rg=new T.InstancedBufferGeometry(),sd=new Float32Array(N*4);for(let i=0;i<N*4;i++)sd[i]=Math.random();
rg.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));rg.setIndex([0,1,2,0,2,3]);rg.setAttribute('iS',new T.InstancedBufferAttribute(sd,4));rg.instanceCount=N;
const rU=Object.assign({uOff:{value:V3()},uB:{value:BX},uV:{value:VEL.clone().normalize()},uLM:litU.uLM,uLH:litU.uLH},U);
const rain=new T.Mesh(rg,new T.ShaderMaterial({uniforms:rU,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  vertexShader:HGT+`attribute vec4 iS;uniform vec3 uOff,uB,uV;uniform sampler2D uLM;uniform float uLH,uRain,uPx;varying vec3 vC;varying vec2 vQ;
    void main(){vec3 p=cameraPosition+(fract(iS.xyz-cameraPosition/uB+uOff)-.5)*uB;vec3 v=p-cameraPosition;float D=length(v);
      float gy=hg(p.xz),a=smoothstep(.8,2.2,D)*(1.-smoothstep(7.5,11.,D))*step(iS.w,uRain)*step(gy,p.y);
      vec3 sd=normalize(cross(uV,v/max(D,.01)));float w=max(.0035,.55*D/uPx);p+=uV*(position.y-.5)*(.3+.25*iS.x)+sd*position.x*w;
      vec3 l=texture2D(uLM,(p.xz+uLH)/(2.*uLH)).rgb*(1.-.8*smoothstep(5.,10.,p.y-gy));vC=(vec3(.05,.06,.085)+l*.75)*a*min(1.,.0035/w+.35);vQ=position.xy;
      gl_Position=a<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:'varying vec3 vC;varying vec2 vQ;void main(){gl_FragColor=vec4(vC*(1.-vQ.x*vQ.x)*smoothstep(0.,.5,vQ.y)*smoothstep(1.,.7,vQ.y),1.);}'}));
rain.frustumCulled=false;rain.renderOrder=4;scene.add(rain);
/* været: byger på ca. to minutter med opphold på ett; bakken tørker aldri helt */
let level=q==='1'?1:q==='opphold'?0:.85,wet=1;
const target=t=>q==='1'?1:q==='opphold'?0:((t+20)%185<122?.55+.45*Math.sin(t*.037)**2:0);
const O=o.stars?o.stars.material.opacity:0;
return{U,still,cars,rain,get level(){return level;},set(v){level=v;},
  update(t,dt,sig){const g=target(t);level+=(g-level)*Math.min(1,dt/5);wet+=((level>.1?1:.72)-wet)*Math.min(1,dt/25);
    makeRegn.now={level,wet};/* lydlaget huskes når verdenen bygges på nytt, så det leser været herfra */litU.uRain.value=level;litU.uWet.value=wet;litU.uRT.value=t%1000;U.uTime.value=t%1000;rain.visible=level>.02;if(o.skyU)o.skyU.uR.value=level;if(o.stars){o.stars.material.opacity=O*Math.max(0,1-level*2);o.stars.visible=level<.45;}
    const f=(v,b)=>((v*t/b)%1+1)%1;/* minus fordi fract(seed − kamera + forskyvning) */rU.uOff.value.set(f(VEL.x,BX.x),f(VEL.y,BX.y),f(VEL.z,BX.z));
    if(sig)for(let i=0;i<6;i++)U.uSig.value[i]=sig[i];
    if(cars){cA.needsUpdate=cC.needsUpdate=true;}},
  audio(out){const c=AU.ctx,g=c.createGain();g.gain.value=0;g.connect(out);
    const src=(b,ty,f,qv,v)=>{const s=c.createBufferSource();s.buffer=b;s.loop=true;s.playbackRate.value=.9+Math.random()*.2;const k=c.createBiquadFilter();k.type=ty;k.frequency.value=f;k.Q.value=qv;const a=c.createGain();a.gain.value=v;s.connect(k);k.connect(a);a.connect(g);s.start();};
    src(AU.white,'bandpass',5200,.35,.05);src(AU.white,'bandpass',1300,.5,.035);src(AU.brown,'lowpass',420,.4,.12);let dr=0;
    return dt=>{const {level,wet}=makeRegn.now||{level:0,wet:0};g.gain.setTargetAtTime(level*1.6,c.currentTime,.6);dr-=dt;
      if(dr<0&&wet>.5){dr=.05+Math.random()*(level>.3?.22:1.4);const a=AU.around?AU.around(2+Math.random()*4,-1.4,out):out,s=c.createOscillator(),e=c.createGain(),f=900+Math.random()*1900,n0=c.currentTime;s.frequency.setValueAtTime(f,n0);s.frequency.exponentialRampToValueAtTime(f*1.6,n0+.03);e.gain.setValueAtTime(0,n0);e.gain.linearRampToValueAtTime(.02+.03*Math.random(),n0+.003);e.gain.exponentialRampToValueAtTime(.0004,n0+.05);s.connect(e);e.connect(a);s.start(n0);s.stop(n0+.07);}};}
};
};
