import { h, $, toast, spr, fmtNum } from './util.js';
import { store } from './store.js';
import { getSocket, emitAck, serverOnline } from './api.js';
import { AVATARS, AVATAR_NAMES, avatarSrc } from './sprites.js';
import { MODE } from './modes.js';
import { SUBJECT_LABEL } from './pool.js';
import { session } from './play.js';
import { setNet } from './net.js';

let sock = null, state = null; const subs = new Set();
const go = p => { location.hash = '#/' + p; };
export const roomState = () => state;
export const KIND_LABEL = { game: 'Game', pretest: 'Pretest', posttest: 'Posttest', feedback: 'Angket umpan balik' };
function setState(s) { state = s; if (store.room && s) { store.room.disabledIds = s.settings.disabledIds || []; store.setRoom(store.room); } subs.forEach(f => f(s)); }
/** Open the right screen for a session the teacher started. */
export function enterSession(settings, sess) {
  if (!store.room) return;
  const kind = sess?.kind || settings.kind || 'game';
  if (kind === 'pretest' || kind === 'posttest') { session.assess = { sessionId: sess.id, kind }; go('asesmen'); }
  else if (kind === 'feedback') go('angket');
  else { session.pending = { mode: sess?.mode || settings.mode, subject: sess?.subject || settings.subject, difficulty: 'normal', opponent: 'robot', limit: Number(sess?.count || settings.count || 0) }; go('game'); }
}
async function ensureSocket() {
  if (sock) return sock; sock = await getSocket(); setNet(sock.connected ? 'online' : 'reconnecting');
  sock.on('room:state', setState);
  sock.on('room:started', ({ settings, session: sess }) => { if (!store.room) return; toast('Guru memulai: ' + (KIND_LABEL[sess?.kind] || 'sesi') + '!', 'good'); enterSession(settings, sess); });
  sock.on('room:ended', () => toast('Guru mengakhiri sesi.'));
  const drop = msg => { toast(msg, 'bad'); store.setRoom(null); setState(null); if (/^#\/(lobby|asesmen|angket)/.test(location.hash)) go('join'); };
  sock.on('room:closed', () => drop('Room ditutup oleh guru.')); sock.on('room:kicked', () => drop('Kamu dikeluarkan dari room.'));
  sock.on('disconnect', () => setNet('reconnecting')); sock.on('connect_error', () => setNet('reconnecting'));
  sock.io.on('reconnect_attempt', () => setNet('reconnecting'));
  sock.on('connect', () => { setNet('online'); if (store.room) sock.emit('room:join', { code: store.room.code, pid: store.room.pid, name: store.room.name, avatar: store.profile.avatar }, r => { if (r?.ok) setState(r.state); else { toast(r?.error || 'Room tidak tersedia lagi.', 'bad'); store.setRoom(null); setState(null); if (/^#\/(lobby|asesmen|angket)/.test(location.hash)) go('join'); } }); });
  return sock;
}
export async function initRoomListener() { if (store.room) { try { await ensureSocket(); } catch { setNet('reconnecting'); } } }

export function viewJoin(v, params) {
  const p = store.profile; let av = p.avatar;
  const name = h('input', { class: 'px-in', maxlength: 16, value: p.name, placeholder: 'Nama panggilan (bukan nama lengkap)', 'aria-label': 'Nama panggilan', autocomplete: 'off' });
  const code = h('input', { class: 'px-in code-in', maxlength: 6, value: (params.code || '').toUpperCase(), placeholder: 'KODE', 'aria-label': 'Kode room', autocomplete: 'off', autocapitalize: 'characters' });
  const status = h('div', { class: 'hud-f' }, h('span', { class: 'status-dot' }), 'Mengecek server…');
  const picks = h('div', { class: 'av-pick' }, AVATARS.map(a => h('button', { type: 'button', class: a === av ? 'on' : '', 'aria-label': AVATAR_NAMES[a], onclick: e => { av = a; [...picks.children].forEach(b => b.classList.toggle('on', b === e.currentTarget)); } }, h('img', { src: avatarSrc(a), alt: AVATAR_NAMES[a] }))));
  const btn = h('button', { class: 'px-btn green big', onclick: join }, 'Gabung ▶'); const err = h('p', { class: 'note', hidden: true, role: 'alert' });
  const check = async () => {
    const t0 = performance.now(); const ok = await serverOnline(true); const ms = Math.round(performance.now() - t0);
    status.innerHTML = '';
    status.append(h('span', { class: 'status-dot' + (ok ? ' on' : '') }), ok ? `Terhubung ke server kelas (${ms} ms)` : 'Mode Online Statis aktif: Room Wi-Fi guru tidak terdeteksi. Kamu tetap bisa langsung bermain Solo atau Local 2 Player VS di menu Main!');
    btn.disabled = !ok;
  };
  check();
  async function join() {
    err.hidden = true; const nm = name.value.trim(), c = code.value.trim().toUpperCase();
    if (!nm) { err.textContent = 'Isi nama panggilan dulu.'; err.hidden = false; return; } if (c.length !== 6) { err.textContent = 'Kode room terdiri dari 6 karakter.'; err.hidden = false; return; }
    btn.disabled = true;
    try {
      const s = await ensureSocket(); const r = await Promise.race([emitAck(s, 'room:join', { code: c, name: nm, avatar: av }), new Promise(res => setTimeout(() => res({ ok: false, error: 'Server tidak menjawab. Periksa koneksi Wi-Fi lalu coba lagi.' }), 8000))]);
      if (!r?.ok) { err.textContent = r?.error || 'Gagal bergabung.'; err.hidden = false; btn.disabled = false; return; }
      if (r.name !== nm) toast(`Nama "${nm}" sudah dipakai, kamu menjadi "${r.name}".`);
      p.name = r.name; p.avatar = av; store.save(); store.setRoom({ code: c, pid: r.pid, sid: r.sid, name: r.name, disabledIds: r.state.settings.disabledIds || [] }); setState(r.state); go('lobby');
    } catch (e) { err.textContent = e.message || 'Tidak bisa terhubung ke server.'; err.hidden = false; btn.disabled = false; }
  }
  [name, code].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') join(); }));
  v.append(h('h1', { class: 'page-title' }, 'Gabung Room Kelas'), h('p', { class: 'page-sub' }, 'Minta kode 6 karakter dari gurumu.'),
    h('div', { class: 'setup-grid' }, h('div', { class: 'px-card' }, h('label', { class: 'fld' }, 'Nama panggilan', name), h('label', { class: 'fld', style: { marginTop: '8px' } }, 'Kode room', code), h('p', { class: 'ui-h' }, 'Karakter'), picks, err, h('div', { class: 'row', style: { marginTop: '10px' } }, btn, h('button', { class: 'px-btn small ghost', onclick: check }, 'Cek koneksi'), h('a', { class: 'px-btn orange', href: '#/play?battle=vs2p&mode=race' }, 'Main Local 2P VS ▶')), status),
      h('div', { class: 'px-card cream' }, h('h3', { class: 'ui-h' }, 'Cara bergabung'), h('ol', { class: 'how' }, h('li', {}, 'Pastikan perangkat terhubung ke Wi-Fi yang sama dengan laptop guru.'), h('li', {}, 'Buka alamat yang ditunjukkan guru, misalnya http://192.168.1.10:8000'), h('li', {}, 'Isi nama panggilan dan kode room, lalu tekan Gabung.'), h('li', {}, 'Tekan SIAP di lobi dan tunggu guru memulai.')), h('p', { class: 'note' }, 'Gunakan nama panggilan saja. Jangan memakai nama lengkap, alamat, atau nomor telepon.'), store.room ? h('a', { class: 'px-btn blue', href: '#/lobby' }, 'Kembali ke lobi room ' + store.room.code) : null)));
}

export async function viewLobby(v) {
  if (!store.room) { go('join'); return; }
  try { await ensureSocket(); } catch (e) { v.append(h('div', { class: 'px-card' }, e.message)); return; }
  const box = h('div', {}); v.append(box);
  function paint() {
    box.innerHTML = ''; if (!state) { box.append(h('div', { class: 'px-card' }, h('p', {}, 'Menghubungkan ke room…'))); return; }
    const me = state.players.find(x => x.sid === store.room.sid); const readyN = state.players.filter(x => x.ready).length; const st = state.settings, sess = state.session;
    const what = st.kind === 'game' ? `Game ${MODE[st.mode].name}` : KIND_LABEL[st.kind];
    box.append(h('h1', { class: 'page-title' }, 'Lobi Room'),
      !state.hostOnline ? h('p', { class: 'note', role: 'status' }, 'Guru sedang tidak terhubung. Tunggu sebentar, sesi akan lanjut saat guru kembali.') : null,
      h('div', { class: 'setup-grid' },
        h('div', { class: 'px-card' }, h('div', { class: 'row' }, h('span', { class: 'hud-f' }, 'Kode room'), h('span', { class: 'code-big' }, state.code)),
          h('p', {}, h('b', {}, 'Host: '), 'Guru', ' · ', h('b', {}, 'Sesi: '), what, ' · ', h('b', {}, 'Mapel: '), SUBJECT_LABEL[st.subject]),
          h('p', { class: 'hud-f' }, `${state.players.length}/${state.max} pemain · ${readyN} siap`),
          h('div', { class: 'players' }, state.players.map(pl => h('div', { class: 'pl' + (pl.ready ? ' ready' : '') + (pl.connected ? '' : ' off') }, h('img', { src: avatarSrc(pl.avatar), alt: '' }), h('div', {}, h('b', {}, pl.name, pl.sid === store.room.sid ? h('span', { class: 'you' }, ' KAMU') : ''), h('small', {}, !pl.connected ? 'terputus' : pl.ready ? 'siap' : 'menunggu'))))),
          h('div', { class: 'row', style: { marginTop: '12px' } }, state.started && sess ? h('button', { class: 'px-btn yellow big', onclick: () => enterSession(st, sess) }, 'Ikut sesi sekarang ▶') : null,
            h('button', { class: 'px-btn ' + (me?.ready ? 'orange' : 'green') + ' big', onclick: () => sock.emit('player:ready', !me?.ready) }, me?.ready ? 'Batal Siap' : 'Aku Siap!'),
            h('button', { class: 'px-btn ghost', onclick: () => { sock.emit('player:leave'); store.setRoom(null); setState(null); go('join'); } }, 'Keluar Room'))),
        h('div', { class: 'px-card cream' }, h('h3', { class: 'ui-h' }, state.started ? 'Sesi sedang berjalan' : 'Menunggu guru'), h('p', {}, 'Saat guru menekan Mulai, sesi terbuka otomatis di perangkatmu. Game dimainkan sendiri-sendiri di perangkat masing-masing; hasilnya dikirim ke guru.'),
          h('p', { class: 'note' }, 'Catatan jujur: sinkronisasi pertandingan real-time antar-pemain belum tersedia. Yang aktif: room, daftar pemain, status siap, peluncuran sesi serentak, pretest/posttest yang dinilai server, laporan hasil, dan statistik jawaban.'),
          h('div', { class: 'row' }, h('a', { class: 'px-btn blue', href: '#/play?mode=' + (st.mode || 'race') }, 'Latihan dulu'), h('a', { class: 'px-btn ghost', href: '#/profile' }, 'Profil')))));
  }
  subs.add(paint); paint();
  if (sock.connected) sock.emit('room:join', { code: store.room.code, pid: store.room.pid, name: store.room.name, avatar: store.profile.avatar }, r => { if (r?.ok) setState(r.state); else { store.setRoom(null); go('join'); toast(r?.error || 'Room tidak tersedia', 'bad'); } });
  return () => subs.delete(paint);
}
