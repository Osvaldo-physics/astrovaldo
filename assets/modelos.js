"use strict";
/* =====================================================================
   NÚCLEO: utilidades matemáticas, dados dos planetas e primitivas de desenho
   ===================================================================== */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const fmt = (n, d = 1) => n.toFixed(d).replace(".", ",");
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a)); // reduz um ângulo para (−π, π]
const REDUCED = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

// Gerador pseudoaleatório com semente: o campo de estrelas é sempre o mesmo
function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Equação de Kepler  M = E − e·sen E  resolvida por Newton-Raphson
function solveKepler(M, e) {
  M = wrapPi(M);
  let E = e < 0.8 ? M : M + 0.85 * e * Math.sign(Math.sin(M) || 1);
  for (let i = 0; i < 40; i++) {
    const f = E - e * Math.sin(E) - M;
    const d = f / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return E;
}

// Interseção de dois círculos (usada para mostrar que as órbitas de Tycho se cruzam)
function circleX(c1, r1, c2, r2) {
  const dx = c2[0] - c1[0], dy = c2[1] - c1[1], d = Math.hypot(dx, dy);
  if (d === 0 || d > r1 + r2 || d < Math.abs(r1 - r2)) return [];
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const mx = c1[0] + a * dx / d, my = c1[1] + a * dy / d;
  return [[mx + h * dy / d, my - h * dx / d], [mx - h * dy / d, my + h * dx / d]];
}

/* ---------- Dados dos planetas (valores reais, períodos siderais em anos) ----------
   f = fase inicial arbitrária (longitude média em t = 0).
   Marte é ajustado para que a oposição (e o laço retrógrado) ocorra em t = 0,5 ano. */
const PLANETS = [
  { n: "Mercúrio", a: 0.387, T: 0.2408, c: "#b9b2a8", r: 3, f: 0.6 },
  { n: "Vênus", a: 0.723, T: 0.6152, c: "#f3e0b5", r: 4.2, f: 2.4 },
  { n: "Terra", a: 1.0, T: 1.0, c: "#3b82d6", r: 5, f: 4.0 },
  { n: "Marte", a: 1.524, T: 1.8809, c: "#e0603a", r: 4, f: 0 },
  { n: "Júpiter", a: 5.203, T: 11.862, c: "#e5c49a", r: 7.5, f: 1.2 },
  { n: "Saturno", a: 9.537, T: 29.457, c: "#e8d39a", r: 6.5, f: 5.2 },
];
const P_EARTH = PLANETS[2], P_VENUS = PLANETS[1], P_MARS = PLANETS[3];
P_MARS.f = P_EARTH.f + Math.PI * (1 - 1 / P_MARS.T);   // oposição em t = 0,5 ano
const helioAngle = (p, t) => p.f + TAU * t / p.T;       // t em anos
const helioPos = (p, t) => { const th = helioAngle(p, t); return [p.a * Math.cos(th), p.a * Math.sin(th)]; };

/* ---------- Fundo: campo de estrelas pré-desenhado em canvas fora da tela ---------- */
function makeStarfield(w, h, dpr, seed) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr));
  const g = c.getContext("2d");
  g.scale(dpr, dpr);
  g.fillStyle = "#04060c"; g.fillRect(0, 0, w, h);
  const r = rng(seed);
  const neb = g.createRadialGradient(w * 0.75, h * 0.2, 0, w * 0.75, h * 0.2, Math.max(w, h) * 0.9);
  neb.addColorStop(0, "rgba(70,95,170,0.13)"); neb.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = neb; g.fillRect(0, 0, w, h);
  const n = Math.round(w * h / 1400);
  for (let i = 0; i < n; i++) {
    const big = r() > 0.94;
    const s = big ? 0.8 + r() * 0.9 : 0.25 + r() * 0.6;
    g.globalAlpha = big ? 0.75 + r() * 0.25 : 0.25 + r() * 0.45;
    g.fillStyle = r() > 0.85 ? "#ffe8c9" : r() > 0.7 ? "#cfe3ff" : "#ffffff";
    g.beginPath(); g.arc(r() * w, r() * h, s, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  return c;
}

/* ---------- Primitivas de desenho ---------- */
function sphere(ctx, x, y, r, color, glow = 0) {
  if (glow) {
    const gg = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * glow);
    gg.addColorStop(0, color + "66"); gg.addColorStop(1, color + "00");
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, r * glow, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  const sh = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
  sh.addColorStop(0, "rgba(255,255,255,0.35)"); sh.addColorStop(0.55, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
function sun(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4.5);
  g.addColorStop(0, "rgba(255,214,120,0.75)"); g.addColorStop(0.25, "rgba(255,170,60,0.25)"); g.addColorStop(1, "rgba(255,140,40,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4.5, 0, TAU); ctx.fill();
  const c = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
  c.addColorStop(0, "#fff7d6"); c.addColorStop(0.6, "#ffd25e"); c.addColorStop(1, "#ff9d2e");
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
function earth(ctx, x, y, r, glow = 2.2) {
  sphere(ctx, x, y, r, "#3b82d6", glow);
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  ctx.fillStyle = "rgba(90,190,120,0.9)";
  ctx.beginPath(); ctx.ellipse(x - r * 0.25, y - r * 0.15, r * 0.35, r * 0.5, 0.5, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + r * 0.35, y + r * 0.3, r * 0.3, r * 0.22, -0.4, 0, TAU); ctx.fill();
  const sh = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
  sh.addColorStop(0, "rgba(255,255,255,0.3)"); sh.addColorStop(0.6, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = sh; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  ctx.restore();
}
function label(ctx, text, x, y, color = "#cfd8ea", align = "left", size = 12, weight = 600) {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(4,6,12,0.88)"; ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}
function hud(ctx, lines, x = 12, y = 16) {
  let k = 0;
  lines.forEach((l) => { if (!l || !l.t) return; label(ctx, l.t, x, y + k * 17, l.c || "#dfe6f3", "left", l.s || 12.5, l.w || 600); k++; });
}
function arrow(ctx, x1, y1, x2, y2, color, width = 2, head = 8) {
  const a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1);
  if (L < 1) return;
  const hd = Math.min(head, L * 0.6);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * hd * 0.8, y2 - Math.sin(a) * hd * 0.8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(a - 0.42) * hd, y2 - Math.sin(a - 0.42) * hd);
  ctx.lineTo(x2 - Math.cos(a + 0.42) * hd, y2 - Math.sin(a + 0.42) * hd);
  ctx.closePath(); ctx.fill();
}
function circle(ctx, x, y, r, stroke, width = 1, dash = null) {
  ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.setLineDash(dash || []);
  ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); ctx.stroke(); ctx.setLineDash([]);
}
function line(ctx, x1, y1, x2, y2, color, width = 1, dash = null) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash || []);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
}
function drawTrail(ctx, pts, color, width = 1.6, colorFn = null) {
  if (pts.length < 2) return;
  ctx.lineWidth = width; ctx.lineCap = "round"; ctx.setLineDash([]);
  for (let i = 1; i < pts.length; i++) {
    const a = i / pts.length;
    ctx.strokeStyle = colorFn ? colorFn(pts[i], a) : color;
    ctx.globalAlpha = 0.15 + 0.85 * a;
    ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function panel(ctx, x, y, w, h, fill = "rgba(10,15,26,0.82)", stroke = "#1f2b42") {
  ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

/* Faixa do "céu visto da Terra": longitude de Marte (leste → à direita).
   Mostra que Ptolomeu, Copérnico e Tycho prevêem o MESMO movimento no céu. */
function drawSky(ctx, w, y0, strip, sky, lam, retro, title) {
  const sw = w - 24, hh = strip - 12;
  panel(ctx, 12, y0, sw, hh, "rgba(13,19,32,0.92)");
  const LX = (l) => 12 + ((l % TAU + TAU) % TAU) / TAU * sw;
  for (let d = 0; d < 360; d += 30) { ctx.fillStyle = "rgba(148,162,187,0.35)"; ctx.fillRect(LX(d * Math.PI / 180), y0 + hh - 9, 1, 6); }
  sky.forEach((q, i) => {
    ctx.globalAlpha = 0.15 + 0.85 * i / sky.length;
    ctx.fillStyle = q[1] ? "#ff6b6b" : "#f2b56b";
    ctx.beginPath(); ctx.arc(LX(q[0]), y0 + 24, 1.7, 0, TAU); ctx.fill();
  });
  ctx.globalAlpha = 1;
  sphere(ctx, LX(lam), y0 + 24, 4.5, retro ? "#ff5a4a" : "#e0603a");
  label(ctx, title, 18, y0 + 9, "#a0aec8", "left", 10.5);
}

/* =====================================================================
   1 — ARISTÓTELES: esferas homocêntricas, Terra imóvel, dois mundos
   Cada astro: θ(t) = θ₀ + 2πt/T (para leste). Vênus e Mercúrio oscilam em torno
   do Sol (elongação máx. ≈ 46° e ≈ 23°). Rotação diária opcional: todo o céu
   gira −2π por dia (para oeste), arrastado pela esfera das estrelas fixas.
   ===================================================================== */
const Aristoteles = {
  seed: 11,
  // Ordem de baixo para cima (Aristóteles, Metafísica Λ 8): Lua, Sol, Vênus, Mercúrio, Marte, Júpiter, Saturno
  bodies: [
    { n: "Lua", T: 27.32, c: "#d9d6cf", r: 4.5, f: 0.3 },
    { n: "Sol", T: 365.25, c: "#ffcf5a", r: 7, f: 2.1, sun: true },
    { n: "Vênus", T: 365.25, c: "#f3e0b5", r: 3.6, f: 2.1, osc: { amp: 0.80, Ts: 583.9, ph: 1.0 } },
    { n: "Mercúrio", T: 365.25, c: "#b9b2a8", r: 3, f: 2.1, osc: { amp: 0.40, Ts: 115.9, ph: 2.2 } },
    { n: "Marte", T: 686.98, c: "#e0603a", r: 3.8, f: 4.4 },
    { n: "Júpiter", T: 4332.6, c: "#e5c49a", r: 5.5, f: 0.9 },
    { n: "Saturno", T: 10759.2, c: "#e8d39a", r: 4.8, f: 5.6 },
  ],
  stars: Array.from({ length: 70 }, (_, i) => { const r = rng(900 + i); return { a: r() * TAU, d: r(), s: 0.5 + r() * 1.1 }; }),
  reset(s) { s.t = 0; s.daily = s.daily ?? false; s.spheres = s.spheres ?? true; s.legend = s.legend ?? true; },
  controls(s) {
    return [
      { type: "toggle", label: "Rotação diária", get: () => s.daily, set: (v) => { s.daily = v; } },
      { type: "toggle", label: "Mostrar as esferas", get: () => s.spheres, set: (v) => { s.spheres = v; } },
      { type: "toggle", label: "Legenda dos dois mundos", get: () => s.legend, set: (v) => { s.legend = v; } },
    ];
  },
  update(s, dt) { s.t += dt * (s.daily ? 0.35 : 25); }, // dias por segundo
  draw(ctx, w, h, s) {
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.46, N = this.bodies.length;
    const radius = (k) => R * (0.2 + 0.7 * k / (N - 1));
    const spin = s.daily ? -TAU * s.t : 0;       // sentido horário = para oeste

    // Esfera das estrelas fixas (borda externa)
    ctx.fillStyle = "rgba(108,196,255,0.06)";
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.arc(cx, cy, R * 0.94, 0, TAU, true); ctx.fill();
    for (const st of this.stars) {
      const a = st.a + spin, rr = R * (0.945 + st.d * 0.05);
      ctx.fillStyle = "rgba(220,235,255,0.8)";
      ctx.beginPath(); ctx.arc(cx + rr * Math.cos(a), cy - rr * Math.sin(a), st.s, 0, TAU); ctx.fill();
    }
    // Esferas cristalinas, todas com o mesmo centro (homocêntricas)
    if (s.spheres) {
      for (let k = N - 1; k >= 0; k--) {
        ctx.fillStyle = k % 2 ? "rgba(76,201,240,0.045)" : "rgba(108,196,255,0.04)";
        ctx.beginPath(); ctx.arc(cx, cy, radius(k) + R * 0.055, 0, TAU); ctx.fill();
        circle(ctx, cx, cy, radius(k), "rgba(76,201,240,0.30)", 1);
      }
    } else {
      for (let k = 0; k < N; k++) circle(ctx, cx, cy, radius(k), "rgba(76,201,240,0.15)", 1, [2, 4]);
    }
    // Fronteira: o mundo sublunar termina na esfera da Lua
    const rb = radius(0) - R * 0.035;
    const sub = ctx.createRadialGradient(cx, cy, 0, cx, cy, rb);
    sub.addColorStop(0, "rgba(90,200,150,0.22)"); sub.addColorStop(1, "rgba(90,200,150,0.06)");
    ctx.fillStyle = sub; ctx.beginPath(); ctx.arc(cx, cy, rb, 0, TAU); ctx.fill();
    circle(ctx, cx, cy, rb, "rgba(124,255,178,0.85)", 1.6, [5, 4]);

    earth(ctx, cx, cy, Math.max(6, R * 0.075));
    label(ctx, "Terra (imóvel)", cx, cy + R * 0.075 + 12, "#9fd0ff", "center", 11.5);

    // Astros: posição = (r·cos θ, r·sen θ)
    this.bodies.forEach((b, k) => {
      let th = b.f + TAU * s.t / b.T + spin;
      if (b.osc) th += b.osc.amp * Math.sin(TAU * s.t / b.osc.Ts + b.osc.ph);
      const x = cx + radius(k) * Math.cos(th), y = cy - radius(k) * Math.sin(th);
      if (b.sun) sun(ctx, x, y, b.r); else sphere(ctx, x, y, b.r, b.c, 1.8);
      label(ctx, b.n, x + b.r + 4, y - b.r - 2, "#e8eef9", "left", 11.5);
    });
    label(ctx, "estrelas fixas", cx, cy - R * 0.97 + 1, "#a9c7ef", "center", 10.5);
    if (s.legend) {
      ctx.fillStyle = "rgba(124,255,178,.95)"; ctx.fillRect(12, h - 46, 9, 9);
      label(ctx, "mundo sublunar: 4 elementos, tudo muda", 27, h - 41, "#cfe9dc", "left", 11);
      ctx.fillStyle = "rgba(76,201,240,.95)"; ctx.fillRect(12, h - 28, 9, 9);
      label(ctx, "mundo supralunar: éter, perfeito e eterno", 27, h - 23, "#f6e3c6", "left", 11);
    }
    const hh = Math.floor((s.t % 1) * 24);
    hud(ctx, [
      { t: s.daily ? `Dia ${Math.floor(s.t)} · ${hh} h` : `Dia ${fmt(s.t, 0)}`, c: "#f2b56b", w: 700 },
      { t: s.daily ? "todo o céu gira para oeste, em 24 h" : "cada esfera gira no seu próprio ritmo", c: "#a0aec8" },
    ]);
  },
};

/* =====================================================================
   2 — PTOLOMEU: deferente + epiciclo + equante (Marte)
   Excêntrico: o centro C do deferente fica deslocado da Terra (|EC| = e·R).
   Equante Q: ponto simétrico a E em relação a C (|CQ| = |EC|). O centro D do
   epiciclo gira com ângulo UNIFORME visto de Q:  θ = θ₀ + 2πt/T_d,
   e D está sobre o deferente:  D = Q + ρ·(cos θ, sen θ),  |D − C| = R.
   O planeta fica no epiciclo, com o raio D→P sempre paralelo à direção Terra→Sol.
   ===================================================================== */
const Ptolomeu = {
  seed: 23,
  Rd: 1.524, re: 1.0, Td: 686.98, Te: 365.25, apog: 2.0, // apogeu a ≈ 115° (Almagesto)
  reset(s) {
    s.t = 0; s.e = s.e ?? 0.10; s.equant = s.equant ?? true; s.showTrail = s.showTrail ?? true;
    this.calibrate(s);
  },
  // Escolhe a fase do Sol para que Marte esteja em oposição em t = 0,5 ano
  calibrate(s) {
    const tOpp = 0.5 * this.Te, d = this.deferent(s, tOpp);
    s.sunPh = Math.atan2(d.D[1], d.D[0]) + Math.PI - TAU * tOpp / this.Te;
    s.trail = []; s.sky = []; s.lastSample = -99; s.retro = false;
    const p = this.pos(s, s.t); s.lam = Math.atan2(p.P[1], p.P[0]);
  },
  deferent(s, t) {
    const R = this.Rd, e = s.e * R, cw = Math.cos(this.apog), sw = Math.sin(this.apog);
    const C = [e * cw, e * sw], Q = [2 * e * cw, 2 * e * sw];
    const th = P_MARS.f + TAU * t / this.Td, u = [Math.cos(th), Math.sin(th)];
    let D;
    if (s.equant) {
      const d = [Q[0] - C[0], Q[1] - C[1]], ud = u[0] * d[0] + u[1] * d[1], dd = d[0] * d[0] + d[1] * d[1];
      const rho = -ud + Math.sqrt(ud * ud - dd + R * R);
      D = [Q[0] + rho * u[0], Q[1] + rho * u[1]];
    } else D = [C[0] + R * u[0], C[1] + R * u[1]];
    return { D, C, Q };
  },
  pos(s, t) {
    const d = this.deferent(s, t), te = s.sunPh + TAU * t / this.Te, S = [Math.cos(te), Math.sin(te)];
    return { ...d, P: [d.D[0] + this.re * S[0], d.D[1] + this.re * S[1]], S };
  },
  controls(s) {
    return [
      { type: "range", label: "Excentricidade", min: 0, max: 0.2, step: 0.01, get: () => s.e, set: (x) => { s.e = x; this.calibrate(s); }, fmt: (x) => fmt(x, 2) + " R" },
      { type: "toggle", label: "Equante", get: () => s.equant, set: (v) => { s.equant = v; this.calibrate(s); } },
      { type: "toggle", label: "Rastro de Marte", get: () => s.showTrail, set: (v) => { s.showTrail = v; } },
    ];
  },
  update(s, dt) {
    s.t += dt * 40; // dias por segundo
    const p = this.pos(s, s.t), lam = Math.atan2(p.P[1], p.P[0]);
    const q = this.pos(s, s.t + 0.5), lam2 = Math.atan2(q.P[1], q.P[0]);
    s.retro = wrapPi(lam2 - lam) < 0; s.lam = lam;
    if (s.t - s.lastSample > 2) {
      s.lastSample = s.t;
      s.trail.push([p.P[0], p.P[1], s.retro]); s.sky.push([lam, s.retro]);
      if (s.trail.length > 520) s.trail.shift();
      if (s.sky.length > 200) s.sky.shift();
    }
  },
  draw(ctx, w, h, s) {
    const strip = 54, oh = h - strip, cx = w / 2, cy = oh / 2, k = Math.min(w, oh) * 0.47 / 2.9;
    const X = (v) => cx + v[0] * k, Y = (v) => cy - v[1] * k;
    const p = this.pos(s, s.t), eps = s.e * this.Rd;

    circle(ctx, cx, cy, k, "rgba(255,207,90,0.25)", 1, [3, 5]);                   // trajeto do Sol
    circle(ctx, X(p.C), Y(p.C), this.Rd * k, "rgba(76,201,240,0.55)", 1.4, [6, 5]); // deferente
    circle(ctx, X(p.D), Y(p.D), this.re * k, "rgba(108,196,255,0.6)", 1.3);          // epiciclo
    if (s.showTrail) drawTrail(ctx, s.trail.map((q) => [cx + q[0] * k, cy - q[1] * k, q[2]]), null, 1.8, (q) => (q[2] ? "#ff6b6b" : "#f2b56b"));

    const ang = Math.atan2(p.P[1], p.P[0]);
    line(ctx, cx, cy, cx + Math.cos(ang) * 2000, cy - Math.sin(ang) * 2000, "rgba(255,255,255,0.13)", 1);
    line(ctx, X(p.C), Y(p.C), X(p.D), Y(p.D), "rgba(76,201,240,0.85)", 1.4);       // raio do deferente
    line(ctx, X(p.D), Y(p.D), X(p.P), Y(p.P), "rgba(108,196,255,0.95)", 1.4);        // raio do epiciclo
    if (s.equant && eps > 0.004) line(ctx, X(p.Q), Y(p.Q), X(p.D), Y(p.D), "rgba(124,255,178,0.75)", 1.3, [4, 4]); // direção vista do equante

    sun(ctx, X(p.S), Y(p.S), 6);
    label(ctx, "Sol", X(p.S) + 9, Y(p.S) - 9, "#ffd98a", "left", 11);
    ctx.fillStyle = "#6cc4ff"; ctx.beginPath(); ctx.arc(X(p.D), Y(p.D), 2.5, 0, TAU); ctx.fill();
    if (eps > 0.004) {
      label(ctx, "+ C", X(p.C) + 3, Y(p.C) + 12, "#f2b56b", "left", 10.5);
      ctx.fillStyle = s.equant ? "#7cffb2" : "#5b6b86";
      ctx.beginPath(); ctx.moveTo(X(p.Q), Y(p.Q) - 4); ctx.lineTo(X(p.Q) + 4, Y(p.Q)); ctx.lineTo(X(p.Q), Y(p.Q) + 4); ctx.lineTo(X(p.Q) - 4, Y(p.Q)); ctx.closePath(); ctx.fill();
      label(ctx, s.equant ? "Q equante" : "Q", X(p.Q) + 6, Y(p.Q) - 9, s.equant ? "#7cffb2" : "#7f8fab", "left", 10.5);
    }
    earth(ctx, cx, cy, 8);
    sphere(ctx, X(p.P), Y(p.P), 5, s.retro ? "#ff5a4a" : "#e0603a", 2);
    label(ctx, "Marte", X(p.P) + 8, Y(p.P) + 10, "#ffb4a2", "left", 11.5);
    label(ctx, "deferente", X(p.C) + this.Rd * k * 0.71 + 6, Y(p.C) - this.Rd * k * 0.71, "rgba(76,201,240,.95)", "left", 10.5);
    label(ctx, "epiciclo", X(p.D), Y(p.D) - this.re * k - 8, "rgba(108,196,255,.95)", "center", 10.5);

    drawSky(ctx, w, oh + 6, strip, s.sky, s.lam, s.retro, "Céu visto da Terra (longitude de Marte) · leste →");
    const dist = Math.hypot(p.P[0], p.P[1]);
    hud(ctx, [
      { t: `Dia ${fmt(s.t, 0)}`, c: "#f2b56b", w: 700 },
      s.retro ? { t: "◀ MOVIMENTO RETRÓGRADO", c: "#ff7a7a", w: 800 } : { t: "movimento direto ▶", c: "#a0aec8" },
      { t: `distância Terra–Marte: ${fmt(dist, 2)} UA (brilho ${dist < 1.1 ? "alto" : dist < 1.8 ? "médio" : "baixo"})`, c: "#dfe6f3" },
    ]);
  },
};

/* =====================================================================
   3 e 4 — COPÉRNICO e TYCHO: mesmo motor, referenciais diferentes
   Geometria heliocêntrica real (círculos, períodos siderais, escala linear).
   Referencial misto:  X(P) = P_helio − τ·Terra_helio
     τ = 0 → Sol fixo (Copérnico);   τ = 1 → Terra fixa (Tycho).
   As posições RELATIVAS são idênticas nos dois: por isso os dois modelos
   prevêem o mesmo céu (faixa inferior) e a mesma volta retrógrada de Marte.
   Epiciclo de correção (só Marte, 1ª ordem em e): círculo de raio a com centro
   deslocado 1,5·a·e do Sol + epiciclo de raio a·e/2 girando a 2× (e ampliado).
   ===================================================================== */
const MARS_E = 0.0934, MARS_VARPI = 5.864, CORR_G = 1.6;
function makeSolar(cfg) {
  return {
    seed: cfg.seed,
    reset(s) {
      s.t = 0; s.trail = []; s.sky = []; s.last = -1; s.retro = false; s.spin = s.spin ?? 0;
      s.tau = s.tau ?? cfg.tau0; s.tauT = s.tauT ?? cfg.tau0;
      s.range = s.range ?? cfg.range0; s.rangeT = s.rangeT ?? cfg.range0;
      s.showTrail = s.showTrail ?? true; s.sight = s.sight ?? cfg.sight; s.showSky = s.showSky ?? true;
      s.rot = s.rot ?? false; s.corr = s.corr ?? false;
      const g = this.geo(s, 0); s.lam = g.lam;
    },
    controls(s) {
      const c = [
        { type: "seg", label: "Referencial", options: [{ id: "sun", label: "☀ Sol fixo" }, { id: "earth", label: "🌍 Terra fixa" }], get: () => (s.tauT > 0.5 ? "earth" : "sun"), set: (id) => { s.tauT = id === "earth" ? 1 : 0; } },
        { type: "range", label: "Alcance", min: 2.8, max: 11, step: 0.1, get: () => s.rangeT, set: (x) => { s.rangeT = x; s.range = x; }, fmt: (x) => fmt(x, 1) + " UA" },
        { type: "button", label: "Só até Marte", action: () => { s.rangeT = 2.8; } },
        { type: "button", label: "Ver Júpiter e Saturno", action: () => { s.rangeT = 11; } },
        { type: "sep" },
        { type: "toggle", label: "Rastro de Marte", get: () => s.showTrail, set: (v) => { s.showTrail = v; } },
        { type: "toggle", label: "Linha Terra → Marte", get: () => s.sight, set: (v) => { s.sight = v; } },
        { type: "toggle", label: "Céu visto da Terra", get: () => s.showSky, set: (v) => { s.showSky = v; } },
      ];
      if (cfg.rotation) c.push({ type: "toggle", label: "Rotação da Terra", get: () => s.rot, set: (v) => { s.rot = v; } });
      if (cfg.correction) c.push({ type: "toggle", label: "Epiciclo de correção", get: () => s.corr, set: (v) => { s.corr = v; s.trail = []; s.sky = []; } });
      return c;
    },
    tween(s, dt) { // suaviza a troca de referencial e o zoom, mesmo com a simulação pausada
      const f = 1 - Math.exp(-dt * 5);
      s.tau += (s.tauT - s.tau) * f; s.range += (s.rangeT - s.range) * f;
      if (Math.abs(s.tauT - s.tau) < 0.001) s.tau = s.tauT;
    },
    marsParts(s, t) {
      const p = P_MARS, th = helioAngle(p, t);
      if (!s.corr) { const D = [p.a * Math.cos(th), p.a * Math.sin(th)]; return { C: [0, 0], D, P: D, er: 0 }; }
      const ge = CORR_G * MARS_E, M = th - MARS_VARPI, off = -1.5 * p.a * ge;
      const C = [off * Math.cos(MARS_VARPI), off * Math.sin(MARS_VARPI)];
      const D = [C[0] + p.a * Math.cos(th), C[1] + p.a * Math.sin(th)];
      const er = 0.5 * p.a * ge, a2 = 2 * M + MARS_VARPI;
      return { C, D, P: [D[0] + er * Math.cos(a2), D[1] + er * Math.sin(a2)], er };
    },
    planetPos(s, p, t) { return p === P_MARS ? this.marsParts(s, t).P : helioPos(p, t); },
    geo(s, t) { // longitude geocêntrica de Marte
      const E = helioPos(P_EARTH, t), M = this.marsParts(s, t).P;
      return { lam: Math.atan2(M[1] - E[1], M[0] - E[0]), E, M };
    },
    update(s, dt) {
      s.t += dt * 0.1; // anos por segundo
      if (s.rot) s.spin += dt * 1.3;
      const g = this.geo(s, s.t), g2 = this.geo(s, s.t + 0.002);
      s.retro = wrapPi(g2.lam - g.lam) < 0; s.lam = g.lam;
      if (s.t - s.last > 0.006) {
        s.last = s.t;
        s.trail.push({ m: g.M, e: g.E, r: s.retro }); s.sky.push([g.lam, s.retro]);
        if (s.trail.length > 800) s.trail.shift();
        if (s.sky.length > 260) s.sky.shift();
      }
    },
    draw(ctx, w, h, s) {
      const strip = s.showSky ? 54 : 0, oh = h - strip, cx = w / 2, cy = oh / 2, k = Math.min(w, oh) * 0.47 / s.range;
      const tau = s.tau, Eh = helioPos(P_EARTH, s.t), sh = [tau * Eh[0], tau * Eh[1]];
      const X = (v) => cx + (v[0] - sh[0]) * k, Y = (v) => cy - (v[1] - sh[1]) * k;
      const sx = X([0, 0]), sy = Y([0, 0]);

      // Trajetos: o do Sol (raio τ) e o da Terra (raio 1−τ), centrados na origem da tela
      if (tau * k > 3) { circle(ctx, cx, cy, tau * k, "rgba(255,207,90,0.5)", 1.3, [5, 5]); label(ctx, "trajeto do Sol", cx + tau * k * 0.71 + 5, cy - tau * k * 0.71 - 5, "rgba(255,217,138,.95)", "left", 10.5); }
      if ((1 - tau) * k > 3) { circle(ctx, cx, cy, (1 - tau) * k, "rgba(90,160,255,0.5)", 1.2, [5, 5]); label(ctx, "órbita da Terra", cx + (1 - tau) * k * 0.71 + 5, cy + (1 - tau) * k * 0.71 + 8, "rgba(159,208,255,.95)", "left", 10.5); }

      // Órbitas dos planetas em volta do Sol (Marte: com ou sem círculo deslocado)
      const mp = this.marsParts(s, s.t);
      for (const p of PLANETS) {
        if (p === P_EARTH) continue;
        if (p === P_MARS && s.corr) {
          circle(ctx, X(mp.C), Y(mp.C), p.a * k, "rgba(224,96,58,0.6)", 1.2);
          circle(ctx, X(mp.D), Y(mp.D), mp.er * k, "rgba(255,170,120,0.9)", 1.1);
          continue;
        }
        circle(ctx, sx, sy, p.a * k, p === P_MARS ? "rgba(224,96,58,0.5)" : "rgba(148,170,210,0.28)", 1, [3, 4]);
      }
      // Rastro de Marte no referencial atual (laços vermelhos = retrógrado)
      if (s.showTrail) drawTrail(ctx, s.trail.map((q) => [cx + (q.m[0] - tau * q.e[0]) * k, cy - (q.m[1] - tau * q.e[1]) * k, q.r]), null, 1.6, (q) => (q[2] ? "#ff6b6b" : "rgba(76,201,240,0.9)"));

      const ex = X(Eh), ey = Y(Eh), mx = X(mp.P), my = Y(mp.P);
      if (s.sight) {
        const a = Math.atan2(my - ey, mx - ex);
        line(ctx, ex, ey, ex + Math.cos(a) * 3000, ey + Math.sin(a) * 3000, "rgba(255,120,100,0.5)", 1.2, [5, 4]);
      }
      // Tycho: a órbita de Marte cruza a do Sol → não existem esferas sólidas
      if (cfg.cross && tau > 0.8) {
        const pts = circleX([0, 0], tau, [-tau * Eh[0], -tau * Eh[1]], P_MARS.a);
        pts.forEach((q) => { const px = cx + q[0] * k, py = cy - q[1] * k; label(ctx, "✕", px, py, "#ff7a7a", "center", 15, 800); });
        if (pts.length) label(ctx, "✕ órbitas se cruzam", w - 12, 16, "#ff9a9a", "right", 11.5, 700);
      }
      sun(ctx, sx, sy, clamp(0.08 * k, 5, 9));
      label(ctx, "Sol", sx + 10, sy - 10, "#ffd98a", "left", 11.5);
      for (const p of PLANETS) {
        if (p === P_EARTH) continue;
        const q = this.planetPos(s, p, s.t), x = X(q), y = Y(q);
        if (x < -30 || x > w + 30 || y < -30 || y > oh + 30) continue;
        const col = p === P_MARS && s.retro ? "#ff5a4a" : p.c;
        sphere(ctx, x, y, p.r, col, 1.8);
        if (p.n === "Saturno") { ctx.strokeStyle = "rgba(232,211,154,0.8)"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(x, y, p.r * 1.9, p.r * 0.6, -0.4, 0, TAU); ctx.stroke(); }
        label(ctx, p.n, x + p.r + 4, y - p.r - 3, "#e8eef9", "left", 11);
      }
      // Terra e Lua (distância da Lua exagerada)
      earth(ctx, ex, ey, 6);
      const thm = TAU * s.t / (27.32 / 365.25), rm = 15;
      circle(ctx, ex, ey, rm, "rgba(220,220,220,0.2)", 1);
      sphere(ctx, ex + rm * Math.cos(thm), ey - rm * Math.sin(thm), 2.3, "#d9d6cf");
      label(ctx, tau > 0.9 ? cfg.earthFixed : "Terra", ex + 10, ey + 15, "#9fd0ff", "left", 11);

      // Rotação da Terra (Copérnico): vista do polo norte, câmera lenta
      if (s.rot) {
        const ix = w - 56, iy = oh - 64, ir = 34, phiS = Math.atan2(-Eh[1], -Eh[0]);
        panel(ctx, ix - 50, iy - 48, 100, 112);
        ctx.save(); ctx.translate(ix, iy);
        ctx.fillStyle = "#2f6fc0"; ctx.beginPath(); ctx.arc(0, 0, ir, 0, TAU); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.arc(0, 0, ir, 0, TAU); ctx.clip(); ctx.rotate(-s.spin);
        ctx.fillStyle = "rgba(90,190,120,0.95)";
        ctx.beginPath(); ctx.ellipse(10, -8, 11, 17, 0.5, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-16, 12, 12, 8, -0.4, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-8, -22, 9, 5, 0.2, 0, TAU); ctx.fill();
        ctx.restore();
        const bS = -phiS;                                   // direção do Sol na tela
        ctx.fillStyle = "rgba(0,0,12,0.62)"; ctx.beginPath(); ctx.arc(0, 0, ir, bS + Math.PI / 2, bS + 3 * Math.PI / 2); ctx.closePath(); ctx.fill();
        const day = Math.cos(s.spin - phiS) > 0;
        ctx.fillStyle = "#ffe066"; ctx.beginPath(); ctx.arc(ir * Math.cos(-s.spin), ir * Math.sin(-s.spin), 3.4, 0, TAU); ctx.fill();
        ctx.restore();
        arrow(ctx, ix + Math.cos(bS) * (ir + 4), iy + Math.sin(bS) * (ir + 4), ix + Math.cos(bS) * (ir + 18), iy + Math.sin(bS) * (ir + 18), "#ffd25e", 2, 7);
        label(ctx, day ? "observador: dia" : "observador: noite", ix, iy + ir + 18, day ? "#ffe9a8" : "#9fb0cc", "center", 10.5);
        label(ctx, "1 volta = 1 dia", ix, iy - ir - 14, "#a0aec8", "center", 10);
      }
      if (s.showSky) drawSky(ctx, w, oh + 6, strip, s.sky, s.lam, s.retro, "Céu visto da Terra (longitude de Marte) · leste →");
      hud(ctx, [
        { t: `Ano ${fmt(s.t, 2)}`, c: "#f2b56b", w: 700 },
        { t: tau > 0.5 ? "referencial: Terra fixa; Sol e planetas se movem" : "referencial: Sol fixo; Terra e planetas se movem", c: "#a0aec8" },
        s.retro ? { t: "Marte em movimento retrógrado no céu", c: "#ff7a7a", w: 800 } : { t: "", c: "" },
        { t: `escala real · alcance ${fmt(s.range, 1)} UA`, c: "#a0aec8" },
      ]);
    },
  };
}
const Copernico = makeSolar({ seed: 31, tau0: 0, range0: 2.8, sight: true, rotation: true, correction: true, cross: false, earthFixed: "Terra (fixa só neste referencial)" });
const Tycho = makeSolar({ seed: 37, tau0: 1, range0: 2.8, sight: false, rotation: false, correction: false, cross: true, earthFixed: "Terra (imóvel)" });

/* =====================================================================
   5 — GALILEU: (a) luas de Júpiter pela luneta; (b) fases de Vênus
   (a) θ = θ₀ + 2πt/T ; x = a·cos θ (aparente) ; z = a·sen θ (profundidade).
   (b) Ptolomeu: Vênus em epiciclo cujo centro fica na reta Terra–Sol, Vênus
       sempre mais perto que o Sol → só fases finas (nunca gibosa nem cheia).
       Copérnico/Tycho: Vênus orbita o Sol → todas as fases.
       Fração iluminada = (1 + cos i)/2, i = ângulo Sol–Vênus–Terra.
   ===================================================================== */
const PT_R = 0.52, PT_r = 0.374; // deferente e epiciclo de Vênus (razão 0,72, como no Almagesto), Sol a 1,0
function phaseDisc(ctx, x, y, r, cosi) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = "#141b2c"; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.fillStyle = "#fff1cf"; ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);                       // limbo iluminado, à direita
  const rx = Math.max(0.01, Math.abs(cosi) * r);
  if (cosi >= 0) ctx.ellipse(0, 0, rx, r, 0, Math.PI / 2, Math.PI * 1.5, false); // gibosa: terminador à esquerda
  else ctx.ellipse(0, 0, rx, r, 0, Math.PI / 2, -Math.PI / 2, true);            // crescente: terminador à direita
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  ctx.restore();
}
const phaseName = (f) => (f < 0.04 ? "nova" : f < 0.45 ? "fina (crescente ou minguante)" : f < 0.6 ? "meia fase" : f < 0.95 ? "gibosa" : "quase cheia");

const Galileu = {
  seed: 41,
  modes: [{ id: "luas", label: "Luas de Júpiter" }, { id: "venus", label: "Fases de Vênus" }],
  moons: [
    { n: "Io", s: "I", T: 1.769, a: 5.905, c: "#f2d36b", f: 0.4 },
    { n: "Europa", s: "E", T: 3.551, a: 9.397, c: "#e4d6bd", f: 2.3 },
    { n: "Ganimedes", s: "G", T: 7.155, a: 14.99, c: "#c9c0b2", f: 4.1 },
    { n: "Calisto", s: "C", T: 16.689, a: 26.37, c: "#a39888", f: 5.4 },
  ],
  reset(s) {
    s.t = 0; s.top = s.top ?? false; s.log = []; s.lastNight = -1; this.record(s);
    s.vt = 0; s.vm = s.vm ?? "cop"; s.hist = []; s.hlast = -1;
  },
  onMode(s) { s.hist = []; },
  controls(s) {
    if (s.mode === "venus") {
      return [{ type: "seg", label: "Modelo", options: [{ id: "ptol", label: "Ptolomeu" }, { id: "cop", label: "Copérnico / Tycho" }], get: () => s.vm, set: (id) => { s.vm = id; s.hist = []; } }];
    }
    return [{ type: "toggle", label: "Vista de cima", get: () => s.top, set: (v) => { s.top = v; } }];
  },
  record(s) { // uma "noite" no caderno de Galileu
    s.lastNight = Math.floor(s.t);
    s.log.push({ night: s.lastNight + 1, m: this.moons.map((m) => { const th = m.f + TAU * s.t / m.T; return { x: m.a * Math.cos(th), z: m.a * Math.sin(th) }; }) });
    if (s.log.length > 5) s.log.shift();
  },
  venus(s) {
    const E = helioPos(P_EARTH, s.vt), V = helioPos(P_VENUS, s.vt);
    let earthP, venusP, sunP, C = null;
    if (s.vm === "cop") { earthP = E; venusP = V; sunP = [0, 0]; }
    else {
      const Sd = [-E[0], -E[1]], th = helioAngle(P_VENUS, s.vt);
      C = [PT_R * Sd[0], PT_R * Sd[1]];
      earthP = [0, 0]; sunP = Sd; venusP = [C[0] + PT_r * Math.cos(th), C[1] + PT_r * Math.sin(th)];
    }
    const ve = [earthP[0] - venusP[0], earthP[1] - venusP[1]], vs = [sunP[0] - venusP[0], sunP[1] - venusP[1]];
    const d = Math.hypot(ve[0], ve[1]), ds = Math.hypot(vs[0], vs[1]);
    const cosi = (ve[0] * vs[0] + ve[1] * vs[1]) / (d * ds);
    return { earthP, venusP, sunP, C, d, cosi, f: (1 + cosi) / 2 };
  },
  update(s, dt) {
    if (s.mode === "venus") {
      s.vt += dt * 0.2; // anos por segundo
      if (s.vt - s.hlast > 0.012) { s.hlast = s.vt; s.hist.push(this.venus(s).f); if (s.hist.length > 230) s.hist.shift(); }
      return;
    }
    s.t += dt * 0.6; if (Math.floor(s.t) > s.lastNight) this.record(s); // dias por segundo
  },
  jupiter(ctx, x, y, r) {
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
    ctx.fillStyle = "#e8d2ad"; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    const bands = [[-0.55, 0.16, "#b98a5c"], [-0.2, 0.14, "#c99d70"], [0.18, 0.18, "#a9774c"], [0.55, 0.12, "#c79a6a"]];
    for (const [o, t, c] of bands) { ctx.fillStyle = c; ctx.fillRect(x - r, y + o * r, 2 * r, t * r); }
    const sh = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    sh.addColorStop(0, "rgba(255,255,255,0.25)"); sh.addColorStop(0.7, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,0,0,0.55)");
    ctx.fillStyle = sh; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    ctx.restore();
  },
  moonDot(ctx, x, y, d) {
    if (d.z < 0 && Math.abs(d.x) < 1) return; // ocultada por Júpiter
    sphere(ctx, x, y, 2.4, d.m.c, 2.6);
    label(ctx, d.m.s, x, y + 12, "#9fb0cc", "center", 10);
  },
  draw(ctx, w, h, s) { if (s.mode === "venus") this.drawVenus(ctx, w, h, s); else this.drawMoons(ctx, w, h, s); },
  drawMoons(ctx, w, h, s) {
    const top = h * 0.66, cx = w / 2, cy = top / 2, F = Math.min(w * 0.47, top * 0.47), k = F / 28.5; // escala real: px por raio de Júpiter
    const now = this.moons.map((m) => { const th = m.f + TAU * s.t / m.T; return { m, x: m.a * Math.cos(th), z: m.a * Math.sin(th) }; });
    if (!s.top) {
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, F, 0, TAU); ctx.clip();
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, F); g.addColorStop(0, "#0b1222"); g.addColorStop(1, "#03050a");
      ctx.fillStyle = g; ctx.fillRect(cx - F, cy - F, 2 * F, 2 * F);
      const draws = now.slice().sort((a, b) => a.z - b.z);
      for (const d of draws) if (d.z < 0) this.moonDot(ctx, cx + d.x * k, cy, d);
      this.jupiter(ctx, cx, cy, k);
      for (const d of draws) if (d.z >= 0) this.moonDot(ctx, cx + d.x * k, cy, d);
      const vg = ctx.createRadialGradient(cx, cy, F * 0.75, cx, cy, F); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.75)");
      ctx.fillStyle = vg; ctx.fillRect(cx - F, cy - F, 2 * F, 2 * F);
      ctx.restore();
      circle(ctx, cx, cy, F, "#3a4a66", 3); circle(ctx, cx, cy, F + 4, "#151d2e", 4);
      label(ctx, "visão da luneta", cx, cy + F - 14, "#8d9cb8", "center", 10.5);
    } else {
      const kt = Math.min(w * 0.47, top * 0.47) / 28;
      for (const d of now) circle(ctx, cx, cy, d.m.a * kt, "rgba(148,170,210,0.3)", 1);
      this.jupiter(ctx, cx, cy, Math.max(3, kt));
      for (const d of now) { const x = cx + d.x * kt, y = cy + d.z * kt; sphere(ctx, x, y, 3, d.m.c, 2); label(ctx, d.m.n, x + 6, y - 6, "#e8eef9", "left", 10.5); }
      arrow(ctx, w - 30, cy - 24, w - 30, cy + 24, "rgba(108,196,255,0.8)", 1.6, 7);
      label(ctx, "Terra", w - 30, cy + 36, "#9fd0ff", "center", 10.5);
    }
    // Caderno de observações (uma linha por noite)
    const y0 = top + 4, rowH = (h - y0 - 8) / 5;
    ctx.fillStyle = "rgba(242,232,210,0.06)"; ctx.fillRect(12, y0, w - 24, h - y0 - 6);
    label(ctx, "Caderno de Galileu", 20, y0 + 10, "#f2b56b", "left", 11, 700);
    s.log.forEach((row, i) => {
      const yy = y0 + 14 + rowH * (i + 0.6);
      label(ctx, `Noite ${row.night}`, 20, yy, "#d3c4a4", "left", 10.5);
      const kx = (w - 120) / 2 / 28.5, x0 = 70 + (w - 70 - 20) / 2;
      ctx.strokeStyle = "rgba(201,185,154,0.5)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x0, yy, 4, 0, TAU); ctx.stroke();
      row.m.forEach((m) => { if (m.z < 0 && Math.abs(m.x) < 1) return; label(ctx, "✶", x0 + m.x * kx, yy, "#e9dcc0", "center", 11); });
    });
    hud(ctx, [{ t: `Dia ${fmt(s.t, 1)}`, c: "#f2b56b", w: 700 }, { t: "Io · Europa · Ganimedes · Calisto", c: "#a0aec8" }]);
  },
  drawVenus(ctx, w, h, s) {
    const v = this.venus(s), ptol = s.vm === "ptol";
    const wide = w >= h * 1.15;
    const A = wide ? { x: 0, y: 0, w: w * 0.58, h } : { x: 0, y: 0, w, h: h * 0.62 };
    const B = wide ? { x: w * 0.58, y: 0, w: w * 0.42, h } : { x: 0, y: h * 0.62, w, h: h * 0.38 };
    // ---- Vista de cima (esquerda/topo) ----
    const cx = A.x + A.w / 2, cy = A.y + A.h / 2, k = Math.min(A.w, A.h) * 0.42 / 1.15;
    const X = (p) => cx + p[0] * k, Y = (p) => cy - p[1] * k;
    if (ptol) {
      circle(ctx, cx, cy, k, "rgba(255,207,90,0.35)", 1.2, [5, 5]);
      circle(ctx, X(v.C), Y(v.C), PT_r * k, "rgba(108,196,255,0.6)", 1.3);
      circle(ctx, cx, cy, PT_R * k, "rgba(76,201,240,0.45)", 1.2, [6, 5]);
      label(ctx, "epiciclo", X(v.C), Y(v.C) - PT_r * k - 8, "rgba(108,196,255,.95)", "center", 10.5);
      label(ctx, "órbita do Sol", cx - k * 0.71 - 4, cy + k * 0.71 + 8, "rgba(255,217,138,.95)", "right", 10.5);
      line(ctx, cx, cy, X(v.C), Y(v.C), "rgba(76,201,240,0.6)", 1.2);
    } else {
      circle(ctx, cx, cy, P_VENUS.a * k, "rgba(243,224,181,0.4)", 1.2, [4, 4]);
      circle(ctx, cx, cy, k, "rgba(90,160,255,0.45)", 1.2, [4, 4]);
      label(ctx, "órbita da Terra", cx + k * 0.71 + 4, cy + k * 0.71 + 8, "rgba(159,208,255,.95)", "left", 10.5);
    }
    line(ctx, X(v.venusP), Y(v.venusP), X(v.sunP), Y(v.sunP), "rgba(255,217,138,0.75)", 1.2);   // luz do Sol
    line(ctx, X(v.venusP), Y(v.venusP), X(v.earthP), Y(v.earthP), "rgba(255,255,255,0.45)", 1.2); // linha de visada
    sun(ctx, X(v.sunP), Y(v.sunP), 7);
    label(ctx, "Sol", X(v.sunP) + 10, Y(v.sunP) - 10, "#ffd98a", "left", 11);
    earth(ctx, X(v.earthP), Y(v.earthP), 6);
    label(ctx, "Terra", X(v.earthP) + 9, Y(v.earthP) + 13, "#9fd0ff", "left", 11);
    sphere(ctx, X(v.venusP), Y(v.venusP), 4.4, "#f3e0b5", 2);
    label(ctx, "Vênus", X(v.venusP) + 8, Y(v.venusP) - 9, "#f6e8c8", "left", 11);

    // ---- Disco de Vênus visto da Terra (direita/baixo) ----
    const dmin = ptol ? PT_R - PT_r : 1 - P_VENUS.a;
    const dc = wide ? [B.x + B.w / 2, B.y + B.h * 0.34] : [B.x + B.w * 0.24, B.y + B.h * 0.5];
    const Rm = wide ? Math.min(B.w * 0.34, B.h * 0.24) : Math.min(B.w * 0.2, B.h * 0.36);
    const rho = Rm * clamp(dmin / v.d, 0.1, 1);
    panel(ctx, B.x + 6, B.y + 6, B.w - 12, B.h - 12, "rgba(8,12,22,0.55)");
    phaseDisc(ctx, dc[0], dc[1], rho, v.cosi);
    circle(ctx, dc[0], dc[1], Rm, "rgba(148,162,187,0.18)", 1, [2, 4]);
    label(ctx, "☀ luz", dc[0] + Rm + 4, dc[1], "#ffd98a", "left", 10);
    const tx = wide ? dc[0] : B.x + B.w * 0.5, ta = wide ? "center" : "left", ty = wide ? dc[1] + Rm + 18 : B.y + 20;
    label(ctx, `fase: ${phaseName(v.f)}`, tx, ty, "#f6e8c8", ta, 12, 700);
    label(ctx, `${fmt(v.f * 100, 0)}% iluminada`, tx, ty + 16, "#dfe6f3", ta, 11.5);
    label(ctx, ptol ? "tamanho: relativo" : `tamanho: ${fmt(16.69 / v.d, 0)}″`, tx, ty + 32, "#a0aec8", ta, 11.5);
    // histórico da fração iluminada
    const pl = wide ? { x: B.x + B.w * 0.08, y: B.y + B.h * 0.70, w: B.w * 0.84, h: B.h * 0.2 } : { x: B.x + B.w * 0.5, y: B.y + B.h * 0.56, w: B.w * 0.44, h: B.h * 0.3 };
    panel(ctx, pl.x, pl.y, pl.w, pl.h, "rgba(10,15,26,0.7)");
    const yv = (f) => pl.y + pl.h - 3 - f * (pl.h - 6);
    line(ctx, pl.x, yv(0.5), pl.x + pl.w, yv(0.5), "rgba(255,217,138,0.5)", 1, [3, 3]);
    ctx.strokeStyle = ptol ? "#ff9a8a" : "#7cffb2"; ctx.lineWidth = 1.5; ctx.beginPath();
    s.hist.forEach((f, i) => { const x = pl.x + 3 + i / 230 * (pl.w - 6); i ? ctx.lineTo(x, yv(f)) : ctx.moveTo(x, yv(f)); });
    ctx.stroke();
    label(ctx, "fração iluminada · tracejado = 50%", pl.x + 4, pl.y - 8, "#a0aec8", "left", 10);
    hud(ctx, [
      { t: `Ano ${fmt(s.vt, 2)}`, c: "#f2b56b", w: 700 },
      { t: ptol ? "Ptolomeu: Vênus sempre entre a Terra e o Sol" : "Copérnico/Tycho: Vênus orbita o Sol", c: "#a0aec8" },
    ], A.x + 12, A.y + 16);
  },
};

