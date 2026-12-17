import { $, $$, h, icon, fmtNum, toast } from './util.js';
import { store, BADGES } from './store.js';
import { MODES, MODE, WORKSHOP } from './modes.js';
import { AVATARS, AVATAR_NAMES, avatarSrc } from './sprites.js';
import { serverOnline } from './api.js';
import { sfx } from './audio.js';
import { viewJoin, viewLobby, initRoomListener } from './room.js';
import { viewTeacher } from './teacher.js';
import { viewAssess, viewFeedback } from './assess.js';
import { net, onNet } from './net.js';
import { viewSetup, viewGame, viewResults } from './play.js';

const routes = {
  '': viewLanding,
  world: viewWorld,
  play: viewSetup,
  game: viewGame,
  results: viewResults,
  join: viewJoin,
  lobby: viewLobby,
  qa: viewQA,
  profile: viewProfile,
  teacher: viewTeacher,
  about: viewAbout,
  asesmen: viewAssess,
  angket: viewFeedback,
};

let cleanup = null;
export function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs = ''] = raw.split('?');
  return { name: path.split('/')[0], params: Object.fromEntries(new URLSearchParams(qs)) };
}

async function render() {
  if (cleanup) {
    try { cleanup(); } catch (e) { console.error(e); }
    cleanup = null;
  }
  const { name, params } = parseHash();
  const fn = routes[name] ?? viewLanding;
  const root = $('#app');
  root.innerHTML = '';
  const view = h('div', { class: 'view-enter' });
  root.append(view);
  $$('.nav a').forEach(a => a.classList.toggle('on',
    a.dataset.r === (routes[name] ? name : '') ||
    (name === 'game' && a.dataset.r === 'play') ||
    (name === 'results' && a.dataset.r === 'play') ||
    ((name === 'lobby' || name === 'asesmen' || name === 'angket') && a.dataset.r === 'join')));
  $('#nav').classList.remove('open');
  $('#navToggle').setAttribute('aria-expanded', 'false');
  topStats();
  window.scrollTo(0, 0);
  try {
    const c = await fn(view, params);
    if (typeof c === 'function') cleanup = c;
  } catch (e) {
    console.error(e);
    view.append(h('div', { class: 'px-card' }, h('h2', { class: 'ui-h' }, 'Ups, ada masalah'), h('p', {}, e.message || String(e))));
  }
}

function topStats() {
  const p = store.profile, s = $('#topStats');
  s.innerHTML = '';
  if (store.room || store.hostRoom) {
    const on = net.status === 'online';
    s.append(h('span', { class: 'net-chip' + (on ? '' : ' off'), role: 'status', title: on ? 'Terhubung ke server' : 'Menyambung ulang ke server…' }, h('i'), on ? 'Terhubung' : 'Terputus'));
  }
  s.append(
    h('span', { class: 'chip', title: 'Level' }, 'LV ' + store.level),
    h('span', { class: 'chip', title: 'Koin' }, h('img', { class: 'ico', src: 'assets/sprites/coin_0.png', alt: '' }), fmtNum(p.coins)),
    h('button', {
      class: 'px-btn small ghost',
      onclick: () => {
        p.muted = !p.muted;
        store.save();
        toast(p.muted ? 'Suara dimatikan' : 'Suara dinyalakan');
        sfx('click');
        topStats();
      },
      'aria-label': p.muted ? 'Nyalakan suara' : 'Matikan suara',
    }, icon(p.muted ? 'mute' : 'sound'))
  );
}

export function go(path) { location.hash = '#/' + path; }

