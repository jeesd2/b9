// Lógica do snooker (bola 8 e bola 9): física 2D, regras e adversário CPU. Sem gráficos.
const Pool = (() => {
  const L = 2.24, W = 1.12, R = 0.0286, C = 0.085, S = 0.066;
  const pockets = [];
  for (const x of [-1, 0, 1]) for (const z of [-1, 1])
    pockets.push(x ? { x: x * (L / 2 + 0.02), z: z * (W / 2 + 0.02), r: 0.068, c: 1 } : { x: 0, z: z * (W / 2 + 0.045), r: 0.056, c: 0 });
  const segs = [];
  const seg = (a, b, c, d) => segs.push([a, b, c, d]);
  for (const s of [-1, 1]) {
    const z = s * W / 2, x = s * L / 2;
    for (const q of [-1, 1]) {
      seg(q * S, z, q * (L / 2 - C), z);
      seg(q * (L / 2 - C), z, q * (L / 2 - C + 0.05), z + s * 0.05);
      seg(q * S, z, q * (S - 0.012), z + s * 0.06);
      seg(x, q * (W / 2 - C), x + s * 0.05, q * (W / 2 - C + 0.05));
    }
    seg(x, -(W / 2 - C), x, W / 2 - C);
  }
  const ball = (n, x, z) => ({ n, x, z, vx: 0, vz: 0, out: false, pk: null });
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
  function rack(mode) {
    const b = [ball(0, -L / 4, 0)], d = R * 2.01, h = d * Math.sqrt(3) / 2, x0 = L / 4;
    const jit = () => (Math.random() - .5) * 0.0006;
    if (mode === 9) {
      const rest = shuffle([2, 3, 4, 5, 6, 7, 8]), rows = [1, 2, 3, 2, 1]; let k = 0;
      rows.forEach((c, r) => { for (let i = 0; i < c; i++) { const n = r === 0 ? 1 : (r === 2 && i === 1 ? 9 : rest[k++]); b.push(ball(n, x0 + r * h + jit(), (i - (c - 1) / 2) * d + jit())); } });
    } else {
      const so = shuffle([1, 2, 3, 4, 5, 6, 7]), st = shuffle([9, 10, 11, 12, 13, 14, 15]);
      const c1 = so.pop(), c2 = st.pop(), rest = shuffle([...so, ...st]);
      for (let r = 0, k = 0; r < 5; r++) for (let i = 0; i <= r; i++) {
        const n = r === 2 && i === 1 ? 8 : r === 4 && i === 0 ? c1 : r === 4 && i === 4 ? c2 : rest[k++];
        b.push(ball(n, x0 + r * h + jit(), (i - r / 2) * d + jit()));
      }
    }
    return b;
  }
  const newEv = () => ({ first: null, potted: [], hit: 0, rail: 0, spin: { f: 0, s: 0 } });
  // Um passo de física. Devolve true enquanto houver movimento.
  function step(balls, dt, ev) {
    let moving = false;
    const n = balls.length;
    for (let i = 0; i < n; i++) {
      const b = balls[i]; if (b.out) continue;
      let v = Math.hypot(b.vx, b.vz); if (v === 0) continue;
      const nv = v - (0.3 + 0.13 * v) * dt;
      if (nv < 0.004) { b.vx = b.vz = 0; continue; }
      moving = true; const k = nv / v; b.vx *= k; b.vz *= k; b.x += b.vx * dt; b.z += b.vz * dt;
      let gone = null;
      for (const p of pockets) if (Math.hypot(b.x - p.x, b.z - p.z) < p.r) gone = p;
      if (!gone && (Math.abs(b.x) > L / 2 + 0.05 || Math.abs(b.z) > W / 2 + 0.06))
        gone = pockets.reduce((a, p) => Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(b.x - a.x, b.z - a.z) ? p : a);
      if (gone) { b.out = true; b.pk = gone; b.vx = b.vz = 0; ev.potted.push(b.n); continue; }
      if (Math.abs(b.x) < L / 2 - R && Math.abs(b.z) < W / 2 - R) continue;
      for (const s of segs) {
        const dx = s[2] - s[0], dz = s[3] - s[1];
        let t = ((b.x - s[0]) * dx + (b.z - s[1]) * dz) / (dx * dx + dz * dz); t = t < 0 ? 0 : t > 1 ? 1 : t;
        let nx = b.x - s[0] - t * dx, nz = b.z - s[1] - t * dz; const d = Math.hypot(nx, nz);
        if (d >= R || d === 0) continue;
        nx /= d; nz /= d; b.x += nx * (R - d); b.z += nz * (R - d);
        const vn = b.vx * nx + b.vz * nz; if (vn >= 0) continue;
        b.vx -= 1.76 * vn * nx; b.vz -= 1.76 * vn * nz;
        if (b.n === 0 && ev.spin.s) { const e = ev.spin.s * -vn * 0.5; b.vx += nz * e; b.vz -= nx * e; ev.spin.s *= 0.5; }
        ev.rail = Math.max(ev.rail, -vn);
      }
    }
    if (!moving) return false;
    for (let i = 0; i < n; i++) {
      const a = balls[i]; if (a.out) continue;
      for (let j = i + 1; j < n; j++) {
        const b = balls[j]; if (b.out) continue;
        const dx = b.x - a.x, dz = b.z - a.z, q = dx * dx + dz * dz;
        if (q >= 4 * R * R || q === 0) continue;
        const d = Math.sqrt(q), nx = dx / d, nz = dz / d, o = (2 * R - d) / 2;
        a.x -= nx * o; a.z -= nz * o; b.x += nx * o; b.z += nz * o;
        const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (vn <= 0) continue;
        const px = a.vx, pz = a.vz, im = vn * 0.97;
        a.vx -= im * nx; a.vz -= im * nz; b.vx += im * nx; b.vz += im * nz;
        ev.hit = Math.max(ev.hit, vn);
        if (a.n === 0 && ev.first === null) { ev.first = b.n; const f = ev.spin.f * 0.5; a.vx += px * f; a.vz += pz * f; }
      }
    }
    return true;
  }
  const speed = p => 0.35 + Math.pow(p, 1.5) * 6.8;
  function shoot(balls, ang, pow, spin) {
    const c = balls[0], v = speed(pow); c.vx = Math.cos(ang) * v; c.vz = Math.sin(ang) * v;
    const ev = newEv(); ev.spin = { f: spin.f, s: spin.s }; return ev;
  }
  const newGame = mode => ({ mode, turn: 0, groups: [null, null], brk: true, hand: false, winner: null, balls: rack(mode) });
  const isGroup = (n, g) => g === 'lisas' ? n >= 1 && n <= 7 : n >= 9;
  const left = (G, g) => G.balls.filter(b => !b.out && isGroup(b.n, g)).length;
  function legal(G) {
    const on = G.balls.filter(b => !b.out && b.n).map(b => b.n);
    if (G.mode === 9) return [Math.min(...on)];
    if (G.brk) return on;
    const g = G.groups[G.turn];
    if (!g) return on.filter(n => n !== 8);
    const own = on.filter(n => isGroup(n, g)); return own.length ? own : [8];
  }
  function free(G, x, z, skip) { return G.balls.every(b => b.out || b.n === skip || Math.hypot(b.x - x, b.z - z) > 2 * R + 0.001); }
  function spot(G, n, x) {
    const b = G.balls.find(q => q.n === n); let p = x;
    while (!free(G, p, 0, n) && Math.abs(p) < L / 2 - 2 * R) p += 0.01 * Math.sign(x);
    Object.assign(b, { x: p, z: 0, vx: 0, vz: 0, out: false, pk: null });
  }
  // Aplica as regras no fim da tacada. `ok` = bolas legais antes da tacada.
  function settle(G, ev, ok) {
    const p = ev.potted, white = p.includes(0), me = G.turn, wasBreak = G.brk; G.brk = false;
    const foul = white ? 'Branca no buraco' : ev.first === null ? 'Não tocou em nenhuma bola' : !ok.includes(ev.first) ? 'Bola errada primeiro' : null;
    let keep = false, msg = '';
    if (G.mode === 9) {
      if (p.includes(9)) { if (foul) spot(G, 9, L / 4); else { G.winner = me; return { foul, msg: 'Bola 9 metida!' }; } }
      keep = p.some(n => n);
    } else {
      if (p.includes(8)) {
        if (wasBreak) { spot(G, 8, L / 4); msg = 'A preta volta à mesa'; }
        else { const win = !foul && ok.length === 1 && ok[0] === 8; G.winner = win ? me : 1 - me; return { foul, msg: win ? 'Preta metida!' : 'A preta entrou antes de tempo' }; }
      }
      const cols = p.filter(n => n && n !== 8);
      if (!foul && !wasBreak && !G.groups[me] && cols.length) {
        const g = cols[0] < 8 ? 'lisas' : 'listas'; G.groups[me] = g; G.groups[1 - me] = g === 'lisas' ? 'listas' : 'lisas'; msg = `Quem jogou fica com as ${g}`;
      }
      keep = wasBreak ? cols.length > 0 : cols.some(n => isGroup(n, G.groups[me]));
    }
    if (white) spot(G, 0, -L / 4);
    G.hand = !!foul;
    if (foul || !keep) G.turn = 1 - me;
    return { foul, msg: foul || msg, keep: keep && !foul };
  }
  function clear(balls, ax, az, bx, bz, skip, w) {
    const dx = bx - ax, dz = bz - az, q = dx * dx + dz * dz;
    return balls.every(b => {
      if (b.out || skip.includes(b.n)) return true;
      let t = ((b.x - ax) * dx + (b.z - az) * dz) / q; if (t < 0 || t > 1) return true;
      return Math.hypot(b.x - ax - t * dx, b.z - az - t * dz) > w;
    });
  }
  function shots(G, ok) {
    const c = G.balls[0], out = [];
    for (const n of ok) {
      const b = G.balls.find(q => q.n === n);
      for (const p of pockets) {
        const ix = p.c ? Math.sign(p.x) * (L / 2 - 0.02) : 0, iz = p.c ? Math.sign(p.z) * (W / 2 - 0.02) : Math.sign(p.z) * W / 2;
        const dx = ix - b.x, dz = iz - b.z, d = Math.hypot(dx, dz) || 1e-6, gx = b.x - dx / d * 2 * R, gz = b.z - dz / d * 2 * R;
        if (!p.c && Math.abs(dz / d) < 0.5) continue;
        const ax = gx - c.x, az = gz - c.z, e = Math.hypot(ax, az) || 1e-6, cut = (ax * dx + az * dz) / (d * e);
        if (cut < 0.25 || Math.abs(gx) > L / 2 - R || Math.abs(gz) > W / 2 - R) continue;
        if (!clear(G.balls, b.x, b.z, ix, iz, [0, n], 2 * R) || !clear(G.balls, c.x, c.z, gx, gz, [0, n], 2 * R)) continue;
        out.push({ ang: Math.atan2(az, ax), pow: Math.min(0.85, 0.2 + 0.13 * (e + d / cut)), score: cut * 2 - d * 0.6 - e * 0.3 });
      }
    }
    return out.sort((a, b) => b.score - a.score);
  }
  function trial(G, s) {
    const bs = G.balls.map(b => ({ ...b })), ev = shoot(bs, s.ang, s.pow, { f: s.f || 0, s: 0 });
    for (let i = 0; i < 3600 && step(bs, 1 / 300, ev); i++);
    return ev;
  }
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
  const noise = [0.032, 0.012, 0.0035];
  function think(G, lvl) {
    const ok = legal(G), c = G.balls[0], rnd = q => (Math.random() - .5) * 2 * q;
    if (G.hand) {
      let best = null;
      for (let i = 0; i < 60; i++) {
        c.x = rnd(L / 2 - 0.08); c.z = rnd(W / 2 - 0.08); if (!free(G, c.x, c.z, 0)) continue;
        const s = shots(G, ok)[0]; if (!best || (s && s.score > best.k)) best = { x: c.x, z: c.z, k: s ? s.score : -9 };
      }
      if (best) { c.x = best.x; c.z = best.z; } else spot(G, 0, -L / 4);
    }
    if (G.brk) return { ang: Math.atan2(rnd(0.01), 1), pow: 0.95, f: 0, s: 0 };
    let pick = null;
    for (const s of shots(G, ok).slice(0, 8)) {
      for (const f of [0, -0.6, 0.6]) {
        const t = { ...s, f, s: 0 }, ev = trial(G, t), good = ev.potted.some(n => ok.includes(n)) && !ev.potted.includes(0) && ok.includes(ev.first) && !(ev.potted.includes(8) && G.mode === 8 && ok[0] !== 8);
        if (good) { pick = t; break; }
      }
      if (pick) break;
    }
    if (!pick) for (let i = 0; i < 72 && !pick; i++) {
      const t = { ang: i / 72 * 6.2832 + rnd(0.04), pow: 0.35, f: 0, s: 0 }, ev = trial(G, t);
      if (ok.includes(ev.first) && !ev.potted.includes(0) && !(ev.potted.includes(8) && G.mode === 8 && ok[0] !== 8)) pick = t;
    }
    if (!pick) { const b = G.balls.find(q => q.n === ok[0]); pick = { ang: Math.atan2(b.z - c.z, b.x - c.x), pow: 0.4, f: 0, s: 0 }; }
    pick.ang += gauss() * noise[lvl]; return pick;
  }
  // Primeira coisa em que a branca bate, para a linha de mira.
  function ray(balls, ang) {
    const c = balls[0], dx = Math.cos(ang), dz = Math.sin(ang); let t = 9, hit = null;
    if (dx) t = Math.min(t, (Math.sign(dx) * (L / 2 - R) - c.x) / dx); if (dz) t = Math.min(t, (Math.sign(dz) * (W / 2 - R) - c.z) / dz);
    for (const b of balls) {
      if (b.out || !b.n) continue;
      const ex = b.x - c.x, ez = b.z - c.z, m = ex * dx + ez * dz, q = ex * ex + ez * ez - m * m; if (m <= 0 || q > 4 * R * R) continue;
      const k = m - Math.sqrt(4 * R * R - q); if (k < t) { t = k; hit = b; }
    }
    return { x: c.x + dx * t, z: c.z + dz * t, hit };
  }
  return { L, W, R, C, S, pockets, rack, newGame, newEv, step, shoot, legal, settle, think, ray, free, left, isGroup };
})();
if (typeof module !== 'undefined') module.exports = Pool;
