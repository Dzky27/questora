import { h, clamp, fmtNum } from '../util.js';
import { renderQuestion } from '../qui.js';
import { sfx } from '../audio.js';
import { load } from '../sprites.js';
import { Match, DIFF } from './common.js';
import { recordPlayerAnswer } from '../store.js';

const TS = 56, COLS = 14, ROWS = 8, W = COLS * TS, HH = ROWS * TS;
const WP = [[-1, 1], [10, 1], [10, 3], [2, 3], [2, 6], [12, 6]];
const BASE = [13, 6];
const TOWERS = {
  cannon: { name: 'Meriam', cost: 20, dmg: 12, range: 2.7, rate: 1.0, color: '#FF8A3D', shot: 'shot_cannon' },
  ice: { name: 'Es', cost: 25, dmg: 4, range: 2.4, rate: 1.2, slow: 0.5, color: '#5CC8FF', shot: 'shot_ice' },
  bolt: { name: 'Petir', cost: 35, dmg: 8, range: 2.3, rate: 2.0, chain: 2, color: '#FFD23F', shot: 'shot_bolt' },
};
const FOES = {
  slime: { hp: 22, sp: 1.0, w: 40 },
  bat: { hp: 14, sp: 1.9, w: 46 },
  crab: { hp: 44, sp: 0.9, w: 48 },
  ghost: { hp: 30, sp: 1.4, w: 40 },
  golem: { hp: 100, sp: 0.65, w: 54 },
  boss: { hp: 420, sp: 0.55, w: 84 },
};
const SOLO_WAVES = [
  [['slime', 6]],
  [['slime', 6], ['bat', 4]],
  [['crab', 5], ['bat', 6]],
  [['ghost', 6], ['crab', 4]],
  [['golem', 4], ['bat', 8], ['ghost', 3]],
  [['boss', 1], ['golem', 5], ['ghost', 5]],
];
// Compact 3-wave blitz for Local 2-Player Turn Comparison so a 2P classroom match finishes briskly
const VS_WAVES = [
  [['slime', 5], ['bat', 2]],
  [['crab', 4], ['bat', 4]],
  [['golem', 3], ['ghost', 4]],
];

