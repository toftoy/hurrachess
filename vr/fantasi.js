/* Fantasibanen: en berg-og-dal-bane over et skyhav i solnedgang, med svevende øyer, fosser,
   krystaller, lysormer og himmelhvaler. Lastes av index.html og kalles som buildFantasi(X). */
window.buildFantasi=function(X){
'use strict';
const {T,C,TAU,clamp,glowTex,std,rig,starField,parallaxDust,pxScale,STATE}=X;
let seed=9157;
const R=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const rr=(a,b)=>a+R()*(b-a),V3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),pk=a=>a[Math.floor(R()*a.length)];
const lin=h=>{const c=new T.Color(h).convertSRGBToLinear();return[c.r,c.g,c.b];};
const mix3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];

/* ---------- støy (periodisk, så skyteksturen kan flises) ---------- */
const P=new Uint8Array(512);{const p=[];for(let i=0;i<256;i++)p.push(i);for(let i=255;i>0;i--){const j=Math.floor(R()*(i+1)),t=p[i];p[i]=p[j];p[j]=t;}for(let i=0;i<512;i++)P[i]=p[i&255];}
function gr(h,x,y,z){h&=15;const u=h<8?x:y,v=h<4?y:(h===12||h===14?x:z);return((h&1)?-u:u)+((h&2)?-v:v);}
function noise(x,y,z,per=256){
  let X0=Math.floor(x),Y0=Math.floor(y),Z0=Math.floor(z);x-=X0;y-=Y0;z-=Z0;
  const X1=((X0+1)%per+per)%per;X0=(X0%per+per)%per;const Y1=((Y0+1)%per+per)%per;Y0=(Y0%per+per)%per;Z0&=255;
  const u=x*x*x*(x*(x*6-15)+10),v=y*y*y*(y*(y*6-15)+10),w=z*z*z*(z*(z*6-15)+10),l=(t,a,b)=>a+t*(b-a);
  const h=(a,b,c)=>P[P[P[a]+b]+c];
  return l(w,l(v,l(u,gr(h(X0,Y0,Z0),x,y,z),gr(h(X1,Y0,Z0),x-1,y,z)),l(u,gr(h(X0,Y1,Z0),x,y-1,z),gr(h(X1,Y1,Z0),x-1,y-1,z))),
             l(v,l(u,gr(h(X0,Y0,Z0+1),x,y,z-1),gr(h(X1,Y0,Z0+1),x-1,y,z-1)),l(u,gr(h(X0,Y1,Z0+1),x,y-1,z-1),gr(h(X1,Y1,Z0+1),x-1,y-1,z-1))));
}
const fbm=(x,y,z,o)=>{let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*noise(x*f,y*f,z*f);f*=2.03;a*=.5;}return s;};

/* flisbar skytekstur 256x256 (R: myk, G: detaljert) */
const cloudT=(()=>{const N=256,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d'),im=x.createImageData(N,N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){let a=0,b=0,amp=.5,f=4;for(let o=0;o<5;o++){const n=noise(i/N*f,j/N*f,o*7.3,f);if(o<3)a+=amp*n;b+=amp*n;f*=2;amp*=.5;}
    const k=(j*N+i)*4;im.data[k]=clamp(128+a*300,0,255);im.data[k+1]=clamp(128+b*260,0,255);im.data[k+2]=0;im.data[k+3]=255;}
  x.putImageData(im,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;return t;})();

const U={uTime:{value:0}};
const scene=new T.Scene();scene.background=new T.Color(0x1a1040);
const SUN=V3(-.72,.07,-.69).normalize(),CY=-6;
const SKY=`uniform vec3 uSun;
vec3 skyCol(vec3 d){float y=d.y,sd=max(dot(d,uSun),0.),h=clamp(y,0.,1.);
  vec3 hor=mix(vec3(.98,.58,.55),vec3(1.,.74,.45),pow(sd,3.)),mid=vec3(.62,.3,.6),zen=vec3(.1,.07,.28);
  vec3 c=mix(hor,mid,smoothstep(0.,.22,h));c=mix(c,zen,smoothstep(.18,.8,h));
  c=mix(c,vec3(.72,.42,.66),smoothstep(0.,-.25,y));
  c+=vec3(1.,.55,.3)*pow(sd,8.)*.3+vec3(1.,.8,.55)*pow(sd,90.)*.4;
  return c;}`;
scene.fog=new T.FogExp2(C(0xc47aa2),.0013);

