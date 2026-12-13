/* CLARIX – CRM WEB (varianta 2).
   Plovoucí skleněná okna ve stylu „prostorového počítače“: hlavní okno CRM, adresní řádek, boční lišta, dok,
   oznámení o nové poptávce a karta s výsledky. Všechna rozhraní se kreslí v kódu (canvas) – vlastní ikony,
   smyšlená demo data, žádné cizí značky. Okna přiletí z hloubky, vznášejí se, reagují na myš a CRM „žije“:
   každých pár sekund přijde poptávka, přibude karta v obchodech a čísla se přepočítají. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const ACC = '#3D7DFF';

/* ---------- kreslení rozhraní ---------- */
const F = (w, s) => `${w} ${s}px Inter, system-ui, sans-serif`;
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function fillRR(c, x, y, w, h, r, f, s) { rr(c, x, y, w, h, r); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = 1; c.stroke(); } }
function txt(c, t, x, y, font, col, al = 'left') { c.font = font; c.fillStyle = col; c.textAlign = al; c.textBaseline = 'middle'; c.fillText(t, x, y); }
function glassBg(c, w, h, r, a = .93) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(36,40,54,${a})`); g.addColorStop(1, `rgba(18,20,28,${a})`);
  fillRR(c, 0, 0, w, h, r, g);
  const hl = c.createLinearGradient(0, 0, 0, h * .5); hl.addColorStop(0, 'rgba(255,255,255,.10)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  fillRR(c, 1, 1, w - 2, h - 2, r - 1, null, null); c.strokeStyle = hl; c.lineWidth = 2; c.stroke();
}
// vlastní jednoduché ikony (tahy)
function icon(c, k, x, y, s, col, lw = 2) {
  c.save(); c.translate(x, y); c.scale(s / 24, s / 24); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = lw * 24 / s; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
  const L = (...p) => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); };
  switch (k) {
    case 'home': L(3, 11, 12, 3, 21, 11); L(5, 9.5, 5, 21, 19, 21, 19, 9.5); L(10, 21, 10, 15, 14, 15, 14, 21); break;
    case 'users': c.arc(9, 8, 3.5, 0, 7); c.moveTo(2.5, 20); c.quadraticCurveTo(9, 10, 15.5, 20); c.moveTo(17.5, 4.8); c.arc(16, 8, 3, -1, 2); c.moveTo(18, 13.5); c.quadraticCurveTo(21.5, 15, 22, 19); break;
    case 'case': rr(c, 3, 7, 18, 13, 2.5); L(9, 7, 9, 4, 15, 4, 15, 7); L(3, 12.5, 21, 12.5); break;
    case 'cal': rr(c, 3, 5, 18, 16, 2.5); L(3, 10, 21, 10); L(8, 3, 8, 7); L(16, 3, 16, 7); break;
    case 'chart': L(4, 20, 20, 20); L(7, 17, 7, 11); L(12, 17, 12, 6); L(17, 17, 17, 13); break;
    case 'gear': c.arc(12, 12, 3.2, 0, 7); c.moveTo(19, 12); c.arc(12, 12, 7, 0, 7); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; L(12 + Math.cos(a) * 7, 12 + Math.sin(a) * 7, 12 + Math.cos(a) * 9.5, 12 + Math.sin(a) * 9.5); } break;
    case 'doc': L(6, 3, 14, 3, 19, 8, 19, 21, 6, 21, 6, 3); L(14, 3, 14, 8, 19, 8); L(9, 13, 16, 13); L(9, 17, 14, 17); break;
    case 'search': c.arc(11, 11, 6.5, 0, 7); L(16, 16, 21, 21); break;
    case 'bell': c.moveTo(6, 17); c.lineTo(6, 11); c.quadraticCurveTo(6, 5, 12, 5); c.quadraticCurveTo(18, 5, 18, 11); c.lineTo(18, 17); c.lineTo(20, 17.5); c.lineTo(4, 17.5); c.lineTo(6, 17); L(10, 20.5, 14, 20.5); break;
    case 'plus': L(12, 5, 12, 19); L(5, 12, 19, 12); break;
    case 'lock': rr(c, 5, 10.5, 14, 10, 2); c.moveTo(8, 10.5); c.lineTo(8, 8); c.arc(12, 8, 4, Math.PI, 0); c.lineTo(16, 10.5); break;
    case 'back': L(15, 5, 8, 12, 15, 19); break;
    case 'fwd': L(9, 5, 16, 12, 9, 19); break;
    case 'tabs': rr(c, 4, 7, 12, 12, 2); L(8, 4, 20, 4, 20, 16); break;
    case 'share': L(12, 3, 12, 15); L(7.5, 7.5, 12, 3, 16.5, 7.5); L(6, 11, 4, 11, 4, 21, 20, 21, 20, 11, 18, 11); break;
    case 'mail': rr(c, 3, 5, 18, 14, 2.5); L(4, 7, 12, 13, 20, 7); break;
    case 'phone': c.moveTo(6, 3.5); c.lineTo(9.5, 3.5); c.lineTo(11, 8); c.lineTo(8.5, 10); c.quadraticCurveTo(10.5, 14, 14, 15.5); c.lineTo(16, 13); c.lineTo(20.5, 14.5); c.lineTo(20.5, 18); c.quadraticCurveTo(20, 21, 17, 20.5); c.quadraticCurveTo(4.5, 18, 3.5, 7); c.quadraticCurveTo(3.5, 4, 6, 3.5); break;
    case 'chat': c.moveTo(4, 5); c.lineTo(20, 5); c.lineTo(20, 16); c.lineTo(11, 16); c.lineTo(6, 20); c.lineTo(6.5, 16); c.lineTo(4, 16); c.closePath(); L(8, 9.5, 16, 9.5); L(8, 12.5, 13, 12.5); break;
    case 'check': L(5, 12.5, 10, 17, 19, 7); break;
    case 'cloud': c.moveTo(7, 18); c.arc(7.5, 14, 4, Math.PI * .55, Math.PI * 1.6); c.arc(12.5, 10.5, 5, Math.PI * 1.1, Math.PI * 1.95); c.arc(17, 14.2, 3.8, Math.PI * 1.5, Math.PI * .5); c.closePath(); break;
    case 'bolt': c.moveTo(13, 2.5); c.lineTo(5, 13.5); c.lineTo(11, 13.5); c.lineTo(10, 21.5); c.lineTo(19, 10); c.lineTo(13, 10); c.closePath(); break;
  }
  c.stroke(); c.restore();
}
const avatar = (c, x, y, r, ini, col) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col; c.fill(); txt(c, ini, x, y + .5, F(650, r * .82), '#fff', 'center'); };
const money = n => n.toLocaleString('cs-CZ').replace(/ /g, ' ') + ' Kč';

/* data (smyšlená) */
const ST = [['Nové', '#3D7DFF'], ['Jednání', '#A855F7'], ['Nabídka', '#F59E0B'], ['Vyhráno', '#22C55E']];
const AV = ['#3D7DFF', '#A855F7', '#F59E0B', '#22C55E', '#EF4469', '#14B8A6'];
const DEALS = [
  [['Pekárna U Mlýna', 'Objednávkový systém', 64000, 'JN', .2], ['Fitness Arena Zlín', 'Rezervace + CRM', 148000, 'PK', .35]],
  [['AutoServis Brno', 'Servisní CRM', 210000, 'TM', .5], ['Dental Care Plzeň', 'Objednávky pacientů', 96000, 'JN', .6], ['Kavárna Modrá', 'Věrnostní program', 38000, 'LS', .45]],
  [['Novák Stavby', 'ERP + fakturace', 420000, 'PK', .75], ['Truhlářství Dvořák', 'Kalkulace zakázek', 120000, 'TM', .8]],
  [['Zahrady Klimt', 'CRM + web', 185000, 'LS', 1], ['Elektro Vítek', 'Skladový systém', 260000, 'JN', 1]],
];
const LEADS = [['Hotel Lipová', 'Web + rezervační CRM', 185000], ['Optika Slunce', 'Objednávky a sklad', 72000], ['Stavebniny Holub', 'Kalkulace a nabídky', 240000],
  ['Pila Horák', 'Výrobní systém', 310000], ['Kadeřnictví Bella', 'Online rezervace', 45000], ['Vinařství Kraus', 'E-shop + CRM', 168000], ['Autodoprava Malý', 'Plánování jízd', 196000]];
const S = { leads: 146, rev: 1284000, open: 38, chart: 0, flash: 0, won: 12, lead: null };
const REV = [.42, .48, .45, .55, .6, .58, .66, .71, .69, .8, .88, 1];
const MON = ['Led', 'Úno', 'Bře', 'Dub', 'Kvě', 'Čvn', 'Čvc', 'Srp', 'Zář', 'Říj', 'Lis', 'Pro'];

function drawMain(c, W, H) {
  c.clearRect(0, 0, W, H); c.save(); c.scale(W / 1600, H / 1000);
  glassBg(c, 1600, 1000, 34);
  // boční panel
  c.save(); rr(c, 0, 0, 300, 1000, 34); c.clip(); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(0, 0, 300, 1000); c.restore();
  c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(300, 24, 1, 952);
  fillRR(c, 32, 34, 44, 44, 12, ACC); txt(c, 'C', 54, 57, F(800, 24), '#fff', 'center');
  txt(c, 'CLARIX', 92, 50, F(800, 20), '#eef1f8'); txt(c, 'CRM', 92, 70, F(600, 13), '#8fb2ff');
  const nav = [['home', 'Přehled'], ['users', 'Firmy a kontakty'], ['case', 'Obchody'], ['cal', 'Kalendář'], ['doc', 'Nabídky a faktury'], ['chart', 'Reporty'], ['bolt', 'AI asistent'], ['gear', 'Nastavení']];
  nav.forEach(([ic, l], i) => { const y = 140 + i * 58, on = i === 2;
    if (on) fillRR(c, 18, y - 22, 264, 46, 12, 'rgba(61,125,255,.18)', 'rgba(61,125,255,.35)');
    icon(c, ic, 46, y, 22, on ? '#8fb2ff' : '#8a93ad'); txt(c, l, 76, y, F(on ? 600 : 500, 17), on ? '#eef1f8' : '#aeb6cc');
    if (i === 6) { fillRR(c, 228, y - 12, 40, 24, 12, 'rgba(168,85,247,.22)'); txt(c, 'NEW', 248, y, F(700, 11), '#d1a8ff', 'center'); } });
  fillRR(c, 18, 880, 264, 92, 18, 'rgba(255,255,255,.05)', 'rgba(255,255,255,.08)');
  avatar(c, 60, 926, 22, 'JN', '#A855F7'); txt(c, 'Jana Nováková', 94, 914, F(600, 16), '#eef1f8'); txt(c, 'Obchodní ředitelka', 94, 938, F(500, 13), '#8a93ad');
  // horní lišta
  txt(c, 'Obchodní přehled', 336, 56, F(700, 30), '#f2f4fa'); txt(c, 'Prosinec 2026 · aktualizováno právě teď', 336, 90, F(500, 15), '#8a93ad');
  fillRR(c, 880, 36, 380, 48, 24, 'rgba(255,255,255,.06)', 'rgba(255,255,255,.1)'); icon(c, 'search', 906, 60, 20, '#8a93ad'); txt(c, 'Hledat firmu, kontakt, zakázku…', 930, 60, F(500, 15), '#6f7894');
  [['TM', '#F59E0B'], ['PK', '#22C55E'], ['LS', '#EF4469']].forEach(([a, col], i) => avatar(c, 1294 + i * 26, 60, 19, a, col));
  fillRR(c, 1388, 36, 180, 48, 24, ACC); txt(c, '+  Nový obchod', 1478, 60, F(650, 16), '#fff', 'center');
  // KPI
  const kp = [['Tržby za měsíc', money(S.rev), '+18 %'], ['Nové poptávky', String(S.leads), '+24'], ['Konverze', '23,4 %', '+2,1 b.'], ['Otevřené obchody', String(S.open), '4,2 mil.']];
  kp.forEach(([l, v, d], i) => { const x = 324 + i * 316, fl = i === 1 ? S.flash : 0;
    fillRR(c, x, 118, 300, 120, 20, `rgba(255,255,255,${.045 + fl * .08})`, fl > .01 ? `rgba(61,125,255,${.3 + fl * .6})` : 'rgba(255,255,255,.08)');
    txt(c, l, x + 22, 148, F(500, 15), '#8a93ad'); txt(c, v, x + 22, 196, F(700, 34), '#f2f4fa');
    c.font = F(600, 13); const dw = c.measureText(d).width + 22; fillRR(c, x + 278 - dw, 136, dw, 26, 13, 'rgba(34,197,94,.16)'); txt(c, d, x + 278 - dw / 2, 149, F(600, 13), '#5ee08f', 'center'); });
  // graf
  fillRR(c, 324, 258, 776, 312, 22, 'rgba(255,255,255,.04)', 'rgba(255,255,255,.08)');
  txt(c, 'Vývoj tržeb', 348, 290, F(650, 19), '#eef1f8'); txt(c, '2026', 1076, 290, F(500, 14), '#8a93ad', 'right');
  const gx = 356, gy = 330, gw = 712, gh = 196, p = S.chart;
  c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = 1; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(gx, gy + gh * i / 4); c.lineTo(gx + gw, gy + gh * i / 4); c.stroke(); }
  MON.forEach((m, i) => txt(c, m, gx + gw * i / 11, gy + gh + 20, F(500, 12), '#6f7894', 'center'));
  const pts = REV.map((v, i) => [gx + gw * i / 11, gy + gh - gh * v * .92 * Math.min(1, Math.max(0, p * 1.6 - i * .05))]);
  const curve = () => { c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], mx = (x0 + x1) / 2; c.bezierCurveTo(mx, y0, mx, y1, x1, y1); } };
  c.save(); c.beginPath(); c.rect(gx - 10, gy - 20, (gw + 20) * Math.min(1, p * 1.2), gh + 40); c.clip();
  const ag = c.createLinearGradient(0, gy, 0, gy + gh); ag.addColorStop(0, 'rgba(61,125,255,.45)'); ag.addColorStop(1, 'rgba(61,125,255,0)');
  c.beginPath(); curve(); c.lineTo(gx + gw, gy + gh); c.lineTo(gx, gy + gh); c.closePath(); c.fillStyle = ag; c.fill();
  c.beginPath(); curve(); c.strokeStyle = '#6f9bff'; c.lineWidth = 3.5; c.stroke(); c.restore();
  if (p > .8) { const a = Math.min(1, (p - .8) * 5), [lx, ly] = pts[11]; c.globalAlpha = a;
    c.beginPath(); c.arc(lx, ly, 14, 0, 7); c.fillStyle = 'rgba(61,125,255,.3)'; c.fill(); c.beginPath(); c.arc(lx, ly, 6.5, 0, 7); c.fillStyle = '#fff'; c.fill();
    fillRR(c, lx - 150, ly - 64, 136, 46, 12, 'rgba(10,12,20,.92)', 'rgba(111,155,255,.5)'); txt(c, '1,28 mil. Kč', lx - 82, ly - 41, F(700, 16), '#fff', 'center'); c.globalAlpha = 1; }
  // úkoly
  fillRR(c, 1116, 258, 452, 312, 22, 'rgba(255,255,255,.04)', 'rgba(255,255,255,.08)');
  txt(c, 'Dnes', 1140, 290, F(650, 19), '#eef1f8'); fillRR(c, 1192, 278, 34, 24, 12, 'rgba(61,125,255,.2)'); txt(c, '4', 1209, 290, F(700, 13), '#8fb2ff', 'center');
  [['10:30', 'Zavolat – Pekárna U Mlýna', 1], ['12:00', 'Poslat nabídku – AutoServis Brno', 0], ['14:00', 'Schůzka – Zahrady Klimt', 0], ['16:30', 'AI: připomenout fakturu Novák Stavby', 0]].forEach(([t, l, d], i) => {
    const y = 338 + i * 58; fillRR(c, 1140, y - 13, 26, 26, 8, d ? '#22C55E' : null, d ? null : 'rgba(255,255,255,.25)'); if (d) icon(c, 'check', 1153, y, 18, '#fff', 2.6);
    txt(c, l, 1180, y - 8, F(550, 15), d ? '#6f7894' : '#dfe3ee'); txt(c, t, 1180, y + 13, F(500, 12.5), '#6f7894');
    if (d) { c.fillStyle = '#6f7894'; c.fillRect(1180, y - 8, c.measureText(l).width, 1.5); } });
  // obchody (pipeline)
  fillRR(c, 324, 590, 1244, 386, 22, 'rgba(255,255,255,.035)', 'rgba(255,255,255,.08)');
  txt(c, 'Obchodní příležitosti', 348, 622, F(650, 19), '#eef1f8'); txt(c, '4,2 mil. Kč v jednání', 1544, 622, F(500, 14), '#8a93ad', 'right');
  ST.forEach(([n, col], k) => { const x = 344 + k * 304, list = DEALS[k];
    c.beginPath(); c.arc(x + 8, 664, 5, 0, 7); c.fillStyle = col; c.fill(); txt(c, n, x + 22, 664, F(600, 15), '#cfd5e4'); txt(c, String(list.length), x + 284, 664, F(600, 14), '#6f7894', 'right');
    list.slice(0, 3).forEach(([f, d, v, ini, pr], i) => { const y = 688 + i * 92, nw = k === 0 && i === 0 ? S.flash : 0;
      if (nw > .01) { c.save(); c.shadowColor = 'rgba(61,125,255,.9)'; c.shadowBlur = 30 * nw; fillRR(c, x, y, 288, 80, 14, 'rgba(61,125,255,.35)'); c.restore(); }
      fillRR(c, x, y, 288, 80, 14, nw > .01 ? `rgba(40,60,110,${.55 + nw * .3})` : 'rgba(255,255,255,.055)', nw > .01 ? `rgba(111,155,255,${.4 + nw * .5})` : 'rgba(255,255,255,.09)');
      txt(c, f, x + 16, y + 22, F(600, 15), '#eef1f8'); txt(c, d, x + 16, y + 44, F(500, 12.5), '#8a93ad');
      txt(c, money(v), x + 16, y + 64, F(650, 13), col); avatar(c, x + 264, y + 24, 13, ini, AV['JNPKTMLS'.indexOf(ini) / 2 % 6 | 0]);
      fillRR(c, x + 150, y + 61, 120, 5, 3, 'rgba(255,255,255,.08)'); fillRR(c, x + 150, y + 61, 120 * pr, 5, 3, col); }); });
  c.restore();
}
function drawBar(c, W, H) {
  c.clearRect(0, 0, W, H); c.save(); c.scale(W / 1100, H / 80); glassBg(c, 1100, 80, 40, .9);
  [['tabs', 46], ['back', 112], ['fwd', 178]].forEach(([k, x]) => { c.beginPath(); c.arc(x, 40, 26, 0, 7); c.fillStyle = 'rgba(255,255,255,.07)'; c.fill(); icon(c, k, x, 40, 24, '#dfe3ee'); });
  fillRR(c, 250, 14, 520, 52, 26, 'rgba(0,0,0,.28)', 'rgba(255,255,255,.08)'); icon(c, 'lock', 284, 40, 18, '#8a93ad');
  txt(c, 'crm.clarix.cz', 306, 40, F(600, 19), '#eef1f8'); c.font = F(600, 19); txt(c, '/obchody', 306 + c.measureText('crm.clarix.cz').width, 40, F(500, 19), '#8a93ad');
  [['gear', 880], ['plus', 946], ['share', 1012]].forEach(([k, x]) => { c.beginPath(); c.arc(x, 40, 26, 0, 7); c.fillStyle = 'rgba(255,255,255,.07)'; c.fill(); icon(c, k, x, 40, 24, '#dfe3ee'); });
  c.restore();
}
function drawRail(c, W, H) {
  c.clearRect(0, 0, W, H); c.save(); c.scale(W / 100, H / 740); glassBg(c, 100, 740, 50, .9);
  fillRR(c, 22, 30, 56, 56, 16, ACC); txt(c, 'C', 50, 59, F(800, 28), '#fff', 'center');
  ['home', 'users', 'case', 'cal', 'chart', 'doc', 'gear'].forEach((k, i) => { const y = 150 + i * 82; if (i === 2) { c.beginPath(); c.arc(50, y, 30, 0, 7); c.fillStyle = 'rgba(61,125,255,.22)'; c.fill(); }
    icon(c, k, 50, y, 30, i === 2 ? '#8fb2ff' : '#c4cadb'); });
  c.restore();
}
function drawDock(c, W, H) {
  c.clearRect(0, 0, W, H); c.save(); c.scale(W / 780, H / 100); glassBg(c, 780, 100, 50, .88);
  const apps = [['mail', '#3D7DFF', '#1F4FD1'], ['phone', '#22C55E', '#15803D'], ['cal', '#F8FAFC', '#CBD5E1'], ['chat', '#14B8A6', '#0F766E'], ['chart', '#A855F7', '#6D28D9'], ['doc', '#F59E0B', '#B45309'], ['bolt', '#EF4469', '#9F1239'], ['cloud', '#38BDF8', '#0369A1']];
  apps.forEach(([k, a, b], i) => { const x = 30 + i * 92, g = c.createLinearGradient(0, 18, 0, 82); g.addColorStop(0, a); g.addColorStop(1, b);
    fillRR(c, x, 18, 64, 64, 18, g); const hl = c.createLinearGradient(0, 18, 0, 50); hl.addColorStop(0, 'rgba(255,255,255,.35)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); fillRR(c, x, 18, 64, 32, 18, hl);
    if (k === 'cal') { txt(c, 'PRO', x + 32, 34, F(700, 11), '#EF4469', 'center'); txt(c, '10', x + 32, 60, F(700, 28), '#111827', 'center'); }
    else icon(c, k, x + 32, 50, 34, '#fff', 2.4); });
  c.restore();
}
function drawNote(c, W, H) {
  c.clearRect(0, 0, W, H); c.save(); c.scale(W / 420, H / 130); glassBg(c, 420, 130, 30, .94);
  const l = S.lead || LEADS[0];
  c.beginPath(); c.arc(56, 65, 30, 0, 7); c.fillStyle = 'rgba(61,125,255,.25)'; c.fill(); icon(c, 'bell', 56, 65, 30, '#8fb2ff');
  txt(c, 'Nová poptávka', 104, 40, F(700, 18), '#f2f4fa'); txt(c, 'teď', 396, 40, F(500, 13), '#8a93ad', 'right');
  txt(c, l[0] + ' · ' + l[1], 104, 68, F(500, 15), '#c4cadb'); txt(c, money(l[2]) + ' · přiřazeno: Jana N.', 104, 94, F(600, 14), '#8fb2ff');
  c.restore();
}
function drawWin(c, W, H) {
  c.clearRect(0, 0, W, H); c.save(); c.scale(W / 340, H / 200); glassBg(c, 340, 200, 28, .94);
  txt(c, 'Vyhráno v prosinci', 24, 34, F(500, 14), '#8a93ad'); txt(c, S.won + ' obchodů', 24, 74, F(700, 30), '#f2f4fa');
  fillRR(c, 236, 22, 82, 26, 13, 'rgba(34,197,94,.16)'); txt(c, '+3', 277, 35, F(600, 13), '#5ee08f', 'center');
  const v = [.3, .35, .32, .5, .45, .62, .58, .8, .75, 1], x0 = 24, y0 = 172, w = 292, h = 62;
  c.beginPath(); v.forEach((q, i) => { const x = x0 + w * i / 9, y = y0 - h * q; i ? c.lineTo(x, y) : c.moveTo(x, y); });
  c.strokeStyle = '#22C55E'; c.lineWidth = 3; c.stroke(); c.lineTo(x0 + w, y0); c.lineTo(x0, y0); c.closePath();
  const g = c.createLinearGradient(0, y0 - h, 0, y0); g.addColorStop(0, 'rgba(34,197,94,.35)'); g.addColorStop(1, 'rgba(34,197,94,0)'); c.fillStyle = g; c.fill();
  c.restore();
}

/* ---------- scéna ---------- */
const canvas = document.getElementById('scene');
const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.toneMapping = THREE.NoToneMapping;
const SC = new THREE.Scene(); SC.background = new THREE.Color('#04050a');
const pm = new THREE.PMREMGenerator(R); SC.environment = pm.fromScene(new RoomEnvironment(), .04).texture; SC.environmentIntensity = .7; pm.dispose();
const C = new THREE.PerspectiveCamera(30, 1, .05, 60);
const key = new THREE.DirectionalLight('#ffffff', 1.2); key.position.set(-2, 3, 4); SC.add(key);
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(R, rt); composer.addPass(new RenderPass(SC, C));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .5, .7, .92); composer.addPass(bloom); composer.addPass(new OutputPass());

// pozadí: tmavý prostor s rozostřenými světly (bokeh), pomalu se pohybují
const bg = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { t: { value: 0 } },
  vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform float t;varying vec2 v;
    vec3 blob(vec2 p,vec2 c,float r,vec3 col){float d=length((p-c)*vec2(1.67,1.));return col*exp(-d*d/(r*r));}
    void main(){vec2 p=v; vec3 c=vec3(.012,.014,.024);
      c+=blob(p,vec2(.5,.47),.16,vec3(.06,.13,.42))*1.2;
      c+=blob(p,vec2(.72+.02*sin(t*.2),.78),.06,vec3(.45,.28,.08));
      c+=blob(p,vec2(.82,.7+.02*sin(t*.17)),.035,vec3(.5,.32,.1));
      c+=blob(p,vec2(.25+.02*cos(t*.15),.72),.05,vec3(.08,.2,.55));
      c+=blob(p,vec2(.12,.35),.07,vec3(.05,.1,.3));
      c+=blob(p,vec2(.9,.3+.015*sin(t*.23)),.05,vec3(.1,.18,.5));
      c+=blob(p,vec2(.6,.85),.025,vec3(.4,.3,.15));
      gl_FragColor=vec4(c,1.);}` }));