/* ---------------- Landing ---------------- */
function viewLanding(v) {
  v.append(
    h('section', { class: 'hero' },
      h('div', {},
        h('img', { class: 'hero-logo pix', src: 'assets/brand/logo.png', alt: 'QUESTORA' }),
        h('h1', {}, 'Play Smart. Race Further.'),
        h('p', {}, 'QUESTORA mengubah soal latihan TKA Matematika dan Bahasa Indonesia kelas 6 menjadi petualangan arcade: balapan split-screen 2 pemain, duel kuis, teka-teki, perburuan harta, bertahan hidup, dan pertahanan menara.'),
        h('div', { class: 'row' },
          h('a', { class: 'px-btn green big', href: '#/play?battle=solo' }, 'Solo Adventure ▶'),
          h('a', { class: 'px-btn orange big', href: '#/play?battle=vs2p&mode=race' }, 'Local 2 Player VS ⚔'),
          h('a', { class: 'px-btn blue', href: '#/world' }, 'Peta Dunia'))),
      h('div', { class: 'hero-art' },
        h('img', { class: 'map pix', src: 'assets/bg/world_map.png', alt: 'Peta dunia QUESTORA dengan enam petualangan' }),
        h('img', { class: 'hero-mascot spr', src: 'assets/sprites/qori.png', alt: 'Qori, maskot QUESTORA' }))),

    h('section', { class: 'sec' },
      h('div', { class: 'px-card navy landing-vs-spotlight' },
        h('div', { class: 'landing-vs-info' },
          h('span', { class: 'tag', style: { background: 'var(--orange)', color: '#fff' } }, 'FITUR BARU · 1 PERANGKAT 2 SISWA'),
          h('h2', { class: 'title-px', style: { fontSize: '18px', color: 'var(--yellow)', margin: '8px 0 6px' } }, 'QUESTORA LOCAL BATTLE'),
          h('p', { style: { margin: '0 0 12px' } }, 'Dua siswa dapat bertanding langsung di satu HP, tablet, atau laptop tanpa perlu login maupun server! Racing Battle kini mendukung Split-Screen 2 Jalur Kendaraan dengan soal dan skor terpisah.'),
          h('div', { class: 'row' },
            h('a', { class: 'px-btn yellow', href: '#/play?mode=race&battle=vs2p' }, 'Main Racing VS 2 Pemain ▶'),
            h('a', { class: 'px-btn ghost', href: '#/play?battle=vs2p' }, 'Pilih Mode VS Lainnya'))),
        h('div', { class: 'landing-vs-art' },
          h('img', { class: 'spr', src: 'assets/sprites/kart_blue_0.png', alt: 'Player 1 Kart' }),
          h('span', { class: 'vs' }, 'VS'),
          h('img', { class: 'spr', src: 'assets/sprites/kart_red_0.png', alt: 'Player 2 Kart' })))),

    h('section', { class: 'sec' },
      h('h2', { class: 'sec-h' }, 'Enam game, enam cara belajar'),
      h('div', { class: 'modes' }, MODES.map(m => h('div', { class: 'mode-card px-card' },
        h('a', { class: 'mode-card-link', href: '#/play?mode=' + m.id },
          h('div', { class: 'thumb', style: { backgroundImage: `url(assets/${m.thumb}.png)` } },
            h('img', { src: `assets/${m.art.startsWith('icon') ? 'icons' : 'sprites'}/${m.art}.png`, alt: '' })),
          h('span', { class: 'mode-no' }, 'GAME ' + m.no),
          h('h3', {}, m.name),
          h('p', {}, m.desc)),
        h('div', { class: 'row', style: { marginTop: 'auto', paddingTop: '6px' } },
          h('a', { class: 'px-btn small green', href: `#/play?mode=${m.id}&battle=solo` }, 'Solo'),
          h('a', { class: 'px-btn small orange', href: `#/play?mode=${m.id}&battle=vs2p` }, '2P VS')))))),

    h('section', { class: 'sec' },
      h('h2', { class: 'sec-h' }, 'Dua mata pelajaran (55 Soal Terverifikasi)'),
      h('div', { class: 'subjects' },
        h('div', { class: 'px-card subj' },
          h('div', { class: 'bgimg', style: { backgroundImage: 'url(assets/bg/bg_math.png)' } }),
          h('div', {}, h('h3', { class: 'ui-h' }, 'Matematika'), h('p', {}, '30 soal latihan: pecahan, bangun datar, data, pengukuran, dan penalaran.'))),
        h('div', { class: 'px-card subj' },
          h('div', { class: 'bgimg', style: { backgroundImage: 'url(assets/bg/bg_library.png)' } }),
          h('div', {}, h('h3', { class: 'ui-h' }, 'Bahasa Indonesia'), h('p', {}, '25 soal latihan dengan 8 teks bacaan: informasi tersurat, tersirat, dan sikap tokoh.'))))),

    h('section', { class: 'sec' },
      h('h2', { class: 'sec-h' }, 'Cara bermain'),
      h('div', { class: 'steps' }, [
        ['1', 'Pilih Solo Adventure atau Local 2 Player VS.'],
        ['2', 'Pilih salah satu dari enam mode game & mata pelajaran.'],
        ['3', 'Jawab soal secara mandiri untuk memacu skor & progres.'],
        ['4', 'Lihat pemenang, statistik, dan pembahasan setiap soal!'],
      ].map(([n, t]) => h('div', { class: 'px-card step' }, h('b', {}, n), h('p', {}, t))))),

    h('section', { class: 'sec' },
      h('h2', { class: 'sec-h' }, 'Untuk guru & kelas'),
      h('div', { class: 'px-card cream' },
        h('p', {}, 'Dalam rilis online statis ini, siswa dapat langsung bermain Solo maupun Local 2 Player VS di HP/tablet/laptop masing-masing dan meninjau Bank Soal. Fitur Room Kelas Wi-Fi (Pretest/Posttest terpusat) tetap tersedia apabila dijalankan lewat server lokal guru (START_QUESTORA.bat).'),
        h('div', { class: 'row' },
          h('a', { class: 'px-btn orange', href: '#/teacher' }, 'Buka Menu Guru & Bank Soal'),
          h('a', { class: 'px-btn ghost', href: '#/join' }, 'Info Room Wi-Fi')))),

    h('section', { class: 'sec' }, h('h2', { class: 'sec-h' }, 'Identitas kegiatan'), identityBlocks())
  );
}