/* ---------- himmel ---------- */
const skyM=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{uSun:{value:SUN},uTex:{value:cloudT},uTime:U.uTime},
  vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:SKY+`uniform sampler2D uTex;uniform float uTime;varying vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);float sd=max(dot(d,uSun),0.);
    c+=vec3(1.,.9,.7)*smoothstep(.9993,.9997,sd)*2.5;
    if(d.y>.01){vec2 uv=d.xz/(d.y+.1)*.22+vec2(uTime*.002,0.);float n=texture2D(uTex,uv).g*.7+texture2D(uTex,uv*.31+.2).r*.6;
      float cl=smoothstep(.62,.95,n)*smoothstep(.01,.12,d.y)*(1.-smoothstep(.45,.85,d.y));
      vec3 cc=mix(vec3(.95,.55,.7),vec3(1.,.85,.6),pow(sd,2.))*(.75+.6*pow(sd,5.));c=mix(c,cc,cl*.7);}
    gl_FragColor=vec4(pow(c,vec3(2.2)),1.);}`});
const sky=new T.Mesh(new T.SphereGeometry(2600,40,20),skyM);sky.renderOrder=-2;sky.frustumCulled=false;scene.add(sky);
const stars=starField(1800,2200,1.6);stars.material.transparent=true;stars.material.blending=T.AdditiveBlending;stars.material.opacity=.7;stars.material.depthWrite=false;scene.add(stars);

/* ---------- skyhavet: uendelig plan som følger deg ---------- */
const seaM=new T.ShaderMaterial({uniforms:{uSun:{value:SUN},uTex:{value:cloudT},uTime:U.uTime},
  vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:SKY+`uniform sampler2D uTex;uniform float uTime;varying vec3 vW;void main(){
    vec2 uv=vW.xz*.0021+uTime*vec2(.0035,.0018);
    float a=texture2D(uTex,uv).r,b=texture2D(uTex,uv*2.6+vec2(.37,.11)-uTime*.003).g,c=texture2D(uTex,uv*.33).r;
    float d=a*.55+b*.35+c*.45,hi=smoothstep(.5,1.05,d);
    vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;
    float sd=max(dot(-V,uSun),0.);
    vec3 col=mix(vec3(.34,.21,.5),vec3(.95,.7,.74),hi);col+=vec3(1.,.5,.3)*pow(sd,4.)*hi*.35;
    col=mix(col*.85,col,smoothstep(.4,.8,b));
    vec3 hz=skyCol(normalize(vec3(-V.x,-.02,-V.z)));col=mix(col,hz,1.-exp(-dist*.0016));
    gl_FragColor=vec4(pow(col,vec3(2.2)),1.);}`});
const sea=new T.Mesh(new T.PlaneGeometry(5200,5200).rotateX(-Math.PI/2),seaM);sea.position.y=CY;sea.frustumCulled=false;scene.add(sea);

/* ---------- himmellegemer ---------- */
const moonM=(c1,c2,band)=>new T.ShaderMaterial({uniforms:{uSun:{value:SUN},a:{value:new T.Color(c1)},b:{value:new T.Color(c2)}},
  vertexShader:'varying vec3 vN,vP;void main(){vN=normalize(mat3(modelMatrix)*normal);vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec3 uSun,a,b;varying vec3 vN,vP;void main(){vec3 n=normalize(vN);float y=normalize(vP).y;
    float k=${band?'.5+.5*sin(y*18.+sin(y*7.)*2.)*sin(y*5.)':'.5+.5*sin(vP.x*.08)*sin(vP.z*.07+vP.y*.05)'};
    vec3 c=mix(a,b,k);float l=.25+.85*max(dot(n,uSun),0.);gl_FragColor=vec4(c*l,1.);}`});
const planet=new T.Mesh(new T.SphereGeometry(140,48,32),moonM(0x4a2a8a,0xb07ae0,true));planet.position.set(380,260,-1000);scene.add(planet);
const pr=new T.Mesh(new T.RingGeometry(185,270,128),new T.MeshBasicMaterial({color:C(0xe0c0ff),transparent:true,opacity:.38,side:T.DoubleSide,depthWrite:false,fog:false}));pr.position.copy(planet.position);pr.rotation.set(1.25,0,.32);scene.add(pr);
const moon2=new T.Mesh(new T.SphereGeometry(34,32,24),moonM(0xc8b0d8,0x9a88b8,false));moon2.position.set(-300,330,700);scene.add(moon2);

/* ---------- banen ---------- */
const pts=[],N=18;
for(let i=0;i<N;i++){const a=i/N*TAU,r=100+38*Math.sin(a*3+.5)+12*Math.cos(a*2),h=Math.max(14,34+26*Math.sin(a*2+.6)+15*Math.sin(a*5));pts.push(V3(Math.cos(a)*r,h,Math.sin(a)*r));}
const curve=new T.CatmullRomCurve3(pts,true,'centripetal'),LEN=curve.getLength(),sp=curve.getSpacedPoints(700);
let hmax=0;sp.forEach(p=>{hmax=Math.max(hmax,p.y);});
const UP=V3(0,1,0),Lp=[],Rp=[],Mp=[];
for(let i=0;i<700;i++){const tg=sp[i+1].clone().sub(sp[i]).normalize(),side=V3().crossVectors(tg,UP).normalize().multiplyScalar(.55);Lp.push(sp[i].clone().add(side));Rp.push(sp[i].clone().sub(side));Mp.push(sp[i].clone().add(V3(0,-.32,0)));}
const railM=new T.ShaderMaterial({uniforms:{uTime:U.uTime},
  vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform float uTime;varying vec2 vU;void main(){float s=fract(vU.x*70.-uTime*.5),p=exp(-s*14.)+exp(-(1.-s)*40.);
    float h=fract(vU.x*3.+uTime*.02);vec3 base=mix(vec3(.45,.95,1.),vec3(.95,.6,1.),.5+.5*sin(h*6.283));
    gl_FragColor=vec4(pow(base*.75+vec3(1.)*p*.6,vec3(2.2)),1.);}`});
