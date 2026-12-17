import { h, toast, modal, fmtNum } from './util.js';
import { store } from './store.js';
import { getSocket, emitAck, loadQuestions, serverOnline, checkAnswerLocal } from './api.js';
import { MODES, MODE } from './modes.js';
import { avatarSrc } from './sprites.js';
import { setNet } from './net.js';
import { histTable } from './main.js';

const KINDS = [['game', 'Game'], ['pretest', 'Pretest'], ['posttest', 'Posttest'], ['feedback', 'Angket']];
const KIND_L = Object.fromEntries(KINDS), SUBJ = { all: 'Campuran', mat: 'Matematika', bah: 'Bahasa Indonesia' };
const S = { sock: null, state: null, host: null, tab: 'room', draft: { kind: 'game', mode: 'race', subject: 'all', count: 0, set: 'all' }, lan: null };
const subs = new Set(); const pub = () => subs.forEach(f => f());
const pct = (c, t) => (t ? Math.round(c / t * 100) : 0);
function apply(host) { S.host = host; S.state = host.state; pub(); }
async function sock() {
  if (S.sock) return S.sock; const s = await getSocket(); S.sock = s; setNet(s.connected ? 'online' : 'reconnecting');
  s.on('host:state', apply); s.on('disconnect', () => setNet('reconnecting')); s.on('connect_error', () => setNet('reconnecting'));
  s.on('connect', () => { setNet('online'); const hr = store.hostRoom; if (hr) s.emit('host:resume', hr, r => { if (r?.ok) apply(r.host); else { store.setHost(null); S.state = S.host = null; pub(); } }); });
  return s;
}
const emit = (ev, d) => emitAck(S.sock, ev, d);
const kpi = (n, t) => h('div', { class: 'stat' }, h('b', {}, n), h('span', {}, t));
const when = t => t ? new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-';

export async function viewTeacher(v) {
  const online = await serverOnline(); const body = h('div', {}); const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const TAB = [['room', 'Sesi'], ['results', 'Hasil'], ['stats', 'Statistik'], ['bank', 'Bank Soal'], ['sum', 'Ringkasan & Ekspor']];
  const paintTabs = () => { tabs.innerHTML = ''; TAB.forEach(([k, t]) => tabs.append(h('button', { class: S.tab === k ? 'on' : '', role: 'tab', 'aria-selected': S.tab === k, onclick: () => { S.tab = k; paintTabs(); paint(); } }, t))); };
  v.append(h('h1', { class: 'page-title' }, 'Dasbor Guru'), h('p', { class: 'page-sub' }, 'Buat sesi, pantau siswa, dan simpan hasilnya.'), tabs, body);
  if (!online) {
    S.tab = 'bank';
    body.append(h('div', { class: 'px-card cream', style: { marginBottom: '12px' } },
      h('h3', { class: 'ui-h' }, 'Mode Rilis Online Statis (Tanpa Server Node.js)'),
      h('p', {}, 'Website ini berjalan mandiri secara online/statis sehingga siswa dapat langsung memainkan keenam mode game dalam mode Solo Adventure maupun Local 2 Player VS tanpa server!'),
      h('p', { class: 'note' }, 'Di bawah ini Ibu/Bapak Guru tetap dapat meninjau seluruh 55 soal latihan beserta kunci dan pembahasannya di tab Bank Soal. Fitur Room Kelas Wi-Fi terpusat dapat digunakan kapan saja secara offline menggunakan START_QUESTORA.bat.'),
      h('div', { class: 'row' },
        h('a', { class: 'px-btn green', href: '#/play?battle=vs2p&mode=race' }, 'Buka Local 2 Player VS ▶'),
        h('a', { class: 'px-btn blue', href: '#/play?battle=solo' }, 'Buka Solo Adventure'))));
  }
  else {
    try { await sock(); if (store.hostRoom && !S.host) { const r = await emitAck(S.sock, 'host:resume', store.hostRoom); if (r?.ok) apply(r.host); else store.setHost(null); } } catch (e) { body.append(h('div', { class: 'px-card' }, e.message)); }
    fetch('api/lan').then(r => r.json()).then(d => { S.lan = d; pub(); }).catch(() => { });
  }
  const staticNotice = b => {
    b.append(h('div', { class: 'px-card cream' },
      h('h3', { class: 'ui-h' }, 'Mode Online Statis Aktif'),
      h('p', {}, 'Tab Room/Hasil terpusat membutuhkan server Wi-Fi lokal (START_QUESTORA.bat). Untuk kegiatan online besok, siswa dapat langsung bermain Solo atau Local 2 Player VS di menu Main, dan Guru dapat memeriksa seluruh 55 soal beserta kunci di tab Bank Soal.'),
      h('button', { class: 'px-btn yellow', onclick: () => { S.tab = 'bank'; paintTabs(); paint(); } }, 'Buka Bank Soal (55 Soal)')));
  };
  const paint = () => {
    body.innerHTML = '';
    if (!online) {
      if (S.tab === 'bank') tBank(body);
      else staticNotice(body);
      return;
    }
    ({ room: tRoom, results: tResults, stats: tStats, bank: tBank, sum: tSummary })[S.tab](body);
  };
  subs.add(paint); paintTabs(); paint();
  return () => subs.delete(paint);
}
const needRoom = b => { b.append(h('div', { class: 'px-card' }, h('p', {}, 'Buat sesi dulu di tab Sesi.'))); };

