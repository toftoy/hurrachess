/* Havdypet: et korallrev med stimer, tare, hval, manta og skilpadde.
   Lastes av index.html og kalles som buildHavdypet(X), der X er hjelpere fra hovedskriptet. */
window.buildHavdypet=function(X){
'use strict';
const {T,C,TAU,clamp,glowTex,glowSprite,std,bas,rig,causticTex,parallaxDust,discover}=X;
let seed=7719;
const R=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const rr=(a,b)=>a+R()*(b-a),rnd=(a,b)=>a+Math.random()*(b-a),V3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const lerp=(a,b,t)=>a+(b-a)*t,mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const lin=h=>{const c=new T.Color(h).convertSRGBToLinear();return[c.r,c.g,c.b];};

const U={uTime:{value:0},uCaus:{value:null}};
const ctex=causticTex();U.uCaus.value=ctex;

/* ---------- geometri-bygger: flett mange biter inn i én BufferGeometry med farger ---------- */
function Builder(){this.p=[];this.c=[];this.i=[];}
Builder.prototype.v=function(x,y,z,col){this.p.push(x,y,z);this.c.push(col[0],col[1],col[2]);return this.p.length/3-1;};
Builder.prototype.add=function(geo,m,colFn){
  const g=geo.index?geo:geo,p=g.attributes.position,base=this.p.length/3,v=V3();
  for(let k=0;k<p.count;k++){v.set(p.getX(k),p.getY(k),p.getZ(k));const lo=v.clone();v.applyMatrix4(m);const c=colFn(lo,v,k);this.p.push(v.x,v.y,v.z);this.c.push(c[0],c[1],c[2]);}
  if(g.index){const ix=g.index.array;for(let k=0;k<ix.length;k++)this.i.push(base+ix[k]);}else for(let k=0;k<p.count;k++)this.i.push(base+k);
};
Builder.prototype.geo=function(normals=true){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setIndex(this.i);if(normals)g.computeVertexNormals();return g;};
function mergeV(g0){const p=g0.attributes.position,map=new Map(),pos=[],idx=[];
  for(let i=0;i<p.count;i++){const k=Math.round(p.getX(i)*1e4)+','+Math.round(p.getY(i)*1e4)+','+Math.round(p.getZ(i)*1e4);let j=map.get(k);
    if(j===undefined){j=pos.length/3;map.set(k,j);pos.push(p.getX(i),p.getY(i),p.getZ(i));}idx.push(j);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);return g;}
const M4=new T.Matrix4(),Q=new T.Quaternion(),S3=V3(),P3=V3(),E=new T.Euler();
const mat=(x,y,z,rx,ry,rz,sx,sy,sz)=>M4.compose(P3.set(x,y,z),Q.setFromEuler(E.set(rx,ry,rz)),S3.set(sx,sy===undefined?sx:sy,sz===undefined?sx:sz)).clone();

/* ---------- felles shader-biter: verdensposisjon, lysmønster (kaustikk) og svai ---------- */
const VWP=['#include <common>','#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform float uTime;'];
function sway(kind){ /* 0 ingen, 1 tare/vifte (høyde), 2 anemone-tentakler */
  if(!kind)return'';
  return `
  #ifdef USE_INSTANCING
  vec3 ip=vec3(instanceMatrix[3].x,instanceMatrix[3].y,instanceMatrix[3].z);
  #else
  vec3 ip=vec3(0.);
  #endif
  float ph=ip.x*.37+ip.z*.29;float hh=max(transformed.y,0.);
  ${kind===1?`float k=hh*hh*.012;transformed.x+=sin(uTime*.7+ph+hh*.25)*k*1.3+k*.6;transformed.z+=cos(uTime*.55+ph*1.3+hh*.2)*k;`:
  `float k=hh*hh*1.6;transformed.x+=sin(uTime*1.3+ph+transformed.z*3.)*k*.6;transformed.z+=cos(uTime*1.1+ph+transformed.x*3.)*k*.6;`}`;
}
function reef(m,o={}){ /* MeshStandardMaterial med kaustikk ovenfra og valgfri svai */
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace(...VWP).replace('#include <begin_vertex>','#include <begin_vertex>'+sway(o.sway||0))
      .replace('#include <project_vertex>','#include <project_vertex>\n#ifdef USE_INSTANCING\nvWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal);\n#else\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*objectNormal);\n#endif');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform float uTime;uniform sampler2D uCaus;')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      {vec2 q=vWP.xz;float a1=texture2D(uCaus,q*.045+vec2(uTime*.011,uTime*.007)).a,a2=texture2D(uCaus,q*.058-vec2(uTime*.008,-uTime*.012)).a;
       float cs=smoothstep(.15,.9,a1*a2*3.2)*clamp(vWN.y*.8+.3,0.,1.)*(1.-smoothstep(4.,22.,vWP.y+8.));
       totalEmissiveRadiance+=vec3(.55,.85,.95)*cs*${(o.caus||.5).toFixed(2)}*diffuseColor.rgb*2.2;
       ${o.glow?`totalEmissiveRadiance+=diffuseColor.rgb*${o.glow.toFixed(2)};`:''}}`);
  };
  return m;
}
const vc=(o={})=>reef(new T.MeshStandardMaterial(Object.assign({vertexColors:true,roughness:.85,metalness:0},o.mat||{})),o);

/* ---------- scene, lys, himmel ---------- */
const scene=new T.Scene();const HZ=C(0x0b4a6b);scene.background=HZ.clone();scene.fog=new T.FogExp2(HZ.clone(),.024);
scene.add(new T.HemisphereLight(C(0x7fd6ff),C(0x2a3a2a),.75));
const sun=new T.DirectionalLight(C(0xdff6ff),1.15);sun.position.set(12,60,18);scene.add(sun);
const dome=new T.Mesh(new T.SphereGeometry(420,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{uHz:{value:HZ},uTime:U.uTime},
  vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 vD;uniform vec3 uHz;uniform float uTime;void main(){float y=vD.y;
    vec3 deep=vec3(.002,.016,.04),up=vec3(.06,.35,.55);vec3 c=mix(uHz,deep,smoothstep(0.,-.6,y));c=mix(c,up,smoothstep(.05,.75,y));
    float sw=smoothstep(.78,.98,y);c+=vec3(.35,.6,.7)*sw*(.55+.25*sin(uTime*.6+vD.x*40.)*sin(uTime*.45+vD.z*37.));
    gl_FragColor=vec4(c,1.);}`}));
