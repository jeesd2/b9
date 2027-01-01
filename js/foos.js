// Matraquilhos 2x2: física 2D, varões, CPU e a mesa com quatro lugares. A equipa 0 (vermelhos) ataca para +x.
const Foos = (() => {
  const L = 1.2, W = 0.68, R = 0.0175, H = 0.07, GOAL = 0.125, TO = 5;
  const def = [[0, 1], [0, 2], [1, 3], [0, 5], [1, 5], [0, 3], [1, 2], [1, 1]], gap = { 1: 0, 2: 0.24, 3: 0.185, 5: 0.118 };
  // Lugares: 0 defesa vermelha, 1 defesa branca, 2 ataque vermelho, 3 ataque branco
  const OWN = [[0, 1], [7, 6], [3, 5], [4, 2]], seatOf = i => OWN.findIndex(o => o.includes(i)), cl = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
  const newGame = () => {
    const G = { score: [0, 0], winner: null, ball: null, hold: null, still: 0, wait: 2.4, ev: {}, last: null,
      rods: def.map(([p, c], i) => ({ i, p, c, x: -0.525 + i * 0.15, dir: p ? -1 : 1, off: Array.from({ length: c }, (_, k) => (k - (c - 1) / 2) * gap[c]), tr: c === 1 ? 0.13 : W / 2 - (c - 1) / 2 * gap[c] - 0.025, z: 0, vz: 0, tz: 0, mx: 2.6, a: 0, c_: false, ch: 0, k: -1, pw: 0, hit: false })) };
    serve(G, Math.random() < 0.5 ? 0 : 1); G.wait = 2.4; return G;
  };
  function serve(G, to) { G.ball = { x: 0, z: (Math.random() - .5) * 0.2, vx: (to ? 1 : -1) * 0.22, vz: (Math.random() - .5) * 0.3 }; G.wait = 1.3; G.still = 0; G.hold = null; }
  // A bola está ao alcance de um boneco deste varão?
  const reach = (G, r, zt) => { const b = G.ball, f = (b.x - r.x) * r.dir; if (f < -0.034 || f > 0.06) return -1; let k = -1, d = zt; r.off.forEach((o, i) => { const e = Math.abs(r.z + o - b.z); if (e < d) { d = e; k = i; } }); return k; };
  // Uma pessoa move os seus dois varões com w (-1..1); há uma pequena ajuda para alinhar com a bola
  function drive(G, seat, w, c) { const b = G.ball; for (const i of OWN[seat]) { const r = G.rods[i], t = cl(w) * r.tr; let help = 0; if (Math.abs(b.x - r.x) < 0.16 && !(G.hold && G.hold.r === i)) { let e = 0.04; for (const o of r.off) { const q = b.z - (t + o); if (Math.abs(q) < e) { e = Math.abs(q); help = q; } } } r.tz = cl(t + help * 0.75, -r.tr, r.tr); r.mx = 2.8; r.c_ = !!c; } }
  // CPU: alinha, prende a bola, desliza e remata
  function think(G, seat, lvl, dt) {
    const b = G.ball; for (const i of OWN[seat]) {
      const r = G.rods[i], own = G.hold && G.hold.r === i, f = (b.x - r.x) * r.dir; r.mx = [0.34, 0.6, 1][lvl];
      if (own) { if (r.plan === undefined) { r.plan = 0.3 + Math.random() * [1.1, 0.8, 0.5][lvl]; r.go = cl(r.z + (Math.random() - .5) * 0.3, -r.tr, r.tr); } r.tz = r.go; r.c_ = true; if ((r.plan -= dt) <= 0) { r.c_ = false; r.plan = undefined; const gx = (r.dir * L / 2 - b.x) * r.dir; r.aim = (Math.random() * 0.16 - 0.08 - b.z + (Math.random() - .5) * [0.3, 0.17, 0.08][lvl]) / gx; } continue; }
      r.plan = undefined; const tt = Math.abs(b.vx) > 0.1 && (r.x - b.x) * b.vx > 0 ? Math.min(0.25, (r.x - b.x) / b.vx) : 0.04; let pz = b.z + b.vz * tt; if (Math.abs(pz) > W / 2 - R) pz = Math.sign(pz) * (W - 2 * R) - pz; let best = null;
      for (const o of r.off) { const q = cl(pz - o, -r.tr, r.tr), e = Math.abs(q + o - pz) * 4 + Math.abs(q - r.z); if (!best || e < best.e) best = { e, q }; } r.tz = best.q;
      if (r.c_) { r.lost = (r.lost || 0) + dt; if (r.lost > 0.28) r.c_ = false; } else if (G.wait <= 0 && f > -0.03 && f < 0.07 && reach(G, r, 0.034) >= 0 && r.k < 0 && Math.random() < [3, 7, 14][lvl] * dt) { r.c_ = true; r.lost = 0; }
    }
  }
  // goals: false nos aparelhos que só antecipam a jogada; quem conta os golos é quem criou a sala
  function step(G, dt, goals = true) {
    const b = G.ball;
    for (const r of G.rods) {
      const dz = cl(r.tz - r.z, -r.mx * dt, r.mx * dt); r.z += dz; r.vz += (dz / dt - r.vz) * Math.min(1, dt * 40); const f = (b.x - r.x) * r.dir;
      if (r.c_ && r.k < 0) { r.ch = Math.min(1, r.ch + dt / 0.6); r.a += cl(-0.62 - r.a, -11 * dt, 11 * dt); } else if (r.ch > 0 && r.k < 0) { r.k = 0; r.pw = r.ch; r.ch = 0; r.hit = false; }
      else if (r.k >= 0) { r.k += dt; if (r.k < 0.13) r.a = Math.min(1.25, r.a + (16 + 20 * r.pw) * dt); else { r.a = Math.max(0, r.a - 9 * dt); if (r.k > 0.3) { r.k = -1; r.aim = undefined; } } }
      else { const t = f < -0.045 && b.vx * r.dir > 0.3 ? 1.35 : 0; r.a += cl(t - r.a, -13 * dt, 13 * dt); }
      // Remate: apanha a bola durante todo o balanço
      if (r.k >= 0 && r.k < 0.13 && !r.hit && G.wait <= 0) { const m = reach(G, r, 0.036); if (m >= 0) { const s = 0.95 + 2.75 * r.pw, off = b.z - r.z - r.off[m]; r.hit = true; G.hold = null; b.x = r.x + r.dir * Math.max(0.03, f); b.vx = r.dir * s; b.vz = r.aim !== undefined ? r.aim * s : cl(off / 0.036 * s * 0.16 + r.vz * 0.5 - b.z * s / Math.max(0.2, L / 2 - b.x * r.dir) * 0.7, -s * 0.9, s * 0.9); G.ev.hit = Math.max(G.ev.hit || 0, s); } }
    }
    if (G.wait > 0) { G.wait -= dt; return; }
    // Prender a bola com o pé
    if (!G.hold) for (const r of G.rods) if (r.c_ && r.k < 0) { const m = reach(G, r, 0.036); if (m >= 0 && Math.hypot(b.vx, b.vz - r.vz * 0.5) < 2.3) { G.hold = { r: r.i, m, o: b.z - r.z - r.off[m], t: 0 }; G.ev.trap = true; break; } }
    if (G.hold) { const q = G.hold, r = G.rods[q.r]; q.t += dt; if (!r.c_ && r.k < 0 && r.ch <= 0) G.hold = null; else if (q.t > 3) { r.k = 0; r.pw = Math.max(0.15, r.ch * 0.4); r.ch = 0; r.hit = false; } if (G.hold) { const k = Math.min(1, dt * 30); b.x += (r.x + r.dir * 0.024 - b.x) * k; b.z = cl(r.z + r.off[q.m] + q.o, -W / 2 + R, W / 2 - R); b.vx = 0; b.vz = r.vz; G.still = 0; return; } }
    b.x += b.vx * dt; b.z += b.vz * dt; const fr = 1 - 0.45 * dt; b.vx *= fr; b.vz *= fr;
    if (Math.abs(b.z) > W / 2 - R) { b.z = Math.sign(b.z) * (W / 2 - R); if (b.vz * b.z > 0) { G.ev.wall = Math.abs(b.vz); b.vz *= -0.72; } }
    if (Math.abs(b.x) > L / 2 - R) {
      if (Math.abs(b.z) < GOAL - R * 0.5) { if (Math.abs(b.x) > L / 2 + R) { if (!goals) { b.vx = b.vz = 0; b.x = Math.sign(b.x) * (L / 2 + R * 1.5); return; } const w = b.x > 0 ? 0 : 1; G.score[w]++; G.ev.goal = true; G.last = w; if (G.score[w] >= (G.to || TO)) G.winner = w; serve(G, 1 - w); return; } }
      else { b.x = Math.sign(b.x) * (L / 2 - R); if (b.vx * b.x > 0) { G.ev.wall = Math.abs(b.vx); b.vx *= -0.72; } }
    }
    for (const r of G.rods) {
      if (r.a > 0.8 || r.k >= 0) continue; const fx = r.x + r.dir * H * Math.sin(r.a); if (Math.abs(b.x - fx) > 0.04) continue;
      for (const o of r.off) { const mz = r.z + o; let nx = b.x - cl(b.x, fx - 0.01, fx + 0.01), nz = b.z - cl(b.z, mz - 0.014, mz + 0.014), d = Math.hypot(nx, nz); if (d >= R) continue; if (d < 1e-6) { nx = Math.sign(b.x - fx) || r.dir; nz = 0; d = 0; } else { nx /= d; nz /= d; } b.x += nx * (R - d); b.z += nz * (R - d); const vn = b.vx * nx + (b.vz - r.vz * 0.6) * nz; if (vn >= 0) continue; b.vx -= 1.32 * vn * nx; b.vz -= 1.32 * vn * nz; G.ev.hit = Math.max(G.ev.hit || 0, -vn * 0.6); }
    }
    const v = Math.hypot(b.vx, b.vz); if (v > 3.9) { b.vx *= 3.9 / v; b.vz *= 3.9 / v; }
    // Cantos inclinados, como nas mesas a sério: a bola volta para a frente do guarda-redes
    if (Math.abs(b.x) > 0.44 && Math.abs(b.z) > 0.13 && v < 0.8) b.vz -= Math.sign(b.z) * 0.7 * dt; G.slow = v < 0.3 ? (G.slow || 0) + dt : 0; if (G.slow > 8 && goals) { G.slow = 0; b.vx = (b.x > 0 ? -1 : 1) * 0.5; b.vz = (Math.random() - .5) * 0.9; }
    // Bola parada: rola devagar para o varão mais próximo; se ninguém lhe pegar, a mesa leva um empurrão
    G.still = v < 0.09 ? G.still + dt : 0; if (G.still > 0.6 && goals) { const r = G.rods.reduce((p, q) => Math.abs(q.x - b.x) < Math.abs(p.x - b.x) ? q : p), f = (b.x - r.x) * r.dir; if (f < -0.03 || f > 0.055) b.vx = Math.sign(r.x + r.dir * 0.02 - b.x) * 0.16; else if (G.still > 5) { b.vx = (b.x > 0 ? -1 : 1) * 0.35; b.vz = (Math.random() - .5) * 0.8; G.still = 0; } }
  }
  const n3 = v => Math.round(v * 1000) / 1000;
  class Sala {
    constructor(out) { this.kind = 'foos'; this.out = out; this.need = () => 1; this.reset(); }
    reset() { this.seats = [null, null, null, null]; this.st = 'lobby'; this.G = null; this.inp = [0, 1, 2, 3].map(() => ({ w: 0, c: false })); this.lvl = 1; this.acc = 0; this.net = 0; this.goal = null; }
    on() { return this.seats.filter(Boolean); } at(id) { return this.seats.findIndex(s => s && !s.cpu && s.id === id); }
    sit(id, name) { let p = this.at(id); if (p < 0) { if (this.st === 'play') p = this.seats.findIndex(s => s && s.cpu && s.was === id); else { this.seats = this.seats.map(s => s && s.cpu ? null : s); this.st = 'lobby'; p = [0, 1, 2, 3].find(q => !this.seats[q]) ?? -1; } if (p < 0) return false; this.seats[p] = { id, name }; } this.push(); return true; }
    leave(id) { const p = this.at(id); if (p < 0) return; if (this.st === 'play') { this.seats[p] = { cpu: true, name: this.seats[p].name + ' (CPU)', was: id }; } else this.seats[p] = null; if (!this.seats.some(s => s && !s.cpu)) return this.reset(); this.push(); }
    start(id, o = {}) {
      if (this.at(id) < 0 || this.st === 'play') return false; if (o.seats) this.seats = o.seats.map(s => ({ ...s })); else { this.seats = this.seats.map(s => s && s.cpu ? null : s); if (this.on().length < this.need()) { this.push(); return false; } const N = ['Rui', 'Sandra', 'Tó']; this.seats = this.seats.map(s => s || { cpu: true, name: N.shift() }); }
      this.lvl = cl(o.lvl | 0, 0, 2); this.G = newGame(); this.G.to = o.quick ? 3 : TO; this.inp.forEach(i => { i.w = 0; i.c = false; }); this.st = 'play'; this.acc = 0; this.goal = null; this.push(); return true;
    }
    act(id, a) { const p = this.at(id); if (p < 0 || !a) return false; if (a.k === 'lugar' && this.st !== 'play') { const q = a.p & 3; if (this.seats[q] && !this.seats[q].cpu) return false; this.seats[q] = this.seats[p]; this.seats[p] = null; this.st = 'lobby'; this.push(); return true; } if (a.k === 'in') { this.inp[p].w = cl(+a.w || 0); this.inp[p].c = !!a.c; return true; } return false; }
    tick() { }
    run(dt) {
      if (this.st !== 'play') return; const G = this.G; this.acc = Math.min(0.5, this.acc + dt); this.net += dt;
      while (this.acc > 0) { const h = 1 / 240; this.acc -= h; this.seats.forEach((s, i) => s.cpu ? think(G, i, this.lvl, h) : drive(G, i, this.inp[i].w, this.inp[i].c)); step(G, h); if (G.ev.goal) { G.ev.goal = false; this.goal = { t: G.last, n: (this.goal?.n || 0) + 1 }; this.acc = 0; if (G.winner !== null) { this.st = 'over'; this.push(); this.onEnd?.(this.seats.filter((s, i) => i % 2 === G.winner).map(s => s.cpu ? s.was || s.id : s.id)); } else this.push(); return; } }
      if (this.net > 0.045) { this.net = 0; const b = G.ball, q = G.hold, v = { kind: 'foos', f: { b: [b.x, b.z, b.vx, b.vz].map(n3), w: n3(Math.max(0, G.wait)), h: q ? [q.r, q.m, n3(q.o), n3(q.t)] : 0, r: G.rods.map(r => [n3(r.z), n3(r.tz), r.c_ ? 1 : 0, n3(r.mx)]) } }; this.seats.forEach(s => { if (!s.cpu) this.out(s.id, v); }); }
    }
    view(p) { return { kind: 'foos', st: this.st, me: p, need: this.need(), seats: this.seats.map(s => s && { id: s.id, name: s.name, cpu: !!s.cpu }), score: this.G ? this.G.score : [0, 0], to: this.G ? this.G.to : TO, goal: this.goal, win: this.G ? this.G.winner : null }; }
    push() { this.seats.forEach((s, p) => { if (s && !s.cpu) this.out(s.id, this.view(p)); }); }
  }
  return { L, W, R, H, GOAL, TO, OWN, newGame, step, drive, think, Sala };
})();
if (typeof module !== 'undefined') module.exports = Foos;
