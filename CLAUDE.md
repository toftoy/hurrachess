# hurrachess / vr – notater for Claude

Brukeren (Tor) skriver norsk; svar på norsk. Målplattform: **iPhone Safari i Cardboard-briller**.
Live: https://toftoy.github.io/hurrachess/vr/ (GitHub Pages fra `main`, push til main publiserer).

## Ønsker fra brukeren
- Magnetknappen på brillene virker ikke: bruk aldri den som input.
- Input som finnes: gyro, gå på stedet (skritt-deteksjon), blikk-knapper (dwell), se ned for å bremse/stoppe, trykk på skjermen, stemme/lyd, (beta) håndgester.
- Hold 60 fps på iPhone. Si fra hvis noe er for tungt.
- Lag én verden skikkelig heller enn flere halvgode. Hovedverden er **Nordlysekko**.
- Vis bare resultater som holder ca. 8/10. Ta skjermbilder og kritiser dem selv først.
- Ikke spør om bekreftelse på små valg. Commit i små steg.

## Filer
- `vr/index.html` – rammeverket: renderer, post (MSAA-RT → bloom → linseforvrengning), stereo, gyro, skritt, blikk-knapper, HUD, lyd-motor (`AU`), verdensliste og Virkelighet+ (kamera). De andre verdenene ligger i egne filer. `cabinKit()` deles av vinterlandsbyen og Nordlysekko.
- `vr/nordlys.js` – `window.buildNordlys(X)`: dalen (terreng, nordlys, trær, sopp, rev, ugle, hytte, lyd, mikrofon, 8 oppdagelser). `X` er verktøykassa fra index.html (`T, C, toast, discover, AU, rig, head, cabinKit, glowSprite, pxScale, setSlow …`).
- `vr/havdypet.js` – `window.buildHavdypet(X)`: korallrevet. Prosedyriske fisk (`fishGeo(spec)`: kropp med ringer, gaffelhale, rygg-/gattfinne, øyne, farge per art via `col(s,y)`), svømmebevegelse i vertex-shaderen (`fishMat`), stimer som følger en vandrende bane og viker unna spilleren. Koraller (hjortetakk, hjernekorall, gorgonvifte, anemone, rørsvamp) og tare er hver ett InstancedMesh med vertex-farger. `reef(mat,{sway,caus,glow})` legger til kaustikk ovenfra og svai. Ca. 280k trekanter, ca. 65 tegnekall.
- `vr/vinter.js` – `window.buildVinter(X)`: julelandsbyen. Polart terreng med snøshaderen (snønormaler, glitter) og nedtråkkede stier (`aPath`, `pathAt()`), graner fra `spruceGeo` (kopi fra nordlys.js), julegran med 150 lys og stjerne, lysslynger under takskjegget (alle pærer i én Points-sky med blink i shaderen), bål med flammer i shader (plan som snur seg mot kameraet), lykter, kirke med saltak, snømann, slede (Tube-meier), Quaternius-reinsdyr som går og beiter. Hyttene kaster ikke skygge.
- `vr/rommet.js` – `window.buildRommet(X)`: teksturer bakes én gang med 3D-Perlin i ekvirektangulære canvas (ingen sømmer, huskes i `window.__romBake`, ca. 1,4 s første gang i containeren). Jorda er en ShaderMaterial (dag/natt, bylys, havspekulært, skyer med egen rotasjon, atmosfærekant), Mars/månen har kratre i `bumpMap`, gasskjempe med storm og ringer med planetskygge (stråle mot sola i ringshaderen). Sort hull: kule med BackSide-shader som strålefølger (Schwarzschild-bøying `-1.5*h²*p/r⁵`, maks 90 steg) og samler akkresjonsskiva, og slår opp i himmelteksturen. Bøyningen tones ut mot kulekanten, ellers synes kanten. Skipsspor og komethaler er én Points-sky (`gl3`). Ca. 73k trekanter, 80 tegnekall.
- `vr/fantasi.js` – `window.buildFantasi(X)`: samme bane som før, men solnedgangshimmel (`skyCol()` deles av himmel og skyhav, så horisonten møtes), uendelig skyhav-plan som følger riggen og slår opp i en flisbar støytekstur (periodisk Perlin), svevende øyer, sopp, krystaller og fosser slått sammen til ett mesh hver med svev i vertex-shaderen (`aB` + `BOB`), lysormer i én Points-sky, himmelhvaler med bølgende hale. Ca. 130k trekanter, 35 tegnekall.
- `vr/byen.js` – `window.buildByen(X,'bryggen'|'hellen')`: ekte steder i Bergen fra åpne kartdata, i blåtimen. Leser `assets/city/<navn>.json` synkront (stjerner og start må finnes ved bygging) og `<navn>_g.jpg` (malt bakketekstur). Bygningene lages i JS: vegger som firkanter per kant (gavlpunkt settes inn der v=0), tak klippes i plane biter med Sutherland–Hodgman (saltak, valm, pult, flatt med hull via `ShapeUtils`). Vinduer, etasjer (3 m), butikkvinduer og trepanel tegnes i vegg-shaderen (`aW`=u,v,kantlengde,vegghøyde; `aB`=id,flagg). Bakken får flisbar detaljstøy nær kameraet. Sjøen er en shader med himmelrefleks og glitter som tones ut med avstand (ellers blir det rutemønster). Kollisjon mot alle veggkanter i et 8 m-rutenett (`move.collide`, ny krok i index.html). Gatelys er én Points-sky og lysflekker på bakken. Bryggen ca. 230k trekanter, Hellen ca. 360k, ca. 10 tegnekall.
- `vr/tools/city/` – datapipeline (Python, kjøres i containeren): `dtm.py` henter Kartverket DTM 1 m (WCS 1.0.0 på wcs.geonorge.no, `nhm_dtm_topo_25833`, GeoTIFF), `grab.py` henter Overture (pyarrow S3, anonym, us-west-2, release `2026-12-16.0`, bbox-filter på `bbox.xmin` osv.; DuckDB httpfs og overturemaps-CLI er blokkert), `build.py <navn> <steg> <teksturpx> <x,z> [look R]` lager JSON + tekstur. Lokale koordinater: x=E−e0, z=n0−N (EPSG:25833). Bryggen: 5.3225, 60.3967, ±500 m, steg 4. Hellen: 5.2983, 60.4259, ±750 m, steg 6, start `-4.3,16.8 look 80` (80 m foran skolen). OSM-farger (#ff0000) dempes med `tame()`. Skog kommer bare fra OSM (`land`), ikke `land_cover` (satellitt satte skog midt i byen). Tett bebyggelse og hele sentrum på Bryggen males som brostein. Kreditering vises i hjelpeteksten: Kartverket (CC BY 4.0), Overture Maps / © OpenStreetMap-bidragsytere (ODbL).
- `vr/korn.js` – `window.makeKorn(X,{ground,center,size})`: 65 536 snø- og lyskorn simulert på grafikkortet (WebGL2, FloatType-teksturer, ping-pong: fart-pass og posisjon-pass). Høydekart 512² (±256 m) slås opp bilineært for hånd (flyttall kan ikke filtreres på iOS). Kornene går rundt kanten av en 48×22×48 m boks rundt spilleren. Returnerer null uten `EXT_color_buffer_float`, da brukes den gamle CPU-snøen. `?korn=0` slår av, `?korn=128` gir 16k korn. Bare 30 % av kornene lades av sang og 50 % av nynning, ellers blir himmelen et hvitt teppe.
- `vr/ear.js` – `Ear.make(sr)`: lydklassifisering per 2048-blokk (YIN-tonehøyde, spektral flathet, klapp via onset+rask decay, blås, fraser). `mute(sek)` fryser tilstanden (brukes når appen selv lager lyd).
- `vr/hands.js` – `Hands.make(cb)`: bakkamera + MediaPipe HandLandmarker. Lastes først når brukeren trykker «✋ Hånd (beta)». `?mp=<url>` overstyrer CDN.
- `vr/lib/` – three.js **r128** (`three.min.js`, `GLTFLoader.js`, `SkeletonUtils.js`) fra npm `three@0.128.0`. Ikke oppgrader uten å teste shader-injeksjonene.
- `vr/assets/fox.glb` – Khronos glTF-Sample-Models «Fox». Modell: PixelMannen (CC0). Rigging/animasjon: tomkranis (CC-BY 4.0). glTF-konvertering: @AsoboStudio og @scurest. Kreditering kreves for CC-BY-delen.

- `vr/assets/stag.glb`, `deer.glb`, `husky.glb`, `wolf.glb` – Quaternius «Ultimate Animated Animals» (CC0). Hentet fra npm-pakken `@netforge/asset-library-files` (optimaliserte CC0-kopier, NOTICE krediterer Quaternius) fordi Google Drive ga «Quota exceeded». Pakket ut med gltf-transform: meshopt og kvantisering fjernet, duplikatanimasjoner (`AnimalArmature|…`) og ubrukte klipp slettet. Klipp: Idle, Idle_2, Idle_Headlow/Idle_2_HeadLow, Eating, Walk, Gallop. Pakken har 222 lavpolymodeller (Quaternius og Kenney, alle CC0, oversikt i `library/index.json`). Ulven er bearbeidet med et gltf-transform-skript (meshopt-dekoding, `dequantize`, `prune`, sletter klipp som ikke er i lista). Den har ikke noe hyleklipp, så hylestillingen lages ved å bøye `Neck1–3` og `Head` med positiv `rotation.x` etter `mixer.update`.
- `vr/assets/vintage_oil_lamp.glb`, `wooden_lantern_01.glb` – Poly Haven (CC0), 7–8k trekanter. 1k-glTF lastet ned (API: `api.polyhaven.com/files/<id>`, noen teksturer ligger under `Models/jpg/1k/`), teksturer skalert til 512/256 med PIL og pakket til GLB med gltf-transform. `cabinKit().props(cb)` setter to oljelamper (bordet og peishylla, skala .5–.55, modellen er 0,8 m høy) og to lykter ved døra. Flammen er additiv med dempet farge, ellers blir den en hvit klatt. Bare hytta i Nordlysekko har dem.
- `vr/assets/tex/` – Poly Haven (CC0): `snow_02` (snow_nor 1k, snow_diff 512), `wood_planks` (planks_*), `weathered_planks` (floor_*). Skalert ned og komprimert med PIL (q80). Snøen brukes i terreng-shaderen via world-xz (`uSnowN`, `uSnowD`), plankene i `cabinKit()`.

- `vr/assets/snd/` – Freesound CC0-opptak (kreditering i `CREDITS.txt`): `wind`, `gust`, `fire` (looper, crossfades i JS med `loopify()`), `owl` (2 kattugle-rop à 4,6 s), `howl` (2 ulvehyl à 7 s, spilles med rate 1,12–1,25 så de låter som husky), `ice` (4 isdrønn à 2,5 s), `steps` (12 snøskritt à 0,45 s), `foxbark`. Hentet uten API-nøkkel: søkesiden `freesound.org/search/?q=…&f=license:"Creative Commons 0"` lister `data-mp3`, og `-lq` byttes med `-hq`. Lisensen sjekkes på lydens side (`publicdomain/zero/1.0`). Skript ligger ikke i repoet: ffmpeg + numpy (highpass, afftdn, kutt, mono, 56–64 kbps).

## Nordlysekko: hva lyd gjør
| Lyd | Respons |
|---|---|
| Dyp nynning (f0 < 290 Hz) | turkist lys og glitrende korn sprer seg under snøen, sølvgrå lystrær og små glødesopp vokser, bålet i hytta blusser |
| Lys tone (f0 > 430 Hz) | nordlyset våkner, farge følger tonehøyden; lang høy tone → «Nordlyskrona» (corona) |
| Klapp | ekkoring ruller over dalen, revene flykter, uglen svarer etter hvert |
| Blåsing/sss | vind i trærne, snøkast |
| Stillhet | revene kommer nærmere og setter seg |
| Melodi (flere toner) | dalen synger den tilbake (pentaton, FM-klokker) |
| All sang og nynning (akkumulert «varme») | julelys tennes i granene (nedenfra og opp, nærmeste foran deg først) og vinduer tennes i 8 gårder i liene, med en liten klokke per lys |
| Syng lyst nær glenna | reinflokken (2 bukker, 3 simler) slutter å beite og snur seg mot deg. Klapp får dem til å galoppere bort |
| Syng nær huskyen | huskyen ved hytta følger deg når du kommer nær, og hyler med når du synger (syntetisert hyl) |
| Vokal «ooo» / «iii» (spektral lyshet) | «ooo» gir rød topp på nordlyset, «iii» gir gulgrønn underkant |
| Plystring (ren tone > 800 Hz) | nordlyset blir rosa/lilla |
| Smatting/tungeklikk (raske serier) | fargede gnister ruller sidelengs gjennom gardinene (6 ringbuffer-krusninger) |
| (Omgivelser) | ekte vind (sterkere ved blåsing, ulende vindkast), knitrende bål i hytta, snøskritt når du går (hver 0,8 m), isdrønn fra vannet hvert 14.–38. sekund, kattugle svarer på kort dyp tone, rev bjeffer når du klapper |
| (Korn på grafikkortet) | snøfall i stillhet; blåsing løfter fokksnø i en kjegle dit du ser; lys sang får lyskorn (nordlysfarge) til å virvle rundt deg og stige; nynning får kornene på bakken til å gløde og hoppe i ringer utover; klapp sender en ring som feier kornene utover |
| Hold en lang tone (> 2,2 s) | ulveflokken (3) på høyden til venstre for start (`WOLF`, 44 m) snur seg mot deg, legger hodet bakover og hyler etter tur. Hylene kommer fra der ulvene står (HRTF). Klapp får dem til å galoppere bort, og de kommer tilbake etter ca. 20 s |
| Syng mens du ser mot isen | et gyllent hologram av ildreven (fox.glb ×34) bygges opp av skannelinjer på isen og snur seg mot deg |

## Lærdommer (three r128 / Safari)
- `InstancedMesh.setColorAt` lager `instanceColor` med lengde `count*3`. Sett `mesh.count=0` **etter** at alle farger er initialisert, ellers blir bufferen tom og alt blir svart.
- I r128 får fragment-shaderen bare `USE_COLOR` (ikke `USE_INSTANCING_COLOR`) når instanceColor brukes. Bruk `#ifdef USE_COLOR` i fragment-injeksjoner.
- `patch` er reservert ord i GLSL ES 3 (feiler i WebGL2). Unngå.
- Polar terrengmesh: sjekk vindingsrekkefølgen. Feil retning = usynlig terreng ovenfra.
- iOS-lyd (Tor fikk ikke lyd første gang): (1) `navigator.audioSession.type` = `playback` ved oppstart og `play-and-record` før `getUserMedia`, ellers demper stillemodus-bryteren alt. (2) Mikrofon-spørsmålet setter AudioContext på pause: `onstatechange` og alle trykk kaller `resume()`. (3) Analyser-noden må kobles via stum gain til `destination`, ellers kan Safari gi bare nuller. (4) iOS viser ett tillatelsesvindu om gangen: `startApp` venter på bevegelsestillatelsen før `W.onStart()` ber om mikrofon. Feiler mikrofonen, prøver et trykk på skjermen igjen. (5) `visibilitychange`/`pagehide`: `goAway()` suspenderer AudioContext og stopper mikrofon og kamera, `comeBack()` starter dem igjen. `AU.away` hindrer at auto-resume slår lyden på mens siden er skjult. (6) Menyen viser `lyd <state> <rate>k · mic <nivå>%` (eller `mic av: <feil>`) for feilsøking. Står mic på 0.0 % gis det et varsel etter 4 s.
- Mikrofon kan bare startes etter brukertrykk på iOS: verdenen bruker `W.onStart()` (kalles fra Start-knappen), ikke `onEnter`.
- Lyd appen selv spiller (ekko, klokker) må ikke trigge øret: kall `ear.mute(sek)`, som fryser tilstand i stedet for å nullstille den.
- Bloom: terskel .68 og mørk snø. Lys snø + hemi > .5 blåser ut alt.
- Skyggekart: `autoUpdate=false`, oppdateres annenhver frame. Sopp kaster ikke skygge (for mange trekanter).
- Adaptiv pixel ratio: senkes med .25 hvis snitt-frametid > 1/52 s, økes etter 8 s god ytelse. `?pr=1` låser.
- Trekantbudsjett: ca. 470k ved start og 950k i VR etter full vekst (to øyne). Hold det der eller lavere.
- Hologram av skinnet modell: `MeshBasicMaterial` har ikke `objectNormal` i r128 (bare med envmap), og normalene etter skinning var ubrukelige. Regn normalen i fragment-shaderen med `cross(dFdx(v),dFdy(v))` (`material.extensions={derivatives:true}`). Bruk additiv blending med kun FrontSide og lav styrke, ellers blir det en mettet hvit klatt. Varm farge gir kontrast mot det turkise nordlyset.
- `setColorAt` multipliserer med vertex-fargene. Hus med snøtak trenger egen geometri per husfarge, ellers blir snøen rød.
- Teksturer: photo-teksturer kolliderer med low-poly-stilen på steiner og trær. Bruk dem der man kommer nær (hyttevegger, gulv) og som normalkart på snøen. Snøens farge-tekstur brukes bare svakt (35 %, kun nær), ellers synes gjentakelsen.
- Skinnede modeller (Quaternius): `Box3.setFromObject` måler geometrien, men skjelettet har egen skala (ca. 1/100). Mål høyden med `SkinnedMesh.boneTransform` på et utvalg punkter (`sizeTo()` i nordlys.js).
- Google Drive-nedlastinger (Quaternius) krever både drive.google.com og drive.usercontent.google.com, og populære filer gir «Quota exceeded». Se etter CC0-kopier på npm først.
- Kommentarer i én-linjes kode: bruk `/* */`, aldri `//` midt på en linje.
- Klapp kontra klikk (ear.js): en transient venter .42 s. Kommer en ny innen .5 s, er det en serie og alle blir `click`. Ellers blir den `clap`. Ekkoet kommer derfor ca. .4 s etter klappet. Kort energi = maks av 256-prøvers vinduer over de siste 1024, og `lastTick` settes til onset-tid, ellers telles raske klikk for lite.
- Falsk mikrofon i headless Chromium (`mic.js`) gir nivå 0 i dette oppsettet (også på eldre versjoner). Stol på `ear.test.js` og `W.fake`.
- Samples og øret: alt appen spiller som kan ligne klapp eller tone, må ha `ear.mute()`. Bålet lavpasses til 2,2 kHz, så knitringen ikke blir klikk (transient krever `hiRatio>.3`). Skrittene muter 0,2 s. Mp3 har encoder-padding: `loopify()` kutter 60 ms i hver ende og crossfader 1,5 s, så loopene blir sømløse. Syntese brukes fortsatt som reserve til lydene er lastet.
- Grantrærne i Nordlysekko: 14 grener per etasje med myke normaler (pekende ut og opp). Fjellene har myk rygg (`sqrt(q²+.014)`) og glatte normaler fra høydefunksjonen utenfor 45 m. Det ga +11 % trekanter (ca. 555k/frame). Oppdeling av instansierte trær i ruter for frustum-culling ga 130 ekstra tegnekall uten å spare trekanter, så det er reversert.
- Mange små `Mesh`-er (gammel tare: 276 stk.) koster mer enn ett instansiert mesh med svai i shaderen.
- `cabinKit()` slår sammen meshene som deler materiale (`mergeStatic`), ellers koster 8 hytter 200+ tegnekall. Saltaket er et ekstrudert prisme med snøprisme oppå og gavler i veggfargen.
- Hyttevinduer: veggene med vindu bygges av fire biter rundt et hull (`wallHole`), kollisjonsboksen er fortsatt hel. Glasset er én ShaderMaterial med `gl_FrontFacing`: forsiden (utenfra) er varmt opplyst og nesten ugjennomsiktig, baksiden (innenfra) er nesten klar. Hvite karmer og sprosser. Inne dempes utelyset bare 40 % (hemi) og 60–75 % (måne), ellers er det svart ute når man ser ut. Glødesprites utenfor vinduene skjules når man er inne.
- Lyd med retning (HRTF): `AU.at(x,y,z,{dest,roll,ref})` gir en inngang til en PannerNode som står fast i verden, og `auListener()` flytter lytteren etter hodet 20 ganger i sekundet med `setTargetAtTime` (bråe hopp har gitt knasing i WebKit). `AU.around(r,dy)` gir en kilde i tilfeldig retning. I nordlys.js returnerer `panTo(x,z,y)` et punkt i stedet for et tall, og `out()` tar begge. Skritt og vind er fortsatt vanlig stereo. `?hrtf=0` gir equalpower. Test: L/R-måling med ChannelSplitter (ugle til venstre gir L/R ca. 1,45 med HRTF).
- MediaPipe: `detectForVideo` er synkron på hovedtråden. Kjør maks ~10 Hz og senk frekvensen hvis den er treg (`max(90, ms*7)` ms). WASM er 15 MB, så ikke vendor den.

## Estetikk (Tor: «livet gjør dalen styggere»)
- Livet skal pynte på vinteren, ikke erstatte den. Snøen forblir hvit. Ingen grønn mose: den ble enten myr eller kamuflasjeflekker.
- Lys under snøen skal være mykt og lavfrekvent, med glitrende korn nær kameraet. Unngå skarpe isolinjer fra støy, for de ser ut som krusedull.
- Trærne skal være dempet sølvgrå (lyse bjørkebånd så ut som bambus). Små lyskuler og små sopp (skala .1–.26), ingen kjemper.

## Testing (sky-container, ingen GPU/wifi)
- Enhetstester: `node vr/test/ear.test.js` og `node vr/test/hands.test.js` (begge skal skrive «alle OK»).
- Lokal server: `npx -y serve -l 5055 .` og åpne `http://localhost:5055/vr/`.
- Headless Chromium med WebGL: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
- Falsk mikrofon: `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<fil.wav>%noloop`.
- `window.__vr` har testkroker: `enter(i)`, `getW()`, `pause(b)`, `step(n,dt)`, `sim(sek,dt)`, `setYaw/setPitch`, `setVR`, `hands`. `W.fake={low,high,loud,pitch01,clap}` simulerer øret. `W.debug` gir tilgang til interne objekter.
- SwiftShader-fps sier ingenting om iPhone. Mål på ekte telefon: det finnes en fps-/PR-visning i HUD-en og ms-visning på håndknappen.

## Nettverk i sky-containeren
wcs.geonorge.no og api.polyhaven.com er åpnet. cdn.jsdelivr.net er blokkert (MediaPipe testes med `?mp=` mot en lokal kopi fra npm). Poly Haven (polyhaven.com, dl.polyhaven.org), Kenney (avviser automatiske nedlastinger med 403), Quaternius, Freesound, drive.google.com og drive.usercontent.google.com er åpnet fra 18.12.2026. Freesound: original-nedlasting krever innlogging eller API-nøkkel (Tor ønsket ikke å legge inn nøkkel), men forhåndsvisningene på cdn.freesound.org er åpne (host lagt til). npm, raw.githubusercontent.com og storage.googleapis.com virker. GitHub Pages-API og github.io er ikke tilgjengelige, så publisering kan ikke verifiseres herfra.