/* =====================================================================
   6 — KEPLER: (a) elipse, Sol no foco, setores de áreas iguais; (b) 3ª lei
   Unidades: a = 1, GM = 1 (v_circular = 1). Equação de Kepler  M = E − e·sen E.
   Posição (relativa ao centro da elipse):  (a·cos E,  b·sen E),  b = a·√(1−e²);
   o Sol está num FOCO, deslocado a·e do centro.
   Vis-viva:  v² = GM·(2/r − 1/a)   →   mais rápido no periélio.
   ===================================================================== */
// Planetas da 3ª lei: valores reais de a (UA), T (anos), excentricidade e e longitude do periélio ϖ (graus)
const ECC = { "Mercúrio": [0.206, 77.5], "Vênus": [0.007, 131.6], "Terra": [0.017, 102.9], "Marte": [0.094, 336.1], "Júpiter": [0.049, 14.3], "Saturno": [0.052, 92.4] };
const KPL = [
  ...PLANETS,
].map((p) => ({ ...p, e: ECC[p.n][0], w: ECC[p.n][1] * Math.PI / 180 }));
const Kepler = {
  seed: 53,
  modes: [{ id: "orbita", label: "Elipse e áreas" }, { id: "t3", label: "3ª Lei (T² ∝ a³)" }],
  reset(s) {
    s.M = 0; s.yr = 0; s.e = s.e ?? 0.6; s.areas = s.areas ?? true; s.vec = s.vec ?? true; s.names = s.names ?? true;
  },
  onMode() {},
  controls(s) {
    if (s.mode === "t3") return [{ type: "toggle", label: "Nomes dos planetas", get: () => s.names, set: (v) => { s.names = v; } }];
    return [
      { type: "range", label: "Excentricidade", min: 0, max: 0.9, step: 0.01, get: () => s.e, set: (x) => { s.e = x; }, fmt: (x) => fmt(x, 2) },
      { type: "toggle", label: "Setores de áreas iguais", get: () => s.areas, set: (v) => { s.areas = v; } },
      { type: "toggle", label: "Vetor velocidade", get: () => s.vec, set: (v) => { s.vec = v; } },
    ];
  },
  update(s, dt) { if (s.mode === "t3") s.yr += dt * 0.6; else s.M += dt * 0.55; },
  draw(ctx, w, h, s) { if (s.mode === "t3") this.drawT3(ctx, w, h, s); else this.drawOrbit(ctx, w, h, s); },
  drawOrbit(ctx, w, h, s) {
    const e = s.e, b = Math.sqrt(1 - e * e);
    const k = Math.min(w * 0.44, (h - 24) * 0.44 / b), cxe = w / 2, cye = h / 2 + 8;
    const P = (E) => [cxe + k * Math.cos(E), cye - k * b * Math.sin(E)];
    const sx = cxe + k * e, sy = cye;
    ctx.strokeStyle = "rgba(76,201,240,0.55)"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(cxe, cye, k, k * b, 0, 0, TAU); ctx.stroke();
    line(ctx, cxe - k, cye, cxe + k, cye, "rgba(255,255,255,0.12)", 1, [4, 4]);
    // Setores varridos em tempos iguais (T/8): todos têm 1/8 da área total da elipse
    const dM = TAU / 8;
    const wedge = (M1, M2, fill) => {
      ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(sx, sy);
      for (let i = 0; i <= 28; i++) { const p = P(solveKepler(M1 + (M2 - M1) * i / 28, e)); ctx.lineTo(p[0], p[1]); }
      ctx.closePath(); ctx.fill();
    };
    if (s.areas) {
      wedge(-dM / 2, dM / 2, "rgba(124,255,178,0.30)");
      wedge(Math.PI - dM / 2, Math.PI + dM / 2, "rgba(124,255,178,0.30)");
      wedge(s.M - dM, s.M, "rgba(108,196,255,0.34)");
      label(ctx, "periélio: setor largo e curto", cxe + k * 0.55, cye + 16 + k * b * 0.06, "#bff5d6", "center", 10.5);
      label(ctx, "afélio: setor longo e estreito", cxe - k * 0.62, cye - 22, "#bff5d6", "center", 10.5);
    }
    sun(ctx, sx, sy, 7);
    label(ctx, "Sol (foco)", sx + 4, sy - 16, "#ffd98a", "center", 11);
    ctx.strokeStyle = "#7f8fab"; ctx.lineWidth = 1.4; const fx = cxe - k * e;
    ctx.beginPath(); ctx.moveTo(fx - 4, cye - 4); ctx.lineTo(fx + 4, cye + 4); ctx.moveTo(fx + 4, cye - 4); ctx.lineTo(fx - 4, cye + 4); ctx.stroke();
    label(ctx, "foco vazio", fx, cye + 16, "#7f8fab", "center", 10);
    const E = solveKepler(s.M, e), p = P(E), r = 1 - e * Math.cos(E);
    line(ctx, sx, sy, p[0], p[1], "rgba(108,196,255,0.7)", 1.2);
    sphere(ctx, p[0], p[1], 6, "#6cc4ff", 2);
    const v = Math.sqrt(2 / r - 1);
    if (s.vec) {
      const vx = -Math.sin(E) / (1 - e * Math.cos(E)), vy = b * Math.cos(E) / (1 - e * Math.cos(E)); // velocidade em unidades de v_circ
      arrow(ctx, p[0], p[1], p[0] + vx * 46, p[1] - vy * 46, "#ffd25e", 2.2, 9);
    }
    hud(ctx, [
      { t: `Distância ao Sol: ${fmt(r, 2)} a`, c: "#6cc4ff", w: 700 },
      { t: `Velocidade: ${fmt(v, 2)} × a velocidade circular`, c: "#ffd25e", w: 700 },
      { t: `no periélio / no afélio: ${fmt((1 + e) / (1 - e), 1)} vezes`, c: "#a0aec8" },
      { t: s.areas ? "mesmo intervalo de tempo → mesma área varrida" : "", c: "#bff5d6" },
    ]);
    if (e > 0.75) label(ctx, "e exagerada: a maioria dos planetas é quase circular", w - 12, h - 14, "#a0aec8", "right", 10.5);
  },
  drawT3(ctx, w, h, s) {
    const wide = w >= h * 1.15;
    const A = wide ? { x: 0, y: 0, w: w * 0.46, h } : { x: 0, y: 0, w, h: h * 0.46 };
    const B = wide ? { x: w * 0.46, y: 0, w: w * 0.54, h } : { x: 0, y: h * 0.46, w, h: h * 0.54 };
    const cx = A.x + A.w / 2, cy = A.y + (A.h - 56) / 2 + 6, R = Math.min(A.w, A.h - 56) * 0.4;
    const AMAX = 9.537, rs = (a) => R * Math.pow(a / AMAX, 0.3); // escala comprimida só no tamanho; cada elipse mantém a forma real
    sun(ctx, cx, cy, 4);
    for (const p of KPL) {
      const kk = rs(p.a) / p.a, b = Math.sqrt(1 - p.e * p.e), cw = Math.cos(p.w), sw = Math.sin(p.w);
      // elipse com o Sol num foco: (a·(cos E − e), b·sen E), girada pela longitude do periélio
      const pt = (E) => { const u = p.a * (Math.cos(E) - p.e) * kk, v = p.a * b * Math.sin(E) * kk; return [cx + u * cw - v * sw, cy - (u * sw + v * cw)]; };
      ctx.strokeStyle = "rgba(148,170,210,0.3)"; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i <= 120; i++) { const q = pt(TAU * i / 120); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
      ctx.stroke();
      const M = p.f - p.w + TAU * s.yr / p.T, q = pt(solveKepler(M, p.e));
      sphere(ctx, q[0], q[1], Math.max(2.5, p.r * 0.6), p.c, 1.8);
      if (s.names && (A.w > 260)) label(ctx, p.n, q[0] + 6, q[1] - 6, "#e8eef9", "left", 9.5);
    }
    const by = A.y + A.h;
    label(ctx, "Excentricidade e (valores reais) · Sol num foco de cada elipse", A.x + 10, by - 52, "#a0aec8", "left", 9.5, 700);
    label(ctx, "Mercúrio 0,206 (a mais excêntrica) · Vênus 0,007 (quase círculo)", A.x + 10, by - 39, "#e8eef9", "left", 9.5);
    label(ctx, "Terra 0,017 · Marte 0,094 · Júpiter 0,049 · Saturno 0,052", A.x + 10, by - 26, "#e8eef9", "left", 9.5);
    label(ctx, "os seis planetas conhecidos por Kepler · raio comprimido (∝ a^0,3)", A.x + 10, by - 13, "#8d9cb8", "left", 9.5);
    // Gráfico log-log:  T² (anos²) × a³ (UA³)
    const pl = { x: B.x + 46, y: B.y + 34, w: B.w - 66, h: B.h - 78 };
    panel(ctx, pl.x, pl.y, pl.w, pl.h, "rgba(10,15,26,0.8)");
    const lo = -1.6, hi = 3.2;
    const gx = (v) => pl.x + (Math.log10(v) - lo) / (hi - lo) * pl.w, gy = (v) => pl.y + pl.h - (Math.log10(v) - lo) / (hi - lo) * pl.h;
    const SUP = ["⁻¹", "⁰", "¹", "²", "³", "⁴"];
    for (let d = -1; d <= 3; d++) {
      const vv = Math.pow(10, d);
      line(ctx, gx(vv), pl.y, gx(vv), pl.y + pl.h, "rgba(255,255,255,0.06)", 1);
      line(ctx, pl.x, gy(vv), pl.x + pl.w, gy(vv), "rgba(255,255,255,0.06)", 1);
      label(ctx, `10${SUP[d + 1]}`, gx(vv), pl.y + pl.h + 11, "#7f8fab", "center", 9.5);
      label(ctx, `10${SUP[d + 1]}`, pl.x - 5, gy(vv), "#7f8fab", "right", 9.5);
    }
    line(ctx, gx(Math.pow(10, lo)), gy(Math.pow(10, lo)), gx(Math.pow(10, hi)), gy(Math.pow(10, hi)), "rgba(255,217,138,0.7)", 1.4, [5, 4]);
    label(ctx, "T² = a³", gx(8), gy(1.5), "#ffd98a", "left", 10.5);
    for (const p of KPL) {
      const x = gx(p.a ** 3), y = gy(p.T ** 2);
      sphere(ctx, x, y, 4, p.c, 2);
      if (s.names) { const rt = x > pl.x + pl.w - 56; label(ctx, p.n, rt ? x - 7 : x + 6, y - 8, "#e8eef9", rt ? "right" : "left", 9.5); }
    }
    label(ctx, "a³ (UA³) →", pl.x + pl.w, pl.y + pl.h + 26, "#a0aec8", "right", 10);
    label(ctx, "T² (anos²) ↑", pl.x + pl.w, pl.y - 12, "#a0aec8", "right", 10);
    const rat = KPL.map((p) => p.T ** 2 / p.a ** 3);
    hud(ctx, [
      { t: `Ano ${fmt(s.yr, 1)}`, c: "#f2b56b", w: 700 },
      { t: `T²/a³ entre ${fmt(Math.min(...rat), 3)} e ${fmt(Math.max(...rat), 3)}`, c: "#dfe6f3" },
    ], B.x + 12, B.y + 14);
  },
};

