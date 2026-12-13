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

export function createPanely(R, opt = {}) {
  const url = opt.url || 'img/3d/clarix-panely.glb?v=1', card = opt.card || null;
  const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(28, 1, .1, 120);
  S.background = new THREE.Color('#03040a');
  // odrazy: tmavé studio s pár světelnými pásy – sklo zůstane čiré a kontrastní (světlá místnost ho dělala mléčným)
  { const E = new THREE.Scene(); E.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: '#010207', side: THREE.BackSide })));
    const strip = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); E.add(m); };
    strip(8, 1.6, -5, 9, 4, '#dbe6ff', 2.2); strip(1.2, 11, 10, 1, 1, '#8fb6ff', 4); strip(1.2, 11, -10, 0, -3, '#3d7dff', 4); strip(10, .8, 0, -8, 6, '#5b9bff', 2);
    const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(E, .015).texture; S.environmentIntensity = .75; pm.dispose(); }

  /* pozadí: hluboká modrá záře + jemný prach */
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(80, 50), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 0 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t,k;varying vec2 v;void main(){vec2 p=(v-.5)*vec2(1.6,1.);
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

  const pivot = new THREE.Group(); S.add(pivot);
  /* datové komety: hlava + ocas z bodů, běží po úsečkách v mezerách mezi panely a po obvodu */
  const NC = 18, TL = 22, cPos = new Float32Array(NC * TL * 3), cA = new Float32Array(NC * TL), cS = new Float32Array(NC * TL);
  const cG = new THREE.BufferGeometry(); cG.setAttribute('position', new THREE.BufferAttribute(cPos, 3)); cG.setAttribute('a', new THREE.BufferAttribute(cA, 1)); cG.setAttribute('s', new THREE.BufferAttribute(cS, 1));
  const comets = new THREE.Points(cG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 } },
    vertexShader: 'attribute float a,s;uniform float px;varying float va;void main(){va=a;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=s*px/-mv.z;gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'varying float va;void main(){float d=length(gl_PointCoord-.5)*2.;float k=exp(-d*d*4.);gl_FragColor=vec4(mix(vec3(.3,.55,1.),vec3(.9,.96,1.),va*va)*k*va*1.7,1.);}' }));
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
  let mixer = null, ready = false, P = [], introT = -1;
  new GLTFLoader().load(url, g => {
    const root = g.scene; S.add(root);
    const aniso = R.capabilities.getMaxAnisotropy();
    P = ORDER.map(name => {
      const node = root.getObjectByName(name); if (!node) return null;
      const w = new THREE.Group(); pivot.add(w); w.add(node);
      const t0 = node.position.clone(), flashMats = [], hitMeshes = [];
      const U = { uDim: { value: 1 }, uSheen: { value: 5 } };
      const piv = node.getObjectByName(name === 'CLARIX_HERO' ? 'Hero_Crystal_Pivot' : name.replace('CLARIX_', '').replace(/^(.)(.*)$/, (m, a, b) => a + b.toLowerCase()) + '_' + ({ CLARIX_SYSTEMS: 'Stack', CLARIX_GROWTH: 'Chart', CLARIX_DIGITAL: 'Browser', CLARIX_PRODUCTS: 'Stack' })[name] + '_Pivot');
      const box = new THREE.Box3();
      node.traverse(o => { if (!o.isMesh) return;
        if (/Panel_Shell/.test(o.name) || /Panel_Shell/.test(o.parent && o.parent.name)) { hitMeshes.push(o); box.expandByObject(o); }
        o.material = (Array.isArray(o.material) ? o.material : [o.material]).map(m => {
          if (/high resolution face/.test(m.name)) { m.toneMapped = false; if (m.map) { m.map.anisotropy = aniso; m.map.needsUpdate = true; }
            m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
              sh.fragmentShader = 'uniform float uDim, uSheen;\n' + sh.fragmentShader.replace('#include <map_fragment>', `diffuseColor *= texture2D(map, vMapUv, -.6);   // ostřejší písmo
                float sx = vMapUv.x * .8 + (1. - vMapUv.y) * .55, sd = sx - uSheen;
                diffuseColor.rgb = diffuseColor.rgb * uDim + vec3(.7, .82, 1.) * (exp(-sd * sd * 90.) * .07 + exp(-sd * sd * 1500.) * .22);`)
                .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.;'); };
            m.needsUpdate = true; return m; }
          if (/optical rim|luminous edge/i.test(m.name)) { const c = m.clone(); c.userData.e0 = c.emissiveIntensity; flashMats.push(c); return c; }
          return m; });
        if (o.material.length === 1) o.material = o.material[0]; });
      const sz = box.getSize(new THREE.Vector3());
      return { name, node, w, t0, sz, flashMats, hitMeshes, U, piv, link: LINKS[name], lift: 0, flash: 0, landed: false, feat: 0, spin: -1, sheen: -1,
        from: null, rnd: [Math.random(), Math.random(), Math.random(), Math.random()] };
    }).filter(Boolean);
    root.removeFromParent();
    mixer = new THREE.AnimationMixer(pivot);
    g.animations.forEach(a => mixer.clipAction(a).play());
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
    if (!buf.equals(bufLast)) { bufLast.copy(buf); composer.setSize(buf.x, buf.y); bloom.resolution.set(buf.x, buf.y); }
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
  return { frame, intro, get ready() { return ready; } };
}
