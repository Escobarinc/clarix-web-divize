/* Hero 3D: floor of glossy tiles that lift, light up and pulse under the pointer.
   three.js scene: PBR + iridescent clearcoat, custom studio environment (softbox reflections),
   self-lit tiles, fake contact shadows, depth of field, MSAA, bloom, vignette + grain.
   Usage: <canvas data-hero-tiles>. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* colour themes (preview: ?tema=stribro | ?tema=zlato): shades of blue + polished silver / gold */
const THEMES = {
  stribro: { stops: ['#0a2a7a', '#1d5cff', '#62a8ff', '#e8edf5', '#a9b4c6', '#2f74ff', '#0b3a9e'],
    env: ['#eef3ff', '#cfd8e6', '#3d7dff', '#9fb4d8', '#ffffff'], hz: ['#9fb4d8', '#2f6bff'], cur: ['#cfe0ff', '#4f8dff'] },
  zlato: { stops: ['#0a2a7a', '#1d5cff', '#5fa0ff', '#ffd77a', '#c8902a', '#2f74ff', '#0b3a9e'],
    env: ['#fff2d6', '#ffc867', '#3d7dff', '#e0b060', '#ffffff'], hz: ['#e8b04a', '#2f6bff'], cur: ['#ffd98a', '#4f8dff'] } };
const TKEY = 'clarix-tema';
const pick = () => { try { const q = new URLSearchParams(location.search).get('tema'); if (q) return q; const v = localStorage.getItem(TKEY); return v === null ? 'zlato' : v; } catch (e) { return 'zlato'; } };   // default: Gold
let TH = null, PAL = null;
const setTheme = n => { TH = THEMES[n] || null; PAL = TH && TH.stops.map(c => new THREE.Color(c)); };
setTheme(pick());
function paint(out, h, s, l) {                 // h in 0..1 (cyclic) -> rainbow, or the theme gradient
  if (!PAL) return out.setHSL(h, s, l);
  const n = PAL.length, x = (((h % 1) + 1) % 1) * n, i = Math.floor(x) % n;
  return out.copy(PAL[i]).lerp(PAL[(i + 1) % n], x - Math.floor(x));
}

/* ---- "Klavesy" view: transparent glass keys lit from below (our own implementation).
   Full-screen raymarch: refraction (ior ~1.5) with colour dispersion, Fresnel reflections, real letters from a
   2D-canvas atlas; rendered in HDR into a smaller target, then depth of field + bloom + tone mapping ---- */
const KEYS_COL = { '': ['#5227FF', '#FF7A27', '#0a0a0a'], stribro: ['#8f9bb3', '#5fa0ff', '#090a0c'], zlato: ['#c8902a', '#ffcf70', '#0b0906'] };   // glass, light, background
const KEYS_VS = 'attribute vec3 position;varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const KEYS_FS = `precision highp float;
uniform vec2 r;uniform float t;uniform vec2 m;uniform vec3 ck;uniform vec3 GL,LT,BG;uniform sampler2D gt;uniform float act;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float sdRB(vec3 q,vec3 b,float rr){q=abs(q)-b+rr;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-rr;}
vec2 MK;vec3 CK2;const float PI=1.3;const float KA=.49;
float press(vec2 id){
 float k=t*1.1+h21(id+3.)*13.;float ph=fract(k);float on=step(.97,h21(id+floor(k)*.731));
 float pr=on*smoothstep(0.,.08,ph)*smoothstep(.55,.25,ph);
 pr=max(pr,act*smoothstep(.95,.35,length(id-MK)));
 float dd=length(id-CK2.xy);pr=max(pr,exp(-pow(dd-CK2.z*5.,2.)*1.6)*exp(-CK2.z*.5));
 return clamp(pr,0.,1.);}
float sdKey(vec3 q,float pr){q.y+=pr*.16;float y=clamp(q.y/.5,0.,1.);float s=mix(1.,.72,y);vec2 xz=q.xz/s;
 float d=sdRB(vec3(xz.x,q.y-.25,xz.y),vec3(.5,.25,.5),.035)*s;
 d+=.035*smoothstep(.38,.5,q.y)*max(0.,1.-2.6*dot(xz,xz));return d*.7;}
float PR;vec2 KID,KLC;
float mapK(vec3 p){vec2 g=rot(KA)*p.xz/PI;vec2 id=floor(g+.5);vec2 lc=(g-id)*PI;
 float pr=press(id);float d=sdKey(vec3(lc.x,p.y,lc.y),pr);PR=pr;KID=id;KLC=lc;
 float db=PI*.5-max(abs(lc.x),abs(lc.y))+.05;
 return min(min(d,db),p.y+.18);}
vec3 nrmK(vec3 p){vec2 e=vec2(.0015,0);return normalize(vec3(mapK(p+e.xyy)-mapK(p-e.xyy),mapK(p+e.yxy)-mapK(p-e.yxy),mapK(p+e.yyx)-mapK(p-e.yyx)));}
float envL(vec3 d){float s=0.;for(int k=0;k<3;k++){float fk=float(k);float a=t*.07+fk*2.1;vec3 L=normalize(vec3(cos(a),.75+.2*sin(t*.1+fk),sin(a)));s+=pow(max(dot(d,L),0.),300.)*.5;}
 return s+pow(max(dot(d,normalize(vec3(.1,.72,.66))),0.),22.)*1.5;}
// base plate under the keys: faint light under every key, strong under a pressed one
vec3 floorE(vec2 xz){vec2 g=rot(KA)*xz/PI;vec2 id=floor(g+.5);vec2 lc=(g-id)*PI;float d=max(abs(lc.x),abs(lc.y));
 return BG+LT*(.05+1.6*press(id))*smoothstep(.62,.3,d);}
// the same plate seen directly between the keys: glow of pressed keys spills over the gaps, thin line at every foot
vec3 floorG(vec2 xz){vec2 g=rot(KA)*xz/PI;vec2 b=floor(g);vec3 s=BG;
 for(int i=0;i<4;i++){vec2 id=b+vec2(mod(float(i),2.),floor(float(i)/2.));vec2 dl=(g-id)*PI;float d=max(abs(dl.x),abs(dl.y));float pr=press(id);
  s+=LT*(pr*.5*exp(-dot(dl,dl)*1.8)+(.12+.5*pr)*exp(-pow(d-.5,2.)*1500.));}
 return s;}
float chr(vec2 id){if(abs(id.y)<.5&&id.x>-3.5&&id.x<2.5){float k=id.x+3.;return k<.5?2.:k<1.5?11.:k<2.5?0.:k<3.5?17.:k<4.5?8.:23.;}
 return floor(h21(id+11.)*36.);}
