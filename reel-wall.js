/* Showreel: tilted 3D wall of phones with our project screenshots (WDF-style), slow drift */
(() => {
  const media = document.getElementById('reelMedia') || document.querySelector('[data-rw]');
  if (!media) return;
  const inHero = media.hasAttribute('data-rw');
  const IMGS = ['clarix-monitor','advokato','adwaste-ai','clarix-commander','clarix-web-auditor','creator-ai-studio','europe-holding',
    'extrapece-master-crm','flipora','lead-hunters','mastic-vital-crm','one-route-optimizer','ppc-ai','rapfix-studio',
    'runn','security-audit','signcall','tender','whatsapp-ai','zubarska-klinika','advokato-scanner','extrapece-crm']
    .map(n => `img/reel/${n}.jpg`);
  // Úvodní stránka (okno ©2026 · All in one): mobilní fotky našich projektů, 2 z každého – každá je ve zdi jednou
  const NEW = ['clarix-monitor','bobina-marketplace','clarix-flow','demode-music','dluhopisovy-radar','esignature','havarix','hero-3d',
    'investicni-volba','investorska-platforma','jesenicka-vyhlidka','lukaspecenka-cz','oktagon-manager','pcc',
    'petr-blazek-fitness','porsche-911','reentry','remix-studio','select-club','splitlab','tokyo-builder','viola']
    .flatMap(n => [`img/reel-nove/${n}-1.jpg?v=2`, `img/reel-nove/${n}-2.jpg?v=2`]);
  if (!inHero) IMGS.splice(0, IMGS.length, ...NEW);
  const COLS = 7, PER = inHero ? 4 : Math.ceil(IMGS.length / COLS); // každá fotka je ve zdi aspoň jednou
  const wall = document.createElement('div'); wall.className = 'rw'; wall.setAttribute('aria-hidden', 'true');
  const plane = document.createElement('div'); plane.className = 'rw__plane';
  let k = 0;
  for (let c = 0; c < COLS; c++) {
    const col = document.createElement('div'); col.className = 'rw__col';
    col.style.setProperty('--dur', (70 + c * 9) + 's');
    col.style.animationDirection = c % 2 ? 'reverse' : 'normal';
    col.style.marginTop = (c % 2 ? -18 : 0) + '%';
    const set = [];
    for (let i = 0; i < PER; i++) set.push(IMGS[(k++ * 5) % IMGS.length]);
    // úvodní stránka: 3 kopie, ať sloupcům při ujíždění nikdy nedojde obsah (žádné mezery)
    if (!inHero) col.style.animationName = 'rwDrift3';
    (inHero ? [...set, ...set] : [...set, ...set, ...set]).forEach(src => {
      const p = document.createElement('div'); p.className = 'rw__ph';
      p.innerHTML = `<b style="background-image:url(${src})"></b><img src="${src}" alt="" loading="lazy" decoding="async"><i></i>`;
      col.appendChild(p);
    });
        plane.appendChild(col);
  }
  wall.appendChild(plane);
  media.insertBefore(wall, media.firstChild);
  media.classList.add('has-wall');
  if (inHero) {
    /* Projekty hero: the wall leans toward the pointer */
    wall.classList.add('rw--hero');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let px = 0, py = 0, tx = 0, ty = 0, on = true, raf = 0;
    if (!still) media.addEventListener('pointermove', e => {
      const b = media.getBoundingClientRect();
      tx = (e.clientX - b.left) / b.width - .5; ty = (e.clientY - b.top) / b.height - .5;
    });
    media.addEventListener('pointerleave', () => { tx = 0; ty = 0; });
    const tick = () => {
      px += (tx - px) * .05; py += (ty - py) * .05;
      plane.style.transform = `translate(-50%,-46%) rotateX(${(42 - py * 8).toFixed(2)}deg) rotateZ(${(-16 + px * 6).toFixed(2)}deg) translateX(${(px * -40).toFixed(1)}px)`;
      if (on) raf = requestAnimationFrame(tick);
    };
    new IntersectionObserver(([e]) => { on = e.isIntersecting; cancelAnimationFrame(raf); if (on) tick(); }).observe(media);
    return;
  }
  // sloupce se 3 kopiemi fotek ujíždějí o jednu kopii (třetinu) – plynulá smyčka bez mezer
  const css = document.createElement('style');
  css.textContent = '@keyframes rwDrift3{to{transform:translateY(-33.3333%)}}';
  document.head.appendChild(css);

  if (window.gsap && window.ScrollTrigger) {
    gsap.fromTo(plane, { rotateX: 58, scale: 1.25 }, { rotateX: 40, scale: 1, ease: 'none',
      scrollTrigger: { trigger: '#reel', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  }
})();