function identityBlocks() {
  const W = WORKSHOP;
  return h('div', { class: 'id-blocks' },
    h('div', { class: 'px-card' }, h('h3', {}, 'Produk QUESTORA'), h('dl', {}, h('dt', {}, 'Nama'), h('dd', {}, 'QUESTORA'), h('dt', {}, 'Tagline'), h('dd', {}, 'Play Smart. Race Further.'), h('dt', {}, 'Kategori'), h('dd', {}, 'Platform game edukasi untuk latihan soal Matematika dan Bahasa Indonesia SD kelas 6'))),
    h('div', { class: 'px-card' }, h('h3', {}, 'Identitas akademik'), h('dl', {}, h('dt', {}, 'Institusi'), h('dd', {}, `${W.univ} · ${W.faculty} · ${W.prodi}`), h('dt', {}, 'Tugas'), h('dd', {}, W.course), h('dt', {}, 'Dosen pengampu'), h('dd', {}, W.lecturer))),
    h('div', { class: 'px-card' }, h('h3', {}, 'Kegiatan lokakarya'), h('dl', {}, h('dt', {}, 'Judul kegiatan'), h('dd', {}, W.title), h('dt', {}, 'Mitra'), h('dd', {}, `${W.school}, ${W.place}`), h('dt', {}, 'Jadwal'), h('dd', {}, `${W.dates}, pukul ${W.time}, ${W.room}`), h('dt', {}, 'Sasaran'), h('dd', {}, W.target))));
}

