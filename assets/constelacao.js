/* Constelação do dia na página inicial.
   Dados em assets/constelacoes.js (window.CONSTELACOES). ?c=N (1 a 33) força uma constelação.
   Mundo do canvas: 1100x900; a figura fica centrada em (550, 445). */
(function () {
'use strict';
var DADOS = window.CONSTELACOES;
var canvas = document.getElementById('constellation-canvas');
if (!DADOS || !canvas) return;

function indiceDoDia() {
var pedido = parseInt(new URLSearchParams(location.search).get('c'), 10);
if (pedido >= 1 && pedido <= DADOS.length) return { i: pedido - 1, hoje: false };
var d = new Date();
return { i: Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) % DADOS.length, hoje: true, data: d };
}

var escolha = indiceDoDia();
var C = DADOS[escolha.i];

function texto(id, t) { var e = document.getElementById(id); if (e) e.textContent = t; }
texto('cons-kicker', escolha.hoje
  ? 'Constelação de hoje · ' + escolha.data.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })
  : 'Constelação em visualização');
texto('cons-nome', C.n);
texto('cons-nota', C.t);
var ceu = document.getElementById('constellation-sky');
if (ceu) ceu.setAttribute('aria-label', 'Constelação de ' + C.n.split(',')[0] + ', interativa. Passe o mouse ou clique para dispersá-la em poeira estelar.');

const W = 1100, H = 900, BASEX = 550, BASEY = 445;
const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
let seed = 11;
const rand = function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const stars = C.st.map(function (s) { return { x: s[0], y: s[1], r: s[2], name: s[3], lx: s[4], ly: s[5], al: s[6], ox: 0, oy: 0, vx: 0, vy: 0 }; });
const edges = C.e;
const lens = edges.map(function (e) { return Math.hypot(stars[e[0]].x - stars[e[1]].x, stars[e[0]].y - stars[e[1]].y); });
const tot = lens.reduce(function (a, b) { return a + b; }, 0);
const mkSprite = function (rgb) {
const c = document.createElement('canvas'); c.width = 48; c.height = 48;
const g = c.getContext('2d'); const gr = g.createRadialGradient(24, 24, 0, 24, 24, 24);
gr.addColorStop(0, 'rgba(' + rgb + ',1)'); gr.addColorStop(0.18, 'rgba(' + rgb + ',0.75)'); gr.addColorStop(0.5, 'rgba(' + rgb + ',0.16)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
g.fillStyle = gr; g.fillRect(0, 0, 48, 48); return c;
};
const sprites = [mkSprite('248,249,250'), mkSprite('76,201,240')];
const P = [];
for (let i = 0; i < 1100; i++) {
let hx, hy;
if (rand() < 0.24) {
const s = stars[(rand() * stars.length) | 0]; const a = rand() * 6.283; const d = Math.pow(rand(), 1.9) * (6 + s.r * 2.4);
hx = s.x + Math.cos(a) * d; hy = s.y + Math.sin(a) * d;
} else {
let q = rand() * tot, k = 0;
while (k < edges.length - 1 && q > lens[k]) { q -= lens[k]; k++; }
const A = stars[edges[k][0]], B = stars[edges[k][1]]; const t = q / lens[k];
const dx = (B.x - A.x) / lens[k], dy = (B.y - A.y) / lens[k]; const g = (rand() + rand() + rand() - 1.5) * 2.2;
hx = A.x + (B.x - A.x) * t - dy * g; hy = A.y + (B.y - A.y) * t + dx * g;
}
const kk = 14 + rand() * 22;
P.push({ hx: hx, hy: hy, x: hx, y: hy, vx: 0, vy: 0, s: 0.8 + rand() * 1.7, c: rand() < 0.42 ? 1 : 0, ph: rand(), R: 92 + 104 * Math.pow(rand(), 0.7), ang: rand() * 6.283, om: (0.14 + rand() * 0.5) * (rand() < 0.86 ? 1 : -0.6), k: kk, d: 4.4 + rand() * 2.4, delay: rand() * 0.38, mode: false });
}
const dust = [];
for (let i = 0; i < 315; i++) dust.push({ x: rand() * W, y: rand() * H, r: 0.3 + rand() * 0.9, ph: rand() * 6.283, z: 0.2 + rand() });
let lastDraw = 0, hover = false, changeAt = 0, px = BASEX, py = BASEY, cx = BASEX, cy = BASEY, kh = 0, ks = 0, estouroAte = 0, calmaAte = 0, last = 0, dpr = 1, visible = true;
const toWorld = function (e) { const r = canvas.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * W; py = (e.clientY - r.top) / r.height * H; };
/* O toque não tem "passar por cima": no celular quem age é o estouro, logo ao encostar o dedo.
   Depois de um estouro, o mouse espera a figura se refazer antes de voltar a dispersá-la. */
const onEnter = function (e) { if (e.pointerType === 'touch' || performance.now() < calmaAte) return; toWorld(e); if (!hover) { hover = true; changeAt = performance.now(); } };
const onLeave = function () { if (hover) { hover = false; changeAt = performance.now(); } };
const host = canvas.parentNode;
/* Clique ou toque: tudo é lançado para longe do ponto tocado e depois volta ao lugar.
   Usa pointerdown porque o navegador cancela o click quando o dedo escorrega um pouco.
   Com "Reduzir movimento" ligado o estouro continua (é a pessoa que o pede), só que mais curto. */
const FORCA = reduce ? 0.5 : 1;
const estoura = function (e) {
const agora = performance.now();
toWorld(e); cx = px; cy = py;
hover = false; estouroAte = agora + 850; calmaAte = agora + 2600; changeAt = estouroAte;
const lanca = function (o, x, y, forca) {
const a = Math.atan2(y - py, x - px) + (Math.random() - 0.5) * 1.1;
const v = FORCA * forca * (0.35 + Math.random()) * (0.6 + 0.4 * Math.exp(-Math.hypot(x - px, y - py) / 260));
o.vx += Math.cos(a) * v; o.vy += Math.sin(a) * v;
};
for (let i = 0; i < P.length; i++) lanca(P[i], P[i].x, P[i].y, 1150);
for (let i = 0; i < stars.length; i++) lanca(stars[i], stars[i].x + stars[i].ox, stars[i].y + stars[i].oy, 620);
};
let ultimo = -1e4;
host.addEventListener('pointerdown', function (e) { if (e.button > 0 || e.isPrimary === false) return; ultimo = performance.now(); estoura(e); });
/* Reserva para navegadores ou leitores de tela que só enviam o click. */
host.addEventListener('click', function (e) { if (performance.now() - ultimo > 1000) { ultimo = performance.now(); estoura(e); } });
host.addEventListener('pointerenter', onEnter);
host.addEventListener('pointermove', onEnter);
host.addEventListener('pointerleave', onLeave);
host.addEventListener('pointercancel', onLeave);
if (window.IntersectionObserver) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(canvas);
const ctx = canvas.getContext('2d');

/* Tamanho do bitmap acompanha a largura exibida (no máximo 1,5x de densidade). */
const ajustar = function () {
dpr = Math.min(1.5, window.devicePixelRatio || 1);
const w = canvas.clientWidth;
if (!w) return;
canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * dpr * H / W);
};
if (window.ResizeObserver) new ResizeObserver(ajustar).observe(canvas); else window.addEventListener('resize', ajustar);
ajustar();