void main(){vec2 p=(gl_FragCoord.xy-.5*r)/r.y;vec2 uv=gl_FragCoord.xy/r;vec2 mp=(m-.5)*vec2(r.x/r.y,1.);vec3 col=vec3(0.);
 float D=3.6,tl=.733;vec2 par=mp*.12;vec3 ro=vec3(sin(par.x)*D*cos(tl),D*sin(tl+par.y),D*cos(tl)*cos(par.x));
 vec3 fw=normalize(vec3(0.,.15,0.)-ro),rt=normalize(cross(fw,vec3(0,1,0))),up=cross(rt,fw);float fl=1.58*min(r.x,r.y)/r.y;
 vec3 rm=normalize(mp.x*rt+mp.y*up+fw*fl);vec3 pm=ro+rm*((.45-ro.y)/rm.y);MK=rot(KA)*pm.xz/PI;
 vec3 rc=normalize(ck.x*rt+ck.y*up+fw*fl);vec3 pc=ro+rc*((.45-ro.y)/rc.y);CK2=vec3(rot(KA)*pc.xz/PI,ck.z);
 vec3 rd=normalize(p.x*rt+p.y*up+fw*fl);
 float T=(.62-ro.y)/rd.y;vec3 P;bool hit=false;
 for(int i=0;i<130;i++){P=ro+rd*T;float d=mapK(P);if(d<.001){hit=true;break;}T+=d;if(P.y<-.2||T>30.)break;}
 float pr=PR;vec2 lc=KLC;vec2 id=KID;
 if(hit&&P.y>-.17){vec3 n=nrmK(P);float y=P.y+pr*.16;
  float cs=max(dot(-rd,n),0.);float F=.04+.96*pow(1.-cs,5.);vec3 rf=reflect(rd,n);
  vec3 refl=vec3(envL(rf+vec3(.012,0.,0.)),envL(rf),envL(rf-vec3(.012,0.,0.)));
  float side=1.-abs(n.y);vec3 GN=GL/max(GL.r,max(GL.g,GL.b));float yb=-pr*.16;
  // refraction: every colour bends a little differently -> rainbow fringes on the edges.
  // the key is a hollow shell: the refracted ray either meets the inner cavity (lighter walls, outlined top) or goes down to the plate
  vec3 pl=vec3(lc.x,y,lc.y);vec3 LAV=mix(GL,vec3(.5,.47,.8),.6);vec3 bl=LT*(.05+1.6*pr);vec3 tr=vec3(0.);
  for(int c=0;c<3;c++){float io=1.5+(float(c)-1.)*.08;vec3 rr=refract(rd,n,1./io);
   vec2 rx=rot(KA)*rr.xz;vec3 rl=vec3(rx.x,rr.y,rx.y)+1e-4;
   vec3 t0=(vec3(-.3,0.,-.3)-pl)/rl,t1=(vec3(.3,.34,.3)-pl)/rl;vec3 tn=min(t0,t1),tx=max(t0,t1);
   float tN=max(tn.x,max(tn.y,tn.z)),tF=min(tx.x,min(tx.y,tx.z));vec3 e;
   if(tN<tF&&tN>0.){vec3 pc=pl+rl*tN;vec3 ab=exp(-(1.-GN)*min(tN,1.)*1.3);
    if(tn.y>tn.x&&tn.y>tn.z){float de=.3-max(abs(pc.x),abs(pc.z));
     e=(BG+bl*.5)*ab+LAV*(.3*smoothstep(.02,0.,de)+.012);}
    else{float fa=(tn.x>tn.z?.6:1.)*smoothstep(.55,.85,length(rl.xz)/length(rl));float hy=clamp(pc.y/.34,0.,1.);
     e=(LAV*(.1+.3*hy)*fa+LAV*(.15+.65*fa)*smoothstep(.03,0.,.34-pc.y)+bl*(.25+.5*(1.-hy)))*ab;}
   }else{rr.y=min(rr.y,-.12);float s=(P.y-yb)/-rr.y;vec3 Q=P+rr*s;vec2 lq=(rot(KA)*Q.xz/PI-id)*PI;float dq=max(abs(lq.x),abs(lq.y));
    vec3 Qf=Q+rr*((.18-pr*.16)/-rr.y);
    e=floorE(Qf.xz)*exp(-(1.-GN)*min(s,1.)*1.3)+(LT*.5+LAV*.15)*smoothstep(.05,0.,abs(dq-.45))*(.35+pr);}
   if(c==0)tr.r=e.r;else if(c==1)tr.g=e.g;else tr.b=e.b;}
  col=tr*(1.-F)+refl*(.03+1.6*F);
  float lf=max(dot(n,normalize(vec3(-.55,.25,.6))),0.);
  col+=GL*(.006+.01*max(n.y,0.)+side*(.04+.3*lf*lf+.3*n.x*n.x));
  col+=LT*(.3+1.2*pr)*smoothstep(.05,0.,y)*side;
  col+=LT*pr*(.12+.3*(1.-y/.5))+LT*F*pr*.6;
  vec2 cu=vec2(lc.x,-lc.y)/.6+.5;float gi=chr(id);vec2 cell=vec2(mod(gi,8.),floor(gi/8.));
  float gch=texture2D(gt,vec2(cell.x+clamp(cu.x,0.,1.),7.-cell.y+clamp(cu.y,0.,1.))/8.).r;
  gch*=step(.75,n.y)*step(.4,y)*step(abs(cu.x-.5),.5)*step(abs(cu.y-.5),.5);
  col=mix(col,mix(vec3(.72,.5,.44),LT*4.5+.5,pr),gch*(.7+.3*pr));
 }else col=floorG(P.xz);
 col=mix(col,BG,(1.-exp(-max(T-5.,0.)*.4))*.85);
 col*=mix(1.,.7,smoothstep(.25,.55,abs(uv.y-.5)));
 gl_FragColor=vec4(max(col,0.),smoothstep(.25,1.3,abs(T-3.35)));}`;
const KEYS_BRIGHT = `precision highp float;uniform sampler2D sc;uniform vec2 px;varying vec2 v;
void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,mod(float(i),2.)<.5?-1.:1.)*px;vec3 s=texture2D(sc,v+o).rgb;
 c+=s*smoothstep(.9,2.,max(s.r,max(s.g,s.b)));}gl_FragColor=vec4(c*.25,1.);}`;
const KEYS_BLUR = `precision highp float;uniform sampler2D sc;uniform vec2 dir;varying vec2 v;
void main(){vec3 c=texture2D(sc,v).rgb*.227;c+=(texture2D(sc,v+dir).rgb+texture2D(sc,v-dir).rgb)*.1946;c+=(texture2D(sc,v+dir*2.).rgb+texture2D(sc,v-dir*2.).rgb)*.1216;
 c+=(texture2D(sc,v+dir*3.).rgb+texture2D(sc,v-dir*3.).rgb)*.0541;c+=(texture2D(sc,v+dir*4.).rgb+texture2D(sc,v-dir*4.).rgb)*.0162;gl_FragColor=vec4(c,1.);}`;
const KEYS_OUT = `precision highp float;uniform sampler2D sc,bl;uniform vec2 r;uniform float t;varying vec2 v;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+t)*43758.5453);}
void main(){vec4 c0=texture2D(sc,v);vec3 c=c0.rgb;float R=c0.a*.021;
 // depth of field: sharp middle band, the front and the back go out of focus
 if(R>.0008){float ang=h(gl_FragCoord.xy)*6.2831;float w=1.;float asp=r.x/r.y;
  for(int i=0;i<22;i++){float fi=float(i);float rr=sqrt((fi+.5)/22.)*R;float th=ang+fi*2.39996;
   vec4 s=texture2D(sc,v+vec2(cos(th)/asp,sin(th))*rr);float ws=.2+s.a;c+=s.rgb*ws;w+=ws;}c/=w;}
 c+=texture2D(bl,v).rgb*.4;
 vec2 d=v-.5;c*=1.-.55*dot(d,d);
 c=c/(1.+c*.45);c=pow(c,vec3(1./2.2));c+=(h(gl_FragCoord.xy*.7)-.5)*.018;
 gl_FragColor=vec4(c,1.);}`;
function keysAtlas() {                         // letters and digits drawn with a real font, 8 x 8 cells
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4;
  const draw = () => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = '400 80px Inter, "SF Pro Display", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';
    [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].forEach((ch, i) => {
      const mt = g.measureText(ch), cx = (i % 8) * 128 + 64, cy = Math.floor(i / 8) * 128 + 64;
      g.fillText(ch, cx, cy + (mt.actualBoundingBoxAscent - mt.actualBoundingBoxDescent) / 2); });
    tex.needsUpdate = true; };
  draw(); document.fonts && document.fonts.ready.then(draw);
  return tex;
}

/* studio: dark room with a few coloured softboxes -> long clean highlights on the tile edges */
function studioEnv(renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color('#010103');
  const box = (w, h, color, k, pos, rot) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.rotation.set(...rot); s.add(m);
  };
  box(14, 2.2, '#dfe8ff', 9, [0, 9, 0], [Math.PI / 2, 0, 0]);          // overhead strip
  const E = TH ? TH.env : ['#dfe8ff', '#ff2d8a', '#2d9bff', '#8a5bff'];
  box(10, 3, E[1], TH ? 7 : 5, [-11, 4, -2], [0, Math.PI / 2, 0]);          // magenta / metal tone, left
  box(10, 3, E[2], 5, [11, 4, 2], [0, -Math.PI / 2, 0]);           // azure, right
  box(16, 1.2, E[3], 4, [0, 3, -12], [0, 0, 0]);                   // violet / metal, back (horizon)
  if (TH) { box(6, 6, E[0], 6, [-6, 7, 6], [-Math.PI / 3, 0, 0]); box(6, 6, E[1], 5, [7, 7, -5], [Math.PI / 3, 0, 0]); }  // big softboxes = mirror-like sheen
  box(8, 1, '#ffffff', 3, [0, 5, 12], [0, Math.PI, 0]);                 // small white, front
  const pm = new THREE.PMREMGenerator(renderer); const tex = pm.fromScene(s, .015).texture; pm.dispose(); return tex;
}


/* ---- tile melody: every new tile under the pointer plays the next note (public-domain pieces) ---- */
const PIECES = [
  { cs: 'Pro Elišku', en: 'Für Elise', n: 'E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 G#4 B4 C5 E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 C5 B4 A4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 G#4 B4 C5 E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 C5 B4 A4 B4 C5 D5 E5 G4 F5 E5 D5 F4 E5 D5 C5 E4 D5 C5 B4 E4 E5 E5 E6 D#5 E5 D#5 E5 D#5 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 G#4 B4 C5 E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 C5 B4 A4 C5 F5 E5 E5 D5 D5 A#5 A5 A5 G5 F5 E5 D5 C5 A#4 A4 A4 G4 A4 A#4 C5 D5 D#5 E5 E5 F5 A4 C5 D5 B4 C5 G4 G5 A4 G5 B4 G5 C5 G5 D5 G5 E5 G5 C6 B5 A5 G5 F5 E5 D5 G5 F5 D5 C5 G4 G5 A4 G5 B4 G5 C5 G5 D5 G5 E5 G5 C6 B5 A5 G5 F5 E5 D5 G5 F5 D5 E5 F5 E5 D#5 E5 B4 E5 D#5 E5 B4 E5 D#5 E5 B4 E5 D#5 E5 D#5 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 G#4 B4 C5 E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 C5 B4 A4 A4 C5 E5 A5 C6 E6 D6 C6 B5 A5 C6 E6 A6 C7 E7 D7 C7 B6 A#6 A6 G#6 G6 F#6 F6 E6 D#6 D6 C#6 C6 B5 A#5 A5 G#5 G5 F#5 F5 E5 D#5 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 G#4 B4 C5 E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 C5 B4 A4 A3' },
  { cs: 'Mozart', en: 'Mozart', n: 'G4 D4 G4 D4 G4 D4 G4 B4 D5 C5 A4 C5 A4 C5 A4 F#4 A4 D4 G4 G4 B4 A4 G4 G4 F#4 F#4 A4 C5 F#4 A4 G4' }
];
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = n => { const m = n.match(/([A-G])(#?)(\d)/); return 440 * Math.pow(2, (SEMI[m[1]] + (m[2] ? 1 : 0) + (+m[3] + 1) * 12 - 69) / 12); };
PIECES.forEach(p => p.f = p.n.split(' ').map(hz));
const tune = { on: -1, i: 0, last: 0, ac: null, out: null };
function audio() {
  if (tune.ac) return tune.ac;
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const out = ac.createGain(); out.gain.value = .32;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
  // soft room: two short feedback delays
  const wet = ac.createGain(); wet.gain.value = .22;
  [.083, .127].forEach((dt, k) => { const d = ac.createDelay(); d.delayTime.value = dt; const fb = ac.createGain(); fb.gain.value = .38 - k * .06;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400; out.connect(d); d.connect(f); f.connect(fb); fb.connect(d); f.connect(wet); });
  out.connect(lp); wet.connect(lp); lp.connect(ac.destination);
  tune.ac = ac; tune.out = out; return ac;
}
function note() {
  if (tune.on < 0) return;
  const ac = audio(), now = ac.currentTime, p = PIECES[tune.on];
  if (performance.now() - tune.last > 8000) tune.i = 0;          // a long pause starts the tune again from the top
  tune.last = performance.now();
  const f = p.f[tune.i++ % p.f.length];
  // glassy piano-like tone: sine + quiet octave partial, fast attack, long soft decay
  const g = ac.createGain(); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(.5, now + .008); g.gain.exponentialRampToValueAtTime(.001, now + 1.6);
  [[f, 'sine', 1], [f * 2, 'sine', .18], [f * 3, 'triangle', .05]].forEach(([fr, ty, a]) => {
    const o = ac.createOscillator(), og = ac.createGain(); o.type = ty; o.frequency.value = fr; og.gain.value = a;
    o.connect(og); og.connect(g); o.start(now); o.stop(now + 1.7); });
  g.connect(tune.out);
}
function soundButton(canvas) {
  const card = canvas.parentElement; if (!card) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'hero__snd';
  const en = () => (document.documentElement.lang || '').startsWith('en');
  const label = () => {
    const off = tune.on < 0, p = PIECES[tune.on];
    b.classList.toggle('is-on', !off); b.setAttribute('aria-pressed', String(!off));
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>${off ? '<path d="M3 3l18 18"/>' : ''}</svg><span>${off ? (en() ? 'Play the tiles' : 'Zahrát na dlaždice') : (en() ? p.en : p.cs)}</span>`;
    b.title = en() ? 'Sound: off → Für Elise → Mozart' : 'Zvuk: vypnuto → Pro Elišku → Mozart';
  };
  b.addEventListener('click', () => {
    tune.on = tune.on + 1 >= PIECES.length ? -1 : tune.on + 1; tune.i = 0; tune.last = 0;
    if (tune.on >= 0) { audio().resume(); note(); }
    label();
  });
  new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  label(); card.appendChild(b);
}