function viewAbout(v) {
  const W = WORKSHOP;
  v.append(
    h('h1', { class: 'page-title' }, 'Tentang & Kredit'),
    h('p', { class: 'page-sub' }, 'Tiga identitas yang berbeda: produk, proyek akademik, dan kegiatan lokakarya.'),
    identityBlocks(),
    h('div', { class: 'sec' }, h('h2', { class: 'sec-h' }, 'Tim penyusun'), h('div', { class: 'credits' }, W.team.map(([n, nim], i) => h('div', { class: 'px-card tight person' }, h('img', { src: avatarSrc(AVATARS[i]), alt: '' }), h('div', {}, h('b', {}, n), h('span', {}, 'NIM ' + nim)))))),
    h('div', { class: 'sec' }, h('h2', { class: 'sec-h' }, 'Rangkaian kegiatan'), h('div', { class: 'px-card' }, h('table', { class: 'tbl' }, h('tbody', {}, W.schedule.map(([a, b]) => h('tr', {}, h('td', { style: { width: '130px', fontWeight: 700 } }, a), h('td', {}, b)))))), h('p', { class: 'note' }, `Hari/tanggal rinci: ${W.dates} · Waktu: ${W.time} · Tempat: ${W.room} · Sasaran: ${W.target}.`)),
    h('div', { class: 'sec' }, h('h2', { class: 'sec-h' }, 'Sumber soal'), h('div', { class: 'px-card cream' },
      h('p', {}, 'Seluruh 55 soal (30 Matematika, 25 Bahasa Indonesia) berasal dari dua dokumen latihan: "Soal TKA Matematika SD Kelas 6" dan "Soal TKA Bahasa Indonesia SD Kelas 6" (drillo.id).'),
      h('p', { class: 'note' }, 'Soal-soal ini adalah materi LATIHAN, bukan soal resmi TKA dan bukan dokumen resmi Kemendikdasmen. Setiap soal membawa rujukan sumber (mata pelajaran, nomor asli, berkas PDF, halaman, tipe).'))),
    h('div', { class: 'sec' }, h('h2', { class: 'sec-h' }, 'Aset & teknologi'), h('div', { class: 'px-card' }, h('p', {}, 'Semua karakter, kendaraan, monster, menara, latar, dan lencana adalah pixel-art orisinal yang dibuat untuk QUESTORA lewat skrip (tools/make_sprites.py). Font: Press Start 2P, Pixelify Sans, Silkscreen, dan Atkinson Hyperlegible (SIL Open Font License). Berjalan sebagai Web Statis (HTML/CSS/JS + localStorage) maupun dengan Server Kelas (Node.js/Express/Socket.IO).')))
  );
}

/* ---------------- World ---------------- */
async function viewWorld(v) {
  const pts = await (await fetch('assets/bg/world_map_points.json')).json();
  const map = h('div', { class: 'world' }, h('img', { class: 'map', src: 'assets/bg/world_map.png', alt: 'Peta dunia QUESTORA' }));
  const names = { race: 'Racing Battle', quiz: 'Quiz Battle', puzzle: 'Puzzle Challenge', treasure: 'Treasure Hunt', survival: 'Survival Battle', tower: 'Tower Defense' };
  for (const [k, p] of Object.entries(pts)) {
    const id = k === 'tower' ? 'defense' : k, m = MODE[id];
    map.append(h('button', {
      class: 'poi',
      style: { left: p.x + '%', top: (p.y - 2) + '%' },
      onclick: () => { sfx('click'); go('play?mode=' + id); },
      'aria-label': 'Main ' + names[k],
    }, names[k], h('small', {}, 'Game ' + m.no)));
  }
  const list = h('div', { class: 'poi-list' }, MODES.map(m => h('a', { class: 'px-btn', href: '#/play?mode=' + m.id }, h('img', { src: m.art.startsWith('icon') ? `assets/icons/${m.art}.png` : `assets/sprites/${m.art}.png`, alt: '' }), m.name)));
  v.append(
    h('h1', { class: 'page-title' }, 'Dunia QUESTORA'),
    h('p', { class: 'page-sub' }, 'Pilih satu tujuan untuk petualangan Solo atau Local 2 Player VS.'),
    map,
    list,
    h('div', { class: 'world-side' }, profileCard(), badgesCard())
  );
}

