// Salas: quem cria a sala manda nas mesas e na TV; os outros ligam-se diretamente (WebRTC, PeerJS).
const makeNet = X => {
  const VER = 8;
  const PRE = 'bola9-sala-', AZ = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', now = () => performance.now() / 1000, clean = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Amigo';
  let uid; try { uid = sessionStorage.getItem('bola9-uid') || Math.random().toString(36).slice(2, 10); sessionStorage.setItem('bola9-uid', uid); } catch { uid = Math.random().toString(36).slice(2, 10); }
  let peer = null, on = false, host = false, code = '', conn = null, seen = 0, roster = [], tv = { kind: 'off' }, stream = null, calls = new Map(), tries = 0, myName = 'Tu', sat = null, busy = false; const guests = new Map();
  const limit = v => Object.values(mesas).forEach(m => m.limit = v), copy = m => JSON.parse(JSON.stringify(m));
  const deliver = (id, m) => { if (id === uid) { const c = copy(m); queueMicrotask(() => recv(c)); } else { const g = guests.get(id); if (g && g.c.open) g.c.send(m); } }, all = (m, but) => { for (const id of guests.keys()) if (id !== but) deliver(id, m); };
  const NM = { fish: 'do Peixinho', uno: 'do Uno', bisca: 'da Bisca', yam: 'do Yahtzee', foos: 'dos matraquilhos' };
  const mesas = { foos: new Foos.Sala((id, v) => deliver(id, { t: 'view', v })), bisca: new Mesas.Mesa('bisca', (id, v) => deliver(id, { t: 'view', v })), yam: new Mesas.Mesa('yam', (id, v) => deliver(id, { t: 'view', v })), bingo: new Mesas.Bingo((id, v) => deliver(id, { t: 'view', v })), fish: new Mesas.Mesa('fish', (id, v) => deliver(id, { t: 'view', v })), uno: new Mesas.Mesa('uno', (id, v) => deliver(id, { t: 'view', v })) }, reset = () => Object.values(mesas).forEach(m => m.reset());
  const duels = Object.fromEntries(['pool', 'darts'].map(g => [g, { p: [null, null], on: false }])), WHERE = { pool: 'no snooker', darts: 'nas setas' };
  // Duelos: quem criou a sala só junta os dois jogadores e passa as mensagens de um para o outro
  const inv = new Map(), dleave = (g, id) => { const d = duels[g], i = d.p.indexOf(id), v = inv.get(id); if (v && v.g === g) { inv.delete(id); deliver(v.to, { t: 'dcan', g, from: id }); } if (i < 0) return; const o = d.p[1 - i]; d.p = [null, null]; if (d.on) { d.on = false; if (o) deliver(o, { t: 'dbye', g, name: nameOf(id) }); } };
  const pair = (g, a, b, o) => { const d = duels[g]; inv.delete(a); inv.delete(b); if (d.on) { for (const q of [a, b]) deliver(q, { t: 'dno', g, x: `${d.p.map(nameOf).join(' e ')} já estão a jogar. Esperem que acabem` }); return; } d.p = [a, b]; d.on = true; d.p.forEach((q, i) => deliver(q, { t: 'dgo', g, o, me: i, names: d.p.map(nameOf) })); };
  // ----- Noite de apostas -----
  let nv = null; const clearAll = () => { for (const g in duels) { const d = duels[g], p = d.p; d.p = [null, null]; d.on = false; } inv.clear(); for (const k in mesas) { mesas[k].onEnd = null; mesas[k].reset(); } };
  const noite = new Noite.Motor(v => { nv = v; all({ t: 'noite', v }); recv({ t: 'noite', v: v && copy(v) }); }, {
    game(c, o) {
      clearAll(); const bot = id => String(id).startsWith('cpu'), M = mesas[c.g], ab = [c.a, c.b], hum = ab.filter(id => !bot(id)), cp = ab.find(bot);
      if (!hum.length && !(c.g === 'foos' && [c.pa, c.pb].some(id => !bot(id)))) { const k = noite.n; setTimeout(() => { if (noite.on && noite.n === k) noite.result(ab[Math.random() * 2 | 0]); }, 9000); return; }
      if (c.g === 'foos') { const four = [[c.a, c.an], [c.b, c.bn], [c.pa, c.pan], [c.pb, c.pbn]], h4 = four.filter(q => !bot(q[0])); M.onEnd = w => noite.result(w.includes(c.a) ? c.a : c.b); M.sit(h4[0][0], h4[0][1]); M.start(h4[0][0], { lvl: 0, quick: true, seats: four.map(([id, name]) => bot(id) ? { cpu: true, was: id, name } : { id, name }) }); for (const [id] of h4) deliver(id, { t: 'nvai', g: 'foos' }); return; }
      if (M) { for (const id of hum) M.sit(id, nameOf(id)); M.onEnd = w => noite.result(w.length > 1 ? null : w[0] === 'cpu' ? cp : w[0]); M.start(hum[0], { cpus: cp ? 1 : 0, names: cp ? [c.a === cp ? c.an : c.bn] : null, lvl: 1, quick: !c.full }); for (const id of hum) deliver(id, { t: 'nvai', g: c.g }); }
      else if (cp) deliver(hum[0], { t: 'nvai', g: c.g, o: { ...o, vs: '1' } }); else pair(c.g, c.a, c.b, { ...o, vs: 'a' });
    },
    bingo(p) { clearAll(); const M = mesas.bingo, hum = p.filter(x => !x.cpu && (x.id === uid || guests.has(x.id))); if (!hum.length) return noite.bingo(null); for (const x of hum) M.sit(x.id, x.name); M.onEnd = w => setTimeout(() => noite.bingo(w[0]), 2500); M.start(hum[0].id, { cards: 2, quick: true, lvl: 1, bots: p.filter(x => x.cpu && !x.out) }); for (const x of hum) deliver(x.id, { t: 'nvai', g: 'bingo' }); },
    end() { setTimeout(clearAll, 50); }
  });
  // Matraquilhos: a mesa precisa de 4 pessoas numa sala; sozinho, a CPU ocupa os outros lugares
  mesas.foos.need = () => on ? 4 : 1; let fl = now(); setInterval(() => { const t = now(), dt = Math.min(0.5, t - fl); fl = t; if (!on || host) mesas.foos.run(dt); }, 16);
  const nameOf = id => id === uid ? (on ? myName : 'Tu') : guests.get(id)?.name || 'Amigo';
  // ----- Em quem manda -----
  function handle(id, m) {
    const M = mesas[m.g];
    if (m.t === 'nini') { if (noite.on) return; clearAll(); const P = on ? [{ id: uid, name: myName }, ...[...guests].map(([q, g]) => ({ id: q, name: g.name }))] : [{ id: uid, name: 'Tu' }, ...['Sandra', 'Rui', 'Tó'].slice(0, Math.max(1, Math.min(3, m.o?.bots | 0 || 2))).map((n, i) => ({ id: 'cpu' + i, name: n, cpu: true }))]; if (!noite.begin(P, m.o)) deliver(id, { t: 'msg', x: 'São precisas pelo menos 2 pessoas na sala' }); return; }
    if (m.t === 'na') { if (m.a?.k === 'fim' && id !== uid) return; if (m.a?.k === 'fechar') { nv = null; return; } noite.act(id, m.a); return; }
    if (m.t === 'nres') { const c = noite.cur; if (noite.on && noite.st === 'game' && c && c.g === m.g && !mesas[m.g] && (c.a === id || c.b === id)) noite.result(m.w ? id : c.a === id ? c.b : c.a); return; }
    if (noite.on) { if ((m.t === 'sit' && M && M.at(id) < 0) || m.t === 'dinv' || m.t === 'start') return; if ((m.t === 'leave' || m.t === 'dleave') && noite.cur?.g === m.g) noite.quit(id); }
    const d = duels[m.g]; if (m.t[0] === 'd' && !d) return;
    if (m.t === 'dinv') { const to = m.to, v = inv.get(to); if (to === id || (to !== uid && !guests.has(to))) { deliver(id, { t: 'dno', g: m.g, x: 'Essa pessoa já saiu da sala' }); return; } if (v && v.to === id && v.g === m.g) { pair(m.g, to, id, v.o); return; } inv.set(id, { to, g: m.g, o: m.o }); deliver(to, { t: 'dinv', g: m.g, from: id, name: nameOf(id), o: m.o }); return; }
    if (m.t === 'dyes' || m.t === 'dno') { const v = inv.get(m.to); if (!v || v.to !== id || v.g !== m.g) { if (m.t === 'dyes') deliver(id, { t: 'msg', x: 'O convite já não está de pé' }); return; } if (m.t === 'dyes') pair(m.g, m.to, id, v.o); else { inv.delete(m.to); deliver(m.to, { t: 'dno', g: m.g, x: m.busy ? `${nameOf(id)} está a meio de outro jogo` : `${nameOf(id)} agora não pode` }); } return; }
    if (m.t === 'dleave') { dleave(m.g, id); return; }
    if (m.t === 'd') { const i = d.p.indexOf(id); if (d.on && i >= 0) deliver(d.p[1 - i], { t: 'd', g: m.g, m: m.m }); return; }
    if (m.t === 'sit' && M) { if (!M.sit(id, nameOf(id))) deliver(id, { t: 'msg', x: 'A mesa está cheia', bar: 1 }); else { if (M.st === 'lobby' && (M.on().length === 1 || m.g === 'foos')) { const z = { t: 'msg', x: `${nameOf(id)} sentou-se ${m.g === 'bingo' ? 'ao bingo' : 'à mesa ' + NM[m.g]}${m.g === 'foos' ? ` (${M.on().length} de 4)` : ''}` }; all(z, id); if (id !== uid) recv(z); } } }
    else if (m.t === 'leave' && M) M.leave(id); else if (m.t === 'act' && M) M.act(id, m.a);
    else if (m.t === 'start' && M) { if (!M.start(id, m.o) && M.st === 'lobby') deliver(id, { t: 'msg', x: m.g === 'foos' ? 'Os matraquilhos precisam de 4 jogadores' : 'Faltam jogadores. Junta a CPU ou espera por alguém' }); }
    else if (m.t === 'mv') { const p = { t: 'mv', id, x: +m.x || 0, z: +m.z || 0, y: +m.y || 0, h: +m.h || 0, s: !!m.s, m: String(m.m || 'bar').slice(0, 8) }; all(p, id); if (id !== uid) recv(p); }
    else if (m.t === 'tv') { tv = { kind: ['link', 'stream'].includes(m.v?.kind) ? m.v.kind : 'off', link: String(m.v?.link || '').slice(0, 400), name: String(m.v?.name || '').slice(0, 120), by: id }; all({ t: 'tv', v: tv, pos: 0 }, id); if (id !== uid) X.tv().apply(tv, 0); }
    else if (m.t === 'tvc') { X.tv().cmd(!!m.play); if (tv.by && tv.by !== uid && tv.by !== id) deliver(tv.by, { t: 'tvc', play: !!m.play }); setTimeout(beat, 350); }
    else if (m.t === 'tvp') { if (tv.by === id && m.p) { const p = { t: +m.p.t || 0, play: !!m.p.play }; X.tv().follow(p); all({ t: 'ola', p }, id); } }
  }
  // Quem pôs o vídeo marca o ritmo; os outros seguem-no e o dele nunca é mexido
  const beat = () => { if (!on || tv.kind !== 'link') { if (on && host) all({ t: 'ola' }); return; } const p = X.tv().now(); if (host) all({ t: 'ola', p: tv.by === uid || !guests.has(tv.by) ? p : null }); else if (tv.by === uid && p) send({ t: 'tvp', p }); };
  const people = () => { roster = [{ id: uid, name: myName, pid: peer.id, host: true }, ...[...guests].map(([id, g]) => ({ id, name: g.name, pid: g.c.peer }))]; all({ t: 'gente', r: roster }); X.onRoster(roster); recast(); };
  const drop = id => { const g = guests.get(id); if (!g) return; for (const k in duels) dleave(k, id); inv.delete(id); for (const [q, v] of inv) if (v.to === id) { inv.delete(q); deliver(q, { t: 'dno', g: v.g, x: g.name + ' saiu da sala' }); } guests.delete(id); try { g.c.close(); } catch { } Object.values(mesas).forEach(m => m.leave(id)); noite.gone(id); X.toast(g.name + ' saiu', 1800); if (tv.by === id && tv.kind === 'stream') { tv = { kind: 'off' }; all({ t: 'tv', v: tv }); X.tv().apply(tv, 0); } people(); };
  // ----- Em todos -----
  function recv(m) {
    seen = now();
    if (m.t === 'view') X.onView(m.v); else if (m.t === 'noite') X.onNight(m.v); else if (m.t === 'nvai') X.onGo(m); else if (m.t[0] === 'd' && duels[m.g]) X.onDuel(m); else if (m.t === 'msg') { X.toast(m.x, 2600); if (m.bar) X.toBar(); }
    else if (m.t === 'mv') X.onMove(m); else if (m.t === 'gente') { roster = m.r; X.onRoster(roster); recast(); }
    else if (m.t === 'tv') { const same = tv.by === uid && m.v.by === uid && tv.link === m.v.link && tv.kind === 'link'; tv = m.v; if (!same) X.tv().apply(tv, m.pos || 0); } else if (m.t === 'ola') { if (m.p && tv.by !== uid) X.tv().follow(m.p); } else if (m.t === 'tvc') { X.tv().cmd(!!m.play); setTimeout(beat, 350); }
    else if (m.t === 'fim') lost(true); else if (m.t === 'cheia') { stop(); X.toast('A sala está cheia', 2600); X.onState(); }
  }
  const send = m => { if (on && !host) { if (conn && conn.open) conn.send(m); } else handle(uid, m); };
  // ----- Transmissão de vídeo ou ecrã para os outros -----
  // Mais débito à partida, 30 imagens por segundo e som estéreo
  const boost = sdp => { const L = sdp.split('\r\n'), op = [], vi = []; for (const l of L) { const m = l.match(/^a=rtpmap:(\d+) (opus|VP8|VP9|H264|AV1)\//i); if (m) (/opus/i.test(m[2]) ? op : vi).push(m[1]); } const out = []; for (const l of L) { const f = l.match(/^a=fmtp:(\d+) /); if (f && op.includes(f[1])) out.push(l.replace(/;?(sprop-)?stereo=\d/g, '') + ';stereo=1;sprop-stereo=1;maxaveragebitrate=160000'); else if (f && vi.includes(f[1])) out.push(l + ';x-google-start-bitrate=2500;x-google-min-bitrate=600;x-google-max-bitrate=6000'); else { out.push(l); const r = l.match(/^a=rtpmap:(\d+) VP8\//i); if (r && !L.some(q => q.startsWith('a=fmtp:' + r[1] + ' '))) out.push(`a=fmtp:${r[1]} x-google-start-bitrate=2500;x-google-min-bitrate=600;x-google-max-bitrate=6000`); } } return out.join('\r\n'); };
  const tune = () => { const n = Math.max(1, calls.size); for (const c of calls.values()) for (const s of c.peerConnection?.getSenders?.() || []) if (s.track?.kind === 'video') try { const p = s.getParameters(); if (!p.encodings?.length) continue; p.degradationPreference = 'maintain-framerate'; Object.assign(p.encodings[0], { maxBitrate: Math.max(1.2e6, Math.min(5e6, 12e6 / n)), maxFramerate: 30, priority: 'high', networkPriority: 'high' }); s.setParameters(p).catch(() => { }); } catch { } };
  const recast = () => { if (!stream || !peer) return; for (const p of roster) if (p.id !== uid && !calls.has(p.pid)) { const c = peer.call(p.pid, stream, { sdpTransform: boost }); if (c) { calls.set(p.pid, c); setTimeout(tune, 700); setTimeout(tune, 3000); } } for (const [pid, c] of calls) if (!roster.some(p => p.pid === pid)) { c.close(); calls.delete(pid); } };
  const cast = s => { for (const c of calls.values()) c.close(); calls.clear(); if (s) for (const t of s.getVideoTracks()) try { t.contentHint = 'motion'; } catch { } stream = on ? s : null; recast(); };
  const wire = () => { peer.on('call', c => { c.answer(undefined, { sdpTransform: boost }); let one = null; c.on('stream', s => { if (one === s.id) return; one = s.id; for (const r of c.peerConnection?.getReceivers?.() || []) try { r.jitterBufferTarget = 180; } catch { } X.tv().remoteStream(s); }); }); peer.on('disconnected', () => { if (peer && !peer.destroyed) try { peer.reconnect(); } catch { } }); };
  const mk = id => { const o = window.BOLA9_PEER || {}; return id ? new Peer(id, o) : new Peer(o); };
  const stop = () => { on = false; host = false; busy = false; cast(null); guests.clear(); roster = []; if (peer) { peer.destroy(); peer = null; } conn = null; code = ''; tv = { kind: 'off' }; for (const d of Object.values(duels)) { d.p = [null, null]; d.on = false; } inv.clear(); if (noite.on || nv) { noite.on = false; nv = null; X.onNight(null); } reset(); limit(0); X.onRoster([]); };
  const lib = () => new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = 'js/peerjs.min.js'; s.onload = ok; s.onerror = () => { const q = document.createElement('script'); q.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'; q.onload = ok; q.onerror = no; document.head.append(q); }; document.head.append(s); });
  async function create(name) {
    if (busy) return; stop(); busy = true; myName = clean(name); try { await lib(); } catch { busy = false; throw 'Não consegui carregar as salas. Vê a tua internet'; }
    return new Promise((ok, no) => {
      let n = 0; const go = () => {
        const c = Array.from({ length: 5 }, () => AZ[Math.random() * AZ.length | 0]).join(''); peer = mk(PRE + c); const tm = setTimeout(() => { if (!on) { stop(); no('O serviço de salas não respondeu. Tenta outra vez'); } }, 15000);
        peer.on('open', () => { if (on) return; clearTimeout(tm); on = host = true; busy = false; code = c; limit(45); people(); X.onState(); ok(c); });
        peer.on('error', e => { if (on) return; clearTimeout(tm); if (e.type === 'unavailable-id' && n++ < 4) { peer.destroy(); go(); } else { stop(); no('Não consegui criar a sala. Tenta outra vez'); } });
        peer.on('connection', k => { let id = null; k.on('data', m => { if (!m || typeof m !== 'object') return; if (!id) { if (m.t !== 'oi') return; const u = String(m.uid || '').slice(0, 20); if (!u) return; if (m.v !== VER) { k.send({ t: 'versao' }); X.toast('Um amigo tem uma versão antiga. Ele que atualize a página', 4200); return; } const old = guests.get(u); if (u === uid || (old && now() - old.seen < 6)) { k.send({ t: 'novo' }); return; } if (!old && guests.size >= 7) { k.send({ t: 'cheia' }); return; } id = u; if (old) old.c.close(); guests.set(id, { c: k, name: clean(m.name), seen: now() }); k.send({ t: 'pronto', v: VER }); people(); const p = X.tv().now(); if (noite.on && nv) k.send({ t: 'noite', v: nv }); if (tv.kind !== 'off') k.send({ t: 'tv', v: tv, pos: p ? p.t : 0 }); if (!old) X.toast(clean(m.name) + ' entrou no bar', 2000); return; } const g = guests.get(id); if (!g || g.c !== k) return; g.seen = now(); if (m.t !== 'oi' && m.t !== 'ping') handle(id, m); }); k.on('close', () => { if (id && guests.get(id)?.c === k) drop(id); }); }); wire();
      }; go();
    });
  }
  async function join(c, name, again) {
    if (busy) return; c = String(c).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); if (c.length !== 5) throw 'O código tem 5 letras ou números'; if (!again) stop(); busy = true; myName = clean(name); try { await lib(); } catch { busy = false; throw 'Não consegui carregar as salas. Vê a tua internet'; }
    return new Promise((ok, no) => {
      let done = false; const fail = x => { if (done) return; done = true; busy = false; clearTimeout(tm); if (!again) stop(); no(x); }, tm = setTimeout(() => fail('Não consegui ligar. Experimentem estar os dois em Wi-Fi'), 15000); if (peer) peer.destroy(); peer = mk(); const mine = peer; wire();
      peer.on('error', e => { if (e.type === 'peer-unavailable') fail('Não há nenhuma sala com esse código'); else if (!done) fail('Não consegui ligar. Tenta outra vez'); });
      peer.on('open', () => { if (conn && conn.open && done) return; const k = conn = mine.connect(PRE + c, { reliable: true, serialization: 'json' }); k.on('open', () => k.send({ t: 'oi', uid, name: myName, v: VER })); k.on('data', m => { if (!done && m.t === 'pronto') { if (m.v !== VER) { fail('Os vossos jogos têm versões diferentes. Atualizem os dois a página'); return; } done = true; busy = false; clearTimeout(tm); on = true; host = false; code = c; tries = 0; seen = now(); X.onState(); ok(c); if (sat) send({ t: 'sit', g: sat }); return; } if (m.t === 'cheia') { fail('A sala está cheia'); return; } if (m.t === 'versao') { fail('Os vossos jogos têm versões diferentes. Atualizem os dois a página'); return; } if (m.t === 'novo') { uid = Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('bola9-uid', uid); } catch { } k.send({ t: 'oi', uid, name: myName, v: VER }); return; } if (conn === k) recv(m); }); k.on('close', () => { if (conn === k && on && !busy) lost(); }); });
    });
  }
  function lost(end) {
    if (!on || host) return; if (end) { stop(); X.toast('Quem criou a sala saiu', 3200); X.toBar(); X.onState(); return; }
    const c = code; if (tries++ < 5) { X.toast('Ligação perdida. A tentar voltar…', 2600); setTimeout(() => { if (on && code === c) join(c, myName, true).catch(() => lost()); }, 1200 * tries); } else { stop(); X.toast('A ligação à sala caiu', 3200); X.toBar(); X.onState(); }
  }
  const leave = () => { if (!on) return; X.onNight(null); if (host) all({ t: 'fim' }); const h = host; setTimeout(() => { stop(); X.onState(); }, h ? 250 : 0); X.toBar(); };
  addEventListener('pagehide', () => { if (on && host) all({ t: 'fim' }); else if (conn) try { conn.close(); } catch { } });
  let last = now(), bt = 0; setInterval(() => { const t = now(), dt = Math.min(1.5, t - last); last = t; if (!on || host) { for (const m of Object.values(mesas)) m.tick(dt); noite.tick(dt); } bt += dt; if (on && bt > 2.5) { bt = 0; if (host) { beat(); for (const [id, g] of guests) if (t - g.seen > 20) drop(id); } else { send({ t: 'ping' }); beat(); if (t - seen > 14 && !busy) { seen = t; lost(); } } } }, 100);
  return { foosG: () => !on || host ? mesas.foos : null, create, join, leave, send, cast, stats: async () => { const o = []; for (const c of peer ? Object.values(peer.connections).flat() : []) if (c.type === 'media') (await c.peerConnection.getStats()).forEach(r => { if (/bound-rtp$/.test(r.type) && r.kind === 'video') o.push([r.type, r.framesPerSecond, r.frameWidth, r.bytesSent || r.bytesReceived]); }); return o; }, get on() { return on; }, get host() { return host; }, get code() { return code; }, get roster() { return roster; }, get uid() { return uid; }, get name() { return myName; }, sit(g) { sat = g; send({ t: 'sit', g }); }, up(g) { sat = null; send({ t: 'leave', g }); }, tvSet(v) { if (on) { if (!host) tv = { ...v, by: uid }; send({ t: 'tv', v }); } }, tvCmd(play) { if (on && !host) { send({ t: 'tvc', play }); setTimeout(beat, 350); } else if (on) { if (tv.by !== uid && guests.has(tv.by)) deliver(tv.by, { t: 'tvc', play }); setTimeout(beat, 350); } } };
};