dome.renderOrder=-1;scene.add(dome);
/* overflaten sett nedenfra: lyse krusninger som blir mørkere utover */
const surf=new T.Mesh(new T.PlaneGeometry(600,600,1,1).rotateX(Math.PI/2),new T.ShaderMaterial({transparent:true,depthWrite:false,fog:false,uniforms:{uCaus:U.uCaus,uTime:U.uTime,uHz:{value:HZ}},
  vertexShader:'varying vec3 vWP;void main(){vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:`varying vec3 vWP;uniform sampler2D uCaus;uniform float uTime;uniform vec3 uHz;void main(){
    float d=distance(cameraPosition.xz,vWP.xz);float a=texture2D(uCaus,vWP.xz*.02+uTime*.006).a*.6+texture2D(uCaus,vWP.xz*.031-uTime*.008).a*.4;
    float f=exp(-d*.012);vec3 c=mix(uHz*.9,vec3(.4,.8,.95),f*.7)+vec3(.5,.8,.9)*a*f*.6;gl_FragColor=vec4(c,mix(.0,.85,smoothstep(0.,.25,f)));}`}));
surf.position.y=24;scene.add(surf);

/* ---------- havbunn: sand med ribber og kaustikk ---------- */
const floorY=(x,z)=>-8+Math.sin(x*.09)*1.2+Math.cos(z*.07)*1.1+Math.sin((x+z)*.21)*.35;
{
  const fg=new T.PlaneGeometry(500,500,120,120).rotateX(-Math.PI/2),fp=fg.attributes.position;
  for(let i=0;i<fp.count;i++)fp.setY(i,floorY(fp.getX(i),fp.getZ(i)));fg.computeVertexNormals();
  const m=new T.MeshStandardMaterial({color:C(0xa8946c),roughness:1});
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace(...VWP).replace('#include <project_vertex>','#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform float uTime;uniform sampler2D uCaus;')
    .replace('#include <color_fragment>',`#include <color_fragment>
      vec2 q=vWP.xz;float n1=texture2D(uCaus,q*.011).a,n2=texture2D(uCaus,q*.0037+.3).a;
      diffuseColor.rgb*=.78+.3*n2-.12*n1;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.82,.86,.8),smoothstep(.3,.8,n2));`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {float d=distance(cameraPosition,vWP);float w=q.x*.9+q.y*.35+sin(q.y*.23)*2.5+sin(q.x*.11)*1.7;
       float r=cos(w*2.2)*.5+cos(w*4.7+q.y*.6)*.15;vec3 pw=vec3(r*.9,0.,r*.35)*.6*(1.-smoothstep(10.,45.,d));normal=normalize(normal+mat3(viewMatrix)*pw);}`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      {float a1=texture2D(uCaus,q*.045+vec2(uTime*.011,uTime*.007)).a,a2=texture2D(uCaus,q*.058-vec2(uTime*.008,-uTime*.012)).a;
       float cs=smoothstep(.15,.9,a1*a2*3.2);totalEmissiveRadiance+=vec3(.5,.8,.85)*cs*.24;}`);
  };
  scene.add(new T.Mesh(fg,m));
}

/* ---------- steiner: myke, med begroing ---------- */
{
  const geos=[0,1,2].map(v=>{seed=300+v*11;const g=mergeV(new T.IcosahedronGeometry(1,2)),p=g.attributes.position,o=rr(0,9);
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=1+.25*Math.sin(x*2.1+o)*Math.cos(z*1.7+y*1.3)+.1*Math.sin(y*4.3+x*3.1);p.setXYZ(i,x*n,(y>0?y*.65:y*.3)*n,z*n);}
    g.computeVertexNormals();const nm=g.attributes.normal,col=[],r0=lin(0x3d4a52),mo=lin(0x4f6a3a),pu=lin(0x6a4a6e);
    for(let i=0;i<p.count;i++){const up=nm.getY(i),t=clamp(up*1.3-.1,0,1),w=Math.sin(p.getX(i)*5+p.getZ(i)*4)*.5+.5;let c=mix3(r0,mo,t*.7);c=mix3(c,pu,(1-t)*w*.35);col.push(...c);}
    g.setAttribute('color',new T.Float32BufferAttribute(col,3));return g;});
  const rm=vc({caus:.7}),dm=new T.Object3D();
  geos.forEach((g,v)=>{const n=14,m=new T.InstancedMesh(g,rm,n);seed=900+v;
    for(let i=0;i<n;i++){const a=rr(0,TAU),d=rr(10,90),x=Math.cos(a)*d,z=Math.sin(a)*d,s=rr(.9,3.6);dm.position.set(x,floorY(x,z)-.2*s,z);dm.rotation.set(rr(-.2,.2),rr(0,TAU),rr(-.2,.2));dm.scale.set(s*rr(.8,1.3),s,s*rr(.8,1.3));dm.updateMatrix();m.setMatrixAt(i,dm.matrix);}
    scene.add(m);});
}

/* ---------- korallrev ---------- */
const reefSpots=[];{seed=42;for(let k=0;k<9;k++){const a=k/9*TAU+rr(-.3,.3),d=rr(9,34);reefSpots.push({x:Math.cos(a)*d,z:Math.sin(a)*d-4});}reefSpots.push({x:3,z:-9});}
function nearReef(spread){const s=reefSpots[Math.floor(R()*reefSpots.length)],a=rr(0,TAU),d=Math.pow(R(),.7)*spread;return[s.x+Math.cos(a)*d,s.z+Math.sin(a)*d];}
/* hjortetakk-korall: forgreinede rør */
function stagGeo(sd,c0,c1){seed=sd;const B=new Builder(),cyl=new T.CylinderGeometry(.75,1,1,8,1,true);
  const grow=(x,y,z,dx,dy,dz,r,len,depth)=>{const L=Math.hypot(dx,dy,dz);dx/=L;dy/=L;dz/=L;
    const q=new T.Quaternion().setFromUnitVectors(V3(0,1,0),V3(dx,dy,dz)),m=new T.Matrix4().compose(V3(x+dx*len/2,y+dy*len/2,z+dz*len/2),q,V3(r,len,r));
    const t0=depth/4;B.add(cyl,m,(lo)=>mix3(c0,c1,clamp(t0+(lo.y+.5)*.25,0,1)));
    const ex=x+dx*len,ey=y+dy*len,ez=z+dz*len;
    if(depth>=3){B.add(new T.SphereGeometry(1,6,4),new T.Matrix4().compose(V3(ex,ey,ez),q,V3(r*.75,r*.75,r*.75)),()=>mix3(c1,[1,1,1],.25));return;}
    const n=depth===0?5:(R()<.35?3:2);for(let k=0;k<n;k++){const a=rr(0,TAU),sp=rr(.35,.8);grow(ex,ey,ez,dx+Math.cos(a)*sp,dy+rr(.1,.4),dz+Math.sin(a)*sp,r*.72,len*rr(.7,.9),depth+1);}};
  grow(0,0,0,0,1,0,.06,.42,0);return B.geo();}
/* hjernekorall: halvkule med bukter */
function brainGeo(sd,c0,c1){seed=sd;const g=mergeV(new T.IcosahedronGeometry(1,3)),p=g.attributes.position,col=[],o=rr(0,9);
  for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const gr=Math.sin(x*9+Math.sin(z*7+o)*1.6)*Math.sin(z*8+Math.sin(x*6)*1.4);const n=1+.05*gr;y=y>0?y*.72:y*.15;p.setXYZ(i,x*n,y*n,z*n);col.push(...mix3(c0,c1,.5+.5*gr));}
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();return g;}
/* gorgonvifte: flatt nett av greiner, tegnes fra begge sider */
function fanGeo(sd,c0,c1){seed=sd;const B=new Builder();
  const br=(x,y,a,len,w,d)=>{const ex=x+Math.sin(a)*len,ey=y+Math.cos(a)*len,nx=Math.cos(a)*w,ny=-Math.sin(a)*w,c=mix3(c0,c1,d/5),c2=mix3(c0,c1,(d+1)/5);
    const i0=B.v(x-nx,y-ny,0,c),i1=B.v(x+nx,y+ny,0,c),i2=B.v(ex+nx*.7,ey+ny*.7,0,c2),i3=B.v(ex-nx*.7,ey-ny*.7,0,c2);B.i.push(i0,i1,i2,i0,i2,i3);
    if(d<5){const n=d<1?3:2;for(let k=0;k<n;k++)br(ex,ey,a+rr(-.7,.7)*(k?1:-1),len*rr(.7,.85),w*.72,d+1);}};
  br(0,0,0,.45,.05,0);return B.geo();}
/* anemone: fot + mange tentakler som svaier */
function anemGeo(sd,c0,c1){seed=sd;const B=new Builder(),cone=new T.ConeGeometry(1,1,4,1,true);
  B.add(new T.CylinderGeometry(.22,.26,.25,10),mat(0,.12,0,0,0,0,1),()=>c0);
  for(let k=0;k<46;k++){const a=rr(0,TAU),d=Math.sqrt(R())*.2,ln=rr(.28,.45),tilt=d*2.4+rr(0,.25);
    const q=new T.Quaternion().setFromAxisAngle(V3(Math.sin(a),0,-Math.cos(a)),tilt),dv=V3(0,1,0).applyQuaternion(q);
    B.add(cone,new T.Matrix4().compose(V3(Math.cos(a)*d+dv.x*ln/2,.25+dv.y*ln/2,Math.sin(a)*d+dv.z*ln/2),q,V3(.028,ln,.028)),(lo)=>mix3(c0,c1,clamp(lo.y+.5,0,1)));}
  return B.geo();}
/* rørsvamp: åpne rør i en klynge */
function tubeGeo(sd,c0,c1){seed=sd;const B=new Builder(),cyl=new T.CylinderGeometry(1,.8,1,9,3,true);
  for(let k=0;k<5;k++){const a=rr(0,TAU),d=k?rr(.12,.3):0,h=rr(.5,1.3),r=rr(.07,.12);B.add(cyl,mat(Math.cos(a)*d,h/2,Math.sin(a)*d,rr(-.15,.15),0,rr(-.15,.15),r,h,r),(lo)=>mix3(c0,c1,clamp(lo.y+.5,0,1)));}
  return B.geo();}
const reefMeshes=[];
function plantReef(geo,m,n,spread,sc,yo=0){const im=new T.InstancedMesh(geo,m,n),dm=new T.Object3D();
  for(let i=0;i<n;i++){const [x,z]=nearReef(spread),s=rr(sc[0],sc[1]);dm.position.set(x,floorY(x,z)+yo*s,z);dm.rotation.set(rr(-.12,.12),rr(0,TAU),rr(-.12,.12));dm.scale.setScalar(s);dm.updateMatrix();im.setMatrixAt(i,dm.matrix);}
  scene.add(im);reefMeshes.push(im);return im;}
const corM=vc({caus:.6}),fanM=vc({sway:1,caus:.4,mat:{side:T.DoubleSide}}),anM=vc({sway:2,caus:.3,glow:.06}),tubeM=vc({caus:.4,mat:{side:T.DoubleSide}});
[[0xd9825b,0xffc9a3],[0xb56fb0,0xf0c2ee],[0xe0b24a,0xfff0b0]].forEach(([a,b],k)=>plantReef(stagGeo(11+k*5,lin(a),lin(b)),corM,18,7,[.8,1.6]));
[[0x8f9a4a,0xd6d08a],[0x9a6a4e,0xe0b08a],[0x5a6a5a,0x9aa88a]].forEach(([a,b],k)=>plantReef(brainGeo(31+k,lin(a),lin(b)),corM,9,7,[.5,1.2],-.05));
[[0x9a2f55,0xe46aa0],[0x7a3aa0,0xc48ae8]].forEach(([a,b],k)=>plantReef(fanGeo(51+k,lin(a),lin(b)),fanM,10,8,[1.2,2.1]));
[[0x6a3a8a,0xe8a0ff],[0x2a7a6a,0x9affe0],[0xa04a30,0xffb080]].forEach(([a,b],k)=>plantReef(anemGeo(71+k,lin(a),lin(b)),anM,8,6,[1.1,1.8]));
[[0xb85a2a,0xffa860],[0x5a3a8a,0xa080e0]].forEach(([a,b],k)=>plantReef(tubeGeo(91+k,lin(a),lin(b)),tubeM,9,8,[1,1.8]));
/* sjøstjerner og kråkeboller på sanden */
{const B=new Builder(),n=5,c=lin(0xd8582f),c2=lin(0xf2a060),cen=B.v(0,.05,0,c2);const rim=[];
 for(let k=0;k<n*2;k++){const a=k/(n*2)*TAU,r=k%2?.12:.5;rim.push(B.v(Math.cos(a)*r,k%2?.04:.015,Math.sin(a)*r,k%2?c2:c));}
 for(let k=0;k<n*2;k++)B.i.push(cen,rim[(k+1)%(n*2)],rim[k]);
 const im=new T.InstancedMesh(B.geo(),vc({caus:.8}),40),dm=new T.Object3D();seed=5;
 for(let i=0;i<40;i++){const a=rr(0,TAU),d=rr(4,60),x=Math.cos(a)*d,z=Math.sin(a)*d;dm.position.set(x,floorY(x,z)+.02,z);dm.rotation.set(0,rr(0,TAU),0);dm.scale.setScalar(rr(.4,.8));dm.updateMatrix();im.setMatrixAt(i,dm.matrix);}scene.add(im);
 const ug=new T.IcosahedronGeometry(.18,1),UB=new Builder(),sp=new T.ConeGeometry(.012,.28,3);UB.add(ug,mat(0,0,0,0,0,0,1),()=>lin(0x2a1838));
 const up=ug.attributes.position;for(let k=0;k<up.count;k+=3){const d=V3(up.getX(k),up.getY(k),up.getZ(k)).normalize();if(d.y<-.2)continue;const q=new T.Quaternion().setFromUnitVectors(V3(0,1,0),d);UB.add(sp,new T.Matrix4().compose(d.clone().multiplyScalar(.27),q,V3(1,1,1)),()=>lin(0x3a2050));}
 const um=new T.InstancedMesh(UB.geo(),vc({caus:.5}),30);for(let i=0;i<30;i++){const [x,z]=nearReef(9);dm.position.set(x,floorY(x,z)+.08,z);dm.rotation.set(0,rr(0,3),0);dm.scale.setScalar(rr(.7,1.3));dm.updateMatrix();um.setMatrixAt(i,dm.matrix);}scene.add(um);}

/* ---------- tare: høye bånd med blader, ett instansiert mesh ---------- */
{
  const B=new Builder(),Hh=11,c0=lin(0x4a4a1e),c1=lin(0x9a8a3a),seg=14;seed=77;
  const st=[];for(let k=0;k<=seg;k++){const y=k/seg*Hh,w=.05*(1-k/seg*.5);st.push([B.v(-w,y,0,mix3(c0,c1,k/seg*.6)),B.v(w,y,0,mix3(c0,c1,k/seg*.6))]);}
  for(let k=0;k<seg;k++){const a=st[k],b=st[k+1];B.i.push(a[0],a[1],b[1],a[0],b[1],b[0]);}
  for(let k=2;k<seg;k++){const y=k/seg*Hh,side=k%2?1:-1,L=rr(1.1,1.8)*(1-k/seg*.35),wd=rr(.16,.24),c=mix3(c0,c1,.4+k/seg*.5),cc=mix3(c,[.95,.85,.4],.25);
    const ang=rr(-.4,.4);const pts=[];for(let j=0;j<=5;j++){const t=j/5,x=side*t*L*Math.cos(ang),z=t*L*Math.sin(ang),yy=y+t*L*.45-t*t*L*.3,ww=wd*Math.sin(Math.PI*Math.min(1,t*1.1+.05));pts.push([B.v(x,yy+ww,z,cc),B.v(x,yy-ww,z,c)]);}
    for(let j=0;j<5;j++){const a=pts[j],b=pts[j+1];B.i.push(a[0],a[1],b[1],a[0],b[1],b[0]);}}
  const g=B.geo();const m=vc({sway:1,caus:.3,mat:{side:T.DoubleSide,roughness:.7}});
  const n=70,im=new T.InstancedMesh(g,m,n),dm=new T.Object3D();
  for(let i=0;i<n;i++){let x,z;const a=rr(0,TAU);if(i<40){const c=[[-22,-20],[18,10],[-8,22]][i%3];x=c[0]+Math.cos(a)*rr(0,9);z=c[1]+Math.sin(a)*rr(0,9);}else{const d=rr(8,70);x=Math.cos(a)*d;z=Math.sin(a)*d;}
    dm.position.set(x,floorY(x,z)-.1,z);dm.rotation.set(0,rr(0,TAU),0);dm.scale.set(1,rr(.7,1.5),1);dm.updateMatrix();im.setMatrixAt(i,dm.matrix);}
  scene.add(im);
}

/* ---------- fisk: prosedyrisk kropp, finner, øyne, svømmebevegelse i shaderen ---------- */
function fishGeo(sp){
  const B=new Builder(),{L,H,W}=sp,NU=sp.nu||16,NV=sp.nv||12,z0=L/2,zt=-L*.32,rings=[];
  for(let u=0;u<=NU;u++){const s=u/NU,z=z0-(z0-zt)*s,sp2=.06+.9*s,h=H*Math.pow(4*sp2*(1-sp2),.55)*(1-.55*Math.pow(s,4)),w=W*h/H,ring=[];
    for(let v=0;v<NV;v++){const a=v/NV*TAU,y=Math.sin(a)*h/2-(sp.belly||0)*h*Math.max(0,-Math.sin(a))*.3,x=Math.cos(a)*w/2;ring.push(B.v(x,y,z,sp.col(s,Math.sin(a),Math.cos(a))));}rings.push(ring);}
  const nose=B.v(0,0,z0+L*.03,sp.col(0,0,1));for(let v=0;v<NV;v++)B.i.push(nose,rings[0][v],rings[0][(v+1)%NV]);
  for(let u=0;u<NU;u++)for(let v=0;v<NV;v++){const a=rings[u][v],b=rings[u][(v+1)%NV],c=rings[u+1][v],d=rings[u+1][(v+1)%NV];B.i.push(a,c,b,b,c,d);}
  const tailEnd=B.v(0,0,zt-.01,sp.col(1,0,1));for(let v=0;v<NV;v++)B.i.push(tailEnd,rings[NU][(v+1)%NV],rings[NU][v]);
  const fin=(pts,col)=>{[1,-1].forEach(sd=>{const ids=pts.map(p=>B.v(p[0]+sd*.002,p[1],p[2],col));for(let k=1;k<ids.length-1;k++)sd>0?B.i.push(ids[0],ids[k],ids[k+1]):B.i.push(ids[0],ids[k+1],ids[k]);});};
  const hp=H*.2,TL=sp.tailL||L*.32,TH=sp.tailH||H*.65,fk=sp.fork===undefined?.45:sp.fork;
  fin([[0,0,zt+.02],[0,hp,zt],[0,TH,zt-TL],[0,0,zt-TL*fk],[0,-TH,zt-TL],[0,-hp,zt]],sp.finC||sp.col(1,.5,0));
  const dz=sp.dorsal||[.25,.62,.35];fin([[0,H*.45,z0-(z0-zt)*dz[0]],[0,H*.5+H*dz[2],z0-(z0-zt)*(dz[0]+.12)],[0,H*(.5+dz[2]*.6),z0-(z0-zt)*dz[1]],[0,H*.32,z0-(z0-zt)*(dz[1]+.06)]],sp.finC||sp.col(.4,1,0));
  if(sp.anal)fin([[0,-H*.4,z0-(z0-zt)*.55],[0,-H*.75,z0-(z0-zt)*.72],[0,-H*.25,z0-(z0-zt)*.82]],sp.finC||sp.col(.6,-1,0));
  const eye=new T.OctahedronGeometry(1,sp.nu&&sp.nu<12?0:1),ez=z0-L*.12,ey=H*.1,ew=W*.36;
  [1,-1].forEach(sd=>{B.add(eye,mat(sd*ew,ey,ez,0,0,0,H*.085,H*.085,H*.06),()=>[.92,.9,.8]);B.add(eye,mat(sd*(ew+H*.03),ey,ez+H*.005,0,0,0,H*.055,H*.055,H*.04),()=>[.01,.01,.015]);});
  return B.geo();
}
function fishMat(freq,amp,L){const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.15,side:T.DoubleSide});
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);sh.uniforms.uF={value:freq};sh.uniforms.uA={value:amp};sh.uniforms.uL={value:L};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime,uF,uA,uL;').replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
      float ph=instanceMatrix[3].x*1.7+instanceMatrix[3].y*2.3+instanceMatrix[3].z*1.3;
      #else
      float ph=0.;
      #endif
      float tl=clamp(.35-transformed.z/uL,0.,1.6);transformed.x+=sin(uTime*uF+ph-transformed.z/uL*5.)*uA*uL*(tl*tl+.04);`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.07;');};
  return m;}
