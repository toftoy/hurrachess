// node vr/test/hands.test.js – gestklassifisering på syntetiske landemerker
global.window={};global.location={search:''};
require('../hands.js');const {classify}=window.Hands;
// hånd i bildeplanet: håndledd (0,0), fingrene peker oppover (-y). ext: 1=strakt, 0=bøyd
function hand(ext,pinch){
  const L=[];for(let i=0;i<21;i++)L.push({x:0,y:0,z:0});
  const xs=[0,-.12,-.04,.04,.12];
  for(let f=1;f<=4;f++){const x=xs[f],b=f*4+1;
    L[b]={x,y:-.42,z:0};L[b+1]={x,y:-.6,z:0};
    if(ext[f]){L[b+2]={x,y:-.72,z:0};L[b+3]={x,y:-.82,z:0};}
    else{L[b+2]={x,y:-.5,z:-.05};L[b+3]={x,y:-.36,z:-.03};}}
  // tommel
  L[1]={x:-.12,y:-.1,z:0};L[2]={x:-.2,y:-.2,z:0};L[3]={x:-.26,y:-.3,z:0};L[4]=ext[0]?{x:-.34,y:-.4,z:0}:{x:-.05,y:-.38,z:-.05};
  if(pinch){L[4]={x:-.06,y:-.62,z:0};L[7]={x:-.07,y:-.64,z:0};L[8]={x:-.05,y:-.64,z:0};}
  return L;}
const cases=[['flat',hand([1,1,1,1,1])],['point',hand([0,1,0,0,0])],['fist',hand([0,0,0,0,0])],['pinch',hand([1,0,1,1,1],true)],[null,hand([1,1,1,0,0])],[null,null]];
let ok=true;for(const [want,L] of cases){const g=classify(L);console.log((g===want?'OK ':'FEIL ')+want+' -> '+g);if(g!==want)ok=false;}
console.log(ok?'alle OK':'FEIL');process.exit(ok?0:1);