function runDefenseMatch({ mount, pool, difficulty, wavesList, pNum, playerName, onAnswer, onFinish }) {
  const D = DIFF[difficulty] || DIFF.normal;
  const pathCells = new Set();
  const pts = WP.map(([x, y]) => [x * TS + TS / 2, y * TS + TS / 2]);
  for (let i = 0; i < WP.length - 1; i++) {
    const [a, b] = [WP[i], WP[i + 1]];
    const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    for (let k = 0; k <= n; k++) pathCells.add(Math.round(a[0] + (b[0] - a[0]) * k / n) + ',' + Math.round(a[1] + (b[1] - a[1]) * k / n));
  }
  pts.push([BASE[0] * TS + TS / 2, BASE[1] * TS + TS / 2]);
  pathCells.add(BASE[0] + ',' + BASE[1]);
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segs.push([pts[i], pts[i + 1], l, total]);
    total += l;
  }
  const posAt = d => {
    for (const [a, b, l, s] of segs) if (d <= s + l) { const t = (d - s) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
    return pts[pts.length - 1];
  };

  let energy = 30, baseHp = 10, wave = 0, score = 0, kills = 0, towers = [], foes = [], shots = [], queue = [], spawnT = 0, running = false, waveOn = false, over = false, speed = 1, sel = 'cannon', paused = false, last = 0, raf = 0, ctl = null, t = 0, fx = [];
  const t0 = performance.now();

  const canvas = h('canvas', { width: W, height: HH, 'aria-label': 'Medan pertahanan' });
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  const hud = { en: h('b', {}, ''), hp: h('b', {}, ''), wv: h('b', {}, ''), sc: h('b', {}, '') };
  const msg = h('p', { class: 'note' }, 'Jawab soal untuk mendapat energi, lalu bangun menara di petak hijau.');
  const qhost = h('div', { class: 'qpanel' });
  const startBtn = h('button', { type: 'button', class: 'px-btn green', onclick: nextWave }, 'Mulai Gelombang 1');
  const speedBtn = h('button', { type: 'button', class: 'px-btn small ghost', onclick: () => { speed = speed === 1 ? 2 : 1; speedBtn.textContent = 'Kecepatan x' + speed; } }, 'Kecepatan x1');
  const pauseBtn = h('button', { type: 'button', class: 'px-btn small ghost', onclick: () => { paused = !paused; pauseBtn.textContent = paused ? 'Lanjutkan' : 'Jeda'; } }, 'Jeda');
  const finishEarlyBtn = pNum ? h('button', { type: 'button', class: 'px-btn small ghost', onclick: () => end(wave >= wavesList.length && baseHp > 0) }, 'Selesai Giliran') : null;

  const tbar = h('div', { class: 'tower-bar' });
  const buttons = {};
  Object.entries(TOWERS).forEach(([k, tw]) => {
    const b = h('button', { type: 'button', class: 'tw-btn' + (k === sel ? ' on' : ''), onclick: () => { sel = k; refresh(); sfx('click'); } },
      h('img', { src: `assets/sprites/tower_${k}.png`, alt: '' }), tw.name, h('span', {}, tw.cost + ' energi'));
    buttons[k] = b;
    tbar.append(b);
  });
  const wrap = h('div', { class: 'canvas-wrap' }, canvas);

  mount.append(
    h('div', { class: 'hud' },
      pNum ? h('span', { class: `tag p${pNum}-tag` }, `PLAYER ${pNum}: ${playerName}`) : null,
      h('span', { class: 'chip' }, 'Energi ', hud.en),
      h('span', { class: 'chip' }, 'Nyawa markas ', hud.hp),
      h('span', { class: 'chip' }, 'Gelombang ', hud.wv),
      h('span', { class: 'chip' }, 'Skor ', hud.sc),
      startBtn, speedBtn, pauseBtn, finishEarlyBtn),
    h('div', { class: 'td-wrap' }, h('div', {}, wrap, tbar, msg), qhost)
  );

  function refresh() {
    hud.en.textContent = energy;
    hud.hp.textContent = Math.max(0, baseHp);
    hud.wv.textContent = `${wave}/${wavesList.length}`;
    hud.sc.textContent = fmtNum(score);
    Object.entries(buttons).forEach(([k, b]) => { b.classList.toggle('on', k === sel); b.disabled = energy < TOWERS[k].cost; });
  }

  const say = s => { msg.textContent = s; };
  function ask() {
    if (over) return;
    const q = pNum ? pool.nextFor(pNum === 1 ? 'p1' : 'p2') : pool.next();
    const tier = pool.tier(q);
    const gain = [0, 12, 20, 28][tier];
    ctl = renderQuestion(qhost, q, {
      passage: pool.passage(q),
      passageOpen: false,
      compact: true,
      playerBadge: pNum ? playerName : null,
      playerBadgeClass: pNum ? `p${pNum}-tag` : '',
      nextLabel: 'Soal berikutnya ▶',
    });
    const tag = h('div', { class: 'chip', style: { margin: '4px' } }, `Hadiah jika benar: +${gain} energi`);
    qhost.prepend(tag);
    ctl.result.then(r => {
      if (over) return;
      onAnswer(r);
      if (r.correct) { energy += gain; score += 30; sfx('coin'); say(`+${gain} energi!`); }
      else say('Belum tepat — tidak ada energi.');
      refresh();
    });
    ctl.next.then(() => { if (!over) ask(); });
  }

  function nextWave() {
    if (waveOn || over) return;
    if (wave >= wavesList.length) return;
    waveOn = true; running = true; wave++;
    startBtn.disabled = true;
    queue = [];
    wavesList[wave - 1].forEach(([k, n]) => { for (let i = 0; i < n; i++) queue.push(k); });
    queue.sort(() => Math.random() - 0.5);
    if (queue.includes('boss')) { queue = queue.filter(k => k !== 'boss'); queue.splice(Math.floor(queue.length / 3), 0, 'boss'); }
    spawnT = 0;
    say(`Gelombang ${wave} datang!`);
    sfx('turbo');
    refresh();
  }

  canvas.addEventListener('pointerdown', e => {
    if (over) return;
    const r = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / r.width * COLS), y = Math.floor((e.clientY - r.top) / r.height * ROWS);
    if (pathCells.has(x + ',' + y)) return say('Menara tidak bisa dibangun di jalur monster.');
    if (towers.some(tw => tw.x === x && tw.y === y)) return say('Petak ini sudah ada menara.');
    const tw = TOWERS[sel];
    if (energy < tw.cost) { sfx('wrong'); return say(`Energi kurang (butuh ${tw.cost}). Jawab soal dulu!`); }
    energy -= tw.cost;
    towers.push({ x, y, type: sel, cd: 0, flash: 0 });
    sfx('build');
    say(`Menara ${tw.name} dibangun.`);
    refresh();
  });

  function spawn(k) {
    const f = FOES[k];
    const hpMul = 1 + (wave - 1) * 0.05;
    foes.push({ k, hp: f.hp * hpMul, max: f.hp * hpMul, d: 0, sp: f.sp * D.speed * TS * 0.75, w: f.w, slow: 0 });
  }

  function update(dt) {
    t += dt;
    if (!running) return;
    if (queue.length) { spawnT -= dt; if (spawnT <= 0) { spawn(queue.shift()); spawnT = 1.15; } }
    for (const f of foes) { f.slow = Math.max(0, f.slow - dt); f.d += f.sp * (f.slow > 0 ? 0.5 : 1) * dt; if (f.d >= total) { f.dead = true; f.leak = true; } }
    for (const f of foes) if (f.leak && f.dead) { const dmg = f.k === 'boss' ? 5 : 1; baseHp -= dmg; sfx('hit'); fx.push({ x: BASE[0] * TS, y: BASE[1] * TS, txt: '-' + dmg, c: '#FF5D5D', t: 1 }); f.leak = false; refresh(); }
    for (const tw of towers) {
      const T = TOWERS[tw.type]; tw.cd -= dt; tw.flash = Math.max(0, tw.flash - dt);
      if (tw.cd > 0) continue;
      const cx = tw.x * TS + TS / 2, cy = tw.y * TS + TS / 2;
      let best = null, bd = -1;
      for (const f of foes) {
        if (f.dead) continue;
        const [fx_, fy_] = posAt(f.d);
        if (Math.hypot(fx_ - cx, fy_ - cy) <= T.range * TS && f.d > bd) { bd = f.d; best = f; }
      }
      if (best) { tw.cd = 1 / T.rate; tw.flash = 0.12; shots.push({ x: cx, y: cy, target: best, T, left: T.chain || 0 }); sfx('shoot'); }
    }
    for (const s of shots) {
      if (s.target.dead) { s.done = true; continue; }
      const [tx, ty] = posAt(s.target.d);
      const dx = tx - s.x, dy = ty - s.y, dist = Math.hypot(dx, dy), st = 480 * dt;
      if (dist <= st + 6) {
        hit(s.target, s.T); s.done = true;
        if (s.left > 0) {
          const nx = foes.filter(f => !f.dead && f !== s.target).sort((a, b) => Math.abs(a.d - s.target.d) - Math.abs(b.d - s.target.d))[0];
          if (nx && Math.abs(nx.d - s.target.d) < TS * 2.5) shots.push({ x: tx, y: ty, target: nx, T: s.T, left: s.left - 1 });
        }
      } else { s.x += dx / dist * st; s.y += dy / dist * st; }
    }
    shots = shots.filter(s => !s.done);
    foes = foes.filter(f => !f.dead);
    fx = fx.filter(e => (e.t -= dt) > 0);
    if (baseHp <= 0) return end(false);
    if (waveOn && !queue.length && !foes.length) {
      waveOn = false; running = false;
      score += 100;
      const bonus = 10 + wave * 3;
      energy += bonus;
      say(`Gelombang ${wave} selesai! Bonus +${bonus} energi.`);
      sfx('win'); refresh();
      if (wave >= wavesList.length) return end(true);
      startBtn.disabled = false;
      startBtn.textContent = `Mulai Gelombang ${wave + 1}`;
    }
  }

  function hit(f, T) {
    f.hp -= T.dmg;
    if (T.slow) f.slow = 1.6;
    if (f.hp <= 0 && !f.dead) {
      f.dead = true; kills++; score += 5; energy += 2;
      const [x, y] = posAt(f.d);
      fx.push({ x: x - 8, y: y - 20, txt: '+2', c: '#FFD23F', t: 0.8 });
      refresh();
    }
  }

  const tilesImg = { path: load('tile_dirt', 'bg'), g0: load('tile_grass0', 'bg'), g1: load('tile_flowers', 'bg') };
  const S = { core: load('base_core'), shot_cannon: load('shot_cannon'), shot_ice: load('shot_ice'), shot_bolt: load('shot_bolt') };
  ['cannon', 'ice', 'bolt'].forEach(k => { S['t_' + k] = load('tower_' + k); });
  ['slime', 'bat', 'crab', 'ghost', 'golem', 'boss'].forEach(k => { S['m_' + k + '0'] = load(`mon_${k}_0`); S['m_' + k + '1'] = load(`mon_${k}_1`); });

  function draw() {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const p = pathCells.has(c + ',' + r);
      const im = p ? tilesImg.path : ((r + c) % 3 ? tilesImg.g0 : tilesImg.g1);
      if (im.complete) g.drawImage(im, c * TS, r * TS, TS, TS);
    }
    if (S.core.complete) g.drawImage(S.core, BASE[0] * TS - 10, BASE[1] * TS - 26, 76, 76);
    for (const tw of towers) {
      const im = S['t_' + tw.type];
      if (im.complete) g.drawImage(im, tw.x * TS + 4, tw.y * TS - 18, 48, 72);
      if (tw.flash > 0) { g.fillStyle = TOWERS[tw.type].color; g.globalAlpha = 0.5; g.fillRect(tw.x * TS + 18, tw.y * TS - 6, 20, 8); g.globalAlpha = 1; }
    }
    const fr = Math.floor(t * 4) % 2;
    for (const f of foes) {
      const [x, y] = posAt(f.d);
      const im = S['m_' + f.k + fr];
      if (!im.complete) continue;
      const hh = f.w * (im.naturalHeight / Math.max(1, im.naturalWidth));
      g.drawImage(im, x - f.w / 2, y - hh + 14, f.w, hh);
      g.fillStyle = '#16224F'; g.fillRect(x - 18, y - hh + 6, 36, 6);
      g.fillStyle = f.slow > 0 ? '#5CC8FF' : '#3DCB6C';
      g.fillRect(x - 17, y - hh + 7, 34 * clamp(f.hp / f.max, 0, 1), 4);
    }
    for (const s of shots) if (S[s.T.shot].complete) g.drawImage(S[s.T.shot], s.x - 8, s.y - 8, 16, 16);
    g.font = '12px "Press Start 2P"';
    for (const e of fx) { g.fillStyle = e.c; g.fillText(e.txt, e.x + 14, e.y - (1 - e.t) * 20); }
    if (!over && !waveOn) { g.fillStyle = 'rgba(22,34,79,.55)'; g.fillRect(0, 0, 232, 26); g.fillStyle = '#FFD23F'; g.font = '10px Silkscreen'; g.fillText('SIAP? TEKAN MULAI GELOMBANG', 8, 17); }
  }

  function cleanup() {
    over = true; running = false;
    cancelAnimationFrame(raf);
    ctl?.destroy();
  }

  function end(win) {
    if (over) return;
    over = true; running = false;
    ctl?.destroy(); qhost.innerHTML = '';
    sfx(win ? 'win' : 'lose');
    say(win ? 'Markas selamat! Semua gelombang bertahan.' : 'Pertahanan berakhir…');
    const fin = score + Math.max(0, baseHp) * 20 + (win ? 400 : 0);
    const secs = Math.max(1, Math.round((performance.now() - t0) / 1000));
    setTimeout(() => {
      cleanup();
      onFinish({ win, score: fin, wave, totalWaves: wavesList.length, kills, baseHp: Math.max(0, baseHp), seconds: secs });
    }, pNum ? 900 : 1600);
  }

  function loop(ts) {
    if (!last) last = ts;
    const dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    if (!paused && !over) for (let i = 0; i < speed; i++) update(dt);
    draw();
    if (!over) raf = requestAnimationFrame(loop);
  }

  refresh();
  ask();
  raf = requestAnimationFrame(loop);
  return cleanup;
}