/* =====================================================================
   7 — NEWTON: (a) canhão no alto da montanha; (b) baricentro de dois corpos
   (a) GM = 1, raio da Terra = 1, lançamento horizontal a r0 = 1,14 (montanha exagerada). Até 6 corpos ao mesmo tempo; cada um segue até cair, escapar (r > 60) ou orbitar sem parar.
       v_circ = √(GM/r0);  v_escape = √2·v_circ.  Integração: leapfrog (kick-drift-kick).
   (b) Dois corpos giram em torno do centro de massa:
       r1 = −μ₂·r_rel,  r2 = +μ₁·r_rel,  μᵢ = mᵢ/(m₁+m₂).
   ===================================================================== */
const Newton = {
  seed: 61,
  R0: 1.14,
  modes: [{ id: "canhao", label: "Canhão de Newton" }, { id: "bary", label: "Centro de massa" }],
  reset(s) {
    s.vr = s.vr ?? 0.8; s.far = s.far ?? false; s.gvec = s.gvec ?? true; s.spd = s.spd ?? 1;
    s.lq = s.lq ?? -1.0; s.M = 0; s.pre = s.pre ?? ""; s.n1 = s.n1 ?? "corpo 1"; s.n2 = s.n2 ?? "corpo 2";
    s.ps = []; s.nid = 0; this.add(s, s.vr);
  },
  onMode() {},
  COLORS: ["#ffd25e", "#6cc4ff", "#ff8fa3", "#7be0a6", "#c9a2ff", "#ff9f43"],
  // lança um corpo novo (máx. 6); se já houver 6, o mais antigo sai
  add(s, vr) {
    const r0 = this.R0, v = vr * Math.sqrt(1 / r0), id = s.nid++;
    const E = v * v / 2 - 1 / r0, hh = r0 * v;
    let kind;
    if (E >= -1e-9) kind = vr >= 1.4142 ? "escapa (≥ v de escape)" : "escapa (parábola)";
    else {
      const a = -1 / (2 * E), e = Math.sqrt(Math.max(0, 1 + 2 * E * hh * hh)), rp = a * (1 - e);
      kind = Math.abs(vr - 1) < 0.006 ? "órbita circular" : rp < 1 ? "elipse que corta o solo: cai" : "órbita fechada: não cai";
    }
    const p = { id, col: this.COLORS[id % this.COLORS.length], vr, kind, x: 0, y: r0, vx: v, vy: 0, state: "voa", trail: [[0, r0]], t: 0, hit: null, lastx: 0, lasty: r0, laps: 0, ang: 0 };
    s.ps.push(p); if (s.ps.length > 6) s.ps.shift();
    return p;
  },
  // muda a velocidade do corpo mais recente (reinicia só esse)
  fire(s) {
    const last = s.ps[s.ps.length - 1];
    if (last) s.ps.pop();
    this.add(s, s.vr);
  },
  controls(s) {
    if (s.mode === "bary") {
      const set = (lq, a, b, pre) => () => { s.lq = lq; s.n1 = a; s.n2 = b; s.pre = pre; };
      return [
        { type: "range", label: "Razão de massas m₂/m₁", min: -3.5, max: 0, step: 0.05, get: () => s.lq, set: (x) => { s.lq = x; s.pre = ""; s.n1 = "corpo 1"; s.n2 = "corpo 2"; }, fmt: (x) => (Math.pow(10, x) >= 0.1 ? fmt(Math.pow(10, x), 2) : Math.pow(10, x).toExponential(1).replace(".", ",").replace("e-", "·10⁻")) },
        { type: "button", label: "Sol–Júpiter", action: set(Math.log10(0.000955), "Sol", "Júpiter", "sj") },
        { type: "button", label: "Terra–Lua", action: set(Math.log10(0.0123), "Terra", "Lua", "tl") },
        { type: "button", label: "Massas iguais", action: set(0, "estrela A", "estrela B", "eq") },
      ];
    }
    return [
      { type: "range", label: "Velocidade do próximo lançamento", min: 0.3, max: 1.5, step: 0.01, get: () => s.vr, set: (x) => { s.vr = x; this.fire(s); }, fmt: (x) => fmt(x, 2) + " × v circular" },
      { type: "button", label: "＋ Lançar outro corpo", action: () => this.add(s, s.vr) },
      { type: "button", label: "Lançar série (0,7 · 0,9 · 1,0 · 1,2 · 1,45)", action: () => { s.ps = []; [0.7, 0.9, 1, 1.2, 1.45].forEach((v) => this.add(s, v)); } },
      { type: "button", label: "Limpar e recomeçar", action: () => { s.ps = []; this.add(s, s.vr); } },
      { type: "range", label: "Velocidade da animação", min: 0.5, max: 6, step: 0.5, get: () => s.spd, set: (x) => { s.spd = x; }, fmt: (x) => fmt(x, 1) + "×" },
      { type: "seg", label: "Alcance", options: [{ id: "n", label: "Perto da Terra" }, { id: "f", label: "Longe" }], get: () => (s.far ? "f" : "n"), set: (id) => { s.far = id === "f"; } },
      { type: "toggle", label: "Seta da gravidade", get: () => s.gvec, set: (v) => { s.gvec = v; } },
    ];
  },
  update(s, dt) {
    if (s.mode === "bary") { s.M += dt * 0.7; return; }
    const live = s.ps.filter((p) => p.state === "voa"); if (!live.length) return;
    // quando todos os corpos estão longe, a animação acelera sozinha
    const rmin = Math.min(...live.map((p) => Math.hypot(p.x, p.y)));
    const sim = dt * 1.6 * s.spd * Math.max(1, rmin / 2.2);
    const hs0 = Math.min(0.03, Math.max(0.002, 0.004 * Math.pow(rmin, 1.5)));
    const n = Math.max(1, Math.ceil(sim / hs0)), hs = sim / n;
    for (let i = 0; i < n; i++) for (const p of live) {
      if (p.state !== "voa") continue;
      let r = Math.hypot(p.x, p.y), ax = -p.x / r ** 3, ay = -p.y / r ** 3;
      p.vx += ax * hs / 2; p.vy += ay * hs / 2; p.x += p.vx * hs; p.y += p.vy * hs;
      r = Math.hypot(p.x, p.y); ax = -p.x / r ** 3; ay = -p.y / r ** 3;
      p.vx += ax * hs / 2; p.vy += ay * hs / 2; p.t += hs;
      if (r < 1) { p.state = "caiu"; p.hit = [p.x / r, p.y / r]; p.trail.push([p.x / r, p.y / r]); continue; }
      if (r > 60) { p.state = "escapou"; continue; }
      // voltas completas: ângulo acumulado em torno da Terra
      const ang = Math.atan2(p.y, p.x); let d = ang - p.ang; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; p.ang = ang; p.acc = (p.acc || 0) + d; p.laps = Math.floor(Math.abs(p.acc) / TAU);
      if (Math.hypot(p.x - p.lastx, p.y - p.lasty) > 0.012 * r) { p.trail.push([p.x, p.y]); p.lastx = p.x; p.lasty = p.y; if (p.trail.length > 3500) p.trail.shift(); }
    }
  },
  draw(ctx, w, h, s) { if (s.mode === "bary") this.drawBary(ctx, w, h, s); else this.drawCannon(ctx, w, h, s); },
  drawCannon(ctx, w, h, s) {
    const cx = w / 2, cy = h / 2 + 4, k = Math.min(w, h) * 0.46 / (s.far ? 12 : 3.2), r0 = this.R0;
    const X = (x) => cx + x * k, Y = (y) => cy - y * k;
    circle(ctx, cx, cy, r0 * k, "rgba(255,255,255,0.12)", 1, [3, 5]);
    earth(ctx, cx, cy, k, 1.06);
    ctx.fillStyle = "#8a6d4a"; ctx.beginPath(); ctx.moveTo(cx - 0.09 * k, Y(1.0)); ctx.lineTo(cx, Y(r0)); ctx.lineTo(cx + 0.09 * k, Y(1.0)); ctx.closePath(); ctx.fill();
    sphere(ctx, cx, Y(r0), 3, "#f2b56b");
    label(ctx, "canhão", cx + 8, Y(r0) - 8, "#f6dcb4", "left", 10.5);
    for (const p of s.ps) {
      ctx.strokeStyle = p.col; ctx.lineWidth = 1.8; ctx.globalAlpha = p.state === "voa" ? 1 : 0.65;
      ctx.beginPath(); p.trail.forEach((q, j) => (j ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1])))); ctx.stroke(); ctx.globalAlpha = 1;
      if (p.state === "voa") {
        sphere(ctx, X(p.x), Y(p.y), 4, p.col, 2.4);
        if (s.gvec) { const r = Math.hypot(p.x, p.y), Lg = 46 * Math.pow(r0 / r, 2); /* comprimento ∝ g = GM/r² */ arrow(ctx, X(p.x), Y(p.y), X(p.x) - p.x / r * Lg, Y(p.y) + p.y / r * Lg, "#ff7a7a", Math.max(1.2, Math.min(2.6, Lg / 18)), 7); }
      } else if (p.state === "caiu" && p.hit) {
        label(ctx, "✱", X(p.hit[0]), Y(p.hit[1]) - 4, p.col, "center", 13, 700);
      }
    }
    const L = [{ t: "Cada corpo segue até cair ou escapar", c: "#dfe6f3", w: 700 }];
    for (const p of s.ps) {
      const st = p.state === "caiu" ? "✱ caiu" : p.state === "escapou" ? "↗ escapou" : p.laps >= 1 ? `↻ ${p.laps} volta${p.laps > 1 ? "s" : ""}` : "voando";
      L.push({ t: `● ${fmt(p.vr, 2)} × v circ. · ${st}`, c: p.col, w: 700, s: 11 });
    }
    if (s.gvec) L.push({ t: "seta vermelha = gravidade: comprimento ∝ 1/r²", c: "#ff9a9a", s: 10.5 });
    L.push({ t: "escape ≈ 1,41 × v circ. (v circ. ≈ 7,9 km/s)", c: "#a0aec8", s: 10.5 });
    if (w > 560) L.push({ t: "montanha exagerada (14% do raio)", c: "#7f8fab", s: 10.5 });
    hud(ctx, L);
  },
  drawBary(ctx, w, h, s) {
    const q = Math.pow(10, s.lq), mu1 = 1 / (1 + q), mu2 = q / (1 + q), e = 0.3, b = Math.sqrt(1 - e * e);
    const cx = w / 2, cy = h / 2 + 8, k = Math.min(w * 0.42, (h - 40) * 0.44 / (b * 1.0)) / (1 + e) * 0.98;
    const E = solveKepler(s.M, e), rel = [Math.cos(E) - e, b * Math.sin(E)];
    const r1 = [-mu2 * rel[0], -mu2 * rel[1]], r2 = [mu1 * rel[0], mu1 * rel[1]];
    const X = (v) => cx + v[0] * k, Y = (v) => cy - v[1] * k;
    const orbit = (f, col) => { ctx.strokeStyle = col; ctx.lineWidth = 1.1; ctx.setLineDash([4, 4]); ctx.beginPath(); for (let i = 0; i <= 90; i++) { const EE = TAU * i / 90, pp = [Math.cos(EE) - e, b * Math.sin(EE)]; const v = [f * pp[0], f * pp[1]]; i ? ctx.lineTo(X(v), Y(v)) : ctx.moveTo(X(v), Y(v)); } ctx.stroke(); ctx.setLineDash([]); };
    orbit(-mu2, "rgba(255,207,90,0.5)"); orbit(mu1, "rgba(108,196,255,0.5)");
    const rad1 = 13, rad2 = Math.max(2.5, 13 * Math.cbrt(q));
    line(ctx, X(r1), Y(r1), X(r2), Y(r2), "rgba(255,255,255,0.25)", 1);
    sun(ctx, X(r1), Y(r1), rad1 * 0.7);
    sphere(ctx, X(r2), Y(r2), rad2, "#6cc4ff", 2);
    label(ctx, s.n1, X(r1) + rad1 + 4, Y(r1) - rad1 - 4, "#ffe6a8", "left", 11);
    label(ctx, s.n2, X(r2) + rad2 + 4, Y(r2) - rad2 - 4, "#bfe3ff", "left", 11);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 6, cy - 6); ctx.lineTo(cx + 6, cy + 6); ctx.moveTo(cx + 6, cy - 6); ctx.lineTo(cx - 6, cy + 6); ctx.stroke();
    label(ctx, "centro de massa", cx + 10, cy + 14, "#ffffff", "left", 11, 700);
    const lines = [
      { t: `m₂/m₁ = ${q >= 0.1 ? fmt(q, 2) : q.toExponential(2).replace(".", ",")}`, c: "#f2b56b", w: 700 },
      { t: `centro de massa a ${fmt(mu2 * 100, q < 0.01 ? 2 : 1)}% da separação, a partir do corpo 1`, c: "#dfe6f3" },
    ];
    if (s.pre === "sj") lines.push({ t: "Sol–Júpiter: ≈ 1,07 raio solar do centro do Sol → FORA do Sol", c: "#ff9a9a", w: 700 });
    if (s.pre === "tl") lines.push({ t: "Terra–Lua: ≈ 4 670 km do centro da Terra (raio: 6 371 km) → DENTRO", c: "#bff5d6", w: 700 });
    if (s.pre === "eq") lines.push({ t: "massas iguais: o centro fica no meio, entre os dois", c: "#bff5d6", w: 700 });
    hud(ctx, lines);
    label(ctx, "tamanhos e distâncias fora de escala", w - 12, h - 12, "#7f8fab", "right", 10.5);
  },
};

