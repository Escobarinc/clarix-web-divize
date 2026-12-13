/* Úvod, pohled „Panely“: pět skleněných panelů CLARIX z GLB přes celou kartu.
   Nálet: panely přiletí z hloubky jeden po druhém (rozházené, natočené), dosednou s lehkým dokmitnutím,
   kamera se přitom přiblíží, přes hrany přejede světlo a okraje při dosednutí bliknou.
   Potom: jemné plutí (animace z GLB), panely se natáčí za myší, panel pod kurzorem povyjede a po kliknutí vede na svou stránku.
   „Reflektor“: panely se střídají – vybraný povyjede, jeho 3D předmět vyskočí a otočí se dokola, přes potisk přejede lesk, ostatní ztmavnou.
   Mezerami mezi panely a po obvodu běží svítící „datové komety“; od vybraného panelu vystřelí další.
   Vykresluje se v plném rozlišení obrazovky s vyhlazováním hran (MSAA) a jemnou září (bloom).
   Načítá se až při prvním vybrání pohledu; nálet se spustí znovu při každém přepnutí na Panely. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const LINKS = { CLARIX_HERO: '#kontakt', CLARIX_SYSTEMS: 'systems.html', CLARIX_GROWTH: 'growth.html', CLARIX_DIGITAL: 'digital.html', CLARIX_PRODUCTS: 'products.html' };
const ORDER = ['CLARIX_HERO', 'CLARIX_SYSTEMS', 'CLARIX_GROWTH', 'CLARIX_DIGITAL', 'CLARIX_PRODUCTS'];

/* Barevné varianty úvodu (21). „modra“ = původní vzhled beze změny. Ostatní: [název, anglicky,
   pozadí: vlevo nahoře, střed nahoře, vpravo nahoře, záře vlevo, záře střed, záře vpravo, pod obzorem, dole,
   barvy hran, ikon a předmětů (3 odstíny), světla (2), 1 = prohnutý obzor se svítící linkou]. Odkaz na variantu: ?barva=zare; bez tlačítka „Barvy“: BARVY_TLACITKO = false */
