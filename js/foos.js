// Lógica dos matraquilhos: física 2D, varões e CPU. O jogador 0 ataca para +x.
const Foos = (() => {
  const L = 1.2, W = 0.68, R = 0.0175, H = 0.07, GOAL = 0.125, TO = 5;
  const def = [[0, 1], [0, 2], [1, 3], [0, 5], [1, 5], [0, 3], [1, 2], [1, 1]], gap = { 1: 0, 2: 0.24, 3: 0.185, 5: 0.118 };
  const newGame = () => {
    const G = { score: [0, 0], winner: null, ball: null, still: 0, wait: 1, ev: {}, last: null,
      rods: def.map(([p, c], i) => ({ p, c, x: -0.525 + i * 0.15, dir: p ? -1 : 1, off: Array.from({ length: c }, (_, k) => (k - (c - 1) / 2) * gap[c]), tr: c === 1 ? 0.13 : W / 2 - (c - 1) / 2 * gap[c] - 0.025, z: 0, vz: 0, a: 0, w: 0, k: -1 })) };
    serve(G, 0); return G;
  };
  function serve(G, to) { G.ball = { x: 0, z: (Math.random() - .5) * 0.3, vx: (to ? 1 : -1) * (0.25 + Math.random() * 0.15), vz: (Math.random() - .5) * 0.5 }; G.wait = 0.9; G.still = 0; }
  const kick = (G, p) => G.rods.forEach(r => { if (r.p === p && (r.k < 0 || r.k > 0.2)) r.k = 0; });
  const swing = k => k < 0.05 ? -0.6 * k / 0.05 : k < 0.12 ? -0.6 + 1.7 * (k - 0.05) / 0.07 : k < 0.3 ? 1.1 * (1 - (k - 0.12) / 0.18) : 0;
  // want: posição de cada lado, -1..1, ou null se for a CPU (lvl 0..2)
  function step(G, dt, want, lvl) {
    const b = G.ball;
    for (const r of G.rods) {
      let tz, max;
      if (want[r.p] !== null) { tz = want[r.p] * r.tr; max = 3; }
      else {
        const pz = b.z + b.vz * 0.05; let best = null;
        for (const o of r.off) { const q = Math.max(-r.tr, Math.min(r.tr, pz - o)); const e = Math.abs(q + o - pz) * 4 + Math.abs(q - r.z); if (!best || e < best.e) best = { e, q }; }
        tz = best.q; max = [0.26, 0.48, 0.85][lvl];
        const fx = (b.x - r.x) * r.dir;
        if (r.k < 0 && fx > -0.015 && fx < 0.055 && G.wait <= 0 && r.off.some(o => Math.abs(o + r.z - b.z) < 0.024) && Math.random() < [4, 9, 18][lvl] * dt) r.k = 0;
      }
      const dz = Math.max(-max * dt, Math.min(max * dt, tz - r.z)); r.z += dz; r.vz = dz / dt;
      const behind = (b.x - r.x) * r.dir < -0.05 && b.vx * r.dir > 0.15;
      let a;
      if (r.k >= 0) { r.k += dt; a = swing(r.k) * r.dir; if (r.k > 0.3) r.k = -1; }
      else { const t = behind ? 1.35 * r.dir : 0; a = r.a + Math.max(-14 * dt, Math.min(14 * dt, t - r.a)); }
      r.w = (a - r.a) / dt; r.a = a; r.up = r.k < 0 && Math.abs(a) > 0.5;
    }
    if (G.wait > 0) { G.wait -= dt; return; }
    b.x += b.vx * dt; b.z += b.vz * dt;
    const f = 1 - 0.35 * dt; b.vx *= f; b.vz *= f;
    if (Math.abs(b.z) > W / 2 - R) { b.z = Math.sign(b.z) * (W / 2 - R); if (b.vz * b.z > 0) { G.ev.wall = Math.abs(b.vz); b.vz *= -0.75; } }
    if (Math.abs(b.x) > L / 2 - R) {
      if (Math.abs(b.z) < GOAL - R * 0.5) {
        if (Math.abs(b.x) > L / 2 + R) { const w = b.x > 0 ? 0 : 1; G.score[w]++; G.ev.goal = true; G.last = w; if (G.score[w] >= API.TO) G.winner = w; serve(G, 1 - w); return; }
      } else { b.x = Math.sign(b.x) * (L / 2 - R); if (b.vx * b.x > 0) { G.ev.wall = Math.abs(b.vx); b.vx *= -0.75; } }
    }
    for (const r of G.rods) {
      if (r.up || Math.abs(r.a) > 1.15) continue;
      const fx = r.x + H * Math.sin(r.a); if (Math.abs(b.x - fx) > 0.04) continue;
      const fv = H * Math.cos(r.a) * r.w;
      for (const o of r.off) {
        const mz = r.z + o; let nx = b.x - Math.max(fx - 0.01, Math.min(fx + 0.01, b.x)), nz = b.z - Math.max(mz - 0.014, Math.min(mz + 0.014, b.z));
        let d = Math.hypot(nx, nz); if (d >= R) continue;
        if (d < 1e-6) { nx = Math.sign(b.x - fx) || r.dir; nz = 0; d = 0; } else { nx /= d; nz /= d; }
        b.x += nx * (R - d); b.z += nz * (R - d);
        const vn = (b.vx - fv) * nx + (b.vz - r.vz * 0.6) * nz; if (vn >= 0) continue;
        b.vx -= 1.5 * vn * nx; b.vz -= 1.5 * vn * nz; if (r.k >= 0) b.vz += (Math.random() - .5) * 0.25;
        G.ev.hit = Math.max(G.ev.hit || 0, -vn);
      }
    }
    const v = Math.hypot(b.vx, b.vz); if (v > 3.6) { b.vx *= 3.6 / v; b.vz *= 3.6 / v; }
    G.still = v < 0.06 ? G.still + dt : 0;
    if (G.still > 1.6) { b.vx = (b.x > 0 ? -1 : 1) * (0.2 + Math.random() * 0.25); b.vz = (Math.random() - .5) * 0.7; G.still = 0; }
  }
  const API = { L, W, R, H, GOAL, TO, newGame, step, kick }; return API;
})();
if (typeof module !== 'undefined') module.exports = Foos;
