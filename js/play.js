import { h, icon, spr, fmtNum, modal, toast } from './util.js';
import { store, applyResult, BADGES, createPlayerState } from './store.js';
import { MODES, MODE } from './modes.js';
import { SUBJECT_LABEL, createPool } from './pool.js';
import { loadQuestions, getSocket } from './api.js';
import { AVATARS, AVATAR_NAMES, avatarSrc } from './sprites.js';
import { sfx } from './audio.js';
import { histTable, battleHistTable } from './main.js';
import { live } from './games/common.js';

export const session = {
  pending: store.getActiveSession(),
  last: null,
  assess: null,
};

const go = p => { location.hash = '#/' + p; };
const sp = name => name.startsWith('icon') ? `assets/icons/${name}.png` : `assets/sprites/${name}.png`;

const VS_DESC = {
  race: 'Split-Screen Real-Time: 2 jalur balap & 2 panel soal independen sekaligus!',
  quiz: 'Duel 2 Pemain Bergantian: serang HP lawan dengan jawaban cepat & tepat (5 ronde).',
  puzzle: 'Duel Giliran: masing-masing pemain menyusun puzzle 3×3 dengan tingkat kesulitan setara.',
  treasure: 'Perburuan Bergantian: masing-masing pemain menjelajah hutan mencari kunci & peti harta.',
  survival: 'Arena 2 Pemain + 4 Bot: bertahan hidup dari eliminasi soal di arena yang sama!',
  defense: 'Duel Pertahanan Bergantian: pertahankan markas dan bandingkan gelombang & skor tertinggi.',
};

const KARTS = [
  ['blue', 'Biru'],
  ['red', 'Merah'],
  ['green', 'Hijau'],
  ['yellow', 'Kuning'],
];