/* ---------- Sesi ---------- */
function settingsForm(cur, set, locked) {
  const seg = (items, val, fn) => h('div', { class: 'seg' }, items.map(([k, t]) => h('button', { type: 'button', class: String(val) === String(k) ? 'on' : '', disabled: locked, onclick: () => fn(k) }, t)));
  const kind = cur.kind, assess = kind === 'pretest' || kind === 'posttest';
  const counts = assess ? [[10, '10 soal'], [15, '15 soal'], [20, '20 soal'], [30, '30 soal'], [0, 'Semua']] : [[0, 'Tanpa batas'], [5, '5 soal'], [10, '10 soal'], [15, '15 soal'], [20, '20 soal']];
  return h('div', {},
    h('h3', { class: 'ui-h' }, '1. Jenis sesi'), seg(KINDS, kind, k => set({ kind: k, count: (k === 'pretest' || k === 'posttest') ? 15 : 0 })),
    kind === 'game' ? h('div', {}, h('h3', { class: 'ui-h' }, '2. Pilih game'), h('div', { class: 'mode-list' }, MODES.map(m => h('button', { class: 'mode-pick' + (m.id === cur.mode ? ' on' : ''), type: 'button', disabled: locked, onclick: () => set({ mode: m.id }) }, h('img', { src: m.art.startsWith('icon') ? `assets/icons/${m.art}.png` : `assets/sprites/${m.art}.png`, alt: '' }), h('span', {}, h('b', {}, m.name), h('small', {}, m.tagline)))))) : null,
    kind !== 'feedback' ? h('div', {}, h('h3', { class: 'ui-h' }, kind === 'game' ? '3. Mata pelajaran' : '2. Mata pelajaran'), seg([['all', 'Campuran (55)'], ['mat', 'Matematika (30)'], ['bah', 'Bahasa Indonesia (25)']], cur.subject, k => set({ subject: k })),
      h('h3', { class: 'ui-h' }, 'Jumlah soal' + (kind === 'game' ? ' (batas)' : '')), seg(counts, cur.count, k => set({ count: k }))) : null,
    assess ? h('div', {}, h('h3', { class: 'ui-h' }, 'Set soal'), seg([['all', 'Semua soal'], ['A', 'Set A (nomor ganjil)'], ['B', 'Set B (nomor genap)']], cur.set, k => set({ set: k })),
      h('p', { class: 'note' }, 'Hanya ada 55 soal, sehingga pretest dan posttest memakai soal yang sama atau terpisah menjadi Set A/B (tingkat kesulitan kedua set TIDAK dijamin setara). Urutan soal diacak, sama untuk seluruh siswa dalam satu sesi.')) : null,
    kind === 'game' && cur.count > 0 ? h('p', { class: 'note' }, 'Batas soal: game berhenti setelah siswa menjawab sebanyak itu; skor dihitung sederhana (100 poin per jawaban benar).') : null,
    kind === 'feedback' ? h('p', { class: 'note' }, 'Angket berisi 5 pernyataan skala 1–4, anonim (tanpa nama). Pernyataannya bersifat umum; ganti dengan instrumen resmi proposal bila berbeda.') : null);
}
function tRoom(b) {
  const st = S.state;
  if (!st) {
    b.append(h('div', { class: 'px-card' }, settingsForm(S.draft, p => { Object.assign(S.draft, p); pub(); }, false), h('div', { class: 'row', style: { marginTop: '12px' } }, h('button', { class: 'px-btn green big', onclick: create }, 'Buat Room'))),
      h('div', { class: 'px-card cream' }, h('h3', { class: 'ui-h' }, 'Alur kegiatan yang disarankan'), h('ol', { class: 'how' }, h('li', {}, 'Pretest (sesi baru, jenis Pretest)'), h('li', {}, 'Sesi belajar Matematika (Game, mapel Matematika)'), h('li', {}, 'Posttest'), h('li', {}, 'Sesi belajar Bahasa Indonesia (Game, mapel Bahasa Indonesia)'), h('li', {}, 'Angket umpan balik')), h('p', { class: 'note' }, 'Materi IPAS belum ada: tidak ada soal IPAS yang terverifikasi, jadi tidak ada sesi IPAS. Satu room dipakai untuk semua sesi; siswa tidak perlu bergabung ulang.')));
    async function create() { try { const r = await emitAck(S.sock, 'room:create', { settings: { ...S.draft, disabledIds: store.profile.disabledIds } }); if (!r?.ok) return toast(r?.error || 'Gagal', 'bad'); store.setHost({ code: r.code, hostToken: r.hostToken }); apply(r.host); } catch (e) { toast(e.message, 'bad'); } }
    return;
  }
  const H = S.host, players = H.players, ready = players.filter(p => p.ready).length, online = players.filter(p => p.connected).length, sess = st.session;
  const lan = S.lan?.addresses || [];
  const addrs = h('div', {}, lan.length ? lan.map(a => h('span', { class: 'addr' }, `${a.url}/#/join`, h('button', { class: 'px-btn small ghost', style: { margin: 0, padding: '2px 8px', minHeight: '28px' }, onclick: () => copy(a.url + '/#/join') }, 'Salin'), a.primary ? h('small', {}, '← pakai ini') : a.virtual ? h('small', {}, '(adapter virtual)') : null)) : h('p', { class: 'note' }, 'Tidak ada alamat jaringan terdeteksi. Hubungkan laptop ke Wi-Fi atau hotspot yang sama dengan siswa, lalu muat ulang halaman ini.'));
  const running = st.started && sess; const assessRun = running && (sess.kind === 'pretest' || sess.kind === 'posttest');
  b.append(h('div', { class: 'setup-grid' },
    h('div', { class: 'px-card' }, h('div', { class: 'row' }, h('span', { class: 'hud-f' }, 'Kode room'), h('span', { class: 'code-big' }, st.code), h('button', { class: 'px-btn small ghost', onclick: () => copy(st.code) }, 'Salin kode')),
      h('p', {}, h('b', {}, 'Alamat untuk siswa'), ' (siswa harus di Wi-Fi yang sama):'), addrs,
      h('div', { class: 'kpis' }, kpi(`${players.length}/${st.max}`, 'Pemain'), kpi(ready, 'Siap'), kpi(online, 'Online'), kpi(players.length - online, 'Terputus')),
      h('p', { class: 'hud-f' }, running ? `Sesi #${sess.id} berjalan: ${KIND_L[sess.kind]}${sess.kind === 'game' ? ' · ' + MODE[sess.mode].name : ''}${sess.total ? ' · ' + sess.total + ' soal' : ''} · mulai ${when(sess.startedAt)}` : 'Belum ada sesi berjalan'),
      h('div', { class: 'row', style: { margin: '8px 0' } }, h('button', { class: 'px-btn green big', disabled: !players.length, onclick: start }, running ? 'Mulai Sesi Baru ▶' : 'Mulai ▶'), running ? h('button', { class: 'px-btn orange', onclick: () => confirm('Akhiri sesi ini sekarang? Pretest/posttest yang belum selesai dinilai dari jawaban yang sudah masuk.') && emit('room:end').then(() => toast('Sesi diakhiri', 'good')) }, 'Akhiri Sesi') : null,
        h('button', { class: 'px-btn red small', onclick: () => { if (confirm('Tutup room dan keluarkan semua siswa? Ekspor hasil dulu bila perlu.')) emit('room:close').then(() => { store.setHost(null); S.state = S.host = null; pub(); }); } }, 'Tutup Room')),
      h('div', { class: 'players' }, players.map(p => h('div', { class: 'pl' + (p.ready ? ' ready' : '') + (p.connected ? '' : ' off') }, h('img', { src: avatarSrc(p.avatar), alt: '' }), h('div', { style: { flex: 1 } }, h('b', {}, p.name), h('small', {}, !p.connected ? 'terputus' : assessRun ? `${p.assessProgress}/${sess.total} dijawab${p.assess.some(a => a.sessionId === sess.id) ? ' ✔' : ''}` : p.ready ? 'siap' : 'menunggu')), h('button', { class: 'px-btn small ghost', style: { margin: 0, padding: '2px 6px', minHeight: '26px' }, title: 'Keluarkan', 'aria-label': 'Keluarkan ' + p.name, onclick: () => confirm(`Keluarkan ${p.name}?`) && emit('room:kick', { sid: p.sid }) }, 'x')))),
      !players.length ? h('p', { class: 'muted' }, 'Belum ada siswa yang bergabung.') : null),
    h('div', { class: 'px-card cream' }, h('h3', { class: 'ui-h' }, running ? 'Sesi berikutnya' : 'Pengaturan sesi'), settingsForm(st.settings, p => emit('room:update', { settings: { ...st.settings, ...p } }), false),
      h('p', { class: 'note' }, 'Perubahan pengaturan berlaku untuk sesi berikutnya. Game dimainkan sendiri-sendiri di perangkat siswa; belum ada sinkronisasi real-time antar siswa.'))));
  function start() {
    const ns = players.filter(p => !p.ready).length; if (ns && !confirm(`${ns} siswa belum menekan Siap. Tetap mulai?`)) return;
    emit('room:start', { settings: st.settings }).then(r => r?.ok ? toast('Sesi dimulai', 'good') : toast(r?.error || 'Gagal memulai', 'bad'));
  }
}
function copy(t) { (navigator.clipboard?.writeText(t) || Promise.reject()).then(() => toast('Disalin: ' + t, 'good')).catch(() => { prompt('Salin teks ini:', t); }); }

