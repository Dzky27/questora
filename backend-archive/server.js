'use strict';
/* QUESTORA server v1.1: static files, question API (no answer keys), server-side answer checking,
   room/lobby (Socket.IO), server-scored assessments (pretest/posttest), feedback questionnaire, teacher export. */
const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { exec } = require('child_process');
const { Server } = require('socket.io');

if (Number(process.versions.node.split('.')[0]) < 16) { console.error('\n  QUESTORA membutuhkan Node.js versi 16 atau lebih baru (terpasang: ' + process.versions.node + ').\n  Unduh Node.js LTS di https://nodejs.org\n'); process.exit(1); }
const argv = process.argv.slice(2);
const argPort = (() => { const i = argv.indexOf('--port'); return i >= 0 ? Number(argv[i + 1]) : NaN; })();
const BASE_PORT = argPort || Number(process.env.PORT) || 8000;
let PORT = BASE_PORT;
const MAX_PLAYERS = 60;               // target class size is 52
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOT = __dirname;
const KINDS = ['game', 'pretest', 'posttest', 'feedback'], MODES = ['race', 'quiz', 'puzzle', 'treasure', 'survival', 'defense'];
const FEEDBACK_ITEMS = 5;

const pub = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'questions.public.json'), 'utf8'));
const priv = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'answers.private.json'), 'utf8'));
const QIDS = new Set(pub.questions.map(q => q.id));
const QBYID = Object.fromEntries(pub.questions.map(q => [q.id, q]));

const app = express();
app.set('trust proxy', false);
app.use(express.json({ limit: '50kb' }));
app.disable('x-powered-by');
app.use((req, res, next) => { res.setHeader('Cache-Control', req.path.startsWith('/api') ? 'no-store' : 'no-cache'); res.setHeader('X-Content-Type-Options', 'nosniff'); next(); });