const BARVY_TLACITKO = true, VYCHOZI = 'modra';
const SADY = {
  zare: ['Fialová záře', 'Violet glow', '#14000f #4a0768 #6f86dc #ff2a9a #ff2bf0 #ff9bff #160f38 #141a52', '#ff7be0 #c58bff #9db0ff', '#ff4fd8 #8f7bff'],
  magenta: ['Magenta a modrá', 'Magenta and blue', '#08020c #32087a #3f8cff #ff22a6 #ff25ff #8688ff #1a0f3c #20245e', '#ff78e4 #b98cff #8fb4ff', '#ff3fe0 #4a7dff', 1],
  pulnoc: ['Půlnoc', 'Midnight', '#04030f #1a1450 #3d3fa0 #4a35d8 #6f5bff #a9a2ff #0a0a24 #10123a', '#9c92ff #8fa2ff #b7a6ff', '#7b6bff #5a7bff'],
  ametyst: ['Ametyst', 'Amethyst', '#0c0316 #36106a #7a4fc4 #8b2be2 #b04dff #dba6ff #160a2c #1e1244', '#cf9bff #b68bff #e0b3ff', '#b566ff #8a5bff'],
  levandule: ['Levandule', 'Lavender', '#15121f #4b4278 #a79ad6 #a48be0 #cbb4ff #efe0ff #1c1930 #272346', '#d9c9ff #c6c2ff #ead2ff', '#c3a9ff #a9b0ff'],
  malina: ['Malina', 'Raspberry', '#16020b #5c0a36 #b8447e #f0185f #ff3f86 #ff9cc0 #220a1c #2e1030', '#ff86b0 #ff9ccb #ff7d9c', '#ff4b8c #c64bd0'],
  rubin: ['Rubín', 'Ruby', '#120203 #4a0710 #9c2a34 #d8102a #ff2f45 #ff8f90 #1c070c #260c16', '#ff8088 #ff9a94 #ff7079', '#ff3a4e #c02a50'],
  lava: ['Láva', 'Lava', '#070303 #260805 #5c1a0c #ff2a08 #ff6a14 #ffb347 #0e0605 #160a0a', '#ff9450 #ff7a48 #ffb066', '#ff5a1c #e02a1a'],
  zapad: ['Západ slunce', 'Sunset', '#12040a #5a1230 #b4552f #ff5a36 #ff8a2a #ffc46b #1f0a1e #2c0f2e', '#ffab5e #ff8a7a #ffc266', '#ff8a3a #ff5a6a'],
  med: ['Měděná', 'Copper', '#0d0705 #41200f #8f5434 #b85a2c #e08a52 #f7c9a0 #170c08 #21130f', '#f2ad80 #e89a72 #f7c4a0', '#e58a50 #b8603c'],
  zlato: ['Zlatá', 'Gold', '#0b0803 #3a2a08 #8c6c2c #c98f1e #f0bd45 #ffe7a8 #140f06 #1d160a', '#f7cf78 #ecbc60 #ffe0a0', '#f0b840 #c48a30'],
  usvit: ['Úsvit', 'Dawn', '#0a1030 #2f3f86 #8a86c8 #ff7a6a #ffa98a #ffd9b8 #151736 #1c2350', '#ffb59c #ff9fae #ffd0ae', '#ff9a80 #7f8cff'],
  limetka: ['Limetka', 'Lime', '#060b02 #24400a #6d8f2c #7fc814 #b4ee3a #e6ffa4 #0d1608 #14200e', '#c8f56a #a8ec70 #dcfa92', '#a6ea30 #5cc050'],
  smaragd: ['Smaragd', 'Emerald', '#010f0d #06493f #2f86a8 #12c99a #2ff0c0 #9af5e6 #05211f #07283a', '#5ef0c8 #6fe3e0 #8df0b0', '#2fe0b0 #39a8d8'],
  polarka: ['Polární záře', 'Aurora', '#02080f #0a3a4a #5a3fb8 #18e08a #35e6c4 #b48bff #07172a #14143c', '#62f0b4 #7fd8ff #b9a0ff', '#2ee6a0 #8a5cff'],
  laguna: ['Laguna', 'Lagoon', '#010d12 #064a5c #2f9cb0 #08b8d0 #2fe2ee #b0fbff #04202a #062c3c', '#6cecf7 #74dcf0 #98f5ee', '#2cd8ea #2a9ad8'],
  ocean: ['Oceán', 'Ocean', '#010814 #08306a #2c7ac8 #0a78e8 #2fa8ff #a6deff #041530 #07204a', '#78c6ff #6cb4ff #9cdcff', '#3aa4ff #2a6cf0'],
  led: ['Ledová', 'Ice', '#070c12 #2c4254 #86a6ba #86b8d4 #bfe4f5 #f2fcff #101a24 #182632', '#d2effc #bfe2f5 #e2f6ff', '#b4e0f5 #8ab4d8'],
  neon: ['Neon', 'Neon', '#020a14 #0a2a70 #c026d3 #00d5ff #8a5bff #ff4fe0 #0b0a2c #1a0c3c', '#4fe6ff #ff7ae8 #8fa0ff', '#20d8ff #ff3fd8'],
  grafit: ['Stříbrná', 'Silver', '#050607 #23272e #68717f #8f99a8 #c9d1dc #eef2f7 #101216 #181b21', '#dfe6f0 #cfd8e6 #e6ebf3', '#c3cede #8d9bb0'],
};
export const BARVY = { modra: { cs: 'Modrá', en: 'Blue', dot: 'linear-gradient(135deg,#0a1b4d,#2f7bff)' } };
for (const [k, [cs, en, sky, acc, light, obzor = 0]] of Object.entries(SADY)) { const S8 = sky.split(' '), [a, b, c] = acc.split(' ');
  BARVY[k] = { cs, en, obzor, sky: S8, acc: [a, b, c, b, a], light: ['#' + new THREE.Color('#ffffff').lerp(new THREE.Color(a), .25).getHexString(), ...light.split(' ')], glass: .33, dot: `linear-gradient(135deg,${S8[1]},${S8[4]} 55%,${S8[5]})` }; }
const SKY = `uniform vec3 uSky[8];uniform float uObz;
  vec3 nebe(vec2 u,float t,float soft){          // noční obloha: tmavá vlevo, světlá vpravo, svítící obzor, dole klid
    float h=.45+.022*sin(u.x*4.2+t*.22)+.012*sin(u.x*9.-t*.17); h=mix(h,.27+.46*(u.x-.54)*(u.x-.54)+.012*sin(u.x*3.+t*.2),uObz); float y=u.y-h;
    float x=clamp(u.x+.05*sin(u.y*3.+t*.13),0.,1.);
    vec3 up=mix(mix(uSky[0],uSky[1],smoothstep(.12,.55,x)),uSky[2],smoothstep(.5,1.,x));
    vec3 gl=mix(mix(uSky[3],uSky[4],smoothstep(.0,.5,x)),uSky[5],smoothstep(.5,1.,x));
    vec3 hi=mix(gl,up,smoothstep(0.,.5,y)), lo=mix(uSky[6],uSky[7],smoothstep(0.,-.45,y));
    float ss=mix(soft,soft*.35,uObz);
    return mix(lo,hi,smoothstep(-ss,ss,y))+uObz*step(soft,.05)*(gl*.5+.25)*exp(-abs(y)*110.);}`;