function themeSwitch(canvas, apply) {
  const card = canvas.parentElement; if (!card) return;
  const w = document.createElement('div'); w.className = 'hero__theme'; w.setAttribute('role', 'radiogroup');
  const opts = [['', 'Barevné', 'Colour'], ['stribro', 'Silver', 'Silver'], ['zlato', 'Gold', 'Gold']];
  const en = () => (document.documentElement.lang || '').startsWith('en');
  const draw = () => {
    const cur = TH ? Object.keys(THEMES).find(k => THEMES[k] === TH) : '';
    w.setAttribute('aria-label', en() ? 'Tile colours' : 'Barvy dlaždic');
    w.innerHTML = opts.map(([k, cs, e]) => `<button type="button" role="radio" data-t="${k}" class="t-${k || 'barvy'}${k === cur ? ' is-on' : ''}" aria-checked="${k === cur}"><i></i>${en() ? e : cs}</button>`).join('');
  };
  w.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    try { localStorage.setItem(TKEY, b.dataset.t); } catch (er) {}
    setTheme(b.dataset.t); apply(); draw();
  });
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  draw(); card.appendChild(w);
}

/* camera view: 'sikmo' (angled, default) or 'zepredu' (tiles face the viewer) */
const VKEY = 'clarix-pohled';
/* úvod je napevno „Panely“ (5 karet = rozcestník). Ostatní pohledy zůstávají v kódu: ?pohled=holo ukáže jeden, ?ladeni=1 vrátí přepínače. */
const VIEW0 = 'panely', TUNE = new URLSearchParams(location.search).has('ladeni');
const view = { mode: (() => { const ok = ['sikmo', 'zepredu', 'holo', 'vlakna', 'klavesy', 'castice', 'panely', 'vzlet'], q = new URLSearchParams(location.search).get('pohled');
  if (ok.includes(q)) return q; if (TUNE) try { const m = localStorage.getItem(VKEY); if (ok.includes(m)) return m; } catch (e) {} return VIEW0; })(),
  get front() { return this.mode !== 'sikmo' && this.mode !== 'vzlet'; } };
