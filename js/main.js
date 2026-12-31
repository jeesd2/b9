// Câmara, entrada, menus, som e ligação dos três jogos à sala.
{
  const T = THREE, B = Bar, $ = s => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const cv = $('#c'), rn = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); rn.shadowMap.enabled = true; rn.shadowMap.type = T.PCFSoftShadowMap; rn.outputEncoding = T.sRGBEncoding; rn.toneMapping = T.ACESFilmicToneMapping; rn.toneMappingExposure = 1.02; B.envFor(rn);
  let pr = Math.min(devicePixelRatio || 1, 2); const cam = new T.PerspectiveCamera(55, 1, 0.04, 40), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let VW = 1, VH = 1; const size = () => { VW = innerWidth; VH = innerHeight; rn.setPixelRatio(pr); rn.setSize(VW, VH, false); cam.aspect = VW / VH; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('bola9-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('bola9-' + k, JSON.stringify(v)); } catch { } } };
  // Som sintetizado
  let ac = null, nb, muted = store.get('mudo', false);
  const wake = () => { if (!ac) try { ac = new (window.AudioContext || webkitAudioContext)(); nb = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch { } if (ac && ac.state === 'suspended') ac.resume(); };
  addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
  const snd = (f, dur, vol, type) => { if (!ac || muted || vol < 0.01) return; const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(Math.min(vol, 0.6), t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); g.connect(ac.destination); let s; if (type === 'n') { s = ac.createBufferSource(); s.buffer = nb; const q = ac.createBiquadFilter(); q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 1.2; s.connect(q); q.connect(g); } else { s = ac.createOscillator(); s.type = type || 'sine'; s.frequency.value = f; s.connect(g); } s.start(t); s.stop(t + dur); };
  const tune = (...n) => n.forEach((f, i) => setTimeout(() => snd(f, 0.28, 0.2, 'triangle'), i * 110));
  // Câmara: destino suave
  const want = { p: new T.Vector3(), q: new T.Quaternion() }, mx = new T.Matrix4(), v3 = (x, y, z) => new T.Vector3(x, y, z), UP = v3(0, 1, 0); let snap = true, rate = 5;
  const look = (p, t, up = UP) => { want.p.copy(p); mx.lookAt(p, t, up); want.q.setFromRotationMatrix(mx); };
  let fov = 55; B.scene.add(cam); cam.add(B.dartHand);
  const fit = (w, h) => { const t = Math.tan(fov * Math.PI / 360); return Math.max(h / 2 / t, w / 2 / (t * cam.aspect)); };
  const portrait = () => VH > VW;
  // Interface
  const hud = $('#hud'), toastE = $('#toast'), sheet = $('#sheet'); let toastT = 0;
  const toast = (m, ms = 2000) => { toastE.textContent = m; toastE.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastE.classList.remove('on'), ms); };
  const names = vs => vs === '2' ? ['Jogador 1', 'Jogador 2'] : ['Tu', 'CPU'];
  const score = (a, turn) => { const s = $('#score'); s.replaceChildren(...a.map((p, i) => { const d = el('div', 'pl' + (i === turn ? ' on' : '')); d.append(el('b', '', p.v), el('span', '', p.n), el('small', '', p.s || '')); return d; })); s.hidden = !a.length; };
  const saved = store.get('opcoes', {});
  function menu(id, title, text, groups, go) {
    const o = saved[id] = saved[id] || {}, f = $('#sheetIn'); f.replaceChildren(el('h2', '', title), el('p', '', text));
    for (const g of groups) { if (!g.o.some(q => q[0] === o[g.k])) o[g.k] = g.d; const fs = el('div', 'grp'); fs.setAttribute('role', 'group'); fs.setAttribute('aria-label', g.t); fs.append(el('span', 'lab', g.t)); const r = el('div', 'opts'); for (const [v, t] of g.o) { const b = el('button', '', t); b.type = 'button'; b.setAttribute('aria-pressed', o[g.k] === v); b.onclick = () => { o[g.k] = v; for (const c of r.children) c.setAttribute('aria-pressed', c === b); store.set('opcoes', saved); }; r.append(b); } fs.append(r); f.append(fs); }
    const s = el('button', 'go', 'Jogar'); s.id = 'play'; s.onclick = () => { if (id !== 'fish' && id !== 'uno') sheet.hidden = true; go(o); }; f.append(s); sheet.hidden = false;
  }
  function finish(who, sub, again, title) { const f = $('#sheetIn'); f.replaceChildren(el('h2', '', title || (who === 'CPU' ? 'Ganhou a CPU' : who === 'Tu' ? 'Ganhaste!' : who + ' ganhou!')), el('p', '', sub)); const a = el('button', 'go', 'Desforra'); a.id = 'again'; a.onclick = () => { sheet.hidden = true; again(); }; const b = el('button', 'alt', 'Voltar à sala'); b.onclick = () => enter('bar'); f.append(a, b); sheet.hidden = false; who === 'CPU' ? tune(392, 330, 262) : tune(523, 659, 784, 1047); }
  const oppo = { k: 'vs', t: 'Adversário', d: '0', o: [['2', '2 jogadores'], ['0', 'CPU fácil'], ['1', 'CPU média'], ['2c', 'CPU difícil']] }, lvl = o => o.vs === '2c' ? 2 : +o.vs;
  const modes = {}; let mode = null, now = 0;
  function enter(id, arg) { peek = false; if (mode && modes[mode].leave) modes[mode].leave(); mode = id; fov = 55; sheet.hidden = true; sheet.dataset.k = ''; toastE.classList.remove('on'); hud.dataset.m = id; score([]); rate = 4; modes[id].enter(arg); }
  // Entrada: um só sítio para dedos e rato
  const ptr = new Map(); const P = e => ({ x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', id: e.pointerId, ts: e.timeStamp });
  cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId); } catch { } const p = P(e); Object.assign(p, { x0: p.x, y0: p.y, t0: now, lx: p.x, ly: p.y }); ptr.set(e.pointerId, p); modes[mode].down?.(p); });
  cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const q = P(e); p.ts = q.ts; p.dx = q.x - p.x; p.dy = q.y - p.y; p.x = q.x; p.y = q.y; modes[mode].move?.(p); });
  const up = e => { const p = ptr.get(e.pointerId); if (!p) return; p.ts = e.timeStamp; ptr.delete(e.pointerId); p.tap = Math.hypot(p.x - p.x0, p.y - p.y0) < 10 && now - p.t0 < 0.35; p.cancel = e.type === 'pointercancel'; modes[mode].up?.(p); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const rc = new T.Raycaster(), nd = new T.Vector2(), aimRay = (x, y) => { nd.set(x / VW * 2 - 1, 1 - y / VH * 2); rc.setFromCamera(nd, cam); return rc; };
  const keys = {}; addEventListener('keydown', e => { if (e.target.closest?.('button,input')) return; keys[e.code] = true; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (e.code === 'Escape' && mode !== 'bar') enter('bar'); if (!e.repeat) modes[mode].key?.(e.code); }); addEventListener('keyup', e => { keys[e.code] = false; modes[mode].keyup?.(e.code); }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  // ---------- Sala ----------
  modes.bar = (() => {
    const pos = v3(0.9, 1.62, 5.2); let yaw = -0.31, pitch = -0.09, jx = 0, jy = 0, vx = 0, vz = 0, bob = 0, foot = 0; const st = $('#stick'), nub = $('#stick i');
    const js = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 42, y = (e.clientY - r.top - r.height / 2) / 42; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } jx = x; jy = y; nub.style.transform = `translate(${x * 34}px,${y * 34}px)`; }, off = () => { jx = jy = 0; nub.style.transform = ''; };
    st.addEventListener('pointerdown', e => { st.setPointerCapture(e.pointerId); js(e); }); st.addEventListener('pointermove', e => st.hasPointerCapture(e.pointerId) && js(e)); st.addEventListener('pointerup', off); st.addEventListener('pointercancel', off);
    const ok = (x, z) => Math.abs(x) < B.RX - 0.35 && Math.abs(z) < B.RZ - 0.35 && !B.solid.some(s => x > s[0] - 0.25 && x < s[1] + 0.25 && z > s[2] - 0.25 && z < s[3] + 0.25);
    return {
      where: () => ({ x: pos.x, z: pos.z, y: yaw, h: pitch }), spread() { const q = [[-0.7, 5.3], [1.9, 5.2], [-1.3, 4.6], [0.3, 4.2], [-2.9, 5.2], [-3.3, 2.2], [1.2, 3.6]].filter(a => ok(...a)); const a = q[Math.random() * q.length | 0]; if (a) [pos.x, pos.z] = a; }, enter() { }, leave: off, move(p) { yaw += p.dx * 0.0045; pitch = Math.max(-0.9, Math.min(0.7, pitch + p.dy * 0.0035)); rate = 14; },
      up(p) { if (!p.tap) return; const h = aimRay(p.x, p.y).intersectObjects(B.zones)[0]; if (h && h.object.userData.id) enter(h.object.userData.id, h.object.userData.arg); },
      tick(dt) {
        const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), ky = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0), x = jx + kx, y = jy + ky;
        const mg = Math.min(1, Math.hypot(x, y)) / (Math.hypot(x, y) || 1) * 2.1, tx = (Math.cos(yaw) * x + Math.sin(yaw) * y) * mg, tz = (-Math.sin(yaw) * x + Math.cos(yaw) * y) * mg, k = 1 - Math.exp(-dt * (x || y ? 8 : 11)); vx += (tx - vx) * k; vz += (tz - vz) * k; const sp = Math.hypot(vx, vz);
        if (sp > 0.02) { rate = 16; const nx = pos.x + vx * dt, nz = pos.z + vz * dt; if (ok(nx, pos.z)) pos.x = nx; else vx = 0; if (ok(pos.x, nz)) pos.z = nz; else vz = 0; } else vx = vz = 0; bob += sp * dt * 4.2; if (sp > 0.6 && (bob / Math.PI | 0) !== foot) { foot = bob / Math.PI | 0; snd(130 + Math.random() * 40, 0.07, 0.05, 'n'); }
        fov = portrait() ? 70 : 56; want.p.copy(pos); if (!calm) want.p.y += Math.abs(Math.sin(bob)) * 0.022 * Math.min(1, Math.hypot(vx, vz) / 1.6); want.q.setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ'));
      }
    };
  })();

  // Adversário: na sala aparecem os nomes dos amigos; escolher um manda-lhe um convite
  const lob = {}, GN = { pool: 'ao snooker', darts: 'às setas', foos: 'aos matraquilhos' }, friends = () => net.on ? net.roster.filter(p => p.id !== net.uid) : [];
  const versus = (id, title, text, groups, start) => {
    const L = lob[id] = { start }; let first = true; L.show = () => {
      const fr = friends(), o = saved[id] = saved[id] || {}; if (fr.length && (first || !fr.some(p => 'u:' + p.id === o.vs))) if (first || String(o.vs).startsWith('u:')) o.vs = 'u:' + fr[0].id; first = false; L.wait = null;
      menu(id, title, net.on ? fr.length ? 'Escolhe o nome do teu amigo e carrega em Jogar. Ele recebe um convite.' : 'Ainda estás sozinho na sala. ' + text : text, [...groups, { ...oppo, o: [...fr.map(p => ['u:' + p.id, p.name]), ...oppo.o] }], x => {
        if (!String(x.vs).startsWith('u:')) { L.off = true; start({ ...x }, null); return; }
        const p = friends().find(q => 'u:' + q.id === x.vs); if (!p) { L.show(); return; } L.wait = p.id; const f = $('#sheetIn'), c = el('button', 'alt', 'Cancelar'); c.onclick = () => { net.send({ t: 'dleave', g: id }); L.show(); }; f.replaceChildren(el('h2', '', 'Convite enviado'), el('p', '', `À espera que ${p.name} aceite…`), c); sheet.hidden = false; net.send({ t: 'dinv', g: id, to: p.id, o: { ...x, vs: 'a' } });
      });
    }; L.show();
  };
  const invE = $('#inv'); let invK = null; const invOff = () => { invE.hidden = true; invK = null; };
  const onDuel = m => {
    const L = lob[m.g], here = mode === m.g && L;
    if (m.t === 'dinv') {
      if (invK || (lob[mode] && lob[mode].on)) { net.send({ t: 'dno', g: m.g, to: m.from, busy: 1 }); return; } invK = m; const a = el('button', 'go', 'Aceitar'), b = el('button', 'alt', 'Agora não'), mo = m.g === 'pool' ? m.o?.mode === '8' ? ' (Bola 8)' : ' (Bola 9)' : m.g === 'darts' ? ` (${m.o?.start === '501' ? 501 : 301})` : ''; a.id = 'aceitar'; a.onclick = () => { net.send({ t: 'dyes', g: m.g, to: m.from }); invOff(); }; b.onclick = () => { net.send({ t: 'dno', g: m.g, to: m.from }); invOff(); }; invE.firstElementChild.replaceChildren(el('h2', '', m.name + ' desafia-te!'), el('p', '', `Vamos jogar ${GN[m.g]}${mo}?`), a, b); invE.hidden = false; tune(659, 880, 659, 880);
    } else if (m.t === 'dcan') { if (invK && invK.from === m.from) { invOff(); toast('O convite foi cancelado', 1800); } }
    else if (m.t === 'dno') { toast(m.x, 3200); if (here && L.wait) L.show(); }
    else if (m.t === 'dgo') { invOff(); if (!here || L.off) enter(m.g); const Q = lob[m.g]; Q.on = true; Q.off = false; Q.wait = null; sheet.hidden = true; const D = { me: m.me, names: m.names, q: [], send: z => net.send({ t: 'd', g: m.g, m: z }) }; Q.start({ ...m.o, vs: 'a' }, D); }
    else if (m.t === 'd') { if (here && L.on) modes[m.g].duel(m.m); } else if (m.t === 'dbye') { if (!here) return; toast(m.name + ' saiu do jogo', 2600); L.on = false; L.off = true; const g = m.g; setTimeout(() => { if (mode === g && lob[g] === L && !L.on) enter(g); }, 900); }
  };
  const duelOut = id => { if (net.on) net.send({ t: 'dleave', g: id }); lob[id] = null; }, who = (o, D) => D ? D.names.map((n, i) => i === D.me ? 'Tu' : n) : names(o.vs);

  // ---------- Snooker ----------
  modes.pool = (() => {
    let G, o, nm, D = null, R = null, aimT = 0, aimK = '', st = 'menu', ang = 0, pit = 0.42, pow = 0, spin = { f: 0, s: 0 }, ev, ok, acc = 0, top = false, cpu, tm = 0, sink = [], tally = [0, 0];
    const bar = $('#power'), fill = $('#power i'), dotE = $('#spin i'), topB = $('#topv'), human = () => D ? G.turn === D.me : o.vs === '2' || G.turn === 0;
    const setPow = p => { pow = Math.max(0, Math.min(1, p)); fill.style.height = pow * 100 + '%'; }, setSpin = (s, f) => { const m = Math.max(1, Math.hypot(s, f)); spin = { s: s / m, f: f / m }; dotE.style.transform = `translate(${spin.s * 17}px,${-spin.f * 17}px)`; };
    const sync = () => { G.balls.forEach(b => { const m = B.balls[b.n]; if (!b.out) { m.visible = true; m.position.set(b.x, Pool.R, b.z); } }); };
    const show = () => { const sub = i => { if (G.mode === 9) return i === G.turn ? 'joga a ' + Pool.legal(G)[0] : ''; const g = G.groups[i]; if (!g) return G.brk ? '' : 'mesa aberta'; const l = Pool.left(G, g); return l ? `${g}, faltam ${l}` : 'falta a 8'; }; score([0, 1].map(i => ({ v: tally[i], n: nm[i], s: sub(i) })), G.turn); };
    const state = s => { st = s; tm = 0; hud.dataset.s = human() || s === 'run' ? s : 'cpu'; rate = 4; };
    function begin() { if (D && D.me) { D.send({ k: 'again' }); st = 'wait'; hud.dataset.s = 'cpu'; toast('À espera de ' + nm[0], 2000); return; } const g = Pool.newGame(+o.mode); if (D) D.send({ k: 'new', G: g }); setup(g); }
    function setup(g) { G = g; sheet.hidden = true; R = null; if (D) { D.q = []; D.end = null; } B.balls.forEach(m => { m.visible = false; m.scale.setScalar(1); }); sink = []; sync(); ang = 0; setPow(0); setSpin(0, 0); show(); turn(); if (human()) toast('Puxa a barra da força para baixo e larga', 3500); }
    function turn() { setSpin(0, 0); setPow(0); show(); if (human()) { if (G.hand) { state('place'); toast('Arrasta a branca para onde quiseres', 2600); } else { state('aim'); if (!G.brk) face(); } } else state('cpu'); }
    function face() { const c = G.balls[0], l = Pool.legal(G); let b = null, d = 9; for (const q of G.balls) if (!q.out && l.includes(q.n)) { const k = Math.hypot(q.x - c.x, q.z - c.z); if (k < d) { d = k; b = q; } } if (b) ang = Math.atan2(b.z - c.z, b.x - c.x); }
    function fire(p, s) { if (D && human()) D.send({ k: 'fire', ang, p, s: { f: s.f, s: s.s }, b: G.balls.map(b => [b.x, b.z, b.out]) }); ok = Pool.legal(G); ev = Pool.shoot(G.balls, ang, p, s); G.hand = false; acc = 0; snd(900, 0.06, 0.15 + p * 0.4, 'n'); state('run'); setPow(0); }
    function done() {
      const w = G.turn; let r; if (D && w !== D.me) { if (!D.end) return; const e = D.end; D.end = null; G = e.G; r = e.r; cpu = null; } else { r = Pool.settle(G, ev, ok); if (D) D.send({ k: 'end', G, r }); } G.balls.forEach(b => { if (b.out) B.balls[b.n].visible = false; }); sync(); B.balls[0].scale.setScalar(1);
      if (G.winner !== null) { tally[G.winner]++; show(); st = 'over'; hud.dataset.s = 'over'; setTimeout(() => mode === 'pool' && st === 'over' && finish(nm[G.winner], r.msg.replace(/[.!]$/, '') + '. Partidas: ' + tally.join(' a '), begin), 900); return; }
      if (r.foul) { snd(180, 0.3, 0.25, 'triangle'); toast('Falta: ' + r.msg.toLowerCase(), 2400); } else if (r.msg) toast(r.msg); else if (w !== G.turn) toast(nm[G.turn] === 'Tu' ? 'É a tua vez' : 'Vez: ' + nm[G.turn], 1300);
      turn(); if (st === 'place' && r.foul) toast('Falta: ' + r.msg.toLowerCase() + '. Coloca a branca', 1900);
    }
    const plane = new T.Plane(UP, -(B.at.pool.y + Pool.R)), hitP = v3(0, 0, 0), onTable = p => aimRay(p.x, p.y).ray.intersectPlane(plane, hitP) && hitP.sub(B.at.pool);
    const drag = e => { const r = bar.getBoundingClientRect(); setPow((e.clientY - r.top - 14) / (r.height - 28)); }; let pd = false;
    bar.addEventListener('pointerdown', e => { if (st !== 'aim') return; pd = true; bar.setPointerCapture(e.pointerId); drag(e); }); bar.addEventListener('pointermove', e => pd && drag(e)); bar.addEventListener('pointerup', () => { if (!pd) return; pd = false; if (pow > 0.06 && st === 'aim') fire(pow, spin); else setPow(0); }); bar.addEventListener('pointercancel', () => { pd = false; setPow(0); });
    const sp = $('#spin'), sd = e => { const r = sp.getBoundingClientRect(); setSpin((e.clientX - r.left - r.width / 2) / 20, -(e.clientY - r.top - r.height / 2) / 20); }; sp.addEventListener('pointerdown', e => { sp.setPointerCapture(e.pointerId); sd(e); }); sp.addEventListener('pointermove', e => sp.hasPointerCapture(e.pointerId) && sd(e)); sp.addEventListener('dblclick', () => setSpin(0, 0));
    topB.onclick = () => { top = !top; topB.setAttribute('aria-pressed', top); rate = 5; }; const nudge = (b, d) => { let t; const s = () => { ang += d; }; b.onpointerdown = () => { s(); t = setInterval(s, 45); }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => clearInterval(t); b.onclick = e => { if (!e.detail) s(); }; }; nudge($('#fl'), -0.003); nudge($('#fr'), 0.003);
    $('#placed').onclick = () => { G.hand = false; state('aim'); face(); };
    const topCam = tilt => { const p = portrait(), d = p ? fit(1.62, 3.5) : fit(3.3, 1.95), c = B.at.pool; if (p) look(v3(c.x - d * tilt, c.y + d, c.z), c, v3(1, 0, 0)); else look(v3(c.x, c.y + d, c.z + d * tilt), c, v3(0, 0, -1)); };
    const hide = () => { B.cue.visible = B.guide.a.visible = B.guide.b.visible = B.guide.c.visible = B.guide.ghost.visible = false; };
    const q = new T.Quaternion(), ax = v3(0, 0, 0);
    return {
      enter(t) { D = null; st = 'menu'; hud.dataset.s = 'menu'; tally = [0, 0]; hide(); if (t !== undefined) { (saved.pool = saved.pool || {}).table = String(t); B.setTable(t); } else B.setTable(+(saved.pool?.table || 0)); versus('pool', 'Snooker', 'Arrasta para apontar. Puxa a barra da força e larga para dar a tacada.', [{ k: 'table', t: 'Mesa', d: '0', o: [['0', 'Azul'], ['1', 'Verde']] }, { k: 'mode', t: 'Jogo', d: '9', o: [['9', 'Bola 9'], ['8', 'Bola 8']] }], (x, d) => { o = x; D = d; B.setTable(+o.table); nm = who(o, D); if (D && D.me) { st = 'wait'; hud.dataset.s = 'cpu'; } else begin(); }); },
      idle: () => !!G && !!o && ((st === 'cpu' || st === 'run') && !human()),
      duel(m) { if (m.k === 'new') { if (D.me) setup(m.G); } else if (m.k === 'again') { if (!D.me && st === 'over') begin(); } else if (m.k === 'aim') R = m; else if (m.k === 'fire') D.q.push(m); else if (m.k === 'end') { D.end = m; D.endAt = performance.now(); } },
      leave() { hide(); st = 'menu'; B.lamps.visible = true; duelOut('pool'); }, down(p) { this.move(p); },
      move(p) { if (st === 'place') { const h = onTable(p), c = G.balls[0]; if (!h) return; const x = Math.max(-Pool.L / 2 + 0.03, Math.min(Pool.L / 2 - 0.03, h.x)), z = Math.max(-Pool.W / 2 + 0.03, Math.min(Pool.W / 2 - 0.03, h.z)); if (Pool.free(G, x, z, 0)) { c.x = x; c.z = z; sync(); } } else if (st === 'aim') { if (top) { const h = onTable(p), c = G.balls[0]; if (h && Math.hypot(h.x - c.x, h.z - c.z) > 0.06) ang = Math.atan2(h.z - c.z, h.x - c.x); } else if (p.dx !== undefined) { ang += p.dx * 0.0032; pit = Math.max(0.12, Math.min(1.1, pit + p.dy * 0.003)); rate = 16; } } },
      keyup(k) { if (k === 'Space' && st === 'aim' && pow > 0.06) fire(pow, spin); },
      tick(dt) {
        tm += dt; hide(); if (st === 'menu' || st === 'over' || st === 'wait') { topCam(0.55); B.lamps.visible = false; return; }
        const c = G.balls[0]; B.lamps.visible = st === 'aim' && !top;
        if (st === 'aim') { if (keys.ArrowLeft) ang -= dt * 0.35; if (keys.ArrowRight) ang += dt * 0.35; if (keys.Space) setPow(pow + dt * 0.7); }
        if (st === 'cpu') {
          topCam(0.12); if (D) { if (R) { let d = (R.a - ang) % 6.2832; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; const k = Math.min(1, dt * 12); ang += d * k; pow += (R.p - pow) * k; if (G.hand) { c.x += (R.x - c.x) * k; c.z += (R.z - c.z) * k; sync(); } } const f = D.q.shift(); if (f) { G.balls.forEach((b, i) => { [b.x, b.z, b.out] = f.b[i]; }); sync(); ang = f.ang; R = null; fire(f.p, f.s); return; } }
          if (!D && !cpu && tm > 0.5) { cpu = Pool.think(G, lvl(o)); sync(); cpu.from = ang; let d = (cpu.ang - ang) % 6.2832; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; cpu.d = d; tm = 0.5; }
          if (cpu) { const k = Math.min(1, (tm - 0.5) / 0.8); ang = cpu.from + cpu.d * k * k * (3 - 2 * k); pow = Math.max(0, Math.min(1, (tm - 1.4) / 0.45)) * cpu.pow; if (tm > 2) { const s = cpu; cpu = null; ang = s.ang; fire(s.pow, s); return; } }
        } else if (st === 'place') topCam(0);
        else if (st === 'aim') { if (top) topCam(0); else { const dx = Math.cos(ang), dz = Math.sin(ang), r = portrait() ? 1.15 : 0.95, w = B.at.pool, h = Math.sin(pit) * r, b = Math.cos(pit) * r; look(v3(w.x + c.x - dx * b, w.y + 0.06 + h, w.z + c.z - dz * b), v3(w.x + c.x + dx * 0.45, w.y, w.z + c.z + dz * 0.45)); } }
        if (D && human() && (st === 'aim' || st === 'place')) { aimT += dt; const k = [ang.toFixed(4), pow.toFixed(2), c.x.toFixed(3), c.z.toFixed(3)].join(); if (aimT > 0.08 && k !== aimK) { aimT = 0; aimK = k; D.send({ k: 'aim', a: ang, p: pow, x: c.x, z: c.z }); } }
        if (st === 'aim' || (st === 'cpu' && (cpu || D))) {
          const dx = Math.cos(ang), dz = Math.sin(ang), back = 0.045 + pow * 0.24; B.cue.visible = true; B.cue.position.set(c.x - dx * back, Pool.R + 0.006, c.z - dz * back); B.cue.rotation.set(0, -ang, -0.09);
          const h = Pool.ray(G.balls, ang), g = B.guide; B.setLine(g.a, c.x, c.z, h.x, h.z); g.ghost.visible = true; g.ghost.position.set(h.x, Pool.R, h.z);
          if (h.hit) { let nx = h.hit.x - h.x, nz = h.hit.z - h.z; const m = Math.hypot(nx, nz); nx /= m; nz /= m; B.setLine(g.b, h.hit.x, h.hit.z, h.hit.x + nx * 0.3, h.hit.z + nz * 0.3); const cr = dx * -nz + dz * nx, tx = -nz * cr, tz = nx * cr; B.setLine(g.c, h.x, h.z, h.x + tx * 0.2, h.z + tz * 0.2); g.ghost.material.color.set(Pool.legal(G).includes(h.hit.n) ? 0xffffff : 0xff4444); } else g.ghost.material.color.set(0xffffff);
        }
        if (st === 'run') {
          topCam(0.12); acc += dt; let mv = true; const n0 = ev.potted.length; ev.hit = ev.rail = 0; const old = G.balls.map(b => [b.x, b.z]);
          while (acc > 0 && mv) { mv = Pool.step(G.balls, 1 / 480, ev); acc -= 1 / 480; }
          if (ev.hit > 0.03) snd(2300, 0.05, ev.hit * 0.22, 'n'), snd(1500, 0.03, ev.hit * 0.08); if (ev.rail > 0.1) snd(220, 0.1, ev.rail * 0.13, 'n');
          G.balls.forEach((b, i) => { const x = b.x - old[i][0], z = b.z - old[i][1], d = Math.hypot(x, z); if (d > 1e-6) { ax.set(z / d, 0, -x / d); B.balls[b.n].quaternion.premultiply(q.setFromAxisAngle(ax, d / Pool.R)); } });
          for (const n of ev.potted.slice(n0)) { const b = G.balls.find(z => z.n === n); sink.push({ m: B.balls[n], p: b.pk, t: 0 }); snd(140, 0.25, 0.5, 'n'); snd(95, 0.3, 0.25); }
          sync(); if ((!mv && !sink.length && tm > 0.3) || (D && D.end && performance.now() - D.endAt > 6000)) done();
        }
        sink = sink.filter(s => { s.t += dt * 4; s.m.position.x += (s.p.x - s.m.position.x) * 0.3; s.m.position.z += (s.p.z - s.m.position.z) * 0.3; s.m.position.y = Pool.R - s.t * 0.09; if (s.t >= 1) { s.m.visible = false; return false; } return true; });
      }
    };
  })();

  // ---------- Setas: em pé na linha, atira-se com um gesto para cima ----------
  modes.darts = (() => {
    const DIST = 2.37, EYE = v3(-0.03, -0.04, DIST + 0.02), S = v3(0.17, -0.13, DIST - 0.42), TF = 0.3, GR = 9.8;
    let G, o, nm, D = null, st = 'menu', aim = { x: 0, y: 0 }, hold = null, hist = [], tm = 0, fly = null, zoom = 0, pull = 0, thr = 1, gauge = 0; const human = () => D ? G.turn === D.me : o.vs === '2' || G.turn === 0, sway = { x: 0, y: 0 }, ge = $('#gauge i');
    const show = () => { score([0, 1].map(i => ({ v: G.score[i], n: nm[i], s: i === G.turn ? `seta ${Math.min(3, G.n + 1)} de 3` : '' })), G.turn); B.lcdSet(G.score[0], G.score[1], G.turn); };
    const wipe = () => B.darts.flat().forEach(d => d.visible = false);
    function begin() { if (D && D.me) { D.send({ k: 'again' }); st = 'wait'; toast('À espera de ' + nm[0], 2000); return; } if (D) D.send({ k: 'new' }); setup(); }
    function setup() { sheet.hidden = true; if (D) D.q = []; G = Darts.newGame(+o.start, o.dbl === '1'); wipe(); st = 'aim'; tm = 0; aim.x = aim.y = 0; hud.dataset.s = 'aim'; show(); toast('Arrasta para apontar. Sem levantar o dedo, faz um gesto rápido para cima e larga', 5200); }
    // Física: a seta sai da mão e cai com a gravidade; k é a força relativa à ideal
    function toss(ax, ay, k, dx, from) { const p = from || S, vz = -p.z / TF * k, t = p.z / -vz, vy = ((ay - p.y) + GR * TF * TF / 2) / TF * k, vx = (ax - p.x) / TF * k; const d = B.darts[G.turn][G.n]; d.visible = true; fly = { d, p: p.clone(), vx: vx + dx / t, vy, vz, T: t, t: 0 }; fly.x = p.x + fly.vx * t; fly.y = Math.max(-1.6, p.y + vy * t - GR * t * t / 2); if (D && human()) D.send({ k: 'throw', p: [p.x, p.y, p.z], vx: fly.vx, vy, vz, T: t, x: fly.x, y: fly.y }); st = 'fly'; thr = 0; snd(700, 0.14, 0.07, 'n'); }
    function land() {
      const h = Darts.hit(fly.x, fly.y), r = Darts.add(G, h); snd(h.m ? 320 : 160, 0.09, 0.5, 'n'); snd(110, 0.1, 0.3); if (h.m) snd(880 + h.v * 6, 0.12, 0.08, 'square'); show(); tm = 0; const tip = fly.tip || ''; fly = null; if (h.v >= 50) tune(784, 1047);
      let m = h.v ? `${h.t}${h.m > 1 && h.n !== 25 ? ', ' + h.v + ' pontos' : ''}` : 'Fora do alvo'; if (r === 'bust') m = 'Rebentou! Volta aos ' + G.score[G.turn]; else if (r === 'end') m = m.replace('!', '') + `. Total: ${G.sum}`; toast(m + tip, 1900);
      if (r === 'win') { st = 'over'; const w = nm[G.winner]; setTimeout(() => mode === 'darts' && st === 'over' && finish(w, `Fechou os ${G.start}.`, begin), 1500); } else st = r === 'next' ? 'aim' : 'swap';
    }
    return {
      enter() { D = null; G = null; st = 'menu'; hud.dataset.s = 'menu'; versus('darts', 'Setas', 'Estás na linha, a 2,37 m do alvo. Arrasta para apontar e atira com um gesto rápido para cima. A velocidade do gesto é a força da seta.', [{ k: 'start', t: 'Pontos', d: '301', o: [['301', '301'], ['501', '501']] }, { k: 'dbl', t: 'Fechar', d: '0', o: [['0', 'Com qualquer uma'], ['1', 'Com duplo']] }, { k: 'aid', t: 'Lançamento', d: '1', o: [['1', 'Com ajuda'], ['0', 'Realista']] }], (x, d) => { o = x; D = d; nm = who(o, D); if (D && D.me) st = 'wait'; else begin(); }); },
      idle: () => !!G && ['aim', 'fly', 'swap'].includes(st) && !human(),
      duel(m) { if (m.k === 'new') { if (D.me) setup(); } else if (m.k === 'again') { if (!D.me && st === 'over') begin(); } else if (m.k === 'throw') D.q.push(m); },
      leave() { duelOut('darts'); wipe(); B.cross.visible = B.dartHand.visible = B.rivalD.visible = false; st = 'menu'; hold = null; B.lcdSet('501', '501', -1); },
      down(p) { if (st === 'aim' && human() && !hold) { hold = p; hist = [{ t: p.ts, x: p.x, y: p.y, ax: aim.x, ay: aim.y }]; } },
      move(p) {
        if (hold !== p) return; const t = p.ts, l = hist[hist.length - 1], dt = Math.max(4, t - l.t) / 1000, vy = -(p.y - l.y) / VH / dt;
        if (vy < 0.75) { const k = 0.62 / VH * (portrait() ? 1 : 1.2); aim.x = Math.max(-0.32, Math.min(0.32, aim.x + p.dx * k)); aim.y = Math.max(-0.32, Math.min(0.32, aim.y - p.dy * k)); }
        hist.push({ t, x: p.x, y: p.y, ax: aim.x, ay: aim.y }); if (hist.length > 40) hist.shift();
      },
      up(p) {
        if (hold !== p) return; hold = null; if (st !== 'aim' || p.cancel) return;
        // Pico de velocidade do gesto nos últimos 220 ms
        const t = p.ts, h = hist.filter(q => t - q.t < 220); let v = 0, sx = 0; for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) { const d = (h[j].t - h[i].t) / 1000; if (d < 0.025 || d > 0.2) continue; const q = -(h[j].y - h[i].y) / VH / d; if (q > v) { v = q; sx = (h[j].x - h[i].x) / Math.max(1, h[i].y - h[j].y); } }
        if (v < 0.55) { if (p.tap) toast('Dá um gesto rápido para cima para atirar', 1800); return; }
        const f = hist.find(q => q.t >= h[0].t) || h[0], help = o.aid === '1' ? 0.42 : 1, e = Math.max(-0.6, Math.min(1, v / 1.9 - 1)), k = 1 + 0.17 * e * help * (o.aid === '1' ? Math.min(1, Math.abs(e) * 2.2) : 1); gauge = Math.max(0, Math.min(1, v / 3.8)); ge.style.bottom = gauge * 100 + '%';
        aim.x = f.ax; aim.y = f.ay; toss(aim.x + sway.x, aim.y + sway.y, k, Math.max(-0.2, Math.min(0.2, sx * 0.17 * help)) + (Math.random() - .5) * 0.012); fly.tip = e < -0.28 ? '. Mais força!' : e > 0.42 ? '. Com menos força' : '';
      },
      tick(dt) {
        tm += dt; const c = B.at.darts, me = st === 'menu' || st === 'wait' || !G || human(), close = st === 'swap' || st === 'over', pt = portrait(); thr = Math.min(1, thr + dt * 2.6);
        zoom += ((hold ? 1 : 0) - zoom) * Math.min(1, dt * 7); const amp = 0.0045 + (hold ? 0 : 0.004); sway.x = Math.sin(now * 1.7) * amp + Math.sin(now * 3.1) * amp * 0.4; sway.y = Math.cos(now * 2.2) * amp + Math.sin(now * 4.3) * amp * 0.3;
        if (close) { fov = 50; rate = 5; look(v3(c.x + 0.1, c.y + 0.02, c.z + Math.max(0.75, fit(0.5, 0.62))), v3(c.x, c.y, c.z)); }
        else if (me) { fov = (pt ? 50 : 40) - zoom * 9; rate = 9; const b = Math.sin(now * 1.3) * 0.004; look(v3(c.x + EYE.x, c.y + EYE.y + b, c.z + EYE.z), v3(c.x + aim.x * 0.75, c.y - (pt ? 0.1 : 0.05) + aim.y * 0.75, c.z)); }
        else { fov = pt ? 58 : 46; rate = 4; look(v3(c.x + (pt ? 0.75 : 1.15), c.y + 0.12, c.z + DIST + 1.35), v3(c.x + 0.05, c.y - 0.3, c.z + 0.6)); }
        B.rivalD.visible = !me && !close; B.cross.visible = me && st === 'aim'; B.cross.position.set(aim.x + sway.x, aim.y + sway.y, 0.004);
        // Mão: recua ao segurar, estica ao atirar
        const h = B.dartHand; h.visible = me && !close && st !== 'menu' && st !== 'wait'; if (h.visible) { pull += ((hold ? 1 : 0) - pull) * Math.min(1, dt * 9); const e = thr < 0.35 ? thr / 0.35 : 1 - (thr - 0.35) / 0.65, a = st === 'fly' || thr < 1 ? Math.max(0, e) : 0; h.position.set((pt ? 0.042 : 0.1) - a * (pt ? 0.02 : 0.05) + sway.x * 0.6, -0.125 + a * 0.08 - pull * 0.008 + sway.y * 0.6, -0.42 + pull * 0.07 - a * 0.24); h.rotation.set(0.12 - a * 0.75 + pull * 0.12, 0.12, 0); B.held.forEach((d, i) => d.visible = G && i === G.turn && st === 'aim' && thr > 0.8); }
        if (st === 'aim' && D && !human() && D.q.length) { const m = D.q.shift(), d = B.darts[G.turn][G.n]; d.visible = true; fly = { d, p: v3(...m.p), vx: m.vx, vy: m.vy, vz: m.vz, T: m.T, t: 0, x: m.x, y: m.y }; st = 'fly'; snd(700, 0.14, 0.07, 'n'); }
        if (st === 'aim' && !D && !human() && tm > 1.25) { const p = Darts.think(G, lvl(o)); toss(p.x, p.y, 1, 0, v3(0.2, -0.05, DIST - 0.15)); }
        if (st === 'fly') { fly.t += dt * 0.82; const t = Math.min(fly.T, fly.t), y = fly.p.y + fly.vy * t - GR * t * t / 2; fly.d.position.set(fly.p.x + fly.vx * t, Math.max(-1.6, y), Math.max(0, fly.p.z + fly.vz * t)); fly.d.rotation.set(-Math.atan2(fly.vy - GR * t, -fly.vz) * -1, Math.atan2(-fly.vx, -fly.vz), 0); if (fly.t >= fly.T) { fly.d.rotation.x = 0.1 + (Math.random() - .5) * 0.12; land(); } }
        if (st === 'swap' && tm > 2.1) { wipe(); Darts.next(G); st = 'aim'; tm = 0; aim.x = aim.y = 0; show(); toast(nm[G.turn] === 'Tu' ? 'É a tua vez' : 'Vez: ' + nm[G.turn], 1200); }
      }
    };
  })();

  // ---------- Matraquilhos: em pé ao lado da mesa, mãos nos varões ----------
  modes.foos = (() => {
    let G = null, o, nm, D = null, on = false, acc = 0, w = [0, 0], cx = 0, hx = [-0.2, 0.2], netT = 0, inK = ''; const two = () => o && o.vs === '2', side = p => two() && p.y0 < VH / 2 ? 1 : 0, mi = () => D ? D.me : 0;
    const show = () => score([0, 1].map(i => ({ v: G.score[i], n: nm[i], s: i ? 'brancos' : 'vermelhos' })), -1), kick = p => { if (on) { if (!two()) p = mi(); Foos.kick(G, p); if (D) D.send({ k: 'kick' }); snd(420, 0.06, 0.12, 'n'); } };
    function begin() { if (D && D.me) { D.send({ k: 'again' }); toast('À espera de ' + nm[0], 2000); return; } if (D) D.send({ k: 'new' }); setup(); }
    function setup() { sheet.hidden = true; G = Foos.newGame(); G.wait = 2.2; w = [0, 0]; acc = 0; on = true; hud.dataset.s = two() ? 'two' : 'play'; show(); toast(two() ? 'Cada um usa a sua metade: arrasta e toca para rematar' : 'Arrasta para cima e para baixo para empurrar os varões. Gesto rápido para a direita, ou toque, para rematar', 5000); }
    const goal = () => { show(); tune(523, 784, 1047); if (G.winner !== null) { on = false; const n = nm[G.winner]; setTimeout(() => mode === 'foos' && !on && finish(n, 'Resultado: ' + G.score.join(' a ') + '.', begin), 900); } else toast(`Golo! ${nm[G.last]}: ${G.score[G.last]}`, 1400); };
    $('#kick').addEventListener('pointerdown', () => kick(0));
    const draw = () => { G.rods.forEach((r, i) => { B.rods[i].position.z = r.z; B.rods[i].rotation.z = r.a; }); B.fball.position.set(G.ball.x, Foos.R, G.ball.z); B.fball.rotation.set(G.ball.z / Foos.R, 0, -G.ball.x / Foos.R); };
    return {
      enter() { on = false; D = null; G = null; hud.dataset.s = 'menu'; versus('foos', 'Matraquilhos', 'Estás ao lado da mesa e atacas para a direita. A dois no mesmo ecrã, a vista é de cima. Ganha quem marcar 5 golos.', [], (x, d) => { o = x; D = d; nm = who(o, D); if (D && D.me) toast('A começar…', 900); else begin(); }); },
      leave() { on = false; duelOut('foos'); B.hands.forEach(h => h.visible = false); B.rivalF.visible = false; }, key(k) { if (k === 'Space') kick(0); if (k === 'Enter' && two()) kick(1); },
      // O jogador 0 manda na bola; o 1 envia os seus varões, simula à frente e vai sendo corrigido
      duel(m) {
        if (m.k === 'new') { if (D.me) setup(); return; } if (m.k === 'again') { if (!D.me && !on) begin(); return; } if (!G) return; const cl = v => Math.max(-1, Math.min(1, +v || 0));
        if (m.k === 'in' && !D.me) w[1] = cl(m.w); else if (m.k === 'kick') { if (on) { Foos.kick(G, 1 - D.me); snd(420, 0.06, 0.1, 'n'); } }
        else if (m.k === 's' && D.me && on) { w[0] = cl(m.w); const b = G.ball, d = Math.hypot(m.b[0] - b.x, m.b[1] - b.z), k = d > 0.22 || m.g > 0 ? 1 : 0.3; b.x += (m.b[0] - b.x) * k; b.z += (m.b[1] - b.z) * k; b.vx += (m.b[2] - b.vx) * 0.7; b.vz += (m.b[3] - b.vz) * 0.7; G.wait = m.g; G.held = false; }
        else if (m.k === 'goal' && D.me) { G.score = m.sc; G.last = m.l; G.winner = m.win; goal(); }
      },
      move(p) { if (!on) return; const t = two(), s = t ? side(p) : mi(), d = t ? p.dx / (VW * (portrait() ? 0.26 : 0.1)) : p.dy / (VH * 0.085) * (s ? -1 : 1); w[s] = Math.max(-1, Math.min(1, w[s] + d)); const f = t ? p.dy * (s ? 1 : -1) : p.dx; p.f = Math.max(0, (p.f || 0) * 0.6 + f); if (p.f > 24 && now - (p.k ?? -1) > 0.35) { p.k = now; p.f = 0; kick(s); } },
      up(p) { if (p.tap) kick(side(p)); },
      tick(dt) {
        const c = B.at.foos, t2 = two(), pt = portrait(), me = mi(), g = me ? -1 : 1; B.rivalF.visible = !t2 && mode === 'foos'; B.rivalF.position.z = c.z - 0.92 * g; B.rivalF.rotation.y = me ? Math.PI : 0;
        const pr2 = !G ? [0, 1] : me ? (G.ball.x > 0.27 ? [7, 6] : G.ball.x > -0.1 ? [6, 4] : [4, 2]) : G.ball.x < -0.27 ? [0, 1] : G.ball.x < 0.1 ? [1, 3] : [3, 5];
        if (t2) { fov = 55; look(v3(c.x, c.y + fit(1.2, 1.75), c.z), c, v3(1, 0, 0)); } else { fov = pt ? 72 : 52; rate = 7; const bx = G && on ? G.ball.x * 0.5 + (G.rods[pr2[0]].x + G.rods[pr2[1]].x) * 0.25 : 0; cx += (bx - cx) * Math.min(1, dt * 4.5); const m = pt ? 1 : 0.35; look(v3(c.x + cx * m * 0.85, c.y + (pt ? 0.8 : 0.78), c.z + (pt ? 0.8 : 0.95) * g), v3(c.x + cx * m, c.y - 0.05, c.z + (pt ? 0.12 : 0.02) * g)); }
        B.hands.forEach(h => h.visible = !t2 && on); if (!G || !on) return;
        const kd = t2 ? (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0) : ((keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0)) * g; if (kd) w[me] = Math.max(-1, Math.min(1, w[me] + kd * dt * 3.5));
        acc += dt; G.ev = {}; while (acc > 0 && on) { acc -= 1 / 480; if (D && me && (G.held || (Math.abs(G.ball.x) > Foos.L / 2 - Foos.R * 0.6 && Math.abs(G.ball.z) < Foos.GOAL))) { G.held = true; const b = { ...G.ball }; G.ball.x = 0; G.wait = 1; Foos.step(G, 1 / 480, w, 0); G.ball = b; continue; } Foos.step(G, 1 / 480, [w[0], t2 || D ? w[1] : null], lvl(o)); if (G.ev.goal) { if (D) D.send({ k: 'goal', sc: G.score, l: G.last, win: G.winner }); goal(); break; } }
        if (D) { netT += dt; if (me) { const k = w[1].toFixed(3); if (netT > 0.035 && k !== inK) { netT = 0; inK = k; D.send({ k: 'in', w: +k }); } } else if (netT > 0.045) { netT = 0; const b = G.ball; D.send({ k: 's', b: [b.x, b.z, b.vx, b.vz].map(v => +v.toFixed(4)), w: +w[0].toFixed(3), g: +Math.max(0, G.wait).toFixed(2) }); } }
        if (G.ev.hit > 0.2) snd(1200, 0.05, G.ev.hit * 0.12, 'n'); if (G.ev.wall > 0.15) snd(500, 0.06, G.ev.wall * 0.12, 'n'); draw();
        // As mãos agarram os dois varões mais perto da bola
        pr2.forEach((ri, i) => { const r = G.rods[ri], h = B.hands[i]; hx[i] += (r.x - hx[i]) * Math.min(1, dt * 14); h.position.set(hx[i], 0.075, r.z + 0.585 * g); h.rotation.set(0, me ? Math.PI : 0, (r.up ? 0 : r.a * 0.8) * g); });
      }
    };
  })();

  // ---------- Salas e amigos ----------
  const tags = new Map(), tagP = new T.Vector3(), tag = (id, text, x, y, z) => { let t = tags.get(id); if (!text) { if (t) { t.d.remove(); tags.delete(id); } return; } if (!t) { t = { d: el('div', 'tag') }; hud.prepend(t.d); tags.set(id, t); } if (t.s !== text) t.d.textContent = t.s = text; t.p = [x, y, z]; };
  const drawTags = () => { for (const t of tags.values()) { tagP.set(...t.p).project(cam); const ok = tagP.z < 1 && Math.abs(tagP.x) < 1.1 && Math.abs(tagP.y) < 1.1 && ['bar', 'fish', 'uno'].includes(mode); t.d.hidden = !ok; if (ok) t.d.style.transform = `translate(${(tagP.x + 1) / 2 * VW}px,${(1 - tagP.y) / 2 * VH}px) translate(-50%,-100%)`; } };
  const pals = new Map(), hues = ['#c0392b', '#2471a3', '#1e8449', '#b9770e', '#7d3c98', '#148f77', '#a04000', '#5d6d7e'], hairs = ['#2b1a10', '#15110f', '#6e4a26', '#a5702c'];
  const gone = id => { const p = pals.get(id); if (p) { B.scene.remove(p.g); pals.delete(id); tag('p' + id, null); } };
  const net = makeNet({
    toast, toBar: () => { if (mode !== 'bar' && mode !== 'intro') enter('bar'); }, tv: () => tv, onDuel, onView: v => modes[v.kind].on && mode === v.kind && modes[v.kind].on(v), onState: () => salaBtn(),
    onRoster: r => { for (const id of [...pals.keys()]) if (!r.some(p => p.id === id)) gone(id); salaBtn(); if (invK && !r.some(p => p.id === invK.from)) invOff(); const L = lob[mode]; if (L && !L.on && !L.off && !L.wait) L.show(); if (sheet.dataset.k === 'sala' && !sheet.hidden) salaSheet(); },
    onMove: m => { if (m.id === net.uid) return; const who = net.roster.find(p => p.id === m.id); if (!who) return; let p = pals.get(m.id); if (!p) { const n = [...m.id].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7); const a = B.avatar(hues[n % 8], hairs[(n >>> 3) % 4]); p = { g: a.g, pose: a.pose, n: who.name, b: [], yaw: m.y + Math.PI, ph: 0, k: 0 }; pals.set(m.id, p); } p.s = m.s; p.m = m.m; const l = p.b[p.b.length - 1]; if (l && Math.hypot(l.x - m.x, l.z - m.z) > 2.6) p.b.length = 0; p.b.push({ t: performance.now() / 1000, x: m.x, z: m.z, y: m.y, h: m.h || 0 }); if (p.b.length > 12) p.b.shift(); }
  });
  const turnTo = a => { a %= 6.2832; return a > Math.PI ? a - 6.2832 : a < -Math.PI ? a + 6.2832 : a; };
  const movePals = dt => { const T0 = performance.now() / 1000 - 0.17; for (const [id, p] of pals) {
    const hide = p.s || (p.m === mode && mode !== 'bar'); p.g.visible = !hide && Math.hypot(p.g.position.x - cam.position.x, p.g.position.z - cam.position.z) > 0.55; const b = p.b; let i = b.length - 1; while (i > 0 && b[i - 1].t > T0) i--; const c = b[i], a = b[i - 1] || c, k = c.t > a.t ? Math.max(0, Math.min(1, (T0 - a.t) / Math.min(0.35, c.t - a.t) - Math.max(0, (c.t - a.t - 0.35) / 0.35))) : 1, g = p.g, nx = a.x + (c.x - a.x) * k, nz = a.z + (c.z - a.z) * k, ly = a.y + turnTo(c.y - a.y) * k; if (p.x === undefined || Math.hypot(nx - g.position.x, nz - g.position.z) > 2) { g.position.set(nx, 0, nz); p.x = nx; p.z = nz; p.sp = 0; p.vx = p.vz = 0; }
    const q = 1 - Math.exp(-dt * 14), ox = g.position.x, oz = g.position.z; g.position.x += (nx - ox) * q; g.position.z += (nz - oz) * q; const d = Math.max(dt, 0.001), f = Math.min(1, dt * 9); p.vx += ((g.position.x - ox) / d - p.vx) * f; p.vz += ((g.position.z - oz) / d - p.vz) * f; const sp = Math.hypot(p.vx, p.vz), face = ly + Math.PI;
    let to = face, dir = 1; if (sp > 0.25) { const mv = Math.atan2(p.vx, p.vz), df = turnTo(mv - face); if (Math.abs(df) > 2) { dir = -1; to = face + turnTo(mv + Math.PI - face) * 0.8; } else to = face + df * 0.8; } else if (Math.abs(turnTo(face - p.yaw)) < 0.7) to = p.yaw; p.yaw += turnTo(to - p.yaw) * (1 - Math.exp(-dt * 7)); g.rotation.y = p.yaw; p.k += (Math.min(1, sp / 1.5) - p.k) * Math.min(1, dt * 8); p.ph += dir * sp * dt * 4.2; p.pose(p.ph, p.k, now, Math.max(-1.1, Math.min(1.1, turnTo(face - p.yaw))), Math.max(-0.5, Math.min(0.5, -(c.h || 0)))); tag('p' + id, hide ? null : p.n, g.position.x, 1.84, g.position.z);
  } };
  // Onde cada um aparece enquanto joga
  const spotAt = () => { const w = modes.bar.where(), n = Math.max(0, net.roster.findIndex(p => p.id === net.uid)), e = (n % 4 - 1.5) * 0.42; if (mode === 'pool') return { x: B.at.pool.x + e, z: B.at.pool.z + 1.15, y: 0, h: -0.35 }; if (mode === 'darts') return { x: B.at.darts.x + (n % 3 - 1) * 0.4, z: B.at.darts.z + 2.5, y: 0, h: 0 }; if (mode === 'foos') { const b = lob.foos?.on && lob.foos.me; return { x: B.at.foos.x, z: B.at.foos.z + (b ? -0.95 : 0.95), y: b ? Math.PI : 0, h: -0.4 }; } if (mode === 'tv') return modes.tv.which() ? { x: B.at.tv[1].x + e, z: B.at.tv[1].z + 2, y: 0, h: 0.2 } : { x: B.at.tv[0].x - 1.7, z: B.at.tv[0].z + e, y: -Math.PI / 2, h: 0.2 }; return w; };
  let mvT = 0, mvK = ''; const sendMove = dt => { if (!net.on || mode === 'intro') return; mvT += dt; if (mvT < 0.09) return; const w = spotAt(), s = mode === 'fish' || mode === 'uno', k = [w.x.toFixed(2), w.z.toFixed(2), w.y.toFixed(2), (w.h || 0).toFixed(1), mode].join(); if (k === mvK && mvT < 2) return; mvT = 0; mvK = k; net.send({ t: 'mv', x: +w.x.toFixed(3), z: +w.z.toFixed(3), y: +w.y.toFixed(3), h: +(w.h || 0).toFixed(2), s, m: mode }); };
  const salaB = $('#sala'), salaBtn = () => { salaB.textContent = net.on ? `Sala ${net.code} · ${net.roster.length}` : 'Jogar com amigos'; };
  function salaSheet(code = '') {
    const f = $('#sheetIn'), x = el('button', 'alt', 'Fechar'); x.onclick = () => { sheet.hidden = true; }; sheet.dataset.k = 'sala'; sheet.hidden = false;
    if (net.on) {
      const link = location.href.split('#')[0] + '#sala-' + net.code.toLowerCase(), c = el('div', 'code', net.code), b = el('button', 'go', 'Copiar link para os amigos'), l = el('ul', 'who'), q = el('button', 'alt', net.host ? 'Fechar a sala' : 'Sair da sala'), t = el('input', 'inp'); t.id = 'salalink'; t.readOnly = true; t.value = link; t.setAttribute('aria-label', 'Link da sala'); t.onclick = () => t.select();
      b.onclick = async () => { try { await navigator.clipboard.writeText(link); b.textContent = 'Link copiado'; } catch { t.select(); toast('Copia o link que está selecionado', 2200); } }; q.onclick = () => { sheet.hidden = true; net.leave(); };
      net.roster.forEach(p => l.append(el('li', '', p.name + (p.id === net.uid ? ' (tu)' : '') + (p.host ? ', criou a sala' : '')))); f.replaceChildren(el('h2', '', 'A tua sala'), el('p', '', 'Quem abrir o link entra aqui. Sentem-se à mesma mesa para jogar. A TV é de todos.'), c, t, b, l, ...(net.host ? [el('p', '', 'A sala vive neste aparelho: deixa o jogo aberto.')] : []), q, x); return;
    }
    const n = el('input', 'inp'), c = el('input', 'inp'), mk = el('button', 'go', 'Criar sala'), jn = el('button', 'go', 'Entrar'), lb = (t, i) => { const l = el('label', 'fld', t); l.append(i); return l; }; n.id = 'nome'; n.maxLength = 14; n.autocomplete = 'off'; n.value = store.get('nome', ''); n.placeholder = 'O teu nome'; c.id = 'codigo'; c.maxLength = 5; c.autocomplete = 'off'; c.value = code.toUpperCase(); c.placeholder = 'ABCDE'; mk.id = 'criar'; jn.id = 'entrar';
    const go = async (b, w) => { if (!n.value.trim()) { n.focus(); toast('Escreve o teu nome', 1600); return; } store.set('nome', n.value.trim()); const t = b.textContent; b.textContent = 'A ligar…'; mk.disabled = jn.disabled = true; try { await w(); salaSheet(); if (!net.host) { sheet.hidden = true; modes.bar.spread(); toast('Entraste na sala ' + net.code, 2200); } } catch (e) { mk.disabled = jn.disabled = false; b.textContent = t; toast(typeof e === 'string' ? e : 'Não consegui ligar', 3600); } };
    mk.onclick = () => go(mk, () => net.create(n.value)); jn.onclick = () => go(jn, () => net.join(c.value, n.value)); const nl = lb('O teu nome', n), cl = lb('Código da sala', c), or = el('p', 'or', 'ou entra na sala de um amigo');
    f.replaceChildren(el('h2', '', 'Jogar com amigos'), ...(code ? [nl, cl, jn, el('p', 'or', 'ou cria a tua'), mk] : [nl, mk, or, cl, jn]), x);
  }
  salaB.onclick = () => salaSheet(); const inv = () => (location.hash.match(/^#sala-([a-z0-9]{5})$/i) || [])[1]; addEventListener('hashchange', () => { if (inv() && !net.on && mode === 'bar') salaSheet(inv()); });

  Object.assign(modes, makeTables({ T, B, $, el, menu, toast, score, snd, tune, look, portrait, hud, cam, aimRay, net, tag, enter, saved: k => saved[k] || {}, setFov: v => { fov = v; }, setRate: v => { rate = v; }, held: () => ptr.size > 0, mode: () => mode }));

  // ---------- TV ----------
  const tv = (() => {
    const v = $('#vid'), idle = document.createElement('canvas'); idle.width = 512; idle.height = 288; const g = idle.getContext('2d'), it = new T.CanvasTexture(idle), vt = new T.VideoTexture(v); vt.minFilter = T.LinearFilter; vt.generateMipmaps = false; it.encoding = vt.encoding = T.sRGBEncoding; B.screenMat.map = it;
    const fora = !!window.BOLA9_FORA, yt = $('#yt'), pp = $('#tvplay'), seek = $('#seek'), ul = $('#tvlist'), mmss = s => isFinite(s) ? `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}` : '0:00';
    // rem: link posto por outra pessoa; far: imagem que vem de outra pessoa; stream: o meu ecrã partilhado
    let list = [], i = -1, last = 0, x = 120, y = 90, sx = 74, sy = 58, bad = 0, url = null, dbp = null, uid = Date.now(), on = 0, stream = null, echo = false, rem = null, far = null, linkPlay = true, Y = null, lisT = 0, volT = 0, sent = -1, near = 1, wait = 0;
    const cur = () => rem || (i >= 0 ? list[i] : null), isLink = () => !!cur()?.link, isYT = () => isLink() && cur().link.startsWith('https://www.youtube.com/');
    const db = () => dbp = dbp || new Promise((ok, no) => { const r = indexedDB.open('bola9-tv', 1); r.onupgradeneeded = () => r.result.createObjectStore('v', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }), run = async f => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('v', 'readwrite'), q = f(t.objectStore('v')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
    const post = (func, args = []) => { const w = yt.contentWindow; if (!isLink() || !w) return; if (isYT()) w.postMessage(JSON.stringify({ event: 'command', func, args }), '*'); else if (cur().link.includes('vimeo')) w.postMessage(JSON.stringify(func === 'setVolume' ? { method: 'setVolume', value: args[0] / 100 } : { method: func === 'playVideo' ? 'play' : 'pause' }), '*'); };
    const parse = t => { let u; try { u = new URL(/^https?:/.test(t) ? t : 'https://' + t); } catch { return null; } const h = u.hostname.replace(/^(www|m|music)\./, ''), p = u.pathname.split('/').filter(Boolean), ok = z => /^[\w-]{3,64}$/.test(z || ''); if (h === 'youtu.be' || h === 'youtube.com' || h === 'youtube-nocookie.com') { const id = h === 'youtu.be' ? p[0] : u.searchParams.get('v') || (/^(shorts|live|embed)$/.test(p[0]) ? p[1] : ''), pl = u.searchParams.get('list'), c = `enablejsapi=1&autoplay=1&playsinline=1&rel=0&origin=${encodeURIComponent(location.origin)}`; if (ok(id)) return { name: 'YouTube ' + id, link: `https://www.youtube.com/embed/${id}?${c}${ok(pl) ? '&list=' + pl : ''}`, page: 'https://www.youtube.com/watch?v=' + id }; if (ok(pl)) return { name: 'Lista do YouTube', link: `https://www.youtube.com/embed/videoseries?list=${pl}&${c}` }; } if (h === 'vimeo.com' && /^\d+$/.test(p[0])) return { name: 'Vimeo ' + p[0], link: `https://player.vimeo.com/video/${p[0]}?autoplay=1` }; if (h === 'twitch.tv' && ok(p[0])) return { name: 'Twitch: ' + p[0], link: `https://player.twitch.tv/?${p[0] === 'videos' ? 'video=' + p[1] : 'channel=' + p[0]}&parent=${location.hostname}&autoplay=true` }; return null; };
    const render = () => { const r = $('#tvrem'); r.hidden = !(rem || far); if (rem || far) r.textContent = 'A dar: ' + (rem ? rem.name : 'vídeo partilhado por um amigo'); hud.classList.toggle('hasvid', !!cur() || !!stream || !!far); hud.classList.toggle('islink', isLink()); hud.classList.toggle('isfar', !!far || !!stream); $('#tvempty').hidden = list.length > 0 || !!rem || !!far; $('#share').textContent = stream ? 'Parar partilha' : 'Partilhar ecrã'; ul.replaceChildren(...list.map((q, k) => { const li = el('li', k === i ? 'on' : ''), b = el('button', 'nm', q.name), d = el('button', 'rm', 'Tirar'); b.onclick = () => play(k); d.setAttribute('aria-label', 'Tirar ' + q.name); d.onclick = () => remove(k); li.append(b, d); return li; })); };
    const clear = () => { if (stream) { stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); stream = null; } far = rem = null; i = -1; Y = null; net.cast(null); v.onplaying = null; v.pause(); v.srcObject = null; v.removeAttribute('src'); v.load(); if (url) URL.revokeObjectURL(url); url = null; B.screenMat.map = it; B.screens.forEach(s => { s.material = B.screenMat; s.scale.set(1, 1, 1); }); };
    const setLink = (q, pos) => { yt.hidden = false; yt.src = q.link + (pos > 3 && q.link.startsWith('https://www.youtube.com/') ? '&start=' + Math.floor(pos) : ''); linkPlay = true; sent = -1; pp.textContent = 'Pausa'; };
    const film = () => { B.screenMat.map = vt; B.screenMat.needsUpdate = true; v.play().catch(e => { if (e.name === 'NotAllowedError') toast('Vai à TV e carrega em Play para ligares o vídeo', 3200); }); };
    const off = () => { clear(); render(); net.tvSet({ kind: 'off' }); };
    const play = n => { if (!list.length) return; n = (n + list.length) % list.length; const q = list[n]; clear(); i = n; if (q.link) { setLink(q, 0); net.tvSet({ kind: 'link', link: q.link, name: q.name }); } else { url = URL.createObjectURL(q.blob); v.src = url; v.onplaying = () => { bad = 0; v.onplaying = null; if (!net.on) return; const f = v.captureStream || v.mozCaptureStream; if (!f) { toast('Este browser não consegue mostrar o ficheiro aos outros. Usa um link', 3600); return; } net.tvSet({ kind: 'stream', name: q.name }); net.cast(f.call(v)); }; film(); } render(); };
    const remove = k => { const q = list[k], c = k === i; list.splice(k, 1); run(s => s.delete(q.id)).catch(() => { }); if (c) off(); else { if (k < i) i--; render(); } };
    run(s => s.getAll()).then(a => { a = a.filter(q => fora || !q.link); if (a.length) { list = [...a, ...list]; if (i >= 0) i += a.length; render(); } }).catch(() => { });
    $('#file').onchange = async e => { const f = [...e.target.files]; e.target.value = ''; if (!f.length) return; const n = list.length, add = f.map(q => ({ id: ++uid, name: q.name, blob: q })); list.push(...add); bad = 0; play(n); let fail = 0; for (const q of add) await run(s => s.put(q)).catch(() => fail++); if (fail) toast('Sem espaço para guardar tudo. Os vídeos funcionam só até fechares o jogo', 4200); };
    v.onended = () => { if (far || stream) return; list.length > 1 ? play(i + 1) : (v.currentTime = 0, v.play().catch(() => { })); }; v.onerror = () => { if (i < 0 || !v.getAttribute('src')) return; if (++bad < list.length) play(i + 1); else toast('Este vídeo não abre no teu browser. Experimenta um MP4', 4000); };
    v.onplay = () => pp.textContent = 'Pausa'; v.onpause = () => { if (!isLink()) pp.textContent = 'Play'; };
    const cmd = p => { linkPlay = p; post(p ? 'playVideo' : 'pauseVideo'); pp.textContent = p ? 'Pausa' : 'Play'; };
    pp.onclick = () => { if (isLink()) { cmd(!linkPlay); net.tvCmd(linkPlay); } else if (far) film(); else if (i < 0) play(0); else v.paused ? v.play().catch(() => { }) : v.pause(); }; $('#tvnext').onclick = () => play(i + 1); $('#tvprev').onclick = () => play(i < 0 ? -1 : i - 1); $('#tvoff').onclick = off; $('#vol').oninput = () => { volT = 0; sent = -1; }; $('#mini').onclick = e => { const b = hud.classList.toggle('mini'); e.target.setAttribute('aria-pressed', b); };
    let drag = false; seek.oninput = () => { drag = true; $('#tvtime').textContent = mmss(seek.value * v.duration) + ' / ' + mmss(v.duration); }; seek.onchange = () => { if (isFinite(v.duration)) v.currentTime = seek.value * v.duration; drag = false; }; v.ontimeupdate = () => { if (!drag && v.duration) { seek.value = v.currentTime / v.duration; $('#tvtime').textContent = mmss(v.currentTime) + ' / ' + mmss(v.duration); } };
    $('#full').onclick = () => { const f = v.requestFullscreen || v.webkitEnterFullscreen; Promise.resolve(f && f.call(v)).catch(() => toast('O ecrã inteiro não está disponível aqui')); if (!f) toast('O ecrã inteiro não está disponível aqui'); }; $('#hide').onclick = () => hud.classList.add('sofa'); $('#unhide').onclick = () => hud.classList.remove('sofa');
    v.onloadedmetadata = v.onresize = () => { const r = v.videoWidth / v.videoHeight / (16 / 9) || 1; B.screens.forEach(s => s.scale.set(Math.min(1, r), Math.min(1, 1 / r), 1)); };
    if (fora) { hud.classList.add('fora'); if (!navigator.mediaDevices?.getDisplayMedia) $('#share').hidden = true;
      $('#linkf').onsubmit = async e => { e.preventDefault(); const q = parse($('#link').value.trim()); if (!q) { toast('Esse link não dá. Usa um do YouTube, Vimeo ou Twitch', 3200); return; } $('#link').value = ''; $('#link').blur(); q.id = ++uid; list.push(q); play(list.length - 1); run(s => s.put(q)).catch(() => { }); if (q.page) try { const j = await (await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(q.page))).json(); if (j.title) { q.name = j.title; run(s => s.put(q)).catch(() => { }); render(); } } catch { } };
      $('#share').onclick = async () => { if (stream) { off(); return; } try { const quiet = !!navigator.mediaDevices.getSupportedConstraints?.().suppressLocalAudioPlayback, s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30, max: 30 }, width: { max: 1280 }, height: { max: 720 } }, audio: { suppressLocalAudioPlayback: true, echoCancellation: false, noiseSuppression: false, autoGainControl: false }, systemAudio: 'exclude', selfBrowserSurface: 'exclude' }); clear(); stream = s; const au = s.getAudioTracks().length > 0; echo = !quiet || !au; v.srcObject = s; film(); s.getVideoTracks()[0].onended = off; render(); net.tvSet({ kind: 'stream', name: 'Ecrã partilhado' }); net.cast(s); if (!au) toast('Sem som. Para o teres, partilha um separador e liga a opção de partilhar o áudio', 4600); } catch { toast('A partilha não foi iniciada', 1800); } }; }
    // Estado do leitor do YouTube, para os vídeos andarem a par
    addEventListener('message', e => { if (e.source !== yt.contentWindow || !isYT()) return; let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; } const f = d && d.info; if (!f || typeof f !== 'object') return; Y = Y || { t: 0, at: 0, st: -1 }; if (typeof f.currentTime === 'number') { Y.t = f.currentTime; Y.at = performance.now(); } if (typeof f.playerState === 'number') { Y.st = f.playerState; if (Y.st === 1 || Y.st === 2) { linkPlay = Y.st === 1; pp.textContent = linkPlay ? 'Pausa' : 'Play'; } if (Y.st === 0 && !rem && list.length > 1) play(i + 1); } });
    const clock = () => Y ? Y.t + (Y.st === 1 ? (performance.now() - Y.at) / 1000 : 0) : 0, now = () => isYT() && Y && Y.st > 0 ? { t: clock(), play: Y.st !== 2 } : null;
    const follow = p => { if (!isYT() || !Y || Y.st < 1 || Y.st === 3 || performance.now() < wait) return; if (!!p.play !== (Y.st === 1)) cmd(!!p.play); if (Math.abs(clock() - p.t) > 2) { post('seekTo', [p.t + 0.3, true]); wait = performance.now() + 4000; } };
    const safe = s => /^https:\/\/(www\.youtube\.com\/embed\/|player\.vimeo\.com\/video\/|player\.twitch\.tv\/)[\w\-?=&%.:/]*$/.test(s);
    const apply = (t, pos) => { if (t.kind === 'stream' && far) return; clear(); if (t.kind === 'link' && safe(t.link)) { rem = { name: t.name, link: t.link }; setLink(rem, pos); } render(); }, remoteStream = s => { clear(); far = s; v.srcObject = s; film(); render(); };
    // Encosta o leitor ao ecrã da TV em perspetiva (homografia dos 4 cantos)
    const co = [[-0.69, 0.388], [0.69, 0.388], [0.69, -0.388], [-0.69, -0.388]], q3 = new T.Vector3(), LW = 960, LH = 540;
    const warp = () => { if (!isLink()) { if (!yt.hidden) { yt.hidden = true; yt.removeAttribute('src'); } return; } if (mode === 'tv') on = modes.tv.which(); else if (peek) on = mode === 'fish' || mode === 'uno' ? 0 : 1; else if (mode !== 'darts') { let bd = 9; B.at.tv.forEach((p, k) => { q3.copy(p).project(cam); const d = Math.hypot(q3.x, q3.y) + (q3.z > 1 ? 9 : 0); if (d < bd - 0.25) { bd = d; on = k; } }); } B.screens.forEach((s, k) => { const m = k === on ? B.holeMat : B.screenMat; if (s.material !== m) s.material = m; s.scale.set(1, 1, 1); });
      const s = B.screens[on]; s.updateMatrixWorld(); const pts = []; for (const [a, b] of co) { q3.set(a, b, 0).applyMatrix4(s.matrixWorld).applyMatrix4(cam.matrixWorldInverse); if (q3.z > -0.05) { yt.style.visibility = 'hidden'; return; } q3.applyMatrix4(cam.projectionMatrix); pts.push([(q3.x + 1) / 2 * VW, (1 - q3.y) / 2 * VH]); } const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = pts, dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, D = dx1 * dy2 - dx2 * dy1; if (D >= 0) { yt.style.visibility = 'hidden'; return; } const g = (dx3 * dy2 - dx2 * dy3) / D, h = (dx1 * dy3 - dx3 * dy1) / D; yt.style.visibility = 'visible';
      yt.style.transform = `matrix3d(${[(x1 - x0 + g * x1) / LW, (y1 - y0 + g * y1) / LW, 0, g / LW, (x3 - x0 + h * x3) / LH, (y3 - y0 + h * y3) / LH, 0, h / LH, 0, 0, 1, 0, x0, y0, 0, 1].map(n => n.toFixed(9)).join(',')})`; };
    render();
    return { v, warp, link: isLink, now, follow, apply, remoteStream, cmd, dbg: () => ({ near, vol: v.volume, muted: v.muted, sent, Y, kind: rem ? 'rem' : far ? 'far' : stream ? 'share' : i }), tick(t) {
      // O som vem da TV: mais alto perto, mais baixo longe
      const d = Math.min(...B.at.tv.map(p => p.distanceTo(cam.position))); near = mode === 'tv' ? 1 : Math.max(0.18, Math.min(1, 1.25 - d * 0.115)); const vol = muted ? 0 : +$('#vol').value * near; v.muted = muted || (!!stream && echo); try { v.volume = vol; } catch { }
      if (isLink()) { if (t - lisT > 1 && !Y) { lisT = t; if (isYT()) yt.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); } const p = Math.round(vol * 100); if (t - volT > 0.25 && Math.abs(p - sent) > (sent < 0 ? -1 : 2)) { volT = t; sent = Y || !isYT() ? p : -1; post('setVolume', [p]); } }
      if ((cur() && !isLink()) || stream || far || t - last < 0.05) return; const e = Math.min(0.1, t - last); last = t; x += sx * e; y += sy * e; if (x < 34 || x > 478) { sx = -sx; x = x < 34 ? 34 : 478; } if (y < 34 || y > 254) { sy = -sy; y = y < 34 ? 34 : 254; } g.fillStyle = '#0d2a66'; g.fillRect(0, 0, 512, 288); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = '700 34px "Barlow Condensed",Arial,sans-serif'; g.fillText('Põe aqui os teus vídeos', 256, 140); g.font = '500 22px "Barlow Condensed",Arial,sans-serif'; g.fillStyle = '#a9c4ff'; g.fillText('Toca na TV', 256, 172); g.save(); g.translate(x, y); g.rotate(t); g.beginPath(); g.arc(0, 0, 32, 0, 7); g.clip(); g.fillStyle = '#f7f2e4'; g.fillRect(-32, -32, 64, 64); g.fillStyle = '#f2b200'; g.fillRect(-32, -18, 64, 36); g.fillStyle = '#f7f2e4'; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = '700 20px Arial'; g.fillText('9', 0, 7); g.restore(); it.needsUpdate = true; } };
  })();