function profileCard() {
  const p = store.profile;
  return h('div', { class: 'px-card profile-card' },
    h('img', { class: 'av', src: avatarSrc(p.avatar), alt: '' }),
    h('h3', { class: 'ui-h' }, p.name || 'Pemain Baru'),
    h('div', { class: 'row', style: { justifyContent: 'center' } },
      h('span', { class: 'chip' }, 'LV ' + store.level),
      h('span', { class: 'chip' }, 'XP ' + fmtNum(p.xp)),
      h('span', { class: 'chip' }, h('img', { class: 'ico', src: 'assets/sprites/coin_0.png', alt: '' }), fmtNum(p.coins))),
    h('div', { class: 'bar blue', style: { margin: '8px 4px' } }, h('i', { style: { width: Math.round(store.levelProgress * 100) + '%' } })),
    h('a', { class: 'px-btn small', href: '#/profile' }, 'Ubah Profil & Riwayat'));
}

function badgesCard() {
  const p = store.profile;
  return h('div', { class: 'px-card' },
    h('h3', { class: 'ui-h' }, `Lencana (${p.badges.length}/${Object.keys(BADGES).length})`),
    h('div', { class: 'badge-grid' }, Object.entries(BADGES).map(([k, b]) => h('div', { class: 'badge' + (p.badges.includes(k) ? '' : ' locked'), title: b.desc }, h('img', { src: `assets/badges/badge_${k}.png`, alt: '' }), h('div', {}, b.name)))));
}

/* ---------------- Profile ---------------- */
function viewProfile(v) {
  const p = store.profile;
  let av = p.avatar;
  const name = h('input', { class: 'px-in', maxlength: 16, value: p.name, placeholder: 'Nama panggilanmu', 'aria-label': 'Nama panggilan' });
  const picks = h('div', { class: 'av-pick' }, AVATARS.map(a => h('button', {
    type: 'button',
    class: a === av ? 'on' : '',
    'aria-label': AVATAR_NAMES[a],
    onclick: e => { av = a; $$('button', picks).forEach(b => b.classList.toggle('on', b === e.currentTarget)); },
  }, h('img', { src: avatarSrc(a), alt: AVATAR_NAMES[a] }))));
  const hist = p.history.slice(0, 12);
  const vsHist = (p.battleHistory || []).slice(0, 12);

  v.append(
    h('h1', { class: 'page-title' }, 'Profil & Riwayat Lokal'),
    h('div', { class: 'setup-grid' },
      h('div', { class: 'px-card' },
        h('label', { class: 'fld' }, 'Nama panggilan (Solo)', name),
        h('p', { class: 'ui-h' }, 'Pilih karakter'),
        picks,
        h('div', { class: 'row', style: { marginTop: '12px' } },
          h('button', {
            class: 'px-btn green',
            onclick: () => {
              p.name = name.value.trim().slice(0, 16);
              p.avatar = av;
              store.save();
              toast('Profil disimpan di perangkat ini', 'good');
              topStats();
            },
          }, 'Simpan'),
          h('button', {
            class: 'px-btn red small',
            onclick: () => {
              if (confirm('Hapus semua data pemain di perangkat ini (XP, koin, lencana, riwayat)?')) {
                store.reset();
                toast('Data perangkat dihapus');
                render();
              }
            },
          }, 'Reset data'))),
      h('div', {}, profileCard(), badgesCard())),

    h('div', { class: 'sec' },
      h('h2', { class: 'sec-h' }, 'Riwayat QUESTORA LOCAL BATTLE (2 Pemain di Perangkat Ini)'),
      h('div', { class: 'px-card' },
        h('p', { class: 'note', style: { marginBottom: '10px' } }, 'Data pertandingan di bawah disimpan secara lokal pada browser perangkat ini (localStorage) dan tidak terkirim otomatis ke server guru.'),
        vsHist.length ? battleHistTable(vsHist) : h('p', {}, 'Belum ada pertandingan Local 2 Player. Ayo bertanding dengan teman!'))),

    h('div', { class: 'sec' },
      h('h2', { class: 'sec-h' }, 'Riwayat Semua Permainan di Perangkat Ini'),
      h('div', { class: 'px-card' }, hist.length ? histTable(hist) : h('p', {}, 'Belum ada pertandingan. Ayo main dulu!')))
  );
}

