// Noite de apostas: todos entram com o mesmo dinheiro, desafiam-se à vez e ganha o último a ter algum.
// Corre em quem criou a sala. Não sabe nada de gráficos: pede os jogos a `go` e recebe o resultado.
const Noite = (() => {
  const GAMES = { pool: 'Snooker', darts: 'Setas', foos: 'Matraquilhos', uno: 'Uno', fish: 'Peixinho', bisca: 'Bisca', yam: 'Yahtzee' }, KEYS = Object.keys(GAMES), pick = a => a[Math.random() * a.length | 0], STEP = k => k < 6 ? [1, 2, 4, 6, 10, 15][k] : 15 * 2 ** (k - 5);
  const ACASOS = [
    { x: n => `${n} encontrou dinheiro no chão`, v: 2 }, { x: n => `${n} pagou uma rodada ao balcão`, v: -2 }, { x: n => `${n} ganhou na raspadinha`, v: 3 }, { x: n => `${n} partiu um copo e teve de o pagar`, v: -1 },
    { x: n => `O barman enganou-se no troco a favor de ${n}`, v: 1 }, { x: n => `${n} perdeu uma aposta com o barman`, v: -2 }, { x: () => 'A casa oferece a toda a gente', v: 1, all: true }, { x: n => `${n} vendeu o casaco`, v: 2 }];
  const SIZED = { fish: ['Peixinho completo', 'Peixinho reduzido'], yam: ['Yahtzee completo', 'Yahtzee reduzido'] };
  class Motor {
    constructor(out, go) { this.out = out; this.go = go; this.on = false; }
    begin(people, o = {}) {
      if (people.length < 2) return false; const m = [10, 20, 50].includes(+o.money) ? +o.money : 20; Object.assign(this, { on: true, unit: m / 20, start: m, roll: !!o.roll, house: o.house !== false, p: people.map(x => ({ id: x.id, name: x.name, cpu: !!x.cpu, m, out: false, back: false })), turn: Math.random() * people.length | 0, lap: 0, n: 0, last: null, side: {}, cur: null, msg: '', since: 0 }); this.ask(); return true;
    }
    stop() { this.on = false; this.out(null); }
    get keys() { return KEYS.filter(k => k !== this.last && (k !== 'foos' || this.p.filter(x => !x.gone && !x.cpu).length >= 4)); } get alive() { return this.p.filter(x => !x.out); } get min() { return Math.max(1, Math.round(STEP(Math.min(this.lap, 14)) * this.unit)); } by(id) { return this.p.find(x => x.id === id); }
    set(st, t) { this.st = st; this.t = t; this.push(); }
    push() { if (this.on) this.out({ st: this.st, t: Math.max(0, Math.ceil(this.t)), p: this.p.map(x => ({ id: x.id, name: x.name, m: x.m, out: x.out, cpu: x.cpu })), who: this.p[this.turn]?.id, min: this.min, lap: this.lap, last: this.last, keys: this.keys, roll: this.roll, cur: this.cur, side: this.side, msg: this.msg, win: this.win || null, fee: this.cur ? this.fee(this.cur) : 0, free: this.p.filter(x => x.out && !x.back).map(x => x.id) }); }
    fee(c) { return Math.max(1, Math.ceil(c.bet / 2)); }
    ask() { this.cur = null; this.side = {}; this.win = null; const hu = this.p.filter(x => !x.cpu); if (this.alive.length < 2) return this.finish(); if (hu.length && hu.every(x => x.out && x.back)) return this.finish('Já não tinhas mais hipóteses'); while (this.p[this.turn].out) this.turn = (this.turn + 1) % this.p.length; this.set('ask', 50); }
    advance() { const a = this.turn; do { this.turn = (this.turn + 1) % this.p.length; } while (this.p[this.turn].out && this.turn !== a); this.ask(); }
    clampBet(v, a, b) { const top = Math.min(a.m, b.m); return Math.max(Math.min(this.min, top), Math.min(top, v | 0)); }
    challenge(a, b, g, bet) { if (this.roll) g = pick(this.keys); else if (!this.keys.includes(g)) return false; this.cur = { a: a.id, b: b.id, an: a.name, bn: b.name, g, gn: GAMES[g], bet: this.clampBet(bet, a, b) }; if (g === 'foos') { const o = this.p.filter(x => !x.gone && !x.cpu && x !== a && x !== b).sort(() => Math.random() - 0.5); this.cur.pa = o[0].id; this.cur.pan = o[0].name; this.cur.pb = o[1].id; this.cur.pbn = o[1].name; } this.msg = ''; if (this.roll) this.set('spin', 3.4); else this.size(); return true; }
    // Peixinho e Yahtzee: quem desafia diz se é a versão completa ou a reduzida
    size() { const c = this.cur; if (!SIZED[c.g]) return this.set('reply', 30); if (this.by(c.a).cpu) return this.sized(Math.random() < 0.25); this.set('size', 20); }
    sized(full) { const c = this.cur; c.full = full; c.gn = SIZED[c.g][full ? 0 : 1]; this.set('reply', 30); }
    act(id, a) {
      if (!this.on || !a) return false; const me = this.by(id), c = this.cur;
      if (a.k === 'fim') { this.finish(true); return true; } if (!me) return false;
      if (a.k === 'desafio' && this.st === 'ask' && this.p[this.turn] === me) { const b = this.by(a.to); return !!b && b !== me && !b.out && this.challenge(me, b, a.g, a.bet); }
      if (a.k === 'tam' && this.st === 'size' && c.a === id) { this.sized(!!a.full); return true; }
      if (a.k === 'sim' && this.st === 'reply' && c.b === id) { this.play(); return true; }
      if (a.k === 'nao' && this.st === 'reply' && c.b === id) { const f = Math.min(this.fee(c), me.m), o = this.by(c.a); me.m -= f; o.m += f; this.msg = `${me.name} recusou e pagou ${f} € a ${o.name}`; this.broke(me); this.set('result', 4); return true; }
      if (a.k === 'palpite' && (this.st === 'reply' || this.st === 'spin' || this.st === 'game') && c && this.betT > 0 && id !== c.a && id !== c.b && id !== c.pa && id !== c.pb && !this.side[id]) { const v = me.out ? 0 : Math.max(1, Math.min(me.m, this.min, a.v | 0)); if (me.out && me.back) return false; this.side[id] = { on: a.on === c.a ? c.a : c.b, v }; this.push(); return true; }
      return false;
    }
    play() { const c = this.cur; this.n++; this.lap = this.n / 3 | 0; this.last = c.g; this.betT = 20; this.set('game', 0); this.go.game(c, { pool: { table: '0', mode: '8' }, darts: { start: '101', dbl: '0', aid: '1' }, foos: { to: 3 } }[c.g] || {}); }
    broke(x) { if (x.m <= 0 && !x.out) { x.m = 0; x.out = true; this.msg += `. ${x.name} ficou sem dinheiro!`; } }
    // w: id de quem ganhou, ou null se houve empate
    result(w) {
      if (!this.on || this.st !== 'game') return; const c = this.cur, a = this.by(c.a), b = this.by(c.b), win = w === c.a ? a : w === c.b ? b : null; this.win = win ? win.id : null;
      if (!win) this.msg = 'Empate! Ninguém paga'; else { const l = win === a ? b : a, v = Math.min(c.bet, l.m); l.m -= v; win.m += v; this.msg = `${win.name} ganhou ${v} € a ${l.name}`; this.broke(l); }
      const back = []; for (const id of [c.pa, c.pb]) { const x = id && this.by(id); if (!x || x.gone || !win || (id === c.pa) !== (win === a)) continue; if (!x.out) { x.m += this.min; this.msg += `. ${x.name} recebeu ${this.min} € pela ajuda`; } else if (!x.back) { x.back = true; x.out = false; x.m = this.min * 2; this.msg += `. ${x.name} ajudou a ganhar e volta ao jogo!`; } }
      for (const [id, s] of Object.entries(this.side)) { const x = this.by(id); if (!x || !win) continue; const ok = s.on === win.id; if (x.out) { if (ok && !x.back && s.v === 0) { x.back = true; x.out = false; x.m = this.min * 2; back.push(x.name); } } else { x.m += ok ? s.v : -s.v; this.msg += `. Palpite de ${x.name}: ${ok ? '+' : '−'}${s.v} €`; this.broke(x); } }
      if (back.length) this.msg += `. ${back.join(' e ')} acertou no palpite e volta ao jogo!`; this.since++; this.set('result', 5.5);
    }
    gone(id) { if (!this.on) return; const x = this.by(id); if (!x) return; const c = this.cur; if (this.st === 'game' && c && (c.a === id || c.b === id)) this.result(c.a === id ? c.b : c.a); x.out = true; x.back = true; x.gone = true; x.m = 0; if (!this.p.some(q => !q.cpu && !q.out)) return this.finish(); if (this.st === 'ask' || this.st === 'reply' || this.st === 'spin' || this.st === 'size') { if (this.alive.length < 2 || this.p[this.turn] === x || (c && [c.a, c.b, c.pa, c.pb].includes(id))) { this.msg = `${x.name} saiu`; this.set('result', 3); } } else this.push(); }
    quit(id) { const c = this.cur; if (this.on && this.st === 'game' && c && (c.a === id || c.b === id)) this.result(c.a === id ? c.b : c.a); }
    extra() {
      if (this.house && this.since >= 4 && this.alive.length >= 2) { this.since = 0; const f = this.min; let pot = 0; this.alive.forEach(x => { const v = Math.min(f, x.m); x.m -= v; pot += v; x.paid = true; }); this.pot = pot; this.msg = `Bingo do barman! Todos pagam ${f} €. Quem fizer a primeira linha leva ${pot} €`; this.cur = null; this.set('prebingo', 4.5); return; }
      if (this.house && Math.random() < 0.38) { const e = pick(ACASOS), v = Math.round(e.v * Math.max(1, this.min / 2)) || e.v, L = this.alive; if (e.all) { L.forEach(x => x.m += Math.abs(v)); this.msg = `${e.x()}: ${Math.abs(v)} € para cada um`; } else { const x = pick(v < 0 ? L.filter(q => q.m > -v) : L); if (x) { x.m += v; this.msg = `${e.x(x.name)}: ${v > 0 ? '+' : '−'}${Math.abs(v)} €`; } else return this.advance(); } this.cur = null; this.set('event', 4.2); return; }
      this.advance();
    }
    bingo(id) { if (!this.on || this.st !== 'bingo') return; const x = this.by(id), b = x && x.out; if (x) { x.m += this.pot; if (b) x.out = false; } this.msg = x ? `${x.name} fez linha e levou ${this.pot} €${b ? '. Está de volta!' : ''}` : 'Ninguém fez linha'; this.p.forEach(q => { if (q.m <= 0 && !q.out) { q.out = true; this.msg += `. ${q.name} ficou sem dinheiro!`; } }); this.pot = 0; this.set('result', 5); }
    finish(cut) { const s = [...this.p].sort((a, b) => b.m - a.m); this.win = s[0].id; this.msg = typeof cut === 'string' ? cut : cut ? 'A noite acabou mais cedo' : `${s[0].name} limpou toda a gente!`; this.cur = null; this.set('end', 999); this.on = false; this.go.end?.(); }
    tick(dt) {
      if (!this.on) return; const was = Math.ceil(this.t); this.t -= dt; if (this.betT > 0) this.betT -= dt; if (this.st === 'reply' || this.st === 'spin') this.betT = 20;
      const a = this.p[this.turn]; if (this.st === 'ask' && a.cpu && this.t < 47.5) { const b = pick(this.alive.filter(x => x !== a)); this.challenge(a, b, pick(this.keys), this.min + (Math.random() * this.min * 2 | 0)); return; }
      if (this.st === 'reply' && this.by(this.cur.b).cpu && this.t < 28) { const b = this.by(this.cur.b); this.act(b.id, { k: this.cur.bet > b.m / 2 && this.cur.bet > this.min && Math.random() < 0.3 ? 'nao' : 'sim' }); return; }
      if (this.t <= 0) { if (this.st === 'ask') this.challenge(a, pick(this.alive.filter(x => x !== a)), pick(this.keys), this.min); else if (this.st === 'spin') this.size(); else if (this.st === 'size') this.sized(false); else if (this.st === 'reply') this.play(); else if (this.st === 'result') this.alive.length < 2 ? this.finish() : this.extra(); else if (this.st === 'event') this.alive.length < 2 ? this.finish() : this.advance(); else if (this.st === 'prebingo') { this.set('bingo', 0); this.go.bingo(this.p.filter(x => !x.gone)); } return; }
      if (['ask', 'reply', 'size'].includes(this.st) && Math.ceil(this.t) !== was && this.t < 11) this.push();
    }
  }
  return { Motor, GAMES };
})();
if (typeof module !== 'undefined') module.exports = Noite;