bg.position.z = -9; SC.add(bg);

// okna: tělo z grafitu (vytažený zaoblený obdélník) + přední plocha s rozhraním
const frameMat = new THREE.MeshPhysicalMaterial({ color: '#0b0c11', metalness: .6, roughness: .28, clearcoat: 1, clearcoatRoughness: .2 });
function shape(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
const world = new THREE.Group(); SC.add(world);
const PANELS = [], OWN = new WeakMap();
function panel({ w, h, r, px, py, pz, draw, res, name, delay }) {
  const cv = document.createElement('canvas'); cv.width = res; cv.height = Math.round(res * h / w);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = R.capabilities.getMaxAnisotropy();
  const sh = shape(w, h, r), body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .016, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 3, curveSegments: 12 }), frameMat);
  body.geometry.translate(0, 0, -.02);
  const fg = new THREE.ShapeGeometry(sh, 16), pos = fg.attributes.position, uv = fg.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
  const face = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })); face.position.z = .0005;
  const g = new THREE.Group(), inner = new THREE.Group(); inner.add(body, face); g.add(inner); g.position.set(px, py, pz); world.add(g);
  const P = { name, g, inner, cv, ctx: cv.getContext('2d'), tex, draw, home: new THREE.Vector3(px, py, pz), delay, ph: Math.random() * 6.28, lift: 0, vis: 1, w, h };
  P.redraw = () => { P.draw(P.ctx, cv.width, cv.height); tex.needsUpdate = true; };
  OWN.set(face, P); OWN.set(body, P); PANELS.push(P); return P;
}
// zadní záře za hlavním oknem
const halo = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } },
  vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform float k;varying vec2 v;void main(){vec2 d=(v-.5)*vec2(1.45,2.1);float a=exp(-dot(d,d)*4.)*.55;gl_FragColor=vec4(vec3(.15,.3,1.)*a*k,1.);}' }));