export async function start(ctx) {
  if (ctx.vs2p && ctx.p1State && ctx.p2State) return startVs(ctx);

  const { root, pool, difficulty } = ctx;
  const match = new Match(ctx.subject);
  const stop = runDefenseMatch({
    mount: root,
    pool,
    difficulty,
    wavesList: SOLO_WAVES,
    pNum: 0,
    playerName: '',
    onAnswer: r => match.rec(r),
    onFinish: out => ctx.finish({
      score: out.score,
      correct: match.correct,
      total: match.total,
      outcome: out.win ? 'win' : 'lose',
      log: match.log,
      seconds: match.seconds,
      note: `Gelombang ${out.wave}/${out.totalWaves}, ${out.kills} monster`,
    }),
  });
  return { destroy: stop };
}

async function startVs(ctx) {
  const { root, pool, difficulty, p1State, p2State } = ctx;
  let alive = true, stopCur = null;
  const t0 = performance.now();

  const promptScreen = (title, desc, btn) => new Promise(res => {
    root.innerHTML = '';
    root.append(h('div', { class: 'px-card cream', style: { textAlign: 'center', padding: '28px 18px' } },
      h('span', { class: 'tag', style: { background: 'var(--orange)', color: '#fff' } }, 'TOWER DEFENSE · LOCAL 2P VS'),
      h('h2', { class: 'ui-h', style: { fontSize: '26px', margin: '10px 0' } }, title),
      h('p', {}, desc),
      h('button', { class: 'px-btn green big', onclick: () => { sfx('click'); res(); } }, btn)));
  });

  const playOne = (pState, pNum) => new Promise(res => {
    root.innerHTML = '';
    stopCur = runDefenseMatch({
      mount: root,
      pool,
      difficulty,
      wavesList: VS_WAVES,
      pNum,
      playerName: pState.playerName,
      onAnswer: r => recordPlayerAnswer(pState, r),
      onFinish: out => {
        pState.score = out.score;
        pState.lives = out.baseHp;
        pState.progress = out.wave;
        pState.elapsedTime = out.seconds;
        pState.finished = true;
        pState.outcome = out.win ? 'win' : 'lose';
        pState.stats = out;
        pState.progressLabel = `Gelombang ${out.wave}/${out.totalWaves} (HP ${out.baseHp}/10, ${out.kills} kill)`;
        res();
      },
    });
  });

  (async () => {
    await promptScreen(`Giliran 1: ${p1State.playerName}`, 'Pertahankan markas dalam 3 gelombang cepat! Jawab soal untuk energi dan bangun menara.', `Mulai ${p1State.playerName} ▶`);
    if (!alive) return;
    await playOne(p1State, 1);
    if (!alive) return;

    await promptScreen(`Giliran 2: ${p2State.playerName}`, `${p1State.playerName} meraih skor ${fmtNum(p1State.score)} (${p1State.progressLabel}). Sekarang giliran ${p2State.playerName}!`, `Mulai ${p2State.playerName} ▶`);
    if (!alive) return;
    await playOne(p2State, 2);
    if (!alive) return;

    let winner = 'draw';
    if (p1State.stats.win !== p2State.stats.win) winner = p1State.stats.win ? 1 : 2;
    else if (p1State.score !== p2State.score) winner = p1State.score > p2State.score ? 1 : 2;
    else if (p1State.lives !== p2State.lives) winner = p1State.lives > p2State.lives ? 1 : 2;

    p1State.outcome = winner === 'draw' ? 'draw' : (winner === 1 ? 'win' : 'lose');
    p2State.outcome = winner === 'draw' ? 'draw' : (winner === 2 ? 'win' : 'lose');

    ctx.finish({
      vs2p: true,
      winner,
      p1: p1State,
      p2: p2State,
      progressTitle: 'Pertahanan Markas',
      seconds: Math.max(1, Math.round((performance.now() - t0) / 1000)),
      note: 'Perbandingan Pertahanan 3 Gelombang',
    });
  })();

  return { destroy() { alive = false; stopCur?.(); } };
}