/* =====================================================================
   8 — HALLEY: cometa em elipse muito excêntrica (a = 17,87 UA, e = 0,967)
   T = a^1,5 ≈ 75,5 anos (3ª lei). Posição por Kepler (M = 2π·t/T).
   Caudas apontam SEMPRE para longe do Sol (vento solar + radiação).
   ===================================================================== */
const Halley = {
  seed: 71, a: 17.8, e: 0.967,
  peri: [1531.9, 1607.8, 1682.9, 1759.2, 1835.9, 1910.3, 1986.1, 2061.6], // passagens pelo periélio (datas históricas)
  reset(s) {
    s.a = 17.87; s.T = Math.pow(s.a, 1.5); s.year = 1904.0; s.zoom = s.zoom ?? "full"; s.slow = s.slow ?? true;
    s.tail = s.tail ?? true; s.planets = s.planets ?? true; s.trail = [];
  },
  controls(s) {
    return [
      { type: "seg", label: "Alcance", options: [{ id: "full", label: "Órbita inteira" }, { id: "inner", label: "Sistema interno" }], get: () => s.zoom, set: (id) => { s.zoom = id; } },
      { type: "toggle", label: "Câmera lenta perto do Sol", get: () => s.slow, set: (v) => { s.slow = v; } },
      { type: "toggle", label: "Caudas", get: () => s.tail, set: (v) => { s.tail = v; } },
      { type: "toggle", label: "Órbitas dos planetas", get: () => s.planets, set: (v) => { s.planets = v; } },
    ];
  },
  state(s, year) {
    const M = TAU * (year - 1910.3) / s.T, E = solveKepler(M, this.e), b = Math.sqrt(1 - this.e ** 2);
    const x = s.a * (Math.cos(E) - this.e), y = s.a * b * Math.sin(E);
    return { x, y, r: Math.hypot(x, y) };
  },
  update(s, dt) {
    const st = this.state(s, s.year), f = s.slow ? clamp(st.r / 6, 0.06, 1) : 1;
    s.year += dt * 3 * f;
    const n = this.state(s, s.year);
    const last = s.trail[s.trail.length - 1];
    if (!last || Math.hypot(n.x - last[0], n.y - last[1]) > 0.25) { s.trail.push([n.x, n.y]); if (s.trail.length > 260) s.trail.shift(); }
  },
  draw(ctx, w, h, s) {
    const full = s.zoom === "full", ext = full ? 18.5 : 5.2, cenX = full ? -s.a * this.e : 0;
    const k = (full ? w * 0.47 : Math.min(w, h) * 0.46) / ext, cx = w / 2, cy = h / 2;
    const X = (x) => cx + (x - cenX) * k, Y = (y) => cy - y * k;
    if (s.planets) for (const p of PLANETS.slice(1)) { if (p.a < 0.5 && full) continue; circle(ctx, X(0), Y(0), p.a * k, "rgba(148,170,210,0.28)", 1, [2, 4]); if (full ? p.a > 3 : true) label(ctx, p.n, X(0) + p.a * k * 0.71 + 3, Y(0) - p.a * k * 0.71 - 3, "rgba(190,205,230,.85)", "left", 9.5); }
    // órbita do cometa
    const b = Math.sqrt(1 - this.e ** 2);
    ctx.strokeStyle = "rgba(124,255,178,0.55)"; ctx.lineWidth = 1.3; ctx.setLineDash([6, 4]); ctx.beginPath();
    for (let i = 0; i <= 240; i++) { const E = TAU * i / 240, x = s.a * (Math.cos(E) - this.e), y = s.a * b * Math.sin(E); i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); }
    ctx.stroke(); ctx.setLineDash([]);
    sun(ctx, X(0), Y(0), full ? 4.5 : 8);
    const c = this.state(s, s.year), px = X(c.x), py = Y(c.y);
    if (px > -10 && px < w + 10 && py > -10 && py < h + 10) {
      const ux = c.x / c.r, uy = c.y / c.r;
      if (s.tail && c.r < 4) {
        const len = clamp(56 / (c.r + 0.2), 8, 150) * (full ? 0.75 : 1.25) * Math.min(1, (4 - c.r) / 2);
        const grad = ctx.createLinearGradient(px, py, px + ux * len, py - uy * len);
        grad.addColorStop(0, "rgba(120,190,255,0.85)"); grad.addColorStop(1, "rgba(120,190,255,0)");
        ctx.strokeStyle = grad; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + ux * len, py - uy * len); ctx.stroke();       // cauda de íons: reta
        const g2 = ctx.createLinearGradient(px, py, px + ux * len * 0.8, py - uy * len * 0.8);
        g2.addColorStop(0, "rgba(255,225,160,0.75)"); g2.addColorStop(1, "rgba(255,225,160,0)");
        ctx.strokeStyle = g2; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(px, py);
        ctx.quadraticCurveTo(px + ux * len * 0.5 + uy * len * 0.12, py - uy * len * 0.5 + ux * len * 0.12, px + ux * len * 0.8 + uy * len * 0.3, py - uy * len * 0.8 + ux * len * 0.3); ctx.stroke(); // cauda de poeira: curva
      }
      sphere(ctx, px, py, 3.6, "#e8f4ff", 3);
      label(ctx, "Halley", px + 8, py + 12, "#d9efff", "left", 11.5);
    } else if (!full) label(ctx, `o cometa está a ${fmt(c.r, 1)} UA, fora do quadro`, w / 2, h - 16, "#a0aec8", "center", 11.5);
    const before = this.peri.filter((y) => y <= s.year).pop(), next = this.peri.find((y) => y > s.year);
    const v = Math.sqrt(4 * Math.PI ** 2 * (2 / c.r - 1 / s.a)) * 4.74; // km/s (UA/ano → km/s)
    hud(ctx, [
      { t: `Ano ${fmt(s.year, 1)}`, c: "#f2b56b", w: 700 },
      { t: `Distância ao Sol: ${fmt(c.r, 1)} UA · velocidade ${fmt(v, 0)} km/s`, c: "#dfe6f3" },
      { t: `Último periélio: ${before ? Math.round(before) : "—"} · próximo: ${next ? Math.round(next) : "—"}`, c: "#7cffb2", w: 700 },
      { t: `T = a^1,5 = ${fmt(s.T, 1)} anos (real: 74 a 79, por perturbações dos planetas)`, c: "#a0aec8", s: 11 },
    ]);
    label(ctx, "comprimento das caudas: esquemático", w - 12, h - 12, "#7f8fab", "right", 10);
  },
};

/* =====================================================================
   9 — EINSTEIN: (a) curvatura + precessão do periélio; (b) deflexão da luz
   (a) Analogia do lençol de borracha (limitada!). Profundidade ∝ −M/√(r²+0,22).
       Órbita: r = p / (1 + e·cos(kφ)),  k = 1 − ε  (ε exagerado ~10⁶ vezes);
       dφ/dt = L/r², L = √(GM·p). Avanço por órbita: Δφ = 2π(1/k − 1).
   (b) Luz: a = −(2GM/r²)·(r̂ − (r̂·v̂)v̂)  →  α = 4GM/(c²b)  (Newton daria metade).
   ===================================================================== */
const Einstein = {
  seed: 83,
  P: 1.3, E: 0.45,
  modes: [{ id: "curv", label: "Curvatura e Mercúrio" }, { id: "luz", label: "Deflexão da luz" }],
  reset(s) {
    s.M = s.M ?? 1; s.eps = s.eps ?? 0.08; s.phi = 0; s.trail = []; s.peri = []; s.lastPeriN = 0; s.b = s.b ?? 1.6; s.gm = s.gm ?? 0.06; s.grid = s.grid ?? true; s.orbs = s.orbs ?? 0;
  },
  onMode() {},
  controls(s) {
    if (s.mode === "luz") return [
      { type: "range", label: "Massa (exagerada)", min: 0.02, max: 0.2, step: 0.01, get: () => s.gm, set: (x) => { s.gm = x; }, fmt: (x) => fmt(x, 2) },
      { type: "range", label: "Raio do feixe destacado", min: 0.6, max: 3.2, step: 0.05, get: () => s.b, set: (x) => { s.b = x; }, fmt: (x) => fmt(x, 2) },
    ];
    return [
      { type: "range", label: "Massa do Sol", min: 0.5, max: 2, step: 0.05, get: () => s.M, set: (x) => { s.M = x; }, fmt: (x) => fmt(x, 2) + " ×" },
      { type: "range", label: "Precessão (exagerada)", min: 0, max: 0.15, step: 0.005, get: () => s.eps, set: (x) => { s.eps = x; s.trail = []; s.peri = []; s.phi = 0; }, fmt: (x) => fmt(x * 100, 1) + "%" },
      { type: "toggle", label: "Grade do espaço", get: () => s.grid, set: (v) => { s.grid = v; } },
    ];
  },
  update(s, dt) {
    if (s.mode === "luz") return;
    const p = this.P, e = this.E, k = 1 - s.eps, L = Math.sqrt(s.M * p), sim = dt * 1.4, n = Math.max(1, Math.ceil(sim / 0.01)), hs = sim / n;
    for (let i = 0; i < n; i++) { const r = p / (1 + e * Math.cos(k * s.phi)); s.phi += L / (r * r) * hs; }
    const r = p / (1 + e * Math.cos(k * s.phi));
    s.trail.push([r * Math.cos(s.phi), r * Math.sin(s.phi), r]); if (s.trail.length > 900) s.trail.shift();
    const nPeri = Math.floor(k * s.phi / TAU + 0.5);
    if (nPeri > s.lastPeriN) { s.lastPeriN = nPeri; const ph = TAU * nPeri / k; s.peri.push(ph); if (s.peri.length > 12) s.peri.shift(); }
  },
  well(r, M) { return -0.62 * M / Math.sqrt(r * r + 0.22); },
  trace(b, GM, f, R) {
    const pts = []; let x = -6.5, y = b, vx = 1, vy = 0, hit = false;
    for (let i = 0; i < 1000; i++) {
      pts.push([x, y]); const r = Math.hypot(x, y);
      if (r < R) { hit = true; break; }
      if (x > 6.5 || Math.abs(y) > 8) break;
      const ds = 0.03, rx = x / r, ry = y / r, dot = rx * vx + ry * vy, c = -f * GM / (r * r);
      vx += c * (rx - dot * vx) * ds; vy += c * (ry - dot * vy) * ds;
      const vn = Math.hypot(vx, vy); vx /= vn; vy /= vn; x += vx * ds; y += vy * ds;
    }
    return { pts, vx, vy, hit };
  },
  draw(ctx, w, h, s) { if (s.mode === "luz") this.drawLight(ctx, w, h, s); else this.drawCurv(ctx, w, h, s); },
  drawCurv(ctx, w, h, s) {
    const th = 0.95, sc = Math.min(w / 7.2, h / 6.2), cx = w / 2, cy = h / 2 + h * 0.03;
    const pr = (x, y, z) => [cx + sc * x, cy - sc * (y * Math.sin(th) + z * Math.cos(th))];
    const zf = (x, y) => this.well(Math.hypot(x, y), s.M);
    if (s.grid) {
      ctx.lineWidth = 1;
      for (let i = -6; i <= 6; i++) {
        const g = i * 0.55; ctx.strokeStyle = `rgba(108,196,255,${0.16 + 0.1 * (1 - Math.abs(i) / 6)})`;
        ctx.beginPath(); for (let j = -40; j <= 40; j++) { const u = j * 0.08, p = pr(u, g, zf(u, g)); j > -40 ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke();
        ctx.beginPath(); for (let j = -40; j <= 40; j++) { const u = j * 0.08, p = pr(g, u, zf(g, u)); j > -40 ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke();
      }
    }
    // rastro (rosácea) e linhas dos periélios
    for (const ph of s.peri) { const rp = this.P / (1 + this.E), a = pr(0, 0, zf(0, 0)), b = pr(rp * Math.cos(ph), rp * Math.sin(ph), zf(rp * Math.cos(ph), rp * Math.sin(ph))); line(ctx, a[0], a[1], b[0], b[1], "rgba(255,122,122,0.45)", 1, [3, 3]); }
    ctx.lineWidth = 1.8; ctx.lineCap = "round";
    for (let i = 1; i < s.trail.length; i++) { const q0 = s.trail[i - 1], q = s.trail[i], a = pr(q0[0], q0[1], zf(q0[0], q0[1])), b = pr(q[0], q[1], zf(q[0], q[1])); ctx.strokeStyle = `rgba(76,201,240,${0.1 + 0.8 * i / s.trail.length})`; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    const c = pr(0, 0, zf(0, 0)); sun(ctx, c[0], c[1] - 3, 9);
    const t = s.trail[s.trail.length - 1];
    if (t) { const p = pr(t[0], t[1], zf(t[0], t[1])); sphere(ctx, p[0], p[1] - 3, 5, "#b9b2a8", 2); label(ctx, "Mercúrio", p[0] + 9, p[1] - 10, "#e8eef9", "left", 11); }
    const k = 1 - s.eps, adv = 360 * (1 / k - 1);
    hud(ctx, [
      { t: `Avanço do periélio: ${fmt(adv, 1)}° por órbita (exagerado)`, c: "#ff9a9a", w: 700 },
      { t: "real: 0,1″ por órbita (43″ por século)", c: "#a0aec8" },
      { t: "O centro do Sol afunda o tecido do espaço-tempo", c: "#dfe6f3" },
    ]);
    label(ctx, "analogia 2D: o espaço-tempo real tem 4 dimensões", w - 12, h - 12, "#7f8fab", "right", 10);
  },
  drawLight(ctx, w, h, s) {
    const k = w / 14, cx = w / 2, cy = h / 2, R = 0.35;
    const X = (x) => cx + x * k, Y = (y) => cy - y * k;
    for (let i = -3; i <= 3; i++) { if (i === 0) continue; const b = i * 0.85 + Math.sign(i) * 0.25; const tr = this.trace(b, s.gm, 2, R); ctx.strokeStyle = "rgba(255,230,160,0.28)"; ctx.lineWidth = 1.2; ctx.beginPath(); tr.pts.forEach((q, j) => (j ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1])))); ctx.stroke(); }
    const tn = this.trace(s.b, s.gm, 1, R), tg = this.trace(s.b, s.gm, 2, R);
    ctx.strokeStyle = "rgba(108,196,255,0.9)"; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]); ctx.beginPath(); tn.pts.forEach((q, j) => (j ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1])))); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = "#ffd25e"; ctx.lineWidth = 2.4; ctx.beginPath(); tg.pts.forEach((q, j) => (j ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1])))); ctx.stroke();
    sun(ctx, X(0), Y(0), R * k * 0.9);
    label(ctx, "Sol", X(0) + 14, Y(0) + 16, "#ffd98a", "left", 11);
    earth(ctx, X(6.2), Y(0), 6); label(ctx, "Terra", X(6.2), Y(0) + 16, "#9fd0ff", "center", 11);
    const st = [-6.3, s.b]; sphere(ctx, X(st[0]), Y(st[1]), 4, "#fff4cf", 2.5);
    label(ctx, "estrela (posição real)", X(st[0]) + 8, Y(st[1]) - 10, "#fff4cf", "left", 10.5);
    let alpha = 0;
    if (!tg.hit && tg.pts.length > 2) {
      const e = tg.pts[tg.pts.length - 1], tt = (e[0] + 6.3) / tg.vx, ya = e[1] - tg.vy * tt;
      line(ctx, X(e[0]), Y(e[1]), X(-6.3), Y(ya), "rgba(255,210,94,0.35)", 1.2, [2, 4]);
      ctx.strokeStyle = "#ffd25e"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(-6.3), Y(ya), 5, 0, TAU); ctx.stroke();
      label(ctx, "posição aparente", X(-6.3) + 8, Y(ya) - 10, "#ffd25e", "left", 10.5, 700);
      alpha = -Math.atan2(tg.vy, tg.vx);
    }
    hud(ctx, [
      { t: tg.hit ? "o feixe atinge o Sol" : `desvio (relatividade): ${fmt(alpha * 180 / Math.PI, 1)}°  ≈ 4GM/b = ${fmt(4 * s.gm / s.b * 180 / Math.PI, 1)}°`, c: "#ffd25e", w: 700 },
      { t: `Newton: metade (2GM/b = ${fmt(2 * s.gm / s.b * 180 / Math.PI, 1)}°)`, c: "#6cc4ff", w: 700 },
      { t: "real, na borda do Sol: 1,75″ (Eddington, Sobral e Príncipe, 1919)", c: "#a0aec8", s: 11 },
    ]);
    label(ctx, "desvio exagerado dezenas de milhares de vezes", w - 12, h - 12, "#7f8fab", "right", 10);
  },
};