export function histTable(list) {
  return h('div', { style: { overflowX: 'auto' } },
    h('table', { class: 'tbl' },
      h('thead', {}, h('tr', {}, ['Game', 'Mapel', 'Pemain', 'Skor', 'Benar', 'Hasil'].map(t => h('th', {}, t)))),
      h('tbody', {}, list.map(r => h('tr', {},
        h('td', {}, MODE[r.mode]?.name || r.mode),
        h('td', {}, r.subject === 'mat' ? 'Matematika' : r.subject === 'bah' ? 'Bahasa Indonesia' : 'Campuran'),
        h('td', {}, r.name),
        h('td', { class: 'num' }, r.vs2p ? `${fmtNum(r.p1Score)} : ${fmtNum(r.p2Score)}` : fmtNum(r.score)),
        h('td', { class: 'num' }, `${r.correct}/${r.total}`),
        h('td', {}, r.vs2p ? (r.outcome === 'draw' ? 'Seri' : `🏆 ${r.winnerName}`) : (r.outcome === 'win' ? 'Menang' : 'Kalah')))))));
}

export function battleHistTable(list) {
  return h('div', { style: { overflowX: 'auto' } },
    h('table', { class: 'tbl' },
      h('thead', {}, h('tr', {}, ['Game', 'Mapel', 'Player 1', 'Player 2', 'Skor (P1 : P2)', 'Pemenang'].map(t => h('th', {}, t)))),
      h('tbody', {}, list.map(r => h('tr', {},
        h('td', {}, MODE[r.mode]?.name || r.mode),
        h('td', {}, r.subject === 'mat' ? 'Matematika' : r.subject === 'bah' ? 'Bahasa Indonesia' : 'Campuran'),
        h('td', {}, `${r.p1Name} (${r.p1Correct}/${r.p1Total})`),
        h('td', {}, `${r.p2Name} (${r.p2Correct}/${r.p2Total})`),
        h('td', { class: 'num' }, `${fmtNum(r.p1Score)} : ${fmtNum(r.p2Score)}`),
        h('td', {}, r.winner === 'draw' ? 'Seri' : `🏆 ${r.winnerName}`))))));
}

/* ---------------- QA: render one source question ---------------- */
async function viewQA(v, params) {
  const { loadQuestions } = await import('./api.js');
  const { renderQuestion } = await import('./qui.js');
  const d = await loadQuestions();
  const q = d.byId[params.id];
  if (!q) { v.append(h('p', {}, 'Gunakan #/qa?id=MAT-01')); return; }
  v.append(h('div', { id: 'qa-host', style: { maxWidth: '900px' } }));
  renderQuestion($('#qa-host'), q, { passage: q.passageId ? d.passages[q.passageId] : null, passageOpen: true });
}

/* ---------------- boot ---------------- */
function footer() {
  const W = WORKSHOP;
  $('#footer').append(
    h('div', {}, h('strong', {}, 'QUESTORA'), ' — Play Smart. Race Further.'),
    h('div', {}, `${W.univ} · ${W.faculty} · ${W.prodi} · Kegiatan di ${W.school}`),
    h('div', {}, 'Soal adalah materi latihan, bukan soal resmi TKA. Pixel-art orisinal QUESTORA.')
  );
}

$('#navToggle').addEventListener('click', () => {
  const n = $('#nav');
  const o = n.classList.toggle('open');
  $('#navToggle').setAttribute('aria-expanded', o);
});
onNet(() => topStats());
footer();
addEventListener('hashchange', render);
initRoomListener();
render();
// Probe silently to configure static vs live-server mode; no scary error toast when running on GitHub/Cloudflare Pages
serverOnline().catch(() => {});
