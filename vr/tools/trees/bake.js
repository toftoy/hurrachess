/* Baker vr/assets/tex/trees.webp: 4 treslag (rader: 2 nakne løvtrær, gran, furu) x 8 retninger, 256x320 per rute.
   Trærne er 3D-skjeletter tegnet som streker bakfra og fram. Kjør: node bake.js <ut.png>, så: python3 pack.py <ut.png> <trees.webp> */
const {chromium}=require('playwright'),fs=require('fs');
const page=()=>{
  const CW=256,CH=320,cv=document.createElement('canvas');cv.width=CW*8;cv.height=CH*4;const x=cv.getContext('2d');x.lineCap='round';
  let s=1;const R=()=>{s=(s*16807)%2147483647;return s/2147483647;},rr=(a,b)=>a+(b-a)*R();
  const add=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],nrm=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l);};
  const bend=(d,ang)=>{const u=nrm([rr(-1,1),rr(-1,1),rr(-1,1)]),k=u[0]*d[0]+u[1]*d[1]+u[2]*d[2],p=nrm(add(u,d,-k));return nrm(add(d.map(v=>v*Math.cos(ang)),p,Math.sin(ang)));};
  /* enhet: treet er 1 høyt; strek = [a,b,bredde,farge] */
  function bare(seed,spread,droop){s=seed;const L=[];
    const grow=(p,d,len,w,lv)=>{const n=lv<2?5:3;let q=p;
      for(let i=0;i<n;i++){d=nrm(add(bend(d,rr(.04,.2)),[0,1,0],lv?.05-droop*lv*.03:.12));const e=add(q,d,len/n);L.push([q,e,Math.max(.0012,w*(1-.45*i/n)),0,lv]);
        if(lv<4&&(lv>0||i>=1)){const m=lv===0?2:lv<3?1+(R()<.35):1;for(let k=0;k<m;k++)grow(e,bend(d,rr(.45,.85)*spread),len*rr(.5,.72),w*(lv?.55:.42),lv+1);}
        q=e;}
      if(lv<4)grow(q,bend(d,.25),len*.62,w*.5,lv+1);};
    grow([0,0,0],[0,1,0],.46,.03,0);return L;}
  function spruce(seed){s=seed;const L=[[[0,0,0],[0,.99,0],.018,0,0]];
    for(let y=.07;y<.985;y+=.0135){const r=.235*Math.pow(1-y,.82)*rr(.82,1.12)+.006,n=9;const a0=R()*6.28;
      for(let i=0;i<n;i++){const a=a0+i/n*6.283+rr(-.2,.2),l=r*rr(.75,1.12);let p=[0,y+.012,0];const S=7;
        for(let k=0;k<S;k++){const t=(k+1)/S,e=[Math.cos(a)*l*t,y+.012-l*.42*Math.sin(t*2.1)+l*.1*t*t,Math.sin(a)*l*t];
          if(k)for(let m=0;m<5;m++){const h=add(p,[e[0]-p[0],e[1]-p[1],e[2]-p[2]],R()),b=a+rr(-1.3,1.3),q=.03*rr(.6,1.2)*(1.15-y*.6);L.push([h,[h[0]+Math.cos(b)*q,h[1]-q*rr(.25,.9),h[2]+Math.sin(b)*q],.0052,1,t]);}
          p=e;}}}return L;}
  function pine(seed){s=seed;const L=[];let p=[0,0,0],d=[0,1,0];const ps=[];for(let i=0;i<12;i++){d=nrm(add(bend(d,.09),[0,1,0],.35));const e=add(p,d,.074);L.push([p,e,.026*(1-i/15),3,0]);p=e;ps.push(e);}
    ps.forEach((q,i)=>{if(i<4)return;const n=i>9?6:4;for(let k=0;k<n;k++){const a=R()*6.28,l=(i>9?.13:.24*(1-(i-4)*.045))*rr(.6,1.1);let u=q,dd=nrm([Math.cos(a),rr(.05,.55),Math.sin(a)]);
      for(let j=0;j<4;j++){dd=nrm(add(bend(dd,.25),[0,1,0],.1));const e=add(u,dd,l/4);L.push([u,e,.006*(1-j*.18),3,1]);u=e;
        if(j>0)for(let c=0;c<3;c++){const o=add(e,[rr(-1,1),rr(-.3,.7),rr(-1,1)],.03);for(let m=0;m<46;m++){const v=nrm([rr(-1,1),rr(-.5,1),rr(-1,1)]),f=rr(.01,.036);L.push([add(o,v,f*.3),add(o,v,f),.0032,2,.6+v[1]*.4]);}}}}});return L;}
  const T=[bare(23,.95,.2),bare(77,.72,-.3),spruce(5),pine(9)];
  T.forEach((L,row)=>{let mx=0,my=0;L.forEach(([a,b])=>{mx=Math.max(mx,Math.hypot(b[0],b[2]));my=Math.max(my,b[1]);});const H=CH-10,sc=Math.min(H/my,(CW/2-3)/mx);
    T[row].w=[mx,my,sc,L.length];
    for(let v=0;v<8;v++){const c=Math.cos(v*Math.PI/4),n=Math.sin(v*Math.PI/4);
      const P=L.map(q=>{const f=p=>[p[0]*c+p[2]*n,p[1],-p[0]*n+p[2]*c];const a=f(q[0]),b=f(q[1]);return [a,b,q[2],q[3],q[4],(a[2]+b[2])/2];}).sort((a,b)=>a[5]-b[5]);
      x.save();x.beginPath();x.rect(v*CW,row*CH,CW,CH);x.clip();
      P.forEach(([a,b,w,k,t,z])=>{const f=.72+.28*Math.max(-1,Math.min(1,z/mx)),y=b[1]/my;let col;
        if(k===0){const g=(row<2?92+34*y:60)*f;col=[g,g*.9,g*.78];}
        else if(k===1){const q=(.35+.65*t)*(.65+.35*y)*f*rr(.85,1.15);col=[62*q,96*q,62*q];}
        else if(k===2){const q=t*f*rr(.75,1.15);col=[74*q,104*q,66*q];}
        else{const q=f*(.8+.3*y);col=[126*q,84*q,58*q];}
        x.strokeStyle=`rgb(${col.map(Math.round)})`;x.lineWidth=Math.max(.55,w*sc);x.beginPath();x.moveTo((v+.5)*CW+a[0]*sc,(row+1)*CH-3-a[1]*sc);x.lineTo((v+.5)*CW+b[0]*sc,(row+1)*CH-3-b[1]*sc);x.stroke();});
      x.restore();}});
  return [cv.toDataURL('image/png'),T.map(t=>t.w)];};
(async()=>{const b=await chromium.launch(),p=await b.newPage();const [d,w]=await p.evaluate(page);fs.writeFileSync(process.argv[2],Buffer.from(d.split(',')[1],'base64'));console.log(w);await b.close();})();