export function viewSetup(v, params) {
  const s = store.profile.settings;
  let mode = MODE[params.mode] ? params.mode : (s.mode || 'race');
  let battleMode = params.battle === 'vs2p' ? 'vs2p' : params.battle === 'solo' ? 'solo' : (s.battleMode || 'solo');
  let subject = s.subject || 'all';
  let diff = s.difficulty || 'normal';
  let p1Name = s.p1Name || store.profile.name || 'PLAYER 1';
  let p2Name = s.p2Name || 'PLAYER 2';
  let p1Avatar = AVATARS.includes(s.p1Avatar) ? s.p1Avatar : (store.profile.avatar || 'hana');
  let p2Avatar = AVATARS.includes(s.p2Avatar) ? s.p2Avatar : 'raka';
  if (p2Avatar === p1Avatar) p2Avatar = AVATARS.find(a => a !== p1Avatar) || 'raka';
  let p1Kart = s.p1Kart || 'blue';
  let p2Kart = s.p2Kart || 'red';

  const inRoom = store.room;
  const battleChooser = h('div', { class: 'battle-chooser' });
  const playerSetupBox = h('div', {});
  const modeBox = h('div', { class: 'mode-list' });
  const side = h('div', { class: 'px-card cream' });
  const controls = h('div', { class: 'px-card' });

  const seg = (items, cur, set) => {
    const w = h('div', { class: 'seg' });
    items.forEach(([k, t]) => w.append(h('button', {
      type: 'button',
      class: k === cur() ? 'on' : '',
      onclick: () => { set(k); sfx('click'); paint(); },
    }, t)));
    return w;
  };

  function paintBattleChooser() {
    battleChooser.innerHTML = '';
    battleChooser.append(
      h('div', { class: 'px-card navy battle-banner' },
        h('div', { class: 'battle-banner-head' },
          h('span', { class: 'tag', style: { background: 'var(--orange)', color: '#fff' } }, 'QUESTORA LOCAL BATTLE'),
          h('h2', { class: 'title-px battle-choose-title' }, 'CHOOSE BATTLE MODE'),
          h('p', { style: { margin: '4px 0 0', fontSize: '16px' } }, 'Main sendiri melawan tantangan atau ajak temanmu bertanding langsung di satu perangkat tanpa perlu login atau internet!')),
        h('div', { class: 'battle-cards' },
          h('button', {
            type: 'button',
            class: 'battle-mode-card' + (battleMode === 'solo' ? ' on' : ''),
            'data-battle-mode': 'solo',
            onclick: () => { battleMode = 'solo'; sfx('click'); paint(); },
          },
            h('img', { class: 'spr', src: avatarSrc(store.profile.avatar || 'hana'), alt: '' }),
            h('div', {},
              h('span', { class: 'mode-no' }, '1 PEMAIN'),
              h('b', { class: 'ui-h' }, 'Solo Adventure'),
              h('small', {}, 'Petualangan individu melawan Robot/Monster untuk melatih soal, XP, koin & lencana.'))),
          h('button', {
            type: 'button',
            class: 'battle-mode-card is-vs' + (battleMode === 'vs2p' ? ' on' : ''),
            'data-battle-mode': 'vs2p',
            onclick: () => { battleMode = 'vs2p'; sfx('click'); paint(); },
          },
            h('div', { class: 'vs-avatars' },
              h('img', { class: 'spr', src: avatarSrc(p1Avatar), alt: '' }),
              h('span', { class: 'vs-mini' }, 'VS'),
              h('img', { class: 'spr', src: avatarSrc(p2Avatar), alt: '' })),
            h('div', {},
              h('span', { class: 'mode-no', style: { background: 'var(--orange)', color: '#fff' } }, '2 PEMAIN · 1 PERANGKAT'),
              h('b', { class: 'ui-h' }, 'Local 2 Player VS'),
              h('small', {}, 'QUESTORA LOCAL BATTLE — Dua siswa bertanding di perangkat yang sama! Skor & soal terpisah.')))))
    );
  }

  function paintPlayerSetup() {
    playerSetupBox.innerHTML = '';
    if (battleMode !== 'vs2p') return;

    const p1In = h('input', {
      class: 'px-in',
      id: 'p1NameInput',
      maxlength: 16,
      value: p1Name,
      placeholder: 'PLAYER 1',
      'aria-label': 'Nama Player 1',
      oninput: e => { p1Name = e.target.value; },
    });
    const p2In = h('input', {
      class: 'px-in',
      id: 'p2NameInput',
      maxlength: 16,
      value: p2Name,
      placeholder: 'PLAYER 2',
      'aria-label': 'Nama Player 2',
      oninput: e => { p2Name = e.target.value; },
    });

    const mkAvPick = (cur, set) => h('div', { class: 'av-pick compact-av' }, AVATARS.map(a => h('button', {
      type: 'button',
      class: a === cur ? 'on' : '',
      title: AVATAR_NAMES[a],
      'aria-label': 'Pilih karakter ' + AVATAR_NAMES[a],
      onclick: () => { set(a); sfx('click'); paintPlayerSetup(); paintBattleChooser(); },
    }, h('img', { src: avatarSrc(a), alt: AVATAR_NAMES[a] }))));

    const mkKartPick = (cur, set) => mode === 'race' ? h('div', { class: 'kart-pick' }, KARTS.map(([k, label]) => h('button', {
      type: 'button',
      class: 'kart-btn' + (cur === k ? ' on' : ''),
      onclick: () => { set(k); sfx('click'); paintPlayerSetup(); },
    }, h('img', { class: 'spr', src: `assets/sprites/kart_${k}_0.png`, alt: label }), h('span', {}, label)))) : null;

    playerSetupBox.append(
      h('div', { class: 'px-card vs-setup-card' },
        h('div', { class: 'vs-setup-head' },
          h('div', {},
            h('h3', { class: 'ui-h', style: { fontSize: '22px' } }, 'Pengaturan Pemain — QUESTORA LOCAL BATTLE'),
            h('p', { class: 'muted', style: { margin: '2px 0 0', fontSize: '15px' } }, 'Tanpa login & tanpa internet. Boleh langsung klik Lewati & Mulai dengan nama default.')),
          h('button', {
            type: 'button',
            class: 'px-btn orange',
            id: 'quickStartVsBtn',
            onclick: () => {
              if (!p1Name.trim()) p1Name = 'PLAYER 1';
              if (!p2Name.trim()) p2Name = 'PLAYER 2';
              start();
            },
          }, 'Lewati Nama & Langsung Mulai ▶')),
        h('div', { class: 'vs-player-cols' },
          h('div', { class: 'vs-pbox p1' },
            h('div', { class: 'vs-pbox-badge p1' }, 'PLAYER 1 (SISI KIRI)'),
            h('label', { class: 'fld' }, 'Nama Siswa 1', p1In),
            h('p', { class: 'hud-f', style: { fontSize: '12px', margin: '8px 0 4px' } }, 'Avatar Player 1'),
            mkAvPick(p1Avatar, a => { p1Avatar = a; }),
            mode === 'race' ? h('p', { class: 'hud-f', style: { fontSize: '12px', margin: '8px 0 4px' } }, 'Kendaraan Player 1') : null,
            mkKartPick(p1Kart, k => { p1Kart = k; })),
          h('div', { class: 'vs-pbox p2' },
            h('div', { class: 'vs-pbox-badge p2' }, 'PLAYER 2 (SISI KANAN)'),
            h('label', { class: 'fld' }, 'Nama Siswa 2', p2In),
            h('p', { class: 'hud-f', style: { fontSize: '12px', margin: '8px 0 4px' } }, 'Avatar Player 2'),
            mkAvPick(p2Avatar, a => { p2Avatar = a; }),
            mode === 'race' ? h('p', { class: 'hud-f', style: { fontSize: '12px', margin: '8px 0 4px' } }, 'Kendaraan Player 2') : null,
            mkKartPick(p2Kart, k => { p2Kart = k; }))),
        h('div', { class: 'row', style: { marginTop: '12px', justifyContent: 'space-between' } },
          h('button', {
            type: 'button',
            class: 'px-btn small ghost',
            onclick: () => {
              p1Name = 'PLAYER 1'; p2Name = 'PLAYER 2';
              sfx('click'); paintPlayerSetup();
            },
          }, 'Reset ke Nama Default'),
          h('button', {
            type: 'button',
            class: 'px-btn green big',
            id: 'startVsMatchBtn',
            onclick: start,
          }, 'Mulai Pertandingan VS ▶')))
    );
  }

  function paint() {
    paintBattleChooser();
    paintPlayerSetup();

    modeBox.innerHTML = '';
    MODES.forEach(m => modeBox.append(h('button', {
      class: 'mode-pick' + (m.id === mode ? ' on' : ''),
      type: 'button',
      'data-mode-id': m.id,
      onclick: () => { mode = m.id; sfx('click'); paint(); },
    },
      h('img', { src: sp(m.art), alt: '' }),
      h('span', {},
        h('b', {}, m.name),
        h('small', {}, battleMode === 'vs2p' ? (m.id === 'race' ? '★ Split-Screen 2 Jalur Balap & Soal Terpisah' : 'Mode VS 2 Pemain Tersedia') : m.tagline)))));

    const m = MODE[mode];
    side.innerHTML = '';
    side.append(
      h('div', { class: 'row', style: { justifyContent: 'space-between' } },
        h('span', { class: 'tag' }, `GAME ${m.no}`),
        h('span', { class: 'tag', style: { background: battleMode === 'vs2p' ? 'var(--orange-d)' : 'var(--green-d)' } }, battleMode === 'vs2p' ? 'LOCAL 2 PLAYER VS' : 'SOLO ADVENTURE')),
      h('h2', { class: 'ui-h', style: { marginTop: '6px' } }, m.name),
      h('p', {}, m.desc),
      battleMode === 'vs2p' ? h('div', { class: 'note', style: { marginBottom: '10px' } }, h('b', { class: 'ui-h' }, 'Mekanik Local 2 Player: '), VS_DESC[mode]) : null,
      h('b', { class: 'ui-h' }, 'Cara bermain'),
      h('ol', { class: 'how' }, m.how.map(x => h('li', {}, x))),
      battleMode === 'vs2p' && mode === 'race' ? h('div', { class: 'px-card tight', style: { background: 'var(--white)', marginTop: '10px' } },
        h('b', { class: 'ui-h' }, 'Kontrol Racing VS 2 Pemain'),
        h('p', { style: { margin: '4px 0', fontSize: '14px' } }, '• Player 1 (Kiri): Sentuh pilihan kiri, atau keyboard A/D (pilih), W/S (kunci/turbo), atau 1-4.'),
        h('p', { style: { margin: '4px 0', fontSize: '14px' } }, '• Player 2 (Kanan): Sentuh pilihan kanan, atau keyboard Panah Kiri/Kanan (pilih) & Panah Atas/Enter (kunci/turbo).')) : null
    );

    controls.innerHTML = '';
    controls.append(
      h('p', { class: 'ui-h' }, 'Mata pelajaran'),
      seg([['all', 'Campuran (55 Soal)'], ['mat', 'Matematika (30)'], ['bah', 'Bahasa Indonesia (25)']], () => subject, k => { subject = k; }),
      (battleMode === 'solo' && mode !== 'puzzle' && mode !== 'treasure') || (battleMode === 'vs2p' && (mode === 'survival' || mode === 'defense'))
        ? h('div', { style: { marginTop: '10px' } },
            h('p', { class: 'ui-h' }, mode === 'defense' ? 'Kecepatan monster' : 'Tingkat kesulitan bot'),
            seg([['mudah', 'Mudah'], ['normal', 'Normal'], ['sulit', 'Sulit']], () => diff, k => { diff = k; }))
        : null,
      inRoom && battleMode === 'solo' ? h('p', { class: 'note' }, `Kamu ada di room ${inRoom.code}. Hasil permainan Solo dikirim ke guru.`) : null,
      battleMode === 'vs2p' ? h('p', { class: 'note', style: { marginTop: '10px' } }, 'Hasil Local 2 Player disimpan di riwayat perangkat ini (localStorage) dengan nama kedua pemain.') : null,
      h('div', { class: 'row', style: { marginTop: '14px' } },
        h('button', { class: 'px-btn green big', id: 'mainStartBtn', onclick: start }, battleMode === 'vs2p' ? 'Mulai Pertandingan 2 Pemain ▶' : 'Mulai Solo Adventure ▶'),
        h('a', { class: 'px-btn ghost', href: '#/profile' }, 'Profil & Riwayat'))
    );
  }

  function start() {
    const cleanP1 = (p1Name || '').trim().slice(0, 16) || 'PLAYER 1';
    const cleanP2 = (p2Name || '').trim().slice(0, 16) || 'PLAYER 2';
    Object.assign(store.profile.settings, {
      subject,
      difficulty: diff,
      mode,
      battleMode,
      opponent: battleMode === 'vs2p' ? 'teman' : 'robot',
      p1Name: cleanP1,
      p2Name: cleanP2,
      p1Avatar,
      p2Avatar,
      p1Kart,
      p2Kart,
    });
    store.save();
    const pend = {
      mode,
      battleMode,
      vs2p: battleMode === 'vs2p',
      subject,
      difficulty: diff,
      opponent: battleMode === 'vs2p' ? 'teman' : 'robot',
      limit: 0,
      players: {
        p1: { playerId: 1, playerName: cleanP1, avatar: p1Avatar, kart: p1Kart },
        p2: { playerId: 2, playerName: cleanP2, avatar: p2Avatar, kart: p2Kart },
      },
    };
    session.pending = pend;
    store.setActiveSession(pend);
    sfx('click');
    go('game');
  }

  v.append(
    h('h1', { class: 'page-title' }, 'Pilih Mode & Game'),
    h('p', { class: 'page-sub' }, 'Keenam game siap dimainkan secara Solo maupun Local 2 Player dalam satu perangkat.'),
    battleChooser,
    playerSetupBox,
    h('div', { class: 'setup-grid', style: { marginTop: '14px' } }, h('div', {}, modeBox, controls), side)
  );
  paint();
}