[Lp,Rp].forEach(l=>scene.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(l,true),1400,.085,6,true),railM)));
scene.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Mp,true),700,.16,6,true),std(0x3a2a5a,{metalness:.5,roughness:.4,emissive:0x0c0618})));
const sl=new T.InstancedMesh(new T.BoxGeometry(1.45,.07,.2),std(0xf6e6ff,{emissive:0x302040,roughness:.5}),350);sl.frustumCulled=false;
const d1=new T.Object3D();
for(let i=0;i<350;i++){const p=sp[i*2],tg=sp[i*2+1].clone().sub(p);d1.position.set(p.x,p.y-.12,p.z);d1.lookAt(p.x+tg.x,p.y-.12+tg.y,p.z+tg.z);d1.updateMatrix();sl.setMatrixAt(i,d1.matrix);}
scene.add(sl);
const GN=34,gates=new T.InstancedMesh(new T.TorusGeometry(4.4,.16,8,40),new T.MeshBasicMaterial({color:0xffffff}),GN);gates.frustumCulled=false;
const gc=new T.Color(),gcols=[0xff8ad8,0x8aeaff,0xffe08a,0xc08aff];
for(let i=0;i<GN;i++){const k=20+i*20,p=sp[k],tg=sp[k+1].clone().sub(p);d1.position.set(p.x,p.y+.1,p.z);d1.rotation.set(0,0,0);d1.lookAt(p.x+tg.x,p.y+.1+tg.y,p.z+tg.z);d1.updateMatrix();gates.setMatrixAt(i,d1.matrix);gates.setColorAt(i,gc.set(gcols[i%4]).convertSRGBToLinear());}
scene.add(gates);

/* ---------- geometri-bygger med vertex-farger og en fase for svev ---------- */
function Builder(){this.p=[];this.c=[];this.b=[];this.i=[];}
Builder.prototype.v=function(x,y,z,col,ph){this.p.push(x,y,z);this.c.push(col[0],col[1],col[2]);this.b.push(ph);return this.p.length/3-1;};
Builder.prototype.add=function(geo,m,colFn,ph){const p=geo.attributes.position,base=this.p.length/3,v=V3();
  for(let k=0;k<p.count;k++){v.set(p.getX(k),p.getY(k),p.getZ(k));const c=colFn(v.clone());v.applyMatrix4(m);this.p.push(v.x,v.y,v.z);this.c.push(c[0],c[1],c[2]);this.b.push(ph);}
  if(geo.index){const ix=geo.index.array;for(let k=0;k<ix.length;k++)this.i.push(base+ix[k]);}else for(let k=0;k<p.count;k++)this.i.push(base+k);};
Builder.prototype.geo=function(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setAttribute('aB',new T.Float32BufferAttribute(this.b,1));g.setIndex(this.i);g.computeVertexNormals();return g;};
function mergeV(g0){const p=g0.attributes.position,map=new Map(),pos=[],idx=[];
  for(let i=0;i<p.count;i++){const k=Math.round(p.getX(i)*1e4)+','+Math.round(p.getY(i)*1e4)+','+Math.round(p.getZ(i)*1e4);let j=map.get(k);
    if(j===undefined){j=pos.length/3;map.set(k,j);pos.push(p.getX(i),p.getY(i),p.getZ(i));}idx.push(j);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);return g;}
