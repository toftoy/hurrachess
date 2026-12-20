# Gjennomgang 20.12.2026 – 8 eksperter (kun lesing)

Prioritert oppsummering. Linjenumre gjelder commit ace41fd.

## 1. Raske feil (alle verdener)
- Render-målet har 16-bits dybde: `rtOpt` i index.html mangler `stencilBuffer:true` (gir DEPTH24_STENCIL8). Forklarer trolig z-fighting mellom veilag og terreng.
- `antialias:true` på canvas er bortkastet (alt går via MSAA-RT). Sett `antialias:false, depth:false, stencil:false`.
- Hyttevegger (`wallPiece`) har 6-materialers array som `mergeStatic` ikke slår sammen: 108 tegnekall i Nordlysekko, ca. 750 per øye i Vinterlandsby.
- Adaptiv PR svinger 1,75 ↔ 2,0 hvert ca. 12. s i VR. Husk PR-taket som feilet (`ceilPR`), eksponentiell ventetid.
- Skritt-deteksjon trigges av raske hodevendinger (sentripetal akselerasjon). Bruk vertikal `e.acceleration`, ignorer ved høy `rotationRate`, krev to utslag.
- `?mp=` i hands.js laster vilkårlig ES-modul. Godta bare relative stier / hviteliste.
- Feil i `enter()` gir svart skjerm for alltid (`busy` nullstilles aldri). try/finally.
- Shader-kompilering i første frame etter verdensbytte (90–260 ms). `renderer.compile` + tegn bak fade; `checkShaderErrors=false` utenom debug.

## 2. VR-komfort
- Ingen reticle for blikk-knapper.
- Trykk i VR viser 2D-menyen over begge øyne; kan bytte verden ved uhell.
- Byene: kameraet følger rå DTM, ikke vei/bro (synker gjennom broer). Glatt `p.y`.
- Byfart 3,4 m/s er for høy; skrittgange gir puls. Ca. 2 m/s, glatt hold.
- `setYaw` overskriver gyro-sentrering; knapper står fast mot −z.
- Neste-etikett kuttes; meldinger via `say()` synes ikke i VR.
- Virkelighet+ strekker kamerabildet til 84° (kamera har ca. 42°).
- Berg-og-dal-banen: rull/pitch og 36 m/s gir kvalme.
- Toast 46° bred, `depthTest:false` på 4,2 m kolliderer med nær geometri.
- Linseavstand/FOV bør kunne stilles (mm), standard Cardboard v2.

## 3. Trafikk (trafikk.js)
- T-kryss midt på vei kobles ikke: 54 isolerte stubber på Hellen, biler pendler.
- Ingen vikeplikt/reservasjon i kryss; biler kjører gjennom hverandre.
- Signaler: stopper begge retninger, tilfarter uten signalpunkt har evig grønt, stopplinje før veistart ignoreres, ingen alt-rødt-fase.
- Svinger hopper ca. 2,6 m (høyrevektor bytter brått). Bézier eller glatting.
- Delte kjørebaner tolkes som toveis; smale toveisveier gir overlapp.
- Enveis-sluk gir evig kø; ingen respawn av fastkjørte.
- Spiller på fortauet stopper trafikken (bruk lateral fra midtlinje).
- Bremser for sent for spilleren (bruk v²/2a); kjører gjennom spilleren når f<0.
- Busser: faste ruter (Dijkstra mellom holdeplasser), biler kjører forbi buss i lomme.
- Dobbel nedbremsing (12 m/s²). Spawn synlig foran spilleren og oppå hverandre.
- Billys i samme plan som karosseriet (`fl=len/2+.08`). Lys for ikke-spawnede biler i origo.
- Biler bruker rå `yy`, ikke `surfY`-snappet høyde: svever i bakkekryss.
- 60–73 kB søppel per frame (forEach/arrays).

## 4. Kartdata (tools/city)
- Ca. halvparten av gatelysene er syntetiske (lages før NVDB legges til). Tell NVDB først.
- Sykkelfelt (`3S`) telles som kjørefelt (14 m brede veier).
- Retning MOT på enveis-segmenter gir feil kjøreretning (19 Bryggen, 13 Hellen).
- NVDB-broer (type 60) hentes men brukes ikke; Moldbakken bru mangler broflagg.
- Z = −999999 fanges ikke.
- DOM-masken er forskjøvet en halv piksel (ca. 100 hus per område får feil takform).
- OSM-fortau dobbelt med genererte fortau; gågater dobbelt.
- `Kjørefelt`-biter og `Rundkjøring` forkastes.
- Ikke reproduserbart (absolutte stier, inndata bare i scratchpad, NVDB uten `tidspunkt`).
- NVDB-henting uten retry.

## 5. Utseende (byene)
- Himmelen er natt, ikke blåtime. Fasader for lyse og flate.
- Midtlinje skal være gul (3 m strek / 9 m mellomrom), hvit kantlinje.
- Biler uten synlige frontlys; lyskjegle på asfalten. Våt asfalt med refleksstriper.
- Kantstein uten nivåforskjell. Skyss-busser: mørkt glass, oransje LED-skilt.
- Biler for lyse og kasseformede. Vinduer for like (variasjon, gardiner, kalde/varme).
- Sommergrønt gress og løvtrær i desember.
- Tynne streker opp i himmelen (undersøk høye bygg/lamper).
- Lyspøler med kiler i bratt terreng.
- Canvas-teksturer for holdeplass mangler sRGB.

## 6. Lyd
- Mute fryser «synger»-tilstand i opptil ca. 12 s (warm/highRun/wolfSing øker). La low/high synke under mute; mute = dur/rate + romklanghale.
- Klokke → høy tone → varme → ny klokke (selvforsterkende).
- Mulig vind-sløyfe (blåsing → vind → mikrofon).
- Mikrofon dør stille etter samtale/Siri (ingen `onended`), `micAsk` kan henge.
- HRTF-lytter oppdateres 20 Hz (henger ca. 100 ms). Oppdater per frame, τ .015.
- `.value`-tildelinger per frame gir zipper; kappløp `wg.gain.value*=.45`.
- Lag stoppes aldri ved verdensbytte.

## 7. Arkitektur, sikkerhet, lisens
- Verdener frigjøres aldri (minnet vokser; ingen `webglcontextlost`-handler).
- Synkron XHR i byen.js uten statussjekk.
- Virkelighet+: kamera kommer ikke tilbake etter app-bytte (mangler `onStart`).
- Duplisert kode (spruceGeo, texL, greyish). Kjempefunksjoner.
- fox.glb lastes to ganger; GLB-feil svelges.
- Kart-JSON er ODbL-avledet database: skriv det i CREDITS.txt. Repoet mangler LICENSE.
- URL-brytere uten grenser (`pr`, `korn`, `biler`).
- Ingen røyktest som går gjennom alle verdener.
