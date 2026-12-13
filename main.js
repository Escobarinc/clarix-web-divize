/* CLARIX — Developer Studio · interactions */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = () => innerWidth < 768;
  const hasGsap = !!window.gsap;

  /* ---------- Buttons: duplicated text for slide-up hover ---------- */
  $$('[data-b]').forEach(b => {
    const t = b.textContent.trim();
    b.innerHTML = `<span class="btn__t"><span>${t}</span><span aria-hidden="true">${t}</span></span>`;
  });

  /* ---------- Split letters ---------- */
  $$('[data-split]').forEach(el => {
    el.innerHTML = [...el.textContent].map(c => `<span class="ch">${c}</span>`).join('');
  });

  /* ---------- Marquee: clone brand track for seamless loop ---------- */
  const track = $('#brandTrack');
  if (track) track.innerHTML += track.innerHTML.replace(/<h4/g, '<h4 aria-hidden="true"');

  const ctaMq = $('#ctaMq');
  if (ctaMq) {
    const unit = '<span>POHNĚTE <b>MYŠÍ</b> —</span><span>CLARIX <b>WE KNOW HOW</b> —</span>';
    ctaMq.innerHTML = unit.repeat(12);
  }

  /* ---------- Mobile menu ---------- */
  const nav = $('#nav'), mm = $('#mmenu');
  $('#burger').addEventListener('click', () => {
    nav.classList.toggle('is-open'); mm.classList.toggle('is-open');
  });
  $$('a', mm).forEach(a => a.addEventListener('click', () => { nav.classList.remove('is-open'); mm.classList.remove('is-open'); }));

  /* ---------- FAQ accordion ---------- */
  $$('.qa').forEach(qa => {
    const a = $('.qa__a', qa);
    $('.qa__q', qa).addEventListener('click', () => {
      const open = !qa.classList.contains('is-open');
      $$('.qa.is-open').forEach(o => { if (o !== qa) { o.classList.remove('is-open'); anim($('.qa__a', o), 0); } });
      qa.classList.toggle('is-open', open);
      anim(a, open ? a.scrollHeight : 0);
    });
  });
  function anim(el, h) {
    if (hasGsap) gsap.to(el, { height: h, duration: .6, ease: 'power3.inOut', onComplete: () => window.ScrollTrigger && ScrollTrigger.refresh() });
    else el.style.height = h + 'px';
  }

  /* ---------- Rotating word ---------- */
  const rot = $$('#rot span');
  let ri = 0;
  if (rot.length && hasGsap) {
    gsap.set(rot, { yPercent: 110 }); gsap.set(rot[0], { yPercent: 0 });
    setInterval(() => {
      const cur = rot[ri]; ri = (ri + 1) % rot.length; const nx = rot[ri];
      gsap.to(cur, { yPercent: -110, duration: .9, ease: 'expo.inOut' });
      gsap.fromTo(nx, { yPercent: 110 }, { yPercent: 0, duration: .9, ease: 'expo.inOut' });
    }, 2600);
  }

  /* ======================================================
     WebGL light shader (hero / side / duo / DNA art)
     ====================================================== */
  const FRAG = `
  precision highp float;
  uniform vec2 r; uniform float t; uniform vec2 m;
  uniform vec3 c1; uniform vec3 c2; uniform vec3 c3; uniform float mode; uniform float seed;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){
    vec2 uv=(gl_FragCoord.xy-.5*r)/r.y;
    uv+=m*.04;
    float T=t+seed*10.;
    vec3 col=vec3(0.);
    if(mode<.5){
      // flowing light ribbons
      for(int i=0;i<7;i++){
        float fi=float(i);
        float x=uv.x;
        float y=sin(x*(1.3+fi*.18)+T*(.28+fi*.04)+fi*1.7+seed)*(.16+fi*.02)
               +sin(x*(2.9+fi*.3)-T*(.21)+fi)*.05
               +x*.32-.06+(fi-3.)*.028;
        float d=abs(uv.y-y);
        float w=.004+.018*fi/6.;
        float g=w/(d+.0035);
        float k=fract(fi*.27+x*.25+T*.02);
        vec3 c=mix(c1,c2,smoothstep(0.,1.,k));
        c=mix(c,c3,smoothstep(-.2,.9,x+.2*sin(T*.3)));
        col+=c*g*.3*smoothstep(1.25,.05,abs(x-.18));
        float dd=uv.y-y; col+=c*.10*exp(-dd*dd*60.)*smoothstep(1.2,.1,abs(x-.18));
      }
      // volumetric haze under ribbons
      vec2 q=uv-vec2(.35+.05*sin(T*.4),-.12);
      col+=mix(c1,c3,.5)*.32*exp(-dot(q,q)*5.);
      col+=c2*.18*exp(-dot(uv-vec2(-.6,.45),uv-vec2(-.6,.45))*3.);
    } else {
      // soft aurora blobs
      for(int i=0;i<5;i++){
        float fi=float(i);
        vec2 p=vec2(sin(T*.23+fi*2.1+seed)*.75,cos(T*.19+fi*1.37+seed)*.45);
        vec3 c=fi<1.?c1:(fi<2.?c2:(fi<3.?c3:(fi<4.?mix(c1,c2,.5):mix(c2,c3,.5))));
        float d=length(uv-p);
        col+=c*.55*exp(-d*d*(3.2+fi*.4));
      }
      col*=1.-.55*smoothstep(.1,.9,abs(uv.y-.1));
    }
    col=1.-exp(-col*1.55);
    col+=(h(gl_FragCoord.xy+fract(t))-.5)*.04;
    gl_FragColor=vec4(col,1.);
  }`;
  const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const PALETTES = {
    hero: { c: ['#0a2cff', '#2f6bff', '#7fd4ff'], mode: 0, seed: 0 },
    side: { c: ['#06103f', '#1d5bff', '#7fd4ff'], mode: 1, seed: 2 },
    duo:  { c: ['#0a2cff', '#2f6bff', '#06103f'], mode: 1, seed: 5 },
    a0:   { c: ['#0a2cff', '#2f6bff', '#bfe4ff'], mode: 0, seed: 3 },
    a1:   { c: ['#06103f', '#2f6bff', '#7fd4ff'], mode: 0, seed: 7 },
    a2:   { c: ['#0a2cff', '#1d5bff', '#7fd4ff'], mode: 1, seed: 9 },
  };
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth - .5; mouse.ty = .5 - e.clientY / innerHeight; });

  function glLayer(canvas, pal) {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) { canvas.style.background = `linear-gradient(120deg,${pal.c.join(',')})`; return; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(pr, n);
    const [u_r, u_t, u_m] = [U('r'), U('t'), U('m')];
    pal.c.forEach((c, i) => gl.uniform3fv(U('c' + (i + 1)), hex(c)));
    gl.uniform1f(U('mode'), pal.mode); gl.uniform1f(U('seed'), pal.seed);
    let visible = false, w = 0, hgt = 0;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const resize = () => {
      w = Math.max(1, Math.round(canvas.clientWidth * dpr)); hgt = Math.max(1, Math.round(canvas.clientHeight * dpr));
      canvas.width = w; canvas.height = hgt; gl.viewport(0, 0, w, hgt);
    };
    new ResizeObserver(resize).observe(canvas); resize();
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: '100px' }).observe(canvas);
    const t0 = performance.now();
    const frame = now => {
      if (visible) {
        gl.uniform2f(u_r, w, hgt);
        gl.uniform1f(u_t, reduce ? 4 : (now - t0) / 1000);
        gl.uniform2f(u_m, mouse.x, mouse.y);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  const tickMouse = () => { mouse.x += (mouse.tx - mouse.x) * .05; mouse.y += (mouse.ty - mouse.y) * .05; requestAnimationFrame(tickMouse); };
  tickMouse();
  window.clarixGL = glLayer;
  [['#heroGL', 'hero'], ['#sideGL', 'side']].forEach(([q, k]) => $(q) && glLayer($(q), PALETTES[k]));
  $$('[data-art]').forEach(c => glLayer(c, PALETTES['a' + c.dataset.art]));

  /* ---------- Dot field (final CTA) ---------- */
  (() => {
    const cv = $('#dots'); if (!cv) return;
    const ctx = cv.getContext('2d');
    let W, H, dots = [], dpr = Math.min(devicePixelRatio || 1, 2), mx = -9999, my = -9999, vis = false;
    const GAP = 22;
    const build = () => {
      W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      for (let y = GAP / 2; y < H; y += GAP) for (let x = GAP / 2; x < W; x += GAP) dots.push({ x, y, ox: x, oy: y, s: 0 });
    };
    new ResizeObserver(build).observe(cv); build();
    new IntersectionObserver(([e]) => vis = e.isIntersecting).observe(cv);
    cv.parentElement.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
    cv.parentElement.addEventListener('pointerleave', () => { mx = my = -9999; });
    let t = 0;
    const draw = () => {
      requestAnimationFrame(draw); if (!vis) return; t += .016;
      ctx.clearRect(0, 0, W, H);
      // idle wandering spotlight when no mouse
      const ax = mx > -999 ? mx : W / 2 + Math.cos(t * .6) * W * .3;
      const ay = mx > -999 ? my : H / 2 + Math.sin(t * .9) * H * .25;
      for (const d of dots) {
        const dx = d.ox - ax, dy = d.oy - ay, dist = Math.hypot(dx, dy), R = 190;
        const f = Math.max(0, 1 - dist / R);
        const tx = d.ox + (dist ? dx / dist : 0) * f * 18, ty = d.oy + (dist ? dy / dist : 0) * f * 18;
        d.x += (tx - d.x) * .12; d.y += (ty - d.y) * .12; d.s += (f - d.s) * .12;
        const a = .16 + d.s * .84;
        ctx.fillStyle = d.s > .02 ? `rgba(${Math.round(120 + 135 * d.s)},${Math.round(170 + 85 * d.s)},255,${a})` : 'rgba(255,255,255,.16)';
        ctx.beginPath(); ctx.arc(d.x, d.y, 1 + d.s * 2.2, 0, 6.283); ctx.fill();
      }
    };
    draw();
  })();

  /* ---------- Odometer build ---------- */
  $$('[data-odo]').forEach(el => {
    const v = el.dataset.odo, suf = el.dataset.suffix || '';
    el.innerHTML = [...v].map((ch, i) => {
      const digits = Array.from({ length: 20 }, (_, k) => `<span>${k % 10}</span>`).join('');
      return `<span class="odo"><span class="odo__col" data-d="${ch}" data-i="${i}">${digits}</span></span>`;
    }).join('') + (suf ? `<span>${suf}</span>` : '') + '<span>+</span>';
    // each column as wide as its final digit (no gaps)
    $$('.odo', el).forEach(o => {
      const m = document.createElement('span'); m.textContent = o.firstChild.dataset.d;
      m.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
      el.appendChild(m); o.style.width = (m.getBoundingClientRect().width / parseFloat(getComputedStyle(el).fontSize)) + 'em'; m.remove();
    });
  });

  if (!hasGsap) { $$('.rv').forEach(e => { e.style.opacity = 1; e.style.transform = 'none'; }); return; }

  /* ======================================================
     GSAP + Lenis
     ====================================================== */
  gsap.registerPlugin(ScrollTrigger); gsap.config({ nullTargetWarn: false });
  const HOME = !!$('.hero__card');
  let lenis;
  if (window.Lenis && !reduce) {
    lenis = window.lenis = new Lenis({ lerp: .1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const id = a.getAttribute('href'); const tg = id === '#top' ? 0 : $(id);
      if (tg === null) return; e.preventDefault(); lenis.scrollTo(tg, { offset: id === '#top' ? 0 : -20, duration: 1.6 });
    }));
  }

  /* Nav hide/show by direction */
  let lastY = 0;
  const onScroll = y => {
    if (nav.classList.contains('is-open')) return;
    nav.classList.toggle('is-hidden', y > lastY && y > 120);
    lastY = y;
  };
  if (lenis) lenis.on('scroll', e => onScroll(e.scroll)); else addEventListener('scroll', () => onScroll(scrollY));

  /* Intro */
  const intro = gsap.timeline({ defaults: { ease: 'expo.out' }, paused: !HOME });
  if (HOME) intro.play();
  const PEN = document.querySelector('.hero__mark[data-pencil]');   // nápis nahoře kreslí tužka (hero-pencil.js)
  if (!PEN) intro
    .from('.hero__mark .ch', { yPercent: 115, duration: 1.4, stagger: .045 })
    .from('.hero__mark .mark__dash', { scaleX: 0, duration: 1.4 }, '<.2');
  intro
    .from('.hero__card', { clipPath: 'inset(14% 4% 0% 4% round 32px)', y: 60, duration: 1.6, ease: 'expo.inOut' }, PEN ? 0 : '<-.1')
    .from(['.hero__top', '.hero__h', '.hero__ctas'], { y: 40, opacity: 0, duration: 1.2, stagger: .08 }, '-=.9');

  /* Hero card subtle parallax on scroll */
  if (HOME) gsap.to('.hero__card', { yPercent: 6, scale: .98, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  /* Generic reveals */
  ScrollTrigger.batch('.rv', {
    start: 'top 88%',
    onEnter: b => gsap.to(b, { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out', stagger: .08, overwrite: true }),
  });

  /* Big titles: line rise */
  $$('.svc__title, .work__head h2, .faq__left h3').forEach(el => {
    gsap.from(el, { yPercent: 30, opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
  });

  /* Services: icons scale as they stack */
  $$('.svc__item').forEach((it, i, all) => {
    if (i === all.length - 1) return;
    /* wdf.agency style: the next panel simply slides over this one; this one only settles back a touch */
    gsap.to(it, { scale: .97, transformOrigin: '50% 0%', ease: 'none', scrollTrigger: { trigger: all[i + 1], start: 'top 85%', end: 'top 15%', scrub: true } });
  });

  /* Case cards: same scroll motion as wdf.agency ("Work list - Item scroll", in view +30% .. -50%):
     0%: y 100vh (outCubic), rotateX 100deg, scale 1.1 -> 50%: 0 / 0deg / 1 -> 100%: scale .9 */
  $$('.case').forEach(c => {
    const w = document.createElement('div'); w.className = 'case-wrap';
    c.parentNode.insertBefore(w, c); w.appendChild(c);
    gsap.set(c, { transformPerspective: innerWidth, transformOrigin: '50% 50%' });
    gsap.timeline({ scrollTrigger: { trigger: w, start: 'top 70%', end: 'bottom 50%', scrub: .9, invalidateOnRefresh: true } })
      .fromTo(c, { y: () => innerHeight }, { y: 0, ease: 'power3.out', duration: .5 }, 0)
      .fromTo(c, { rotateX: 100, scale: 1.1 }, { rotateX: 0, scale: 1, ease: 'none', duration: .5 }, 0)
      .to(c, { scale: .9, ease: 'none', duration: .5 }, .5);
    gsap.fromTo($('.case__img', c), { yPercent: 12 }, { yPercent: -6, ease: 'none', scrollTrigger: { trigger: w, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  /* Odometer roll */
  if ($('.nums')) ScrollTrigger.create({
    trigger: '.nums', start: 'top 75%', once: true,
    onEnter: () => $$('.odo__col').forEach((col, k) => {
      const d = +col.dataset.d;
      gsap.fromTo(col, { yPercent: 0 }, { yPercent: -((10 + d) / 20) * 100, duration: 2.2 + k * .12, ease: 'expo.inOut', delay: (+col.dataset.i) * .12 });
    })
  });

  /* Duo heading parallax */
  if ($('.duo')) gsap.fromTo('.duo__h', { y: 50 }, { y: -50, ease: 'none', scrollTrigger: { trigger: '.duo', start: 'top bottom', end: 'bottom top', scrub: true } });

  /* Showreel expand */
  const mediaEl = $('#reelMedia');
  if (mediaEl) { const reelTl = gsap.timeline({ scrollTrigger: { trigger: '#reel', start: 'top top', end: 'bottom bottom', scrub: .8 } });
  reelTl
    .to(mediaEl, { width: () => innerWidth, height: () => innerHeight, borderRadius: 0, ease: 'power2.inOut', duration: 1 })
    .to('.reel__hint', { opacity: 0, duration: .2 }, 0)
    .to('.reel__play', { opacity: 1, duration: .2 }, .75); }

  /* Footer mark */
  gsap.from('.foot__mark .ch', { yPercent: 110, duration: 1.4, ease: 'expo.out', stagger: .04, scrollTrigger: { trigger: '.foot__mark', start: 'top 95%' } });
  if ($('.ph__card')) gsap.to('.ph__card', { yPercent: 4, scale: .985, ease: 'none', scrollTrigger: { trigger: '.ph', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.from('.foot__mark .mark__dash', { scaleX: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.foot__mark', start: 'top 95%' } });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