const M4=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler();
const mat=(x,y,z,rx,ry,rz,sx,sy,sz)=>M4.clone().compose(V3(x,y,z),Q.clone().setFromEuler(E.set(rx,ry,rz)),V3(sx,sy===undefined?sx:sy,sz===undefined?sx:sz));
const BOB='vec3 transformed=vec3(position);transformed.y+=sin(uTime*.4+aB)*1.4;';
function bobStd(m){m.onBeforeCompile=sh=>{sh.uniforms.uTime=U.uTime;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aB;uniform float uTime;').replace('#include <begin_vertex>',BOB);};return m;}

/* ---------- svevende øyer ---------- */
const isl=new Builder(),caps=new Builder(),crys=new Builder(),falls=[],islands=[];
const sphG=mergeV(new T.IcosahedronGeometry(1,2)),stemG=new T.CylinderGeometry(.12,.2,1,7,1,true),capG=mergeV(new T.SphereGeometry(1,12,6,0,TAU,0,Math.PI/2));
const prismG=(()=>{const a=new T.CylinderGeometry(.42,.5,1.6,6,1,true);a.translate(0,.8,0);const b=new T.ConeGeometry(.42,.7,6,1,true);b.translate(0,1.95,0);
  const g=new T.BufferGeometry(),pa=[...a.attributes.position.array,...b.attributes.position.array];g.setAttribute('position',new T.Float32BufferAttribute(pa,3));
  const ia=[...a.index.array],ib=[...b.index.array].map(v=>v+a.attributes.position.count);g.setIndex([...ia,...ib]);return g;})();
const rockC=[lin(0x5a3e7e),lin(0x8a5a92),lin(0xc98a8a),lin(0xe8b294)],grass=lin(0x8ae8b8),grass2=lin(0x4ab8a8);
const canopy=[0xffa8d8,0xd8a8ff,0xa8f0d8,0xffd0a0].map(lin),glowC=[0xff6ad8,0x6ae8ff,0xffd86a,0xaa7aff].map(lin);
for(let n=0;n<18;n++){
  let x,y,z,t=0;do{const a=rr(0,TAU),d=rr(40,270);x=Math.cos(a)*d;z=Math.sin(a)*d;y=rr(6,78);t++;}while(t<60&&sp.some((p,k)=>k%6===0&&Math.hypot(p.x-x,p.y-y,p.z-z)<28));
  const r=rr(7,16),hh=r*rr(1.3,2.1),ph=rr(0,TAU),o=rr(0,90),NS=30,NR=14;
  const rim=a=>r*(1+.16*noise(Math.cos(a)*1.6+o,Math.sin(a)*1.6,o));
  /* underside: stein med lagdeling, smalner mot en spiss */
  const base=isl.p.length/3;
  for(let j=0;j<=NR;j++){const q=j/NR;for(let i=0;i<NS;i++){const a=i/NS*TAU,rad=rim(a)*Math.pow(1-q,.75)*(1+.25*noise(Math.cos(a)*2+o,q*3.5,Math.sin(a)*2)*(q>0?1:0));
    const yy=-q*hh+(q>0&&q<1?noise(Math.cos(a)*3,q*5+o,Math.sin(a)*3)*1.4:0);
    const s=Math.sin(yy*.9+noise(Math.cos(a)*1.2+o,yy*.2,Math.sin(a)*1.2)*3)*.5+.5,dep=clamp(-yy/hh,0,1);
    let c=mix3(rockC[2],rockC[3],s);c=mix3(c,mix3(rockC[0],rockC[1],s),Math.pow(dep,.7));if(j===0)c=grass2;
    isl.v(x+Math.cos(a)*rad,y+yy,z+Math.sin(a)*rad,c,ph);}}
  for(let j=0;j<NR;j++)for(let i=0;i<NS;i++){const a=base+j*NS+i,b=base+j*NS+(i+1)%NS,c=a+NS,d=b+NS;isl.i.push(a,b,c,b,d,c);}
  /* topp: kuppel med gress og blomsterflekker */
  const tb=isl.p.length/3,K=5;
  isl.v(x,y+.9,z,grass,ph);
  for(let k=1;k<=K;k++){const q=k/K;for(let i=0;i<NS;i++){const a=i/NS*TAU,rad=rim(a)*q*1.02;
    let c=mix3(grass,grass2,q*q);if(R()<.12)c=pk([lin(0xffe0f0),lin(0xfff0a0),lin(0xffb0d8)]);
    isl.v(x+Math.cos(a)*rad,y+.9*(1-q*q)+.05+noise(Math.cos(a)*q*3+o,q,Math.sin(a)*q*3)*.25,z+Math.sin(a)*rad,c,ph);}}
  for(let i=0;i<NS;i++)isl.i.push(tb,tb+1+(i+1)%NS,tb+1+i);
  for(let k=1;k<K;k++)for(let i=0;i<NS;i++){const a=tb+1+(k-1)*NS+i,b=tb+1+(k-1)*NS+(i+1)%NS,c=a+NS,d=b+NS;isl.i.push(a,b,c,b,d,c);}
  /* trær med myke kroner */
  const nt=Math.floor(rr(2,5));
  for(let k=0;k<nt;k++){const a=rr(0,TAU),d=rr(.1,.65)*r,tx=x+Math.cos(a)*d,tz=z+Math.sin(a)*d,ty=y+.9*(1-(d/r)**2),th=rr(2.5,5),cc=pk(canopy);
    isl.add(stemG,mat(tx,ty+th/2,tz,0,0,0,1,th,1),()=>lin(0xf4e2d8),ph);
    for(let m=0;m<3;m++){const s=rr(1.1,2)*(m?0.75:1);isl.add(sphG,mat(tx+rr(-.8,.8),ty+th+rr(-.3,.9)+m*.5,tz+rr(-.8,.8),0,0,0,s,s*.85,s),v=>mix3(cc,[1,1,1],clamp(v.y*.25+.15,0,.5)),ph);}}
  /* lysende sopp */
  for(let k=0;k<4;k++){const a=rr(0,TAU),d=rr(.15,.8)*r,mx=x+Math.cos(a)*d,mz=z+Math.sin(a)*d,my=y+.9*(1-(d/r)**2),s=rr(.6,1.5),gc2=pk(glowC);
    isl.add(stemG,mat(mx,my+.6*s,mz,0,0,0,s,1.2*s,s),()=>lin(0xfff4f8),ph);
    caps.add(capG,mat(mx,my+1.2*s,mz,0,0,0,.85*s,.6*s,.85*s),v=>mix3(gc2,[1,1,1],v.y*.4),ph);}
  /* krystallklynger på kanten */
  if(R()<.75){const a=rr(0,TAU),cx=x+Math.cos(a)*rim(a)*.8,cz=z+Math.sin(a)*rim(a)*.8,cc=pk(glowC);
    for(let m=0;m<5;m++){const s=rr(.6,1.6);crys.add(prismG,mat(cx+rr(-1,1),y+.2,cz+rr(-1,1),rr(-.5,.5),rr(0,TAU),rr(-.5,.5),s,s*rr(1,1.8),s),v=>mix3(cc,[1,1,1],clamp(v.y*.25,0,.6)),ph);}}
  /* foss som faller ned i skyhavet */
  if(n%2===0){const a=rr(0,TAU),rx=Math.cos(a),rz=Math.sin(a),R0=rim(a)*.98,L=y-CY+8;falls.push({x:x+rx*R0,y:y+.3,z:z+rz*R0,rx,rz,L,ph});}
  islands.push({x,y,z,r,ph});
}
const islandMesh=new T.Mesh(isl.geo(),bobStd(new T.MeshStandardMaterial({vertexColors:true,roughness:.9})));islandMesh.frustumCulled=false;scene.add(islandMesh);
const capMat=new T.ShaderMaterial({uniforms:{uTime:U.uTime},vertexColors:true,
  vertexShader:'attribute float aB;uniform float uTime;varying vec3 vC;void main(){vC=color;'+BOB+'gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);}',
  fragmentShader:'varying vec3 vC;void main(){gl_FragColor=vec4(vC*1.15,1.);}'});
const capMesh=new T.Mesh(caps.geo(),capMat);capMesh.frustumCulled=false;scene.add(capMesh);
const crysMat=new T.ShaderMaterial({uniforms:{uTime:U.uTime},vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  vertexShader:'attribute float aB;uniform float uTime;varying vec3 vC,vN,vV;void main(){vC=color;'+BOB+'vec4 mv=modelViewMatrix*vec4(transformed,1.);vN=normalize(normalMatrix*normal);vV=-mv.xyz;gl_Position=projectionMatrix*mv;}',
  fragmentShader:'uniform float uTime;varying vec3 vC,vN,vV;void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(vC*(.22+.9*f*f),1.);}'});
const crysMesh=new T.Mesh(crys.geo(),crysMat);crysMesh.frustumCulled=false;scene.add(crysMesh);
/* fosser: bånd med strømmende striper */
{const p=[],u=[],b=[],ix=[],RW=18;
  falls.forEach(f=>{const base=p.length/3,sx=-f.rz,sz=f.rx;
    for(let j=0;j<=RW;j++){const s=j/RW,out=Math.sqrt(s)*3.2+s*4,yy=f.y-s*f.L,w=1.1+s*2.2;
      for(const e of [-1,1]){p.push(f.x+f.rx*out+sx*w*e,yy,f.z+f.rz*out+sz*w*e);u.push(e*.5+.5,s*f.L);b.push(f.ph);}}
    for(let j=0;j<RW;j++){const a=base+j*2;ix.push(a,a+1,a+2,a+1,a+3,a+2);}});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setAttribute('aB',new T.Float32BufferAttribute(b,1));g.setIndex(ix);
  const m=new T.ShaderMaterial({uniforms:{uTime:U.uTime},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:'attribute float aB;uniform float uTime;varying vec2 vU;varying float vS;void main(){vU=uv;'+BOB+'transformed.y+=0.;gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);}',
    fragmentShader:`uniform float uTime;varying vec2 vU;float h(float x){return fract(sin(x*91.7)*4375.5);}
      void main(){float col=floor(vU.x*16.),st=fract(vU.y*.06-uTime*(.7+h(col)*.4)+h(col+3.)),s2=fract(vU.y*.11-uTime*1.1+h(col+7.));
      float e=smoothstep(0.,.25,vU.x)*smoothstep(1.,.75,vU.x),top=smoothstep(0.,4.,vU.y),fade=exp(-vU.y*.012);
      float a=(.18+.5*smoothstep(.55,1.,st)+.3*smoothstep(.8,1.,s2))*e*fade*top;gl_FragColor=vec4(vec3(.7,.92,1.)*a*.55,1.);}`});
  const fm=new T.Mesh(g,m);fm.frustumCulled=false;scene.add(fm);}

/* ---------- glødepunkter (lysormer, tåke ved fossene): én Points-sky ---------- */
const GLN=200,glP=new Float32Array(GLN*3),glC=new Float32Array(GLN*3),glS=new Float32Array(GLN);let glI=0;
const glG=new T.BufferGeometry();glG.setAttribute('position',new T.BufferAttribute(glP,3));glG.setAttribute('gcol',new T.BufferAttribute(glC,3));glG.setAttribute('gsz',new T.BufferAttribute(glS,1));
const glowPts=new T.Points(glG,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{map:{value:glowTex('255,255,255')},px:pxScale},
  vertexShader:'attribute float gsz;attribute vec3 gcol;varying vec3 vC;uniform float px;void main(){vC=gcol;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=min(gsz*px/max(-mv.z,.1),400.);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'uniform sampler2D map;varying vec3 vC;void main(){gl_FragColor=vec4(vC*texture2D(map,gl_PointCoord).a,1.);}'}));
glowPts.frustumCulled=false;scene.add(glowPts);
const gpt=(rgb,size,op)=>{const i=glI++;glC.set(rgb.split(',').map(v=>Math.pow(v/255,2.2)*op),i*3);glS[i]=size;return i;};
const setP=(i,x,y,z)=>{glP[i*3]=x;glP[i*3+1]=y;glP[i*3+2]=z;};
const serp=[0,1].map(j=>{const a=[];for(let k=0;k<46;k++)a.push(gpt(k%2?(j?'255,230,120':'255,120,220'):(j?'170,120,255':'120,230,255'),6-k*.09,.85-k*.012));return a;});
falls.forEach(f=>{const i=gpt('255,220,240',34,.35);setP(i,f.x+f.rx*7,CY+3,f.z+f.rz*7);});

/* ---------- skyputer langs banen ---------- */
{const n=46,pos=new Float32Array(n*3),sz=new Float32Array(n);
  for(let i=0;i<n;i++){const p=sp[Math.floor(R()*700)],a=rr(0,TAU),d=rr(18,70);pos.set([p.x+Math.cos(a)*d,CY+rr(2,14),p.z+Math.sin(a)*d],i*3);sz[i]=rr(40,90);}
  const pc=document.createElement('canvas');pc.width=pc.height=128;const x=pc.getContext('2d');
  for(let i=0;i<9;i++){const px=64+rr(-26,26),py=70+rr(-14,10),r=rr(22,40),g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('gsz',new T.BufferAttribute(sz,1));
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{map:{value:new T.CanvasTexture(pc)},px:pxScale,uSun:{value:SUN}},
    vertexShader:'attribute float gsz;uniform float px;uniform vec3 uSun;varying float vA;varying vec3 vC;void main(){vec4 w=modelMatrix*vec4(position,1.);vec3 d=normalize(w.xyz-cameraPosition);float dist=length(w.xyz-cameraPosition);vA=smoothstep(10.,45.,dist)*(1.-smoothstep(500.,900.,dist));vC=mix(vec3(.85,.55,.8),vec3(1.,.8,.7),pow(max(dot(d,uSun),0.),3.));vec4 mv=viewMatrix*w;gl_PointSize=min(gsz*px/max(-mv.z,.1),500.);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform sampler2D map;varying float vA;varying vec3 vC;void main(){float a=texture2D(map,gl_PointCoord).a*vA;gl_FragColor=vec4(pow(vC,vec3(2.2)),a*.8);}'});
  const pu=new T.Points(g,m);pu.frustumCulled=false;scene.add(pu);}

/* ---------- himmelhvaler ---------- */
function whaleGeo(){
  const b=new Builder(),NS=20,NZ=30,back=lin(0x3a3a8c),belly=lin(0xe6d6f6);
  for(let j=0;j<=NZ;j++){const u=j/NZ,z=u*2-1,r=.27*Math.pow(u,.45)*Math.pow(1-u,.38)*2.1*(1-.12*Math.exp(-Math.pow((u-.78)/.06,2)))+.004;
    for(let i=0;i<NS;i++){const a=i/NS*TAU,cy=Math.sin(a),k=clamp(-cy*1.4+.2,0,1),gro=cy<-.3&&u>.45?.85+.15*Math.sin(a*30):1;
      b.v(Math.cos(a)*r,cy*r*.86,z,mix3(back,belly,k).map(c=>c*gro),0);}}
  for(let j=0;j<NZ;j++)for(let i=0;i<NS;i++){const a=j*NS+i,c=j*NS+(i+1)%NS;b.i.push(a,a+NS,c,c,a+NS,c+NS);}
  const fs=new T.Shape();fs.moveTo(0,0);fs.bezierCurveTo(.12,-.05,.3,-.02,.42,.06);fs.bezierCurveTo(.3,-.1,.12,-.16,0,-.1);fs.bezierCurveTo(-.12,-.16,-.3,-.1,-.42,.06);fs.bezierCurveTo(-.3,-.02,-.12,-.05,0,0);
  const fl=new T.ExtrudeGeometry(fs,{depth:.02,bevelEnabled:false,curveSegments:8});fl.rotateX(Math.PI/2);
  b.add(fl,mat(0,0,-.98,0,0,0,1),()=>back,0);
  const fin=mergeV(new T.SphereGeometry(1,12,8));
  [-1,1].forEach(s=>b.add(fin,mat(s*.36,-.1,.36,.25,s*.6,s*.45,.42,.025,.11),()=>mix3(back,belly,.4),0));
  const g=b.geo();g.deleteAttribute('aB');return g;
}
const wg=whaleGeo();
const whales=[[230,92,.02,0],[300,120,.016,2.1],[118,98,-.024,4.2]].map(([Rw,y,s,ph],i)=>{
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.6,emissive:C(0x120826)});const u={value:0};
  m.onBeforeCompile=sh=>{sh.uniforms.uT=u;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;').replace('#include <begin_vertex>',
    'vec3 transformed=vec3(position);float tw=smoothstep(.35,-1.,position.z);transformed.y+=sin(uT*1.1-position.z*2.2)*.09*tw;transformed.x+=sin(uT*.55-position.z*1.5)*.02;');};
  const w=new T.Mesh(wg,m);w.scale.setScalar(i===2?17:22);scene.add(w);
  const n=26,pp=new Float32Array(n*3);for(let k=0;k<n;k++){const z=rr(-.6,.8),a=rr(.3,2.8)*(R()<.5?1:-1);pp.set([Math.sin(a)*.2,Math.cos(a)*.15,z],k*3);}
  const sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(pp,3));
  const spots=new T.Points(sg,new T.PointsMaterial({map:glowTex('140,230,255'),size:1.6,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.9}));spots.scale.setScalar(1/w.scale.x);w.add(spots);
  sg.scale(w.scale.x,w.scale.x,w.scale.x);
  return{w,u,R:Rw,y,sp:s,ph};});