const band=(s,c,w)=>Math.abs(s-c)<w;
const SPECIES={
  sardine:{nu:9,nv:7,L:.5,H:.11,W:.07,fork:.6,belly:0,col:(s,y)=>{const b=lin(0x1f4a6a),m=lin(0x8fb8c8),w=lin(0xe8eef2);return y>.3?mix3(m,b,(y-.3)/.7):mix3(w,m,clamp(y+.5,0,1)*.8);},finC:lin(0x6a8aa0)},
  clown:{L:.3,H:.15,W:.08,fork:.05,tailL:.09,tailH:.08,anal:1,dorsal:[.2,.7,.3],col:(s,y)=>{const o=lin(0xff7a1a),w=lin(0xf8f8f0),k=lin(0x101010);
    for(const c of [.2,.52,.86]){const d=Math.abs(s-c),bw=c>.8?.04:.07;if(d<bw)return w;if(d<bw+.025)return k;}return y<-.6?mix3(o,lin(0xffb060),.4):o;},finC:lin(0xff8a2a)},
  butter:{L:.28,H:.3,W:.05,fork:.05,tailL:.08,tailH:.1,anal:1,dorsal:[.15,.75,.2],col:(s,y)=>{const ye=lin(0xffd21a),k=lin(0x14110a),wt=lin(0xf4f0e0);
    if(band(s,.13,.04))return k;if(s>.9)return k;if(band(y,.7,.12)&&s>.55)return k;return mix3(wt,ye,clamp(s*1.6,0,1));},finC:lin(0xf2c01a)},
  tang:{L:.42,H:.24,W:.07,fork:.25,tailL:.12,tailH:.14,anal:1,dorsal:[.18,.8,.2],col:(s,y)=>{const bl=lin(0x1c58d8),dk=lin(0x0a1a50),ye=lin(0xffd81a);
    if(s>.93)return ye;if(y>.1&&y<.7&&s>.2&&s<.85&&Math.abs(y-.4-(s-.5)*.5)<.15)return dk;return mix3(bl,lin(0x3a8af0),clamp(-y,0,1)*.4);},finC:lin(0x163a9a)},
  tuna:{L:1.8,H:.42,W:.32,fork:.75,tailL:.55,tailH:.42,dorsal:[.3,.48,.35],col:(s,y)=>{const b=lin(0x15233f),m=lin(0x3a6a8a),w=lin(0xd8e0e6);return y>.2?mix3(m,b,(y-.2)/.8):mix3(w,m,clamp(y+.4,0,1));},finC:lin(0x2a3a55)},
  cod:{L:.9,H:.2,W:.15,fork:.0,tailL:.2,tailH:.16,anal:1,dorsal:[.2,.5,.18],col:(s,y,x)=>{const b=lin(0x6a6040),m=lin(0xa89a70),w=lin(0xe8e2d0),sp=Math.sin(s*60+y*20)*Math.sin(s*40-y*30)>.55;let c=y>.1?mix3(m,b,y):mix3(w,m,clamp(y+.6,0,1));if(band(y,.0,.04))c=mix3(c,[.9,.9,.85],.6);return sp&&y>0?mix3(c,b,.6):c;},finC:lin(0x7a6c4a)}
};
const fishSets=[];
function school(spec,n,o){const g=fishGeo(spec),m=fishMat(o.freq,o.amp,spec.L),im=new T.InstancedMesh(g,m,n);im.frustumCulled=false;scene.add(im);
  const f=[];for(let i=0;i<n;i++)f.push({o:V3(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiply(o.box||V3(1,1,1)),ph:rnd(0,TAU),sp:rnd(.92,1.08),d:V3(),p:V3(),pv:V3(),h:V3(0,0,1),s:rnd(.85,1.15)});
  const set=Object.assign({im,f,spec},o);fishSets.push(set);return set;}
school(SPECIES.sardine,150,{kind:'school',freq:13,amp:.07,R:22,y0:-1,box:V3(5,1.8,3.5),w:.16,ph:0});
school(SPECIES.sardine,110,{kind:'school',freq:13,amp:.07,R:34,y0:4,box:V3(6,2,4),w:-.11,ph:2.5});
school(SPECIES.clown,24,{kind:'reef',freq:9,amp:.1,r:1.4});
school(SPECIES.butter,22,{kind:'reef',freq:7,amp:.06,r:2.2});
school(SPECIES.tang,22,{kind:'reef',freq:8,amp:.08,r:3});
school(SPECIES.cod,6,{kind:'cruise',freq:4,amp:.06,R:16,y0:-5.5,w:.05});
school(SPECIES.tuna,5,{kind:'cruise',freq:5,amp:.05,R:40,y0:1,w:.075});
fishSets.forEach(s=>{if(s.kind==='reef')s.f.forEach(o=>{const sp=reefSpots[Math.floor(Math.random()*reefSpots.length)];o.home=V3(sp.x+rnd(-3,3),0,sp.z+rnd(-3,3));o.home.y=floorY(o.home.x,o.home.z)+rnd(.6,2.4);});});
const fp0=V3(),fp1=V3(),cen=V3(),dir=V3(),side=V3(),up=V3(0,1,0),away=V3(),fdm=new T.Object3D();
function schoolCenter(s,t,out){const a=s.w*t+s.ph;return out.set(Math.cos(a)*s.R+Math.sin(t*.13+s.ph)*6,s.y0+Math.sin(t*.21+s.ph)*2.2,Math.sin(a)*s.R*.8+Math.cos(t*.11)*5);}
function updateFish(t,dt){
  const rp=rig.position;
  fishSets.forEach(s=>{const f=s.f;
    if(s.kind==='school'){schoolCenter(s,t,cen);schoolCenter(s,t+.5,dir);dir.sub(cen).normalize();side.crossVectors(up,dir).normalize();}
    for(let i=0;i<f.length;i++){const o=f[i],tt=t*o.sp;
      if(s.kind==='school'){
        fp0.copy(cen).addScaledVector(side,o.o.x).addScaledVector(dir,o.o.z);fp0.y+=o.o.y;
        fp0.x+=Math.sin(tt*1.9+o.ph)*.35;fp0.y+=Math.sin(tt*1.3+o.ph)*.25;fp0.z+=Math.cos(tt*1.7+o.ph)*.35;
      }else if(s.kind==='reef'){
        const r=s.r;fp0.set(o.home.x+Math.sin(tt*.35+o.ph)*r,o.home.y+Math.sin(tt*.5+o.ph*2)*.4,o.home.z+Math.sin(tt*.27+o.ph*1.3)*r*.8);
      }else{const a=s.w*tt+o.ph;fp0.set(Math.cos(a)*(s.R+o.o.x*4),s.y0+o.o.y*1.5+Math.sin(tt*.3+o.ph),Math.sin(a)*(s.R+o.o.z*4));}
      /* skvetter unna deg: forskyvning som bygges opp og slipper sakte */
      away.copy(fp0).add(o.d).sub(rp);const dd=away.length(),rad=s.kind==='reef'?2.6:4.2;
      if(dd<rad){o.d.addScaledVector(away.normalize(),(rad-dd)*dt*7);}o.d.multiplyScalar(Math.exp(-dt*.5));fp0.add(o.d);
      const fy=floorY(fp0.x,fp0.z)+.35;if(fp0.y<fy)fp0.y=fy;
      if(o.pv.lengthSq()===0)o.pv.copy(fp0).sub(V3(0,0,.01));
      fp1.copy(fp0).sub(o.p);if(fp1.lengthSq()>1e-6){o.h.lerp(fp1.normalize(),Math.min(1,dt*6)).normalize();}
      o.p.copy(fp0);
      fdm.position.copy(fp0);fdm.scale.setScalar(o.s);fdm.lookAt(fp1.copy(fp0).add(o.h));fdm.updateMatrix();s.im.setMatrixAt(i,fdm.matrix);}
    s.im.instanceMatrix.needsUpdate=true;});
}

/* ---------- hval (knølhval): glatt kropp med furer, lange luffer, halefinne ---------- */
const whale=new T.Group();scene.add(whale);let wTail,wFlip=[];
{
  const prof=[[0,0],[.03,.25],[.1,.55],[.22,.8],[.38,.95],[.55,.9],[.7,.65],[.84,.38],[.94,.2],[1,.12]],L=18,Hh=3.2,B=new Builder(),NV=18,rings=[];
  const dk=lin(0x26323e),lt=lin(0xc9d2d8),gr=lin(0x8a96a0);
  const NU=40;for(let u=0;u<=NU;u++){const s=u/NU;let k=0;while(k<prof.length-2&&prof[k+1][0]<s)k++;const a0=prof[k],a1=prof[k+1],tt=(s-a0[0])/(a1[0]-a0[0]),r=lerp(a0[1],a1[1],tt*tt*(3-2*tt)),x=L/2-s*L,ring=[];
    for(let v=0;v<NV;v++){const a=v/NV*TAU,cy=Math.sin(a),cz=Math.cos(a),y=cy*r*Hh*.5*(cy<0?.9:1),z=cz*r*Hh*.55;
      let c=cy>-.15?dk:mix3(gr,lt,clamp(-cy*1.4,0,1));if(cy<-.3&&s>.05&&s<.42&&Math.sin(a*26)>.3)c=mix3(c,dk,.55);
      ring.push(B.v(x,y,z,c));}rings.push(ring);}
  for(let u=0;u<NU;u++)for(let v=0;v<NV;v++){const a=rings[u][v],b=rings[u][(v+1)%NV],c=rings[u+1][v],d=rings[u+1][(v+1)%NV];B.i.push(a,b,c,b,d,c);}
  const tip=B.v(L/2+.15,0,0,dk);for(let v=0;v<NV;v++)B.i.push(tip,rings[0][(v+1)%NV],rings[0][v]);
  const body=new T.Mesh(B.geo(),vc({caus:.3,mat:{roughness:.55}}));whale.add(body);
  const flipG=(()=>{const F=new Builder(),pts=[[0,0],[.6,-.15],[2.2,-.3],[4.2,-.25],[5.6,-.05],[5.8,.2],[4,.35],[2,.4],[.5,.45]];const c=lin(0xd6dde2),cc=lin(0x3a4652);
    const top=pts.map(p=>F.v(p[0],.08,p[1],p[0]<.3?cc:c)),bot=pts.map(p=>F.v(p[0],-.08,p[1],p[0]<.3?cc:c));
    for(let k=1;k<pts.length-1;k++){F.i.push(top[0],top[k+1],top[k],bot[0],bot[k],bot[k+1]);}for(let k=0;k<pts.length;k++){const j=(k+1)%pts.length;F.i.push(top[k],top[j],bot[k],top[j],bot[j],bot[k]);}return F.geo();})();
  [1,-1].forEach(sd=>{const p=new T.Group();p.position.set(3.2,-.9,sd*1.5);const m=new T.Mesh(flipG,body.material);m.scale.set(1,1,sd);m.rotation.y=sd*-.6;p.add(m);whale.add(p);wFlip.push([p,sd]);});
  wTail=new T.Group();wTail.position.x=-L/2+.2;whale.add(wTail);
  const fl=new T.Shape();fl.moveTo(0,0);fl.bezierCurveTo(-1.2,1.2,-2.4,3.6,-1.6,4.4);fl.bezierCurveTo(-1.2,3.2,-.6,1.6,-.4,0);fl.bezierCurveTo(-.6,-1.6,-1.2,-3.2,-1.6,-4.4);fl.bezierCurveTo(-2.4,-3.6,-1.2,-1.2,0,0);
  const tg=new T.ExtrudeGeometry(fl,{depth:.14,bevelEnabled:false,curveSegments:10}).translate(0,0,-.07).rotateX(Math.PI/2);
  const tc=[];for(let i=0;i<tg.attributes.position.count;i++)tc.push(...dk);tg.setAttribute('color',new T.Float32BufferAttribute(tc,3));
  wTail.add(new T.Mesh(tg,body.material));
}
/* ---------- manta ---------- */
const manta=new T.Group();scene.add(manta);const mWings=[];
{const F=new Builder(),dk=lin(0x1a2230),lt=lin(0xdfe6ea),N=10;
 const wing=(sd)=>{const pts=[];for(let k=0;k<=N;k++){const t=k/N,x=sd*t*4.2,zf=1.4-t*1.9+t*t*.9,zb=-1.1+t*.9;pts.push([x,zf,zb]);}
   for(let k=0;k<N;k++){const a=pts[k],b=pts[k+1],th=.18*(1-k/N);
     const q=[[a[0],th,a[1]],[b[0],th*.8,b[1]],[b[0],th*.8,b[2]],[a[0],th,a[2]]].map(p=>F.v(p[0],p[1],p[2],dk));
     const r=[[a[0],-th*.6,a[1]],[b[0],-th*.5,b[1]],[b[0],-th*.5,b[2]],[a[0],-th*.6,a[2]]].map(p=>F.v(p[0],p[1],p[2],lt));
     sd>0?F.i.push(q[0],q[2],q[1],q[0],q[3],q[2],r[0],r[1],r[2],r[0],r[2],r[3]):F.i.push(q[0],q[1],q[2],q[0],q[2],q[3],r[0],r[2],r[1],r[0],r[3],r[2]);}};
 wing(1);const gR=F.geo();
 const mm=vc({caus:.3,mat:{side:T.DoubleSide,roughness:.6}});
 [1,-1].forEach(sd=>{const p=new T.Group();const m=new T.Mesh(gR,mm);m.scale.x=sd;p.add(m);manta.add(p);mWings.push([p,sd]);});
 const bodyG=new T.SphereGeometry(1,16,10);const bc=[];for(let i=0;i<bodyG.attributes.position.count;i++)bc.push(...(bodyG.attributes.position.getY(i)>0?dk:lt));bodyG.setAttribute('color',new T.Float32BufferAttribute(bc,3));
 const bm=new T.Mesh(bodyG,mm);bm.scale.set(.9,.3,1.6);manta.add(bm);
 [1,-1].forEach(sd=>{const h=new T.Mesh(new T.ConeGeometry(.12,.7,5).rotateX(Math.PI/2),std(0x1a2230));h.position.set(sd*.55,0,1.6);h.rotation.y=-sd*.2;manta.add(h);});
 const tl=new T.Mesh(new T.CylinderGeometry(.01,.06,3.5,5).rotateX(Math.PI/2),std(0x1a2230));tl.position.z=-3;manta.add(tl);manta.scale.setScalar(1.3);}
/* ---------- skilpadde ---------- */
const turtle=new T.Group();scene.add(turtle);let tFlips=[];
{const sg=mergeV(new T.SphereGeometry(1,22,12,0,TAU,0,Math.PI*.55)),p=sg.attributes.position,col=[],a=lin(0x5a4a2a),b=lin(0x9a7a40),e=lin(0x2a2414);
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),hx=Math.round(x*2.2),hz=Math.round(z*1.9);const cx=x*2.2-hx,cz=z*1.9-hz,d=Math.max(Math.abs(cx),Math.abs(cz));col.push(...(d>.42?e:mix3(a,b,clamp(1-d*1.6,0,1))));p.setY(i,y*.55);}
 sg.setAttribute('color',new T.Float32BufferAttribute(col,3));sg.computeVertexNormals();
 const sm=vc({caus:.4,mat:{roughness:.6}});const sh=new T.Mesh(sg,sm);sh.scale.set(1,1,1.25);turtle.add(sh);
 const skin=std(0x7a8a5a,{roughness:.8}),pl=new T.Mesh(new T.SphereGeometry(.95,16,6,0,TAU,Math.PI*.5,Math.PI*.15),std(0xd8c890));pl.scale.set(1,.3,1.2);turtle.add(pl);
 const hd=new T.Mesh(new T.SphereGeometry(.3,12,8),skin);hd.scale.set(.85,.75,1.15);hd.position.set(0,.02,1.45);turtle.add(hd);
 tFlips=[[.85,.55,1,1.4],[-.85,.55,-1,1.4],[.7,-.9,1,.7],[-.7,-.9,-1,.7]].map(([x,z,s,len])=>{const g=new T.Group();g.position.set(x,-.02,z);const f=new T.Mesh(new T.SphereGeometry(.5,10,6),skin);f.scale.set(len,.1,.32);f.position.x=s*len*.45;f.rotation.y=s*(z>0?-.4:.3);g.add(f);turtle.add(g);return[g,s];});
 turtle.scale.setScalar(1.5);}