/* ---------- Hasil ---------- */
function tResults(b) {
  if (!S.host) return needRoom(b); const H = S.host;
  const sessions = [...H.sessions].reverse();
  b.append(h('div', { class: 'px-card' }, h('h2', { class: 'ui-h' }, 'Hasil per sesi'), !sessions.length ? h('p', {}, 'Belum ada sesi yang dimulai.') : sessions.map(s => {
    const label = `Sesi #${s.id} · ${KIND_L[s.kind]}${s.kind === 'game' ? ' · ' + MODE[s.mode].name : ''} · ${SUBJ[s.subject]}${s.total ? ' · ' + s.total + ' soal' : ''}`;
    let rows = [];
    if (s.kind === 'pretest' || s.kind === 'posttest') rows = H.players.flatMap(p => p.assess.filter(a => a.sessionId === s.id).map(a => ({ name: p.name, c: a.correct, t: a.total, score: null })));
    else if (s.kind === 'game') rows = H.players.flatMap(p => p.results.filter(r => r.sessionId === s.id).map(r => ({ name: p.name, c: r.correct, t: r.total, score: r.score, adj: r.adjusted, out: r.outcome })));
    rows.sort((a, c) => (c.score ?? pct(c.c, c.t)) - (a.score ?? pct(a.c, a.t)));
    return h('details', { open: s.id === H.sessions.at(-1)?.id, style: { margin: '8px 0' } }, h('summary', { class: 'ui-h' }, `${label} — ${rows.length} hasil masuk`),
      s.kind === 'feedback' ? h('p', {}, `Angket terkumpul: ${H.feedback.n}. Lihat tab Ringkasan.`) : rows.length ? h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ['#', 'Siswa', 'Benar/Total', 'Akurasi', s.kind === 'game' ? 'Skor (dilaporkan klien)' : 'Skor', ''].map(t => h('th', {}, t)))),
        h('tbody', {}, rows.map((r, i) => h('tr', {}, h('td', { class: 'num' }, i + 1), h('td', {}, r.name), h('td', { class: 'num' }, `${r.c}/${r.t}`), h('td', { class: 'num' }, pct(r.c, r.t) + '%'), h('td', { class: 'num' }, r.score == null ? pct(r.c, r.t) : fmtNum(r.score)), h('td', {}, r.adj ? h('span', { class: 'tag soft', title: 'Server membatasi angka yang dilaporkan klien' }, 'disesuaikan') : '')))))) : h('p', { class: 'muted' }, 'Belum ada hasil.'));
  })), prePost(H),
    h('p', { class: 'note' }, 'Game: "benar/total" dibatasi oleh jawaban yang benar-benar dicek server; skor game dilaporkan perangkat siswa dan dibatasi batas kewajaran, bukan dihitung ulang server. Pretest/posttest dinilai penuh oleh server.'));
}
function prePost(H) {
  const rows = H.players.map(p => { const pre = [...p.assess].reverse().find(a => a.kind === 'pretest'), post = [...p.assess].reverse().find(a => a.kind === 'posttest'); return { name: p.name, pre: pre && pct(pre.correct, pre.total), post: post && pct(post.correct, post.total) }; }).filter(r => r.pre != null || r.post != null);
  if (!rows.length) return null;
  const both = rows.filter(r => r.pre != null && r.post != null); const avg = a => a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : '-';
  return h('div', { class: 'px-card' }, h('h2', { class: 'ui-h' }, 'Pretest vs Posttest (nilai 0–100)'), h('div', { class: 'kpis' }, kpi(avg(rows.filter(r => r.pre != null).map(r => r.pre)), 'Rata-rata pretest'), kpi(avg(rows.filter(r => r.post != null).map(r => r.post)), 'Rata-rata posttest'), kpi(both.length ? (avg(both.map(r => r.post - r.pre)) > 0 ? '+' : '') + avg(both.map(r => r.post - r.pre)) : '-', 'Selisih rata-rata (siswa lengkap)'), kpi(both.length, 'Siswa mengerjakan keduanya')),
    h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ['Siswa', 'Pretest', 'Posttest', 'Selisih'].map(t => h('th', {}, t)))), h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, r.name), h('td', { class: 'num' }, r.pre ?? '-'), h('td', { class: 'num' }, r.post ?? '-'), h('td', { class: 'num' }, r.pre != null && r.post != null ? (r.post - r.pre > 0 ? '+' : '') + (r.post - r.pre) : '-'))))),
    h('p', { class: 'note' }, 'Peringatan: selisih ini hanya gambaran sederhana. Tanpa kelompok pembanding, dengan soal yang sama/terbatas (55 soal) dan jumlah siswa kecil, angka ini TIDAK membuktikan peningkatan belajar secara statistik.'));
}