export async function viewGame(v) {
  const pend = session.pending || store.getActiveSession();
  if (!pend || !MODE[pend.mode]) { go('play'); return; }
  session.pending = pend;
  const m = MODE[pend.mode];
  let destroy = null, done = false;
  const root = h('div', { class: 'game-shell' + (pend.vs2p ? ' is-vs2p mode-' + pend.mode : '') });
  const quit = () => {
    if (confirm('Keluar dari permainan? Skor pertandingan ini tidak disimpan.')) {
      go('play?mode=' + pend.mode + '&battle=' + (pend.vs2p ? 'vs2p' : 'solo'));
    }
  };

  const badgeTxt = pend.vs2p ? 'LOCAL 2P VS' : 'SOLO';
  v.append(
    h('div', { class: 'game-top' },
      h('h1', { class: 'page-title', style: { margin: 0, fontSize: '15px' } }, `${m.name} · ${SUBJECT_LABEL[pend.subject]}`),
      h('span', { class: 'tag', style: { background: pend.vs2p ? 'var(--orange-d)' : 'var(--green-d)' } }, badgeTxt),
      h('span', { style: { flex: 1 } }),
      h('button', { class: 'px-btn small ghost', onclick: quit }, 'Keluar')),
    root
  );
  root.append(h('p', {}, 'Memuat soal…'));
  let pool;
  try {
    pool = await createPool({ subject: pend.subject });
  } catch (e) {
    root.innerHTML = '';
    root.append(h('div', { class: 'px-card' }, h('p', {}, 'Soal tidak dapat dimuat: ' + e.message)));
    return;
  }
  root.innerHTML = '';

  const modName = pend.vs2p && pend.mode === 'race' ? './games/race_vs.js' : `./games/${pend.mode}.js`;
  const mod = await import(modName);

  const finish = res => {
    if (done) return;
    done = true;
    res.mode = pend.mode;
    res.subject = pend.subject;
    res.vs2p = !!pend.vs2p;
    applyResult(res);
    session.last = res;
    if (!res.vs2p && store.room?.code) {
      getSocket()
        .then(s => s.emit('result:submit', { mode: res.mode, subject: res.subject, score: res.score, correct: res.correct, total: res.total, outcome: res.outcome }, ack => {
          if (ack && !ack.ok) toast(ack.error || 'Hasil tidak terkirim ke guru', 'bad');
          else if (ack?.adjusted) toast('Hasil dikirim (angka disesuaikan server).');
        }))
        .catch(() => toast('Hasil disimpan di perangkat ini (server kelas tidak aktif).'));
    }
    sfx(res.vs2p ? 'win' : (res.outcome === 'win' ? 'win' : 'lose'));
    go('results');
  };

  // Optional teacher question limit (Solo room sessions)
  const limit = !pend.vs2p ? Number(pend.limit || 0) : 0;
  let answeredN = 0, limitHit = false;
  const onAns = () => {
    answeredN++;
    if (limit && answeredN >= limit && !limitHit) {
      limitHit = true;
      toast(`Batas ${limit} soal tercapai. Tekan Lanjut untuk melihat hasil.`);
    }
  };
  const onClick = e => {
    if (!limitHit || done || !e.target.closest?.('.q-next')) return;
    e.preventDefault(); e.stopPropagation();
    const mm = live.match;
    const correct = mm?.correct || 0, total = mm?.total || 0;
    const acc = total ? correct / total : 0;
    finish({
      score: correct * 100,
      correct,
      total,
      outcome: acc >= 0.6 ? 'win' : 'lose',
      log: mm?.log || [],
      seconds: mm?.seconds || 0,
      note: `Dihentikan di batas ${limit} soal`,
    });
  };
  if (limit) {
    document.addEventListener('questora:answered', onAns);
    root.addEventListener('click', onClick, true);
    v.querySelector('.game-top')?.append(h('span', { class: 'chip' }, `Batas: ${limit} soal`));
  }

  // Fresh isolated PlayerStates on every match / rematch
  const p1State = createPlayerState(pend.players?.p1 || { playerId: 1, playerName: 'PLAYER 1', avatar: 'hana', kart: 'blue' });
  const p2State = createPlayerState(pend.players?.p2 || { playerId: 2, playerName: 'PLAYER 2', avatar: 'raka', kart: 'red' });

  const g = await mod.start({
    root,
    subject: pend.subject,
    difficulty: pend.difficulty,
    opponent: pend.opponent,
    vs2p: !!pend.vs2p,
    p1State,
    p2State,
    pool,
    finish,
    quit,
  });
  destroy = g?.destroy;
  return () => {
    done = true;
    document.removeEventListener('questora:answered', onAns);
    try { destroy?.(); } catch (e) { console.error(e); }
  };
}

