import { h, fmtNum } from '../util.js';
import { renderQuestion } from '../qui.js';
import { sfx } from '../audio.js';
import { load } from '../sprites.js';
import { Match, playerInfo } from './common.js';
import { recordPlayerAnswer } from '../store.js';

const MAP = [
  '################',
  '#S..c.#.c...#.K#',
  '#.....#..c..#c.#',
  '#..c..G.....G..#',
  '#....c#...c.#..#',
  '###G#####G###G##',
  '#.....#.....#.c#',
  '#.K.c.#..K.c#..#',
  '#c....#.c.c.#.C#',
  '################',
];
const T = 48, COLS = 16, ROWS = 10, NEED_KEYS = 3, FINAL_Q = 2;

function runExploration({ mount, pool, playerObj, pNum, onFinish }) {
  const grid = MAP.map(r => r.split(''));
  let px = 1, py = 1, keys = 0, coins = 0, hearts = 3, score = 0, over = false, busy = false, chestOpened = false, finalLeft = FINAL_Q, ctl = null, last = 0, raf = 0, t = 0, face = 1;
  const t0 = performance.now();

  const canvas = h('canvas', { width: COLS * T, height: ROWS * T, 'aria-label': 'Peta hutan' });
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  const hud = { keys: h('b', {}, '0/3'), coins: h('b', {}, '0'), hp: h('b', {}, ''), sc: h('b', {}, '0') };
  const msg = h('p', { class: 'note' }, 'Cari 3 kunci. Tabrak batu penjaga untuk menjawab soal pembuka jalan.');
  const qhost = h('div', { class: 'qpanel' });
  const wrap = h('div', { class: 'canvas-wrap' }, canvas);
  const mk = (cls, d, txt) => {
    let lastTs = 0;
    const act = e => {
      const now = performance.now();
      if (now - lastTs < 80) return;
      lastTs = now;
      e.preventDefault();
      step(d[0], d[1]);
    };
    return h('button', { type: 'button', class: cls, 'aria-label': 'Gerak ' + txt, onpointerdown: act, onclick: act }, txt);
  };
  const dpad = h('div', { class: 'dpad' }, mk('u', [0, -1], '▲'), mk('l', [-1, 0], '◀'), mk('d', [0, 1], '▼'), mk('r', [1, 0], '▶'));
  const endTurnBtn = pNum ? h('button', { type: 'button', class: 'px-btn small ghost', onclick: () => end(false) }, 'Selesai Giliran') : null;

  mount.append(
    h('div', { class: 'hud' },
      pNum ? h('span', { class: `tag p${pNum}-tag` }, `PLAYER ${pNum}: ${playerObj.name}`) : null,
      h('span', { class: 'chip' }, 'Kunci ', hud.keys),
      h('span', { class: 'chip' }, 'Koin ', hud.coins),
      h('span', { class: 'chip' }, 'Nyawa ', hud.hp),
      h('span', { class: 'chip' }, 'Skor ', hud.sc),
      endTurnBtn),
    wrap, msg, dpad, qhost
  );

  const I = n => load(n);
  const tiles = { g0: load('tile_grass0', 'bg'), g1: load('tile_grass1', 'bg'), fl: load('tile_flowers', 'bg'), path: load('tile_path', 'bg') };
  const spr = { tree: I('deco_tree'), bush: I('deco_bush'), golem: I('mon_golem_0'), golem2: I('mon_golem_1'), key: I('key'), coin: [I('coin_0'), I('coin_1')], chestC: I('chest_closed'), chestO: I('chest_open'), av: load('avatar_' + playerObj.avatar) };

  function hudUp() {
    hud.keys.textContent = keys + '/' + NEED_KEYS;
    hud.coins.textContent = coins;
    hud.hp.textContent = '♥'.repeat(Math.max(0, hearts)) + '·'.repeat(Math.max(0, 3 - hearts));
    hud.sc.textContent = fmtNum(score);
  }
  const say = s => { msg.textContent = s; };
  function ask(kind, onDone) {
    busy = true;
    const q = pNum ? pool.nextFor(pNum === 1 ? 'p1' : 'p2') : pool.next();
    ctl = renderQuestion(qhost, q, {
      passage: pool.passage(q),
      passageOpen: true,
      playerBadge: pNum ? playerObj.name : null,
      playerBadgeClass: pNum ? `p${pNum}-tag` : '',
      nextLabel: 'Lanjut ▶',
    });
    ctl.result.then(r => {
      if (over) return;
      playerObj.onAnswer(r);
      onDone(r);
      hudUp();
    });
    ctl.next.then(() => { qhost.innerHTML = ''; if (!over) busy = false; });
  }
  function step(dx, dy) {
    if (over || busy) return;
    if (dx) face = dx;
    const nx = px + dx, ny = py + dy;
    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) return;
    const c = grid[ny][nx];
    if (c === '#') return sfx('click');
    if (c === 'G') {
      say('Batu penjaga menghalangi jalan! Jawab soal untuk membukanya.');
      ask('gate', r => {
        if (r.correct) { grid[ny][nx] = '.'; score += 80; say('Batu penjaga minggir. Jalan terbuka!'); }
        else { hearts--; say('Belum tepat. Nyawa berkurang. Coba lagi dengan soal baru.'); if (hearts <= 0) end(false); }
      });
      return;
    }
    if (c === 'C') {
      if (keys < NEED_KEYS) { say(`Peti terkunci. Butuh ${NEED_KEYS} kunci (kamu punya ${keys}).`); sfx('wrong'); return; }
      say(`Peti terbuka sebagian! Jawab ${finalLeft} soal terakhir untuk membukanya.`);
      const finalAsk = () => ask('final', r => {
        if (r.correct) {
          finalLeft--; score += 100;
          if (finalLeft <= 0) { chestOpened = true; grid[ny][nx] = 'O'; sfx('coin'); say('Peti harta terbuka! Kamu menemukan harta karun!'); end(true); }
          else { say(`Benar! Tinggal ${finalLeft} soal lagi.`); ctl.next.then(() => { if (!over) setTimeout(finalAsk, 50); }); }
        } else {
          hearts--; say('Belum tepat. Nyawa berkurang. Tabrak peti lagi untuk mencoba.');
          if (hearts <= 0) end(false);
        }
      });
      finalAsk();
      return;
    }
    px = nx; py = ny;
    canvas.dataset.px = px; canvas.dataset.py = py;
    sfx('tick');
    if (c === 'c') { coins++; score += 20; grid[ny][nx] = '.'; sfx('coin'); }
    if (c === 'K') { keys++; score += 100; grid[ny][nx] = '.'; sfx('coin'); say(keys >= NEED_KEYS ? 'Semua kunci terkumpul! Menuju peti harta.' : `Kunci ${keys}/${NEED_KEYS} didapat!`); }
    hudUp();
  }

  function cleanup() {
    over = true;
    cancelAnimationFrame(raf);
    removeEventListener('keydown', kd);
    removeEventListener('keyup', ku);
    ctl?.destroy();
  }

  function end(win) {
    if (over) return;
    over = true;
    sfx(win ? 'win' : 'lose');
    const fin = score + Math.max(0, hearts) * 50 + (win ? 300 : 0);
    const secs = Math.max(1, Math.round((performance.now() - t0) / 1000));
    setTimeout(() => {
      cleanup();
      onFinish({ win, score: fin, keys, coins, hearts: Math.max(0, hearts), chestOpened, seconds: secs });
    }, pNum ? 900 : 1600);
  }

  function draw() {
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const k = (r * 7 + c * 13) % 5;
      const ti = k === 0 ? tiles.fl : k < 3 ? tiles.g1 : tiles.g0;
      if (ti.complete) g.drawImage(ti, c * T, r * T, T, T);
    }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const ch = grid[r][c], x = c * T, y = r * T;
      if (ch === '#') {
        const im = (r + c) % 3 === 0 ? spr.bush : spr.tree;
        if (im.complete) {
          if (im === spr.tree) g.drawImage(im, x - 2, y - 20, 52, 68);
          else g.drawImage(im, x - 2, y + 8, 52, 28);
        }
      } else if (ch === 'c') {
        const ci = spr.coin[Math.floor(t * 4) % 2];
        if (ci.complete) g.drawImage(ci, x + 12, y + 10 + Math.sin(t * 5 + c) * 2, 24, 24);
      } else if (ch === 'K' && spr.key.complete) g.drawImage(spr.key, x + 6, y + 14 + Math.sin(t * 4) * 3, 36, 18);
      else if (ch === 'G') {
        const gi = Math.floor(t * 2) % 2 ? spr.golem : spr.golem2;
        if (gi.complete) g.drawImage(gi, x - 2, y - 4, 52, 52);
      } else if (ch === 'C' && spr.chestC.complete) g.drawImage(spr.chestC, x - 2, y + 2, 52, 40);
      else if (ch === 'O' && spr.chestO.complete) g.drawImage(spr.chestO, x - 2, y + 2, 52, 40);
    }
    if (spr.av.complete) {
      g.save();
      const ax = px * T + 6, ay = py * T - 10;
      if (face < 0) { g.translate(ax + 36, ay); g.scale(-1, 1); g.drawImage(spr.av, 0, 0, 36, 54); }
      else g.drawImage(spr.av, ax, ay, 36, 54);
      g.restore();
    }
  }

  const keysMap = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
  let held = null, holdT = 0;
  const kd = e => {
    const m = keysMap[e.key] || keysMap[e.key?.toLowerCase()];
    if (m && !e.target.closest?.('input,textarea,button.opt')) { e.preventDefault(); held = m; step(m[0], m[1]); holdT = 0; }
  };
  const ku = () => { held = null; };
  addEventListener('keydown', kd);
  addEventListener('keyup', ku);

  function loop(ts) {
    if (!last) last = ts;
    const dt = Math.min(0.05, (ts - last) / 1000);
    last = ts; t += dt;
    if (held) { holdT += dt; if (holdT > 0.16) { holdT = 0; step(held[0], held[1]); } }
    draw();
    if (!over) raf = requestAnimationFrame(loop);
  }
  canvas.dataset.px = px; canvas.dataset.py = py;
  hudUp();
  raf = requestAnimationFrame(loop);
  return cleanup;
}

