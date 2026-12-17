/* Øret: klassifiserer mikrofonlyd i lav tone, høy tone, klapp, blåsing og stillhet.
   Ren JS uten avhengigheter, slik at den kan testes i Node (vr/test/ear.test.js).
   Bruk: const ear=Ear.make(sampleRate); hver frame: ear.process(float32[2048], dt) -> tilstand. */
(function(root){
'use strict';
const clamp=(x,a,b)=>x<a?a:x>b?b:x;

function fft(re,im){
  const n=re.length;
  for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
  for(let len=2;len<=n;len<<=1){
    const a=-2*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);
    for(let i=0;i<n;i+=len){
      let cr=1,ci=0;
      for(let k=0;k<len/2;k++){
        const ur=re[i+k],ui=im[i+k],vr=re[i+k+len/2]*cr-im[i+k+len/2]*ci,vi=re[i+k+len/2]*ci+im[i+k+len/2]*cr;
        re[i+k]=ur+vr;im[i+k]=ui+vi;re[i+k+len/2]=ur-vr;im[i+k+len/2]=ui-vi;
        const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t;
      }
    }
  }
}

function make(sr){
  const NF=1024,re=new Float64Array(NF),im=new Float64Array(NF),mag=new Float64Array(NF/2),win=new Float64Array(NF);
  for(let i=0;i<NF;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/(NF-1));
  const binHz=sr/NF,bin=f=>Math.max(1,Math.min(NF/2-1,Math.round(f/binHz)));
  const sr2=sr/2,M=1024,dec=new Float64Array(M),YW=512,TMIN=Math.max(2,Math.floor(sr2/2700)),TMAX=Math.min(M-YW-2,Math.ceil(sr2/65));
  const dfn=new Float64Array(TMAX+2);
  const hist=[];
  const S={lvl:0,floor:.004,active:false,voiced:false,f0:0,pitch01:.5,clarity:0,flat:0,hiRatio:0,
    low:0,high:0,blow:0,loud:0,silent:0,voicedTime:0,events:[],muted:0};
  let t=0,actRun=0,noisyRun=0,pend=null,lastClap=-9,seg=null,mute=0;

  function yin(buf){
    const off=buf.length-2*M;
    for(let i=0;i<M;i++)dec[i]=.5*(buf[off+2*i]+buf[off+2*i+1]);
    let run=0,best=-1,bestV=1;dfn[0]=1;
    for(let tau=1;tau<=TMAX;tau++){
      let s=0;for(let j=0;j<YW;j++){const d=dec[j]-dec[j+tau];s+=d*d;}
      run+=s;dfn[tau]=run>0?s*tau/run:1;
    }
    for(let tau=TMIN;tau<=TMAX;tau++){
      if(dfn[tau]<.2){while(tau+1<=TMAX&&dfn[tau+1]<dfn[tau])tau++;best=tau;bestV=dfn[tau];break;}
      if(dfn[tau]<bestV){bestV=dfn[tau];best=tau;}
    }
    if(best<0)return[0,0];
    let tb=best;
    if(best>TMIN&&best<TMAX){const a=dfn[best-1],b=dfn[best],c=dfn[best+1],den=a-2*b+c;if(Math.abs(den)>1e-9)tb=best+.5*(a-c)/den;}
    return[sr2/tb,clamp(1-bestV,0,1)];
  }

  function spectrum(buf){
    const off=buf.length-NF;
    for(let i=0;i<NF;i++){re[i]=buf[off+i]*win[i];im[i]=0;}
    fft(re,im);
    for(let i=0;i<NF/2;i++)mag[i]=Math.hypot(re[i],im[i]);
    let lg=0,ar=0,n=0,tot=0,hi=0;
    const a=bin(80),b=bin(8000),h=bin(1200);
    for(let i=a;i<=b;i++){const m=mag[i]+1e-9;lg+=Math.log(m);ar+=m;n++;}
    for(let i=bin(60);i<=b;i++){const e=mag[i]*mag[i];tot+=e;if(i>=h)hi+=e;}
    S.flat=n?Math.exp(lg/n)/(ar/n):0;S.hiRatio=tot>0?hi/tot:0;
  }

  function emit(e){S.events.push(e);}

  function process(buf,dt){
    t+=dt;S.events.length=0;
    let s=0;for(let i=buf.length-1024;i<buf.length;i++)s+=buf[i]*buf[i];
    const lvl=Math.sqrt(s/1024);
    let ss=0;for(let i=buf.length-384;i<buf.length;i++)ss+=buf[i]*buf[i];
    const short=Math.sqrt(ss/384);
    S.lvl=lvl;
    // mens vi selv spiller lyd: frys tilstanden i stedet for å nullstille den
    if(mute>0){mute-=dt;S.muted=1;hist.length=0;actRun=0;return S;}
    S.muted=0;
    // støygulv: faller raskt, stiger sakte
    if(lvl<S.floor)S.floor+=(lvl-S.floor)*Math.min(1,dt*6);
    else S.floor+=(lvl-S.floor)*Math.min(1,dt*(S.active?.02:.25));
    S.floor=clamp(S.floor,.0005,.08);
    const thr=Math.max(S.floor*2.6,S.floor+.006);
    const act=lvl>thr&&!S.muted;
    actRun=act?actRun+dt:0;
    S.active=actRun>.03;
    S.loud=act?clamp((lvl-thr)/(thr*6+.03),0,1):0;

    spectrum(buf);
    let f0=0,cl=0;
    if(act)[f0,cl]=yin(buf);
    S.clarity=cl;
    const voiced=act&&cl>.72&&f0>65&&f0<2600;
    S.voiced=voiced;
    if(voiced){S.f0=f0;S.pitch01+=(clamp(Math.log2(f0/80)/Math.log2(2400/80),0,1)-S.pitch01)*Math.min(1,dt*10);S.voicedTime+=dt;}
    else S.voicedTime=Math.max(0,S.voicedTime-dt*2);

    // lav og høy tone, med hysterese
    let lt=0,ht=0;
    if(voiced){
      const k=f0<290?1:f0>430?0:(430-f0)/140;
      const g=.45+.55*S.loud;lt=k*g;ht=(1-k)*g;
    }
    const ease=(v,tg)=>v+(tg-v)*Math.min(1,dt*(tg>v?7:2.2));
    S.low=ease(S.low,lt);S.high=ease(S.high,ht);

    // blåsing / shhh: stemmeløs, støyaktig og vedvarende
    const noisy=act&&!voiced&&cl<.6&&(S.flat>.18||S.hiRatio>.5);
    noisyRun=noisy?noisyRun+dt:Math.max(0,noisyRun-dt*3);
    S.blow=ease(S.blow,noisyRun>.22?clamp(.4+S.loud,0,1):0);

    // klapp: brå start, bredbåndet, ingen tonehøyde, og rask avklinging
    const prev=hist.length?hist.reduce((a,b)=>a+b,0)/hist.length:short;
    if(!pend&&!S.muted&&t-lastClap>.22&&short>thr*1.8&&short>prev*4.5&&cl<.6&&S.hiRatio>.3){
      pend={t0:t,peak:short,bad:0};
    }
    if(pend){
      pend.peak=Math.max(pend.peak,short);
      if(voiced)pend.bad++;
      const age=t-pend.t0;
      if(age>=.09){
        if(pend.bad<2&&short<pend.peak*.35){emit({type:'clap',strength:clamp(pend.peak*4,0,1.5)});lastClap=t;noisyRun=0;}
        pend=null;
      }
    }
    hist.push(short);if(hist.length>10)hist.shift();

    // fraser: sammenhengende tonesegmenter, til kall og svar
    if(voiced){
      if(!seg)seg={t0:t,n:0,sum:0,low:0,notes:[]};
      seg.n++;seg.sum+=f0;seg.low+=f0<330?1:0;seg.last=t;
      if(seg.notes.length<64&&seg.n%3===0)seg.notes.push(f0);
    }else if(seg&&t-seg.last>.18){
      const dur=seg.last-seg.t0;
      if(dur>.12)emit({type:'phrase',dur,f0:seg.sum/seg.n,low:seg.low/seg.n>.6,notes:seg.notes});
      seg=null;
    }

    S.silent=S.active||S.blow>.2?0:S.silent+dt;
    return S;
  }
  return{process,state:S,mute(sec){mute=Math.max(mute,sec);pend=null;}};
}
const Ear={make};
if(typeof module!=='undefined'&&module.exports)module.exports=Ear;else root.Ear=Ear;
})(typeof self!=='undefined'?self:this);