// ---------- helpers ----------
const rooms = new Map();
const clean = (s, n) => String(s ?? '').replace(/[<>&"'`\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const secret = () => crypto.randomBytes(12).toString('hex');
function newCode() {
  for (let t = 0; t < 50; t++) { let c = ''; for (let i = 0; i < 6; i++) c += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)]; if (!rooms.has(c)) return c; }
  throw new Error('no code');
}
const buckets = new Map();
function limited(key, max, windowMs) {
  const now = Date.now(); let b = buckets.get(key);
  if (!b || now > b.reset) { b = { n: 0, reset: now + windowMs }; buckets.set(key, b); }
  return ++b.n > max;
}
setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (now > b.reset) buckets.delete(k); }, 60e3).unref();
const ipOf = req => req.socket?.remoteAddress || 'x';
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function sanitizeSettings(s, prev) {
  s = s || {}; const p = prev || {};
  const subjects = ['all', 'mat', 'bah'], sets = ['all', 'A', 'B'];
  const count = Number.isFinite(Number(s.count)) ? Math.max(0, Math.min(55, Math.round(Number(s.count)))) : (p.count ?? 0);
  return {
    kind: KINDS.includes(s.kind) ? s.kind : (p.kind || 'game'),
    mode: MODES.includes(s.mode) ? s.mode : (p.mode || 'race'),
    subject: subjects.includes(s.subject) ? s.subject : (p.subject || 'all'),
    count, set: sets.includes(s.set) ? s.set : (p.set || 'all'),
    disabledIds: Array.isArray(s.disabledIds) ? s.disabledIds.filter(i => QIDS.has(i)).slice(0, 80) : (p.disabledIds || []),
  };
}
/** Deterministic question paper for an assessment: same ids, same order for every student in the session. */
function buildPaper(settings, seed) {
  const dis = new Set(settings.disabledIds);
  let list = pub.questions.filter(q => !dis.has(q.id) && (settings.subject === 'all' || (settings.subject === 'mat' ? q.subject === 'Matematika' : q.subject !== 'Matematika')) && (settings.set === 'all' || (settings.set === 'A' ? q.number % 2 === 1 : q.number % 2 === 0)));
  const rnd = mulberry32(seed); list = list.map(q => [rnd(), q]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const n = settings.count > 0 ? Math.min(settings.count, list.length) : list.length;
  return list.slice(0, n).map(q => q.id);
}
const percent = (c, t) => (t ? Math.round(c / t * 100) : 0);
const maxScore = correct => 300 * correct + 3500;   // generous plausibility bound for game scores

// ---------- views ----------
const sessionPub = s => s && { id: s.id, kind: s.kind, mode: s.mode, subject: s.subject, count: s.count, set: s.set, startedAt: s.startedAt, total: s.ids?.length || null };
function hostOnline(r) { return (io.sockets.adapter.rooms.get('host:' + r.code)?.size || 0) > 0; }
function studentView(r) {
  return { code: r.code, settings: r.settings, started: r.started, session: sessionPub(r.session), max: MAX_PLAYERS, hostOnline: hostOnline(r),
    players: [...r.players.values()].map(p => ({ sid: p.sid, name: p.name, avatar: p.avatar, ready: p.ready, connected: p.connected })) };
}
function assessSummary(p) { return p.assessLog.map(a => ({ sessionId: a.sessionId, kind: a.kind, correct: a.correct, total: a.total, at: a.at })); }
function hostView(r) {
  const players = [...r.players.values()].map(p => ({ sid: p.sid, name: p.name, avatar: p.avatar, ready: p.ready, connected: p.connected, lastSeen: p.lastSeen, answered: p.answered, correct: p.correct,
    sessAnswered: p.sess.answered, sessCorrect: p.sess.correct, results: p.results, assess: assessSummary(p), assessProgress: r.session?.ids ? Object.keys(p.asAnswers[r.session.id] || {}).length : 0, feedback: !!p.feedbackDone }));
  return { state: studentView(r), players, sessions: r.sessions.map(s => ({ ...sessionPub(s), endedAt: s.endedAt })), stats: r.qstats, feedback: feedbackSummary(r) };
}
function feedbackSummary(r) {
  const fb = [...r.players.values()].filter(p => p.feedback).map(p => p.feedback); if (!fb.length) return { n: 0, avg: [] };
  return { n: fb.length, avg: Array.from({ length: FEEDBACK_ITEMS }, (_, i) => Math.round(fb.reduce((s, a) => s + a[i], 0) / fb.length * 100) / 100) };
}
function pushState(r) {
  io.to(r.code).emit('room:state', studentView(r));
  io.to('host:' + r.code).emit('host:state', hostView(r));
}

// ---------- answer checking ----------
function check(id, answer) {
  const k = priv[id]; if (!k) return null;
  const given = Array.isArray(answer) ? answer : []; let correct = false, detail = null;
  if (k.type === 'matrix') { detail = k.answer.map((a, i) => given[i] === a); correct = given.length === k.answer.length && detail.every(Boolean); }
  else { const g = [...new Set(given.map(String))].sort(), a = [...k.answer].sort(); correct = g.length === a.length && g.every((x, i) => x === a[i]); }
  return { correct, answer: k.answer, keyText: k.keyText, explanation: k.explanation, detail, type: k.type };
}
const roomOf = code => rooms.get(String(code || '').toUpperCase());
const playerOf = (r, pid) => (r && typeof pid === 'string' ? r.players.get(pid) : null);
const hostOk = (r, token) => !!r && typeof token === 'string' && token.length > 10 && crypto.timingSafeEqual(Buffer.from(r.hostToken.padEnd(64)), Buffer.from(token.padEnd(64).slice(0, 64))) && r.hostToken.length <= 64;

app.get('/api/health', (req, res) => res.json({ ok: true, name: 'QUESTORA', questions: pub.questions.length, rooms: rooms.size, maxPlayers: MAX_PLAYERS, port: PORT }));
app.get('/api/ping', (req, res) => res.json({ ok: true, t: Date.now() }));
app.get('/api/questions', (req, res) => res.json(pub));
app.get('/api/lan', (req, res) => res.json({ port: PORT, addresses: lanAddresses().map(a => ({ ...a, url: `http://${a.ip}:${PORT}` })) }));
app.get('/api/teacher/key/:id', (req, res) => {
  const rm = roomOf(req.query.room); if (!hostOk(rm, req.query.token)) return res.status(403).json({ error: 'forbidden' });
  const k = priv[req.params.id]; if (!k) return res.status(404).json({ error: 'unknown' });
  res.json({ answer: k.answer, keyText: k.keyText, explanation: k.explanation, type: k.type });
});
app.post('/api/check', (req, res) => {
  if (limited('chk:' + ipOf(req), 1500, 60e3)) return res.status(429).json({ error: 'terlalu banyak permintaan' });
  const { id, answer, room, pid } = req.body || {};
  if (typeof id !== 'string') return res.status(400).json({ error: 'id' });
  const r = check(id, answer); if (!r) return res.status(404).json({ error: 'unknown question' });
  const rm = room && roomOf(room); const p = playerOf(rm, pid);
  if (rm && p) { // statistics are recorded only for authenticated players of the room
    const q = (rm.qstats[id] ||= { attempts: 0, correct: 0 }); q.attempts++; if (r.correct) q.correct++;
    p.answered++; if (r.correct) p.correct++;
    if (rm.started && rm.session?.kind === 'game') { p.sess.answered++; if (r.correct) p.sess.correct++; }
    rm.touched = Date.now(); pushState(rm);
  }
  res.json(r);
});
// ---- assessments: server stores answers and scores them; correctness is never revealed during the test ----
function assessCtx(req, res) {
  const src = req.method === 'GET' ? req.query : (req.body || {}); const rm = roomOf(src.room); const p = playerOf(rm, src.pid);
  if (!rm || !p) { res.status(403).json({ error: 'room/pemain tidak valid' }); return null; }
  const s = rm.session; if (!rm.started || !s || !s.ids) { res.status(409).json({ error: 'tidak ada asesmen yang berjalan' }); return null; }
  return { rm, p, s, src };
}
function finishAssessment(rm, p, s) {
  let a = p.assessLog.find(x => x.sessionId === s.id); if (a) return a;
  const ans = p.asAnswers[s.id] || {}; let correct = 0;
  for (const id of s.ids) if (ans[id] && check(id, ans[id])?.correct) correct++;
  a = { sessionId: s.id, kind: s.kind, correct, total: s.ids.length, answered: Object.keys(ans).length, at: Date.now() }; p.assessLog.push(a); return a;
}
app.get('/api/assess/state', (req, res) => {
  const c = assessCtx(req, res); if (!c) return; const ans = c.p.asAnswers[c.s.id] || {}; const fin = c.p.assessLog.find(x => x.sessionId === c.s.id);
  res.json({ kind: c.s.kind, ids: c.s.ids, answeredIds: Object.keys(ans), finished: !!fin, result: fin ? { correct: fin.correct, total: fin.total } : null });
});
app.post('/api/assess/answer', (req, res) => {
  if (limited('as:' + ipOf(req), 2000, 60e3)) return res.status(429).json({ error: 'terlalu banyak permintaan' });
  const c = assessCtx(req, res); if (!c) return; const { id, answer } = c.src;
  if (typeof id !== 'string' || !c.s.ids.includes(id)) return res.status(400).json({ error: 'soal bukan bagian dari asesmen ini' });
  if (c.p.assessLog.some(x => x.sessionId === c.s.id)) return res.status(409).json({ error: 'asesmen sudah diselesaikan' });
  const ans = (c.p.asAnswers[c.s.id] ||= {}); const dup = !!ans[id];
  if (!dup) ans[id] = Array.isArray(answer) ? answer.slice(0, 12) : [];   // first answer counts; duplicates ignored
  c.rm.touched = Date.now(); pushState(c.rm);
  res.json({ ok: true, duplicate: dup, answered: Object.keys(ans).length, total: c.s.ids.length });
});
app.post('/api/assess/finish', (req, res) => {
  const c = assessCtx(req, res); if (!c) return; const a = finishAssessment(c.rm, c.p, c.s); pushState(c.rm);
  res.json({ ok: true, correct: a.correct, total: a.total });
});
app.post('/api/feedback', (req, res) => {
  const { room, pid, answers } = req.body || {}; const rm = roomOf(room); const p = playerOf(rm, pid);
  if (!rm || !p) return res.status(403).json({ error: 'room/pemain tidak valid' });
  if (!rm.started || rm.session?.kind !== 'feedback') return res.status(409).json({ error: 'angket belum dibuka guru' });
  if (p.feedback) return res.status(409).json({ error: 'angket sudah diisi' });
  if (!Array.isArray(answers) || answers.length !== FEEDBACK_ITEMS || !answers.every(v => Number.isInteger(v) && v >= 1 && v <= 4)) return res.status(400).json({ error: 'jawaban angket tidak valid' });
  p.feedback = answers; p.feedbackDone = true; pushState(rm); res.json({ ok: true });
});
// ---- teacher export (CSV for Excel / JSON) ----
function exportRows(r) {
  const rows = [];
  for (const p of r.players.values()) {
    for (const a of p.assessLog) { const s = r.sessions.find(x => x.id === a.sessionId); rows.push({ sesi: a.sessionId, jenis: a.kind, game: '', mapel: s?.subject || '', nama: p.name, benar: a.correct, total: a.total, akurasi: percent(a.correct, a.total), skor_dilaporkan: '', catatan: 'dinilai server', waktu: new Date(a.at).toISOString() }); }
    for (const x of p.results) { const s = r.sessions.find(q => q.id === x.sessionId); rows.push({ sesi: x.sessionId, jenis: 'game', game: x.mode, mapel: x.subject, nama: p.name, benar: x.correct, total: x.total, akurasi: percent(x.correct, x.total), skor_dilaporkan: x.score, catatan: x.adjusted ? 'skor/benar disesuaikan server' : 'skor dilaporkan klien', waktu: new Date(x.at).toISOString() }); }
  }
  return rows;
}
const csvCell = v => { v = String(v ?? ''); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
app.get('/api/teacher/export', (req, res) => {
  const rm = roomOf(req.query.room); if (!hostOk(rm, req.query.token)) return res.status(403).json({ error: 'forbidden' });
  const rows = exportRows(rm); const stamp = `questora_${rm.code}`;
  if (req.query.format === 'json') {
    res.setHeader('Content-Disposition', `attachment; filename="${stamp}.json"`);
    return res.json({ room: rm.code, exportedAt: new Date().toISOString(), note: 'Hanya nama panggilan; tanpa data pribadi siswa. Skor game dilaporkan klien; jumlah benar/total dibatasi oleh pengecekan server.', sessions: rm.sessions.map(s => ({ ...sessionPub(s), endedAt: s.endedAt })), rows, questionStats: rm.qstats, feedback: feedbackSummary(rm) });
  }
  const cols = ['sesi', 'jenis', 'game', 'mapel', 'nama', 'benar', 'total', 'akurasi', 'skor_dilaporkan', 'catatan', 'waktu'];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', `attachment; filename="${stamp}.csv"`);
  res.send('\ufeff' + cols.join(',') + '\n' + rows.map(r => cols.map(c => csvCell(r[c])).join(',')).join('\n') + '\n');
});

const BLOCK = /^\/(node_modules|tools|legacy|tests|docs|server\.js|package(-lock)?\.json|data\/answers\.private\.json|data\/build_report\.json|.*\.bat$)/i;
app.use((req, res, next) => { let p; try { p = decodeURIComponent(req.path); } catch { return res.status(400).end(); } return BLOCK.test(p) ? res.status(404).end() : next(); });
app.use(express.static(ROOT, { index: 'index.html', extensions: ['html'], dotfiles: 'ignore' }));
app.use('/api', (req, res) => res.status(404).json({ error: 'not found' }));

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: false }, maxHttpBufferSize: 1e5, pingInterval: 5000, pingTimeout: 6000 });