export async function start(ctx) {
  if (ctx.vs2p && ctx.p1State && ctx.p2State) return startVs(ctx);

  const { root, pool } = ctx;
  const match = new Match(ctx.subject);
  const me = playerInfo();
  const stop = runExploration({
    mount: root,
    pool,
    pNum: 0,
    playerObj: { name: me.name, avatar: me.avatar, onAnswer: r => match.rec(r) },
    onFinish: res => ctx.finish({
      score: res.score,
      correct: match.correct,
      total: match.total,
      outcome: res.win ? 'win' : 'lose',
      log: match.log,
      seconds: match.seconds,
      chestOpened: res.chestOpened,
      note: `${res.keys} kunci, ${res.coins} koin`,
    }),
  });
  return { destroy: stop };
}

async function startVs(ctx) {
  const { root, pool, p1State, p2State } = ctx;
  let alive = true, stopCur = null;
  const t0 = performance.now();

  const promptScreen = (title, desc, btn) => new Promise(res => {
    root.innerHTML = '';
    root.append(h('div', { class: 'px-card cream', style: { textAlign: 'center', padding: '28px 18px' } },
      h('span', { class: 'tag', style: { background: 'var(--orange)', color: '#fff' } }, 'TREASURE HUNT · LOCAL 2P VS'),
      h('h2', { class: 'ui-h', style: { fontSize: '26px', margin: '10px 0' } }, title),
      h('p', {}, desc),
      h('button', { class: 'px-btn green big', onclick: () => { sfx('click'); res(); } }, btn)));
  });

  const playOne = (pState, pNum) => new Promise(res => {
    root.innerHTML = '';
    stopCur = runExploration({
      mount: root,
      pool,
      pNum,
      playerObj: { name: pState.playerName, avatar: pState.avatar, onAnswer: r => recordPlayerAnswer(pState, r) },
      onFinish: out => {
        pState.score = out.score;
        pState.lives = out.hearts;
        pState.progress = out.keys;
        pState.elapsedTime = out.seconds;
        pState.finished = true;
        pState.stats = { chestOpened: out.chestOpened, keys: out.keys, coins: out.coins };
        pState.progressLabel = `${out.chestOpened ? 'Peti Terbuka!' : out.keys + '/3 Kunci'} (${out.coins} koin)`;
        res();
      },
    });
  });

  (async () => {
    await promptScreen(`Giliran 1: ${p1State.playerName}`, 'Jelajahi hutan, buka batu penjaga dengan soal, kumpulkan 3 kunci, dan buka peti harta karun!', `Mulai ${p1State.playerName} ▶`);
    if (!alive) return;
    await playOne(p1State, 1);
    if (!alive) return;

    await promptScreen(`Giliran 2: ${p2State.playerName}`, `${p1State.playerName} memperoleh skor ${fmtNum(p1State.score)} (${p1State.progressLabel}). Sekarang giliran ${p2State.playerName}!`, `Mulai ${p2State.playerName} ▶`);
    if (!alive) return;
    await playOne(p2State, 2);
    if (!alive) return;

    let winner = 'draw';
    if (!!p1State.stats.chestOpened !== !!p2State.stats.chestOpened) winner = p1State.stats.chestOpened ? 1 : 2;
    else if (p1State.score !== p2State.score) winner = p1State.score > p2State.score ? 1 : 2;
    else if (p1State.elapsedTime !== p2State.elapsedTime) winner = p1State.elapsedTime < p2State.elapsedTime ? 1 : 2;

    p1State.outcome = winner === 'draw' ? 'draw' : (winner === 1 ? 'win' : 'lose');
    p2State.outcome = winner === 'draw' ? 'draw' : (winner === 2 ? 'win' : 'lose');

    ctx.finish({
      vs2p: true,
      winner,
      p1: p1State,
      p2: p2State,
      progressTitle: 'Harta & Kunci',
      seconds: Math.max(1, Math.round((performance.now() - t0) / 1000)),
      note: 'Perburuan Harta 2 Pemain',
    });
  })();

  return { destroy() { alive = false; stopCur?.(); } };
}
