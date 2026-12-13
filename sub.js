/* CLARIX subpages: hero shader, project filter, contact form */
(() => {
  if (/[?&]shot\b/.test(location.search)) document.documentElement.classList.add('shot');
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* hero background (palette per page) */
  const blue = (mode, seed) => ({ c: ['#0a2cff', '#2f6bff', '#7fd4ff'], mode, seed });
  const PAL = { p1: blue(0, 1), p2: blue(0, 3), p3: blue(0, 7), p4: blue(0, 2), p5: blue(0, 9), p6: blue(0, 5) };
  const gl = $('#phGL');
  if (gl && window.clarixGL) window.clarixGL(gl, PAL[document.body.dataset.pal] || PAL.p1);

  /* hero intro */
  if (window.gsap && $('.ph')) {
    gsap.timeline({ defaults: { ease: 'expo.out' } })
      .from('.ph__k', { y: 20, opacity: 0, duration: 1 })
      .from('.ph__t', { yPercent: 35, opacity: 0, duration: 1.4 }, '<.05')
      .from('.ph__card', { clipPath: 'inset(14% 4% 0% 4% round 32px)', y: 60, duration: 1.6, ease: 'expo.inOut' }, '<.05')
      .from(['.ph__lead', '.ph__ctas', '.ph__extra'], { y: 36, opacity: 0, duration: 1.1, stagger: .08 }, '-=.9');
    $$('.sec__head').forEach(h => gsap.from(h.querySelector('.sec__k'), { opacity: 0, x: -16, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 85%' } }));
  }

  /* charts: animate in when visible */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { threshold: .25 });
  $$('[data-chart]').forEach(c => io.observe(c));

  /* interactive budget model */
  $$('[data-mb]').forEach(box => {
    const D = box.dataset.mb.split(';').map(r => r.split('|').map(Number));
    const fmt = n => n.toLocaleString('cs-CZ').replace(/\u00a0/g, ' ');
    const set = i => {
      $$('[data-i]', box).forEach(el => el.classList.toggle('is-on', +el.dataset.i === i));
      const [b, o, c, cpo] = D[i];
      const en = document.documentElement.lang === 'en', kc = n => en ? 'CZK ' + n.toLocaleString('en-US') : fmt(n) + ' Kč';
      $('[data-mb-b]', box).textContent = kc(b * 1000); $('[data-mb-o]', box).textContent = o;
      $('[data-mb-c]', box).textContent = kc(cpo); $('[data-mb-p]', box).textContent = kc(c);
    };
    box.addEventListener('click', e => { const el = e.target.closest('[data-i]'); if (el) set(+el.dataset.i); });
  });

  /* project filter */
  const chips = $('#chips');
  if (chips) chips.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    $$('.chip', chips).forEach(c => c.classList.toggle('is-on', c === b));
    const f = b.dataset.f;
    $$('.pcard').forEach(p => p.classList.toggle('is-off', f !== 'all' && p.dataset.c !== f));
    if (window.gsap) gsap.fromTo('.pcard:not(.is-off)', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: .7, ease: 'expo.out', stagger: .04, overwrite: true });
    window.ScrollTrigger && ScrollTrigger.refresh();
  });

  /* contact form -> prepared e-mail */
  const form = $('#cform');
  if (form) form.addEventListener('submit', e => {
    e.preventDefault();
    const v = n => form.elements[n].value.trim();
    let ok = true;
    ['name', 'phone'].forEach(n => { const bad = !v(n); form.elements[n].classList.toggle('is-bad', bad); if (bad) ok = false; });
    if (!ok) return;
    const body = [`Jméno: ${v('name')}`, `Telefon: ${v('phone')}`, v('email') && `E-mail: ${v('email')}`, v('company') && `Firma / web: ${v('company')}`, '', v('msg'), '', `Odesláno ze stránky: ${document.title}`].filter(x => x !== false && x !== undefined).join('\n');
    location.href = `mailto:info@clarix.cz?subject=${encodeURIComponent('Nezávazná poptávka – ' + v('name'))}&body=${encodeURIComponent(body)}`;
  });
})();

/* hero studio photo ends above the row of steps/facts (so the line and labels never cross the devices) */
(() => {
  document.querySelectorAll('.ph__card').forEach(card => {
    const img = card.querySelector('.ph__img--wide'), ex = card.querySelector('.ph__extra');
    if (!img || !ex) return;
    const set = () => card.style.setProperty('--phx', (ex.getBoundingClientRect().top - card.getBoundingClientRect().top) + 'px');
    new ResizeObserver(set).observe(card); set();
  });
})();