/* ---------- maneter: glødende klokke med frynser og bølgende tråder ---------- */
const jellies=[];
{const bellM=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{uTime:U.uTime,uC:{value:C(0xff8ad8)}},
  vertexShader:'uniform float uTime;varying vec3 vN,vV;varying float vY;void main(){vY=position.y;vec3 p=position;p.xz*=1.+.12*sin(uTime*2.+position.y*3.);vec4 mv=modelViewMatrix*vec4(p,1.);vV=-mv.xyz;vN=normalMatrix*normal;gl_Position=projectionMatrix*mv;}',
  fragmentShader:'uniform vec3 uC;varying vec3 vN,vV;varying float vY;void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));float a=.08+.55*pow(f,2.2)+.25*smoothstep(.3,.7,vY)*0.;gl_FragColor=vec4(uC*a*(.6+.6*vY+.3),1.);}'});
 const tentM=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{uTime:U.uTime,uC:{value:C(0xffb0e8)}},
  vertexShader:'uniform float uTime;attribute float aPh;varying float vT;void main(){vec3 p=position;float t=-p.y;vT=t;p.x+=sin(uTime*1.6+t*2.2+aPh)*.18*t;p.z+=cos(uTime*1.3+t*2.+aPh)*.18*t;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
  fragmentShader:'uniform vec3 uC;varying float vT;void main(){gl_FragColor=vec4(uC*.45*(1.-vT/2.6),1.);}'});
 const bellG=new T.SphereGeometry(.7,20,10,0,TAU,0,Math.PI*.5);
 const tp=[],ta=[];for(let k=0;k<14;k++){const a=k/14*TAU,r=.5,ph=k*1.7;for(let j=0;j<12;j++){const y0=-j/12*2.6,y1=-(j+1)/12*2.6,w=.025;tp.push(Math.cos(a)*r-w,y0,Math.sin(a)*r,Math.cos(a)*r+w,y0,Math.sin(a)*r,Math.cos(a)*r+w,y1,Math.sin(a)*r,Math.cos(a)*r-w,y0,Math.sin(a)*r,Math.cos(a)*r+w,y1,Math.sin(a)*r,Math.cos(a)*r-w,y1,Math.sin(a)*r);for(let q=0;q<6;q++)ta.push(ph);}}
 const tg=new T.BufferGeometry();tg.setAttribute('position',new T.Float32BufferAttribute(tp,3));tg.setAttribute('aPh',new T.Float32BufferAttribute(ta,1));
 const cols=[0xff8ad8,0x9ad8ff,0xffb070];
 for(let i=0;i<9;i++){const g=new T.Group(),a=i/9*TAU+rnd(-.3,.3),d=rnd(6,18);g.position.set(Math.cos(a)*d,rnd(-2,7),Math.sin(a)*d-3);
   const bm=bellM.clone();bm.uniforms.uC.value=C(cols[i%3]);bm.uniforms.uTime=U.uTime;const tm=tentM.clone();tm.uniforms.uC.value=C(cols[i%3]).lerp(new T.Color(1,1,1),.2);tm.uniforms.uTime=U.uTime;
   const bell=new T.Mesh(bellG,bm);const tt=new T.Mesh(tg,tm);tt.frustumCulled=false;g.add(bell,tt);const s=rnd(.7,1.2);g.scale.setScalar(s);
   const gl=glowSprite(['255,150,220','150,210,255','255,180,120'][i%3],2.2,.35);g.add(gl);
   jellies.push({g,bell,y0:g.position.y,ph:rnd(0,TAU)});scene.add(g);}}