/* ---------- vogna ---------- */
const cart=new T.Group();
{const sh=new T.Shape(),W=.85,L=1.5,rd=.35;sh.moveTo(-W+rd,-L);sh.lineTo(W-rd,-L);sh.quadraticCurveTo(W,-L,W,-L+rd);sh.lineTo(W,L-rd);sh.quadraticCurveTo(W,L+.25,0,L+.4);sh.quadraticCurveTo(-W,L+.25,-W,L-rd);sh.lineTo(-W,-L+rd);sh.quadraticCurveTo(-W,-L,-W+rd,-L);
  const g=new T.ExtrudeGeometry(sh,{depth:.45,bevelEnabled:true,bevelSize:.08,bevelThickness:.08,bevelSegments:3,curveSegments:8});g.rotateX(Math.PI/2);
  const body=new T.Mesh(g,std(0xd0408a,{emissive:0x3a0a26,metalness:.3,roughness:.35}));body.position.set(0,-.95,.2);
  const trim=new T.Mesh(new T.TorusGeometry(.95,.04,6,40),std(0xffd27a,{metalness:.8,roughness:.3,emissive:0x302008}));trim.rotation.x=Math.PI/2;trim.scale.set(.95,1.7,1);trim.position.set(0,-.92,.25);
  const bar=new T.Mesh(new T.CylinderGeometry(.05,.05,1.4,8).rotateZ(Math.PI/2),std(0xffe0a0,{metalness:.8,roughness:.3}));bar.position.set(0,-.55,-.55);
  cart.add(body,trim,bar);}

