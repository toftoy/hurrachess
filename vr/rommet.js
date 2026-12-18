/* Rommet: jorda med dag/natt, gasskjempe med stormer og ringer, Mars, månen, asteroider,
   romstasjon, skip, komet og et sort hull som bøyer lyset fra Melkeveien.
   Lastes av index.html og kalles som buildRommet(X). Teksturene bakes én gang med 3D-støy (ingen sømmer). */
window.buildRommet=function(X){
'use strict';
const {T,C,TAU,clamp,glowSprite,std,rig,head,starField,parallaxDust}=X;
let seed=4242;
const R=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const rr=(a,b)=>a+R()*(b-a),V3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const sst=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const mixc=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];

/* ---------- Perlin-støy 3D ---------- */
const P=new Uint8Array(512);{const p=[];for(let i=0;i<256;i++)p.push(i);for(let i=255;i>0;i--){const j=Math.floor(R()*(i+1)),t=p[i];p[i]=p[j];p[j]=t;}for(let i=0;i<512;i++)P[i]=p[i&255];}
function gr(h,x,y,z){h&=15;const u=h<8?x:y,v=h<4?y:(h===12||h===14?x:z);return((h&1)?-u:u)+((h&2)?-v:v);}
function noise(x,y,z){
  let X0=Math.floor(x),Y0=Math.floor(y),Z0=Math.floor(z);x-=X0;y-=Y0;z-=Z0;X0&=255;Y0&=255;Z0&=255;
  const u=x*x*x*(x*(x*6-15)+10),v=y*y*y*(y*(y*6-15)+10),w=z*z*z*(z*(z*6-15)+10);
  const A=P[X0]+Y0,AA=P[A]+Z0,AB=P[A+1]+Z0,B=P[X0+1]+Y0,BA=P[B]+Z0,BB=P[B+1]+Z0;
  const l=(t,a,b)=>a+t*(b-a);
  return l(w,l(v,l(u,gr(P[AA],x,y,z),gr(P[BA],x-1,y,z)),l(u,gr(P[AB],x,y-1,z),gr(P[BB],x-1,y-1,z))),
             l(v,l(u,gr(P[AA+1],x,y,z-1),gr(P[BA+1],x-1,y,z-1)),l(u,gr(P[AB+1],x,y-1,z-1),gr(P[BB+1],x-1,y-1,z-1))));
}
function fbm(x,y,z,o){let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*noise(x*f,y*f,z*f);f*=2.03;a*=.5;}return s;}

/* bak en ekvirektangulær tekstur: fn(x,y,z,ut,u,v) skriver 3 kanaler per utgang (0–255) */
/* resultatet huskes, så neste besøk i Rommet starter med en gang */
const BC=window.__romBake=window.__romBake||[];let bakeN=0;
function bake(w,h,n,fn){const k=bakeN++;if(!BC[k])BC[k]=bake0(w,h,n,fn);return BC[k];}
function bake0(w,h,n,fn){
  const cs=[],ds=[],ims=[];for(let k=0;k<n;k++){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),im=x.createImageData(w,h);cs.push([c,x]);ims.push(im);ds.push(im.data);}
  const o=new Float32Array(n*3);
  for(let j=0;j<h;j++){const th=(j+.5)/h*Math.PI,cy=Math.cos(th),s=Math.sin(th);
    for(let i=0;i<w;i++){const ph=(i+.5)/w*TAU;fn(-Math.cos(ph)*s,cy,Math.sin(ph)*s,o,(i+.5)/w,(j+.5)/h);const q=(j*w+i)*4;
      for(let k=0;k<n;k++){const d=ds[k];d[q]=o[k*3];d[q+1]=o[k*3+1];d[q+2]=o[k*3+2];d[q+3]=255;}}}
  return cs.map(([c,x],k)=>{x.putImageData(ims[k],0,0);const t=new T.CanvasTexture(c);t.anisotropy=4;return t;});
}
const craters=(n,rmin,rmax)=>{const a=[];for(let i=0;i<n;i++){const u=rr(-1,1),p=rr(0,TAU),s=Math.sqrt(1-u*u),r=rmin*Math.pow(rmax/rmin,Math.pow(R(),2.2));a.push([s*Math.cos(p),u,s*Math.sin(p),r]);}return a;};
function craterH(x,y,z,cr){let h=0;for(let k=0;k<cr.length;k++){const c=cr[k],r=c[3],d=1-(x*c[0]+y*c[1]+z*c[2]);if(d>r*r*1.1)continue;const q=Math.sqrt(2*d)/r;
  h+=(q<1?(q*q-1)*.7:0)+Math.exp(-((q-1)/.2)*((q-1)/.2))*.4;}return h;}

const scene=new T.Scene();scene.background=new T.Color(0x010207);
const sunPos=V3(-820,170,-260),sunDir=sunPos.clone().normalize();

