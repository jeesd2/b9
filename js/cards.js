// Regras e CPU dos jogos de mesa: Sueca (cartas) e Mentira (dados). Sem gráficos.
const Sueca = (() => {
  // carta = naipe * 10 + força (0..9). Força: 2 3 4 5 6 D V R 7 A
  const rank = ['2', '3', '4', '5', '6', 'D', 'V', 'R', '7', 'A'], val = [0, 0, 0, 0, 0, 2, 3, 4, 10, 11], suit = ['Espadas', 'Copas', 'Paus', 'Ouros'], sym = ['♠', '♥', '♣', '♦'];
  const S = c => c / 10 | 0, R = c => c % 10, P = c => val[c % 10], team = p => p % 2;
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const newGame = () => { const G = { games: [0, 0], dealer: Math.random() * 4 | 0 }; deal(G); return G; };
  function deal(G) {
    const d = shuffle([...Array(40).keys()]); G.hands = [0, 1, 2, 3].map(p => d.slice(p * 10, p * 10 + 10).sort((a, b) => a - b));
    G.tcard = G.hands[G.dealer][Math.random() * 10 | 0]; G.trump = S(G.tcard); G.turn = (G.dealer + 1) % 4; G.trick = []; G.pts = [0, 0]; G.won = [0, 0]; G.played = []; G.voids = [0, 1, 2, 3].map(() => [false, false, false, false]);
  }
  const legal = (h, t) => { if (!t.length) return h; const f = h.filter(c => S(c) === S(t[0].c)); return f.length ? f : h; };
  const over = (a, b, tr) => S(a) === S(b) ? a > b : S(a) === tr;
  const best = (t, tr) => t.reduce((w, x) => over(x.c, w.c, tr) ? x : w);
  function play(G, c) { const p = G.turn, h = G.hands[p]; if (G.trick.length && S(c) !== S(G.trick[0].c)) G.voids[p][S(G.trick[0].c)] = true; h.splice(h.indexOf(c), 1); G.trick.push({ p, c }); G.played.push(c); G.turn = (p + 1) % 4; return G.trick.length === 4; }
  function collect(G) { const w = best(G.trick, G.trump).p, v = G.trick.reduce((a, x) => a + P(x.c), 0); G.pts[team(w)] += v; G.won[team(w)]++; G.trick = []; G.turn = w; return { w, v }; }
  // Fim da mão: mais de 60 vale 1 jogo, mais de 90 vale 2, todas as vazas valem 4
  function endHand(G) { const [a, b] = G.pts; G.dealer = (G.dealer + 1) % 4; if (a === b) return { t: -1, g: 0 }; const t = a > b ? 0 : 1, g = G.won[t] === 10 ? 4 : G.pts[t] > 90 ? 2 : 1; G.games[t] += g; return { t, g }; }
  const cost = (c, tr) => P(c) * 10 + R(c) + (S(c) === tr ? 35 : 0), low = (a, tr) => a.reduce((x, y) => cost(y, tr) < cost(x, tr) ? y : x);
  function policy(h, t, tr, p) {
    const L = legal(h, t); if (L.length === 1) return L[0];
    if (!t.length) { const a = L.find(c => R(c) === 9 && S(c) !== tr); return a !== undefined ? a : low(L, tr); }
    const w = best(t, tr), last = t.length === 3, mate = team(w.p) === team(p), pot = t.reduce((a, x) => a + P(x.c), 0);
    if (mate && (last || R(w.c) === 9 || S(w.c) === tr)) { const n = L.filter(c => S(c) !== tr); if (n.length) return n.reduce((x, y) => P(y) > P(x) ? y : x); return low(L, tr); }
    if (mate) return low(L, tr);
    const win = L.filter(c => over(c, w.c, tr)); if (!win.length) return low(L, tr);
    const plain = win.filter(c => S(c) !== tr); if (last) { if (plain.length) return plain.reduce((x, y) => P(y) > P(x) ? y : x); return pot >= 4 ? low(win, tr) : low(L, tr); }
    const ace = plain.find(c => R(c) === 9); if (ace !== undefined) return ace; if (pot >= 10) return low(win, tr); return low(L, tr);
  }
  function guess(G, me) {
    const seen = new Set([...G.played, ...G.hands[me]]), rest = shuffle([...Array(40).keys()].filter(c => !seen.has(c))), need = G.hands.map((h, i) => i === me ? 0 : h.length);
    for (let k = 0; k < 12; k++) {
      const H = G.hands.map((h, i) => i === me ? [...h] : []), free = [...need], strict = k < 11; let ok = true;
      const cs = shuffle([...rest]).map(c => ({ c, o: [0, 1, 2, 3].filter(p => p !== me && (!strict || !G.voids[p][S(c)]) && (c !== G.tcard || p === G.holder)) })).sort((a, b) => a.o.length - b.o.length);
      for (const { c, o } of cs) { let q = o.filter(p => free[p] > 0); if (!q.length) { if (strict) { ok = false; break; } q = [0, 1, 2, 3].filter(p => free[p] > 0); } let r = Math.random() * q.reduce((a, p) => a + free[p], 0), p = q[0]; for (const z of q) { r -= free[z]; if (r <= 0) { p = z; break; } } H[p].push(c); free[p]--; }
      if (ok) return H;
    }
  }
  function think(G, lvl) {
    const me = G.turn, L = legal(G.hands[me], G.trick); if (L.length === 1) return L[0];
    if (lvl === 0) return Math.random() < 0.3 ? L[Math.random() * L.length | 0] : policy(G.hands[me], G.trick, G.trump, me);
    G.holder = G.tholder; const sum = L.map(() => 0), N = lvl === 1 ? 8 : 45;
    for (let n = 0; n < N; n++) {
      const H = guess(G, me);
      L.forEach((c, i) => {
        const h = H.map(x => [...x]); let t = [...G.trick], p = me, s = 0, card = c;
        for (; ;) { h[p].splice(h[p].indexOf(card), 1); t.push({ p, c: card }); p = (p + 1) % 4; if (t.length === 4) { const w = best(t, G.trump).p, v = t.reduce((a, x) => a + P(x.c), 0); s += team(w) === team(me) ? v : -v; t = []; p = w; if (!h[p].length) break; } card = policy(h[p], t, G.trump, p); }
        sum[i] += s;
      });
    }
    return L[sum.indexOf(Math.max(...sum))];
  }
  const start = G => { G.tholder = G.hands.findIndex(h => h.includes(G.tcard)); };
  return { rank, suit, sym, S, R, P, newGame, deal, start, legal, play, collect, endHand, think, best, team };
})();