halo.position.z = -.35; world.add(halo);

const main = panel({ name: 'main', w: 1.6, h: 1.0, r: .034, px: 0, py: 0, pz: 0, draw: drawMain, res: 2600, delay: .1 });
const bar = panel({ name: 'bar', w: 1.1, h: .08, r: .04, px: 0, py: .6, pz: .07, draw: drawBar, res: 2200, delay: .35 });
const rail = panel({ name: 'rail', w: .1, h: .74, r: .05, px: -.88, py: -.02, pz: .09, draw: drawRail, res: 220, delay: .45 });
const dock = panel({ name: 'dock', w: .78, h: .1, r: .05, px: .02, py: -.59, pz: .14, draw: drawDock, res: 1700, delay: .55 });
const note = panel({ name: 'note', w: .42, h: .13, r: .03, px: .66, py: .4, pz: .26, draw: drawNote, res: 1100, delay: 9 });
const win = panel({ name: 'win', w: .34, h: .2, r: .028, px: -.7, py: -.34, pz: .22, draw: drawWin, res: 900, delay: .8 });
PANELS.forEach(p => p.redraw());
note.vis = 0; note.g.visible = false;

// odraz na lesklé podlaze: zrcadlená kopie oken pod průhlednou tmavou podlahou
const FLOOR_Y = -.86;
const mirror = new THREE.Group(); SC.add(mirror);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
  vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader: 'varying vec3 w;void main(){float d=clamp((w.z+1.2)/3.,0.,1.);float a=mix(.95,.6,smoothstep(.0,.7,1.-abs(w.x)/4.)*smoothstep(1.,.45,d))*smoothstep(-5.,-1.,w.z);gl_FragColor=vec4(.016,.018,.028,a);}' }));
floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR_Y; floor.renderOrder = 3; SC.add(floor);
PANELS.forEach(p => { const m = p.inner.clone(); m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .55; } }); p.mirror = new THREE.Group(); p.mirror.add(m); mirror.add(p.mirror); });

/* ---------- interakce ---------- */
const ndc = new THREE.Vector2(), ray = new THREE.Raycaster(); let ptr = false, mx = 0, my = 0;
addEventListener('pointermove', e => { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)); ptr = true; });
document.addEventListener('pointerleave', () => ptr = false);
const fit = () => { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w, h); C.aspect = w / h; C.updateProjectionMatrix(); };
addEventListener('resize', fit); fit();

/* život CRM: nová poptávka každých pár sekund */
let nextLead = 3.2, li = 0, noteT = -9, chartDone = false;
function newLead() {
  const l = LEADS[li++ % LEADS.length]; S.lead = l; S.leads++; S.open++; S.rev += Math.round(l[2] * .12 / 1000) * 1000;
  DEALS[0].unshift([l[0], l[1], l[2], ['JN', 'PK', 'TM', 'LS'][li % 4], .1]); if (DEALS[0].length > 3) { const moved = DEALS[0].pop(); DEALS[1].unshift([...moved.slice(0, 4), .45]); if (DEALS[1].length > 3) DEALS[1].pop(); }
  if (li % 3 === 0) { S.won++; win.redraw(); }
  S.flash = 1; note.redraw(); noteT = 0;
}