function viewSwitch(canvas) {
  const card = canvas.parentElement; if (!card) return;
  const w = document.createElement('div'); w.className = 'hero__theme hero__view'; w.setAttribute('role', 'radiogroup');
  const opts = [['sikmo', 'Šikmo', 'Angled'], ['zepredu', 'Zepředu', 'Front'], ['holo', 'Holo', 'Holo'], ['vlakna', 'Vlákna', 'Fibers'], ['klavesy', 'Klávesy', 'Keys'], ['castice', 'Částice', 'Particles'], ['panely', 'Panely', 'Panels'], ['vzlet', 'Vzlet', 'Rise']];
  const en = () => (document.documentElement.lang || '').startsWith('en');
  const draw = () => {
    const cur = view.mode; card.dataset.pohled = cur;
    w.setAttribute('aria-label', en() ? 'Camera view' : 'Pohled na dlaždice');
    w.innerHTML = opts.map(([k, cs, e]) => `<button type="button" role="radio" data-v="${k}" class="v-${k}${k === cur ? ' is-on' : ''}" aria-checked="${k === cur}"><i></i>${en() ? e : cs}</button>`).join('');
  };
  w.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    view.mode = b.dataset.v;
    try { localStorage.setItem(VKEY, b.dataset.v); } catch (er) {}
    draw();
  });
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  draw(); card.appendChild(w);
}