const Mentira = (() => {
  const d6 = () => 1 + Math.random() * 6 | 0, names = ['', 'uns', 'dois', 'três', 'quatros', 'cincos', 'seises'], one = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis'];
  const newGame = () => { const G = { n: [5, 5, 5, 5], turn: Math.random() * 4 | 0 }; roll(G); return G; };
  const roll = G => { G.dice = G.n.map(k => Array.from({ length: k }, d6).sort()); G.bid = null; G.by = -1; }, total = G => G.n.reduce((a, b) => a + b, 0);
  const next = (G, p) => { do p = (p + 1) % 4; while (!G.n[p]); return p; }, valid = (G, q, f) => f > 1 && f < 7 && q > 0 && q <= total(G) && (!G.bid || q > G.bid.q || (q === G.bid.q && f > G.bid.f));
  const bid = (G, q, f) => { G.bid = { q, f }; G.by = G.turn; G.turn = next(G, G.turn); }, count = (G, f) => G.dice.flat().filter(d => d === f || d === 1).length;
  function call(G) { const who = G.turn, c = count(G, G.bid.f), truth = c >= G.bid.q, loser = truth ? who : G.by; G.n[loser]--; const alive = G.n.filter(x => x).length; G.turn = G.n[loser] ? loser : next(G, loser); return { who, c, truth, loser, out: !G.n[loser], winner: alive === 1 ? G.n.findIndex(x => x) : -1 }; }
  const tail = (m, k) => { if (k <= 0) return 1; if (k > m) return 0; let s = 0, c = 1; for (let i = 0; i <= m; i++) { if (i >= k) s += c * Math.pow(1 / 3, i) * Math.pow(2 / 3, m - i); c = c * (m - i) / (i + 1); } return s; };
  function think(G, lvl) {
    const me = G.turn, own = f => G.dice[me].filter(d => d === f || d === 1).length, m = total(G) - G.n[me], noise = () => (Math.random() - .5) * [0.45, 0.2, 0.08][lvl];
    // Quem apostou nessa face provavelmente tem alguma: a CPU conta com isso
    const lean = f => lvl && G.bid && G.bid.f === f ? 0.6 : 0, pr = (q, f) => { const k = q - own(f), a = tail(m, k), b = tail(m, k - 1); return a + (b - a) * lean(f); };
    const opt = [], q0 = G.bid ? G.bid.q : Math.max(1, Math.round(total(G) / 3) - 2); for (let q = q0; q <= q0 + 3; q++) for (let f = 2; f < 7; f++) if (valid(G, q, f)) opt.push({ q, f, p: pr(q, f) + noise() });
    const top = opt.reduce((a, b) => !a || b.p > a.p ? b : a, null); if (G.bid && (!top || 1 - pr(G.bid.q, G.bid.f) + noise() > top.p)) return null;
    const good = opt.filter(x => x.p > 0.55); if (good.length && Math.random() < 0.7) return good[Math.random() * good.length | 0]; return top;
  }
  return { names, one, newGame, roll, total, valid, bid, count, call, think, next };
})();
if (typeof module !== 'undefined') module.exports = { Sueca, Mentira };
