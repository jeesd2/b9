// Regras, CPU e gestão das mesas de cartas (Peixinho e Uno). Corre em quem manda na mesa:
// no próprio aparelho quando se joga sozinho, em quem criou a sala quando se joga online.
const Mesas = (() => {
  const CPU = ['Rui', 'Sandra', 'Tó', 'Lena'], pick = a => a[Math.random() * a.length | 0];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---------- Peixinho: carta = naipe * 13 + valor (0..12) ----------
  const rk = c => c % 13;
  const fish = {
    init(M) { const G = M.G, on = M.on(), small = !!M.opts.quick, n = on.length < 4 && !small ? 7 : 5; G.R = small ? 8 : 13; G.deck = shuffle([...Array(52).keys()].filter(c => rk(c) >= 13 - G.R)); G.hands = [0, 1, 2, 3].map(p => on.includes(p) ? G.deck.splice(0, n) : []); G.books = [[], [], [], []]; G.know = [0, 1, 2, 3].map(() => new Set()); G.no = [0, 1, 2, 3].map(() => new Set()); on.forEach(p => fish.book(M, p)); fish.turn(M, pick(on)); },
    book(M, p) { const G = M.G; for (let r = 0; r < 13; r++) if (G.hands[p].filter(c => rk(c) === r).length === 4) { G.hands[p] = G.hands[p].filter(c => rk(c) !== r); G.books[p].push(r); G.know.forEach(k => k.delete(r)); M.ev({ k: 'book', p, r }); } },
    turn(M, p) {
      const G = M.G, on = M.on(); if (G.books.flat().length === G.R) return fish.end(M);
      for (let i = 0; i < 4 && !G.hands[p].length && !G.deck.length; i++) p = M.next(p, 1);
      if (!G.hands[p].length && !G.deck.length) return fish.end(M);
      M.turn(p); if (!G.hands[p].length) { G.hands[p].push(G.deck.pop()); M.ev({ k: 'draw', p }); }
      // Ninguém tem cartas para dar: pesca uma e passa a vez
      if (!on.some(q => q !== p && G.hands[q].length)) { if (!G.deck.length) return fish.end(M); G.hands[p].push(G.deck.pop()); M.ev({ k: 'draw', p }); fish.book(M, p); M.later(1, () => fish.turn(M, M.next(p, 1))); }
    },
    act(M, p, a) {
      const G = M.G, r = a.r | 0, to = a.to | 0; if (a.k !== 'ask' || G.turn !== p || M.todo || to === p || !M.on().includes(to) || !G.hands[to].length || !G.hands[p].some(c => rk(c) === r)) return false;
      G.know[p].add(r); M.ev({ k: 'ask', p, to, r });
      M.later(1.7, () => {
        const got = G.hands[to].filter(c => rk(c) === r);
        if (got.length) { G.hands[to] = G.hands[to].filter(c => rk(c) !== r); G.hands[p].push(...got); G.know[to].delete(r); G.no[p].clear(); M.ev({ k: 'give', p: to, to: p, r, n: got.length }); fish.book(M, p); M.later(1.5, () => fish.turn(M, p)); }
        else { G.no[p].add(to * 13 + r); M.ev({ k: 'nope', p: to, to: p }); M.later(1.2, () => { const c = G.deck.pop(); if (c === undefined) return fish.turn(M, M.next(p, 1)); G.hands[p].push(c); const ok = rk(c) === r; if (!ok && Math.random() < 0.5) G.no[p].clear(); M.ev({ k: 'draw', p, ok, r: ok ? r : undefined }); fish.book(M, p); M.later(1.4, () => fish.turn(M, ok ? p : M.next(p, 1))); }); }
      }); return true;
    },
    think(M, p) { const G = M.G, my = [...new Set(G.hands[p].map(rk))], tg = M.on().filter(q => q !== p && G.hands[q].length), forget = [0.75, 0.35, 0][M.opts.lvl], sure = [], all = []; for (const r of my) for (const to of tg) { if (G.know[to].has(r) && Math.random() >= forget) sure.push({ k: 'ask', to, r }); if (!G.no[p].has(to * 13 + r)) for (const c of G.hands[p]) if (rk(c) === r) all.push({ k: 'ask', to, r }); } return pick(sure.length ? sure : all.length ? all : [{ k: 'ask', to: tg[0], r: my[0] }]); },
    end(M) { const G = M.G, best = Math.max(...G.books.map(b => b.length)); M.finish(M.on().filter(p => G.books[p].length === best), M.on().map(p => [p, G.books[p].length]).sort((a, b) => b[1] - a[1])); },
    view(M, p, rot) { const G = M.G; return { hand: p < 0 ? [] : [...G.hands[p]].sort((a, b) => rk(a) - rk(b) || a - b), books: rot(G.books) }; }
  };

  // ---------- Uno: cor 0..3 (4 = preta), valor 0..9, 10 passa, 11 troca, 12 +2, 13 cor, 14 +4 ----------
  const uno = {
    init(M) {
      const G = M.G, d = []; let id = 0; for (let c = 0; c < 4; c++) for (let v = 0; v < 13; v++) for (let k = 0; k < (v ? 2 : 1); k++) d.push({ id: id++, c, v }); for (const v of [13, 14]) for (let k = 0; k < 4; k++) d.push({ id: id++, c: 4, v });
      G.deck = shuffle(d); G.hands = [0, 1, 2, 3].map(p => M.on().includes(p) ? G.deck.splice(0, 7) : []); const i = G.deck.findIndex(c => c.v < 10); G.pile = G.deck.splice(i, 1); G.color = G.pile[0].c; G.dir = 1; G.said = [false, false, false, false]; G.owe = -1; G.drew = -1; uno.turn(M, pick(M.on()));
    },
    turn(M, p) { M.G.drew = -1; M.turn(p); },
    ok(G, c) { return c.c === 4 || c.c === G.color || c.v === G.pile[G.pile.length - 1].v; },
    take(M, p, n) { const G = M.G; let k = 0; for (; k < n; k++) { if (!G.deck.length) { const t = G.pile.pop(); G.deck = shuffle(G.pile); G.pile = [t]; } if (!G.deck.length) break; G.hands[p].push(G.deck.pop()); } if (G.hands[p].length > 2) G.said[p] = false; return k; },
    act(M, p, a) {
      const G = M.G, h = G.hands[p];
      if (a.k === 'last') { if (G.said[p] || !(G.owe === p || (h.length === 2 && G.turn === p && !M.todo && h.some(c => uno.ok(G, c))))) return false; G.said[p] = true; if (G.owe === p) G.owe = -1; M.ev({ k: 'last', p }); return true; }
      if (G.turn !== p || M.todo) return false;
      if (a.k === 'draw') { if (G.drew >= 0) return false; const n = uno.take(M, p, 1), c = h[h.length - 1]; M.ev({ k: 'draw', p, n: 1 }); if (n && uno.ok(G, c)) { G.drew = c.id; M.push(); } else M.later(1, () => uno.turn(M, M.next(p, G.dir))); return true; }
      if (a.k === 'pass') { if (G.drew < 0) return false; uno.turn(M, M.next(p, G.dir)); return true; }
      if (a.k !== 'play') return false; const c = h.find(x => x.id === a.id); if (!c || !uno.ok(G, c) || (G.drew >= 0 && c.id !== G.drew)) return false; if (c.c === 4 && !(a.c >= 0 && a.c < 4)) return false;
      h.splice(h.indexOf(c), 1); G.pile.push(c); G.color = c.c === 4 ? a.c | 0 : c.c; G.drew = -1; M.ev({ k: 'play', p, card: c, c: G.color });
      if (!h.length) { M.later(1.3, () => M.finish([p], M.on().map(q => [q, G.hands[q].length]).sort((x, y) => x[1] - y[1]))); return true; }
      if (h.length === 1 && !G.said[p]) G.owe = p;
      M.later(G.owe === p ? 2.8 : 0.9, () => {
        if (G.owe === p) { G.owe = -1; uno.take(M, p, 2); M.ev({ k: 'caught', p }); }
        const two = M.on().length === 2; let nx = M.next(p, G.dir);
        if (c.v === 11) { G.dir = -G.dir; M.ev({ k: 'rev', p }); nx = two ? p : M.next(p, G.dir); }
        else if (c.v === 10) { M.ev({ k: 'skip', p: nx }); nx = M.next(nx, G.dir); }
        else if (c.v === 12 || c.v === 14) { const n = c.v === 12 ? 2 : 4; uno.take(M, nx, n); M.ev({ k: 'draw', p: nx, n }); nx = M.next(nx, G.dir); }
        uno.turn(M, nx);
      }); return true;
    },
    think(M, p) {
      const G = M.G, h = G.hands[p], L = h.filter(c => uno.ok(G, c) && (G.drew < 0 || c.id === G.drew)), lvl = M.opts.lvl; if (!L.length) return G.drew >= 0 ? { k: 'pass' } : { k: 'draw' };
      const cnt = [0, 1, 2, 3].map(c => h.filter(x => x.c === c).length), near = G.hands[M.next(p, G.dir)].length <= 2, sc = c => lvl === 0 ? Math.random() : (c.c === 4 ? (near ? 6 : -4) + (c.v === 14 && near ? 3 : 0) : cnt[c.c] + (c.v >= 10 ? (near ? 8 : 1.5) : 0)) + Math.random() * (lvl === 1 ? 4 : 0.5), c = L.reduce((a, b) => sc(b) > sc(a) ? b : a);
      if (h.length === 2 && !G.said[p] && Math.random() < [0.7, 0.9, 1][lvl]) { G.said[p] = true; M.ev({ k: 'last', p }); }
      return { k: 'play', id: c.id, c: c.c === 4 ? cnt.indexOf(Math.max(...cnt)) : undefined };
    },
    view(M, p) { const G = M.G, my = p >= 0 && G.turn === p && !M.todo, h = p < 0 ? [] : G.hands[p]; return { hand: [...h].sort((a, b) => a.c - b.c || a.v - b.v), top: G.pile[G.pile.length - 1], color: G.color, dir: G.dir, ok: my ? h.filter(c => uno.ok(G, c) && (G.drew < 0 || c.id === G.drew)).map(c => c.id) : [], drew: my && G.drew >= 0, last: p >= 0 && !G.said[p] && (G.owe === p || (h.length === 2 && my && h.some(c => uno.ok(G, c)))) }; }
  };
  // ---------- Bisca: carta = naipe * 10 + força (2 3 4 5 6 D V R 7 A) ----------
  const BP = [0, 0, 0, 0, 0, 2, 3, 4, 10, 11], bs = c => c / 10 | 0, bp = c => BP[c % 10];
  const bisca = {
    init(M) { const G = M.G, on = M.on(); let d = shuffle([...Array(40).keys()]); if (on.length === 3) d = d.filter(c => c !== 0); G.deck = d; G.hands = [0, 1, 2, 3].map(p => on.includes(p) ? G.deck.splice(0, 3) : []); G.tcard = G.deck[0]; G.trump = bs(G.tcard); G.trick = []; G.pts = [0, 0, 0, 0]; M.turn(pick(on)); },
    over: (a, b, t) => bs(a) === bs(b) ? a > b : bs(a) === t,
    best: G => G.trick.reduce((w, x) => bisca.over(x.c, w.c, G.trump) ? x : w),
    legal(G, p) { const h = G.hands[p]; if (!G.trick.length || G.deck.length) return h; const f = h.filter(c => bs(c) === bs(G.trick[0].c)); return f.length ? f : h; },
    act(M, p, a) {
      const G = M.G, c = a.id; if (a.k !== 'play' || G.turn !== p || M.todo || !bisca.legal(G, p).includes(c)) return false;
      G.hands[p].splice(G.hands[p].indexOf(c), 1); G.trick.push({ p, c }); M.ev({ k: 'play', p, card: c }, true); if (G.trick.length < M.on().length) { M.turn(M.next(p, 1)); return true; }
      M.later(1.6, () => { const w = bisca.best(G).p, v = G.trick.reduce((s, x) => s + bp(x.c), 0); G.pts[w] += v; G.trick = []; M.ev({ k: 'take', p: w, v }, true); let q = w; for (let i = 0; i < M.on().length; i++) { if (G.deck.length) G.hands[q].push(G.deck.pop()); q = M.next(q, 1); } if (!G.hands[w].length) { G.turn = w; M.later(1.2, () => { const on = M.on(), b = Math.max(...on.map(i => G.pts[i])); M.finish(on.filter(i => G.pts[i] === b), on.map(i => [i, G.pts[i]]).sort((x, y) => y[1] - x[1])); }); } else M.turn(w); }); return true;
    },
    think(M, p) {
      const G = M.G, L = bisca.legal(G, p), lvl = M.opts.lvl, cost = c => bp(c) * 10 + c % 10 + (bs(c) === G.trump ? 42 : 0), low = a => a.reduce((x, y) => cost(y) < cost(x) ? y : x); if (Math.random() < [0.4, 0.08, 0][lvl]) return { k: 'play', id: pick(L) };
      if (!G.trick.length) return { k: 'play', id: low(L) }; const w = bisca.best(G).c, pot = G.trick.reduce((s, x) => s + bp(x.c), 0), win = L.filter(c => bisca.over(c, w, G.trump)), last = G.trick.length === M.on().length - 1, plain = win.filter(c => bs(c) !== G.trump);
      if (plain.length && (last || pot >= 4)) return { k: 'play', id: last ? plain.reduce((x, y) => bp(y) > bp(x) ? y : x) : low(plain) }; const tr = win.filter(c => bs(c) === G.trump); if (tr.length && pot >= (lvl === 2 && !G.deck.length ? 2 : 10)) return { k: 'play', id: low(tr) }; const o = low(L); if (tr.length && cost(o) >= 100) return { k: 'play', id: low(tr) }; return { k: 'play', id: o };
    },
    view(M, p, rot, to) { const G = M.G; return { hand: p < 0 ? [] : [...G.hands[p]].sort((a, b) => a - b), ok: p >= 0 && G.turn === p && !M.todo ? bisca.legal(G, p) : [], trick: G.trick.map(x => ({ p: to(x.p), c: x.c })), trump: G.trump, tcard: G.deck.length ? G.tcard : null, pts: rot(G.pts) }; }
  };

  // ---------- Yahtzee: 13 casas; 0-5 uns a seis, trio, póquer, full, seq. pequena, seq. grande, yahtzee, chance ----------
  const PAR = [2, 5, 8.5, 12, 15.5, 19, 22, 13, 22, 29, 32, 15, 22];
  const yam = {
    val(d, c) { const n = [0, 0, 0, 0, 0, 0, 0]; d.forEach(x => n[x]++); const sum = d.reduce((a, b) => a + b, 0), run = k => { let r = 0; for (let i = 1; i < 7; i++) { r = n[i] ? r + 1 : 0; if (r >= k) return true; } return false; }, m = Math.max(...n); return c < 6 ? n[c + 1] * (c + 1) : c === 6 ? m >= 3 ? sum : 0 : c === 7 ? m >= 4 ? sum : 0 : c === 8 ? (n.includes(3) && n.includes(2)) || m === 5 ? 25 : 0 : c === 9 ? run(4) ? 30 : 0 : c === 10 ? run(5) ? 40 : 0 : c === 11 ? m === 5 ? 50 : 0 : sum; },
    upper: t => t.slice(0, 6).reduce((a, b) => a + (b || 0), 0), total(t) { const u = yam.upper(t); return u + (u >= 63 ? 35 : 0) + t.slice(6).reduce((a, b) => a + (b || 0), 0); },
    init(M) { const G = M.G; G.cards = [0, 1, 2, 3].map(() => Array(13).fill(null)); G.turns = M.opts.quick ? 5 : 13; yam.turn(M, pick(M.on())); },
    turn(M, p) { const G = M.G; G.dice = [1, 2, 3, 4, 5]; G.held = [false, false, false, false, false]; G.rolls = 0; G.rn = (G.rn || 0) + 1; M.turn(p); },
    act(M, p, a) {
      const G = M.G; if (G.turn !== p || M.todo) return false;
      if (a.k === 'hold') { if (!G.rolls || G.rolls > 2 || !Array.isArray(a.h)) return false; G.held = [0, 1, 2, 3, 4].map(i => !!a.h[i]); M.push(); return true; }
      if (a.k === 'roll') { if (G.rolls > 2) return false; if (Array.isArray(a.h) && G.rolls) G.held = [0, 1, 2, 3, 4].map(i => !!a.h[i]); if (!G.rolls) G.held = G.held.map(() => false); if (G.held.every(x => x)) return false; G.dice = G.dice.map((d, i) => G.held[i] ? d : 1 + Math.random() * 6 | 0); G.rolls++; M.ev({ k: 'roll', p }, true); M.later(1.05, () => { if (yam.val(G.dice, 11)) M.ev({ k: 'five', p }, true); M.push(); }); return true; }
      if (a.k !== 'put') return false; const c = a.c | 0, t = G.cards[p]; if (!G.rolls || c < 0 || c > 12 || t[c] !== null) return false; t[c] = yam.val(G.dice, c); M.ev({ k: 'put', p, c, v: t[c] }, true);
      const on = M.on(), end = on.every(q => G.cards[q].filter(x => x !== null).length >= G.turns); M.later(end ? 1.6 : 1.3, () => { if (!end) { let q = M.next(p, 1); while (G.cards[q].filter(x => x !== null).length >= G.turns) q = M.next(q, 1); return yam.turn(M, q); } const s = on.map(q => [q, yam.total(G.cards[q])]).sort((x, y) => y[1] - x[1]); M.finish(s.filter(x => x[1] === s[0][1]).map(x => x[0]), s); }); return true;
    },
    worth(d, t) { let b = null; for (let c = 0; c < 13; c++) if (t[c] === null) { const v = yam.val(d, c), w = v - PAR[c] * (c < 6 ? 0.75 : 0.62) + (c < 6 && v >= 3 * (c + 1) ? 4 : 0); if (!b || w > b.w) b = { c, w }; } return b; },
    think(M, p) {
      const G = M.G, t = G.cards[p], lvl = M.opts.lvl; if (!G.rolls) return { k: 'roll' }; if (G.rolls > 2) return { k: 'put', c: yam.worth(G.dice, t).c };
      const now = yam.worth(G.dice, t), N = [5, 18, 60][lvl]; let best = { w: now.w, h: null }; for (let m = 0; m < 31; m++) { const h = [0, 1, 2, 3, 4].map(i => !!(m >> i & 1)); let s = 0; for (let k = 0; k < N; k++) s += yam.worth(G.dice.map((d, i) => h[i] ? d : 1 + Math.random() * 6 | 0), t).w; s /= N; if (s > best.w + 0.01) best = { w: s, h }; } return best.h ? { k: 'roll', h: best.h } : { k: 'put', c: now.c };
    },
    view(M, p, rot) { const G = M.G; return { dice: G.dice, held: G.held, rolls: G.rolls, rn: G.rn, cards: rot(G.cards), totals: rot(G.cards).map(yam.total), turns: G.turns }; }
  };
  const R = { fish, uno, bisca, yam };

  class Mesa {
    constructor(kind, out) { this.kind = kind; this.out = out; this.limit = 0; this.n = 0; this.reset(); }
    reset() { this.seats = [null, null, null, null]; this.st = 'lobby'; this.opts = { lvl: 1 }; this.G = null; this.todo = null; this.evs = []; this.wins = [0, 0, 0, 0]; this.res = null; }
    on() { return [0, 1, 2, 3].filter(p => this.seats[p]); }
    next(p, d) { do p = (p + d + 4) % 4; while (!this.seats[p]); return p; }
    at(id) { return this.seats.findIndex(s => s && !s.cpu && s.id === id); }
    sit(id, name) {
      let p = this.at(id); if (p >= 0) { this.push(); return true; }
      if (this.st === 'play') { p = this.seats.findIndex(s => s && s.cpu && s.was === id); if (p < 0) p = this.seats.findIndex(s => s && s.cpu); } else { this.seats = this.seats.map(s => s && s.cpu ? null : s); if (this.st === 'over') { this.st = 'lobby'; this.wins = [0, 0, 0, 0]; } p = [0, 2, 1, 3].find(q => !this.seats[q]) ?? -1; }
      if (p < 0) return false; this.seats[p] = { id, name }; this.idle = 0; this.push(); return true;
    }
    leave(id) { const p = this.at(id); if (p < 0) return; if (this.st === 'play') this.seats[p] = { cpu: true, name: this.seats[p].name + ' (CPU)', was: id }; else this.seats[p] = null; if (!this.seats.some(s => s && !s.cpu)) return this.reset(); this.push(); }
    start(id, o = {}) {
      if (this.at(id) < 0 || this.st === 'play') return false; this.seats = this.seats.map(s => s && s.cpu ? null : s); this.opts = { lvl: Math.max(0, Math.min(2, o.lvl | 0)), quick: !!o.quick };
      let k = Math.max(0, Math.min(3, o.cpus | 0)); const me = this.at(id), names = o.names ? [...o.names] : CPU.filter(n => !this.seats.some(s => s && s.name === n)); for (const d of k === 1 ? [2, 1, 3] : [1, 3, 2]) { const p = (me + d) % 4; if (k && !this.seats[p]) { this.seats[p] = { cpu: true, name: names.shift() }; k--; } }
      if (this.on().length < 2) { this.push(); return false; } this.st = 'play'; this.G = {}; this.res = null; this.todo = null; this.ev({ k: 'deal' }, true); R[this.kind].init(this); this.push(); return true;
    }
    act(id, a) { const p = this.at(id); if (p < 0 || this.st !== 'play' || !a) return false; if (a.k === 'ask') a = { ...a, to: ((a.to | 0) + p) % 4 }; this.idle = 0; return R[this.kind].act(this, p, a); }
    turn(p) { this.G.turn = p; this.wait = 0; this.todo = null; this.idle = 0; this.push(); }
    later(s, f) { this.wait = s; this.todo = f; this.push(); }
    ev(e, quiet) { e.i = ++this.n; this.evs.push(e); if (this.evs.length > 8) this.evs.shift(); if (!quiet) this.push(); }
    finish(win, rank) { this.st = 'over'; this.todo = null; win.forEach(p => this.wins[p]++); this.res = { win, rank }; this.push(); this.onEnd?.(win.map(p => this.seats[p].cpu ? this.seats[p].was || 'cpu' : this.seats[p].id)); }
    tick(dt) {
      if (this.st !== 'play') return; if (this.todo) { this.wait -= dt; if (this.wait <= 0) { const f = this.todo; this.todo = null; f(); if (this.st === 'play' && !this.todo) this.push(); } return; }
      this.idle += dt; const p = this.G.turn, s = this.seats[p]; if (s.cpu ? this.idle > (this.G.drew >= 0 ? 0.9 : 1.6) : this.limit && this.idle > this.limit) { this.idle = 0; R[this.kind].act(this, p, R[this.kind].think(this, p)); }
    }
    // Cada pessoa só recebe as suas cartas; os lugares vêm rodados para ela ser sempre o 0
    view(p) {
      const me = Math.max(0, p), to = s => (s - me + 4) % 4, rot = a => [0, 1, 2, 3].map(i => a[(i + me) % 4]), G = this.G, v = { kind: this.kind, st: this.st, seats: rot(this.seats).map(s => s && { name: s.name, cpu: !!s.cpu, id: s.id }), wins: rot(this.wins), abs: me };
      if (this.st === 'lobby') return v; Object.assign(v, { turn: to(G.turn), busy: !!this.todo, counts: rot(G.hands || [[], [], [], []]).map(h => h.length), deck: (G.deck || []).length, evs: this.evs.map(e => ({ ...e, p: e.p === undefined ? undefined : to(e.p), to: e.to === undefined ? undefined : to(e.to) })) }, R[this.kind].view(this, p, rot, to));
      if (this.res) v.res = { win: this.res.win.map(to), rank: this.res.rank.map(([q, n]) => [to(q), n]) }; return v;
    }
    push() { if (this.st !== 'lobby' && (!this.G || this.G.turn === undefined)) return; this.seats.forEach((s, p) => { if (s && !s.cpu) this.out(s.id, this.view(p)); }); }
  }
  // ---------- Bingo de 90 bolas: joga-se com o bar todo ----------
  function cartao() {
    let rows; do rows = [0, 1, 2].map(() => shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 5)); while (new Set(rows.flat()).size < 9); const g = [0, 1, 2].map(() => Array(9).fill(0));
    for (let c = 0; c < 9; c++) { const at = [0, 1, 2].filter(r => rows[r].includes(c)), lo = c ? c * 10 : 1, hi = c === 8 ? 90 : c * 10 + 9, ns = shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)).slice(0, at.length).sort((a, b) => a - b); at.forEach((r, i) => g[r][c] = ns[i]); } return g;
  }
  class Bingo {
    constructor(out) { this.kind = 'bingo'; this.out = out; this.reset(); }
    reset() { this.p = []; this.st = 'lobby'; this.opts = {}; this.bag = []; this.out_ = []; this.line = null; this.res = null; this.evs = []; this.n = this.n || 0; }
    on() { return this.p; } at(id) { return this.p.findIndex(x => x.id === id); }
    sit(id, name) { if (this.at(id) < 0) { if (this.st === 'over') { this.p = this.p.filter(x => !x.cpu); this.st = 'lobby'; } const x = { id, name, wins: 0, cards: this.st === 'play' ? [cartao()] : [], stop: 0 }; this.p.push(x); } this.push(); return true; }
    leave(id) { const i = this.at(id); if (i < 0) return; this.p.splice(i, 1); if (!this.p.some(x => !x.cpu)) { const e = this.st === 'play' && this.onEnd; this.reset(); if (e) e([null]); return; } this.push(); }
    start(id, o = {}) {
      if (this.at(id) < 0 || this.st === 'play') return false; this.p = this.p.filter(x => !x.cpu); this.opts = { cards: Math.max(1, Math.min(2, o.cards | 0 || 1)), gap: o.quick ? 1.9 : o.fast ? 2.3 : 3.3, quick: !!o.quick, lvl: o.lvl | 0 }; const names = CPU.filter(n => !this.p.some(x => x.name === n)); if (o.bots) for (const b of o.bots) this.p.push({ cpu: true, id: b.id, name: b.name, wins: 0 }); else for (let i = 0; i < Math.min(4, o.cpus | 0); i++) this.p.push({ cpu: true, id: 'cpu' + i, name: names[i], wins: 0 });
      if (this.p.length < 2) { this.push(); return false; } this.p.forEach(x => { x.cards = Array.from({ length: this.opts.cards }, cartao); x.stop = 0; x.late = null; }); this.bag = shuffle(Array.from({ length: 90 }, (_, i) => i + 1)); this.out_ = []; this.line = null; this.res = null; this.st = 'play'; this.t = 3.5; this.ev({ k: 'deal' }); return true;
    }
    has(x, full) { const d = new Set(this.out_), ok = r => r.every(n => !n || d.has(n)); return x.cards.some(c => full ? c.every(ok) : c.some(ok)); }
    act(id, a) {
      const x = this.p[this.at(id)]; if (!x || this.st !== 'play' || a.k !== 'grito' || x.stop > 0) return false;
      if (this.has(x, true) && !this.opts.quick) { this.end(x); return true; } if (!this.line && this.has(x, false)) { this.line = { id: x.id, name: x.name }; this.t = Math.max(this.t, 3); if (this.opts.quick) this.end(x); else this.ev({ k: 'linha', id: x.id, name: x.name }); return true; }
      x.stop = 3; this.ev({ k: 'falso', id: x.id, name: x.name }); return true;
    }
    end(x) { x.wins++; this.st = 'over'; this.res = { id: x.id, name: x.name, line: this.line }; this.ev({ k: 'bingo', id: x.id, name: x.name }); this.onEnd?.([x.id]); }
    ev(e) { e.i = ++this.n; this.evs.push(e); if (this.evs.length > 6) this.evs.shift(); this.push(); }
    tick(dt) {
      if (this.st !== 'play') return; this.t -= dt; for (const x of this.p) if (x.cpu) { const can = this.has(x, true) && !this.opts.quick ? 'b' : !this.line && this.has(x, false) ? 'l' : null; if (!can) x.late = null; else if (x.late === null || x.late.k !== can) x.late = { k: can, t: 1.2 + Math.random() * 2.2 }; else if ((x.late.t -= dt) <= 0) { x.late = null; this.act(x.id, { k: 'grito' }); if (this.st !== 'play') return; } }
      if (this.t <= 0) { const b = this.bag.pop(); if (b === undefined) { const w = this.p.find(x => this.has(x, !this.opts.quick)); if (w) this.end(w); return; } this.out_.push(b); this.t = this.opts.gap; this.p.forEach(x => { if (x.stop) x.stop--; }); this.ev({ k: 'bola', b }); }
    }
    view(id) { const x = this.p[this.at(id)]; return { kind: 'bingo', st: this.st, p: this.p.map(q => ({ id: q.id, name: q.name, cpu: !!q.cpu, wins: q.wins })), cards: x ? x.cards : [], stop: x ? x.stop : 0, balls: this.out_, line: this.line, res: this.res, evs: this.evs, quick: this.opts.quick }; }
    push() { this.p.forEach(x => { if (!x.cpu) this.out(x.id, this.view(x.id)); }); }
  }
  return { Mesa, Bingo, rk, yam, bp, bs, cartao };
})();
if (typeof module !== 'undefined') module.exports = Mesas;