modes.tv = (() => { let k = 0; return { which: () => k, enter(n) { k = n || 0; hud.classList.remove('sofa'); }, leave() { hud.classList.remove('sofa'); cv.style.pointerEvents = ''; }, up(p) { if (p.tap) hud.classList.toggle('sofa'); }, tick() { cv.style.pointerEvents = tv.link() ? 'none' : ''; fov = 50; const c = B.at.tv[k], so = hud.classList.contains('sofa'), y = so ? 0 : portrait() ? (window.BOLA9_FORA ? 0.86 : 0.62) : 0, side = !so && !portrait() ? 0.75 : 0, d = Math.min(5.2, so ? fit(1.75, 1.15) : portrait() ? fit(1.8, 2.2) : fit(3.3, 1.35)); look(k ? v3(c.x + side, c.y - y, c.z + d) : v3(c.x - d, c.y - y, c.z + side), k ? v3(c.x + side, c.y - y, c.z) : v3(c.x, c.y - y, c.z + side)); } }; })();

  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => enter(b.dataset.go)); const mb = $('#mute'), sm = () => { mb.textContent = muted ? 'Som desligado' : 'Som ligado'; mb.setAttribute('aria-pressed', !muted); }; mb.onclick = () => { muted = !muted; store.set('mudo', muted); sm(); }; sm();
  $('#start').onclick = () => { $('#intro').hidden = true; hud.hidden = false; enter('bar'); if (inv() && window.BOLA9_FORA) salaSheet(inv()); };
  modes.intro = { tick() { fov = portrait() ? 74 : 56; const a = now * 0.07; look(v3(0.7 + Math.sin(a) * 0.4, 1.6, 5.3), v3(2.5, portrait() ? 0.7 : 1.3, -0.4)); } }; mode = 'intro';
  // Olhar para a TV enquanto jogam os outros; volta sozinho quando chega a nossa vez
  let peek = false; const pkB = $('#peek'); pkB.onclick = () => { peek = !peek; };
  const EYES = { pool: () => v3(B.at.pool.x + (B.at.pool.x < 0 ? 0.7 : -1.5), 1.62, B.at.pool.z + 1.35), darts: () => v3(B.at.darts.x, 1.66, B.at.darts.z + 2.4), fish: () => v3(B.at.fish.x, 1.55, B.at.fish.z + 1.05), uno: () => v3(B.at.uno.x, 1.55, B.at.uno.z + 1.05) };
  const peekTick = () => { const can = !!modes[mode].idle?.(); if (!can && peek) { peek = false; if (sheet.hidden) { toast('É a tua vez!', 1500); snd(880, 0.15, 0.15, 'triangle'); } } if (pkB.hidden === can) pkB.hidden = !can; const t = peek ? 'Voltar ao jogo' : 'Ver TV'; if (pkB.textContent !== t) pkB.textContent = t; hud.classList.toggle('peeking', peek); if (!peek) return; const e = EYES[mode](), k = mode === 'fish' || mode === 'uno' ? 0 : 1, c = B.at.tv[k], d = e.distanceTo(c), a = VW / VH; fov = Math.max(12, Math.min(60, 2 * Math.atan(Math.max(1.5, 2.1 / a) / 2 / d) * 180 / Math.PI)); rate = 5; look(e, c); };
  let prev = 0, slow = 0, frames = 0;
  function frame(ms) {
    requestAnimationFrame(frame); window.__c = rn.info.render.calls; window.__tv = tv.dbg; window.__net = net; const raw = ms / 1000 - prev; prev = ms / 1000; const dt = Math.min(0.05, Math.max(0, raw)); now += dt;
    if (++frames > 60 && raw < 0.5) { slow += raw > 0.03 ? 1 : -0.6; if (slow < 0) slow = 0; if (slow > 50 && pr > 0.8) { pr = Math.max(0.8, pr * 0.8); size(); slow = 0; } }
    modes[mode].tick(dt); peekTick(); movePals(dt); sendMove(dt); tv.tick(ms / 1000); B.people.forEach((p, i) => { p.rotation.y = Math.sin(now * 0.5 + i * 2) * 0.12; p.position.y = Math.sin(now * 1.6 + i) * 0.004; });
    if (snap || calm) { cam.position.copy(want.p); cam.quaternion.copy(want.q); snap = false; } else { const k = 1 - Math.exp(-rate * dt); cam.position.lerp(want.p, k); cam.quaternion.slerp(want.q, k); } if (Math.abs(cam.fov - fov) > 0.02) { cam.fov += (fov - cam.fov) * (calm ? 1 : Math.min(1, dt * 6)); cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); tv.warp(); drawTags(); rn.render(B.scene, cam);
  }
  requestAnimationFrame(frame);
}