export async function viewResults(v) {
  const r = session.last;
  if (!r) { go('play'); return; }
  if (r.vs2p && r.p1 && r.p2) return viewVsResults(v, r);

  const m = MODE[r.mode], win = r.outcome === 'win', data = await loadQuestions();
  const acc = r.total ? Math.round(r.correct / r.total * 100) : 0;
  const board = store.profile.history.filter(x => x.mode === r.mode && !x.vs2p).sort((a, b) => b.score - a.score).slice(0, 5);

  v.append(
    h('div', { class: 'px-card navy result-hero' + (win ? '' : ' lose') },
      h('img', { class: 'spr', style: { height: '110px' }, src: win ? 'assets/sprites/qori.png' : 'assets/sprites/qori_blink.png', alt: '' }),
      h('h2', {}, win ? 'Kamu Menang!' : 'Coba Lagi!'),
      h('p', {}, `${m.name} · ${SUBJECT_LABEL[r.subject]}${r.note ? ' · ' + r.note : ''}`)),
    h('div', { class: 'stat-grid' }, [
      ['Skor', fmtNum(r.score)],
      ['Akurasi', acc + '%'],
      ['Soal benar', `${r.correct}/${r.total}`],
      ['Durasi', Math.floor((r.seconds || 0) / 60) + 'm ' + (r.seconds || 0) % 60 + 'd'],
    ].map(([k, t]) => h('div', { class: 'stat' }, h('b', {}, t), h('span', {}, k)))),
    h('div', { class: 'px-card cream' },
      h('div', { class: 'row' },
        h('span', { class: 'chip' }, '+' + r.xp + ' XP'),
        h('span', { class: 'chip' }, h('img', { class: 'ico', src: 'assets/sprites/coin_0.png', alt: '' }), '+' + r.coins + ' koin'),
        store.room ? h('span', { class: 'chip' }, 'Skor dilaporkan ke room ' + store.room.code) : h('span', { class: 'chip' }, 'Tersimpan di perangkat ini')),
      r.newBadges?.length ? h('div', { class: 'row' }, r.newBadges.map(b => h('div', { class: 'badge' }, h('img', { src: `assets/badges/badge_${b}.png`, alt: '' }), h('div', {}, 'Lencana baru: ' + BADGES[b].name)))) : null),
    h('div', { class: 'row', style: { margin: '12px 0' } },
      h('button', { class: 'px-btn green big', onclick: () => { session.pending = { ...session.pending }; store.setActiveSession(session.pending); go('game'); } }, 'Main Lagi'),
      h('a', { class: 'px-btn blue', href: '#/play?mode=' + r.mode + '&battle=solo' }, 'Ubah Pengaturan'),
      h('a', { class: 'px-btn orange', href: '#/play?mode=' + r.mode + '&battle=vs2p' }, 'Main VS 2 Pemain'),
      h('a', { class: 'px-btn ghost', href: '#/world' }, 'Ke Menu / Dunia')),
    h('div', { class: 'sec', style: { marginTop: '18px' } }, h('h2', { class: 'sec-h' }, 'Papan skor lokal ' + m.name), h('div', { class: 'px-card' }, board.length ? histTable(board) : h('p', {}, 'Belum ada data.'))),
    renderQuestionReview(r.log || [], data)
  );
}