/* =====================================================================
   10 — HUBBLE: expansão do espaço, sem centro
   Coordenadas comóveis χ (fixas); distância física d = a(t)·χ ; H = ȧ/a.
   Velocidade de recessão v = H·d (lei de Hubble–Lemaître).
   Cada galáxia vê as outras se afastarem: não há centro. Periodicidade no
   cubo comóvel: as diferenças são sempre "dobradas" para (−B/2, B/2].
   Luz: λ_obs/λ_emit = a_obs/a_emit  →  1 + z.
   ===================================================================== */
const Hubble = {
  seed: 97, B: 9, H: 0.35,
  gal: (() => {
    const r = rng(777), g = [], B = 9, n = 8, c = B / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.push({ x: -B / 2 + (i + 0.5) * c + (r() - 0.5) * 0.7, y: -B / 2 + (j + 0.5) * c + (r() - 0.5) * 0.7, vx: (r() - 0.5) * 0.5, vy: (r() - 0.5) * 0.5, hue: r(), sz: 1.6 + r() * 1.6 });
    return g;
  })(),
  modes: [{ id: "exp", label: "Expansão (Hubble–Lemaître)" }, { id: "luz", label: "Luz e redshift" }],
  reset(s) { s.u = 0; s.obs = s.obs ?? 27; s.vec = s.vec ?? true; s.pec = s.pec ?? false; s.wv = 0; },
  onMode() {},
  controls(s) {
    if (s.mode === "luz") return [];
    return [
      { type: "button", label: "Trocar de observador", action: () => { s.obs = (s.obs * 7 + 13) % this.gal.length; } },
      { type: "toggle", label: "Setas v = H·d", get: () => s.vec, set: (v) => { s.vec = v; } },
      { type: "toggle", label: "Movimentos próprios (peculiares)", get: () => s.pec, set: (v) => { s.pec = v; } },
    ];
  },
  update(s, dt) {
    s.u += dt * 0.35; if (Math.exp(this.H * s.u) > (s.mode === "luz" ? 3.4 : 2.6)) s.u = 0;
    s.wv += dt * 70;
  },
  wrap(d) { const B = this.B; return d - B * Math.round(d / B); },
  draw(ctx, w, h, s) { if (s.mode === "luz") this.drawLight(ctx, w, h, s); else this.drawExp(ctx, w, h, s); },
  drawExp(ctx, w, h, s) {
    const wide = w >= h * 1.15, a = Math.exp(this.H * s.u);
    const S = wide ? Math.min(w * 0.58, h) : Math.min(w, h * 0.64);
    const A = { x: wide ? 0 : (w - S) / 2, y: 0, w: S, h: S }, cx = A.x + S / 2, cy = A.y + S / 2, k = S * 0.5 / 4.5;
    const o = this.gal[s.obs], list = [];
    this.gal.forEach((g, i) => {
      const dx = this.wrap(g.x - o.x) * a + (s.pec ? (g.vx - o.vx) * s.u : 0), dy = this.wrap(g.y - o.y) * a + (s.pec ? (g.vy - o.vy) * s.u : 0);
      const vx = this.H * this.wrap(g.x - o.x) * a + (s.pec ? g.vx - o.vx : 0), vy = this.H * this.wrap(g.y - o.y) * a + (s.pec ? g.vy - o.vy : 0);
      list.push({ i, dx, dy, vx, vy, d: Math.hypot(dx, dy) });
    });
    ctx.save(); ctx.beginPath(); ctx.rect(A.x, A.y, S, S); ctx.clip();
    for (const q of list) {
      const x = cx + q.dx * k, y = cy - q.dy * k; if (q.i === s.obs) continue;
      if (Math.abs(q.dx * k) > S / 2 + 8 || Math.abs(q.dy * k) > S / 2 + 8) continue;
      const g = this.gal[q.i], t = clamp(q.d / 6, 0, 1), col = `hsl(${lerp(205, 8, t)}, 85%, ${lerp(78, 62, t)}%)`;
      ctx.fillStyle = col; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(x, y, g.sz * 2.6, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(x, y, g.sz, 0, TAU); ctx.fill();
      if (s.vec) arrow(ctx, x, y, x + q.vx * k * 0.85, y - q.vy * k * 0.85, "rgba(255,210,94,0.85)", 1.3, 5);
    }
    ctx.restore();
    ctx.strokeStyle = "#1f2b42"; ctx.lineWidth = 1; ctx.strokeRect(A.x + 0.5, A.y + 0.5, S - 1, S - 1);
    sphere(ctx, cx, cy, 5, "#ffffff", 3); circle(ctx, cx, cy, 11, "rgba(255,255,255,0.6)", 1.2);
    label(ctx, "observador", cx + 14, cy - 12, "#ffffff", "left", 11, 700);
    line(ctx, A.x + 12, A.y + S - 16, A.x + 12 + 2 * k, A.y + S - 16, "#a0aec8", 2); label(ctx, "régua fixa: 2 unidades", A.x + 18 + 2 * k, A.y + S - 16, "#a0aec8", "left", 10);
    hud(ctx, [{ t: `Fator de escala a = ${fmt(a, 2)}`, c: "#f2b56b", w: 700 }, { t: "as galáxias não se movem: o espaço entre elas cresce", c: "#a0aec8", s: 11 }], A.x + 10, A.y + 16);
    // Diagrama de Hubble: velocidade × distância
    const pl = wide ? { x: S + 46, y: 40, w: w - S - 66, h: h - 96 } : { x: 46, y: S + 28, w: w - 66, h: h - S - 70 };
    if (pl.w > 80 && pl.h > 60) {
      panel(ctx, pl.x, pl.y, pl.w, pl.h, "rgba(10,15,26,0.8)");
      const dm = 6, vm = 2.8, gx = (d) => pl.x + d / dm * pl.w, gy = (v) => pl.y + pl.h - (v + 0.6) / (vm + 0.6) * pl.h;
      line(ctx, pl.x, gy(0), pl.x + pl.w, gy(0), "rgba(255,255,255,0.15)", 1);
      line(ctx, gx(0), gy(0), gx(dm), gy(this.H * dm), "rgba(255,217,138,0.75)", 1.4, [5, 4]);
      label(ctx, "v = H·d", gx(dm * 0.62), gy(this.H * dm * 0.62) - 12, "#ffd98a", "center", 10.5);
      for (const q of list) {
        if (q.i === s.obs || q.d > dm) continue;
        const vr = (q.vx * q.dx + q.vy * q.dy) / q.d, t = clamp(q.d / 6, 0, 1);
        ctx.fillStyle = `hsl(${lerp(205, 8, t)}, 85%, 68%)`; ctx.beginPath(); ctx.arc(gx(q.d), gy(vr), 2.6, 0, TAU); ctx.fill();
      }
      label(ctx, "distância →", pl.x + pl.w, pl.y + pl.h + 12, "#a0aec8", "right", 10);
      label(ctx, "velocidade ↑", pl.x, pl.y - 12, "#a0aec8", "left", 10.5);
      label(ctx, `H = ȧ/a = ${fmt(this.H, 2)}`, pl.x + pl.w, pl.y - 12, "#ffd98a", "right", 10.5);
    }
  },
  drawLight(ctx, w, h, s) {
    const a = Math.exp(this.H * s.u * 1.0) * (1 + 0.0), z = a - 1, lam0 = 656.3;
    // Espectro
    const sp = { x: 30, y: 78, w: w - 60, h: 40 }, L0 = 300, L1 = 2300;
    const lx = (l) => sp.x + (l - L0) / (L1 - L0) * sp.w;
    ctx.fillStyle = "#070b14"; ctx.fillRect(sp.x, sp.y, sp.w, sp.h);
    const gr = ctx.createLinearGradient(lx(380), 0, lx(750), 0);
    ["#5b2a86", "#2a4fd6", "#1fb5d6", "#2fd06b", "#e6e22a", "#ff9a1f", "#e0301f"].forEach((c, i) => gr.addColorStop(i / 6, c));
    ctx.globalAlpha = 0.85; ctx.fillStyle = gr; ctx.fillRect(lx(380), sp.y, lx(750) - lx(380), sp.h); ctx.globalAlpha = 1;
    ctx.strokeStyle = "#1f2b42"; ctx.strokeRect(sp.x + 0.5, sp.y + 0.5, sp.w - 1, sp.h - 1);
    line(ctx, lx(lam0), sp.y - 6, lx(lam0), sp.y + sp.h + 6, "rgba(255,255,255,0.8)", 2, [3, 3]);
    label(ctx, "linha de laboratório (Hα, 656 nm)", lx(lam0), sp.y - 12, "#ffffff", "center", 10.5);
    const lo = lam0 * a;
    line(ctx, lx(lo), sp.y, lx(lo), sp.y + sp.h, "#000000", 4); line(ctx, lx(lo), sp.y, lx(lo), sp.y + sp.h, "#ff5a4a", 2);
    label(ctx, `linha observada: ${fmt(lo, 0)} nm`, lx(lo), sp.y + sp.h + 16, "#ff9a8a", "center", 11, 700);
    label(ctx, "ultravioleta · visível · infravermelho →", sp.x, sp.y + sp.h + 34, "#7f8fab", "left", 10);
    // Onda: o comprimento de onda cresce junto com o espaço
    const wy = h * 0.62, A = 26, lam = 34 * a;
    ctx.strokeStyle = "rgba(160,174,200,0.5)"; ctx.lineWidth = 1.2; ctx.setLineDash([3, 4]); ctx.beginPath();
    for (let x = 30; x <= w - 30; x += 2) { const y = wy + 70 - A * 0.7 * Math.sin(TAU * (x - s.wv) / 34); x === 30 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = "#ffd25e"; ctx.lineWidth = 2.4; ctx.beginPath();
    for (let x = 30; x <= w - 30; x += 2) { const y = wy - 10 - A * Math.sin(TAU * (x - s.wv) / lam); x === 30 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
    label(ctx, "luz ao chegar (esticada pelo espaço)", 30, wy - 48, "#ffd25e", "left", 11, 700);
    label(ctx, "luz ao sair da galáxia", 30, wy + 112, "#a0aec8", "left", 10.5);
    hud(ctx, [{ t: `O universo cresceu ${fmt(a, 2)}× durante a viagem da luz`, c: "#f2b56b", w: 700 }], 30, 18);
    label(ctx, `1 + z = a(chegada)/a(saída) = ${fmt(a, 2)}   →   z = ${fmt(z, 2)}`, w / 2, h - 34, "#dfe6f3", "center", 12.5, 700);
    label(ctx, z < 0.1 ? "z pequeno: z ≈ v/c vale como aproximação" : "z grande: não é uma velocidade simples (v/c ≠ z)", w / 2, h - 14, "#a0aec8", "center", 11);
  },
};

/* =====================================================================
   CONTEÚDO DIDÁTICO
   Para cada modelo: o problema que resolveu, o que mudou em relação ao anterior
   (cartões + tabela "antes → depois"), o que observar e a linha do comparador.
   ===================================================================== */
const GROUPS = [
  { name: "Terra no centro" },
  { name: "Sol no centro", rev: "Revolução copernicana: a Terra sai do centro" },
  { name: "Telescópio e órbitas", rev: "Evidências e matemática: instrumento e dados precisos" },
  { name: "Gravidade", rev: "Síntese newtoniana: uma só lei para Terra e céu" },
  { name: "Espaço-tempo e universo", rev: "Relatividade e cosmologia: o universo tem história" },
];

const CMP_ROWS = ["Centro dos planetas", "A Terra", "Trajetórias", "O que move os astros", "Evidência principal", "Explica bem", "Deixa em aberto"];

const EXPOS = [
  {
    id: "aristoteles", g: 0, model: Aristoteles, name: "Aristóteles", yl: "séc. IV a.C.", dates: "384–322 a.C. · Atenas", tag: "Esferas homocêntricas",
    thesis: "A Terra está imóvel no centro; os astros são levados por esferas de éter, perfeitas e eternas.",
    from: null,
    solved: "Deu uma explicação única e coerente para o céu: os astros se repetem porque o movimento circular uniforme é o único perfeito e eterno, e a Terra fica parada porque o centro é o lugar natural dos corpos pesados.",
    changed: "Separou o cosmos em dois mundos: o <b>sublunar</b> (quatro elementos, mudança e corrupção) e o <b>supralunar</b> (éter, círculos perfeitos). Partindo das esferas de Eudoxo e Calipo, tratou-as como esferas reais, encaixadas umas nas outras (47 ou 55, conforme a leitura do texto).",
    diff: null,
    ctx: "Atenas, século IV a.C. Só havia o olho nu. Eudoxo criou esferas concêntricas girando em eixos inclinados para imitar o vaivém dos planetas, e Calipo acrescentou esferas. Aristóteles reuniu isso a uma física: cada elemento tem seu lugar natural (a terra tende ao centro, o fogo sobe) e o éter se move em círculos.",
    prob: "Como explicar o que se vê (um céu que gira todo dia e planetas que “passeiam” entre as estrelas) usando uma física coerente com o que acontece aqui na Terra?",
    idea: ["A Terra é esférica (a sombra dela na Lua é sempre circular) e imóvel (uma pedra jogada para cima cai no mesmo lugar; não se vê paralaxe nas estrelas).", "Cada astro é levado por esferas de éter com o mesmo centro (<b>homocêntricas</b>), em movimento circular uniforme.", "Acima da Lua o céu é imutável; abaixo dela tudo nasce, muda e acaba."],
    observe: ["Ative <b>Rotação diária</b>: a esfera das estrelas arrasta todo o céu para oeste em 24 h, e cada astro ainda anda devagar para leste.", "Acompanhe Vênus e Mercúrio: eles nunca se afastam muito do Sol, como no céu real (elongação máxima de cerca de 46° e 23°).", "Desligue <b>Mostrar as esferas</b>: todas as órbitas têm o mesmo centro, a Terra."],
    terms: [["Homocêntrico", "Com o mesmo centro: aqui, todas as esferas giram em torno da Terra."], ["Éter", "Material incorruptível dos céus, diferente dos quatro elementos da Terra."], ["Mundo sublunar", "Região entre a Terra e a Lua, onde há mudança."], ["Primeiro Motor", "Princípio que sustenta o movimento do céu, sem ser movido por nada."]],
    open: "Com esferas concêntricas, a distância entre a Terra e cada planeta nunca muda; então o brilho deveria ser constante, o que não acontece. O vaivém dos planetas só é imitado de forma aproximada.",
    next: "Ptolomeu abandona o ideal de esferas com o mesmo centro para acertar os números da observação.",
    math: "Cada planeta usa várias esferas com eixos inclinados; a combinação traça uma curva em forma de “8” (a hipópede), parecida com o vaivém observado. O raio nunca varia, por isso o brilho também não.",
    note: "Os períodos são os reais (tempo em dias). Cada astro é desenhado numa única esfera, embora o sistema de Aristóteles tivesse dezenas. As distâncias entre as esferas foram espaçadas igualmente só para caber na tela.",
    cmp: ["A própria Terra", "Imóvel, no centro", "Círculos (esferas) concêntricos", "Esferas de éter e o Primeiro Motor", "Observação a olho nu; física dos lugares naturais", "Ciclo do dia, ordem dos astros, ausência de movimento da Terra", "Laços retrógrados e variação de brilho"],
  },
  {
    id: "ptolomeu", g: 0, model: Ptolomeu, name: "Ptolomeu", yl: "séc. II d.C.", dates: "c. 100–170 d.C. · Alexandria", tag: "Epiciclos e equante",
    thesis: "Mantém a Terra no centro, mas troca as esferas por círculos combinados (deferente, epiciclo e equante) para acertar as posições dos planetas.",
    from: "Aristóteles", since: "≈ 500 anos depois",
    solved: "Prever com boa precisão onde cada planeta estará no céu, incluindo o movimento retrógrado e a variação de brilho. Foi a primeira teoria quantitativa de uso prático, com tabelas para calendários e navegação.",
    changed: "Deixou de exigir esferas com o mesmo centro. Cada planeta gira num pequeno círculo (<b>epiciclo</b>) cujo centro percorre um círculo maior (<b>deferente</b>) deslocado da Terra. O <b>equante</b> é um ponto de onde o ângulo parece crescer de modo uniforme: o movimento só é uniforme visto dele, não do centro do círculo.",
    diff: [["Distância Terra–planeta", "constante", "varia (o brilho muda)"], ["Laço retrógrado", "só aproximado", "explicado pelo epiciclo"], ["Centro do círculo", "a Terra", "ponto deslocado (excêntrico)"], ["Movimento uniforme", "em torno do centro", "visto do equante"]],
    ctx: "Alexandria, Egito romano. O <i>Almagesto</i> (c. 150 d.C.) reúne séculos de observações, entre elas as de Hiparco, e oferece tabelas para cada planeta. O objetivo era “salvar os fenômenos”: reproduzir as posições observadas com círculos.",
    prob: "Os planetas mudam de brilho (logo, de distância) e às vezes andam para trás entre as estrelas. Como obter isso com círculos mantendo a Terra no centro?",
    idea: ["<b>Epiciclo:</b> quando o planeta está na parte do epiciclo mais próxima da Terra, ele anda para trás no céu e fica mais brilhante.", "<b>Excêntrico:</b> o deferente não é centrado na Terra, então o planeta se aproxima e se afasta ao longo da órbita.", "<b>Equante:</b> o planeta é mais lento no lado distante e mais rápido no lado próximo; a regularidade só aparece vista de um ponto Q."],
    observe: ["Veja o laço: o rastro de Marte fica vermelho quando ele anda para trás. A faixa inferior mostra o mesmo laço como a Terra o vê.", "Ligue e desligue o <b>equante</b>: a posição de Marte no céu muda um pouco, e o equante existe justamente para ajustar essas diferenças.", "Quando a distância Terra–Marte é mínima, o brilho é máximo, e é nessa hora que Marte anda para trás."],
    terms: [["Deferente", "Círculo grande que o centro do epiciclo percorre."], ["Epiciclo", "Círculo pequeno em que o planeta gira."], ["Equante", "Ponto de onde o centro do epiciclo parece girar com velocidade angular constante."], ["Movimento retrógrado", "Quando o planeta parece andar para trás entre as estrelas."]],
    open: "Uma coincidência sem explicação: nos planetas externos, o raio do epiciclo está sempre alinhado com a direção Terra–Sol; em Vênus e Mercúrio, o centro do epiciclo fica na linha Terra–Sol. No modelo, isso é um ajuste, não uma consequência.",
    next: "Copérnico mostra que a coincidência deixa de ser mistério se a Terra for um dos planetas que giram em torno do Sol.",
    math: "O centro do epiciclo D tem ângulo uniforme visto do equante Q, com |EC| = |CQ| = e·R (E = Terra, C = centro do deferente) e |CD| = R. O planeta fica em D mais um vetor de raio r, paralelo à direção Terra–Sol (planeta externo).",
    note: "Só Marte, com R = 1,52 UA e r = 1 UA (a razão real). A excentricidade inicial de 0,1 é um valor típico do Almagesto para Marte. O Sol gira em um círculo de 1 UA. O modelo de Vênus (em Galileu) é uma versão simplificada do esquema de Ptolomeu.",
    cmp: ["A Terra (círculos levemente deslocados)", "Imóvel (quase no centro)", "Deferentes, epiciclos e equante", "Movimento circular uniforme, visto do equante", "Observações acumuladas desde a Babilônia e Hiparco, reunidas no Almagesto", "Posições, laços retrógrados, brilho", "Coincidência Sol–epiciclo; o equante contraria a uniformidade"],
  },
  {
    id: "copernico", g: 1, model: Copernico, name: "Copérnico", yl: "1543", dates: "1473–1543 · Frombork", tag: "Sol no centro",
    thesis: "O Sol (ou um ponto perto dele) é o centro. A Terra é um planeta que gira em torno de si e do Sol, e as coincidências do modelo anterior deixam de ser coincidências.",
    from: "Ptolomeu", since: "≈ 1 400 anos depois",
    solved: "Explicou, de forma natural, por que os planetas externos fazem laços quando estão em oposição ao Sol e por que Vênus e Mercúrio nunca se afastam muito dele. Também deu a ordem dos planetas e a escala relativa das órbitas.",
    changed: "A Terra passa a ser um planeta: gira em 1 dia (explica o movimento diário do céu) e orbita o Sol em 1 ano. O epiciclo dos planetas externos vira o reflexo do movimento da própria Terra. Mas as órbitas continuam círculos, e Copérnico ainda usa epiciclos pequenos para corrigir as posições.",
    diff: [["Centro do cosmos", "a Terra", "o Sol (ou um ponto perto dele)"], ["Movimento diário", "o céu gira", "a Terra gira em 24 h"], ["Laço retrógrado", "epiciclo ajustado", "Terra ultrapassa o planeta"], ["Órbitas", "círculos e equante", "círculos e epiciclos pequenos"]],
    ctx: "Frombork, Polônia. O Sol como centro já tinha sido proposto por Aristarco de Samos (século III a.C.). Copérnico fez o trabalho matemático completo no <i>De revolutionibus</i> (1543), publicado no ano de sua morte. Ele quis eliminar o equante, que considerava uma quebra do movimento uniforme.",
    prob: "O sistema de Ptolomeu funciona, mas é um conjunto de ajustes sem ligação: por que o epiciclo dos planetas externos acompanha o Sol? Por que Vênus e Mercúrio ficam sempre perto dele?",
    idea: ["Os planetas, a Terra inclusive, giram em torno do Sol, em ordem de período: Mercúrio, Vênus, Terra, Marte, Júpiter, Saturno.", "O laço retrógrado é aparente: a Terra, que é mais rápida, ultrapassa Marte, como um carro que ultrapassa outro na estrada.", "Se a Terra se move, deveria haver paralaxe das estrelas. Copérnico respondeu que elas estão muito longe; a paralaxe só foi medida por Bessel, em 1838."],
    observe: ["Ligue a <b>Linha Terra → Marte</b>: na oposição, a Terra ultrapassa Marte e a direção de observação inverte o sentido de giro, o que gera o laço.", "Troque para <b>Terra fixa</b>: as posições relativas são as mesmas e o céu da faixa inferior não muda.", "Ligue o <b>Epiciclo de correção</b>: Marte passa a andar num círculo deslocado com um pequeno epiciclo, o recurso (equivalente a uma elipse de 1ª ordem) usado antes de Kepler.", "Ligue <b>Rotação da Terra</b> para ver por que o céu parece girar uma vez por dia."],
    terms: [["Heliocentrismo", "O Sol é o centro das órbitas dos planetas."], ["Oposição", "Quando a Terra está entre o Sol e o planeta externo."], ["Paralaxe estelar", "Pequena mudança aparente de posição de uma estrela quando a Terra se move."], ["Referencial", "O ponto de vista em relação ao qual descrevemos o movimento."]],
    open: "Os círculos ainda não acertam as posições dos planetas; falta uma lei física para o movimento; e não havia prova observacional de que a Terra se move (ninguém via paralaxe).",
    next: "Tycho Brahe propõe um compromisso e, mais importante, produz dados muito melhores.",
    math: "As posições são heliocêntricas: P = a·(cos θ, sen θ), com θ = θ₀ + 2πt/T e os períodos siderais reais. O que se vê da Terra é a diferença P_planeta − P_Terra.",
    note: "Órbitas circulares e no mesmo plano, em escala linear real (de 2,8 a 11 UA no Alcance). A Lua está a uma distância exagerada. O epiciclo de correção usa uma excentricidade 1,6 vez a real de Marte (0,093) para ficar visível.",
    cmp: ["O Sol (ou um ponto perto dele)", "Um planeta que gira e orbita", "Círculos e epiciclos pequenos", "Sem teoria física clara", "Simplicidade, ordem e escala das órbitas", "Laços retrógrados, ordem dos planetas, coincidências", "Posições ainda imprecisas; sem paralaxe observada"],
  },
  {
    id: "tycho", g: 1, model: Tycho, name: "Tycho Brahe", yl: "1588", dates: "1546–1601 · Uraniborg e Praga", tag: "Geo-heliocêntrico",
    thesis: "Um compromisso: a Terra fica imóvel, o Sol e a Lua giram em torno dela, mas os outros planetas giram em torno do Sol.",
    from: "Copérnico", since: "≈ 45 anos depois",
    solved: "Manteve a Terra imóvel, sem exigir uma paralaxe estelar que não se observava, e ainda explicou os laços retrógrados. Além disso, reuniu os dados mais precisos da época, medidos a olho nu.",
    changed: "Geometricamente, é o sistema copernicano visto de um referencial fixo na Terra: as posições relativas são as mesmas, e por isso os dois modelos prevêem o mesmo céu. A diferença física é que a órbita de Marte cruza a do Sol, o que torna impossível a existência de esferas sólidas. O cometa de 1577 também mostrou que os cometas ficam além da Lua.",
    diff: [["A Terra", "orbita o Sol", "imóvel no centro"], ["O Sol", "centro dos planetas", "gira em torno da Terra"], ["Marte e Sol", "órbitas separadas", "órbitas se cruzam"], ["Esferas sólidas", "possíveis", "impossíveis (cruzamento)"]],
    ctx: "Observatório de Uraniborg, na ilha de Ven, e depois Praga. Sem telescópio, Tycho construiu instrumentos enormes e mediu posições com precisão de cerca de 1 minuto de arco (≈ 1/30 do diâmetro da Lua). Em 1600, Kepler tornou-se seu assistente.",
    prob: "Copérnico exigia uma Terra em movimento, mas não se via paralaxe nas estrelas e a física de Aristóteles contrariava esse movimento. Como aproveitar a simplicidade de órbitas em torno do Sol sem mover a Terra?",
    idea: ["O Sol e a Lua orbitam a Terra; Mercúrio, Vênus, Marte, Júpiter e Saturno orbitam o Sol.", "O Sol leva os planetas junto numa órbita anual em torno da Terra imóvel.", "O cometa de 1577 não mostrou paralaxe diurna: ficava além da Lua, e atravessava as “esferas” sem quebrá-las."],
    observe: ["Alterne entre <b>Sol fixo</b> e <b>Terra fixa</b>: o desenho muda, mas a faixa de céu inferior fica idêntica.", "Com <b>Terra fixa</b>, o Sol percorre um círculo. Onde aparecer ✕, as órbitas de Marte e do Sol se cruzam: nenhuma esfera sólida poderia existir.", "Aumente o <b>Alcance</b>: Júpiter e Saturno também giram em torno do Sol, que gira em torno da Terra."],
    terms: [["Geo-heliocêntrico", "Terra no centro do universo; planetas girando em torno do Sol."], ["Paralaxe", "Mudança aparente de posição por mudança do ponto de vista."], ["Minuto de arco", "1/60 de grau; o diâmetro da Lua é ≈ 30 minutos de arco."], ["Referencial", "Ponto de vista em relação ao qual se descreve o movimento."]],
    open: "Tycho tinha excelentes dados, mas não uma lei que os explicasse, e o “Sol orbitando a Terra” não tem causa física: nada diz por que um corpo enorme giraria em torno de um pequeno.",
    next: "Galileu aponta o telescópio para o céu, e as observações vão separar Ptolomeu dos outros dois modelos.",
    math: "X(P) = P_helio − τ·Terra_helio. Com τ = 0, o referencial é o do Sol; com τ = 1, o da Terra. A diferença de posição entre quaisquer dois corpos não depende de τ.",
    note: "Mesma geometria do modelo de Copérnico, em escala linear real. A Lua tem distância exagerada. O símbolo ✕ marca os pontos em que a órbita de Marte (em torno do Sol) cruza a do Sol (em torno da Terra).",
    cmp: ["A Terra (para o Sol e a Lua); o Sol (para os planetas)", "Imóvel, no centro", "Círculos", "Sem teoria física", "Dados de grande precisão; cometa de 1577", "Mesmas previsões de posição de Copérnico; sem paralaxe necessária", "Causa física; por que o Sol, e não a Terra, carregaria os planetas"],
  },
  {
    id: "galileu", g: 2, model: Galileu, name: "Galileu Galilei", yl: "1610", dates: "1564–1642 · Pádua e Florença", tag: "Telescópio",
    thesis: "O telescópio mostra um céu que Ptolomeu não previa: Vênus tem todas as fases e Júpiter tem luas, então nem tudo gira em torno da Terra.",
    from: "Tycho Brahe", since: "≈ 20 anos depois",
    solved: "Trouxe evidência direta: as fases de Vênus refutam o modelo de Ptolomeu; as luas de Júpiter mostram outros centros de movimento; montanhas na Lua e manchas no Sol mostram que o céu não é perfeito nem imutável.",
    changed: "O debate saiu da filosofia e foi para a observação. Atenção: as fases de Vênus eliminam Ptolomeu, mas <b>não</b> decidem entre Copérnico e Tycho, porque os dois prevêem as mesmas fases.",
    diff: [["Fases de Vênus", "só finas (Ptolomeu)", "todas, até quase cheia"], ["Centros de movimento", "só a Terra", "a Terra e também Júpiter"], ["Superfície da Lua", "lisa e perfeita", "montanhas e crateras"], ["O Sol", "puro e imutável", "manchas que se movem"]],
    ctx: "Pádua e Florença, 1609–1610. Galileu aperfeiçoou a luneta (inventada na Holanda) e a apontou para o céu. O <i>Sidereus Nuncius</i> saiu em março de 1610; as fases de Vênus foram vistas no fim daquele ano. Em 1633, a Inquisição o condenou.",
    prob: "Ptolomeu, Copérnico e Tycho explicam o laço retrógrado de modos diferentes, mas parecidos. Como decidir entre eles? Só observando algo que preveem de forma diferente.",
    idea: ["<b>Luas de Júpiter:</b> quatro pontos que mudam de lado noite após noite orbitam Júpiter. Logo, nem tudo gira em torno da Terra.", "<b>Fases de Vênus:</b> se ele estivesse sempre entre a Terra e o Sol (Ptolomeu), só mostraria fases finas. Galileu viu fases quase cheias, o que exige Vênus passar por trás do Sol.", "<b>Lua e Sol:</b> montanhas e manchas mostram que o céu é irregular e muda."],
    observeBy: {
      luas: ["Acompanhe o caderno: a cada “noite”, as quatro luas aparecem em posições diferentes ao lado de Júpiter, como nos desenhos de Galileu.", "Ligue a <b>Vista de cima</b>: as luas giram em órbitas. De lado, parecem ir e voltar numa reta.", "Io completa uma volta em menos de 2 dias; Calisto leva mais de 16."],
      venus: ["Escolha <b>Ptolomeu</b>: o gráfico mostra que a fração iluminada nunca passa de 50% (só fases finas).", "Escolha <b>Copérnico / Tycho</b>: Vênus vai de nova a quase cheia, e o tamanho aparente muda muito (grande quando fina, pequeno quando cheia).", "Compare: o que Galileu viu (fases cheias e tamanhos muito diferentes) só combina com o segundo modelo."],
    },
    terms: [["Fase", "Parte iluminada do astro vista da Terra."], ["Satélite natural", "Corpo que orbita um planeta."], ["Elongação", "Ângulo entre o planeta e o Sol visto da Terra."], ["Luneta", "Instrumento óptico com lentes para ver coisas distantes."]],
    open: "Galileu refuta Ptolomeu, mas não dá a lei do movimento: por que os planetas se movem assim? Ele ainda pensava em círculos.",
    next: "Kepler, contemporâneo de Galileu, descobre a forma das órbitas com os dados de Tycho.",
    math: "Fração iluminada = (1 + cos i)/2, em que i é o ângulo Sol–Vênus–Terra. Em Ptolomeu, Vênus fica mais perto da Terra que o Sol, então i fica sempre acima de 90° e a fração, abaixo de 50%.",
    note: "Luas: períodos e distâncias reais (em raios de Júpiter). Vênus: o modelo de Ptolomeu usa um epiciclo de razão 0,72 centrado na linha Terra–Sol, com a mesma elongação máxima (≈ 46°) que o modelo heliocêntrico. A ordem de publicação de Kepler (1609) é anterior à de Galileu (1610).",
    cmp: ["O Sol (Galileu defendeu Copérnico); Júpiter é centro de suas luas", "Em movimento, segundo Galileu; as observações sozinhas não excluem o modelo de Tycho", "Círculos", "Inércia e movimento relativo, sem lei de gravitação", "Telescópio: luas, fases, montanhas, manchas", "Refuta Ptolomeu (fases de Vênus); mostra um céu imperfeito", "Prova direta do movimento da Terra (paralaxe só em 1838); a causa do movimento"],
  },
  {
    id: "kepler", g: 2, model: Kepler, name: "Johannes Kepler", yl: "1609", dates: "1571–1630 · Praga e Linz", tag: "Órbitas elípticas",
    thesis: "Os planetas orbitam o Sol em elipses, com o Sol num foco; andam mais rápido perto dele; e o quadrado do período é proporcional ao cubo da distância média.",
    from: "Galileu", since: "mesma época (1609–1619)",
    solved: "Acertou as posições de Marte com a precisão dos dados de Tycho: uma diferença de 8 minutos de arco o obrigou a abandonar os círculos. Deu três regras simples que valem para todos os planetas.",
    changed: "Abandonou dois mil anos de círculos e de movimento uniforme. Não há epiciclos nem equante, e a velocidade varia ao longo da órbita. O Sol passa a ser o centro da força que move os planetas, mas ainda sem lei da gravitação.",
    diff: [["Forma da órbita", "círculo (e epiciclos)", "elipse"], ["Velocidade", "uniforme", "maior perto do Sol"], ["Centro", "ponto vazio ou o Sol", "o Sol, num foco"], ["Relação entre planetas", "sem regra", "T² ∝ a³"]],
    ctx: "Praga e Linz. Kepler herdou as observações de Tycho em 1601. Depois de anos de cálculos sobre Marte, uma discrepância de 8 minutos de arco (≈ 1/4 do diâmetro da Lua) o levou à elipse. A <i>Astronomia Nova</i> (1609) traz as duas primeiras leis; <i>Harmonices Mundi</i> (1619), a terceira.",
    prob: "Nenhum arranjo de círculos acertava a órbita de Marte dentro da precisão dos dados de Tycho. Qual é a forma verdadeira, e como o planeta se move nela?",
    idea: ["<b>1ª lei:</b> a órbita é uma elipse com o Sol num dos focos.", "<b>2ª lei:</b> a reta Sol–planeta varre áreas iguais em tempos iguais, logo o planeta é mais rápido perto do Sol.", "<b>3ª lei:</b> T² / a³ é o mesmo para todos os planetas (T em anos, a em UA)."],
    observeBy: {
      orbita: ["Veja os setores coloridos: todos levam o mesmo tempo (T/8) e têm a mesma área. Perto do Sol o setor é largo e curto; longe, longo e estreito. O planeta é mais rápido no periélio.", "Reduza a excentricidade para 0: a órbita vira círculo e a velocidade passa a ser constante.", "O vetor velocidade é sempre tangente à órbita e é mais longo no periélio."],
      t3: ["Cada planeta cai sobre a reta T² = a³ no gráfico (anos e UA).", "Os planetas mais distantes são muito mais lentos: Saturno leva quase 30 anos para uma volta.", "As órbitas têm a excentricidade real: Mercúrio (0,206) é a mais alongada e Vênus (0,007) é quase um círculo. Mesmo assim, T² / a³ vale 1 para todos.", "Teste: um corpo com a = 4 UA teria T = √(4³) = 8 anos."],
    },
    terms: [["Elipse", "Curva em que a soma das distâncias a dois pontos (os focos) é constante."], ["Periélio e afélio", "Pontos de maior e menor distância ao Sol."], ["Excentricidade", "Mede o quanto a elipse é alongada (0 = círculo)."], ["Período", "Tempo de uma volta completa."]],
    open: "Kepler descreve <b>como</b> os planetas se movem, mas não explica <b>por quê</b>. Por que uma elipse? Qual é a causa? Para ele, o Sol “empurrava” os planetas, sem uma lei matemática para essa força.",
    next: "Newton liga as três leis a uma única força: a gravitação.",
    math: "Equação de Kepler: M = E − e·sen E (M é proporcional ao tempo). Posição: x = a·cos E, y = b·sen E, com b = a·√(1−e²). Velocidade: v² = GM·(2/r − 1/a). Razão entre as velocidades extremas: v_peri / v_afé = (1+e)/(1−e).",
    note: "A excentricidade e = 0,6 está exagerada para que a elipse apareça; as órbitas reais são quase circulares (Terra: 0,017; Marte: 0,093). As estações do ano <b>não</b> vêm da variação da distância ao Sol. Na 3ª lei, as órbitas estão em escala comprimida (raio ∝ √a).",
    cmp: ["O Sol, num foco", "Um planeta", "Elipses", "Força vinda do Sol, que diminui com a distância (sem a lei correta)", "Dados de Tycho sobre Marte", "Forma exata das órbitas, velocidades, T² ∝ a³", "A causa física das leis"],
  },
  {
    id: "newton", g: 3, model: Newton, name: "Isaac Newton", yl: "1687", dates: "1643–1727 (nasc. 25/12/1642, calendário juliano) · Cambridge e Londres", tag: "Gravitação universal",
    thesis: "A mesma força que faz a maçã cair mantém a Lua e os planetas em órbita, e as leis de Kepler são consequência dela.",
    from: "Kepler", since: "≈ 78 anos depois",
    solved: "Explicou a causa das três leis de Kepler com uma única lei, F = G·M·m/r². Unificou a mecânica terrestre e a celeste e previu as marés, o achatamento da Terra e o movimento dos cometas.",
    changed: "Física e astronomia passam a ser a mesma ciência: os astros obedecem às leis dos corpos aqui na Terra. A descrição de Kepler também muda: os dois corpos giram em torno do <b>centro de massa</b> comum, e não de um Sol parado.",
    diff: [["Causa do movimento", "desconhecida", "força gravitacional ∝ 1/r²"], ["Natureza das leis", "terrestres ≠ celestes", "as mesmas para tudo"], ["Centro da órbita", "Sol parado no foco", "centro de massa comum"], ["3ª lei", "T² ∝ a³", "T² = 4π²a³ / G(M+m)"]],
    ctx: "Cambridge e Londres. Os <i>Principia</i> (1687) foram publicados com o incentivo e o apoio de Edmond Halley. Newton enunciou as três leis do movimento e a gravitação universal. Um teste famoso: a aceleração da Lua é cerca de 1/3600 da de queda na Terra, e a Lua está a 60 raios terrestres (60² = 3600).",
    prob: "Kepler deu as regras e Galileu estudou projéteis. Qual é a causa do movimento dos planetas, e por que ele segue as regras de Kepler?",
    idea: ["Sem força, um corpo mantém a velocidade (1ª lei). A Lua não segue reto porque é puxada para a Terra: ela “cai” continuamente, mas anda para o lado.", "A força de gravitação é F = G·M·m/r², para a maçã, a Lua e os planetas.", "Com essa lei se deduzem as três leis de Kepler."],
    observeBy: {
      canhao: ["Com velocidade baixa, o projétil cai. Aumente até 1,00 (velocidade circular): ele orbita sem nunca chegar ao chão, e as voltas são contadas.", "Use <b>＋ Lançar outro corpo</b> ou <b>Lançar série</b> para ver várias velocidades ao mesmo tempo: cada um segue até cair, escapar ou continuar em órbita.", "A <b>seta vermelha</b> é a gravidade: ela encolhe com o quadrado da distância (a 2× mais longe, ¼ do tamanho) e cresce quando o corpo volta a se aproximar da Terra.", "Entre 1,00 e 1,41 as elipses se alongam; acima de 1,41 (escape) a trajetória é aberta. Use <b>Alcance: Longe</b> para ver as elipses grandes e os corpos saindo."],
      bary: ["<b>Sol–Júpiter:</b> o centro de massa fica a ≈ 1,07 raio solar do centro do Sol, <b>fora</b> do Sol. O Sol “balança” em torno dele.", "<b>Terra–Lua:</b> o centro de massa fica a ≈ 4 670 km do centro da Terra, <b>dentro</b> dela (raio: 6 371 km).", "Massas iguais: os dois giram em torno do ponto médio. Quanto mais leve o segundo corpo, mais perto do primeiro fica o centro de massa."],
    },
    terms: [["Força gravitacional", "Atração entre massas, proporcional a M·m e inversamente proporcional a r²."], ["Velocidade de escape", "Velocidade mínima para não voltar: √2 vezes a velocidade circular."], ["Centro de massa", "Ponto em torno do qual um sistema de corpos gira."], ["Inércia", "Tendência de manter a velocidade se nenhuma força agir."]],
    open: "A teoria é espetacular, mas a força age “à distância” e instantaneamente, sem meio. E há um pequeno desvio: o periélio de Mercúrio avança 43″ por século além do que Newton prevê.",
    next: "Halley usa a nova teoria para prever o retorno de um cometa, a grande prova de Newton.",
    math: "Órbita circular: m·v²/r = G·M·m/r², logo v = √(GM/r) e T² = 4π²r³/(GM). Escape: v_e = √(2GM/r) = √2 · v_circ. Para dois corpos: T² = 4π²a³ / (G(M+m)); r₁ = −μ₂·r_rel e r₂ = +μ₁·r_rel (μᵢ = mᵢ/(m₁+m₂)).",
    note: "No canhão, a montanha é desenhada com 14% do raio da Terra para ficar visível, e não há atmosfera nem atrito (integração numérica, leapfrog). A velocidade de 1,00 equivale a ≈ 7,9 km/s. No centro de massa, a órbita relativa tem e = 0,3 e os tamanhos estão fora de escala.",
    cmp: ["O centro de massa do sistema (perto do Sol)", "Um planeta, como os outros", "Elipse, parábola ou hipérbole", "Gravitação: F = G·M·m/r²", "Dedução das leis de Kepler; queda dos corpos", "Leis de Kepler, marés, cometas, queda e órbitas", "Ação à distância; os 43″ por século no periélio de Mercúrio"],
  },
  {
    id: "halley", g: 3, model: Halley, name: "Edmond Halley", yl: "1705", dates: "1656–1742 · Londres", tag: "Cometas previsíveis",
    thesis: "Os cometas também obedecem à gravitação: movem-se em elipses muito alongadas e, por isso, voltam. Halley previu o retorno do cometa de 1682 para 1758.",
    from: "Newton", since: "18 anos depois",
    solved: "Mostrou que cometas não são fenômenos da atmosfera nem presságios, e sim corpos do Sistema Solar em órbitas previsíveis. O retorno em dezembro de 1758 confirmou de modo espetacular a teoria de Newton.",
    changed: "Antes, cometas eram vistos como eventos únicos (para Aristóteles, exalações da atmosfera; para Tycho, corpos além da Lua, sem trajetória definida). Agora são corpos em órbitas elípticas excêntricas, de período de dezenas de anos, perturbadas por Júpiter e Saturno, como Clairaut calculou.",
    diff: [["Natureza do cometa", "fenômeno atmosférico (Aristóteles)", "corpo que orbita o Sol"], ["Órbita", "imprevisível", "elipse muito excêntrica (e = 0,97)"], ["Retorno", "ninguém esperava", "previsto: ≈ 76 anos"], ["Efeito dos planetas", "ignorado", "perturbações calculadas"]],
    ctx: "Londres. Halley estudou as órbitas de 24 cometas e notou que as de 1531, 1607 e 1682 eram muito parecidas. Em 1705, previu o retorno para 1758. Morreu em 1742. O cometa foi visto de novo na noite de Natal de 1758 pelo agricultor e astrônomo Johann Palitzsch, e passou pelo periélio em março de 1759.",
    prob: "Se Newton está certo, os cometas também devem obedecer à gravitação. Mas eles surgem de repente e somem. Será que voltam?",
    idea: ["Os cometas descrevem elipses muito alongadas (excentricidade perto de 1), com o Sol num foco.", "Pela 3ª lei, uma elipse com a ≈ 18 UA leva cerca de 76 anos para uma volta.", "As caudas apontam para longe do Sol (vento solar e luz), não para trás do cometa."],
    observe: ["Veja a velocidade: perto do Sol o cometa passa a dezenas de km/s; longe, rasteja. A <b>câmera lenta</b> desacelera o tempo no periélio para você ver a passagem.", "As caudas apontam sempre para longe do Sol, mesmo quando o cometa está indo embora.", "No alcance <b>Sistema interno</b>, veja o cometa cruzar as órbitas dos planetas; no alcance inteiro, veja que seu afélio fica além de Saturno."],
    terms: [["Cometa", "Corpo de gelo e poeira que forma cauda perto do Sol."], ["Periélio e afélio", "Pontos de menor e maior distância ao Sol."], ["Excentricidade", "Mede quanto a elipse é alongada; no Halley, 0,967."], ["Perturbação", "Pequeno desvio na órbita causado pela gravidade de outros corpos."]],
    open: "Halley não explicou de onde vêm os cometas (hoje: cinturão de Kuiper e nuvem de Oort) nem do que são feitos (“bola de neve suja”, proposta por Whipple em 1950).",
    next: "Para a gravidade muito forte, para a luz e para Mercúrio, Newton falha. Einstein reescreve a gravidade.",
    math: "a = 17,87 UA e e = 0,967 dão distância no periélio a(1−e) ≈ 0,59 UA e no afélio a(1+e) ≈ 35,1 UA. Pela 3ª lei, T = a^1,5 ≈ 75,5 anos.",
    note: "A simulação usa T = a^1,5 constante; o período real varia de 74 a 79 anos por causa das perturbações. Os “último / próximo periélio” são datas históricas. O comprimento das caudas é esquemático.",
    cmp: ["O Sol", "Um planeta", "Elipse muito excêntrica", "Gravitação newtoniana, com perturbações", "O retorno do cometa em 1758", "Periodicidade dos cometas", "A origem e a natureza dos cometas"],
  },
  {
    id: "einstein", g: 4, model: Einstein, name: "Albert Einstein", yl: "1915", dates: "1879–1955 · Berlim", tag: "Relatividade geral",
    thesis: "A gravidade não é uma força que atravessa o espaço: é a curvatura do espaço-tempo criada pela massa. Os corpos seguem as trajetórias mais retas possíveis nessa geometria.",
    from: "Halley", since: "≈ 210 anos depois",
    solved: "Explicou o avanço do periélio de Mercúrio (43″ por século), que Newton não acertava, e previu que a luz se curva ao passar perto do Sol, confirmado em 1919.",
    changed: "Muda o que é gravidade: não há força agindo à distância, e sim geometria. A massa diz ao espaço-tempo como se curvar; o espaço-tempo diz à massa como se mover. Quando o campo é fraco, os resultados voltam aos de Newton.",
    diff: [["Natureza da gravidade", "força à distância", "curvatura do espaço-tempo"], ["Luz", "sem massa, não sofre gravidade", "segue o espaço-tempo e se curva"], ["Desvio da luz na borda do Sol", "0,87″ (luz como partícula)", "1,75″"], ["Mercúrio", "faltam 43″ por século", "explicado"]],
    ctx: "Berlim, novembro de 1915. A relatividade restrita (1905) mostrou que nenhuma informação vai mais rápido que a luz, o que torna a ação instantânea de Newton problemática. Em 1907, Einstein percebeu que quem cai livremente não sente seu peso (princípio da equivalência). Em 29 de maio de 1919, expedições em Sobral (CE) e na ilha do Príncipe mediram o desvio da luz das estrelas durante um eclipse.",
    prob: "Newton não explica os 43″ por século do periélio de Mercúrio, e a ação instantânea à distância é incompatível com a relatividade restrita. Como a gravidade pode existir sem uma força instantânea?",
    idea: ["Massa e energia curvam o espaço-tempo.", "Corpos livres seguem as <b>geodésicas</b>, as trajetórias mais retas nessa geometria.", "A luz também segue geodésicas, e por isso se curva perto de uma massa."],
    observeBy: {
      curv: ["Veja o “poço”: a massa deforma a grade. Aumente a massa e ele fica mais fundo.", "A elipse de Mercúrio gira a cada volta (linhas vermelhas tracejadas). Aqui está exagerado cerca de 1 milhão de vezes; no real, 43″ por século.", "Zere a precessão: a elipse fica fixa, como em Newton para um corpo só."],
      luz: ["Os feixes paralelos se curvam em direção ao Sol, mais perto dele.", "A estrela parece estar em outro lugar: a <b>posição aparente</b> fica mais longe do Sol que a real, que foi o que se mediu em 1919.", "Compare a linha azul (Newton, metade) e a amarela (relatividade)."],
    },
    terms: [["Espaço-tempo", "As três dimensões do espaço e o tempo, juntas."], ["Geodésica", "Trajetória mais reta possível numa geometria curva."], ["Princípio da equivalência", "Em queda livre, não se sente a gravidade."], ["Precessão do periélio", "Giro lento do eixo da elipse da órbita."]],
    open: "As equações de Einstein admitem universos em expansão, mas ele introduziu uma constante cosmológica (1917) para obter um universo estático. Será que o universo muda?",
    next: "Hubble mede o que as equações permitiam: o universo está em expansão.",
    math: "Avanço do periélio por órbita ≈ 6πGM / (c²·a·(1−e²)). Deflexão da luz rasante ao Sol: α = 4GM/(c²R☉) ≈ 1,75″, o dobro do valor newtoniano 2GM/(c²R☉).",
    note: "A “folha de borracha” é uma analogia em duas dimensões: o que se curva é o espaço-tempo de quatro dimensões, e “descer” no poço não é um “para baixo” real. O avanço do periélio está exagerado cerca de 10⁶ vezes e o desvio da luz, dezenas de milhares de vezes.",
    cmp: ["Sem centro especial", "Um corpo como os outros", "Geodésicas no espaço-tempo curvo", "Curvatura do espaço-tempo", "Periélio de Mercúrio; eclipse de 1919", "Mercúrio, desvio da luz, ondas gravitacionais, GPS", "Como unir à teoria quântica; a energia escura"],
  },
  {
    id: "hubble", g: 4, model: Hubble, name: "Edwin Hubble", yl: "1929", dates: "1889–1953 · Monte Wilson", tag: "Universo em expansão",
    thesis: "As galáxias se afastam umas das outras com velocidade proporcional à distância: o próprio espaço está se expandindo, e o universo tem uma história.",
    from: "Einstein", since: "≈ 14 anos depois",
    solved: "Mostrou que a Via Láctea não é o universo todo (Andrômeda é outra galáxia, 1923–24) e que o universo está em expansão (1929), o que sustenta a ideia de um começo, o Big Bang.",
    changed: "O universo deixa de ser estático e eterno: tem idade e evolui. O afastamento não é movimento <b>através</b> do espaço, e sim o <b>crescimento</b> do espaço entre as galáxias; por isso não há centro, e cada galáxia vê as outras se afastarem.",
    diff: [["Universo", "estático e eterno", "em expansão, com história"], ["Desvio para o vermelho", "visto como velocidade", "luz esticada pelo espaço (para z grande)"], ["Centro", "a Via Láctea?", "nenhum: qualquer ponto vê o mesmo"], ["H₀", "Hubble: ≈ 500 km/s/Mpc", "hoje: ≈ 70 km/s/Mpc"]],
    ctx: "Monte Wilson, Califórnia. Henrietta Leavitt mostrou que as cefeidas servem para medir distâncias. Hubble identificou cefeidas em Andrômeda (1923–24; anunciado em 1925). Vesto Slipher já havia medido os desvios para o vermelho das “nebulosas”, e Georges Lemaître derivou a relação em 1927. Hubble a publicou em 1929 com dados de poucas dezenas de galáxias. Hoje: lei de Hubble–Lemaître.",
    prob: "As equações de Einstein admitem um universo que cresce. Será que ele realmente cresce? O que fazem as galáxias distantes?",
    idea: ["A luz de galáxias distantes chega mais avermelhada: quanto mais longe, maior o desvio z.", "Lei de Hubble–Lemaître: v = H₀·d.", "Interpretação: o espaço se expande, e o comprimento de onda cresce junto: 1 + z = a(chegada)/a(saída)."],
    observeBy: {
      exp: ["Troque de observador: todos veem as outras galáxias se afastando, e não existe um centro.", "Acompanhe o fator de escala a: a régua fixa mostra que as distâncias crescem e que as galáxias mais distantes recuam mais rápido.", "No gráfico, os pontos ficam sobre a reta v = H·d. Ligue os <b>movimentos próprios</b> e veja a dispersão: galáxias próximas podem até se aproximar (Andrômeda e a Via Láctea)."],
      luz: ["O comprimento de onda cresce junto com o universo: a onda amarela é a luz ao chegar, a pontilhada é como ela saiu.", "A linha de Hα (656 nm) se desloca para o vermelho e, depois, para o infravermelho.", "Para z pequeno, z ≈ v/c. Para z grande, não é uma velocidade simples."],
    },
    terms: [["Desvio para o vermelho (z)", "Aumento relativo do comprimento de onda da luz."], ["Lei de Hubble–Lemaître", "v = H₀·d: afastamento proporcional à distância."], ["Fator de escala a(t)", "Mede o quanto o espaço cresceu."], ["Big Bang", "Modelo de um universo quente e denso que se expande; não foi uma explosão num ponto."]],
    open: "O que causa a expansão acelerada (a energia escura)? Do que é feita a matéria escura? E o que dizer do “antes” do Big Bang?",
    next: "Fechamos o ciclo: da Terra no centro a um universo sem centro. Cada modelo respondeu a uma pergunta e abriu outras, e é assim que a ciência avança.",
    math: "v = H·d, com H = ȧ/a. Em coordenadas comóveis χ, a distância física é d = a(t)·χ. A luz obedece 1 + z = a(obs)/a(emit). A idade do universo é da ordem de 1/H₀ ≈ 14 bilhões de anos.",
    note: "A simulação é 2D, com 64 galáxias e unidades arbitrárias (H = 0,35 do exemplo, não 70 km/s/Mpc). Aparece só a região central: as galáxias mais distantes saem do quadro. A régua fixa mostra que a distância física aumenta.",
    cmp: ["Nenhum: não há centro", "Um planeta numa galáxia (a Via Láctea) entre bilhões", "Distâncias crescem com a expansão do espaço", "Dinâmica do universo (relatividade geral)", "Cefeidas e desvio para o vermelho", "Expansão, idade, o Big Bang", "Energia escura, matéria escura, o “antes”"],
  },
];
const N = EXPOS.length;

/* =====================================================================
   VIEWER: controla uma simulação (canvas + controles + laço de animação)
   Interface esperada de cada modelo: seed, reset(s), update(s, dt),
   draw(ctx, w, h, s) e, opcionalmente, modes, controls(s), tween(s, dt), onMode(s).
   ===================================================================== */
class Viewer {
  constructor(ex, root) {
    this.ex = ex; this.m = ex.model; this.s = { mode: this.m.modes ? this.m.modes[0].id : null };
    this.m.reset(this.s);
    this.paused = REDUCED; this.speed = 1; this.w = 0; this.h = 0; this.dpr = 1; this.failed = false;
    const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
    this.modebar = this.m.modes ? el("div", "modebar") : null;
    if (this.modebar) { this.modebar.setAttribute("role", "tablist"); this.modebar.setAttribute("aria-label", "Modos de simulação"); root.append(this.modebar); }
    this.stage = el("div", "stage"); this.canvas = el("canvas"); this.canvas.setAttribute("role", "img"); this.canvas.setAttribute("aria-label", `Simulação: ${ex.name}, ${ex.tag}`);
    this.stage.append(this.canvas); root.append(this.stage);
    this.bar = el("div", "controls"); root.append(this.bar);
    this.note = el("details", "sim-note", `<summary>Simplificações desta simulação</summary><p>${ex.note}</p>`); root.append(this.note);
    this.obs = el("div", "observe"); root.append(this.obs);
    this.ctx = this.canvas.getContext("2d");
    this.buildBar(); this.renderModes(); this.renderCtl(); this.renderObserve();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.stage);
  }
  buildBar() {
    const mk = (cls, txt, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = txt; b.addEventListener("click", fn); return b; };
    this.btnPlay = mk("ctl primary", "", () => this.toggle());
    this.btnReset = mk("ctl", "↺ Reiniciar", () => { this.m.reset(this.s); this.renderCtl(); });
    const seg = document.createElement("span"); seg.className = "seg"; seg.innerHTML = '<span>Velocidade</span>'; const opts = document.createElement("span"); opts.className = "opts"; opts.setAttribute("role", "group"); opts.setAttribute("aria-label", "Velocidade da simulação");
    this.spd = [0.5, 1, 2, 4].map((v) => { const b = mk("", `${v}×`.replace(".", ","), () => { this.speed = v; this.syncBar(); }); opts.append(b); return [v, b]; });
    seg.append(opts); this.fixed = document.createElement("span"); this.fixed.style.display = "contents"; this.dyn = document.createElement("span"); this.dyn.style.display = "contents";
    this.bar.append(this.btnPlay, this.btnReset, seg, this.dyn); this.syncBar();
  }
  syncBar() {
    this.btnPlay.textContent = this.paused ? "▶ Continuar" : "⏸ Pausar";
    this.btnPlay.setAttribute("aria-label", this.paused ? "Continuar a simulação" : "Pausar a simulação");
    this.spd.forEach(([v, b]) => b.setAttribute("aria-pressed", String(v === this.speed)));
  }
  toggle() { this.paused = !this.paused; this.syncBar(); }
  setMode(id) { this.s.mode = id; if (this.m.onMode) this.m.onMode(this.s); this.renderModes(); this.renderCtl(); this.renderObserve(); }
  renderModes() {
    if (!this.modebar) return; this.modebar.innerHTML = "";
    this.m.modes.forEach((md) => { const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(md.id === this.s.mode)); b.textContent = md.label; b.addEventListener("click", () => this.setMode(md.id)); this.modebar.append(b); });
  }
  renderObserve() {
    const list = this.ex.observeBy ? this.ex.observeBy[this.s.mode] : this.ex.observe;
    this.obs.innerHTML = `<h3>O que observar</h3><ol>${list.map((t) => `<li>${t}</li>`).join("")}</ol>`;
  }
  renderCtl() {
    const act = document.activeElement, key = act && act.dataset ? act.dataset.k : null, box = this.dyn; box.innerHTML = "";
    const specs = this.m.controls ? this.m.controls(this.s) : [];
    specs.forEach((c, i) => {
      if (c.type === "sep") { const d = document.createElement("div"); d.className = "ctl-sep"; box.append(d); return; }
      if (c.type === "range") {
        const l = document.createElement("label"); l.className = "rng"; const sp = document.createElement("span"); sp.textContent = c.label;
        const inp = document.createElement("input"); inp.type = "range"; inp.min = c.min; inp.max = c.max; inp.step = c.step; inp.value = c.get(); inp.dataset.k = "r" + i;
        const out = document.createElement("output"); out.textContent = c.fmt ? c.fmt(c.get()) : c.get();
        inp.addEventListener("input", () => { c.set(parseFloat(inp.value)); out.textContent = c.fmt ? c.fmt(parseFloat(inp.value)) : inp.value; });
        l.append(sp, inp, out); box.append(l);
      } else if (c.type === "seg") {
        const sg = document.createElement("span"); sg.className = "seg"; const sp = document.createElement("span"); sp.textContent = c.label; const op = document.createElement("span"); op.className = "opts"; op.setAttribute("role", "group"); op.setAttribute("aria-label", c.label);
        c.options.forEach((o, j) => { const b = document.createElement("button"); b.type = "button"; b.textContent = o.label; b.dataset.k = `s${i}_${j}`; b.setAttribute("aria-pressed", String(c.get() === o.id)); b.addEventListener("click", () => { c.set(o.id); this.renderCtl(); }); op.append(b); });
        sg.append(sp, op); box.append(sg);
      } else if (c.type === "toggle") {
        const b = document.createElement("button"); b.type = "button"; b.className = "ctl"; b.textContent = c.label; b.dataset.k = "t" + i; b.setAttribute("aria-pressed", String(!!c.get()));
        b.addEventListener("click", () => { c.set(!c.get()); b.setAttribute("aria-pressed", String(!!c.get())); }); box.append(b);
      } else if (c.type === "button") {
        const b = document.createElement("button"); b.type = "button"; b.className = "ctl"; b.textContent = c.label; b.dataset.k = "b" + i; b.addEventListener("click", () => { c.action(); this.renderCtl(); }); box.append(b);
      }
    });
    if (key) { const again = box.querySelector(`[data-k="${key}"]`); if (again) again.focus({ preventScroll: true }); }
  }
  resize() {
    const w = this.stage.clientWidth, h = this.stage.clientHeight; if (!w || !h) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2); this.w = w; this.h = h;
    this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
    this.bg = makeStarfield(w, h, this.dpr, this.m.seed || 1); this.render();
  }
  frame(dt) {
    if (!this.w) { this.resize(); if (!this.w) return; }
    try { if (this.m.tween) this.m.tween(this.s, dt); if (!this.paused) this.m.update(this.s, dt * this.speed); } catch (e) { this.fail(e); }
    this.render();
  }
  render() {
    if (!this.w || !this.bg) return; const c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.globalAlpha = 1; c.setLineDash([]);
    c.drawImage(this.bg, 0, 0, this.w, this.h);
    c.save();
    try { this.m.draw(c, this.w, this.h, this.s); } catch (e) { this.fail(e); }
    c.restore();
  }
  fail(e) { if (!this.failed) { this.failed = true; console.error(`Erro no modelo ${this.ex.id}:`, e); } }
}

