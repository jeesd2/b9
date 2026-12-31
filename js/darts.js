// Lógica das setas: pontuação do alvo, 301/501 e CPU. Medidas em metros.
const Darts = (() => {
  const order = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  // Anéis um pouco mais largos do que os oficiais, para se acertar com o dedo.
  const r = { bull: 0.008, outer: 0.018, t0: 0.095, t1: 0.108, d0: 0.158, d1: 0.171, edge: 0.225 };
  function hit(x, y) {
    const d = Math.hypot(x, y);
    if (d <= r.bull) return { v: 50, m: 2, n: 25, t: 'Centro!' };
    if (d <= r.outer) return { v: 25, m: 1, n: 25, t: '25' };
    if (d > r.d1) return { v: 0, m: 0, n: 0, t: 'Fora' };
    const a = (Math.atan2(x, y) / (Math.PI * 2) + 1 + 1 / 40) % 1, n = order[Math.floor(a * 20) % 20];
    const m = d >= r.t0 && d <= r.t1 ? 3 : d >= r.d0 ? 2 : 1;
    return { v: n * m, m, n, t: (m === 3 ? 'Triplo ' : m === 2 ? 'Duplo ' : '') + n };
  }
  function point(n, m) {
    if (n === 25) return { x: 0, y: 0 };
    const a = order.indexOf(n) / 20 * Math.PI * 2, d = m === 3 ? (r.t0 + r.t1) / 2 : m === 2 ? (r.d0 + r.d1) / 2 : 0.133;
    return { x: Math.sin(a) * d, y: Math.cos(a) * d };
  }
  const newGame = (start, dbl) => ({ start, dbl, score: [start, start], turn: 0, n: 0, from: start, sum: 0, winner: null });
  // Regista uma seta. Devolve o estado da jogada.
  function add(G, h) {
    const left = G.score[G.turn] - h.v; G.n++;
    if (left < 0 || (G.dbl && (left === 1 || (left === 0 && h.m !== 2)))) { G.score[G.turn] = G.from; G.sum = 0; return 'bust'; }
    G.score[G.turn] = left; G.sum += h.v;
    if (left === 0) { G.winner = G.turn; return 'win'; }
    return G.n >= 3 ? 'end' : 'next';
  }
  function next(G) { G.turn = 1 - G.turn; G.n = 0; G.sum = 0; G.from = G.score[G.turn]; }
  function aim(G) {
    const s = G.score[G.turn];
    if (G.dbl) {
      if (s === 50) return point(25, 2);
      if (s <= 40) return s % 2 ? point(s > 32 ? s - 32 : s > 16 ? s - 16 : s > 8 ? s - 8 : s === 3 ? 1 : s - 4, 1) : point(s / 2, 2);
      if (s <= 60) return point(s - 40, 1);
    } else {
      if (s <= 20) return point(s, 1);
      if (s <= 60 && s % 3 === 0) return point(s / 3, 3);
      if (s <= 40 && s % 2 === 0) return point(s / 2, 2);
      if (s <= 40) return point(s - 20, 1);
    }
    return point(20, s >= 62 ? 3 : 1);
  }
  const g = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
  const sig = [0.038, 0.021, 0.0105];
  const think = (G, lvl) => { const p = aim(G); return { x: p.x + g() * sig[lvl], y: p.y + g() * sig[lvl] }; };
  return { order, r, hit, point, newGame, add, next, think };
})();
if (typeof module !== 'undefined') module.exports = Darts;