const lant=parallaxDust(420,160,1.1,'255,200,130',.75);scene.add(lant);
const fire=parallaxDust(600,60,.3,'160,255,235',.9);scene.add(fire);
scene.add(new T.HemisphereLight(C(0xffc8e8),C(0x6a3a8a),1.05));
const sunL=new T.DirectionalLight(C(0xffc89a),1.5);sunL.position.copy(SUN).multiplyScalar(400);scene.add(sunL);

const orbs=[];for(let i=0;i<8;i++){const p=sp[30+i*84];orbs.push(V3(p.x+rr(-.8,.8),p.y+2.4,p.z+rr(-.8,.8)));}
let s=.02,yawS=0,roll=0;{const tg=curve.getTangentAt(s);yawS=Math.atan2(-tg.x,-tg.z);}
return{scene,audio:'coaster',start:[0,0,0],orbs,rigObjects:[cart],noMove:true,post:{bloom:.5},
  help:'Len deg tilbake: banen kjører selv. Se ned for å bremse. Fang 8 stjerner langs sporet, og se etter hvalene over skyene.',
  debug:{curve,islands,whales,sea},
  update(t,dt){
    U.uTime.value=t;
    const p=curve.getPointAt(s),tg=curve.getTangentAt(s);
    const v=clamp(10+(hmax-p.y)*.95,9,36)*X.brake();STATE.speed=v;
    s=(s+v*dt/LEN)%1;
    rig.position.set(p.x,p.y+1.15,p.z);
    let d=Math.atan2(-tg.x,-tg.z)-yawS;d=Math.atan2(Math.sin(d),Math.cos(d));const step=d*Math.min(1,dt*6);yawS+=step;
    const rate=dt>0?step/dt:0;roll+=(clamp(Math.atan(rate*v/9.8)*.6,-.45,.45)-roll)*Math.min(1,dt*3);
    rig.rotation.y=yawS;rig.rotation.x=Math.asin(clamp(tg.y,-1,1))*.5;rig.rotation.z=roll;
    sea.position.x=rig.position.x;sea.position.z=rig.position.z;planet.rotation.y+=dt*.01;
    whales.forEach(w=>{const a=t*w.sp+w.ph,dir=Math.sign(w.sp);w.u.value=t+w.ph;
      w.w.position.set(Math.cos(a)*w.R,w.y+Math.sin(t*.25+w.ph)*6,Math.sin(a)*w.R);
      w.w.rotation.set(Math.sin(t*.25+w.ph+1.2)*.08,-a+(dir<0?Math.PI:0),Math.sin(t*.3)*.05);});
    serp.forEach((sg,j)=>sg.forEach((i,k)=>{const a=t*(.16+j*.05)-k*.07+j*3;setP(i,Math.cos(a)*(150+j*40)+Math.sin(a*3)*15,52+j*32+Math.sin(a*2.3+j)*26,Math.sin(a*1.3)*(130+j*45)+Math.cos(a*2)*12);}));
    glG.attributes.position.needsUpdate=true;
    lant.userData.step(rig.position,2,t);fire.userData.step(rig.position,.3,t);
  }};
};