/* =====================================================================
   MONTAGEM DA PÁGINA
   ===================================================================== */
const $ = (sel, root = document) => root.querySelector(sel);
const expos = $("#expos"), viewers = [], articles = [], chips = [], seen = new Set();
let cur = -1, last = performance.now();

// ---- Exposições (uma por cientista) ----
EXPOS.forEach((ex, i) => {
  const prev = i ? EXPOS[i - 1] : null;
  const art = document.createElement("article"); art.className = "expo"; art.id = "e-" + ex.id; art.setAttribute("aria-labelledby", "h-" + ex.id);
  const dh = prev ? `<div class="dh"><span>Comparado com <b>${prev.name}</b></span><span class="since">${ex.since}</span></div>` : `<div class="dh"><span>Ponto de partida da nossa história</span></div>`;
  const diff = ex.diff ? `<table class="diff" aria-label="Antes e depois"><tbody>${ex.diff.map((r) => `<tr><th scope="row">${r[0]}</th><td class="bef">${r[1]}</td><td class="arr" aria-hidden="true">→</td><td class="aft">${r[2]}</td></tr>`).join("")}</tbody></table>` : "";
  art.innerHTML = `
    <div class="head"><div><div class="kicker">Modelo ${i + 1} de ${N} · ${GROUPS[ex.g].name}</div><h2 id="h-${ex.id}">${ex.name}</h2></div><div class="dates">${ex.dates}</div></div>
    <p class="thesis">${ex.thesis}</p>
    <div class="delta">${dh}
      <div class="dcard solved"><h3>Qual problema este modelo resolveu</h3><p>${ex.solved}</p></div>
      <div class="dcard changed"><h3>O que mudou na explicação</h3><p>${ex.changed}</p>${diff}</div>
    </div>
    <div class="grid"><div class="card" data-sim></div>
      <div class="info">
        <div class="box ctx"><h3>Contexto histórico</h3><p>${ex.ctx}</p></div>
        <div class="box prob"><h3>O problema</h3><p>${ex.prob}</p></div>
        <div class="box idea"><h3>A ideia</h3><ul>${ex.idea.map((t) => `<li>${t}</li>`).join("")}</ul></div>
      </div></div>
    <div class="foot"><div class="kw"><h3>Palavras-chave</h3><div class="terms">${ex.terms.map((t) => `<div class="term"><b>${t[0]}</b>${t[1]}</div>`).join("")}</div></div>
      <div class="next"><h3>O que ficou em aberto</h3><p>${ex.open}</p><p><b>→ ${ex.next}</b></p></div></div>
    ${ex.math ? `<details class="math"><summary>Um pouco de matemática</summary><p>${ex.math}</p></details>` : ""}`;
  expos.append(art); articles.push(art);
  viewers.push(new Viewer(ex, $("[data-sim]", art)));
});