const frame = function (now) {
requestAnimationFrame(frame);
if (!visible || document.hidden) { last = now; return; }
const estouro = now < estouroAte, desfeita = hover || estouro;
if (!desfeita && now > calmaAte && kh < 0.02 && now - lastDraw < 32) return;
lastDraw = now;
/* Em aparelho lento os quadros demoram: a física anda em vários passos curtos para o movimento ter o mesmo alcance. */
const dt = Math.min(0.2, Math.max(0.001, (now - (last || now)) / 1000)); last = now;
const passos = Math.ceil(dt / 0.033), h = dt / passos;
const t = now / 1000;
if (!canvas.width) return;
const sc = canvas.width / W;
ctx.setTransform(sc, 0, 0, sc, 0, 0);
ctx.clearRect(0, 0, W, H);
kh += ((desfeita ? 1 : 0) - kh) * (1 - Math.exp(-(estouro ? 10 : 3.4) * dt));
ks += ((hover ? 0.7 : estouro ? 0.2 : 0) - ks) * (1 - Math.exp(-3.4 * dt));
const tcx = desfeita ? BASEX + (px - BASEX) * 0.62 : BASEX, tcy = desfeita ? BASEY + (py - BASEY) * 0.62 : BASEY;
const f = 1 - Math.exp(-(hover ? 4.5 : 2.2) * dt);
cx += (tcx - cx) * f; cy += (tcy - cy) * f;
ctx.globalCompositeOperation = 'source-over';
for (let i = 0; i < dust.length; i++) {
const d = dust[i]; const tw = 0.45 + 0.55 * Math.sin(t * (0.7 + d.z) + d.ph);
ctx.globalAlpha = 0.18 + 0.5 * tw * d.z;
ctx.fillStyle = d.z > 0.9 ? '#4CC9F0' : '#F8F9FA';
ctx.beginPath(); ctx.arc(d.x + (cx - BASEX) * d.z * 0.05, d.y + (cy - BASEY) * d.z * 0.05, d.r, 0, 6.283); ctx.fill();
}
if (kh > 0.01) {
const hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 230);
hg.addColorStop(0, 'rgba(76,201,240,' + (0.2 * kh).toFixed(3) + ')'); hg.addColorStop(0.55, 'rgba(76,201,240,' + (0.06 * kh).toFixed(3) + ')'); hg.addColorStop(1, 'rgba(76,201,240,0)');
ctx.globalAlpha = 1; ctx.fillStyle = hg; ctx.fillRect(0, 0, W, H);
}
const la = 1 - kh;
if (la > 0.02) {
ctx.globalAlpha = 0.5 * la; ctx.strokeStyle = '#F8F9FA'; ctx.lineWidth = 1; ctx.beginPath();
for (let i = 0; i < edges.length; i++) { ctx.moveTo(stars[edges[i][0]].x, stars[edges[i][0]].y); ctx.lineTo(stars[edges[i][1]].x, stars[edges[i][1]].y); }
ctx.stroke();
}
ctx.globalCompositeOperation = 'lighter';
const sa = 1 - ks;
for (let i = 0; i < stars.length; i++) {
const s = stars[i]; const pulse = 1 + 0.12 * Math.sin(t * 1.6 + i * 1.7);
for (let n = 0; n < passos; n++) {
if (estouro) { const q = Math.exp(-2.6 * h); s.vx *= q; s.vy *= q; }
else { s.vx += (-s.ox * 22 - s.vx * 8) * h; s.vy += (-s.oy * 22 - s.vy * 8) * h; }
s.ox += s.vx * h; s.oy += s.vy * h;
}
const sx = s.x + s.ox, sy = s.y + s.oy;
ctx.globalAlpha = 0.85 * sa; const gs = s.r * 9 * pulse; ctx.drawImage(sprites[1], sx - gs, sy - gs, gs * 2, gs * 2);
ctx.globalAlpha = sa; const cs = s.r * 4; ctx.drawImage(sprites[0], sx - cs, sy - cs, cs * 2, cs * 2);
}
const cT = Math.cos(-0.38), sT = Math.sin(-0.38);
const ms = reduce ? 0 : 1;
for (let i = 0; i < P.length; i++) {
const p = P[i];
if (!reduce && p.mode !== hover && now - changeAt > p.delay * 1000) p.mode = hover;
p.ang += p.om * dt * (p.mode ? 1 : 0.2) * (reduce ? 0.25 : 1);
const solta = estouro || (!hover && now < calmaAte && now - estouroAte < p.delay * 1000);
let tx, ty;
if (p.mode) {
const rr = p.R * (1 + 0.07 * Math.sin(t * 1.2 + p.ph * 9));
const ox = Math.cos(p.ang) * rr, oy = Math.sin(p.ang) * rr * 0.84;
tx = cx + ox * cT - oy * sT; ty = cy + ox * sT + oy * cT;
} else {
tx = p.hx + Math.sin(t * 0.6 + p.ph * 7) * 0.8 * ms; ty = p.hy + Math.cos(t * 0.5 + p.ph * 5) * 0.8 * ms;
}
for (let n = 0; n < passos; n++) {
let ax = (tx - p.x) * p.k - p.vx * (p.mode ? p.d : p.d + 2.2);
let ay = (ty - p.y) * p.k - p.vy * (p.mode ? p.d : p.d + 2.2);
if (p.mode) { ax += Math.sin(t * 0.9 + p.ph * 6) * 11 * ms; ay += Math.cos(t * 1.1 + p.ph * 4) * 11 * ms; }
if (solta) { ax = -2.6 * p.vx; ay = -2.6 * p.vy; }
p.vx += ax * h; p.vy += ay * h; p.x += p.vx * h; p.y += p.vy * h;
}
const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
const tw = 0.78 + 0.22 * Math.sin(t * 2.1 + p.ph * 10);
const a = (p.mode ? 0.62 : 0.5) * tw + Math.min(0.4, sp / 380) + (reduce ? 0.5 * kh : 0);
const sz = p.s * (2.8 + Math.min(1.4, sp / 260));
ctx.globalAlpha = Math.min(1, a);
ctx.drawImage(sprites[p.c], p.x - sz, p.y - sz, sz * 2, sz * 2);
}
ctx.globalCompositeOperation = 'source-over';
if (la > 0.02) {
ctx.font = '400 14px Inter, system-ui, sans-serif'; ctx.fillStyle = '#F8F9FA'; ctx.globalAlpha = 0.78 * la;
for (let i = 0; i < stars.length; i++) { if (!stars[i].name) continue; ctx.textAlign = stars[i].al; ctx.fillText(stars[i].name, stars[i].x + stars[i].lx, stars[i].y + stars[i].ly); }
}
ctx.globalAlpha = 1;
};
requestAnimationFrame(frame);
})();
