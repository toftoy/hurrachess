const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errs=[];
for(const [w,h,n] of [[844,390,'land'],[390,844,'port']]){const p=await b.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:5055/vr/');await p.waitForTimeout(1500);await p.screenshot({path:(process.env.UT||'.')+'/intro_'+n+'.png'});await p.close();}
// cycle all worlds
const p=await b.newPage({viewport:{width:800,height:450}});p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('http://localhost:5055/vr/');await p.waitForTimeout(2500);
const n=await p.evaluate(()=>__vr.worlds.length);console.log('n',n);
for(let i=0;i<n;i++){await p.evaluate(i=>__vr.enter(i),i);await p.waitForTimeout(1500);await p.screenshot({path:(process.env.UT||'.')+'/w'+i+'.png'});console.log(i,'ok');}
console.log('errors',errs);await b.close();})();