async function viewVsResults(v, r) {
  const m = MODE[r.mode], data = await loadQuestions();
  const isRace = r.mode === 'race';
  const p1 = r.p1, p2 = r.p2;
  const isDraw = r.winner === 'draw';
  const champ = isDraw ? null : (r.winner === 1 ? p1 : p2);
  const durTxt = Math.floor((r.seconds || 0) / 60) + 'm ' + ((r.seconds || 0) % 60) + 'd';

  const confetti = h('div', { class: 'px-confetti', 'aria-hidden': 'true' },
    Array.from({ length: 18 }, (_, i) => h('i', { style: { left: ((i * 5.7 + 3) % 96) + '%', animationDelay: (i % 6) * 0.18 + 's' } })));

  const pCard = (P, pNum, isWinner) => {
    const acc = P.totalAnswered ? Math.round(P.correctAnswers / P.totalAnswered * 100) : 0;
    const progressLabel = isRace
      ? `${Math.round(P.progress)} m (${Math.min(100, Math.round((P.progress / (r.trackLength || 1500)) * 100))}%)`
      : (P.progressLabel || `${P.progress}`);
    return h('div', { class: 'px-card vs-res-card p' + pNum + (isWinner ? ' winner' : '') },
      isWinner ? h('div', { class: 'winner-crown' }, icon('crown'), ' JUARA!') : (isDraw ? h('div', { class: 'winner-crown draw' }, 'SERI!') : null),
      h('div', { class: 'vs-res-head' },
        h('img', { class: 'spr av-lg', src: avatarSrc(P.avatar), alt: P.playerName }),
        isRace ? h('img', { class: 'spr kart-lg', src: `assets/sprites/kart_${P.kart || (pNum === 1 ? 'blue' : 'red')}_0.png`, alt: '' }) : null,
        h('div', {},
          h('span', { class: 'tag ' + (pNum === 1 ? 'p1-tag' : 'p2-tag') }, 'PLAYER ' + pNum),
          h('h3', { class: 'ui-h', style: { fontSize: '24px', marginTop: '4px' } }, P.playerName))),
      h('div', { class: 'vs-stat-list' },
        [['Skor Akhir', fmtNum(P.score)],
         ['Jawaban Benar', String(P.correctAnswers)],
         ['Jawaban Salah', String(P.wrongAnswers)],
         ['Akurasi', acc + '%'],
         [isRace ? 'Jarak / Progres' : (r.progressTitle || 'Progres'), progressLabel],
         ...(P.extraStat ? [[P.extraStat[0], P.extraStat[1]]] : []),
        ].map(([k, val]) => h('div', { class: 'vs-stat-row' }, h('span', {}, k), h('b', { class: 'hud-f' }, val))))
    );
  };

  const vsHistory = (store.profile.battleHistory || []).filter(x => x.mode === r.mode).slice(0, 6);
  const combinedLogs = [
    ...(p1.log || []).map(l => ({ ...l, playerBadge: p1.playerName, pNum: 1 })),
    ...(p2.log || []).map(l => ({ ...l, playerBadge: p2.playerName, pNum: 2 })),
  ];

  v.append(
    h('div', { class: 'px-card navy result-hero vs-victory-hero' },
      confetti,
      h('span', { class: 'tag', style: { background: 'var(--orange)', color: '#fff', fontSize: '13px' } }, isRace ? 'RACE RESULTS · QUESTORA LOCAL BATTLE' : 'BATTLE RESULTS · QUESTORA LOCAL BATTLE'),
      h('div', { class: 'victory-stage' },
        champ
          ? h('div', { class: 'champ-showcase' },
              h('img', { class: 'spr victory-qori', src: 'assets/sprites/qori.png', alt: 'Qori' }),
              h('img', { class: 'spr victory-av', src: avatarSrc(champ.avatar), alt: champ.playerName }),
              isRace ? h('img', { class: 'spr victory-kart', src: `assets/sprites/kart_${champ.kart || (r.winner === 1 ? 'blue' : 'red')}_0.png`, alt: '' }) : null)
          : h('div', { class: 'champ-showcase' },
              h('img', { class: 'spr victory-av', src: avatarSrc(p1.avatar), alt: p1.playerName }),
              h('img', { class: 'spr victory-qori', src: 'assets/sprites/qori.png', alt: 'Qori' }),
              h('img', { class: 'spr victory-av', src: avatarSrc(p2.avatar), alt: p2.playerName }))),
      h('h2', { id: 'vsResultHeading' }, isRace ? 'RACE RESULTS' : 'HASIL PERTANDINGAN VS'),
      h('div', { class: 'winner-banner', id: 'vsWinnerBanner' },
        isDraw ? 'HASIL SERI! KEDUA PEMAIN SAMA HEBAT!' : `PEMENANG: ${champ.playerName}!`),
      h('p', {}, `${m.name} · ${SUBJECT_LABEL[r.subject]} · Waktu Permainan: ${durTxt}${r.note ? ' · ' + r.note : ''}`)),

    h('div', { class: 'vs-results-grid' },
      pCard(p1, 1, r.winner === 1),
      pCard(p2, 2, r.winner === 2)),

    h('div', { class: 'px-card cream' },
      h('div', { class: 'row', style: { justifyContent: 'space-between' } },
        h('div', { class: 'row' },
          h('span', { class: 'chip' }, '+' + r.xp + ' XP Perangkat'),
          h('span', { class: 'chip' }, h('img', { class: 'ico', src: 'assets/sprites/coin_0.png', alt: '' }), '+' + r.coins + ' koin')),
        h('span', { class: 'hud-f', style: { fontSize: '12px' } }, 'Disimpan di riwayat lokal perangkat ini (localStorage)'))),

    h('div', { class: 'row vs-result-actions', style: { margin: '14px 0' } },
      h('button', {
        class: 'px-btn green big',
        id: 'rematchBtn',
        onclick: () => {
          sfx('click');
          session.pending = { ...session.pending, vs2p: true, battleMode: 'vs2p' };
          store.setActiveSession(session.pending);
          go('game');
        },
      }, 'Rematch (Tanding Ulang) ▶'),
      h('a', {
        class: 'px-btn orange big',
        id: 'changePlayersBtn',
        href: `#/play?mode=${r.mode}&battle=vs2p`,
      }, 'Ganti Pemain'),
      h('a', {
        class: 'px-btn ghost big',
        id: 'backMenuBtn',
        href: '#/',
      }, 'Kembali ke Menu')),

    h('div', { class: 'sec', style: { marginTop: '18px' } },
      h('h2', { class: 'sec-h' }, 'Riwayat Pertandingan 2 Pemain (Perangkat Ini)'),
      h('div', { class: 'px-card' }, vsHistory.length ? battleHistTable(vsHistory) : h('p', {}, 'Pertandingan pertama tercatat!'))),

    renderQuestionReview(combinedLogs, data)
  );
}

