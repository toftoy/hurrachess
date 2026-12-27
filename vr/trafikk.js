/* trafikk.js – biler og busser i byene (Hellen, Bryggen).
   window.makeTraffic(X,{scene,roads,signals,sigGroup,phase,stops,glowTex,nCars,nBus}) → {update(t,dt), vehicles}
   Veinettet bygges av bilveiene i byen-JSON-en: [type, bredde, xz*10, y*100, bro, delt, [felt med, felt mot]].
   Felt med = antall felt i geometriens retning (NVDB: odde feltnummer). Høyrekjøring: høyre side av fartsretningen (hx,hz) er (-hz,hx).
   Kjøretøyene står i instanserte mesher (2 tegnekall + én Points-sky for lysene). */
(function(){
window.makeTraffic=function(X,o){
  const {T,C,rig}=X,scene=o.scene;
  /* ---------- veinett ---------- */
  const R=[];
  o.roads.forEach((r,id)=>{const [kind,w,f,yy,br,div,ln]=r;if(kind>1||!yy||f.length<4)return;
    const P=[],Y=yy.map(v=>v/100+.1+(kind===0?.01:0)),S=[0];for(let i=0;i<f.length;i+=2)P.push([f[i]/10,f[i+1]/10]);
    for(let i=1;i<P.length;i++)S.push(S[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
    const L=S[S.length-1];if(L<1)return;const lanes=ln||[1,1];
    R.push({id,kind,w,P,Y,S,L,lanes,lw:Math.min(3.5,Math.max(2.6,(w-.5)/Math.max(1,lanes[0]+lanes[1]))),sig:[],stops:[]});});
  /* noder: endepunkter innen 1,5 m slås sammen */
  const NG=new Map(),nodes=[];
  function node(p){const gx=Math.floor(p[0]/2),gz=Math.floor(p[1]/2);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const L=NG.get((gx+a)+','+(gz+b));if(L)for(const n of L)if(Math.hypot(n.x-p[0],n.z-p[1])<1.5)return n;}
    const n={x:p[0],z:p[1],out:[],sig:null};nodes.push(n);const k=gx+','+gz;(NG.get(k)||NG.set(k,[]).get(k)).push(n);return n;}
  R.forEach(r=>{r.a=node(r.P[0]);r.b=node(r.P[r.P.length-1]);
    if(r.lanes[0]>0)r.a.out.push({r,dir:1,to:r.b});if(r.lanes[1]>0)r.b.out.push({r,dir:-1,to:r.a});});
  /* punkt og retning på en vei ved lengde u */
  function at(r,u,out){u=Math.max(0,Math.min(r.L,u));let i=1;while(i<r.S.length-1&&r.S[i]<u)i++;
    const s0=r.S[i-1],s1=r.S[i],t=(u-s0)/((s1-s0)||1),a=r.P[i-1],b=r.P[i];let dx=b[0]-a[0],dz=b[1]-a[1];const l=Math.hypot(dx,dz)||1;
    out.x=a[0]+dx*t;out.z=a[1]+dz*t;out.y=r.Y[i-1]+(r.Y[i]-r.Y[i-1])*t;out.dx=dx/l;out.dz=dz/l;out.g=(r.Y[i]-r.Y[i-1])/l;return out;}
  function proj(r,x,z){let best=1e9,bu=0;for(let i=1;i<r.P.length;i++){const a=r.P[i-1],b=r.P[i],ex=b[0]-a[0],ez=b[1]-a[1],l2=ex*ex+ez*ez||1,
      t=Math.max(0,Math.min(1,((x-a[0])*ex+(z-a[1])*ez)/l2)),d=Math.hypot(x-a[0]-ex*t,z-a[1]-ez*t);if(d<best){best=d;bu=r.S[i-1]+t*(r.S[i]-r.S[i-1]);}}return [best,bu];}
  function nearest(x,z,maxd,f){let best=null,bd=maxd,bu=0;R.forEach(r=>{if(f&&!f(r))return;const [d,u]=proj(r,x,z);if(d<bd){bd=d;best=r;bu=u;}});return best?{r:best,u:bu,d:bd}:null;}
  /* lyskryss festes til veien de står på; fasen hentes fra byen.js (samme som lysene i stolpene) */
  (o.signals||[]).forEach(([x,z,y,a,w],i)=>{const n=nearest(x,z,4);if(n)n.r.sig.push({u:n.u,g:o.sigGroup[i]});});
  /* holdeplasser: veien, lengden langs veien og siden (s=+1 er høyre for geometriens retning) */
  (o.stops||[]).forEach(st=>{const p=st.p,m=Math.floor(p.length/6)*3,n=nearest(p[m],p[m+1],3,r=>r.kind<2);
    if(n)n.r.stops.push({u:n.u,s:st.s,bd:st.bd,name:st.n});});
  /* ---------- kjøretøy ---------- */
  const nC=o.nCars||36,nB=o.nBus||5,V=[],tmp={},tmp2={};
  const COL=[0xd9d9d6,0x2a2c30,0x8a8f96,0x1e3a63,0x7d1d1d,0xe8e6df,0x3b4b3b,0x5a5f66,0x0f1012,0xb8b2a2];
  function laneOff(r,dir,k){const n=dir>0?r.lanes[0]:r.lanes[1];k=Math.min(k,Math.max(0,n-1));return r.w/2-r.lw*(k+.5)-(r.lanes[0]+r.lanes[1]===1?r.w/2-r.lw/2:0);}
  function okFor(v,e){return !v.bus||e.r.kind===0||e.r.w>=6;}
  function pickNext(v){const n=v.dir>0?v.r.b:v.r.a,c=n.out.filter(e=>e.r!==v.r&&okFor(v,e));
    if(!c.length){const back=n.out.filter(e=>e.r===v.r);return back[0]||null;}
    /* busser foretrekker hovedveier og veier med holdeplass; alle unngår skarpe svinger litt */
    at(v.r,v.dir>0?v.r.L:0,tmp);const hx=tmp.dx*v.dir,hz=tmp.dz*v.dir;
    const wts=c.map(e=>{at(e.r,e.dir>0?0:e.r.L,tmp2);const ex=tmp2.dx*e.dir,ez=tmp2.dz*e.dir,cs=hx*ex+hz*ez;
      return (1.2+cs)*(e.r.kind===0?2.5:1)*(v.bus&&e.r.stops.length?3:1);});
    let s=wts.reduce((a,b)=>a+b,0)*Math.random();for(let i=0;i<c.length;i++){s-=wts[i];if(s<=0)return c[i];}return c[c.length-1];}
  function place(v,e,s){v.r=e.r;v.dir=e.dir;v.s=s;v.lane=Math.floor(Math.random()*3);v.off=laneOff(v.r,v.dir,v.lane);v.next=pickNext(v);v.stopDone=-1;}
  function spawn(v,near){/* tilfeldig vei innenfor 60–330 m fra spilleren, helst bak deg */
    const px=rig.position.x,pz=rig.position.z;
    for(let k=0;k<40;k++){const r=R[Math.floor(Math.random()*R.length)];if(v.bus&&r.kind!==0&&r.w<6)continue;
      const u=Math.random()*r.L;at(r,u,tmp);const d=Math.hypot(tmp.x-px,tmp.z-pz);if(d>330||(!near&&d<120)||(near&&d<20))continue;
      const dirs=[];if(r.lanes[0]>0)dirs.push(1);if(r.lanes[1]>0)dirs.push(-1);if(!dirs.length)continue;const dir=dirs[Math.floor(Math.random()*dirs.length)];
      place(v,{r,dir},dir>0?u:r.L-u);v.v=v.vmax*.6;v.wait=0;return true;}
    return false;}
  for(let i=0;i<nC+nB;i++){const bus=i>=nC;V.push({bus,len:bus?12:4.4,vmax:(bus?11:12)+Math.random()*3,v:0,wait:0,col:C(bus?0xb3242c:COL[i%COL.length])});}
  let inited=false;
  /* geometri: bil (karosseri + kupé + hjul) og buss, med vertex-farger; instansfargen farger karosseriet */
  function boxes(list){const P=[],N=[],Cc=[],I=[];list.forEach(([cx,cy,cz,sx,sy,sz,col])=>{const g=new T.BoxGeometry(sx,sy,sz).translate(cx,cy,cz),p=g.attributes.position,n=g.attributes.normal,b=P.length/3;
      for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i));Cc.push(...col);}g.index.array.forEach(k=>I.push(b+k));});
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(Cc,3));g.setIndex(I);return g;}
  const W1=[1,1,1],GL=[.06,.07,.08],TY=[.03,.03,.03],LT=[.9,.85,.7];
  const carG=boxes([[0,.62,0,4.3,.62,1.78,W1],[-.2,1.18,0,2.3,.52,1.6,GL],[-.2,1.45,0,2.1,.05,1.5,W1],
    [1.35,.33,.8,.66,.62,.22,TY],[1.35,.33,-.8,.66,.62,.22,TY],[-1.35,.33,.8,.66,.62,.22,TY],[-1.35,.33,-.8,.66,.62,.22,TY]]);
  const busG=boxes([[0,1.05,0,11.9,1.5,2.5,W1],[0,2.35,0,11.9,1.1,2.5,GL],[0,3.0,0,11.6,.25,2.4,W1],[5.96,1.8,0,.05,1.3,2.2,GL],
    [4.1,.48,1.2,1.0,.96,.28,TY],[4.1,.48,-1.2,1.0,.96,.28,TY],[-3.2,.48,1.2,1.0,.96,.28,TY],[-3.2,.48,-1.2,1.0,.96,.28,TY]]);
  const carM=new T.InstancedMesh(carG,new T.MeshLambertMaterial({vertexColors:true}),nC),busM=new T.InstancedMesh(busG,new T.MeshLambertMaterial({vertexColors:true}),nB);
  /* busser har opplyste vinduer: et eget bånd som lyser */
  const winM=new T.InstancedMesh(new T.BoxGeometry(11.2,.85,2.53).translate(-.2,2.35,0),new T.MeshBasicMaterial({color:C(0x8c7a55)}),nB);
  V.forEach((v,i)=>{(v.bus?busM:carM).setColorAt(v.bus?i-nC:i,v.col);});
  {const z=new T.Matrix4().makeScale(0,0,0);for(let i=0;i<nC;i++)carM.setMatrixAt(i,z);for(let i=0;i<nB;i++){busM.setMatrixAt(i,z);winM.setMatrixAt(i,z);}}
  [carM,busM,winM].forEach(m=>{m.frustumCulled=false;scene.add(m);});
  /* lys: 2 frontlys og 2 baklys per kjøretøy i én Points-sky */
  const NL=V.length*4,lp=new Float32Array(NL*3),lc=new Float32Array(NL*3);
  V.forEach((v,i)=>{for(let k=0;k<4;k++){const c=k<2?[1,.92,.78]:[1,.08,.05];lc.set(c,(i*4+k)*3);}});
  const lg=new T.BufferGeometry();lg.setAttribute('position',new T.BufferAttribute(lp,3));lg.setAttribute('color',new T.BufferAttribute(lc,3));
  const lm=new T.ShaderMaterial({uniforms:{uTex:{value:o.glowTex('255,255,255')},uPx:X.pxScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexColors:true,
    vertexShader:'uniform float uPx;varying vec3 vC;void main(){vC=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(.32*uPx/-mv.z,1.2,26.);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform sampler2D uTex;varying vec3 vC;void main(){vec4 t=texture2D(uTex,gl_PointCoord);gl_FragColor=vec4(vC*t.a*1.4,1.);}'});
  const lpts=new T.Points(lg,lm);lpts.frustumCulled=false;scene.add(lpts);
  const ob=new T.Object3D();
  function red(g,t){const p=o.phase(t,g);return p!==2;}  /* 0 rødt, 1 gult, 2 grønt */
  function update(t,dt){
    if(!R.length)return;dt=Math.min(dt,.1);const px=rig.position.x,pz=rig.position.z;
    if(!inited){inited=true;V.forEach(v=>spawn(v,true));}
    /* forrige posisjon per kjøretøy brukes til køen; enkel O(n²) med ~40 stk */
    V.forEach(v=>{if(Math.hypot(v.x-px,v.z-pz)>420||!v.r){spawn(v,false);}});
    V.forEach((v,i)=>{
      if(!v.r)return;
      let target=v.vmax*(v.r.kind===0?1:.7);const L=v.r.L,rem=L-v.s;
      /* sving: sakte ned før skarpe svinger */
      if(v.next&&rem<18){at(v.r,v.dir>0?L:0,tmp);at(v.next.r,v.next.dir>0?0:v.next.r.L,tmp2);const cs=tmp.dx*v.dir*tmp2.dx*v.next.dir+tmp.dz*v.dir*tmp2.dz*v.next.dir;if(cs<.75)target=Math.min(target,5+6*Math.max(0,cs));}
      v.why='';
      /* lyskryss på veien foran */
      for(const sg of v.r.sig){const ss=(v.dir>0?sg.u:L-sg.u)-4.5,d=ss-v.s;if(d>-.5&&d<60&&red(sg.g,t)){const brake=v.v*v.v/(2*3.5);if(d>brake*.6||o.phase(t,sg.g)===0)target=Math.min(target,Math.max(0,(d-.3)*.9));v.why='sig';}}
      /* buss: stopp ved holdeplass på høyre side */
      if(v.bus)for(const st of v.r.stops){const side=v.dir>0?1:-1;if(st.s!==side)continue;const ss=v.dir>0?st.u:L-st.u,d=ss-v.s;
        if(d>-1&&d<45&&v.stopDone!==st){target=Math.min(target,Math.max(0,d*.6));v.bay=st.bd;if(d<.8&&v.v<.3){v.wait+=dt;if(v.wait>9){v.stopDone=st;v.wait=0;v.nstop=(v.nstop||0)+1;}}}}
      /* kø: nærmeste kjøretøy foran på samme vei, retning og felt (og første del av neste vei) */
      let gap=1e9;V.forEach(u=>{if(u===v)return;let d=1e9;
        if(u.r===v.r&&u.dir===v.dir&&Math.abs(u.off-v.off)<1.6)d=u.s-v.s;
        else if(v.next&&u.r===v.next.r&&u.dir===v.next.dir)d=rem+u.s;
        if(d>0&&d<gap){gap=d-(u.len+v.len)/2;v.lead=u;}});
      if(gap<40){const tq=Math.max(0,(gap-2.5)/1.3);if(tq<target){target=tq;v.why='kø';}}
      /* fotgjenger: stopp for spilleren */
      at(v.r,v.dir>0?v.s:L-v.s,tmp);{const hx=tmp.dx*v.dir,hz=tmp.dz*v.dir,rx=px-tmp.x,rz=pz-tmp.z,f=rx*hx+rz*hz,l=Math.abs(-rx*hz+rz*hx-v.off);
        if(f>0&&f<16+v.len/2&&l<2.4){target=Math.min(target,Math.max(0,(f-v.len/2-3)*.8));v.why='deg';}}
      const acc=target>v.v?2.2:-6;v.v=Math.max(0,Math.min(target>v.v?target:v.v+acc*dt,v.v+acc*dt));if(target<v.v)v.v=Math.max(target,v.v-6*dt);
      v.s+=v.v*dt;
      while(v.s>v.r.L){const e=v.next;if(!e){v.s=v.r.L;v.v=0;break;}v.s-=v.r.L;v.r=e.r;v.dir=e.dir;v.off=laneOff(v.r,v.dir,v.lane);v.next=pickNext(v);v.stopDone=-1;}
      /* busslomme: trekk ut mot høyre når bussen stopper */
      const offT=v.bus&&v.bay>0&&target<4?v.r.w/2+1.4:v.off;v.lat=(v.lat==null?offT:v.lat+(offT-v.lat)*Math.min(1,dt*1.2));if(target>=4)v.bay=0;
      at(v.r,v.dir>0?v.s:v.r.L-v.s,tmp);const hx=tmp.dx*v.dir,hz=tmp.dz*v.dir,rx=-hz,rz=hx;
      v.x=tmp.x+rx*v.lat;v.z=tmp.z+rz*v.lat;const y=tmp.y,yaw=-Math.atan2(hz,hx),pitch=Math.atan(tmp.g*v.dir);
      ob.position.set(v.x,y,v.z);ob.rotation.set(0,yaw,pitch);ob.updateMatrix();
      if(v.bus){busM.setMatrixAt(i-nC,ob.matrix);winM.setMatrixAt(i-nC,ob.matrix);}else carM.setMatrixAt(i,ob.matrix);
      const fl=v.len/2-.05,hy=v.bus?.95:.68,sw=v.bus?1.0:.65,br=v.v<.5||target<v.v-.5;
      [[fl,sw],[fl,-sw],[-fl,sw],[-fl,-sw]].forEach(([a,b],k)=>{const j=(i*4+k)*3;lp[j]=v.x+hx*a+rx*b;lp[j+1]=y+hy+(a*Math.sin(pitch));lp[j+2]=v.z+hz*a+rz*b;});
      const rb=br?1:.45;for(let k=2;k<4;k++){const j=(i*4+k)*3;lc[j]=rb;lc[j+1]=.06*rb;lc[j+2]=.04*rb;}
    });
    carM.instanceMatrix.needsUpdate=busM.instanceMatrix.needsUpdate=winM.instanceMatrix.needsUpdate=true;lg.attributes.position.needsUpdate=lg.attributes.color.needsUpdate=true;}
  return {update,vehicles:V,roads:R,lp,lc};
};
})();
