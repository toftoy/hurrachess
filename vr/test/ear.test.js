// Kjør: node vr/test/ear.test.js
// Syntetiske signaler mates inn i 60 fps-biter, som fra AnalyserNode i nettleseren.
const Ear=require('../ear.js');
const SR=48000,HOP=800,N=2048;
let seed=1;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const noise=()=>rnd()*2-1;

function run(gen,secs,{onFrame}={}){
  const ear=Ear.make(SR),ring=new Float32Array(N),total=Math.round(secs*SR);
  const events=[];let n=0,st;
  // et sekund med svak bakgrunnsstøy først, så gulvet setter seg
  for(let i=0;i<SR;i+=HOP){for(let k=0;k<HOP;k++){ring.copyWithin(0,1);ring[N-1]=noise()*.002;}ear.process(ring,HOP/SR);}
  while(n<total){
    for(let k=0;k<HOP;k++,n++){ring.copyWithin(0,1);ring[N-1]=gen(n/SR)+noise()*.002;}
    st=ear.process(ring,HOP/SR);
    st.events.forEach(e=>events.push(Object.assign({t:n/SR},e)));
    if(onFrame)onFrame(st,n/SR);
  }
  return{st,events};
}
function avg(gen,secs,key,from=.5){let s=0,c=0;run(gen,secs,{onFrame:(st,t)=>{if(t>from){s+=st[key];c++;}}});return s/c;}

const hum=f=>t=>{const ph=2*Math.PI*f*(t-.01*Math.cos(2*Math.PI*5*t)/(2*Math.PI*5));let s=0;for(let h=1;h<=8;h++)s+=Math.sin(ph*h+h)*(1/h)*(h===2||h===3?1.4:1);return .08*s;};
const sine=(f,a=.1)=>t=>a*Math.sin(2*Math.PI*f*t);
let bp=0,bp2=0;
const shh=t=>{const w=noise();const h=w-bp;bp=w;return .06*h;};
function clapAt(times){
  return t=>{let s=0;for(const c of times){const d=t-c;if(d>=0&&d<.25)s+=noise()*.6*Math.exp(-d/.018)*(d<.002?d/.002:1);}return s;};
}

const results=[];
function check(name,ok,info){results.push([name,ok,info]);}

{const r=run(t=>0,3);check('stillhet: ingen hendelser',r.events.length===0,r.events.length);check('stillhet: silent teller',r.st.silent>2.5,r.st.silent.toFixed(2));check('stillhet: lav/høy ~0',r.st.low<.05&&r.st.high<.05,[r.st.low,r.st.high].map(v=>v.toFixed(2)));}
for(const f of [95,130,180,240]){const lo=avg(hum(f),2,'low'),hi=avg(hum(f),2,'high');check(`nynning ${f} Hz -> lav`,lo>.45&&hi<.12,`low=${lo.toFixed(2)} high=${hi.toFixed(2)}`);}
for(const f of [520,700,1200,1900,2400]){const lo=avg(sine(f),2,'low'),hi=avg(sine(f),2,'high');check(`høy tone ${f} Hz -> høy`,hi>.45&&lo<.12,`low=${lo.toFixed(2)} high=${hi.toFixed(2)}`);}
{const r=run(hum(130),2);check('nynning: ingen klapp',!r.events.some(e=>e.type==='clap'),r.events.map(e=>e.type).join(','));}
{const r=run(clapAt([.3,1.0,1.7]),2.4);const n=r.events.filter(e=>e.type==='clap').length;check('tre klapp -> tre hendelser',n===3,n);}
{const lo=avg(clapAt([.3,1.0,1.7]),2.4,'low',0),hi=avg(clapAt([.3,1.0,1.7]),2.4,'high',0);check('klapp gir ikke tone',lo<.05&&hi<.05,`low=${lo.toFixed(3)} high=${hi.toFixed(3)}`);}
{const b=avg(shh,2,'blow',1),lo=avg(shh,2,'low',1),hi=avg(shh,2,'high',1);const r=run(shh,2);check('shhh -> blås',b>.4&&lo<.1&&hi<.1,`blow=${b.toFixed(2)} low=${lo.toFixed(2)} high=${hi.toFixed(2)}`);check('shhh: ingen klapp',!r.events.some(e=>e.type==='clap'),r.events.map(e=>e.type).join(','));}
{// "ta": kort konsonant etterfulgt av vokal skal ikke regnes som klapp
 const ta=t=>{const d=t-.5;if(d<0)return 0;if(d<.02)return noise()*.3;if(d<.35)return hum(140)(t);return 0;};
 const r=run(ta,1.2);check('stavelse "ta" er ikke klapp',!r.events.some(e=>e.type==='clap'),r.events.map(e=>e.type).join(','));
 check('stavelse gir frase',r.events.some(e=>e.type==='phrase'&&e.low),JSON.stringify(r.events.map(e=>e.type)));}
{const r=run(t=>t<.6?hum(120)(t):0,1.5);const p=r.events.find(e=>e.type==='phrase');check('hu-frase er lav, ~0.6 s',p&&p.low&&p.dur>.45&&p.dur<.75,p&&p.dur.toFixed(2));}
{// stillhet etter lyd teller opp igjen
 const r=run(t=>t<.5?hum(120)(t):0,3);check('stillhet etter nynning',r.st.silent>2,r.st.silent.toFixed(2));}
{// klapp med samtidig sterk bakgrunnsvind
 const g=t=>shh(t)*.4+clapAt([.8])(t);const r=run(g,1.6);check('klapp over vindsus',r.events.some(e=>e.type==='clap'),r.events.map(e=>e.type).join(','));}

