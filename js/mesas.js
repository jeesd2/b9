// Regras, CPU e gestão das mesas de cartas (Peixinho e Uno). Corre em quem manda na mesa:
// no próprio aparelho quando se joga sozinho, em quem criou a sala quando se joga online.
const Mesas = (() => {
  const CPU = ['Rui', 'Sandra', 'Tó', 'Lena'], pick = a => a[Math.random() * a.length | 0];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---------- Peixinho: carta = naipe * 13 + valor (0..12) ----------
  const rk = c => c % 13;
  const fish = {
    init(M) { const G = M.G, on = M.on(), n = on.length < 4 ? 7 : 5; G.deck = shuffle([...Array(52).keys()]); G.hands = [0, 1, 2, 3].map(p => on.includes(p) ? G.deck.splice(0, n) : []); G.books = [[], [], [], []]; G.know = [0, 1, 2, 3].map(() => new Set()); G.no = [0, 1, 2, 3].map(() => new Set()); on.forEach(p => fish.book(M, p)); fish.turn(M, pick(on)); },
    book(M, p) { const G = M.G; for (let r = 0; r < 13; r++) if (G.hands[p].filter(c => rk(c) === r).length === 4) { G.hands[p] = G.hands[p].filter(c => rk(c) !== r); G.books[p].push(r); G.know.forEach(k => k.delete(r)); M.ev({ k: 'book', p, r }); } },
    turn(M, p) {
      const G = M.G, on = M.on(); if (G.books.flat().length === 13) return fish.end(M);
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
  const R = { fish, uno };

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
      if (this.at(id) < 0 || this.st === 'play') return false; this.seats = this.seats.map(s => s && s.cpu ? null : s); this.opts = { lvl: Math.max(0, Math.min(2, o.lvl | 0)) };
      let k = Math.max(0, Math.min(3, o.cpus | 0)); const me = this.at(id), names = CPU.filter(n => !this.seats.some(s => s && s.name === n)); for (const d of k === 1 ? [2, 1, 3] : [1, 3, 2]) { const p = (me + d) % 4; if (k && !this.seats[p]) { this.seats[p] = { cpu: true, name: names.shift() }; k--; } }
      if (this.on().length < 2) { this.push(); return false; } this.st = 'play'; this.G = {}; this.res = null; this.todo = null; this.ev({ k: 'deal' }, true); R[this.kind].init(this); this.push(); return true;
    }
    act(id, a) { const p = this.at(id); if (p < 0 || this.st !== 'play' || !a) return false; if (a.k === 'ask') a = { ...a, to: ((a.to | 0) + p) % 4 }; this.idle = 0; return R[this.kind].act(this, p, a); }
    turn(p) { this.G.turn = p; this.wait = 0; this.todo = null; this.idle = 0; this.push(); }
    later(s, f) { this.wait = s; this.todo = f; this.push(); }
    ev(e, quiet) { e.i = ++this.n; this.evs.push(e); if (this.evs.length > 8) this.evs.shift(); if (!quiet) this.push(); }
    finish(win, rank) { this.st = 'over'; this.todo = null; win.forEach(p => this.wins[p]++); this.res = { win, rank }; this.push(); }
    tick(dt) {
      if (this.st !== 'play') return; if (this.todo) { this.wait -= dt; if (this.wait <= 0) { const f = this.todo; this.todo = null; f(); if (this.st === 'play' && !this.todo) this.push(); } return; }
      this.idle += dt; const p = this.G.turn, s = this.seats[p]; if (s.cpu ? this.idle > (this.G.drew >= 0 ? 0.9 : 1.6) : this.limit && this.idle > this.limit) { this.idle = 0; R[this.kind].act(this, p, R[this.kind].think(this, p)); }
    }
    // Cada pessoa só recebe as suas cartas; os lugares vêm rodados para ela ser sempre o 0
    view(p) {
      const me = Math.max(0, p), to = s => (s - me + 4) % 4, rot = a => [0, 1, 2, 3].map(i => a[(i + me) % 4]), G = this.G, v = { kind: this.kind, st: this.st, seats: rot(this.seats).map(s => s && { name: s.name, cpu: !!s.cpu }), wins: rot(this.wins) };
      if (this.st === 'lobby') return v; Object.assign(v, { turn: to(G.turn), busy: !!this.todo, counts: rot(G.hands).map(h => h.length), deck: G.deck.length, evs: this.evs.map(e => ({ ...e, p: e.p === undefined ? undefined : to(e.p), to: e.to === undefined ? undefined : to(e.to) })) }, R[this.kind].view(this, p, rot));
      if (this.res) v.res = { win: this.res.win.map(to), rank: this.res.rank.map(([q, n]) => [to(q), n]) }; return v;
    }
    push() { if (this.st !== 'lobby' && (!this.G || this.G.turn === undefined)) return; this.seats.forEach((s, p) => { if (s && !s.cpu) this.out(s.id, this.view(p)); }); }
  }
  return { Mesa, rk };
})();
if (typeof module !== 'undefined') module.exports = Mesas;
