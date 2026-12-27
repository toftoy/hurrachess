const {chromium}=require('playwright');
(async()=>{const wi=process.argv[2];const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await (await b.newContext({viewport:{width:600,height:400}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:5055/vr/?pr=1');await p.waitForFunction(()=>window.__vr&&__vr.getW(),null,{timeout:30000});
 const t0=Date.now();
 const r=await p.evaluate(i=>{const t=performance.now();__vr.enter(+i);const bt=performance.now()-t;const W=__vr.getW();const out=[];W.scene.traverse(o=>{if(!o.geometry)return;const g=o.geometry;const n=(g.index?g.index.count:g.attributes.position.count)/3*(o.count||1);out.push([o.type,o.material.type,Math.round(n)]);});return {bt,out};},wi);
 console.log('build ms',Math.round(r.bt));r.out.filter(x=>x[2]>1000).forEach(x=>console.log(x.join(' ')));console.log('errors',errs);await b.close();})();