io.on('connection', socket => {
  let role = null, code = null, pid = null; const ip = socket.handshake.address || 'x';
  const R = () => rooms.get(code);
  const isHost = () => role === 'host' && R();
  socket.on('room:create', (data, ack) => {
    if (limited('mk:' + ip, 30, 60e3)) return ack?.({ ok: false, error: 'Terlalu sering membuat room. Tunggu sebentar.' });
    try {
      const c = newCode(); const hostToken = secret() + secret();
      const r = { code: c, hostToken, settings: sanitizeSettings(data?.settings), players: new Map(), started: false, session: null, sessions: [], sessionSeq: 0, qstats: {}, created: Date.now(), touched: Date.now(), sidSeq: 0 };
      rooms.set(c, r); role = 'host'; code = c; socket.join(c); socket.join('host:' + c);
      ack?.({ ok: true, code: c, hostToken, state: studentView(r), host: hostView(r) }); pushState(r);
    } catch (e) { ack?.({ ok: false, error: 'Gagal membuat room.' }); }
  });
  socket.on('host:resume', (data, ack) => {
    if (limited('rs:' + ip, 30, 60e3)) return ack?.({ ok: false, error: 'Terlalu banyak percobaan.' });
    const r = roomOf(data?.code);
    if (!r || !hostOk(r, data?.hostToken)) return ack?.({ ok: false, error: 'Room tidak ditemukan atau sudah ditutup.' });
    role = 'host'; code = r.code; socket.join(r.code); socket.join('host:' + r.code); ack?.({ ok: true, code: r.code, state: studentView(r), host: hostView(r) }); pushState(r);
  });
  socket.on('room:update', (data, ack) => {
    const r = isHost(); if (!r) return ack?.({ ok: false, error: 'bukan host' });
    const next = sanitizeSettings(data?.settings, r.settings);
    r.settings = next; pushState(r); ack?.({ ok: true });
  });
  socket.on('room:start', (data, ack) => {
    const r = isHost(); if (!r) return ack?.({ ok: false, error: 'bukan host' });
    if (data?.settings) r.settings = sanitizeSettings(data.settings, r.settings);
    const st = r.settings; let ids = null;
    if (st.kind === 'pretest' || st.kind === 'posttest') { ids = buildPaper(st, crypto.randomInt(1, 2 ** 31)); if (!ids.length) return ack?.({ ok: false, error: 'Tidak ada soal aktif untuk pengaturan ini.' }); }
    if (r.started && r.session) r.session.endedAt = Date.now();
    const s = { id: ++r.sessionSeq, kind: st.kind, mode: st.mode, subject: st.subject, count: st.count, set: st.set, ids, startedAt: Date.now(), endedAt: null };
    r.sessions.push(s); r.session = s; r.started = true; r.touched = Date.now();
    r.players.forEach(p => { p.ready = false; p.sess = { answered: 0, correct: 0 }; });
    io.to(r.code).emit('room:started', { settings: st, session: sessionPub(s) }); pushState(r); ack?.({ ok: true, session: sessionPub(s) });
  });
  socket.on('room:end', (data, ack) => {
    const r = isHost(); if (!r) return ack?.({ ok: false });
    if (r.session && r.started) { r.session.endedAt = Date.now(); if (r.session.ids) r.players.forEach(p => { if (Object.keys(p.asAnswers[r.session.id] || {}).length) finishAssessment(r, p, r.session); }); }
    r.started = false; io.to(r.code).emit('room:ended'); pushState(r); ack?.({ ok: true });
  });
  socket.on('room:close', (data, ack) => { const r = isHost(); if (!r) return ack?.({ ok: false }); io.to(r.code).emit('room:closed'); rooms.delete(r.code); ack?.({ ok: true }); });
  socket.on('room:kick', data => {
    const r = isHost(); if (!r) return; const p = [...r.players.values()].find(x => x.sid === data?.sid); if (!p) return;
    if (p.socketId) io.to(p.socketId).emit('room:kicked'); r.players.delete(p.pid); pushState(r);
  });
  socket.on('room:join', (data, ack) => {
    if (limited('jn:' + ip, 300, 60e3)) return ack?.({ ok: false, error: 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.' });
    const r = roomOf(data?.code); if (!r) return ack?.({ ok: false, error: 'Kode room tidak ditemukan. Periksa lagi kodenya.' });
    const name = clean(data?.name, 16); if (!name) return ack?.({ ok: false, error: 'Isi nama panggilan dulu.' });
    let p = playerOf(r, data?.pid);
    if (!p) {
      if (r.players.size >= MAX_PLAYERS) return ack?.({ ok: false, error: 'Room penuh (maksimal ' + MAX_PLAYERS + ' pemain).' });
      let nm = name, n = 2; const used = new Set([...r.players.values()].map(x => x.name.toLowerCase()));
      while (used.has(nm.toLowerCase())) nm = name.slice(0, 13) + ' ' + n++;
      p = { pid: secret(), sid: 'p' + (++r.sidSeq), name: nm, avatar: clean(data?.avatar, 12) || 'hana', ready: false, connected: true, socketId: socket.id, lastSeen: Date.now(), answered: 0, correct: 0, sess: { answered: 0, correct: 0 }, results: [], asAnswers: {}, assessLog: [], feedback: null };
      r.players.set(p.pid, p);
    } else { p.connected = true; p.socketId = socket.id; p.lastSeen = Date.now(); if (data?.avatar) p.avatar = clean(data.avatar, 12) || p.avatar; }
    role = 'player'; code = r.code; pid = p.pid; socket.join(r.code); r.touched = Date.now();
    ack?.({ ok: true, pid: p.pid, sid: p.sid, name: p.name, state: studentView(r) }); pushState(r);
  });
  socket.on('player:ready', v => { const r = R(); const p = playerOf(r, pid); if (!p) return; p.ready = !!v; pushState(r); });
  socket.on('player:avatar', v => { const r = R(); const p = playerOf(r, pid); if (!p) return; p.avatar = clean(v, 12) || p.avatar; pushState(r); });
  socket.on('player:leave', () => { const r = R(); if (r && pid) { r.players.delete(pid); pushState(r); } if (code) socket.leave(code); role = null; pid = null; });
  socket.on('result:submit', (d, ack) => {
    const r = R(); const p = playerOf(r, pid); if (!p || role !== 'player') return ack?.({ ok: false, error: 'tidak terdaftar' });
    const s = r.session; if (!r.started || !s || s.kind !== 'game') return ack?.({ ok: false, error: 'Tidak ada sesi game yang berjalan.' });
    if (p.results.some(x => x.sessionId === s.id)) return ack?.({ ok: false, error: 'Hasil sesi ini sudah dikirim.' });
    const num = (v, m) => Math.max(0, Math.min(m, Math.round(Number(v) || 0)));
    const rc = num(d?.correct, 200), rt = num(d?.total, 200);
    const correct = Math.min(rc, p.sess.correct), total = Math.min(Math.max(rt, correct), p.sess.answered);   // bounded by answers the server actually checked
    const score = Math.min(num(d?.score, 100000), maxScore(correct));
    const adjusted = correct !== rc || total !== rt || score !== num(d?.score, 100000);
    p.results.push({ sessionId: s.id, mode: clean(d?.mode, 12) || s.mode, subject: clean(d?.subject, 4) || s.subject, score, correct, total, reportedCorrect: rc, reportedTotal: rt, outcome: d?.outcome === 'win' ? 'win' : 'lose', at: Date.now(), adjusted });
    pushState(r); ack?.({ ok: true, adjusted });
  });
  socket.on('disconnect', () => {
    const r = R(); if (!r) return;
    if (role === 'player') { const p = r.players.get(pid); if (p && p.socketId === socket.id) { p.connected = false; p.lastSeen = Date.now(); pushState(r); } }
    if (role === 'host') setTimeout(() => { const rr = rooms.get(r.code); if (rr) pushState(rr); }, 300);
  });
});
setInterval(() => { const now = Date.now(); for (const [c, r] of rooms) if (now - r.touched > 6 * 3600e3 && !hostOnline(r)) rooms.delete(c); }, 600e3).unref();

// ---------- LAN address detection ----------
function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) for (const i of list || []) {
    if (!i || i.internal || (i.family !== 'IPv4' && i.family !== 4)) continue;
    const ip = i.address; if (ip.startsWith('169.254.')) continue;                         // link-local (no DHCP)
    const virtual = /vethernet|virtualbox|vmware|docker|wsl|hyper-v|vpn|tailscale|zerotier|loopback|bluetooth/i.test(name) || /^192\.168\.56\./.test(ip);
    const priv192 = /^192\.168\./.test(ip), priv10 = /^10\./.test(ip), priv172 = /^172\.(1[6-9]|2\d|3[01])\./.test(ip);
    out.push({ ip, name, virtual, private: priv192 || priv10 || priv172, rank: (virtual ? 100 : 0) + (priv192 ? 0 : priv10 ? 1 : priv172 ? 2 : 5) });
  }
  out.sort((a, b) => a.rank - b.rank); if (out.length) out[0].primary = !out[0].virtual; return out;
}
function openBrowser(url) {
  const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, () => { });
}
let listening = false;
function startServer(port = BASE_PORT, { open = argv.includes('--open'), quiet = false, tries = 10 } = {}) {
  return new Promise((resolve, reject) => {
    let attempt = 0;
    const tryListen = p => {
      const onErr = e => {
        server.removeListener('listening', onOk);
        if (e.code === 'EADDRINUSE' && attempt < tries) { if (!quiet) console.log(`  Port ${p} sedang dipakai program lain. Mencoba port ${p + 1}...`); attempt++; tryListen(p + 1); }
        else reject(e);
      };
      const onOk = () => {
        server.removeListener('error', onErr); PORT = p; listening = true;
        if (!quiet) {
          console.log('\n  QUESTORA siap!  PLAY SMART. RACE FURTHER.\n');
          console.log('  Di komputer ini : http://localhost:' + PORT);
          const lan = lanAddresses();
          if (!lan.length) console.log('  (Tidak ada alamat jaringan terdeteksi. Hubungkan laptop ke Wi-Fi/hotspot agar siswa bisa bergabung.)');
          lan.forEach(a => console.log(`  Untuk siswa     : http://${a.ip}:${PORT}${a.primary ? '   <- gunakan alamat ini' : a.virtual ? '   (adapter virtual, kemungkinan bukan Wi-Fi)' : ''}`));
          if (p !== BASE_PORT) console.log(`\n  Catatan: port ${BASE_PORT} terpakai, QUESTORA berjalan di port ${p}.`);
          console.log('\n  Jika siswa tidak bisa membuka alamat: izinkan Node.js di Windows Firewall (lihat WINDOWS_SETUP.md).');
          console.log('  Tekan Ctrl+C atau tutup jendela ini untuk berhenti.\n');
        }
        if (open) openBrowser('http://localhost:' + PORT);
        resolve(PORT);
      };
      server.once('error', onErr); server.once('listening', onOk); server.listen(p, '0.0.0.0');
    };
    tryListen(port);
  });
}
function shutdown(signal) {
  if (!listening) process.exit(0);
  console.log(`\n  ${signal || 'Stop'}: menghentikan QUESTORA...`);
  io.close(); server.close(() => { console.log('  Server berhenti dengan bersih.'); process.exit(0); });
  setTimeout(() => process.exit(0), 2500).unref();
}
process.on('SIGINT', () => shutdown('SIGINT')); process.on('SIGTERM', () => shutdown('SIGTERM'));
if (require.main === module) startServer().catch(e => { console.error('\n  Gagal menjalankan server: ' + e.message + (e.code === 'EADDRINUSE' ? '\n  Semua port 8000-8010 terpakai. Tutup program lain atau jalankan: set PORT=9000 && node server.js' : '') + '\n'); process.exit(1); });
module.exports = { check, app, server, io, startServer, lanAddresses, buildPaper, rooms };