export function createPanely(R, opt = {}) {
  const url = opt.url || 'img/3d/clarix-panely.glb?v=1', card = opt.card || null;
  const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(28, 1, .1, 120);
  S.background = new THREE.Color('#03040a');
  // odrazy: tmavé studio s pár světelnými pásy – sklo zůstane čiré a kontrastní (světlá místnost ho dělala mléčným)
  let envRT = null;
  const odrazy = (c1, c2, c3, c4) => { const E = new THREE.Scene(); E.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: '#010207', side: THREE.BackSide })));
    const strip = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); E.add(m); };
    strip(8, 1.6, -5, 9, 4, c1, 2.2); strip(1.2, 11, 10, 1, 1, c2, 4); strip(1.2, 11, -10, 0, -3, c3, 4); strip(10, .8, 0, -8, 6, c4, 2);
    const pm = new THREE.PMREMGenerator(R); if (envRT) envRT.dispose(); envRT = pm.fromScene(E, .015); S.environment = envRT.texture; S.environmentIntensity = .75; pm.dispose(); };
  odrazy('#dbe6ff', '#8fb6ff', '#3d7dff', '#5b9bff');

  /* barevná varianta: společné hodnoty pro shadery */
  const lin = c => new THREE.Color(c), TU = { uRes: { value: new THREE.Vector2(1, 1) }, uTh: { value: 0 }, uTt: { value: 0 }, uGlass: { value: 0 }, uObz: { value: 0 }, uSky: { value: Array.from({ length: 8 }, () => new THREE.Color(0)) } };

  /* pozadí: hluboká modrá záře + jemný prach */
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(80, 50), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 0 }, uRes: TU.uRes, uTh: TU.uTh, uObz: TU.uObz, uSky: TU.uSky },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t,k,uTh;uniform vec2 uRes;varying vec2 v;${SKY}
      void main(){if(uTh>.5){gl_FragColor=vec4(nebe(gl_FragCoord.xy/uRes,t,.03)*k,0.);return;}vec2 p=(v-.5)*vec2(1.6,1.);
      float a=exp(-dot(p-vec2(-.12,-.2),p-vec2(-.12,-.2))*7.)*.55, b=exp(-dot(p-vec2(.25+.03*sin(t*.2),.12),p-vec2(.25+.03*sin(t*.2),.12))*9.)*.35;
      vec3 c=vec3(.004,.014,.06)*a*k+vec3(.005,.018,.075)*b*k; gl_FragColor=vec4(c+vec3(.0012,.0018,.0055),1.);}` }));
  bg.position.z = -14; S.add(bg);
  const DN = 900, dpos = new Float32Array(DN * 3); for (let i = 0; i < DN; i++) { dpos[i * 3] = (Math.random() - .5) * 26; dpos[i * 3 + 1] = (Math.random() - .5) * 15; dpos[i * 3 + 2] = -10 + Math.random() * 12; }
  const dG = new THREE.BufferGeometry(); dG.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dG, new THREE.PointsMaterial({ color: '#7fa6ff', size: .028, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); S.add(dust);

  const sweep = new THREE.PointLight('#bcd4ff', 0, 14, 1.4); S.add(sweep);
  const roam = new THREE.PointLight('#3d7dff', 2.2, 12, 1.5); S.add(roam);
  const key = new THREE.DirectionalLight('#dfe8ff', .55); key.position.set(-4, 5, 6); S.add(key);

  /* postprocess: MSAA + bloom */
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(R, rt); composer.setPixelRatio(1);
  composer.addPass(new RenderPass(S, C));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .26, .3, .85); composer.addPass(bloom);
  /* záře jen z 3D předmětů, hran a komet: potisk karet má v alfě 0 a do záře nevstupuje, takže písmo zůstane ostré */
  const patch = (m, a, b) => { if (!m.fragmentShader.includes(a)) { console.warn('Panely: úprava shaderu nesedí', a); return; } m.fragmentShader = m.fragmentShader.replace(a, b); m.needsUpdate = true; };
  patch(bloom.materialHighPassFilter, 'gl_FragColor = mix( outputColor, texel, alpha );', 'gl_FragColor = mix( outputColor, vec4( min( texel.rgb, vec3( 1.15 ) ), 1. ), alpha * clamp( texel.a, 0., 1. ) );');
  const out = new OutputPass(); out.material.fragmentShader = out.material.fragmentShader.replace(/\}\s*$/, 'gl_FragColor.a = 1.;\n}'); composer.addPass(out);
  const buf = new THREE.Vector2(), bufLast = new THREE.Vector2();

  /* přebarvení scény podle varianty; původní barvy materiálů si pamatuje, takže „modra“ je přesně původní vzhled */
  let P = [];
  const KLIC = { 'polished shell': [.05, .012], 'optical rim': [.5, .1], 'luminous edge': [.9, .8], 'glossy accents': [.2, .07], 'blue wave': [.26, .06] };
  let barvaN = 'modra';
  const obarvi = () => {
    const b = BARVY[barvaN], on = !!b.sky; TU.uTh.value = on ? 1 : 0; TU.uGlass.value = b.glass || 0; TU.uObz.value = b.obzor || 0;
    if (on) b.sky.forEach((c, i) => TU.uSky.value[i].set(c));
    const L = b.light; odrazy(...(on ? [L[0], L[0], L[1], L[2]] : ['#dbe6ff', '#8fb6ff', '#3d7dff', '#5b9bff']));
    dust.material.color.set(on ? L[0] : '#7fa6ff'); sweep.color.set(on ? L[0] : '#bcd4ff'); roam.color.set(on ? L[1] : '#3d7dff'); key.color.set(on ? L[0] : '#dfe8ff');
    if (on) { const c = lin(L[1]); comets.material.uniforms.c.value.set(c.r, c.g, c.b).multiplyScalar(.9); } else comets.material.uniforms.c.value.set(.3, .55, 1);
    P.forEach((p, i) => { const a = lin(on ? b.acc[i] : '#ffffff'); p.U.uAcc.value.copy(a);
      p.barva.forEach(m => { const d = m.userData;
        if (!d.c0) { d.c0 = m.color.clone(); d.em0 = m.emissive && m.emissive.clone(); d.at0 = m.attenuationColor && m.attenuationColor.clone(); }
        m.color.copy(d.c0); if (d.em0) m.emissive.copy(d.em0); if (d.at0) m.attenuationColor.copy(d.at0);
        if (!on) return;
        const k = Object.keys(KLIC).find(n => m.name.includes(n));
        if (k) { m.color.copy(a).multiplyScalar(KLIC[k][0]); m.emissive.copy(a).multiplyScalar(KLIC[k][1]); }
        else { m.color.set('#ffffff').lerp(a, .3); if (d.em0) m.emissive.copy(a).multiplyScalar(Math.max(d.em0.r, d.em0.g, d.em0.b)); if (d.at0) m.attenuationColor.copy(a); } }); });
  };
  const setBarva = n => { if (!BARVY[n] || n === barvaN) return; barvaN = n; obarvi(); P.forEach(p => { if (p.landed) { p.flash = 1; p.sheen = 0; } }); };

  const pivot = new THREE.Group(); S.add(pivot);
  /* datové komety: hlava + ocas z bodů, běží po úsečkách v mezerách mezi panely a po obvodu */
  const NC = 18, TL = 22, cPos = new Float32Array(NC * TL * 3), cA = new Float32Array(NC * TL), cS = new Float32Array(NC * TL);
  const cG = new THREE.BufferGeometry(); cG.setAttribute('position', new THREE.BufferAttribute(cPos, 3)); cG.setAttribute('a', new THREE.BufferAttribute(cA, 1)); cG.setAttribute('s', new THREE.BufferAttribute(cS, 1));
  const comets = new THREE.Points(cG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 }, c: { value: new THREE.Vector3(.3, .55, 1) } },
    vertexShader: 'attribute float a,s;uniform float px;varying float va;void main(){va=a;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=s*px/-mv.z;gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'uniform vec3 c;varying float va;void main(){float d=length(gl_PointCoord-.5)*2.;float k=exp(-d*d*4.);gl_FragColor=vec4(mix(c,vec3(.9,.96,1.),va*va)*k*va*1.7,1.);}' }));
  comets.frustumCulled = false; pivot.add(comets);
  let SEG = []; const C8 = Array.from({ length: NC }, () => ({ seg: -1, t: 0, v: 1, wait: Math.random() * 2, dir: 1 }));
  const launch = (c, segs) => { const list = segs && segs.length ? segs : SEG; if (!list.length) return;
    const sg = list[Math.random() * list.length | 0]; c.seg = SEG.indexOf(sg); c.dir = Math.random() < .5 ? 1 : -1; c.t = 0; c.v = (2.2 + Math.random() * 2) / sg.len; c.wait = 0; };
  const buildSeg = () => {
    SEG = []; const R8 = P.map((p, i) => ({ i, l: p.target.x - p.sz.x / 2, r: p.target.x + p.sz.x / 2, b: p.target.y - p.sz.y / 2, t: p.target.y + p.sz.y / 2 }));
    const add = (a, b, ids) => { const len = a.distanceTo(b); if (len > .2) SEG.push({ a, b, len, ids }); };
    R8.forEach(A => R8.forEach(B => { if (A.i >= B.i) return;
      if (Math.abs(B.l - A.r) < .4 || Math.abs(A.l - B.r) < .4) { const x = Math.abs(B.l - A.r) < .4 ? (A.r + B.l) / 2 : (B.r + A.l) / 2, y0 = Math.max(A.b, B.b), y1 = Math.min(A.t, B.t); if (y1 > y0) add(new THREE.Vector3(x, y0, 0), new THREE.Vector3(x, y1, 0), [A.i, B.i]); }
      if (Math.abs(B.b - A.t) < .4 || Math.abs(A.b - B.t) < .4) { const y = Math.abs(B.b - A.t) < .4 ? (A.t + B.b) / 2 : (B.t + A.b) / 2, x0 = Math.max(A.l, B.l), x1 = Math.min(A.r, B.r); if (x1 > x0) add(new THREE.Vector3(x0, y, 0), new THREE.Vector3(x1, y, 0), [A.i, B.i]); } }));
    const L = Math.min(...R8.map(r => r.l)) - .07, Rr = Math.max(...R8.map(r => r.r)) + .07, B = Math.min(...R8.map(r => r.b)) - .07, T = Math.max(...R8.map(r => r.t)) + .07;
    const own = (f) => R8.filter(f).map(r => r.i);
    add(new THREE.Vector3(L, T, 0), new THREE.Vector3(Rr, T, 0), own(r => r.t > T - .2)); add(new THREE.Vector3(Rr, T, 0), new THREE.Vector3(Rr, B, 0), own(r => r.r > Rr - .2));
    add(new THREE.Vector3(Rr, B, 0), new THREE.Vector3(L, B, 0), own(r => r.b < B + .2)); add(new THREE.Vector3(L, B, 0), new THREE.Vector3(L, T, 0), own(r => r.l < L + .2));
    C8.forEach(c => { c.seg = -1; c.wait = Math.random() * 1.5; });
  };
  const burst = i => { const segs = SEG.filter(sg => sg.ids.includes(i)); let n = 5; C8.forEach(c => { if (n > 0 && c.seg < 0) { launch(c, segs); n--; } }); if (n > 0) C8.slice(0, n).forEach(c => launch(c, segs)); };
  const tmpV = new THREE.Vector3();
  const cometsFrame = (dt, on) => {
    comets.visible = on; if (!on) return;
    C8.forEach((c, k) => {
      if (c.seg < 0) { c.wait -= dt; if (c.wait <= 0) launch(c); }
      else { c.t += c.v * dt; if (c.t > 1.35) { c.seg = -1; c.wait = .3 + Math.random() * 1.6; } }
      const sg = SEG[c.seg];
      for (let j = 0; j < TL; j++) { const o = (k * TL + j); const tt = c.t - j * .022 * (3 / (sg ? sg.len : 3));
        if (!sg || tt < 0 || tt > 1) { cA[o] = 0; cS[o] = 0; continue; }
        tmpV.lerpVectors(c.dir > 0 ? sg.a : sg.b, c.dir > 0 ? sg.b : sg.a, tt); cPos[o * 3] = tmpV.x; cPos[o * 3 + 1] = tmpV.y; cPos[o * 3 + 2] = .02;
        const f = 1 - j / TL; cA[o] = f * f; cS[o] = (j === 0 ? 1.6 : .95) * (.35 + .65 * f); } });
    cG.attributes.position.needsUpdate = true; cG.attributes.a.needsUpdate = true; cG.attributes.s.needsUpdate = true;
  };
  let mixer = null, ready = false, introT = -1;
  new GLTFLoader().load(url, g => {
    const root = g.scene; S.add(root);
    const aniso = R.capabilities.getMaxAnisotropy();
    P = ORDER.map(name => {
      const node = root.getObjectByName(name); if (!node) return null;
      const w = new THREE.Group(); pivot.add(w); w.add(node);
      const t0 = node.position.clone(), flashMats = [], hitMeshes = [];
      const U = { uDim: { value: 1 }, uSheen: { value: 5 }, uAcc: { value: new THREE.Color('#ffffff') }, ...TU }, barva = [];
      const piv = node.getObjectByName(name === 'CLARIX_HERO' ? 'Hero_Crystal_Pivot' : name.replace('CLARIX_', '').replace(/^(.)(.*)$/, (m, a, b) => a + b.toLowerCase()) + '_' + ({ CLARIX_SYSTEMS: 'Stack', CLARIX_GROWTH: 'Chart', CLARIX_DIGITAL: 'Browser', CLARIX_PRODUCTS: 'Stack' })[name] + '_Pivot');
      const box = new THREE.Box3();
      node.traverse(o => { if (!o.isMesh) return;
        if (/Panel_Shell/.test(o.name) || /Panel_Shell/.test(o.parent && o.parent.name)) { hitMeshes.push(o); box.expandByObject(o); }
        o.material = (Array.isArray(o.material) ? o.material : [o.material]).map(m => {
          if (/high resolution face/.test(m.name)) { m.toneMapped = false; if (m.map) { m.map.anisotropy = aniso; m.map.needsUpdate = true; }
            m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
              sh.fragmentShader = 'uniform float uDim, uSheen, uTh, uTt, uGlass; uniform vec3 uAcc; uniform vec2 uRes;\n' + SKY + '\n' + sh.fragmentShader.replace('#include <map_fragment>', `diffuseColor *= texture2D(map, vMapUv, -.6);   // ostřejší písmo
                if (uTh > .5) { vec3 c0 = diffuseColor.rgb; float hi = max(c0.r, max(c0.g, c0.b)), lo0 = min(c0.r, min(c0.g, c0.b)), sat = (hi - lo0) / (hi + 1e-4);
                  c0 = mix(c0, uAcc * hi, smoothstep(.12, .55, sat));                       // modré části potisku dostanou barvu varianty
                  c0 = mix(c0, vec3(1.), .4 * smoothstep(.08, .25, hi) * (1. - smoothstep(.45, .7, sat)) * (1. - smoothstep(.5, .9, hi)));   // drobné šedé texty o něco světlejší
                  vec3 sk = nebe(gl_FragCoord.xy / uRes, uTt, .13) * uGlass; sk *= min(1., .062 / (dot(sk, vec3(.2126, .7152, .0722)) + 1e-4));   // sklo nikdy světlejší, než dovolí čitelnost
                  diffuseColor.rgb = c0 + sk * (1. - smoothstep(.0, .35, hi)); }   // karta jako tmavé matné sklo
                float sx = vMapUv.x * .8 + (1. - vMapUv.y) * .55, sd = sx - uSheen;
                diffuseColor.rgb = diffuseColor.rgb * uDim + (uTh > .5 ? mix(vec3(1.), uAcc, .55) : vec3(.7, .82, 1.)) * (exp(-sd * sd * 90.) * .07 + exp(-sd * sd * 1500.) * .22);`)
                .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.;'); };
            m.needsUpdate = true; return m; }
          if (/optical rim|luminous edge/i.test(m.name)) { const c = m.clone(); c.userData.e0 = c.emissiveIntensity; flashMats.push(c); barva.push(c); return c; }
          const c = m.clone(); barva.push(c); return c; });
        if (o.material.length === 1) o.material = o.material[0]; });
      const sz = box.getSize(new THREE.Vector3());
      return { name, node, w, t0, sz, flashMats, hitMeshes, U, piv, barva, link: LINKS[name], lift: 0, flash: 0, landed: false, feat: 0, spin: -1, sheen: -1,
        from: null, rnd: [Math.random(), Math.random(), Math.random(), Math.random()] };
    }).filter(Boolean);
    root.removeFromParent();
    mixer = new THREE.AnimationMixer(pivot);
    g.animations.forEach(a => mixer.clipAction(a).play());
    obarvi();
    ready = true; introT = 0; if (opt.onReady) opt.onReady();
  }, undefined, e => { console.warn('Panely: model se nenačetl', e); if (opt.onError) opt.onError(); });

  /* rozložení: na šířku podle GLB (Hero vlevo, 2×2 vpravo); na výšku Hero nahoře a 2×2 pod ním */
  let portrait = null, content = new THREE.Vector2(7.4, 4.3);
  const layout = port => {
    portrait = port;
    const by = Object.fromEntries(P.map(p => [p.name, p]));
    const set = (n, x, y) => { const p = by[n]; if (p) p.target = new THREE.Vector3(x, y, 0); };
    if (!port) { P.forEach(p => p.target = p.t0.clone()); const xs = P.map(p => [p.t0.x - p.sz.x / 2, p.t0.x + p.sz.x / 2]).flat();
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2; P.forEach(p => p.target.x -= cx); content.set(Math.max(...xs) - Math.min(...xs), 4.24); }
    else { const h = by.CLARIX_HERO, s = by.CLARIX_SYSTEMS, sw = s ? s.sz.x : 1.7, sh = s ? s.sz.y : 2.07, gap = .1, hh = h ? h.sz.y : 4.22;
      const top = (hh + gap + sh * 2 + gap) / 2;
      set('CLARIX_HERO', 0, top - hh / 2);
      const r1 = top - hh - gap - sh / 2, r2 = r1 - sh - gap, dx = (sw + gap) / 2;
      set('CLARIX_SYSTEMS', -dx, r1); set('CLARIX_GROWTH', dx, r1); set('CLARIX_DIGITAL', -dx, r2); set('CLARIX_PRODUCTS', dx, r2);
      content.set(Math.max(h ? h.sz.x : 3.75, sw * 2 + gap), top * 2); }
  };

  const ray = new THREE.Raycaster(), nd = new THREE.Vector2();
  let hover = null, lastFrame = 0, mx0 = 0, my0 = 0, T = 0;
  const ease = p => 1 - Math.pow(1 - p, 4), back = p => { const c = 1.15, q = p - 1; return 1 + (c + 1) * q * q * q + c * q * q; };
  let cyc = 0, featI = -1, prevHover = null;
  const feature = i => { featI = i; cyc = 0; const p = P[i]; if (!p) return; p.spin = 0; p.sheen = 0; burst(i); };
  const intro = () => { introT = opt.still ? 3 : 0; featI = -1; cyc = 0; P.forEach(p => { p.landed = !!opt.still; p.flash = 0; p.feat = 0; p.spin = -1; p.sheen = -1; }); };

  const pick = () => { let best = null; P.forEach(p => { const h = ray.intersectObjects(p.hitMeshes, false)[0]; if (h && (!best || h.distance < best.d)) best = { p, d: h.distance }; }); return best && best.p; };
  if (card) {
    card.addEventListener('click', e => {
      if (!ready || !lastFrame || (!opt.still && performance.now() - lastFrame > 250) || e.target.closest('button,a,input')) return;
      // karta podle místa kliknutí (na dotyku se prst před klepnutím nehýbe, takže „hover“ by byl starý)
      const r = R.domElement.getBoundingClientRect(); nd.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(nd, C);
      const hit = pick(); if (!hit) return;
      if (hit.link.startsWith('#')) { const el = document.querySelector(hit.link); el ? el.scrollIntoView({ behavior: 'smooth' }) : (location.hash = hit.link); }
      else location.href = hit.link;
    });
  }

  const frame = (w, h, dt, mx, my, act = 1) => {
    if (opt.still) dt = 0;                 // omezený pohyb: karty rovnou na místě, bez náletu a střídání
    lastFrame = performance.now(); T += dt;
    R.getDrawingBufferSize(buf);
    if (!buf.equals(bufLast)) { bufLast.copy(buf); composer.setSize(buf.x, buf.y); bloom.resolution.set(buf.x, buf.y); TU.uRes.value.copy(buf); }
    TU.uTt.value = T;
    const asp = w / h; C.aspect = asp;
    if (ready && portrait !== (asp < .95)) { layout(asp < .95); buildSeg(); intro(); }
    if (mixer) mixer.update(dt);
    if (introT >= 0) introT += dt;
    const it = introT < 0 ? 0 : introT;

    /* kamera: obsah přes celou kartu, nahoře místo pro přepínače */
    const tn = Math.tan(THREE.MathUtils.degToRad(C.fov / 2));
    const reserveTop = opt.top ? Math.min(.3, Math.max(portrait ? .16 : .15, opt.top / h)) : .055, reserveBot = .055;
    const useH = 1 - reserveTop - reserveBot;
    const dist = Math.max(content.y / useH / 2 / tn, content.x / .94 / 2 / tn / asp);
    const hh = dist * tn, offY = (reserveTop - reserveBot) * hh;      // posun obsahu dolů
    const ci = Math.min(1, it / 2.6), ce = 1 - Math.pow(1 - ci, 3);
    const dz = dist * (1 + .55 * (1 - ce));
    mx0 += (mx - mx0) * Math.min(1, dt * 2.5); my0 += (my - my0) * Math.min(1, dt * 2.5);
    C.position.set(mx0 * .35 + (1 - ce) * -1.2, my0 * .22 + (1 - ce) * -.8 + offY, dz); C.lookAt(mx0 * .1, offY + my0 * .05, 0); C.updateProjectionMatrix();
    pivot.position.set(0, 0, 0);
    pivot.rotation.set(-my0 * .05, mx0 * .08, 0);

    /* hover */
    hover = null;
    if (ready && act && it > 2.2) { nd.set(mx, my); ray.setFromCamera(nd, C);
      hover = Math.abs(mx) < 1 && Math.abs(my) < 1 ? pick() : null; }
    if (card) card.style.cursor = hover ? 'pointer' : '';

    /* reflektor: po náletu se panely střídají každé ~3,4 s; panel pod myší má přednost */
    if (it > 3.1) {
      if (hover && hover !== prevHover) feature(P.indexOf(hover));
      else if (!hover) { cyc += dt; if (featI < 0 || cyc > 3.4) feature((featI + 1) % P.length); }
      else cyc = 0;
    }
    prevHover = hover;
    const featOn = featI >= 0 && (hover ? P[featI] === hover : cyc < 2.5);
    let F = 0; P.forEach((p, i) => { p.feat += ((featOn && i === featI ? 1 : 0) - p.feat) * Math.min(1, dt * 4.5); if (i === featI) F = p.feat; });
    cometsFrame(dt, it > 2.2);
    comets.material.uniforms.px.value = h * Math.min(devicePixelRatio, 2) * .11;

    /* panely: nálet, dosednutí, plutí, hover */
    P.forEach((p, i) => {
      if (!p.target) return;
      const delay = .25 + i * .16, pr = Math.min(1, Math.max(0, (it - delay) / 1.55));
      const e = ease(pr), b = back(pr), r = p.rnd;
      const fx = (r[0] - .5) * 7 + (i === 0 ? -3 : 2.5), fy = (r[1] - .5) * 5 - 1.5, fz = -11 - r[2] * 6;
      p.lift += ((hover === p ? .28 : 0) - p.lift) * Math.min(1, dt * 7);
      const base = p.target.clone().sub(p.t0);
      const fe = p.feat * p.feat * (3 - 2 * p.feat);
      p.w.position.set(base.x + fx * (1 - e), base.y + fy * (1 - e), fz * (1 - e) + p.lift * .5 + fe * .16);
      // pozice uzlu je t0 + animace GLB; wrapper drží rozložení
      const rx = (1 - b) * (1.1 + r[3] * .5), ry = (1 - b) * ((r[0] - .5) * 1.6), rz = (1 - b) * ((r[1] - .5) * .7);
      const hx = hover === p ? -(my - 0) * .06 : 0, hy = hover === p ? mx * .08 : 0;
      p.w.rotation.set(rx + hx, ry + hy, rz);
      p.w.scale.setScalar(.55 + .45 * e + p.lift * .04 + fe * .012);
      if (!p.landed && pr > .82) { p.landed = true; p.flash = 1; p.sheen = 0; }
      // 3D předmět: vyskočí a otočí se dokola (animace z GLB už je v této snímku nastavená, přičítáme k ní)
      if (p.spin >= 0) { p.spin += dt / 1.7; if (p.spin >= 1) p.spin = -1; }
      if (p.piv) { const sp = p.spin < 0 ? 0 : p.spin, se = sp < .5 ? 4 * sp * sp * sp : 1 - Math.pow(-2 * sp + 2, 3) / 2;
        const big = i === 0 ? .45 : 1;   // kostka u Hero je velká – vyskočí méně
        p.piv.position.z += fe * .5 * big; p.piv.position.y += fe * .08 * big; p.piv.scale.setScalar(1 + fe * .18 * big); if (sp > 0) p.piv.rotateY(se * Math.PI * 2); }
      // lesk přes potisk + ztmavení ostatních
      if (p.sheen >= 0) { p.sheen += dt / 1.1; if (p.sheen >= 1) p.sheen = -1; }
      p.U.uSheen.value = p.sheen < 0 ? 5 : -.35 + p.sheen * 2.1;
      p.U.uDim.value = i === featI ? 1 : 1 - .1 * F;
      p.flash = Math.max(0, p.flash - dt * 1.6);
      p.flashMats.forEach(m => m.emissiveIntensity = (m.userData.e0 || 1) * (.7 + 1.2 * p.flash * p.flash + fe * .35 - (i === featI ? 0 : .12 * F)));
      p.w.visible = it > delay - .05;
    });

    /* světlo: průlet přes hrany při náletu, pak jemně za myší */
    const sp = Math.min(1, Math.max(0, (it - .6) / 2.2));
    sweep.intensity = sp > 0 && sp < 1 ? 18 * Math.sin(sp * Math.PI) : 0; sweep.position.set(-7 + 14 * sp, 1.5 + offY, 3);
    roam.position.set(mx0 * 4, my0 * 2.5 + offY, 3.2);
    const fade = Math.min(1, it / 1.2); bg.material.uniforms.k.value = fade; bg.material.uniforms.t.value = T; dust.material.opacity = .55 * fade;
    dust.rotation.z = T * .01; dust.position.y = Math.sin(T * .2) * .2;

    const tm = R.toneMapping; R.toneMapping = THREE.NoToneMapping;
    R.setRenderTarget(null); composer.render(dt); R.toneMapping = tm;
  };
  /* varianta z adresy (?barva=…) a tlačítko „Barvy“ vlevo dole; je vidět jen u úvodu */
  const zAdresy = new URLSearchParams(location.search).get('barva'); setBarva(BARVY[zAdresy] ? zAdresy : VYCHOZI);
  if (BARVY_TLACITKO && card) { const K = Object.keys(BARVY), en = () => document.documentElement.lang === 'en', el = document.createElement('div'); el.className = 'hv';
    el.innerHTML = `<div class="hv__p" id="hvP" hidden><div class="hv__h"><button type="button" data-o="-1"></button><p aria-live="polite"><b></b><span></span></p><button type="button" data-o="1"></button></div>
      <div class="hv__g">${K.map(k => `<button type="button" data-k="${k}"><i style="background:${BARVY[k].dot}"></i></button>`).join('')}</div></div>
      <button type="button" class="hv__b" aria-expanded="false" aria-controls="hvP"><i></i><span></span></button>`;
    const $ = q => el.querySelector(q), pan = $('.hv__p'), btn = $('.hv__b');
    const sip = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
    $('[data-o="-1"]').innerHTML = sip('M15 5l-7 7 7 7'); $('[data-o="1"]').innerHTML = sip('M9 5l7 7-7 7');
    const kresli = () => { const l = en() ? 'en' : 'cs', i = K.indexOf(barvaN);
      $('.hv__h b').textContent = BARVY[barvaN][l]; $('.hv__h span').textContent = `${i + 1} / ${K.length}`; btn.querySelector('i').style.background = BARVY[barvaN].dot; btn.querySelector('span').textContent = en() ? 'Colours' : 'Barvy';
      $('[data-o="-1"]').setAttribute('aria-label', en() ? 'Previous colour' : 'Předchozí barva'); $('[data-o="1"]').setAttribute('aria-label', en() ? 'Next colour' : 'Další barva');
      el.querySelectorAll('[data-k]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.k === barvaN); b.setAttribute('aria-label', BARVY[b.dataset.k][l]); b.title = BARVY[b.dataset.k][l]; }); };
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
      if (b === btn) { pan.hidden = !pan.hidden; btn.setAttribute('aria-expanded', !pan.hidden); return; }
      const k = b.dataset.k || K[(K.indexOf(barvaN) + +b.dataset.o + K.length) % K.length]; setBarva(k); kresli();
      const u = new URL(location.href); k === VYCHOZI ? u.searchParams.delete('barva') : u.searchParams.set('barva', k); history.replaceState(history.state, '', u);
      if (opt.still && opt.onReady) opt.onReady(); });
    new MutationObserver(kresli).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    new IntersectionObserver(([e]) => el.classList.toggle('is-off', !e.isIntersecting), { threshold: .25 }).observe(card);
    kresli(); document.body.append(el); }
  return { frame, intro, setBarva, get ready() { return ready; } };
}