function renderQuestionReview(logs, data) {
  return h('div', { class: 'sec' },
    h('h2', { class: 'sec-h' }, 'Tinjau Soal & Pembahasan'),
    logs.length ? h('div', { class: 'rev' }, logs.map(l => {
      const q = data.byId[l.id];
      if (!q) return null;
      const first = q.stem.find(b => b.t === 'p')?.v || '';
      return h('div', { class: 'rev-item ' + (l.correct ? 'ok' : 'no') },
        icon(l.correct ? 'check' : 'cross'),
        h('div', { style: { flex: 1 } },
          h('div', { class: 'row', style: { gap: '6px' } },
            l.playerBadge ? h('span', { class: 'tag ' + (l.pNum === 2 ? 'p2-tag' : 'p1-tag') }, l.playerBadge) : null,
            h('b', { class: 'ui-h' }, `${l.subject} · Soal ${l.number}`)),
          h('div', {}, first.slice(0, 140) + (first.length > 140 ? '…' : '')),
          h('div', { class: 'hud-f', style: { fontSize: '12px' } },
            'Kunci: ' + l.keyText + (l.correct ? '' : ' · Jawaban: ' + (l.timedOut ? '(waktu habis)' : (l.given?.length ? l.given.join(', ') : '-')))),
          h('details', {}, h('summary', {}, 'Pembahasan'), (l.explanation || []).map(p => h('p', {}, p)))),
        h('button', {
          class: 'px-btn small ghost',
          onclick: () => modal(h('img', { class: 'src-snap', src: q.snapshot, alt: 'Soal asli' }), { title: `Soal asli · ${l.subject} ${l.number}`, wide: true }),
        }, 'Soal asli'));
    })) : h('p', {}, 'Belum ada soal yang dijawab.')
  );
}
