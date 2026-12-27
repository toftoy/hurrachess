/* node stereo.js navn verden x z yaw: VR-bilde (to øyne) og trekanter for begge øyne */
const {chromium}=require('playwright');
(async()=>{const [n,wi,x,z,yaw]=process.argv.slice(2);const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await (await b.newContext({viewport:{width:1200,height:554}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:5055/vr/?pr=1'+(process.env.Q||''));await p.waitForFunction(()=>window.__vr&&__vr.getW(),null,{timeout:30000});await p.evaluate(i=>__vr.enter(+i),wi);await p.waitForTimeout(600);
 await p.addStyleTag({content:'#hud,#ui,#menu,.panel,#intro,#hint,#status,#bar,#top{display:none!important}'});
 const r=await p.evaluate(([x,z,yaw])=>{const v=__vr,W=v.getW(),R=v.renderer;v.pause(true);v.setVR(true);v.rig.position.set(+x,W.debug.H(+x,+z)+1.7,+z);W.move.ground=null;v.rig.rotation.y=0;v.setYaw(+yaw);v.setPitch(0);v.sim(5,1/10);v.step(1,1/30);R.info.autoReset=false;R.info.reset();v.step(1,1/30);return [R.info.render.triangles,R.info.render.calls];},[x,z,yaw]);
 await p.screenshot({path:(process.env.UT||'.')+'/'+n+'.png'});console.log(n,r,errs);await b.close();})();