/* ---------- Statistik ---------- */
async function tStats(b) {
  const data = await loadQuestions(); if (b.children.length) return; if (!S.host) return needRoom(b); const H = S.host;
  const pl = H.players.filter(p => p.answered > 0).sort((a, c) => (c.correct / c.answered) - (a.correct / a.answered));
  const tot = H.players.reduce((s, p) => s + p.answered, 0), cor = H.players.reduce((s, p) => s + p.correct, 0);
  const qs = Object.entries(H.stats).map(([id, x]) => ({ id, ...x, pct: x.attempts ? x.correct / x.attempts : 0 })).sort((a, c) => a.pct - c.pct);
  const bySub = { Matematika: [0, 0], 'Bahasa Indonesia': [0, 0] }; qs.forEach(x => { const q = data.byId[x.id]; if (q) { bySub[q.subject][0] += x.correct; bySub[q.subject][1] += x.attempts; } });
  b.append(h('div', { class: 'kpis' }, kpi(H.players.length, 'Siswa'), kpi(tot, 'Jawaban tercatat (latihan/game)'), kpi(tot ? pct(cor, tot) + '%' : '-', 'Akurasi kelas'), kpi(qs.length, 'Soal dikerjakan')),
    h('div', { class: 'kpis', style: { marginTop: '8px' } }, kpi(bySub.Matematika[1] ? pct(...bySub.Matematika) + '%' : '-', 'Akurasi Matematika'), kpi(bySub['Bahasa Indonesia'][1] ? pct(...bySub['Bahasa Indonesia']) + '%' : '-', 'Akurasi B. Indonesia')),
    h('div', { class: 'setup-grid', style: { marginTop: '12px' } },
      h('div', { class: 'px-card' }, h('h3', { class: 'ui-h' }, 'Akurasi per siswa'), pl.length ? h('table', { class: 'tbl' }, h('tbody', {}, pl.map(p => { const a = pct(p.correct, p.answered); return h('tr', {}, h('td', {}, p.name), h('td', {}, h('div', { class: 'pbar ' + (a < 40 ? 'low' : a < 70 ? 'mid' : '') }, h('i', { style: { width: a + '%' } }))), h('td', { class: 'num' }, `${a}% (${p.correct}/${p.answered})`)); }))) : h('p', {}, 'Belum ada jawaban.')),
      h('div', { class: 'px-card' }, h('h3', { class: 'ui-h' }, 'Soal paling sulit (akurasi terendah)'), qs.length ? h('table', { class: 'tbl' }, h('tbody', {}, qs.slice(0, 10).map(x => { const q = data.byId[x.id]; return h('tr', {}, h('td', {}, `${q.subject === 'Matematika' ? 'MTK' : 'BIN'} ${q.number}`), h('td', {}, h('div', { class: 'pbar ' + (x.pct < .4 ? 'low' : x.pct < .7 ? 'mid' : '') }, h('i', { style: { width: Math.round(x.pct * 100) + '%' } }))), h('td', { class: 'num' }, `${Math.round(x.pct * 100)}% (${x.correct}/${x.attempts})`)); }))) : h('p', {}, 'Belum ada data.'))),
    h('p', { class: 'note' }, 'Statistik ini dihitung server dari jawaban game/latihan siswa yang sudah login ke room. Jawaban pretest/posttest dinilai terpisah (tab Hasil) dan tidak masuk statistik ini.'));
}