{const lo=avg(sine(110,.05),2,'low');check('ren sinus 110 Hz -> lav',lo>.45,lo.toFixed(2));}
{const quiet=t=>hum(150)(t)*.15;const lo=avg(quiet,2,'low');check('svak nynning (-16 dB) -> lav',lo>.35,lo.toFixed(2));}
// nye lydtyper: plystring, vokalfarge og smatting
{const w=avg(sine(1500,.08),2,'whistle'),hi=avg(sine(1500,.08),2,'high');const r=run(sine(1500,.08),2);check('plystring 1500 Hz -> whistle',w>.5&&!r.events.some(e=>e.type==='clap'||e.type==='click'),`whistle=${w.toFixed(2)} high=${hi.toFixed(2)}`);}
{const w=avg(hum(220),2,'whistle'),w2=avg(t=>hum(520)(t),2,'whistle');check('sang er ikke plystring',w<.05&&w2<.05,`${w.toFixed(2)} ${w2.toFixed(2)}`);}
const vowel=(f,form)=>t=>{const ph=2*Math.PI*f*t;let s=0;for(let h=1;h<=24;h++){const fh=f*h;if(fh>4000)break;const g=Math.exp(-Math.pow((fh-form[0])/180,2))+.8*Math.exp(-Math.pow((fh-form[1])/260,2))+.05;s+=Math.sin(ph*h+h)*g/Math.sqrt(h);}return .06*s;};
{const u=avg(vowel(160,[300,800]),2,'bright'),i=avg(vowel(160,[280,2300]),2,'bright');check('vokal: «iii» lysere enn «ooo»',i-u>.3,`ooo=${u.toFixed(2)} iii=${i.toFixed(2)}`);}
const clickAt=times=>t=>{let s=0;for(const c of times){const d=t-c;if(d>=0&&d<.06)s+=noise()*.35*Math.exp(-d/.004);}return s;};
{const ts=[0,1,2,3,4,5,6,7].map(k=>.4+k*.19);const r=run(clickAt(ts),2.4);const nc=r.events.filter(e=>e.type==='click').length,ncl=r.events.filter(e=>e.type==='clap').length;check('smatting (8 klikk) -> klikk, ikke klapp',nc>=6&&ncl===0,`click=${nc} clap=${ncl}`);}
{const r=run(clapAt([.5]),1.4);check('ett klapp -> clap (ikke click)',r.events.filter(e=>e.type==='clap').length===1&&!r.events.some(e=>e.type==='click'),r.events.map(e=>e.type).join(','));}
{const ear=Ear.make(SR),buf=new Float32Array(N);for(let i=0;i<N;i++)buf[i]=hum(130)(i/SR);const t0=process.hrtime.bigint();for(let i=0;i<600;i++)ear.process(buf,1/60);const ms=Number(process.hrtime.bigint()-t0)/1e6/600;check('tid per bilde < 1.5 ms',ms<1.5,ms.toFixed(3)+' ms');}
{// mute fryser tilstanden
 const ear=Ear.make(SR),ring=new Float32Array(N);let st;for(let i=0;i<120;i++){for(let k=0;k<HOP;k++){ring.copyWithin(0,1);ring[N-1]=hum(130)((i*HOP+k)/SR);}st=ear.process(ring,HOP/SR);}
 const lo=st.low;ear.mute(1);for(let i=0;i<30;i++){for(let k=0;k<HOP;k++){ring.copyWithin(0,1);ring[N-1]=0;}st=ear.process(ring,HOP/SR);}
 check('mute fryser lav tone',Math.abs(st.low-lo)<1e-9&&lo>.4,lo.toFixed(2));}
let fail=0;for(const[n,ok,info]of results){console.log((ok?'OK   ':'FEIL ')+n+'  '+(info!==undefined?info:''));if(!ok)fail++;}
console.log(fail?`${fail} feil`:'alle OK');process.exit(fail?1:0);