/* ---------- lyssøyler ---------- */
const rays=[];{const rm=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false,uniforms:{uTime:U.uTime},
  vertexShader:'varying vec2 vU;varying float vD;void main(){vU=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vD=-mv.z;gl_Position=projectionMatrix*mv;}',
  fragmentShader:'uniform float uTime;varying vec2 vU;varying float vD;void main(){float a=smoothstep(0.,.6,vU.y)*(1.-smoothstep(.85,1.,vU.y))*(.5+.5*sin(vU.x*TAU_*3.+uTime*.4))*smoothstep(2.,10.,vD)*exp(-vD*.02);gl_FragColor=vec4(vec3(.55,.85,1.)*a*.08,1.);}'.replace('TAU_','6.2832')});
 for(let i=0;i<14;i++){const r=new T.Mesh(new T.CylinderGeometry(rnd(2,4),rnd(5,8),44,16,1,true),rm);r.position.set(rnd(-55,55),2,rnd(-70,25));r.rotation.z=.18;rays.push(r);scene.add(r);}}
/* ---------- vraket og kista (som før, men med tre-tekstur fra fargene) ---------- */
{const x=30,z=-24,g=new T.Group();g.position.set(x,floorY(x,z)+1.5,z);g.rotation.set(.12,.5,.25);scene.add(g);
 const w=reef(new T.MeshStandardMaterial({color:C(0x5a4330),roughness:.9}),{caus:.5}),w2=reef(new T.MeshStandardMaterial({color:C(0x3e2e20),roughness:.9}),{caus:.5});
 const hull=new T.LatheGeometry([[0,-1.8],[2.2,-1.4],[2.6,0],[2.5,1.8]].map(p=>new T.Vector2(p[0],p[1])),14,0,Math.PI).rotateZ(Math.PI/2).rotateY(Math.PI/2);
 const hm=new T.Mesh(hull,w);hm.scale.set(1,1,1);hm.rotation.z=Math.PI/2;hm.scale.set(1,3.2,1);g.add(new T.Mesh(new T.BoxGeometry(14,3.5,5),w));
 const bow=new T.Mesh(new T.ConeGeometry(2.6,5,8).rotateZ(-Math.PI/2),w);bow.position.x=9.4;bow.scale.set(1,1,1.4);g.add(bow);
 const deck=new T.Mesh(new T.BoxGeometry(13,.2,4.6),w2);deck.position.y=1.8;g.add(deck);
 const mast=new T.Mesh(new T.CylinderGeometry(.2,.28,11,8),w2);mast.position.set(-1,6.5,0);mast.rotation.z=.45;g.add(mast);
 const mast2=new T.Mesh(new T.CylinderGeometry(.15,.22,6,8),w2);mast2.position.set(4,4.2,0);mast2.rotation.z=-.3;g.add(mast2);
 seed=3;for(let i=0;i<8;i++){const p=new T.Mesh(new T.BoxGeometry(rr(1.5,3),.12,.4),w2);p.position.set(rr(-6,6),rr(1.8,3),rr(-2.2,2.2));p.rotation.set(rr(-.5,.5),rr(0,3),rr(-.5,.5));g.add(p);}
 const cx=33,cz=-17,ch=new T.Group();ch.position.set(cx,floorY(cx,cz)+.4,cz);ch.rotation.y=.8;scene.add(ch);
 ch.add(new T.Mesh(new T.BoxGeometry(1.4,.8,.9),std(0x6a4426)));
 const lid=new T.Mesh(new T.CylinderGeometry(.45,.45,1.4,12,1,false,0,Math.PI).rotateZ(Math.PI/2),std(0x6a4426));lid.position.set(0,.4,-.3);lid.rotation.x=-.5;ch.add(lid);
 const gold=glowSprite('255,210,90',3.5,.9);gold.position.y=.8;ch.add(gold);
 for(let i=0;i<6;i++){const c=new T.Mesh(new T.CylinderGeometry(.14,.14,.04,10),bas(0xffd75e));c.position.set(rnd(-.5,.5),.42,rnd(-.3,.3));ch.add(c);}}