/* ---------- Bank soal ---------- */
async function tBank(b) {
  const data = await loadQuestions(); if (b.children.length) return; const dis = new Set(store.profile.disabledIds); let fs = 'all', ft = 'all';
  const list = h('div', {}), fil = h('div', { class: 'row' }), cnt = h('span', { class: 'chip' });
  const persist = () => { store.profile.disabledIds = [...dis]; store.save(); if (S.state && S.sock) S.sock.emit('room:update', { settings: { ...S.state.settings, disabledIds: [...dis] } }); };
  function draw() {
    list.innerHTML = ''; cnt.textContent = `Aktif: ${data.questions.length - dis.size}/55`;
    data.questions.filter(q => (fs === 'all' || (fs === 'mat' ? q.subject === 'Matematika' : q.subject !== 'Matematika')) && (ft === 'all' || q.type === ft)).forEach(q => {
      const first = (q.stem.find(x => x.t === 'p')?.v || '').slice(0, 110);
      list.append(h('div', { class: 'qm-row' + (dis.has(q.id) ? ' off' : '') }, h('input', { type: 'checkbox', checked: !dis.has(q.id), 'aria-label': 'Aktifkan ' + q.id, onchange: e => { e.target.checked ? dis.delete(q.id) : dis.add(q.id); persist(); draw(); } }), h('img', { class: 'snap', src: q.snapshot, style: { width: '76px', height: '40px', objectFit: 'cover', objectPosition: 'top' }, alt: '' }),
        h('div', {}, h('b', {}, `${q.subject} · Soal ${q.number}`), ' ', h('span', { class: 'tag soft' }, q.type === 'single' ? 'pilihan ganda' : q.type === 'multi' ? 'pilih >1' : 'benar/salah'), h('div', { style: { fontSize: '14px' } }, first + '…')), h('span', { class: 'hud-f' }, 'hal. ' + q.sourcePage), h('button', { class: 'px-btn small ghost', onclick: () => preview(q) }, 'Lihat')));
    });
  }
  async function preview(q) {
    const box = h('div', {}, h('img', { class: 'src-snap', src: q.snapshot, alt: 'Soal asli' })); const hr = store.hostRoom;
    let shown = false;
    if (hr) { try { const r = await (await fetch(`api/teacher/key/${q.id}?room=${hr.code}&token=${hr.hostToken}`)).json(); if (r.keyText) { shown = true; box.append(h('p', { class: 'note' }, h('b', {}, 'Kunci: '), r.keyText), h('details', { open: true }, h('summary', {}, 'Pembahasan'), r.explanation.map(p => h('p', {}, p)))); } } catch { } }
    if (!shown) {
      const k = checkAnswerLocal(q.id, []);
      if (k?.keyText) box.append(h('p', { class: 'note' }, h('b', {}, 'Kunci: '), k.keyText), h('details', { open: true }, h('summary', {}, 'Pembahasan'), (k.explanation || []).map(p => h('p', {}, p))));
    }
    modal(box, { title: `${q.subject} · Soal ${q.number} (${q.id})`, wide: true });
  }
  const seg = (items, get, set) => h('div', { class: 'seg' }, items.map(([k, t]) => h('button', { class: get() === k ? 'on' : '', onclick: e => { set(k); [...e.currentTarget.parentNode.children].forEach(x => x.classList.toggle('on', x === e.currentTarget)); draw(); } }, t)));
  fil.append(seg([['all', 'Semua'], ['mat', 'Matematika'], ['bah', 'Bahasa Indonesia']], () => fs, k => fs = k), seg([['all', 'Semua tipe'], ['single', 'Pilihan ganda'], ['multi', 'Pilih >1'], ['matrix', 'Benar/Salah']], () => ft, k => ft = k), cnt);
  b.append(h('div', { class: 'px-card' }, h('h2', { class: 'ui-h' }, 'Bank soal (55 soal latihan)'), h('p', {}, 'Hilangkan centang untuk menonaktifkan soal (berlaku untuk game, pretest, dan posttest sesi berikutnya). Soal asli ditampilkan apa adanya dari PDF; isi soal tidak dapat diubah di sini.'), fil, list)); draw();
}