// ---- Linha do tempo ----
(function buildTimeline() {
  const tl = $(".tl"), sc = document.createElement("div"); sc.className = "tl-scroll";
  const track = document.createElement("div"); track.className = "tl-track";
  GROUPS.forEach((g, gi) => {
    if (g.rev) { const r = document.createElement("div"); r.className = "tl-rev"; r.textContent = g.rev; track.append(r); }
    const grp = document.createElement("div"); grp.className = "tl-group"; grp.innerHTML = `<div class="gl">${g.name}</div>`;
    const row = document.createElement("div"); row.className = "row";
    EXPOS.forEach((ex, i) => {
      if (ex.g !== gi) return;
      const b = document.createElement("button"); b.type = "button"; b.className = "chip";
      b.innerHTML = `<span class="y">${ex.yl}</span><span class="nm">${ex.name.replace("Johannes ", "").replace("Isaac ", "").replace("Edmond ", "").replace("Albert ", "").replace("Edwin ", "").replace("Galileu Galilei", "Galileu")}</span><span class="tg">${ex.tag}</span>`;
      b.addEventListener("click", () => show(i, { scroll: true })); row.append(b); chips[i] = b;
    });
    grp.append(row); track.append(grp);
  });
  sc.append(track); tl.append(sc);
  const pr = document.createElement("div"); pr.className = "tl-progress"; pr.setAttribute("role", "progressbar"); pr.setAttribute("aria-label", "Modelos já visitados"); pr.setAttribute("aria-valuemin", "0"); pr.setAttribute("aria-valuemax", String(N)); pr.innerHTML = "<i></i>"; tl.append(pr);
})();