/* ---------- himmel: Melkeveien, støvbånd, tåker og svake stjerner ---------- */
const GN=V3(.35,.86,.38).normalize(); /* galaksens pol */
const skyTex=bake(1024,512,1,(x,y,z,o)=>{
  const b=x*GN.x+y*GN.y+z*GN.z,n1=fbm(x*3+1,y*3,z*3-2,4),n2=fbm(x*7-3,y*7+5,z*7,3);
  const core=Math.exp(-Math.pow(x*.2-y*.72+z*.66+.4,2)*1.8); /* lysere mot sentrum */
  let band=Math.exp(-b*b/.045)*(.55+.45*n1)*(.6+.8*core);
  const lane=Math.exp(-Math.pow(b+.02+n2*.05,2)/.004)*sst(-.1,.3,n1+.2);band*=1-.75*lane;
  const neb=sst(.08,.5,fbm(x*1.6+9,y*1.6-4,z*1.6+2,4)),hue=fbm(x*.9-6,y*.9+3,z*.9,2);
  let c=[6+band*120,8+band*112,16+band*118];
  const nc=hue>0?[90,40,120]:[30,90,120];c=mixc(c,[c[0]+nc[0],c[1]+nc[1],c[2]+nc[2]],neb*.55*(.4+.6*Math.exp(-b*b/.25)));
  const pink=sst(.25,.55,fbm(x*2.3-1,y*2.3+7,z*2.3+4,4))*Math.exp(-b*b/.06);c=mixc(c,[c[0]+110,c[1]+40,c[2]+70],pink*.5);
  if(R()<.012+band*.05){const k=60+R()*(R()<.1?190:90);c=[c[0]+k,c[1]+k*.95,c[2]+k*(R()<.3?.8:1.05)];}
  o[0]=Math.min(255,c[0]);o[1]=Math.min(255,c[1]);o[2]=Math.min(255,c[2]);
})[0];
skyTex.wrapS=T.RepeatWrapping;
const sky=new T.Mesh(new T.SphereGeometry(2400,48,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{map:{value:skyTex}},
  vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform sampler2D map;varying vec2 vU;void main(){vec3 c=texture2D(map,vU).rgb;gl_FragColor=vec4(pow(c,vec3(2.2))*.9,1.);}'}));
sky.renderOrder=-2;sky.frustumCulled=false;scene.add(sky);
scene.add(starField(3200,1800,1.7));
{ /* ekstra stjerner tett langs Melkeveien */
  const n=2600,pos=new Float32Array(n*3),col=new Float32Array(n*3),e1=V3(1,0,0).cross(GN).normalize(),e2=GN.clone().cross(e1);
  for(let i=0;i<n;i++){const a=rr(0,TAU),b=(R()+R()+R()-1.5)*.18,v=e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2,Math.sin(a)).addScaledVector(GN,b).normalize().multiplyScalar(1790);
    pos.set([v.x,v.y,v.z],i*3);const k=rr(.35,.9);col.set([k,k*.95,k*rr(.85,1.05)],i*3);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(col,3));
  scene.add(new T.Points(g,new T.PointsMaterial({size:1.3,sizeAttenuation:false,vertexColors:true,fog:false})));
}

/* ---------- sola ---------- */
const sunG=new T.Group();sunG.position.copy(sunPos);scene.add(sunG);
sunG.add(glowSprite('255,225,170',620,.75),glowSprite('255,250,235',150));
const corona=new T.Mesh(new T.PlaneGeometry(900,900),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{uTime:{value:0}},
  vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform float uTime;varying vec2 vU;void main(){float r=length(vU),a=atan(vU.y,vU.x);
    float ray=.5+.5*sin(a*11.+sin(a*3.+uTime*.1)*2.)*sin(a*17.-uTime*.07);ray=pow(ray,3.);
    float f=ray*smoothstep(1.,.12,r)*.10/(r+.06)+smoothstep(1.,0.,r)*.025;gl_FragColor=vec4(vec3(1.,.82,.55)*f,1.);}`}));
sunG.add(corona);
const light=new T.DirectionalLight(C(0xfff2e0),2.6);light.position.copy(sunPos);scene.add(light,new T.AmbientLight(C(0x30385a),.55));

/* ---------- jorda: dag, natt med bylys, hav som speiler sola, skyer og atmosfære ---------- */
const EP=V3(30,8,-75),ER=20;
const [eMap,eAux]=bake(1024,512,2,(x,y,z,o)=>{
  const wq=fbm(x*1.2+7.1,y*1.2+3.3,z*1.2-2.7,3);
  const h=fbm(x*1.6+wq*.7,y*1.6-wq*.5,z*1.6+wq*.6,6)+.03,lat=Math.abs(y),m=fbm(x*2.6-4,y*2.6+8,z*2.6+1,3);
  let c,spec=0,lit=0;
  if(h<0){const dep=Math.sqrt(clamp(-h*5,0,1));c=mixc([30,96,140],[6,26,66],dep);spec=255;}
  else{
    const dry=sst(.2,0,Math.abs(lat-.33)+m*.25)*sst(.05,-.15,m),cold=sst(.55,.72,lat+m*.08);
    c=mixc([50,88,40],[30,60,32],sst(0,.2,m));c=mixc(c,[176,148,96],dry);c=mixc(c,[118,112,92],cold);
    c=mixc(c,[112,96,80],sst(.16,.3,h));c=mixc(c,[200,186,140],sst(.014,0,h)*.7);
    const ct=fbm(x*24,y*24,z*24,2);lit=clamp((ct-.08)*3.2,0,1)*(1-cold)*(1-dry*.6)*(h<.14?1:.25);if(R()<.004*(1-cold))lit=Math.max(lit,.7);
  }
  const ice=sst(.8,.88,lat+m*.12+(h<0?0:.04));c=mixc(c,[236,242,248],ice);spec*=1-ice;lit*=1-ice;
  const cn=fbm(x*2.4+wq*1.4+11,y*3.6+wq,z*2.4-wq*1.4,4)+.1*Math.cos(lat*10)+.04*fbm(x*12,y*12,z*12,2);
  o[0]=c[0];o[1]=c[1];o[2]=c[2];o[3]=spec;o[4]=lit*255;o[5]=sst(.0,.34,cn)*245;
});
eAux.wrapS=eMap.wrapS=T.RepeatWrapping;
const earthMat=new T.ShaderMaterial({uniforms:{map:{value:eMap},aux:{value:eAux},uSun:{value:sunDir},uCl:{value:0}},
  vertexShader:'varying vec3 vN,vW;varying vec2 vU;void main(){vU=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:`uniform sampler2D map,aux;uniform vec3 uSun;uniform float uCl;varying vec3 vN,vW;varying vec2 vU;
  void main(){vec3 N=normalize(vN),L=uSun,V=normalize(cameraPosition-vW);
    vec3 alb=pow(texture2D(map,vU).rgb,vec3(2.2));vec4 a=texture2D(aux,vU);
    float cl=texture2D(aux,vU+vec2(uCl,0.)).b,sh=texture2D(aux,vU+vec2(uCl+.004,-.003)).b;
    float ndl=dot(N,L),day=smoothstep(-.15,.2,ndl),dif=max(ndl,0.);
    vec3 col=alb*dif*1.25*(1.-.45*sh)+alb*.012;
    vec3 H=normalize(L+V);col+=vec3(1.,.92,.75)*pow(max(dot(N,H),0.),60.)*a.r*.9*day;
    col=mix(col,vec3(.92)*(dif*1.15+.01),cl*.92);
    float term=exp(-ndl*ndl*40.);
    col+=vec3(1.,.62,.28)*a.g*a.g*(1.-day)*(1.-cl*.8)*1.1;
    float fr=pow(1.-max(dot(N,V),0.),2.5);
    col+=mix(vec3(.25,.5,1.),vec3(1.,.45,.2),term*.7)*fr*(smoothstep(-.25,.4,ndl))*.9;
    gl_FragColor=vec4(col,1.);}`});
const earth=new T.Group();earth.position.copy(EP);earth.rotation.z=.4;scene.add(earth);
const globe=new T.Mesh(new T.SphereGeometry(ER,72,48),earthMat);earth.add(globe);
function atmo(r,col,pow,str){
  return new T.Mesh(new T.SphereGeometry(r,48,32),new T.ShaderMaterial({transparent:true,side:T.BackSide,blending:T.AdditiveBlending,depthWrite:false,uniforms:{uSun:{value:sunDir},uC:{value:new T.Color(col)}},
    vertexShader:'varying vec3 vN,vW;void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`uniform vec3 uSun,uC;varying vec3 vN,vW;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);
      float rim=pow(clamp(1.+dot(N,V)*1.0,0.,1.),${pow.toFixed(1)}),l=smoothstep(-.35,.5,dot(N,uSun));
      gl_FragColor=vec4(uC*rim*l*${str.toFixed(2)},1.);}`}));
}
earth.add(atmo(ER*1.08,0x4d8cff,3.,1.4));

/* ---------- månen ---------- */
const mCr=craters(170,.025,.22);
const [mMap,mBump]=bake(512,256,2,(x,y,z,o)=>{
  const ma=sst(.05,.2,fbm(x*1.7+3,y*1.7,z*1.7-1,4)),h=craterH(x,y,z,mCr),n=fbm(x*9,y*9,z*9,3);
  const v=150-ma*58+n*18+h*22;o[0]=v;o[1]=v*.98;o[2]=v*.96;const b=128+h*70+n*20-ma*10;o[3]=o[4]=o[5]=clamp(b,0,255);
});
mMap.encoding=T.sRGBEncoding;
const moonPivot=new T.Group();moonPivot.position.copy(EP);scene.add(moonPivot);
const moon=new T.Mesh(new T.SphereGeometry(5,48,32),new T.MeshStandardMaterial({map:mMap,bumpMap:mBump,bumpScale:.06,roughness:1}));moon.position.x=48;moonPivot.add(moon);

/* ---------- Mars ---------- */
const rCr=craters(80,.03,.16);
const [rMap,rBump]=bake(512,256,2,(x,y,z,o)=>{
  const n=fbm(x*2.5,y*2.5,z*2.5,5),dk=sst(.02,.18,fbm(x*1.4-5,y*1.4+2,z*1.4,4)),h=craterH(x,y,z,rCr);
  let c=mixc([186,98,56],[214,146,96],sst(-.2,.3,n));c=mixc(c,[104,56,38],dk*.7);
  c=[c[0]+h*20,c[1]+h*14,c[2]+h*10];c=mixc(c,[238,230,222],sst(.86,.92,Math.abs(y)+n*.05));
  o[0]=c[0];o[1]=c[1];o[2]=c[2];const b=clamp(128+h*80+n*30,0,255);o[3]=o[4]=o[5]=b;
});
rMap.encoding=T.sRGBEncoding;
const mars=new T.Group();mars.position.set(-80,-8,-70);scene.add(mars);
mars.add(new T.Mesh(new T.SphereGeometry(9,56,36),new T.MeshStandardMaterial({map:rMap,bumpMap:rBump,bumpScale:.05,roughness:1})),atmo(9.5,0xff8a5a,4.,.55));

/* ---------- asteroider: glatte, ujevne steiner med kratre ---------- */
function rockGeo(det,sx,sy,sz){
  const g0=new T.IcosahedronGeometry(1,det),p=g0.attributes.position,map=new Map(),pos=[],idx=[];
  for(let i=0;i<p.count;i++){const k=Math.round(p.getX(i)*1e4)+','+Math.round(p.getY(i)*1e4)+','+Math.round(p.getZ(i)*1e4);let j=map.get(k);
    if(j===undefined){j=pos.length/3;map.set(k,j);pos.push(p.getX(i),p.getY(i),p.getZ(i));}idx.push(j);}
  const cr=craters(7,.25,.6),o=rr(0,50),col=[];
  for(let i=0;i<pos.length;i+=3){const x=pos[i],y=pos[i+1],z=pos[i+2],n=fbm(x*1.3+o,y*1.3,z*1.3,4),h=craterH(x,y,z,cr);
    const s=1+n*.42+h*.07;pos[i]=x*s*sx;pos[i+1]=y*s*sy;pos[i+2]=z*s*sz;const k=.24+n*.36+h*.06,w=fbm(x*3,y*3+o,z*3,2);col.push(k*(1+w*.2),k*.95,k*(.88-w*.1));}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
const rockMat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,color:C(0x8a8078)});
const RV=[{g:rockGeo(3,1,.75,.85),n:16,near:true},{g:rockGeo(2,1,.6,.8),n:60},{g:rockGeo(2,.8,.9,1.1),n:60}];
const rocks=[];
RV.forEach(v=>{const m=new T.InstancedMesh(v.g,rockMat,v.n);v.m=m;m.frustumCulled=false;scene.add(m);
  for(let i=0;i<v.n;i++){const r=v.near?rr(26,40):rr(48,115);rocks.push({m,i,r,a:rr(0,TAU),y:rr(-10,10)*(r/40),sp:rr(.01,.04)*(40/r),s:rr(.3,1)*(v.near?.9:2.2)*(R()<.05?1.8:1),rx:rr(0,TAU),rs:rr(-.5,.5)});}});
const dm=new T.Object3D();

/* ---------- gasskjempe med bånd, stor storm og ringer med planetskygge ---------- */
const GP=V3(-330,60,-420),GR=70;
const [gMap]=bake(768,384,1,(x,y,z,o,u,v)=>{
  let du=u-.32;du-=Math.round(du);const dv=v-.63,e=Math.exp(-(du*du/.0012+dv*dv/.0009));
  const t1=fbm(x*2,y*2,z*2,3),t2=fbm(x*9,y*4,z*9,2),sw=Math.atan2(dv,du*.8);
  const yy=y+t1*.06+t2*.012+e*.03*Math.sin(sw*2+Math.hypot(du,dv)*90);
  const b=Math.sin(yy*21)*.5+Math.sin(yy*47+1.3)*.28+Math.sin(yy*8.3)*.55;
  let c=b>0?mixc([226,206,170],[246,238,222],sst(0,1,b)):mixc([226,206,170],[160,106,70],sst(0,-1,b));
  c=mixc(c,[188,120,80],sst(.3,.7,fbm(x*3+4,y*14,z*3,3))*.45);
  c=mixc(c,[200,96,62],e*(.75+.25*Math.sin(Math.hypot(du*1.3,dv)*120)));
  c=mixc(c,[128,120,112],sst(.62,.9,Math.abs(y)));
  o[0]=c[0];o[1]=c[1];o[2]=c[2];
});
gMap.encoding=T.sRGBEncoding;
const gas=new T.Mesh(new T.SphereGeometry(GR,64,40),new T.MeshStandardMaterial({map:gMap,roughness:1}));gas.position.copy(GP);gas.rotation.z=.25;scene.add(gas);
gas.add(atmo(GR*1.04,0xffd9a0,3.5,.5));
const ringTex=(()=>{const c=document.createElement('canvas');c.width=512;c.height=1;const x=c.getContext('2d'),im=x.createImageData(512,1);
  for(let i=0;i<512;i++){const t=i/511,b=.55+.45*Math.sin(t*90+Math.sin(t*23)*3)*Math.sin(t*37),gap=sst(.012,.0,Math.abs(t-.62))*.95+sst(.008,0,Math.abs(t-.3))*.7;
    const a=clamp(b*(1-gap)*sst(0,.05,t)*sst(1,.9,t),0,1);const k=200+40*Math.sin(t*13);im.data.set([k,k*.9,k*.74,a*255],i*4);}
  x.putImageData(im,0,0);const t=new T.CanvasTexture(c);t.premultiplyAlpha=false;return t;})();
const ringMat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{tex:{value:ringTex},uSun:{value:sunDir},uP:{value:GP},uR:{value:GR}},
  vertexShader:'varying vec3 vW;varying float vR;void main(){vR=length(position.xy);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:`uniform sampler2D tex;uniform vec3 uSun,uP;uniform float uR;varying vec3 vW;varying float vR;void main(){
    vec4 c=texture2D(tex,vec2((vR-1.25)/1.15,.5));vec3 d=vW-uP;float pr=dot(d,uSun);float sh=pr<0.?smoothstep(uR*.97,uR*1.03,length(d-pr*uSun)):1.;
    gl_FragColor=vec4(pow(c.rgb,vec3(2.2))*(.12+.95*sh),c.a*.85);}`});
const rings=new T.Mesh(new T.RingGeometry(GR*1.25,GR*2.4,160,1),ringMat);rings.position.copy(GP);rings.rotation.set(1.2,0,.25);scene.add(rings);

/* ---------- isplanet ---------- */
const [iMap]=bake(512,256,1,(x,y,z,o)=>{const t=fbm(x*2,y*2,z*2,4),yy=y+t*.08,b=Math.sin(yy*14)*.5+Math.sin(yy*31)*.2;
  let c=mixc([120,200,222],[180,232,240],sst(-.6,.7,b));c=mixc(c,[70,140,190],sst(.15,.4,fbm(x*3-2,y*6,z*3,3))*.5);c=mixc(c,[230,248,252],sst(.8,.95,Math.abs(y)));o[0]=c[0];o[1]=c[1];o[2]=c[2];});
iMap.encoding=T.sRGBEncoding;
const ice=new T.Mesh(new T.SphereGeometry(30,48,32),new T.MeshStandardMaterial({map:iMap,roughness:.7}));ice.position.set(190,70,-260);scene.add(ice);
ice.add(atmo(32,0x9ff0ff,3.,.8));

/* ---------- romstasjon ---------- */
const panTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#9aa0aa';x.fillRect(0,0,128,128);
  for(let i=0;i<40;i++){const v=140+Math.floor(R()*50);x.fillStyle=`rgb(${v},${v+2},${v+8})`;x.fillRect(Math.floor(R()*8)*16,Math.floor(R()*8)*16,16*(1+Math.floor(R()*2)),16);}
  x.strokeStyle='#5a5f68';x.lineWidth=1.5;for(let i=0;i<=128;i+=16){x.beginPath();x.moveTo(i,0);x.lineTo(i,128);x.moveTo(0,i);x.lineTo(128,i);x.stroke();}
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.encoding=T.sRGBEncoding;return t;})();
const solTex=(()=>{const c=document.createElement('canvas');c.width=64;c.height=128;const x=c.getContext('2d');x.fillStyle='#0b1a44';x.fillRect(0,0,64,128);
  x.fillStyle='#1d3c8c';for(let i=0;i<4;i++)for(let j=0;j<8;j++)x.fillRect(i*16+1,j*16+1,14,14);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t;})();
const station=new T.Group();station.position.set(-55,12,-95);station.rotation.set(.6,.4,0);scene.add(station);
const spin=new T.Group();station.add(spin);
const metal=new T.MeshStandardMaterial({map:panTex,metalness:.2,roughness:.6});
const mt=panTex.clone();mt.needsUpdate=true;mt.repeat.set(24,2);const ringM=new T.MeshStandardMaterial({map:mt,metalness:.2,roughness:.6});
spin.add(new T.Mesh(new T.TorusGeometry(26,2.2,14,96),ringM));
const hub=new T.Mesh(new T.CylinderGeometry(4,4,16,24).rotateX(Math.PI/2),metal);spin.add(hub);
[-9,9].forEach(z=>{const m=new T.Mesh(new T.SphereGeometry(4,20,14),metal);m.position.z=z;spin.add(m);});
for(let i=0;i<4;i++){const a=i/4*TAU,s=new T.Mesh(new T.CylinderGeometry(.9,.9,22,10),metal);s.position.set(Math.cos(a)*13,Math.sin(a)*13,0);s.rotation.z=a-Math.PI/2;spin.add(s);}
const win=new T.InstancedMesh(new T.BoxGeometry(.25,.8,1.2),new T.MeshBasicMaterial({color:C(0xffe2a0)}),220);win.frustumCulled=false;
for(let i=0;i<220;i++){const a=i/110*TAU,side=i<110?1:-1;dm.position.set(Math.cos(a)*26,Math.sin(a)*26,0).addScaledVector(V3(Math.cos(a),Math.sin(a),0),1.6).add(V3(0,0,side*1.2));
  dm.rotation.set(0,0,a);dm.scale.set(1,1,R()<.25?0:1);dm.updateMatrix();win.setMatrixAt(i,dm.matrix);}
spin.add(win);
const solM=new T.MeshStandardMaterial({map:solTex,metalness:.6,roughness:.3,emissive:C(0x050c24),side:T.DoubleSide});
const truss=new T.Mesh(new T.BoxGeometry(.5,.5,44),metal);truss.position.z=4;station.add(truss);
[-18,-8,14,24].forEach(z=>[-1,1].forEach(s=>{const p=new T.Mesh(new T.PlaneGeometry(5,14),solM);p.position.set(s*7.5,0,z);p.rotation.set(0,Math.PI/2,Math.PI/2);station.add(p);
  const arm=new T.Mesh(new T.BoxGeometry(5,.2,.2),metal);arm.position.set(s*2.5,0,z);station.add(arm);}));
const blink1=glowSprite('255,60,60',3),blink2=glowSprite('80,255,120',3);blink1.position.set(0,0,13);blink2.position.set(0,0,-13);spin.add(blink1,blink2);

/* ---------- glødepunkter i én Points-sky (spor og komethaler: ett tegnekall i stedet for ~100 sprites) ---------- */
const GLN=120,glP=new Float32Array(GLN*3),glC=new Float32Array(GLN*3),glS=new Float32Array(GLN);let glI=0;
const glG=new T.BufferGeometry();glG.setAttribute('position',new T.BufferAttribute(glP,3));glG.setAttribute('gcol',new T.BufferAttribute(glC,3));glG.setAttribute('gsz',new T.BufferAttribute(glS,1));
const glow=new T.Points(glG,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{map:{value:X.glowTex('255,255,255')},px:X.pxScale},
  vertexShader:'attribute float gsz;attribute vec3 gcol;varying vec3 vC;uniform float px;void main(){vC=gcol;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=min(gsz*px/max(-mv.z,.1),400.);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'uniform sampler2D map;varying vec3 vC;void main(){gl_FragColor=vec4(vC*texture2D(map,gl_PointCoord).a,1.);}'}));
glow.frustumCulled=false;scene.add(glow);
function gl3(rgb,size,op){const i=glI++,c=rgb.split(',').map(v=>Math.pow(v/255,2.2)*op);glC.set(c,i*3);glS[i]=size;return{position:{copy(v){glP[i*3]=v.x;glP[i*3+1]=v.y;glP[i*3+2]=v.z;return this;},
  addScaledVector(v,k){glP[i*3]+=v.x*k;glP[i*3+1]+=v.y*k;glP[i*3+2]+=v.z*k;return this;}}};}

/* ---------- skip med motorspor ---------- */
const hullM=new T.MeshStandardMaterial({color:C(0xe4e7ee),metalness:.5,roughness:.35});
const glassM=new T.MeshStandardMaterial({color:C(0x10203a),metalness:.9,roughness:.1,emissive:C(0x0a1a3a)});
function makeShip(c){
  const g=new T.Group();
  const prof=[[0,2.2],[.25,1.8],[.5,1.1],[.62,0],[.6,-1],[.48,-1.6],[.4,-1.7],[0,-1.7]].map(([r,y])=>new T.Vector2(r,y));
  const fus=new T.Mesh(new T.LatheGeometry(prof,14).rotateX(Math.PI/2),hullM);
  const ws=new T.Shape();ws.moveTo(0,.6);ws.lineTo(2.1,-1.2);ws.lineTo(2.1,-1.55);ws.lineTo(0,-1.3);ws.lineTo(-2.1,-1.55);ws.lineTo(-2.1,-1.2);ws.closePath();
  const cm=std(c,{metalness:.4,roughness:.4});
  const wing=new T.Mesh(new T.ExtrudeGeometry(ws,{depth:.08,bevelEnabled:false}).rotateX(Math.PI/2),cm);wing.position.y=.04;
    const fin2=new T.Mesh(new T.BoxGeometry(.06,.8,.9),cm);fin2.position.set(0,.55,-1.1);
  const cock=new T.Mesh(new T.SphereGeometry(.38,14,10),glassM);cock.scale.set(.8,.6,1.6);cock.position.set(0,.32,.7);
  g.add(fus,wing,fin2,cock);
  [-.32,.32].forEach(x=>{const e=new T.Mesh(new T.CylinderGeometry(.2,.26,.7,10).rotateX(Math.PI/2),hullM);e.position.set(x,0,-1.75);g.add(e);const gl=glowSprite('120,190,255',1.6);gl.position.set(x,0,-2.15);g.add(gl);});
  g.scale.setScalar(2.2);scene.add(g);
  const tr=[];for(let k=0;k<14;k++){tr.push(gl3('120,180,255',3.2-k*.17,.55-k*.035));}
  return{g,tr,hist:[]};
}
const ships=[
  {...makeShip(0xc0444a),sp:.12,path:a=>V3(Math.cos(a)*55,6+Math.sin(a*2)*10,Math.sin(a)*55-30)},
  {...makeShip(0x3a78c0),sp:-.09,path:a=>V3(-50+Math.cos(a)*40,10+Math.sin(a*1.5)*8,-90+Math.sin(a)*40)},
  {...makeShip(0xd0a040),sp:.15,path:a=>V3(60+Math.cos(a)*45,Math.sin(a*2)*14,-10+Math.sin(a*2)*30)}
];

/* ---------- komet: blå ionehale rett bort fra sola, gul støvhale langs banen ---------- */
const comet=a=>V3(Math.cos(a)*320,70+Math.sin(a*1.7)*50,Math.sin(a)*240-160);
const ch=glowSprite('240,250,255',10),coma=glowSprite('170,220,255',34,.55);scene.add(ch,coma);
const ion=[],dust2=[];
for(let k=0;k<30;k++){ion.push(gl3('110,170,255',9+k*.5,.5*(1-k/30)));}
for(let k=0;k<22;k++){dust2.push(gl3('255,230,180',10+k*.7,.35*(1-k/22)));}

/* ---------- sort hull med akkresjonsskive (strålegang i fragment-shaderen) ---------- */
const BH=V3(-210,-25,150),RS=6,BR=RS*16;
const bhMat=new T.ShaderMaterial({transparent:true,side:T.BackSide,depthWrite:false,
  uniforms:{sky:{value:skyTex},uC:{value:BH},uRs:{value:RS},uR:{value:BR},uTime:{value:0},uRot:{value:new T.Matrix3()}},
  vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:`uniform sampler2D sky;uniform vec3 uC;uniform float uRs,uR,uTime;uniform mat3 uRot;varying vec3 vW;
  vec3 skyc(vec3 d){float u=atan(d.z,-d.x)/6.2831853;float v=acos(clamp(d.y,-1.,1.))/3.14159265;return pow(texture2D(sky,vec2(fract(u),1.-v)).rgb,vec3(2.2))*.9;}
  float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
  void main(){
    vec3 rd=normalize(vW-cameraPosition),ro=(cameraPosition-uC)/uRs;float Rm=uR/uRs;
    float b=dot(ro,rd),c=dot(ro,ro)-Rm*Rm,disc=b*b-c;
    float t0=c>0.?max(-b-sqrt(max(disc,0.)),0.):0.;
    vec3 p=uRot*(ro+rd*t0),v=uRot*rd;
    float h2=dot(cross(p,v),cross(p,v));
    vec3 acc=vec3(0.);float tr=1.,fade=0.;bool hit=false;
    for(int i=0;i<90;i++){
      float r=length(p);
      if(r<1.){hit=true;break;}
      if(r>Rm+.01&&dot(p,v)>0.)break;
      float dt=clamp(.14*r,.07,2.);
      vec3 pn=p+v*dt;
      float k=smoothstep(Rm,Rm*.55,r);
      float r2=r*r;v+=-1.5*h2*p/(r2*r2*r)*dt*k;v=normalize(v);pn=p+v*dt;
      if(p.y*pn.y<0.){vec3 q=mix(p,pn,p.y/(p.y-pn.y));float rq=length(q.xz);
        if(rq>2.6&&rq<9.5){float a=atan(q.z,q.x);
          float x=(rq-2.6)/6.9,tmp=pow(1.-x,1.6);
          float ring=.65+.35*sin(rq*7.+sin(a*3.-uTime*.5)*1.5)*sin(rq*2.3-uTime*.3+a);
          vec3 vel=normalize(vec3(-q.z,0.,q.x));float dop=1.+.75*dot(vel,-v);
          vec3 dc=mix(vec3(1.,.38,.12),vec3(1.,.92,.75),tmp)*(tmp*3.2+.25)*ring*dop*dop;
          float al=smoothstep(2.6,3.,rq)*smoothstep(9.5,7.5,rq)*.92;
          acc+=tr*dc*al;tr*=1.-al;}}
      p=pn;
    }
    vec3 col=acc;
    if(!hit)col+=tr*skyc(transpose(uRot)*v);
    float rc=length(cross(ro+rd*t0,rd)),edge=smoothstep(Rm,Rm*.7,rc);
    gl_FragColor=vec4(col,edge);}`});
const bh=new T.Mesh(new T.SphereGeometry(BR,48,32),bhMat);bh.position.copy(BH);bh.renderOrder=5;scene.add(bh);
{const m4=new T.Matrix4().makeRotationFromEuler(new T.Euler(.32,0,.18));bhMat.uniforms.uRot.value.setFromMatrix4(m4).transpose();}
const bhGlow=glowSprite('255,170,110',RS*40,.22);bhGlow.position.copy(BH);scene.add(bhGlow);

const dust=parallaxDust(700,70,.1,'200,220,255',.8);scene.add(dust);

const orbs=[[30,22,-45],[-20,-6,-25],[56,24,-42],[-80,6,-52],[-34,16,-88],[10,-4,24],[0,62,-30],[-150,-10,80]].map(a=>V3(...a));
const hp=V3();
return{scene,audio:'space',start:[0,0,0],orbs,post:{bloom:.9},
  move:{speed:16,flight:true,sphere:480},
  help:'Fly dit du ser og finn 8 stjerner. Snu deg: bak til venstre ligger et sort hull som bøyer lyset fra Melkeveien. Se ned for å bremse.',
  debug:{earth,gas,mars,moon,bh,BH,station,ships},
  update(t,dt){
    head.getWorldPosition(hp);
    globe.rotation.y+=dt*.03;earthMat.uniforms.uCl.value=t*.0025;moonPivot.rotation.y=t*.05;moon.rotation.y=-t*.05;gas.rotation.y+=dt*.008;mars.rotation.y+=dt*.04;ice.rotation.y+=dt*.02;
    corona.lookAt(hp);corona.material.uniforms.uTime.value=t;bhMat.uniforms.uTime.value=t;
    for(let k=0;k<rocks.length;k++){const o=rocks[k],a=o.a+t*o.sp;dm.position.set(Math.cos(a)*o.r,o.y,Math.sin(a)*o.r);dm.rotation.set(o.rx+t*o.rs,o.rx*.5+t*o.rs*.7,0);dm.scale.setScalar(o.s);dm.updateMatrix();o.m.setMatrixAt(o.i,dm.matrix);}
    RV.forEach(v=>{v.m.instanceMatrix.needsUpdate=true;});
    spin.rotation.z=t*.08;blink1.material.opacity=.4+.6*(Math.sin(t*4)>0?1:0);blink2.material.opacity=.4+.6*(Math.sin(t*4+3)>0?1:0);
    ships.forEach(s=>{const a=t*s.sp;s.g.position.copy(s.path(a));s.g.lookAt(s.path(a+.02*Math.sign(s.sp)));
      s.hist.unshift(s.g.position.clone());if(s.hist.length>60)s.hist.pop();
      s.tr.forEach((q,k)=>{const h=s.hist[Math.min(s.hist.length-1,k*2+1)];q.position.copy(h);});});
    const ca=t*.05+1,cp=comet(ca),cv=cp.clone().sub(comet(ca-.01)).normalize(),as=cp.clone().sub(sunPos).normalize();
    ch.position.copy(cp);coma.position.copy(cp);
    ion.forEach((s,k)=>s.position.copy(cp).addScaledVector(as,k*6+4));
    const dd=as.clone().multiplyScalar(.55).addScaledVector(cv,-.45).normalize();
    dust2.forEach((s,k)=>s.position.copy(cp).addScaledVector(dd,k*5+3).addScaledVector(cv,-k*k*.08));
    glG.attributes.position.needsUpdate=true;
    dust.userData.step(rig.position,0,t);
  }};
};
