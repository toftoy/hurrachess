const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const q of ['&ruter=0','']){const p=await (await b.newContext({viewport:{width:600,height:400}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,400));});
 await p.goto('http://localhost:5055/vr/?pr=1'+q);await p.waitForFunction(()=>window.__vr&&__vr.getW(),null,{timeout:30000});
 for(const wi of [5,6]){await p.evaluate(i=>__vr.enter(i),wi);await p.waitForTimeout(700);
 console.log(q||'ruter',wi,JSON.stringify(await p.evaluate(()=>{__vr.pause(true);const o=[],R=__vr.renderer;if(!R)return 'ingen renderer';R.info.autoReset=false;for(let y=0;y<6.2;y+=1.05){__vr.rig.rotation.y=0;__vr.setYaw(y);R.info.reset();__vr.step(1,1/60);o.push([Math.round(R.info.render.triangles/1000),R.info.render.calls]);}__vr.pause(false);return o;})),errs);}}
 await b.close();})();