/* ---------- Ringkasan & ekspor ---------- */
function tSummary(b) {
  if (!S.host) return needRoom(b); const H = S.host, hr = store.hostRoom;
  const total = H.players.length, finished = {};
  const rows = H.sessions.map(s => {
    let done = 0;
    if (s.kind === 'game') done = H.players.filter(p => p.results.some(r => r.sessionId === s.id)).length;
    else if (s.kind === 'pretest' || s.kind === 'posttest') done = H.players.filter(p => p.assess.some(a => a.sessionId === s.id)).length;
    return h('tr', {}, h('td', {}, '#' + s.id), h('td', {}, KIND_L[s.kind]), h('td', {}, s.kind === 'game' ? MODE[s.mode].name : '-'), h('td', {}, s.kind === 'feedback' ? '-' : SUBJ[s.subject]), h('td', { class: 'num' }, s.total || (s.count || '-')), h('td', {}, `${when(s.startedAt)} – ${s.endedAt ? when(s.endedAt) : 'berjalan'}`), h('td', { class: 'num' }, s.kind === 'feedback' ? H.feedback.n : done + '/' + total));
  });
  const fb = H.feedback;
  b.append(h('div', { class: 'px-card' }, h('h2', { class: 'ui-h' }, 'Ringkasan sesi'), H.sessions.length ? h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ['Sesi', 'Jenis', 'Game', 'Mapel', 'Soal', 'Waktu', 'Selesai/Terkirim'].map(t => h('th', {}, t)))), h('tbody', {}, rows))) : h('p', {}, 'Belum ada sesi.'),
    h('div', { class: 'kpis', style: { marginTop: '10px' } }, kpi(total, 'Siswa terdaftar'), kpi(H.players.filter(p => p.connected).length, 'Online sekarang'), kpi(H.sessions.length, 'Sesi'), kpi(H.players.filter(p => p.answered).length, 'Siswa yang menjawab'))),
    fb.n ? h('div', { class: 'px-card' }, h('h2', { class: 'ui-h' }, `Angket umpan balik (${fb.n} responden, skala 1–4)`), h('table', { class: 'tbl' }, h('tbody', {}, fb.avg.map((a, i) => h('tr', {}, h('td', {}, 'Pernyataan ' + (i + 1)), h('td', {}, h('div', { class: 'pbar' }, h('i', { style: { width: a / 4 * 100 + '%' } }))), h('td', { class: 'num' }, a.toFixed(2)))))), h('p', { class: 'note' }, 'Anonim, tanpa nama siswa.')) : null,
    h('div', { class: 'px-card cream' }, h('h2', { class: 'ui-h' }, 'Ekspor hasil'), h('p', {}, 'Berkas berisi nama panggilan saja (tanpa data pribadi). CSV bisa dibuka di Excel.'), h('div', { class: 'row' }, h('button', { class: 'px-btn green', onclick: () => dl('csv') }, 'Unduh CSV'), h('button', { class: 'px-btn blue', onclick: () => dl('json') }, 'Unduh JSON')),
      h('p', { class: 'note' }, 'Simpan ekspor sebelum menutup room atau mematikan server: data hanya ada di memori server dan hilang saat server berhenti.')));
  async function dl(fmt) {
    try { const r = await fetch(`api/teacher/export?room=${hr.code}&token=${hr.hostToken}&format=${fmt}`); if (!r.ok) throw new Error('Ekspor gagal'); const blob = await r.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `questora_${hr.code}.${fmt}`; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('Berkas diunduh', 'good'); } catch (e) { toast(e.message, 'bad'); }
  }
}
