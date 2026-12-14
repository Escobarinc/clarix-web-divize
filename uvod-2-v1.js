/* ÚVOD 2 (stránka uvod-2.html).
   Děj: prach z částic napíše velký nápis „CLARIX — Division“ -> nápis se zmenší nahoru, pomlčka a zbylé částice se stáhnou
   do kostky ze čtyř barevných dílů (díl = divize) -> z kostky vyletí čtyři skleněné panely na výšku -> nad každým panelem
   částice napíšou název divize, v panelu se rozsvítí seznam (HTML) a dole vyskočí pohyblivý 3D předmět z modelu.
   Potom: kostka se pomalu točí, divize se střídají (díl kostky povyjede, panel se rozsvítí, předmět se otočí, název se přepíše);
   panel pod myší má přednost. Klik na kostku přehraje děj znovu, klik kamkoli během děje ho zrychlí.
   Rozložení určuje HTML/CSS: plátno je přes celou kartu a 3D se staví přesně pod HTML prvky (1 px = 1 px v rovině panelů).
   Omezený pohyb: vše rovnou na místě, kreslí se jen při změně. Bez WebGL: třída .is-plain (obyčejné panely). */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const GLB = 'img/3d/clarix-panely.glb?v=1';
/* divize: uzel v modelu, jeho pohyblivý předmět, barva (zleva doprava modrá -> fialová -> purpurová -> růžová) */
const DIV = [
  { node: 'CLARIX_SYSTEMS', piv: 'Systems_Stack_Pivot', clip: 'Systems_Idle', c: '#3d8bff' },
  { node: 'CLARIX_GROWTH', piv: 'Growth_Chart_Pivot', clip: 'Growth_Idle', c: '#7a6bff' },
  { node: 'CLARIX_DIGITAL', piv: 'Digital_Browser_Pivot', clip: 'Digital_Idle', c: '#c05cff' },
  { node: 'CLARIX_PRODUCTS', piv: 'Products_Stack_Pivot', clip: 'Products_Idle', c: '#ff4fb8' },
];
/* časy děje v sekundách */
const T_MORPH = 2.35, T_CUBE = 3.3, T_LEAD = 3.45, T_FIRST = 3.45, T_GAP = .24, FLY = 1.05, T_END = 6.2;
const LAUNCH = DIV.map((d, i) => T_FIRST + i * T_GAP);

const SKY = `uniform vec2 uRes; uniform float uHor, uDrop, uSt, uSk; uniform vec3 uCA, uCB, uCC, uCD;
  vec3 ramp(float x){ x = clamp(x, 0., 1.) * 3.; return x < 1. ? mix(uCA, uCB, x) : x < 2. ? mix(uCB, uCC, x - 1.) : mix(uCC, uCD, x - 2.); }
  vec3 sky(vec2 u){                       // tmavý vesmír, dole prohnutý svítící obzor v barvách divizí
    float dx = (u.x - .5) * 2., h = uHor - uDrop * dx * dx + .003 * sin(u.x * 7. + uSt * .21), y = u.y - h;
    vec3 g = ramp(u.x + .04 * sin(uSt * .17 + u.y * 3.));
    vec3 c = y > 0. ? vec3(.0016, .0013, .0042) + g * (.34 * exp(-y * 11.) + .075 * exp(-y * 3.2)) : vec3(.0012, .0011, .0034) + g * .028 * exp(y * 7.);
    return (c + (g * .8 + .3) * exp(-abs(y) * uRes.y / 2.4) * .9) * uSk; }`;