/* ---------- smyčka ---------- */
const ease = x => 1 - Math.pow(1 - x, 4), back = x => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
let T = 0, prev = performance.now(), hov = null;
const V = new THREE.Vector3();
function frame() {
  const now = performance.now(), dt = Math.min(.05, (now - prev) / 1000); prev = now; T += dt;
  bg.material.uniforms.t.value = T; halo.material.uniforms.k.value = Math.min(1, Math.max(0, (T - .3) / 1.2)) * (.9 + .1 * Math.sin(T * 1.3));
  // rozložení: na šířku okna vpravo, text vlevo; na výšku okna nahoře
  const wide = C.aspect > 1.05, tn = Math.tan(THREE.MathUtils.degToRad(C.fov / 2));
  const span = 2.05, share = wide ? .57 : 1.12, dist = Math.max(3.4, span / (share * 2 * tn * C.aspect));
  const visW = 2 * tn * dist * C.aspect, visH = 2 * tn * dist;
  world.position.set(wide ? visW / 2 - span * .5 - visW * .035 : 0, wide ? .04 : visH * .23, 0);
  mx += ((ptr ? ndc.x : 0) - mx) * Math.min(1, dt * 2.5); my += ((ptr ? ndc.y : 0) - my) * Math.min(1, dt * 2.5);
  C.position.set(mx * .12, .05 + my * .08, dist); C.lookAt(0, 0, 0);
  world.rotation.set(-my * .07 + .02, mx * .14 - (wide ? .12 : 0), 0);
  // hover
  hov = null; if (ptr) { ray.setFromCamera(ndc, C); const h = ray.intersectObjects(PANELS.map(p => p.inner), true)[0]; hov = h && (OWN.get(h.object) || null); }
  // první graf se vykreslí s animací, pak jen při změnách
  if (!chartDone && T > 1.1) { S.chart = Math.min(1, (T - 1.1) / 1.8); main.redraw(); if (S.chart >= 1) chartDone = true; }
  nextLead -= dt; if (nextLead < 0 && chartDone) { nextLead = 4.6 + Math.random() * 2; newLead(); }
  if (S.flash > 0) { S.flash = Math.max(0, S.flash - dt * .7); main.redraw(); }
  noteT += dt;
  PANELS.forEach(p => {
    let k = 1, ex = 0;
    if (p === note) { // oznámení: vyjede, chvíli drží, zmizí
      const a = noteT < .6 ? back(noteT / .6) : noteT < 3.6 ? 1 : Math.max(0, 1 - (noteT - 3.6) / .5); k = Math.max(0, a); p.g.visible = k > .01; ex = (1 - k) * .25;
      p.inner.scale.setScalar(.6 + .4 * Math.min(1, k)); }
    else { const t = Math.min(1, Math.max(0, (T - p.delay) / 1.4)); k = ease(t); p.g.visible = t > 0; p.inner.scale.setScalar(.85 + .15 * k); }
    p.lift += ((hov === p ? 1 : 0) - p.lift) * Math.min(1, dt * 8);
    const fl = Math.sin(T * .7 + p.ph) * .012, fz = Math.sin(T * .5 + p.ph * 1.3) * .01;
    p.g.position.set(p.home.x, p.home.y + fl - (1 - k) * .15, p.home.z + fz + p.lift * .06 - (1 - k) * 1.6 - ex);
    p.inner.rotation.set((1 - k) * .4 + Math.sin(T * .4 + p.ph) * .012, Math.sin(T * .33 + p.ph) * .02 + (1 - k) * (p.home.x > 0 ? -.5 : .5), 0);
    p.inner.children[1].material.opacity = Math.min(1, k * 1.3);
    // odraz
    V.copy(p.g.position); world.localToWorld(V);
    p.mirror.visible = p.g.visible; p.mirror.position.set(V.x, 2 * FLOOR_Y - V.y, V.z); p.mirror.quaternion.copy(world.quaternion);
    p.mirror.scale.set(1, -1, 1); p.mirror.children[0].rotation.copy(p.inner.rotation); p.mirror.children[0].rotation.x *= -1; p.mirror.children[0].scale.copy(p.inner.scale);
  });
  document.body.style.cursor = hov ? 'pointer' : '';
  composer.render(dt);
  requestAnimationFrame(frame);
}
addEventListener('click', e => { if (hov && !e.target.closest('a,button')) location.href = 'index.html#kontakt'; });
(document.fonts ? Promise.race([document.fonts.load(F(600, 20)), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve()).then(() => {
  PANELS.forEach(p => p.redraw()); requestAnimationFrame(frame); });
