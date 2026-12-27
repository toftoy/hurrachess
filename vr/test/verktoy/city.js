const {chromium}=require('playwright');
/* node city.js prefix world x z eyeH yaw pitch */
(async()=>{const [pre,wi,x,z,eh,yaw,pitch]=process.argv.slice(2);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await (await b.newContext({viewport:{width:1000,height:560}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,900));});
 await p.goto('http://localhost:5055/vr/?pr=1'+(process.env.Q||''));await p.waitForFunction(()=>window.__vr&&__vr.getW(),null,{timeout:30000});
 await p.evaluate(i=>{__vr.enter(+i);},wi);await p.waitForTimeout(800);
 await p.addStyleTag({content:'#hud,#ui,#menu,.panel,#intro,#hint,#status,#bar,#top{display:none!important}'});
 const info=await p.evaluate(([x,z,eh,yaw,pitch])=>{__vr.pause(true);const W=__vr.getW();if(x!=='-'){const H=W.debug.H;__vr.rig.position.set(+x,Math.max(H(+x,+z),.15)+(+eh),+z);}
   W.move&&(W.move._g=W.move.ground,W.move.ground=null);
   __vr.rig.rotation.y=0;__vr.setYaw(+yaw);__vr.setPitch(+pitch);__vr.sim(+(window.__sek||.5),1/30);__vr.step(2,1/30);return [__vr.rig.position.toArray().map(v=>+v.toFixed(1))];},[x,z,eh,yaw,pitch]);
 await p.screenshot({path:`${process.env.UT||'.'}/${pre}.png`});console.log(info,'errors',errs);await b.close();})();