export function heroTiles(canvas) {
  soundButton(canvas);
  const small = Math.min(innerWidth, innerHeight) < 600;
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  /* adaptive resolution: start a bit below the screen's native density, then follow the real frame rate */
  const CAP = Math.min(devicePixelRatio, 1.5), FLOOR = Math.min(devicePixelRatio, 1);
  let DPR = Math.min(CAP, 1.25); R.setPixelRatio(DPR);
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
  const S = new THREE.Scene();
  S.background = new THREE.Color('#020208'); S.fog = new THREE.Fog('#020208', 11, 22);
  S.environment = studioEnv(R); S.environmentIntensity = .85;
  const emK = { value: TH ? .38 : .7 };
  const C = new THREE.PerspectiveCamera(30, 1, 1, 40);

  /* ---- tiles ---- */
  const COLS = 38, ROWS = 19, STEP = .72, N = COLS * ROWS;
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', metalness: TH ? .97 : .88, roughness: TH ? .16 : .24, clearcoat: 1, clearcoatRoughness: .08,
    iridescence: TH ? 0 : .7, iridescenceIOR: 1.8, iridescenceThicknessRange: [220, 620] });
  mat.onBeforeCompile = sh => {
    sh.uniforms.emK = emK;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLy;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLy = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLy;\nuniform float emK;')
      // contact shadow: sides get darker towards the gap between tiles
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(.18, 1., smoothstep(-.17, .13, vLy));')
      // coloured tiles glow from within (picked up by bloom)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance += max(vColor.rgb - vec3(.07,.08,.13), 0.) * emK * smoothstep(-.17, .17, vLy);\n#endif`);
  };
  const tiles = new THREE.InstancedMesh(new RoundedBoxGeometry(.64, .34, .64, 5, .085), mat, N);
  const bx = new Float32Array(N), bz = new Float32Array(N), cur = new Float32Array(N);
  for (let i = 0, k = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++, k++) { bx[k] = (i - COLS / 2 + .5) * STEP; bz[k] = (j - ROWS / 2 + .5) * STEP; }
  const dark = new THREE.Color('#0b0d18'), col = new THREE.Color(), tmpC = new THREE.Color(), M = new THREE.Matrix4();
  tiles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let k = 0; k < N; k++) tiles.setColorAt(k, dark);
  S.add(tiles);
  // black base under the tiles so the gaps read as deep shadow
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshBasicMaterial({ color: '#000' }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.2; S.add(floor);

  /* ---- horizon glow behind the far edge ---- */
  const hzMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, cA: { value: new THREE.Color(TH ? TH.hz[0] : '#ff2680') }, cB: { value: new THREE.Color(TH ? TH.hz[1] : '#338cff') }, rb: { value: TH ? 0 : .35 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t;uniform vec3 cA;uniform vec3 cB;uniform float rb;varying vec2 v;
      vec3 sp(float x){return .5+.5*cos(6.2831*(x+vec3(0.,.33,.67)));}
      void main(){float a=exp(-v.y*5.5)*smoothstep(0.,.02,v.y)*(.55+.45*sin(v.x*5.+t*.4))*smoothstep(0.,.25,v.x)*smoothstep(1.,.75,v.x);
        vec3 c=mix(cA,cB,smoothstep(.2,.8,v.x+.15*sin(t*.2)));c=mix(c,sp(v.x*.6+t*.03),rb);
        gl_FragColor=vec4(c*a*.9,a);}` });
  const applyTheme = () => {
    const old = S.environment; S.environment = studioEnv(R); old && old.dispose();
    mat.iridescence = TH ? 0 : .7; mat.metalness = TH ? .97 : .88; mat.roughness = TH ? .16 : .24; mat.needsUpdate = true;
    emK.value = TH ? .38 : .7;
    hzMat.uniforms.cA.value.set(TH ? TH.hz[0] : '#ff2680'); hzMat.uniforms.cB.value.set(TH ? TH.hz[1] : '#338cff'); hzMat.uniforms.rb.value = TH ? 0 : .35;
  };
  if (TUNE) { themeSwitch(canvas, applyTheme); viewSwitch(canvas); } else canvas.parentElement.dataset.pohled = view.mode;
  let vk = view.front ? 1 : 0;

  /* ---- holo wall: flat mirror tiles that tilt like a sea of little mirrors; each one reflects a slice of one
     big flowing iridescent (oil-film) gradient; bands of polished silver and dark tiles travel across ---- */
  const holoMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, hit: { value: new THREE.Vector3() }, act: { value: 0 }, cam: { value: new THREE.Vector3() },
      pA: { value: new THREE.Color() }, pB: { value: new THREE.Color() }, pC: { value: new THREE.Color() }, useP: { value: 0 } },
    vertexShader: `uniform float t;uniform vec3 hit;uniform float act;
      varying vec3 vN;varying vec3 vW;varying vec2 vC;varying float vLy;varying vec2 vUv2;
      mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
      mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
      void main(){
        vec3 c=instanceMatrix[3].xyz;vC=c.xz;
        float d=distance(c.xz,hit.xz);float w=act*exp(-d*d/3.5);
        float ax=.22*sin(c.x*.42+t*.7)*cos(c.z*.55-t*.5)+w*.55*sin(d*2.2-t*4.);
        float az=.22*cos(c.z*.38+t*.6)*sin(c.x*.33+t*.45)+w*.55*cos(d*2.2-t*4.);
        mat3 Rm=rx(ax)*rz(az);
        vLy=position.y;vUv2=position.xz/.64+.5;
        vec3 wp=c+Rm*position;vW=wp;vN=normalize(Rm*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader: `uniform float t;uniform vec3 hit;uniform float act;uniform vec3 cam;uniform vec3 pA;uniform vec3 pB;uniform vec3 pC;uniform float useP;
      varying vec3 vN;varying vec3 vW;varying vec2 vC;varying float vLy;varying vec2 vUv2;
      vec3 rainbow(float x){return .5+.5*cos(6.2831*(x+vec3(0.,.33,.67)));}
      vec3 theme(float x){x=fract(x)*3.;return x<1.?mix(pA,pB,x):x<2.?mix(pB,pC,x-1.):mix(pC,pA,x-2.);}
      float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec3 n=normalize(vN);vec3 V=normalize(cam-vW);vec3 Rf=reflect(-V,n);
        // one big flowing film, sampled per pixel -> every tile shows its own slice of it
        vec2 q=vW.xz*.16;
        float f=sin(q.x*2.1+t*.22)+sin(q.y*2.9-t*.18)+.8*sin((q.x+q.y)*1.7+t*.13)+.5*sin(length(q-vec2(1.,-.4))*4.-t*.35);
        vec2 lu=vUv2-.5;float ir=f*.22+dot(Rf.xz,vec2(.9,.6))*1.8+vW.x*.015+dot(lu,vec2(cos(f*1.3+t*.2),sin(f*1.1-t*.15)))*.55;
        vec3 film=useP>.5?theme(ir):rainbow(ir);
        film=mix(film,film*film*1.7,.45)*1.1;
        // which tiles are coloured / dark / silver (whole tile at once)
        vec2 cc=vC*.17;float id=hs(floor(vC*4.+.5));
        float m=sin(cc.x*1.25-t*.16)+cos(cc.y*1.8+t*.13)+.7*sin((cc.x-cc.y)*2.2+t*.09)+(id-.5)*.9;
        float colored=smoothstep(-.6,0.,m);
        vec2 sc=vec2(sin(t*.19)*5.5,cos(t*.15)*2.2);float r=length((vC-sc)*vec2(.8,1.25));
        float R0=3.2+1.4*sin(t*.33);
        float silver=1.-smoothstep(.22,.5,abs(r-R0));
        float dc=distance(vC,hit.xz);silver=max(silver,act*(1.-smoothstep(.5,1.4,dc)));
        silver*=step(.25,id+.3*sin(t*.5+id*9.));
        // shading
        vec3 dark=vec3(.025,.027,.035)+film*.05;
        float sheen=pow(max(dot(Rf,normalize(vec3(-.25,1.,.35))),0.),6.);
        vec2 u=vUv2-.5;float rad=1.-dot(u,u)*1.6;
        vec3 silv=vec3(.62,.64,.68)*(.55+.45*rad)+sheen*.55;
        vec3 col=mix(dark,film*(.82+.3*sheen),colored);
        col=mix(col,silv,silver);
        // bevel + sides: dark sides, thin bright rim on the rounded edge
        float top=smoothstep(.1,.165,vLy);
        float rim=pow(1.-abs(dot(n,V)),3.)*top;
        col=col*mix(.12,1.,top)+rim*(.25+.5*film);
        col+=(hs(gl_FragCoord.xy+t)-.5)*.012;
        gl_FragColor=vec4(col,1.);}` });
  const holo = new THREE.InstancedMesh(new RoundedBoxGeometry(.64, .34, .64, 4, .06), holoMat, N);
  for (let k = 0; k < N; k++) { M.makeTranslation(bx[k], 0, bz[k]); holo.setMatrixAt(k, M); }
  holo.visible = view.mode === 'holo'; S.add(holo);

  /* ---- fibers: three layers of 72 twisted threads made of glowing dots, floating dust, depth of field,
     the threads under the pointer come into focus and part, a click sends a pulse through them ---- */
  const FT = 72, FL = 3, FP = 240, DUST = 2600, FN = FT * FL * FP + DUST;
  const fD = new Float32Array(FN * 4); let o = 0;
  for (let l = 0; l < FL; l++) for (let i = 0; i < FT; i++) for (let j = 0; j < FP; j++) {
    fD[o++] = (i + .5) / FT; fD[o++] = (j + Math.random() * .6) / FP; fD[o++] = l; fD[o++] = Math.random(); }
  for (let i = 0; i < DUST; i++) { fD[o++] = Math.random(); fD[o++] = Math.random(); fD[o++] = -1; fD[o++] = Math.random(); }
  const fG = new THREE.BufferGeometry();
  fG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FN * 3), 3));
  fG.setAttribute('aD', new THREE.BufferAttribute(fD, 4));
  fG.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);
  const fibMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, act: { value: 0 }, hit: { value: new THREE.Vector3() }, ps: { value: 1 },
      pulseP: { value: new THREE.Vector3() }, pulseT: { value: -99 }, intro: { value: 0 },
      cA: { value: new THREE.Color('#3b4df6') }, cB: { value: new THREE.Color('#3b56f6') }, cC: { value: new THREE.Color('#aab8ff') } },
    vertexShader: `attribute vec4 aD;uniform float t;uniform float act;uniform vec3 hit;uniform float ps;uniform vec3 pulseP;uniform float pulseT;uniform float intro;
      varying float vA;varying float vF;varying float vDp;
      void main(){
        float u=aD.x,s=aD.y,L=aD.z,r=aD.w;vec3 p;
        if(L<0.){p=vec3((fract(u+t*.004)-.5)*26.,(r-.5)*5.,(fract(s+t*.003)-.5)*15.);}
        else{
          float x=(s-.5)*26.;
          float yo=(u-.5)*5.2*(1.+.25*L);
          float ang=1.2*(s-.5)*3.1416*1.5+L*.9+t*.15+.25*sin(t*.2+L*2.);
          float wv=sin(s*6.2831+t*.5*.8+L*1.3)*1.1+.35*sin(s*11.+u*5.-t*.4*.8);
          p=vec3(x,sin(ang)*yo*.65,cos(ang)*yo+wv);}
        float c=cos(.314),sn=sin(.314);p.xz=mat2(c,-sn,sn,c)*p.xz;
        vec3 w=vec3(p.x,p.y+.6,p.z);
        vec2 dm=w.xz-hit.xz;float dd=length(dm);float m=act*exp(-dd*dd/5.);
        w.xz+=dm/(dd+.001)*m*.7;w.y+=m*.6;
        float age=t-pulseT;float pr=length(w.xz-pulseP.xz);
        float pk=age>0.?exp(-pow(pr-age*8.,2.)*.6)*exp(-age*1.1):0.;w.y+=pk*.9;
        w=mix(vec3(w.x*.15,.6,w.z*.15),w,intro);
        vec4 mv=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*mv;
        float foc=abs(w.y-.6)*.55-m*1.4;vF=clamp(foc,0.,1.)*.85;
        float sz=(L<0.?1.3:2.1)*(1.+vF*2.6)*(1.+pk*1.2)*(1.+m*.4);
        gl_PointSize=sz*ps*14./-mv.z;
        float tw=.75+.25*sin(t*2.5+r*60.);
        float sp=L<0.?0.:step(.992,fract(r*97.+t*.25))*1.6;
        vA=((L<0.?.3:.95)*tw/(1.+vF*2.5)+sp*.5+m*.5+pk*.9)*intro;
        vDp=clamp((w.y+1.2)/3.6,0.,1.);}`,
    fragmentShader: `uniform vec3 cA;uniform vec3 cB;uniform vec3 cC;varying float vA;varying float vF;varying float vDp;
      void main(){vec2 q=gl_PointCoord-.5;float d=dot(q,q);float a=exp(-d*mix(26.,7.,vF));
        vec3 col=mix(cA,cB,vDp);col=mix(col,cC,smoothstep(.55,1.,vDp)*.6+vA*.08);
        gl_FragColor=vec4(col*vA*.6,a);}` });
  const fibers = new THREE.Points(fG, fibMat); fibers.frustumCulled = false; fibers.visible = false; S.add(fibers);
  let fibIntro = 0;
  canvas.parentElement && canvas.parentElement.addEventListener('pointerdown', () => {
    if (view.mode !== 'vlakna') return; fibMat.uniforms.pulseP.value.copy(aim); fibMat.uniforms.pulseT.value = clock.getElapsedTime(); });
  /* ---- keys view: raymarch (HDR, smaller target) -> bright pass -> blur -> depth of field + bloom on screen ---- */
  const kOpt = { type: THREE.HalfFloatType, depthBuffer: false };
  const keysRT = new THREE.WebGLRenderTarget(4, 4, kOpt), blA = new THREE.WebGLRenderTarget(4, 4, kOpt), blB = new THREE.WebGLRenderTarget(4, 4, kOpt);
  const lin = (c, h) => { const n = parseInt(h.slice(1), 16); return c.set(Math.pow((n >> 16 & 255) / 255, 2.2), Math.pow((n >> 8 & 255) / 255, 2.2), Math.pow((n & 255) / 255, 2.2)); };
  const keysU = { r: { value: new THREE.Vector2(4, 4) }, t: { value: 0 }, m: { value: new THREE.Vector2(.5, .5) }, ck: { value: new THREE.Vector3(0, 0, 99) },
    act: { value: 0 }, GL: { value: new THREE.Vector3() }, LT: { value: new THREE.Vector3() }, BG: { value: new THREE.Vector3() }, gt: { value: null } };
  const kMat = (fs, uniforms) => new THREE.RawShaderMaterial({ uniforms, vertexShader: KEYS_VS, fragmentShader: fs, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const kScene = kMat(KEYS_FS, keysU), kBright = kMat(KEYS_BRIGHT, { sc: { value: keysRT.texture }, px: { value: new THREE.Vector2() } }),
    kBlur = kMat(KEYS_BLUR, { sc: { value: null }, dir: { value: new THREE.Vector2() } }),
    kOut = kMat(KEYS_OUT, { sc: { value: keysRT.texture }, bl: { value: blA.texture }, r: { value: new THREE.Vector2(1, 1) }, t: { value: 0 } });
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), kQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), kScene), kS = new THREE.Scene(); kQuad.frustumCulled = false; kS.add(kQuad);
  const kPass = (mat, target) => { kQuad.material = mat; R.setRenderTarget(target); R.render(kS, ortho); };
  const keysM = new THREE.Vector2(.5, .5); let keysClick = -99;
  canvas.parentElement && canvas.parentElement.addEventListener('pointerdown', e => {
    if (view.mode !== 'klavesy') return; const b = canvas.getBoundingClientRect();
    keysU.ck.value.x = ((e.clientX - b.left) / b.width - .5) * b.width / b.height; keysU.ck.value.y = .5 - (e.clientY - b.top) / b.height; keysClick = clock.getElapsedTime(); });
  const keysFrame = t => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    if (!keysU.gt.value) keysU.gt.value = keysAtlas();
    let sc = Math.min(DPR, 1.25) * .8, rw = Math.round(w * sc), rh = Math.round(h * sc);   // raymarch is heavy: render ~0.8x, capped
    if (rw > 1400) { rh = Math.round(rh * 1400 / rw); rw = 1400; }
    if (keysRT.width !== rw || keysRT.height !== rh) { keysRT.setSize(rw, rh); blA.setSize(rw >> 2, rh >> 2); blB.setSize(rw >> 2, rh >> 2); }
    keysU.r.value.set(rw, rh); keysU.t.value = t;
    const mx = activeT ? ndc.x * .5 + .5 : .5 + .28 * Math.sin(t * .37), my = activeT ? ndc.y * .5 + .5 : .5 + .22 * Math.cos(t * .29);
    keysM.x += (mx - keysM.x) * .08; keysM.y += (my - keysM.y) * .08; keysU.m.value.copy(keysM);
    keysU.ck.value.z = t - keysClick; keysU.act.value += (activeT - keysU.act.value) * .12;
    const P = KEYS_COL[TH ? Object.keys(THEMES).find(k => THEMES[k] === TH) : ''] || KEYS_COL[''];
    lin(keysU.GL.value, P[0]); lin(keysU.LT.value, P[1]); lin(keysU.BG.value, P[2]);
    kPass(kScene, keysRT);
    kBright.uniforms.px.value.set(1 / rw, 1 / rh); kPass(kBright, blA);
    const bu = kBlur.uniforms, bx = 4 / rw, by = 4 / rh;
    for (const k of [1, 2.3]) { bu.sc.value = blA.texture; bu.dir.value.set(bx * k, 0); kPass(kBlur, blB); bu.sc.value = blB.texture; bu.dir.value.set(0, by * k); kPass(kBlur, blA); }
    kOut.uniforms.r.value.set(w, h); kOut.uniforms.t.value = t % 10; kPass(kOut, null);
  };
  /* ---- particles view: separate module, loaded and built only when it is picked for the first time ---- */
  let cast = null, castLoad = null, castPrev = 0;
  const casticeFrame = () => {
    if (!cast) { if (!castLoad) castLoad = Promise.all([import('./hero-castice.js?v=12'), document.fonts.load('800 100px Inter').catch(() => {})]).then(([m]) => { cast = m.createCastice(R, { show: 'clarix', shift: .16 }); }); R.setRenderTarget(null); R.setClearColor('#03040a', 1); R.clear(); return; }
    const now = performance.now(), dt = castPrev ? (now - castPrev) / 1000 : .016; castPrev = now;
    cast.setPal(TH ? Object.keys(THEMES).find(k => THEMES[k] === TH) : '');
    cast.frame(canvas.clientWidth, canvas.clientHeight, dt, activeT ? ndc.x : 0, activeT ? ndc.y : 0);
  };
  const hz = new THREE.Mesh(new THREE.PlaneGeometry(46, 7), hzMat); hz.position.set(0, 3.3, -ROWS * STEP / 2 - 1.5); S.add(hz);

  /* ---- lights ---- */
  const cursorLight = new THREE.PointLight('#ff3d8a', 0, 9, 1.4); S.add(cursorLight);
  const roamA = new THREE.PointLight('#ffffff', 10, 9, 1.5), roamB = new THREE.PointLight('#ffffff', 10, 9, 1.5); S.add(roamA, roamB);
  const key = new THREE.DirectionalLight('#aebfff', .35); key.position.set(-4, 8, 5); S.add(key);

  /* ---- post ---- */
  const composer = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }));
  composer.setPixelRatio(DPR);
  composer.addPass(new RenderPass(S, C));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .42, .65, .82));
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, t: { value: 0 }, asp: { value: 1 }, dof: { value: 1 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float t;uniform float asp;uniform float dof;varying vec2 v;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+t)*43758.5453);}
      void main(){vec2 d=v-.5;float r2=dot(d,d);
        // faint lens fringe towards the corners + vignette + film grain
        vec3 c=vec3(texture2D(tDiffuse,v-d*r2*.012).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v+d*r2*.012).b);
        // cheap depth of field (tilt-shift): the far rows at the top and the very front go softly out of focus
        float bl=(smoothstep(.56,.96,v.y)*.0065+smoothstep(.14,0.,v.y)*.004)*dof;
        if(bl>.0004){vec3 a=c;float ang=h(v*311.)*6.2831;
          for(int i=0;i<8;i++){float fi=float(i);float rr=sqrt((fi+.5)/8.)*bl;float th=ang+fi*2.39996;
            a+=texture2D(tDiffuse,v+vec2(cos(th)/asp,sin(th))*rr).rgb;}
          c=a/9.;}
        c*=mix(1.,.5,smoothstep(.12,.62,r2*1.15));
        c+=(h(v*900.)-.5)*.014;
        gl_FragColor=vec4(c,1.);}` });
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  /* ---- pointer ---- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(9, 9), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.17);
  const hit = new THREE.Vector3(2, 0, 1), aim = new THREE.Vector3(2, 0, 1); let active = 0, activeT = 0, px = 0, py = 0;
  addEventListener('pointermove', e => {
    const b = canvas.getBoundingClientRect();
    ndc.set((e.clientX - b.left) / b.width * 2 - 1, -((e.clientY - b.top) / b.height * 2 - 1));
    activeT = (Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1) ? 1 : 0;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { activeT = 0; });

  let lastCell = ''; let wide = true; const look = new THREE.Vector3();
  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    R.setSize(w, h, false); composer.setSize(w, h); C.aspect = w / h; grade.uniforms.asp.value = w / h; wide = w / h > 1.1; C.updateProjectionMatrix();
  };
  new ResizeObserver(fit).observe(canvas); fit();

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = new THREE.Clock();
  let ema = 16, acc = 0, lastDown = -9, prev = performance.now(), born = -1;
  const setDpr = d => { DPR = d; R.setPixelRatio(d); composer.setPixelRatio(d); fit(); };
  const quality = (dt, t) => {
    if (born < 0) born = t;
    if (dt > .25 || t - born < 1.5) return;                // hidden/background page (throttled) or shader compile: ignore
    ema += (dt * 1000 - ema) * .15; acc += dt; if (acc < .6) return; acc = 0;
    // below ~42 fps: one step softer (never under 1x); steady 60 fps for a while: one step sharper again
    if (ema > 24 && DPR > FLOOR + .01) { setDpr(Math.max(FLOOR, DPR - .25)); lastDown = t; ema = 17; }
    else if (ema < 17.5 && DPR < CAP - .01 && t - lastDown > 8) { setDpr(Math.min(CAP, DPR + .25)); lastDown = t; }
  };
  /* ---- panels view (GLB): separate module, loaded only when it is picked ---- */
  let pan = null, panLoad = null, panPrev = 0;
  /* ---- rise view (GLB panels rise out of the tile floor): lives inside the tile scene, loaded only when picked ---- */
  let vz = null, vzLoad = null, vzOn = false;
  const panFail = () => { view.mode = 'sikmo'; canvas.parentElement.dataset.pohled = 'sikmo'; if (still) frame(); };   // karty se nenačetly: dlaždice s textem a tlačítky
  const panelyFrame = () => {
    const want = Math.min(devicePixelRatio, 2); if (DPR < want - .01) setDpr(want);     // panely: plné rozlišení (ostré texty), bez snižování kvality
    if (!pan) { if (!panLoad) panLoad = import('./hero-panely.js?v=16').then(m => { pan = m.createPanely(R, { card: canvas.parentElement, still, top: TUNE ? 118 : 0, onReady: () => { if (still) panelyFrame(); }, onError: panFail }); }).catch(panFail); R.setRenderTarget(null); R.setClearColor('#03040a', 1); R.clear(); return; }
    if (!panPrev) pan.intro();                                                             // znovu nálet při každém přepnutí na Panely
    const now = performance.now(), dt = panPrev ? Math.min(.05, (now - panPrev) / 1000) : .016; panPrev = now;
    pan.frame(canvas.clientWidth, canvas.clientHeight, dt, activeT ? ndc.x : 0, activeT ? ndc.y : 0, activeT);
  };
  const frame = () => {
    const t = clock.getElapsedTime();
    if (view.mode !== 'castice') castPrev = 0;
    if (view.mode !== 'panely') panPrev = 0;
    if (view.mode === 'panely') { panelyFrame(); prev = performance.now(); return; }
    if (view.mode === 'castice') { casticeFrame(); const now = performance.now(); quality((now - prev) / 1000, t); prev = now; return; }
    if (view.mode === 'klavesy') { keysFrame(t); const now = performance.now(); quality((now - prev) / 1000, t); prev = now; return; }
    // camera: slow drift + slight parallax with the pointer
    const dtf = Math.min((performance.now() - prev) / 16.667, 4), L = k => 1 - Math.pow(1 - k, dtf);   // frame-rate independent easing
    const isVz = view.mode === 'vzlet';
    if (isVz && !vz && !vzLoad) vzLoad = import('./hero-vzlet.js?v=5').then(m => { vz = m.createVzlet(S, R, { bx, bz, N, card: canvas.parentElement }); });
    if (isVz && vz && vz.ready && !vzOn) { vzOn = true; vz.start(); }
    if (!isVz && vzOn) { vzOn = false; vz.hide(); }
    if (vzOn) { const want = Math.min(devicePixelRatio, 1.5); if (DPR < want - .01) setDpr(want); }   // ostřejší texty na panelech (víc by podlaha s dlaždicemi nezvládla)
    const tx = activeT ? ndc.x : 0, ty = activeT ? ndc.y : 0; px += (tx - px) * L(.04); py += (ty - py) * L(.04);
    // angled view <-> front view (camera above, tiles face the viewer), smooth blend
    vk += ((view.front ? 1 : 0) - vk) * L(.05); const e = vk * vk * (3 - 2 * vk);
    const ax0 = px * .55 + Math.sin(t * .13) * .25, ay0 = (wide ? 6.4 : 9.5) + py * .25, az0 = wide ? 9.6 : 12.5;
    const ax1 = px * .5 + Math.sin(t * .13) * .2, ay1 = wide ? 12.5 : 17, az1 = 1.1 + py * .35;
    C.position.set(ax0 + (ax1 - ax0) * e, ay0 + (ay1 - ay0) * e, az0 + (az1 - az0) * e);
    look.set(((wide ? .6 : 0) + px * .2) * (1 - e) + px * .15 * e, .4 * (1 - e), 0); C.lookAt(look);
    const fov = 30 + 16 * e; if (Math.abs(C.fov - fov) > .01) { C.fov = fov; C.updateProjectionMatrix(); }
    C.updateMatrixWorld();
    if (vzOn) vz.update(Math.min(.05, (performance.now() - prev) / 1000), C, look, { asp: C.aspect, mx: px, my: py, act: activeT, ndc });
    S.fog.near = 11 + 20 * e; S.fog.far = 22 + 30 * e; grade.uniforms.dof.value = (1 - e) * (vzOn ? 1 - vz.up : 1);
    const isFib = view.mode === 'vlakna';
    const isHolo = view.mode === 'holo'; holo.visible = isHolo; tiles.visible = !isHolo && !isFib; hz.visible = !isHolo && !isFib; fibers.visible = isFib;
    if (isFib) { const U = fibMat.uniforms; fibIntro = Math.min(1, fibIntro + .012 * dtf); U.intro.value = 1 - Math.pow(1 - fibIntro, 3);
      U.t.value = t; U.act.value = active; U.hit.value.copy(hit); U.ps.value = R.getPixelRatio() * canvas.clientHeight / 520;
      if (TH) { U.cA.value.set(TH.stops[0]); U.cB.value.set(TH.stops[2]); U.cC.value.set(TH.stops[3]); }
      else { U.cA.value.set('#3b4df6'); U.cB.value.set('#3b56f6'); U.cC.value.set('#aab8ff'); } } else fibIntro = 0;
    if (isHolo) { const U = holoMat.uniforms; U.t.value = t; U.act.value = active; U.hit.value.copy(hit); U.cam.value.copy(C.position);
      U.useP.value = TH ? 1 : 0; if (TH) { U.pA.value.set(TH.stops[1]); U.pB.value.set(TH.stops[3]); U.pC.value.set(TH.stops[2]); } }

    if (activeT) { ray.setFromCamera(ndc, C); ray.ray.intersectPlane(plane, aim);
      const cell = Math.floor(aim.x / STEP + COLS / 2) + ',' + Math.floor(aim.z / STEP + ROWS / 2);
      if (cell !== lastCell) { lastCell = cell; if (performance.now() - tune.last > 85) note(); } }
    hit.lerp(aim, L(.2)); active += (activeT - active) * L(.1);

    const ax = Math.sin(t * .23) * 7.5, az = Math.cos(t * .31) * 3.6, cx = Math.cos(t * .19 + 2.) * 7.5, cz = Math.sin(t * .27 + 1.) * 3.6;
    roamA.position.set(ax, 1.5, az); roamB.position.set(cx, 1.5, cz);
    roamA.intensity = 10 * (.75 + .25 * Math.sin(t * 2.1)); roamB.intensity = 10 * (.75 + .25 * Math.sin(t * 2.3 + 2.));
    if (TH) cursorLight.color.set(TH.cur[0]).lerp(tmpC.set(TH.cur[1]), .5 + .5 * Math.sin(t * .45)); else cursorLight.color.setHSL((t * .07 + .85) % 1, 1, .6); cursorLight.intensity = 14 * active * (.8 + .2 * Math.sin(t * 2.6));
    cursorLight.position.set(hit.x, 1.3, hit.z);

    const Lc = L(.16);
    if (!isHolo && !isFib) for (let k = 0; k < N; k++) {
      const x = bx[k], z = bz[k];
      const dx = x - hit.x, dz = z - hit.z, d = Math.sqrt(dx * dx + dz * dz);
      const da = Math.hypot(x - ax, z - az), db = Math.hypot(x - cx, z - cz);
      // living pulse: waves travel outwards from each colour source like a heartbeat
      const pP = .72 + .28 * Math.sin(t * 2.6 - d * 1.5), pA = .7 + .3 * Math.sin(t * 2.1 - da * 1.3), pB = .7 + .3 * Math.sin(t * 2.3 - db * 1.3 + 2.);
      const wP = active * Math.exp(-d * d / 3.2), wA = Math.exp(-da * da / 5.), wB = Math.exp(-db * db / 5.);
      let h = .1 + .13 * Math.sin(x * .55 + t * .9) * Math.cos(z * .6 - t * .7);
      h += .5 * wA * pA + .5 * wB * pB;
      h += active * (1.05 * Math.exp(-d * d / 2.4) * (.85 + .15 * pP) + .16 * Math.sin(d * 2.4 - t * 3.2) * Math.exp(-d * .42));
      if (vzOn) h += vz.bump[k];
      cur[k] += (h - cur[k]) * Lc;
      M.makeScale(1, 1 + cur[k] * 2.6, 1); M.setPosition(x, cur[k] * .5 - (vzOn ? vz.sink[k] : 0), z); tiles.setMatrixAt(k, M);
      col.copy(dark);
      paint(tmpC, (Math.atan2(z - az, x - ax) / 6.2831 + t * .05 + 1) % 1, .95, .44); col.lerp(tmpC, Math.min(1, wA * pA * .95));
      paint(tmpC, (Math.atan2(z - cz, x - cx) / 6.2831 - t * .05 + 1.5) % 1, .95, .44); col.lerp(tmpC, Math.min(1, wB * pB * .95));
      paint(tmpC, (Math.atan2(dz, dx) / 6.2831 + t * .06 + 1) % 1, .95, .44); col.lerp(tmpC, Math.min(1, wP * pP * 1.3));
      tiles.setColorAt(k, col);
    }
    tiles.instanceMatrix.needsUpdate = true; tiles.instanceColor.needsUpdate = true;
    hzMat.uniforms.t.value = t; grade.uniforms.t.value = t % 10;
    composer.render();
    const now = performance.now(); if (!vzOn) quality((now - prev) / 1000, t); prev = now;
  };
  if (still) { new ResizeObserver(() => frame()).observe(canvas); canvas.parentElement.addEventListener('pointermove', () => { if (view.mode === 'panely') panelyFrame(); }); }
  if (location.search.includes('dbg')) canvas._dbg = { R, frame, setDpr, get dpr() { return DPR; } };   // measuring hook, only with ?dbg
  new IntersectionObserver(([e]) => { R.setAnimationLoop(e.isIntersecting && !still ? frame : null); if (still) frame(); }).observe(canvas);
}
document.querySelectorAll('canvas[data-hero-tiles]').forEach(c => { try { heroTiles(c); } catch (e) { console.warn('Hero: 3D nejde spustit', e); c.parentElement.dataset.pohled = 'sikmo'; } });   // bez WebGL: text s tlačítky