// ---- Comparador dos dez modelos ----
(function buildComparator() {
  const sec = $("#cmp");
  const head = EXPOS.map((ex, i) => `<th scope="col" data-c="${i}"><button type="button" data-go="${i}">${ex.name.split(" ").slice(-1)[0]}</button><small>${ex.yl}</small></th>`).join("");
  const rows = CMP_ROWS.map((r, k) => `<tr><th scope="row">${r}</th>${EXPOS.map((ex, i) => `<td data-c="${i}">${ex.cmp[k]}</td>`).join("")}</tr>`).join("");
  sec.innerHTML = `<h2 id="cmp-h">Os dez modelos lado a lado</h2><p>Role na horizontal para comparar. Clique no nome para abrir o modelo. A coluna destacada é o modelo que você está vendo.</p>
    <div class="cmp-wrap" tabindex="0" role="region" aria-label="Tabela comparativa dos modelos"><table class="cmpt"><thead><tr><th scope="col">Característica</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  sec.addEventListener("click", (e) => { const b = e.target.closest("[data-go]"); if (b) show(+b.dataset.go, { scroll: true }); });
})();

// ---- Fundamentação e referências ----
$("#refs").innerHTML = `
  <summary>Fundamentação curricular e referências</summary>
  <h3>Currículo</h3>
  <ul>
    <li><b>BNCC – Ciências da Natureza e suas Tecnologias (Ensino Médio):</b> EM13CNT201 (modelos científicos de diferentes épocas e o Universo); EM13CNT204 (previsões e cálculos sobre movimentos no Sistema Solar e no Universo, com simulações); EM13CNT209 (evolução do Universo e das estrelas, com representações e simulações); EM13CNT301 (hipóteses, previsões e interpretação de modelos explicativos).</li>
    <li><b>Complemento à BNCC – Computação:</b> habilidades de modelagem e simulação computacional (por exemplo, EM13CO15); confira o enunciado no documento oficial.</li>
    <li><b>DCT-TO – Documento Curricular do Tocantins, Ensino Médio</b> (Resolução nº 169, de 20/12/2022), no campo das Ciências da Natureza.</li>
    <li>Os códigos são citados de forma resumida; consulte os textos oficiais para os enunciados completos.</li>
  </ul>
  <h3>Obras e artigos</h3>
  <ul>
    <li>Ptolomeu. <i>Almagesto</i> (c. 150 d.C.).</li>
    <li>Copérnico, N. <i>De revolutionibus orbium coelestium</i> (1543).</li>
    <li>Galilei, G. <i>Sidereus Nuncius</i> (1610).</li>
    <li>Kepler, J. <i>Astronomia Nova</i> (1609); <i>Harmonices Mundi</i> (1619).</li>
    <li>Newton, I. <i>Philosophiæ Naturalis Principia Mathematica</i> (1687).</li>
    <li>Halley, E. <i>Astronomiae Cometicae Synopsis</i>. Philosophical Transactions, 1705.</li>
    <li>Bessel, F. W. Medida da paralaxe de 61 Cygni. Monthly Notices of the RAS, 1838.</li>
    <li>Einstein, A. <i>Die Feldgleichungen der Gravitation</i> (1915).</li>
    <li>Dyson, F. W.; Eddington, A. S.; Davidson, C. Determination of the deflection of light by the Sun's gravitational field. Phil. Trans. R. Soc. A 220 (1920).</li>
    <li>Lemaître, G. Un univers homogène de masse constante. Annales de la Société Scientifique de Bruxelles 47 (1927).</li>
    <li>Hubble, E. A relation between distance and radial velocity among extra-galactic nebulae. PNAS 15 (1929).</li>
  </ul>`;

// ---- Navegação ----
function show(i, opt = {}) {
  i = clamp(i, 0, N - 1);
  if (cur >= 0 && cur !== i) { viewers[cur].paused = viewers[cur].paused; }
  cur = i; seen.add(i);
  articles.forEach((a, k) => a.classList.toggle("active", k === i));
  chips.forEach((c, k) => { c.setAttribute("aria-current", String(k === i)); c.classList.toggle("seen", seen.has(k) && k !== i); });
  document.querySelectorAll("#cmp [data-c]").forEach((n) => n.classList.toggle("cur", +n.dataset.c === i));
  $("#prev").disabled = i === 0; $("#next").disabled = i === N - 1;
  const fill = $(".tl-progress i"), pr = $(".tl-progress"); fill.style.width = (seen.size / N * 100) + "%"; pr.setAttribute("aria-valuenow", String(seen.size));
  chips[i].scrollIntoView({ block: "nearest", inline: "center", behavior: REDUCED ? "auto" : "smooth" });
  document.title = `${EXPOS[i].name} · A evolução dos modelos astronômicos`;
  try { history.replaceState(null, "", "#" + EXPOS[i].id); } catch (e) { /* ambiente sem history */ }
  viewers[i].resize();
  if (opt.scroll) { const top = expos.getBoundingClientRect().top + window.scrollY - 150; if (window.scrollY > top) window.scrollTo({ top, behavior: REDUCED ? "auto" : "smooth" }); }
}
$("#prev").addEventListener("click", () => show(cur - 1, { scroll: true }));
$("#next").addEventListener("click", () => show(cur + 1, { scroll: true }));
window.addEventListener("keydown", (e) => {
  if (document.body.dataset.view === "midias") return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target, tag = t && t.tagName, typing = tag === "INPUT" && t.type !== "range" || tag === "TEXTAREA" || tag === "SELECT";
  if (typing) return;
  if (e.key === "ArrowRight" && tag !== "INPUT") { show(cur + 1, { scroll: true }); e.preventDefault(); }
  else if (e.key === "ArrowLeft" && tag !== "INPUT") { show(cur - 1, { scroll: true }); e.preventDefault(); }
  else if ((e.key === " " || e.code === "Space") && tag !== "BUTTON" && tag !== "SUMMARY" && tag !== "INPUT" && tag !== "A") { viewers[cur].toggle(); e.preventDefault(); }
  else if (e.key === "r" || e.key === "R") { const v = viewers[cur]; v.m.reset(v.s); v.renderCtl(); }
});
window.addEventListener("hashchange", () => { const k = EXPOS.findIndex((x) => "#" + x.id === location.hash); if (k >= 0 && k !== cur) show(k); });

// ---- Laço de animação: só a exposição visível é animada ----
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (cur >= 0 && !document.hidden && document.body.dataset.view !== "midias") viewers[cur].frame(dt);
  requestAnimationFrame(loop);
}

// =====================================================================
// MÍDIAS: ilustrações originais (SVG), documentos históricos e retratos.
// As ilustrações são redesenhadas para esta página. Documentos e retratos
// são carregados de midias/<arquivo> quando o arquivo existe; se não existir,
// o cartão mostra a ficha da obra e um link de busca no Wikimedia Commons.
// =====================================================================
// GIFs gravados das simulações (midias/sim-*.gif)
const SIMS = {
  aristoteles: [["sim-aristoteles", "Esferas concêntricas ao redor da Terra"]],
  ptolomeu: [["sim-ptolomeu", "Epiciclo, deferente e equante"]],
  copernico: [["sim-copernico", "Planetas orbitando o Sol"]],
  tycho: [["sim-tycho", "Sistema ticônico: planetas giram em torno do Sol, que gira em torno da Terra"]],
  galileu: [["sim-galileu-luas", "Luas de Júpiter"], ["sim-galileu-venus", "Fases de Vênus"]],
  kepler: [["sim-kepler-orbita", "Órbita elíptica e lei das áreas"], ["sim-kepler-3lei", "Terceira lei: T² e a³"]],
  newton: [["sim-newton-canhao", "Canhão de Newton"], ["sim-newton-centro-massa", "Centro de massa Terra-Lua"]],
  halley: [["sim-halley", "Órbita do cometa Halley"]],
  einstein: [["sim-einstein", "Curvatura do espaço-tempo"]],
  hubble: [["sim-hubble-expansao", "Expansão do universo"], ["sim-hubble-luz", "Luz e desvio para o vermelho"]],
};

const MEDIA = {
  aristoteles: { cap: "Esferas de cristal concêntricas, com a Terra imóvel no centro.", docs: [{ t: "Cosmos aristotélico em Apiano, Cosmographia", y: "1539", f: "aristoteles-1", q: "Apianus Cosmographia 1539 cosmos" }], portrait: "Aristotle bust" },
  ptolomeu: { cap: "Deferente, epiciclo e equante: o ajuste que Ptolomeu criou para acertar o movimento dos planetas.", docs: [{ t: "Epiciclo e equante em Peurbach, Theoricae novae planetarum", y: "séc. XV", f: "ptolomeu-1", q: "Peurbach Theoricae novae planetarum" }, { t: "Sistema de Ptolomeu em Cellarius, Harmonia macrocosmica", y: "1660", f: "ptolomeu-2", q: "Cellarius Harmonia Macrocosmica Ptolemaic" }], portrait: "Ptolemy portrait" },
  copernico: { cap: "O Sol no centro e a Terra como mais um planeta, girando em torno dele.", docs: [{ t: "Diagrama heliocêntrico em De revolutionibus, Livro I", y: "1543", f: "copernico-1", q: "Copernicus De revolutionibus heliocentric diagram" }, { t: "Sistema copernicano em Cellarius, Harmonia macrocosmica", y: "1660", f: "copernico-2", q: "Cellarius Scenographia Systematis Copernicani" }], portrait: "Nicolaus Copernicus portrait" },
  tycho: { cap: "Sistema híbrido: planetas giram em torno do Sol, e o Sol gira em torno da Terra.", docs: [{ t: "Quadrante mural em Astronomiae instauratae mechanica", y: "1598", f: "tycho-1", q: "Tycho Brahe Astronomiae instauratae mechanica mural quadrant" }, { t: "Nova Mundani Systematis Hypotyposis", y: "1588", f: "tycho-2", q: "Tycho Brahe De mundi aetherei 1588 system" }, { t: "Planisphaerium Braheum em Cellarius", y: "1660", f: "tycho-3", q: "Cellarius Planisphaerium Braheum" }, { t: "A estrela nova de 1572 em De nova stella", y: "1573", f: "tycho-4", q: "Tycho Brahe De nova stella 1573 Cassiopeia" }], portrait: "Tycho Brahe portrait" },
  galileu: { cap: "Caderno de observação: as luas de Júpiter mudam de posição noite após noite.", docs: [{ t: "A Lua desenhada por Galileu e uma foto atual", y: "1610", f: "galileu-1", q: "Galileo Sidereus Nuncius moon drawings" }, { t: "Júpiter e suas luas, noite após noite, Sidereus Nuncius", y: "1610", f: "galileu-2", q: "Sidereus Nuncius Jupiter moons page" }, { t: "Fases de Vênus desenhadas por Galileu, Il Saggiatore", y: "1623", f: "galileu-3", q: "Galileo Il Saggiatore Venus phases" }, { t: "Saturno em Huygens, Systema Saturnium", y: "1659", f: "galileu-4", q: "Huygens Systema Saturnium Saturn" }, { t: "Dialogo sopra i due massimi sistemi: frontispício e folha de rosto", y: "1632", f: "galileu-5", q: "Galileo Dialogo 1632 frontispiece title page" }], portrait: "Galileo Galilei portrait" },
  kepler: { cap: "Órbita elíptica com o Sol em um foco e áreas iguais varridas em tempos iguais.", docs: [{ t: "Sólidos platônicos aninhados, Mysterium Cosmographicum", y: "1596", f: "kepler-1", q: "Kepler Mysterium Cosmographicum platonic solids" }, { t: "Órbita de Marte em Astronomia nova", y: "1609", f: "kepler-2", q: "Kepler Astronomia nova Mars orbit" }, { t: "Frontispício das Tabulae Rudolphinae", y: "1627", f: "kepler-3", q: "Kepler Tabulae Rudolphinae frontispiece" }], portrait: "Johannes Kepler portrait" },
  newton: { cap: "Canhão no alto de uma montanha: com velocidade suficiente, a bala cai sem nunca chegar ao chão.", docs: [{ t: "Canhão de Newton em A Treatise of the System of the World", y: "1728", f: "newton-1", q: "Newton cannonball Treatise System of the World" }, { t: "Folha de rosto dos Principia", y: "1687", f: "newton-2", q: "Newton Principia 1687 title page" }], portrait: "Isaac Newton portrait" },
  halley: { cap: "Órbita muito alongada de um cometa: perto do Sol em poucos meses, longe por décadas.", docs: [{ t: "Synopsis of the Astronomy of Comets: elementos orbitais de cada cometa", y: "1705", f: "halley-1", q: "Halley Synopsis astronomy of comets 1705" }, { t: "Tabela geral para calcular o movimento de um cometa em órbita parabólica", y: "1705", f: "halley-2", q: "Halley Synopsis general table parabolic orbit" }, { t: "Construção geométrica da tabela (órbita parabólica)", y: "1705", f: "halley-3", q: "Halley Synopsis comets diagram parabola" }, { t: "Carta de Newton a Halley sobre o cometa de 1680 (Cambridge University Library, CC BY-NC 4.0)", y: "1724", f: "halley-4", q: "Newton letter Halley 1724 comet 1680" }], portrait: "Edmond Halley portrait" },
  einstein: { cap: "Uma massa curva o espaço-tempo e a luz de uma estrela distante acompanha a curva (efeito exagerado no desenho).", docs: [{ t: "Negativo do eclipse de 29/05/1919 (Dyson, Eddington e Davidson)", y: "1919", f: "einstein-1", q: "Eddington 1919 eclipse photograph" }, { t: "Primeira página de Die Grundlage der allgemeinen Relativitätstheorie, Annalen der Physik", y: "1916", f: "einstein-2", q: "Einstein 1916 Grundlage allgemeinen Relativitätstheorie" }], portrait: "Albert Einstein portrait" },
  hubble: { cap: "Quanto mais longe a galáxia, maior a velocidade com que ela se afasta.", docs: [{ t: "Gráfico velocidade × distância de Hubble, PNAS", y: "1929", f: "hubble-1", q: "Hubble 1929 velocity distance diagram" }], portrait: "Edwin Hubble portrait" },
};

(function buildMedia() {
  const sec = document.getElementById("media"); if (!sec) return;
  const commons = (q) => "https://commons.wikimedia.org/w/index.php?search=" + encodeURIComponent(q) + "&ns6=1&ns14=1";
  const ini = (n) => n.replace(/^(Johannes|Isaac|Edmond|Albert|Edwin) /, "").split(" ").map((p) => p[0]).slice(0, 2).join("");
  const cards = [];
  EXPOS.forEach((ex, i) => {
    const m = MEDIA[ex.id]; if (!m) return;
    cards.push({ i, kind: "Retrato", title: ex.name, sub: ex.dates, file: `retrato-${ex.id}.jpg`, q: m.portrait, mono: ini(ex.name), alt: `Retrato de ${ex.name}` });
    (SIMS[ex.id] || []).forEach(([f, d]) => cards.push({ i, kind: "Simulação", title: `${ex.tag}: ${d}`, sub: "GIF gravado da simulação desta página", file: `${f}.gif`, alt: `Simulação animada: ${d}` }));
    m.docs.forEach((d) => cards.push({ i, kind: "Documento histórico", title: d.t, sub: d.y, file: `${d.f}.jpg`, q: d.q, alt: `${d.t} (${d.y})` }));
  });
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const filt = `<button type="button" class="chip mf" data-f="-1" aria-pressed="true"><span class="nm">Todos</span><span class="tg">${cards.length} mídias</span></button>` +
    EXPOS.map((ex, i) => `<button type="button" class="chip mf" data-f="${i}" aria-pressed="false"><span class="y">${ex.yl}</span><span class="nm">${ex.name.replace(/^(Johannes|Isaac|Edmond|Albert|Edwin) /, "").replace("Galileu Galilei", "Galileu")}</span></button>`).join("");
  const kinds = ["Todos os tipos", "Simulação", "Documento histórico", "Retrato"];
  sec.innerHTML = `<h2 id="media-h">Mídias: simulações, documentos e retratos</h2>
    <p class="mlead">Os <b>GIFs</b> foram gravados das simulações desta página. Os <b>documentos históricos</b> (desenhos dos próprios cientistas, páginas de livros, fotografias) e os <b>retratos</b> são obras antigas em domínio público; clique no cartão para ver inteira, use <b>⬇ Baixar</b> em cada mídia ou baixe tudo de uma vez no ZIP.</p>
    <div class="mfilters" role="group" aria-label="Filtrar por cientista">${filt}</div>
    <p class="mzip"><a class="ctl mdl" href="midias/todas-as-midias.zip" download>⬇ Baixar todas as mídias (ZIP)</a></p>
    <div class="mkinds" role="group" aria-label="Filtrar por tipo">${kinds.map((k, j) => `<button type="button" class="ctl mk" data-k="${j ? k : ""}" aria-pressed="${j === 0}">${k}</button>`).join("")}</div>
    <div class="mgrid" id="mgrid">${cards.map((c, n) => `
      <figure class="mcard" data-i="${c.i}" data-k="${c.kind}" data-n="${n}">
        <button type="button" class="mopen" aria-label="Ampliar: ${esc(c.title)}">
          <div class="mimg">${`<img loading="lazy" src="midias/${c.file}" alt="${esc(c.alt)}"><div class="mfall ${c.kind === "Retrato" ? "mono" : ""}" aria-hidden="true"><span>${c.kind === "Retrato" ? c.mono : "📜"}</span><small>${esc(c.sub)}</small></div>`}</div>
        </button>
        <figcaption><span class="mtag t-${c.kind[0]}">${c.kind}</span><b>${esc(c.title)}</b><span class="msub">${esc(c.sub)}</span><span class="mwho">${EXPOS[c.i].name}</span>
          <a class="mdl" href="midias/${c.file}" download>⬇ Baixar</a>
          ${c.q ? `<a href="${commons(c.q)}" target="_blank" rel="noopener noreferrer">Ver no Wikimedia Commons ↗</a>` : ""}</figcaption>
      </figure>`).join("")}</div>
    <p class="mnote">Créditos: GIFs © Osvaldo Bezerra, gravados das simulações deste projeto (o ZIP inclui CREDITOS.txt). Documentos e retratos: obras antigas em domínio público, exceto a carta de Newton a Halley (Cambridge University Library, licença CC BY-NC 4.0, uso não comercial); confira a licença e o crédito de cada arquivo ao baixá-lo no Wikimedia Commons.</p>
    <dialog id="mdlg" aria-label="Mídia ampliada"><form method="dialog"><button class="ctl" aria-label="Fechar">Fechar ✕</button></form><div class="mbig"></div></dialog>`;
  let fi = -1, fk = "";
  const apply = () => {
    sec.querySelectorAll(".mcard").forEach((c) => { c.hidden = !((fi < 0 || +c.dataset.i === fi) && (!fk || c.dataset.k === fk)); });
    sec.querySelectorAll(".mf").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.f === fi)));
    sec.querySelectorAll(".mk").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.k === fk)));
  };
  sec.addEventListener("click", (e) => {
    const f = e.target.closest(".mf"); if (f) { fi = +f.dataset.f; apply(); return; }
    const k = e.target.closest(".mk"); if (k) { fk = k.dataset.k; apply(); return; }
    const o = e.target.closest(".mopen"); if (o) {
      const card = o.closest(".mcard"), big = sec.querySelector(".mbig"); big.innerHTML = "";
      big.append(o.querySelector(".mimg").cloneNode(true)); big.append(card.querySelector("figcaption").cloneNode(true));
      sec.querySelector("#mdlg").showModal();
    }
  });
  sec.addEventListener("error", (e) => { if (e.target.tagName === "IMG") e.target.closest(".mimg").classList.add("miss"); }, true);
  sec.querySelectorAll("img").forEach((im) => { if (im.complete && !im.naturalWidth) im.closest(".mimg").classList.add("miss"); });
  window.__media = { count: cards.length, cards: cards.map((c) => ({ file: c.file, kind: c.kind, title: c.title, sub: c.sub, who: EXPOS[c.i].name })) };
})();

// ---- Abas: Simulações | Mídias ----
function setView(v, push) {
  const m = v === "midias"; document.body.dataset.view = m ? "midias" : "sim";
  document.querySelectorAll(".views button").forEach((b) => b.setAttribute("aria-selected", String((b.dataset.v === "midias") === m)));
  if (m) { document.title = "Mídias · A evolução dos modelos astronômicos"; if (push) try { history.replaceState(null, "", "#midias"); } catch (e) {} }
  else if (cur >= 0) { show(cur); viewers[cur].resize(); }
}
document.querySelector(".views").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setView(b.dataset.v, true); });
window.addEventListener("hashchange", () => { if (location.hash === "#midias") setView("midias"); else if (document.body.dataset.view === "midias" && location.hash) setView("sim"); });
const start = Math.max(0, EXPOS.findIndex((x) => "#" + x.id === location.hash));
show(start); if (location.hash === "#midias") setView("midias");
requestAnimationFrame((t) => { last = t; loop(t); });
window.__app = { setView, show, viewers, EXPOS, get cur() { return cur; } }; // gancho para testes automatizados