function start(card, canvas) {
  const q = new URLSearchParams(location.search), FIX = q.has('u2t') ? +q.get('u2t') : null;   // ladění: ?u2t=3 zastaví děj v dané sekundě, ?u2still=1 zkusí omezený pohyb
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || q.has('u2still');
  const $ = s => card.querySelector(s), $$ = s => [...card.querySelectorAll(s)];
  const elW = $$('.u2__mark span'), elCube = $('.u2__cube'), elCol = $$('.u2__col'), elName = $$('.u2__name'), elP = $$('.u2__p'), elObj = $$('.u2__obj');

  const R = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  R.toneMapping = THREE.NoToneMapping; R.setClearColor('#04030b', 1);
  let DPR = Math.min(devicePixelRatio || 1, 2); const FLOOR = Math.min(DPR, 1.5); R.setPixelRatio(DPR);
  const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(26, 1, .1, 200);
  const col = DIV.map(d => new THREE.Color(d.c));

  /* odrazy: tmavé studio s pár světelnými pásy, ať sklo zůstane čiré a kontrastní */
  { const E = new THREE.Scene(); E.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: '#010207', side: THREE.BackSide })));
    const strip = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); E.add(m); };
    strip(8, 1.6, -5, 9, 4, '#e9e4ff', 2.2); strip(1.2, 11, 10, 1, 1, '#ff7ad6', 3.4); strip(1.2, 11, -10, 0, -3, '#4d8dff', 4); strip(10, .8, 0, -8, 6, '#a47bff', 2);
    const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(E, .015).texture; S.environmentIntensity = .75; pm.dispose(); }
  const key = new THREE.DirectionalLight('#ece6ff', .55); key.position.set(-4, 5, 6); S.add(key);
  const roam = new THREE.PointLight('#a98bff', 2.2, 12, 1.5); S.add(roam);
  const spark = new THREE.PointLight('#ffffff', 0, 9, 1.4); S.add(spark);

  /* společné hodnoty pro shadery */
  const SU = { uRes: { value: new THREE.Vector2(1, 1) }, uHor: { value: .2 }, uDrop: { value: .1 }, uSt: { value: 0 }, uSk: { value: 0 },
    uCA: { value: col[0] }, uCB: { value: col[1] }, uCC: { value: col[2] }, uCD: { value: col[3] } };

  /* pozadí přes celé plátno (neprůhledné, aby bylo vidět i skrz sklo předmětů) */
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: SU,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: `${SKY}
      float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){ vec3 c = sky(gl_FragCoord.xy / uRes); gl_FragColor = vec4(c + (hs(gl_FragCoord.xy) - .5) * .0009, 0.); }` }));
  bg.frustumCulled = false; bg.renderOrder = -10; S.add(bg);

  /* vykreslení: vyhlazené hrany (MSAA) + jemná záře jen tam, kde to materiál dovolí alfou */
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(R, rt); composer.setPixelRatio(1);
  composer.addPass(new RenderPass(S, C));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .2, .22, .82); composer.addPass(bloom);
  { const m = bloom.materialHighPassFilter, a = 'gl_FragColor = mix( outputColor, texel, alpha );';
    if (m.fragmentShader.includes(a)) { m.fragmentShader = m.fragmentShader.replace(a, 'gl_FragColor = mix( outputColor, vec4( min( texel.rgb, vec3( 1.15 ) ), 1. ), alpha * clamp( texel.a, 0., 1. ) );'); m.needsUpdate = true; } }
  const out = new OutputPass(); out.material.fragmentShader = out.material.fragmentShader.replace(/\}\s*$/, 'gl_FragColor.a = 1.;\n}'); composer.addPass(out);

  /* ---------- panely: skleněná deska se svítícím okrajem v barvě divize ---------- */
  const P = DIV.map((d, i) => {
    const U = { ...SU, uHalf: { value: new THREE.Vector2(1, 1) }, uRad: { value: .1 }, uPx: { value: .01 }, uCol: { value: col[i] }, uFlash: { value: 0 }, uHot: { value: 0 }, uSheen: { value: 5 } };
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `${SKY} uniform vec2 uHalf; uniform float uRad, uPx, uFlash, uHot, uSheen; uniform vec3 uCol; varying vec2 vP;
        void main(){
          vec2 d2 = abs(vP) - uHalf + uRad; float sd = length(max(d2, 0.)) + min(max(d2.x, d2.y), 0.) - uRad;     // vzdálenost od okraje (uvnitř záporná)
          float v = vP.y / uHalf.y * .5 + .5;                                                                    // 0 dole, 1 nahoře
          vec3 sk = sky(gl_FragCoord.xy / uRes); float lum = dot(sk, vec3(.2126, .7152, .0722));
          sk *= min(1., mix(.05, .0045, smoothstep(.04, .5, v)) / (lum + 1e-5));                                 // sklo: nahoře (pod textem) tmavé, dole prosvítá obzor
          vec3 c = vec3(.0034, .0036, .0098) + uCol * .0035 + sk;
          c += uCol * (.032 + .03 * uHot) * exp(-v * 4.5);                                                       // barevná záře pod 3D předmětem
          float rim = 1. - smoothstep(0., 1.5 * uPx, abs(sd + 1.3 * uPx)), I = .5 + 1.1 * uFlash + .5 * uHot;
          c += mix(uCol, vec3(1.), .3) * rim * I + uCol * exp(sd / (7. * uPx)) * (.03 + .3 * uFlash + .08 * uHot);
          float sx = (vP.x / uHalf.x * .5 + .5) * .6 + (1. - v) * .55 - uSheen;
          c += mix(vec3(1.), uCol, .5) * (exp(-sx * sx * 90.) * .035 + exp(-sx * sx * 1500.) * .1);
          gl_FragColor = vec4(c, rim * I * .4); }` }));
    const g = new THREE.Group(); g.add(mesh); g.visible = false; S.add(g);
    const og = new THREE.Group(), inner = new THREE.Group(); og.add(inner); og.visible = false; S.add(og);   // 3D předmět (z modelu)
    return { g, mesh, U, og, inner, piv: null, target: new THREE.Vector3(), obj: new THREE.Vector3(), flash: 0, sheen: -1, hot: 0, spin: -1, landed: false, rnd: [Math.random(), Math.random(), Math.random()] };
  });

  /* ---------- kostka ze čtyř dílů (díl = divize) ---------- */
  const cube = new THREE.Group(); S.add(cube); cube.visible = false;
  const PIECE = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => {
    const g = new THREE.Group(), a = col[i];
    const glass = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#ffffff').lerp(a, .4), roughness: .07, metalness: 0, transmission: .9, ior: 1.48, thickness: .5,
      attenuationColor: a.clone(), attenuationDistance: .5, emissive: a.clone(), emissiveIntensity: .24 });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(.5, 1.04, .5), glass));
    const em = new THREE.MeshStandardMaterial({ color: a.clone().multiplyScalar(.9), emissive: a.clone(), emissiveIntensity: 1.1, metalness: .2, roughness: .25 }), t = .016;
    [[.5, t, t], [t, 1.04, t], [t, t, .5]].forEach((s, ax) => { for (let u = -1; u <= 1; u += 2) for (let v = -1; v <= 1; v += 2) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(...s), em), h = [.25, .52, .25];
      e.position.set(ax === 0 ? 0 : u * h[0], ax === 1 ? 0 : (ax === 0 ? u : v) * h[1], ax === 2 ? 0 : v * h[2]); g.add(e); } });
    cube.add(g);
    return { g, em, glass, dir: new THREE.Vector3(sx, 0, sz).normalize(), home: new THREE.Vector3(sx * .27, 0, sz * .27), out: 0 };
  });

  /* ---------- částice ---------- */
  const PU = { uT: { value: 0 }, uTime: { value: 0 }, uDpr: { value: DPR }, uDist: { value: 10 }, uStep: { value: .01 }, uInvW: { value: 1 }, uCube: { value: new THREE.Vector3() }, uCubeR: { value: .2 }, uPxU: { value: 100 },
    uL: { value: new THREE.Vector4(...LAUNCH) }, uHot: { value: new THREE.Vector4() }, uRw: { value: new THREE.Vector4(2, 2, 2, 2) }, uMouse: { value: new THREE.Vector3(0, 0, 0) },
    uCA: SU.uCA, uCB: SU.uCB, uCC: SU.uCC, uCD: SU.uCD };
  const pts = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: PU, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `attribute vec3 aA, aB; attribute vec4 aM; attribute float aX;      // aM: druh (0 nápis, 1 pomlčka, 2 název divize, 3 prach), skupina, náhoda, náhoda
      uniform float uT, uTime, uDpr, uDist, uStep, uInvW, uCubeR, uPxU; uniform vec3 uCube, uMouse, uCA, uCB, uCC, uCD; uniform vec4 uL, uHot, uRw; varying vec4 vC;
      float eio(float x){ x = clamp(x, 0., 1.); return x * x * x * (x * (6. * x - 15.) + 10.); }
      float eo(float x){ x = clamp(x, 0., 1.); return 1. - pow(1. - x, 3.); }
      float pick(vec4 v, float g){ return g < .5 ? v.x : g < 1.5 ? v.y : g < 2.5 ? v.z : v.w; }
      vec3 ramp(float x){ x = clamp(x, 0., 1.) * 3.; return x < 1. ? mix(uCA, uCB, x) : x < 2. ? mix(uCB, uCC, x - 1.) : mix(uCC, uCD, x - 2.); }
      void main(){
        float kind = aM.x, g = aM.y, r1 = aM.z, r2 = aM.w, xn = aA.x * uInvW + .5;
        float e1 = eo((uT - (.15 + .8 * xn + .3 * r1)) / .95);                              // prach -> velký nápis, píše se zleva doprava
        vec3 p = mix(position + vec3(sin(uTime * .5 + r1 * 40.), cos(uTime * .4 + r2 * 40.), 0.) * .22, aA, e1);
        float al = mix(.3 * smoothstep(0., .5, uT), kind > 1.5 ? .55 : 1., e1), sz = uStep * mix(2.3, 2.9, r2), settle = 0.;
        vec3 inCube = uCube + normalize(vec3(r1 - .5, r2 - .5, fract(r1 * 7.3) - .5) + 1e-4) * uCubeR * (.3 + .7 * fract(r2 * 5.7));
        vec3 tint = ramp(xn);
        if (kind < .5) {                                                                   // nápis: zmenší se a vyjede nahoru
          float e2 = eio((uT - ${T_MORPH} - .05 * r1) / 1.05); p = mix(p, aB, e2);        // celý nápis se zmenšuje naráz, zůstává čitelný
          sz = mix(sz, uStep * 1.75, e2); settle = e2; tint = mix(tint, ramp(aB.x * uInvW + .5), e2);
        } else if (kind < 1.5) {                                                           // pomlčka: stáhne se do kostky
          float e2 = eio((uT - ${T_MORPH} - .15 * r1) / .8); p = mix(p, inCube, e2); al *= 1. - smoothstep(${T_CUBE - .25}, ${T_CUBE + .15}, uT);
        } else {
          float e2 = eio((uT - ${T_MORPH + .05} - .4 * r1) / .9), an = r1 * 6.2832 + e2 * 3.5;   // ostatní: spirálou do kostky
          p = mix(p, inCube, e2) + vec3(cos(an), sin(an), 0.) * sin(e2 * 3.1416) * (.15 + .45 * r2);
          float inside = smoothstep(.75, 1., e2);
          if (kind < 2.5) {                                                                // název divize: z kostky nad svůj panel, píše se zleva doprava
            float e3 = eio((uT - pick(uL, g) - .2 - .55 * aX - .15 * r2) / .95); vec2 n = normalize(aB.xy - uCube.xy + 1e-4);
            p = mix(p, aB, e3) + vec3(-n.y, n.x, 0.) * sin(e3 * 3.1416) * (r1 - .5) * .9;
            al = mix(al * (1. - .9 * inside), 1., smoothstep(.1, .7, e3)); sz = mix(sz, uStep * 1.75, e3); settle = e3;
            tint = ramp(g / 3.);
            float rw = pick(uRw, g), w = clamp(rw * 1.7 - aX * .7, 0., 1.), k = sin(w * 3.1416);   // přepsání názvu, když je divize na řadě
            p.xy += vec2(cos(r1 * 6.2832), sin(r1 * 6.2832)) * k * uStep * (2.5 + 6. * r2); al *= 1. - .3 * k; al *= 1. + .25 * pick(uHot, g);
          } else {                                                                         // prach: z kostky se rozletí do prostoru
            float e3 = eo((uT - ${T_FIRST} - 1.2 * r1) / 1.7); p = mix(p, aB + vec3(sin(uTime * .21 + r1 * 30.), cos(uTime * .17 + r2 * 30.), 0.) * .12, e3);
            al = mix(al * (1. - .9 * inside), step(.74, r2) * (1. - g) * (.07 + .22 * fract(r1 * 9.1)), e3); sz = mix(sz, uStep * (1.1 + 1.3 * fract(r2 * 3.3)), e3);
          }
        }
        if (settle > 0.) {                                                                 // usazené písmo: jemné chvění, jiskření, uhýbá před myší
          p.xy += uStep * .32 * settle * vec2(sin(uTime * 1.7 + r1 * 50.), cos(uTime * 1.3 + r2 * 50.));
          al *= mix(1., .8 + .2 * sin(uTime * (1. + r1 * 2.) + r2 * 30.), settle);
          vec2 dm = p.xy - uMouse.xy; float f = exp(-dot(dm, dm) / (uStep * uStep * 500.)) * uMouse.z * settle;
          p.xy += normalize(dm + 1e-5) * f * uStep * 5.;
        }
        vC = vec4(mix(vec3(1.), tint, kind > 2.5 ? .7 : .26), al);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = max(1., sz * uDpr * uDist / -mv.z * uPxU);
      }`,
    fragmentShader: 'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float k=smoothstep(1.,.3,d)*vC.a;gl_FragColor=vec4(vC.rgb*k,k*.1);}' }));
  pts.frustumCulled = false; pts.renderOrder = 10; S.add(pts);

  /* body písma: text se vykreslí na pomocné 2D plátno a z něj se vyberou body v pravidelných rozestupech (s malým rozhozením) */
  const sample = (str, fpx, step, weight = 600, ls = -.03) => {
    const k = 2, pad = 6, cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
    const font = `${weight} ${fpx * k}px Inter, Arial, sans-serif`, set = () => { g.font = font; if ('letterSpacing' in g) g.letterSpacing = (ls * fpx * k) + 'px'; };
    set(); const tw = g.measureText(str).width / k, w = Math.ceil((tw + pad * 2) * k), h = Math.ceil((fpx * 1.5 + pad * 2) * k); cv.width = w; cv.height = h;
    set(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(str, w / 2, h / 2);
    const d = g.getImageData(0, 0, w, h).data, o = [];
    for (let y = step / 2; y < h / k; y += step) for (let x = step / 2; x < w / k; x += step) {
      const jx = x + (Math.random() - .5) * step * .5, jy = y + (Math.random() - .5) * step * .5, ix = Math.min(w - 1, Math.max(0, jx * k | 0)), iy = Math.min(h - 1, Math.max(0, jy * k | 0));
      if (d[(iy * w + ix) * 4 + 3] > 110) o.push(jx - w / k / 2, jy - h / k / 2); }
    return { o, w: tw };
  };

  /* ---------- rozložení podle HTML ---------- */
  let W = 0, H = 0, K = 100, dist = 10, L = null, built = false;
  const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return new THREE.ShapeGeometry(s, 14); };
  const measure = () => {
    const cr = card.getBoundingClientRect(); W = card.offsetWidth; H = card.offsetHeight; if (!W || !H || !cr.width) return false;
    const sc = cr.width / W, box = el => { const r = el.getBoundingClientRect(); return { x: (r.left - cr.left) / sc, y: (r.top - cr.top) / sc, w: r.width / sc, h: r.height / sc }; };
    const fs = el => parseFloat(getComputedStyle(el).fontSize);
    L = { w: elW.map(box), fw: fs(elW[0]), cube: box(elCube), name: elName.map(box), fn: fs(elName[0]), p: elP.map(box), obj: elObj.map(box), top: cr.top + scrollY, rad: parseFloat(getComputedStyle(elP[0]).borderRadius) || 20 };
    K = L.p[0].w * .6; dist = H / K / 2 / Math.tan(THREE.MathUtils.degToRad(C.fov / 2));
    C.aspect = W / H; C.position.set(0, 0, dist); C.near = dist * .05; C.far = dist * 4; C.lookAt(0, 0, 0); C.updateProjectionMatrix();
    R.setPixelRatio(DPR); R.setSize(W, H, false);
    const b = R.getDrawingBufferSize(new THREE.Vector2()); composer.setSize(b.x, b.y); bloom.resolution.set(b.x, b.y); SU.uRes.value.copy(b);
    const wx = x => (x - W / 2) / K, wy = y => (H / 2 - y) / K;
    P.forEach((p, i) => { const r = L.p[i], o = L.obj[i];
      p.mesh.geometry.dispose(); p.mesh.geometry = rr(r.w / K, r.h / K, Math.min(L.rad, r.w / 2) / K);
      p.U.uHalf.value.set(r.w / K / 2, r.h / K / 2); p.U.uRad.value = Math.min(L.rad, r.w / 2) / K; p.U.uPx.value = 1 / K;
      p.target.set(wx(r.x + r.w / 2), wy(r.y + r.h / 2), 0); p.obj.set(wx(o.x + o.w * .56), wy(o.y + o.h * .5), .3); });
    const cb = L.cube; cube.position.set(wx(cb.x + cb.w / 2), wy(cb.y + cb.h / 2), .2); cube.userData.s = cb.w * .6 / K / 1.04;
    const gb = Math.max(...L.p.map(r => r.y + r.h)), ph = L.p[0].h;
    SU.uHor.value = 1 - (gb - ph * .3) / H; SU.uDrop.value = Math.min(.1 * W, 120) / H;
    PU.uDist.value = dist; PU.uDpr.value = DPR; PU.uInvW.value = K / W; PU.uCube.value.set(cube.position.x, cube.position.y, 0); PU.uCubeR.value = cb.w * .2 / K; PU.uPxU.value = K;
    return true;
  };
  const build = () => {
    const wx = x => (x - W / 2) / K, wy = y => (H / 2 - y) / K, phone = W < 700;
    const st = phone ? .82 : 1.12; PU.uStep.value = st / K;
    const fw = L.fw, s1 = sample('CLARIX', fw, st), s2 = sample('Division', fw, st), nm = elName.map(e => sample(e.textContent.trim(), L.fn, st, 600, -.02));
    /* velký nápis: na šířku jeden řádek, na telefonu dva */
    const gap = .28 * fw, dw = .6 * fw, vis = Math.min(H, Math.max(300, innerHeight - (L.top - scrollY))), yc = Math.min(H * .5, vis * .46);
    let s, A1, A2, AD;
    if (!phone) { const tot = s1.w + gap + dw + gap + s2.w; s = Math.min(Math.min(.8 * W, 1180) / tot, 172 / fw); const x0 = W / 2 - tot * s / 2;
      A1 = [x0 + s1.w * s / 2, yc]; AD = [x0 + (s1.w + gap + dw / 2) * s, yc]; A2 = [x0 + (s1.w + gap + dw + gap + s2.w / 2) * s, yc]; }
    else { const t2 = dw + gap + s2.w; s = .86 * W / Math.max(s1.w, t2); const dy = .62 * fw * s;
      A1 = [W / 2, yc - dy]; AD = [W / 2 - t2 * s / 2 + dw * s / 2, yc + dy]; A2 = [W / 2 + t2 * s / 2 - s2.w * s / 2, yc + dy]; }
    const big = [sample('CLARIX', fw * s, Math.max(1.3, fw * s / 90)), sample('Division', fw * s, Math.max(1.3, fw * s / 90))], pool = [];
    big.forEach((b, j) => { const c = j ? A2 : A1; for (let i = 0; i < b.o.length; i += 2) pool.push([c[0] + b.o[i], c[1] + b.o[i + 1]]); });
    pool.sort((a, b) => a[0] - b[0]);
    const nText = (s1.o.length + s2.o.length + nm.reduce((a, n) => a + n.o.length, 0)) / 2, nDash = phone ? 260 : 520, nFill = Math.round(Math.min(phone ? 7000 : 15000, Math.max(3500, nText * .9)));
    const N = nText + nDash + nFill, P0 = new Float32Array(N * 3), aA = new Float32Array(N * 3), aB = new Float32Array(N * 3), aM = new Float32Array(N * 4), aX = new Float32Array(N);
    let n = 0; const rnd = Math.random;
    const put = (ax, ay, bx, by, bz, kind, g, x) => { const o = n * 3;
      P0[o] = (rnd() - .5) * W / K * 1.25; P0[o + 1] = (rnd() - .5) * H / K * 1.25; P0[o + 2] = (rnd() - .5) * 3;
      aA[o] = wx(ax); aA[o + 1] = wy(ay); aA[o + 2] = 0; aB[o] = bx; aB[o + 1] = by; aB[o + 2] = bz;
      aM[n * 4] = kind; aM[n * 4 + 1] = g; aM[n * 4 + 2] = rnd(); aM[n * 4 + 3] = rnd(); aX[n] = x; n++; };
    [[s1, L.w[0], A1], [s2, L.w[1], A2]].forEach(([sm, r, A]) => { const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      for (let i = 0; i < sm.o.length; i += 2) put(A[0] + sm.o[i] * s, A[1] + sm.o[i + 1] * s, wx(cx + sm.o[i]), wy(cy + sm.o[i + 1]), 0, 0, 0, 0); });
    for (let i = 0; i < nDash; i++) put(AD[0] + (rnd() - .5) * dw * s, AD[1] + (rnd() - .5) * .085 * fw * s, 0, 0, 0, 1, 0, 0);
    nm.forEach((sm, g) => { const r = L.name[g], cx = r.x + r.w / 2, cy = r.y + L.fn / 2, q0 = pool.length * g / 4, ql = pool.length / 4;
      for (let i = 0; i < sm.o.length; i += 2) { const a = pool[Math.min(pool.length - 1, q0 + rnd() * ql | 0)]; put(a[0], a[1], wx(cx + sm.o[i]), wy(cy + sm.o[i + 1]), 0, 2, g, sm.o[i] / sm.w + .5); } });
    const gx0 = Math.min(...L.p.map(r => r.x)) - 6, gx1 = Math.max(...L.p.map(r => r.x + r.w)) + 6, gy0 = Math.min(...L.name.map(r => r.y)) - 8, gy1 = Math.max(...L.p.map(r => r.y + r.h)) + 6;
    const free = (x, y) => !(y > gy0 && y < gy1 && x > gx0 && x < gx1 && L.p.some(r => x > r.x - 6 && x < r.x + r.w + 6));     // prach nesmí přes panely a jejich názvy
    for (let i = 0; i < nFill; i++) { const a = pool[rnd() * pool.length | 0]; let x = 0, y = 0, k = 0; do { x = (rnd() * 1.06 - .03) * W; y = (rnd() * 1.06 - .03) * H; } while (!free(x, y) && ++k < 12);
      put(a[0], a[1], wx(x), wy(y), k < 12 ? -1.2 + rnd() * 1.2 : 0, 3, k < 12 ? 0 : 1, 0); }
    const G = pts.geometry; G.dispose(); const g2 = pts.geometry = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.BufferAttribute(P0, 3)); g2.setAttribute('aA', new THREE.BufferAttribute(aA, 3)); g2.setAttribute('aB', new THREE.BufferAttribute(aB, 3));
    g2.setAttribute('aM', new THREE.BufferAttribute(aM, 4)); g2.setAttribute('aX', new THREE.BufferAttribute(aX, 1));
    built = true;
  };

  /* ---------- 3D předměty z modelu ---------- */
  let mixer = null;
  new GLTFLoader().load(GLB, g => {
    const root = g.scene, stage = new THREE.Group(), cache = new Map();
    const tint = (m, a, i) => { const k = i + m.uuid; if (cache.has(k)) return cache.get(k); const c = m.clone();
      if (/luminous edge/.test(c.name)) { c.color.copy(a).multiplyScalar(.9); c.emissive.copy(a).multiplyScalar(.8); c.emissiveIntensity = 1.25; }
      else { const em = Math.max(c.emissive.r, c.emissive.g, c.emissive.b); c.color.set('#ffffff').lerp(a, .3); c.emissive.copy(a).multiplyScalar(em * .8); if (c.attenuationColor) c.attenuationColor.copy(a); }
      cache.set(k, c); return c; };
    DIV.forEach((d, i) => { const node = root.getObjectByName(d.node), piv = node && node.getObjectByName(d.piv), p = P[i]; if (!piv) return;
      node.children.slice().forEach(ch => { if (ch !== piv) node.remove(ch); });                     // z původní karty zůstane jen pohyblivý předmět
      piv.traverse(o => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(m => tint(m, col[i], i)) : tint(o.material, col[i], i); });
      p.inner.position.copy(node.position).add(piv.position).multiplyScalar(-1); p.inner.add(node); p.piv = piv;
      p.og.position.set(0, 0, 0); p.og.rotation.set(0, 0, 0); p.og.scale.setScalar(1); p.og.updateMatrixWorld(true);        // změřit v klidu a vystředit do místa v panelu
      const b = new THREE.Box3().setFromObject(p.og), c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
      p.inner.position.x -= c.x; p.inner.position.y -= c.y; p.fit = Math.min(1.2, 1.12 / sz.x, .76 / sz.y); });
    mixer = new THREE.AnimationMixer(S);
    g.animations.forEach(a => { if (DIV.some(d => d.clip === a.name)) mixer.clipAction(a).play(); });
    if (still || FIX !== null) draw();
  }, undefined, e => console.warn('Úvod 2: model se nenačetl', e));

  /* ---------- děj ---------- */
  let T = 0, time = 0, speed = 1, hover = -1, feat = -1, cyc = 0, mx = 0, my = 0, mAct = 0, mx0 = 0, my0 = 0, running = false, lastT = 0, ready = false;
  const ease = p => 1 - Math.pow(1 - p, 4), back = p => { const c = 1.15, q2 = p - 1; return 1 + (c + 1) * q2 * q2 * q2 + c * q2 * q2; }, cl = x => Math.min(1, Math.max(0, x));
  const tmp = new THREE.Vector3(), mw = new THREE.Vector3();
  const html = () => { card.classList.toggle('is-lead', T >= T_LEAD); elCol.forEach((c, i) => c.classList.toggle('is-on', T >= LAUNCH[i] + FLY - .1)); };
  const update = dt => {
    if (FIX !== null) T = FIX; else if (still) T = T_END + 1; else T += dt * speed;
    if (!still) time += dt; if (T > T_END) speed = 1;
    SU.uSt.value = time; SU.uSk.value = cl(T / 1.6); PU.uT.value = T; PU.uTime.value = time;
    mx0 += (mx - mx0) * Math.min(1, dt * 3); my0 += (my - my0) * Math.min(1, dt * 3);
    mw.set(mx * W / 2 / K, my * H / 2 / K, 0); PU.uMouse.value.set(mw.x, mw.y, mAct); roam.position.set(mx0 * W / 2 / K, my0 * H / 2 / K, 3.2);
    /* která divize je na řadě */
    if (T > T_END && !still) { if (hover >= 0) { if (feat !== hover) { feat = hover; kick(feat); } cyc = 0; } else { cyc += dt; if (feat < 0 || cyc > 3.8) { feat = (feat + 1) % 4; cyc = 0; kick(feat); } } }
    else if (still) feat = hover;
    const on = i => (hover === i || (hover < 0 && feat === i && cyc < 2.7 && T > T_END)) ? 1 : 0;
    /* kostka */
    const ca = cl((T - (T_MORPH + .15)) / (T_CUBE - T_MORPH - .15)), ce = ease(ca), s = cube.userData.s || .3;
    cube.visible = T > T_MORPH + .15; cube.scale.setScalar(s * (.6 + .4 * back(ca)));
    cube.rotation.set(.5 + my0 * -.12, time * .32 + .75 + (1 - ce) * -4 + mx0 * .3, 0);
    PIECE.forEach((pc, i) => { const p = P[i], lp = cl((T - LAUNCH[i] + .25) / 1.1), pop = Math.sin(lp * Math.PI) * .55;
      pc.out += (on(i) * .3 - pc.out) * Math.min(1, dt * 5); if (still) pc.out = on(i) * .3;
      const far = (1 - ce) * 5.5, o = pop + pc.out;
      pc.g.position.copy(pc.home).addScaledVector(pc.dir, far + o).setY((1 - ce) * (i % 2 ? 2.4 : -2.4));
      pc.g.rotation.set((1 - ce) * 2 * (i < 2 ? 1 : -1), (1 - ce) * 3, 0);
      pc.em.emissiveIntensity = 1.05 + 1.2 * pop + 2 * pc.out + 2.5 * Math.max(0, 1 - Math.abs(T - T_CUBE) * 3); pc.glass.emissiveIntensity = .24 + .35 * pop + .6 * pc.out; });
    spark.position.copy(cube.position).setZ(1.6); spark.intensity = 26 * Math.max(0, 1 - Math.abs(T - T_CUBE) * 2.6);
    /* panely a předměty */
    P.forEach((p, i) => { const pr = cl((T - LAUNCH[i]) / FLY), e = ease(pr), b = back(pr), r = p.rnd;
      p.g.visible = T > LAUNCH[i];
      p.g.position.lerpVectors(cube.position, p.target, e); p.g.position.z = Math.sin(pr * Math.PI) * 1.1;
      p.g.rotation.set((1 - b) * (1 + r[0] * .5), (1 - b) * (i < 2 ? -1.5 : 1.5), (1 - b) * (r[1] - .5) * .8); p.g.scale.setScalar(.04 + .96 * e);
      const land = pr > .86; if (land && !p.landed) { p.flash = 1; p.sheen = 0; } p.landed = land; if (still) { p.flash = 0; p.sheen = -1; }
      p.flash = Math.max(0, p.flash - dt * 1.5); if (p.sheen >= 0) { p.sheen += dt / 1.1; if (p.sheen >= 1) p.sheen = -1; }
      p.hot += (on(i) - p.hot) * Math.min(1, dt * 5); if (still) p.hot = on(i);
      p.U.uFlash.value = p.flash * p.flash; p.U.uHot.value = p.hot; p.U.uSheen.value = p.sheen < 0 ? 5 : -.35 + p.sheen * 2.1;
      const oa = cl((T - LAUNCH[i] - FLY + .15) / .75), fe = p.hot * p.hot * (3 - 2 * p.hot);
      p.og.visible = oa > 0 && !!p.piv; p.og.position.copy(p.obj); p.og.scale.setScalar((p.fit || 1) * Math.max(.001, back(oa)) * (1 + fe * .1));
      p.og.rotation.set(-my0 * .14, mx0 * .22 + (1 - ease(oa)) * -2.2, 0);
      if (p.spin >= 0) { p.spin += dt / 1.7; if (p.spin >= 1) p.spin = -1; }
      if (p.piv && p.spin > 0) { const sp = p.spin, se = sp < .5 ? 4 * sp * sp * sp : 1 - Math.pow(-2 * sp + 2, 3) / 2; p.piv.rotateY(se * Math.PI * 2); } });
    PU.uHot.value.set(P[0].hot, P[1].hot, P[2].hot, P[3].hot);
    const rw = PU.uRw.value; ['x', 'y', 'z', 'w'].forEach(k => { rw[k] = Math.min(2, rw[k] + dt / 1.3); });
    html();
  };
  const kick = i => { const p = P[i]; if (!p) return; p.spin = 0; p.sheen = 0; PU.uRw.value.setComponent(i, 0); };
  const draw = () => { if (!built) return; if (mixer) mixer.update(still || FIX !== null ? 0 : frameDt); update(still || FIX !== null ? 0 : frameDt); R.setRenderTarget(null); composer.render(frameDt); };
  let frameDt = 0, ema = 16, acc = 0, born = 0;
  const loop = now => { if (!running) return; requestAnimationFrame(loop);
    const raw = (now - lastT) / 1000; frameDt = Math.min(.05, Math.max(0, raw)); lastT = now; if (!ready) return; draw();
    /* pomalý stroj: o stupeň nižší rozlišení (na jemných displejích nikdy pod 1,5×, ať písmo z částic zůstane ostré) */
    born += raw; if (raw < .25 && born > 4) { ema += (raw * 1000 - ema) * .1; acc += raw; if (acc > 1) { acc = 0; if (ema > 30 && DPR > FLOOR + .01) { DPR = Math.max(FLOOR, DPR - .25); ema = 17; measure(); } } } };
  const run = on => { if (still || FIX !== null) { if (ready) draw(); return; } if (on && !running) { running = true; lastT = performance.now(); requestAnimationFrame(loop); } else if (!on) running = false; };

  /* ---------- ovládání ---------- */
  elCol.forEach((c, i) => { c.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') { hover = i; if (still) draw(); } }); c.addEventListener('pointerleave', () => { hover = -1; if (still) draw(); });
    c.addEventListener('focusin', () => { hover = i; if (still) draw(); }); c.addEventListener('focusout', () => { hover = -1; if (still) draw(); }); });
  addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width * 2 - 1; my = 1 - (e.clientY - r.top) / r.height * 2; mAct = Math.abs(mx) <= 1 && Math.abs(my) <= 1 && e.pointerType !== 'touch' ? 1 : 0; if (!mAct) { mx = 0; my = 0; } }, { passive: true });
  card.addEventListener('pointerdown', e => { if (T < T_END && !e.target.closest('.u2__cube')) speed = 5; });
  elCube.addEventListener('click', () => { if (still || FIX !== null) return; T = 0; speed = 1; feat = -1; cyc = 0; P.forEach(p => { p.landed = false; p.flash = 0; p.hot = 0; }); html(); });

  let rz = 0; const relayout = () => { if (!measure()) return; build(); if (still || FIX !== null) draw(); };
  const later = () => { clearTimeout(rz); rz = setTimeout(relayout, 120); };
  new ResizeObserver(later).observe(card); new ResizeObserver(later).observe($('.u2__top'));
  new MutationObserver(later).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  new IntersectionObserver(([e]) => run(e.isIntersecting)).observe(card);

  const late = card.classList.contains('is-plain');                       // 3D dorazilo pozdě: už je vidět obyčejná podoba, jen ji vyměníme bez děje
  const go = () => { if (!measure()) { requestAnimationFrame(go); return; } build(); if (late) T = T_END + 1;
    card.classList.remove('is-plain'); card.classList.add('is-gl'); if (still) card.classList.add('is-still'); ready = true; lastT = performance.now(); if (still || FIX !== null) draw(); };
  const fonts = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('600 60px Inter', 'CLARIX Division'), document.fonts.ready]) : Promise.resolve();
  Promise.race([fonts, new Promise(r => setTimeout(r, 2500))]).then(go, go);
  if (q.has('u2dbg')) canvas._u2 = { seek: t => { T = t; }, draw, get T() { return T; }, get n() { return pts.geometry.attributes.position ? pts.geometry.attributes.position.count : 0; }, get dpr() { return DPR; } };
}

const card = document.getElementById('u2'), canvas = document.getElementById('u2gl');
if (card && canvas) { try { start(card, canvas); } catch (e) { console.warn('Úvod 2: 3D nejde spustit', e); card.classList.add('is-plain'); } }
