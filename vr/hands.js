/* Håndstyring (beta): bakkamera + MediaPipe HandLandmarker.
   Gester: klyp = velg, pek = gå, flat hånd = brems/stopp.
   Lastes først når brukeren slår det på (WASM ~15 MB fra jsdelivr).
   ?mp=<url> overstyrer hvor tasks-vision hentes fra (brukes i test). */
(function(){
const VER='1.4.0';
const QP=new URLSearchParams(location.search);
const MPQ=QP.get('mp'),LOCAL=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
/* ?mp= bare lokalt eller som sti på samme nettsted, aldri fremmed kode */
const BASE=(MPQ&&(LOCAL||(/^\/[^\/]/.test(MPQ)&&!/[:\\]/.test(MPQ))))?MPQ:('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@'+VER);
const MODEL='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z-b.z)*.5);
// Ren funksjon, testbar uten kamera: 21 landemerker -> 'pinch'|'point'|'flat'|'fist'|null
function classify(L){
  if(!L||L.length<21)return null;
  const w=L[0],palm=d(w,L[9])||1e-3;
  const ext=i=>d(L[i],w)>d(L[i-2],w)*1.12&&d(L[i],w)>palm*1.05; // tupp lenger ut enn PIP-ledd
  const idx=ext(8),mid=ext(12),rng=ext(16),pky=ext(20);
  const pinch=d(L[4],L[8])<palm*.32&&d(L[8],w)>palm*1.0; // knyttneve: pekefinger ligger inntil håndflaten
  if(pinch)return 'pinch';
  if(idx&&mid&&rng&&pky)return 'flat';
  if(idx&&!mid&&!rng&&!pky)return 'point';
  if(!idx&&!mid&&!rng&&!pky)return 'fist';
  return null;
}

function make(onGesture){
  const st={on:false,ms:0,fps:0,gesture:null,err:null,loading:false};
  let lm=null,video=null,stream=null,raf=0,lastRun=0,lastG=null,same=0,emitted=null,nRuns=0,tSum=0,tWin=0;
  async function start(){
    if(st.on||st.loading)return st;st.loading=true;st.err=null;
    try{
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:320},height:{ideal:240},frameRate:{ideal:30}},audio:false});
      video=document.createElement('video');video.playsInline=true;video.muted=true;video.srcObject=stream;await video.play();
      if(!lm){
        const mp=await import(BASE+'/vision_bundle.mjs');
        const fs=await mp.FilesetResolver.forVisionTasks(BASE+'/wasm');
        const opts=del=>({baseOptions:{modelAssetPath:MODEL,delegate:del},runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.5,minTrackingConfidence:.5});
        try{lm=await mp.HandLandmarker.createFromOptions(fs,opts('GPU'));st.delegate='GPU';}
        catch(e){lm=await mp.HandLandmarker.createFromOptions(fs,opts('CPU'));st.delegate='CPU';}
      }
      st.on=true;loop();
    }catch(e){st.err=String(e&&e.message||e);stop();}
    st.loading=false;return st;
  }
  function stop(){
    st.on=false;cancelAnimationFrame(raf);
    if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video=null;
    if(emitted){emitted=null;onGesture(null);}
  }
  function loop(){
    if(!st.on)return;raf=requestAnimationFrame(loop);
    const now=performance.now();if(now-lastRun<Math.max(90,st.ms*7)||!video||video.readyState<2)return; // ~10 Hz; tregere hvis hver deteksjon er dyr, så 60 fps holder
    lastRun=now;const t0=performance.now();
    let g=null;
    try{const r=lm.detectForVideo(video,now);g=classify(r.landmarks&&r.landmarks[0]);}catch(e){st.err=String(e.message||e);}
    const ms=performance.now()-t0;st.ms+=(ms-st.ms)*.2;nRuns++;tSum+=ms;
    if(now-tWin>1000){st.fps=nRuns;nRuns=0;tWin=now;}
    if(g===lastG)same++;else{same=1;lastG=g;}
    if(same===2&&g!==emitted){emitted=g;st.gesture=g;onGesture(g);} // to like treff på rad
  }
  return {start,stop,state:st};
}
window.Hands={make,classify};
})();