/* ---------- bobler og marin snø ---------- */
const BN=220,bp=new Float32Array(BN*3),bs=new Float32Array(BN);
const resetB=(i,init)=>{const v=reefSpots[i%reefSpots.length];bp[i*3]=v.x+rnd(-1.5,1.5);bp[i*3+1]=init?rnd(-8,20):floorY(v.x,v.z);bp[i*3+2]=v.z+rnd(-1.5,1.5);bs[i]=rnd(.6,1.8);};
for(let i=0;i<BN;i++)resetB(i,true);
const bg=new T.BufferGeometry();bg.setAttribute('position',new T.BufferAttribute(bp,3));
const bubbles=new T.Points(bg,new T.PointsMaterial({map:glowTex('200,235,255'),size:.22,transparent:true,opacity:.7,depthWrite:false,blending:T.AdditiveBlending}));bubbles.frustumCulled=false;scene.add(bubbles);
const snow=parallaxDust(600,46,.07,'200,230,240',.5);scene.add(snow);

const oy=(x,z,h=2.2)=>floorY(x,z)+h;
const orbs=[[10,-12],[28,-18],[33,-24],[-30,15],[-12,-40],[-50,-45],[60,30],[0,0]].map(([x,z],i)=>new T.Vector3(x,i===7?12:oy(x,z),z));
const mpos=V3(),tpos=V3();
return{scene,audio:'ocean',start:[0,-3.5,0],orbs,post:{bloom:.6},
  help:'Svøm rundt revet. Fiskene viker unna når du kommer nær. Finn 8 stjerner (følg lyssøylene).',
  move:{speed:5,flight:true,limit:95,minY:(x,z)=>floorY(x,z)+1.3,maxY:20},
  debug:{fishSets,whale,manta,turtle,reefSpots,floorY},
  update(t,dt){
    U.uTime.value=t;
    updateFish(t,dt);
    for(let i=0;i<BN;i++){bp[i*3+1]+=bs[i]*dt;bp[i*3]+=Math.sin(t+i)*.2*dt;if(bp[i*3+1]>22)resetB(i,false);}
    bg.attributes.position.needsUpdate=true;snow.userData.step(rig.position,.12,t);
    const a=t*.04;whale.position.set(Math.cos(a)*50,7+Math.sin(t*.2)*2,Math.sin(a)*50);whale.rotation.set(0,-(a+Math.PI/2)+Math.PI,Math.sin(t*.25)*.05);
    wTail.rotation.z=Math.sin(t*.9)*.28;wFlip.forEach(([p,sd])=>{p.rotation.x=sd*(.25+Math.sin(t*.6)*.12);});
    const ma=t*.07+1;mpos.set(Math.cos(ma)*36,4+Math.sin(t*.3)*2,Math.sin(ma)*36);manta.position.copy(mpos);manta.lookAt(Math.cos(ma+.02)*36,mpos.y+Math.cos(t*.3)*.02,Math.sin(ma+.02)*36);
    mWings.forEach(([p,s])=>{p.rotation.z=s*Math.sin(t*1.4)*.45;});
    const ta=-t*.05+3;tpos.set(Math.cos(ta)*22,-3+Math.sin(t*.4)*1.2,Math.sin(ta)*22);turtle.position.copy(tpos);turtle.lookAt(Math.cos(ta-.02)*22,tpos.y,Math.sin(ta-.02)*22);
    tFlips.forEach(([p,s],i)=>{p.rotation.z=s*Math.sin(t*1.6+(i<2?0:1.2))*.5;p.rotation.y=s*Math.sin(t*1.6+(i<2?0:1.2)+1.2)*.3;});
    jellies.forEach(j=>{const pu=Math.sin(t*1.1+j.ph);j.g.position.y=j.y0+Math.sin(t*.35+j.ph)*1.4+Math.max(0,pu)*.08;j.bell.scale.set(1+.1*pu,1-.15*pu,1+.1*pu);});
  }};
};
