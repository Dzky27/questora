import { h, pick, fmtNum } from '../util.js';
import { renderQuestion } from '../qui.js';
import { sfx } from '../audio.js';
import { Match } from './common.js';
import { recordPlayerAnswer } from '../store.js';

const LEVELS = [
  { img: 'bg_ruins', depth: 10, name: 'Reruntuhan' },
  { img: 'bg_jungle', depth: 20, name: 'Hutan' },
  { img: 'world_map', depth: 32, name: 'Peta Dunia' },
];

// Generate a solvable 3x3 puzzle board with an exact scramble depth
function generateBoard(depth) {
  const a = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  let blank = 8, prevB = -1;
  const nb = i => [[1, 3], [0, 2, 4], [1, 5], [0, 4, 6], [1, 3, 5, 7], [2, 4, 8], [3, 7], [4, 6, 8], [5, 7]][i];
  for (let k = 0; k < depth; k++) {
    const opts = nb(blank).filter(x => x !== prevB);
    const j = pick(opts);
    [a[blank], a[j]] = [a[j], a[blank]];
    prevB = blank;
    blank = j;
  }
  if (a.every((v, i) => v === i)) return generateBoard(depth);
  return a;
}

export async function start(ctx) {
  if (ctx.vs2p && ctx.p1State && ctx.p2State) return startVs(ctx);

  const { root, pool } = ctx;
  const match = new Match(ctx.subject);
  let dying = false, level = 0, hearts = 3, moves = 4, used = 0, score = 0, solved = 0, tiles = [], over = false, ctl = null, asking = false;
  const board = h('div', { class: 'pz-board', style: { gridTemplateColumns: 'repeat(3,1fr)', gridTemplateRows: 'repeat(3,1fr)' } });
  const chips = { lv: h('b', {}, ''), mv: h('b', {}, ''), used: h('b', {}, ''), hp: h('b', {}, ''), sc: h('b', {}, '0') };
  const prev = h('img', { class: 'pix', style: { width: '100%', border: '4px solid var(--navy)' }, alt: 'Gambar tujuan' });
  const prevBox = h('details', { class: 'px-card tight' }, h('summary', { class: 'ui-h' }, 'Lihat gambar tujuan'), prev);
  const qhost = h('div', { class: 'qpanel' });
  const askBtn = h('button', { class: 'px-btn orange', onclick: () => ask() }, 'Jawab soal → dapat langkah');
  const msg = h('p', { class: 'note' }, 'Klik kepingan di samping kotak kosong untuk menggesernya.');

  root.append(
    h('div', { class: 'hud' },
      h('span', { class: 'chip' }, 'Gambar ', chips.lv),
      h('span', { class: 'chip' }, 'Langkah tersisa ', chips.mv),
      h('span', { class: 'chip' }, 'Langkah dipakai ', chips.used),
      h('span', { class: 'chip' }, 'Nyawa ', chips.hp),
      h('span', { class: 'chip' }, 'Skor ', chips.sc)),
    h('div', { class: 'pz-wrap' }, h('div', {}, board, msg, prevBox, h('div', { class: 'row' }, askBtn)), qhost)
  );

  const imgUrl = () => `assets/bg/${LEVELS[level].img}.png`;
  function hud() {
    chips.lv.textContent = `${level + 1}/3`;
    chips.mv.textContent = moves;
    chips.used.textContent = used;
    chips.hp.textContent = '♥'.repeat(Math.max(0, hearts)) + '·'.repeat(Math.max(0, 3 - hearts));
    chips.sc.textContent = fmtNum(score);
    askBtn.disabled = asking || over;
  }
  const solvedState = a => a.every((v, i) => v === i);
  function newBoard() {
    tiles = generateBoard(LEVELS[level].depth);
    used = 0;
    prev.src = imgUrl();
  }
  function paint() {
    board.innerHTML = '';
    const url = imgUrl();
    const blank = tiles.indexOf(8);
    tiles.forEach((t, i) => {
      const adj = Math.abs((i % 3) - (blank % 3)) + Math.abs(Math.floor(i / 3) - Math.floor(blank / 3)) === 1;
      const b = h('button', {
        class: 'pz-tile' + (t === 8 ? ' blank' : '') + (adj && moves > 0 && t !== 8 ? ' can' : ''),
        style: t === 8 ? {} : { backgroundImage: `url(${url})`, backgroundSize: '300% 300%', backgroundPosition: `${(t % 3) * 50}% ${Math.floor(t / 3) * 50}%` },
        'aria-label': t === 8 ? 'Kotak kosong' : `Kepingan ${t + 1}`,
        onclick: () => move(i),
      }, t === 8 ? null : h('span', { class: 'n' }, t + 1));
      board.append(b);
    });
    hud();
  }
  function move(i) {
    if (over || asking) return;
    const blank = tiles.indexOf(8);
    const adj = Math.abs((i % 3) - (blank % 3)) + Math.abs(Math.floor(i / 3) - Math.floor(blank / 3)) === 1;
    if (!adj || tiles[i] === 8) return;
    if (moves <= 0) { msg.textContent = 'Langkah habis! Jawab soal untuk mendapat langkah.'; sfx('wrong'); ask(); return; }
    [tiles[i], tiles[blank]] = [tiles[blank], tiles[i]];
    moves--; used++; sfx('click'); paint();
    if (solvedState(tiles)) win();
    else if (moves <= 0) { msg.textContent = 'Langkah habis — jawab soal untuk lanjut.'; ask(); }
  }
  function win() {
    solved++;
    const bonus = 300 + Math.max(0, 40 - used) * 10;
    score += bonus; sfx('win');
    msg.textContent = `Gambar utuh! +${bonus} poin.`; hud();
    if (level === LEVELS.length - 1) return end(true);
    level++;
    setTimeout(() => {
      if (over) return;
      msg.textContent = `Gambar ${level + 1}: ${LEVELS[level].name}. Susun lagi!`;
      newBoard(); moves = Math.max(moves, 3); paint();
    }, 1400);
  }
  function ask() {
    if (asking || over) return;
    asking = true; hud();
    const q = pool.next();
    ctl = renderQuestion(qhost, q, { passage: pool.passage(q), passageOpen: true, nextLabel: 'Lanjut ▶' });
    ctl.result.then(r => {
      match.rec(r);
      const t = pool.tier(q);
      if (r.correct) { const g = 2 + t; moves += g; score += 50; msg.textContent = `Benar! +${g} langkah.`; }
      else { hearts = Math.max(0, hearts - 1); msg.textContent = 'Belum tepat. Nyawa berkurang.'; if (hearts <= 0) { dying = true; hud(); } }
      hud();
    });
    ctl.next.then(() => {
      qhost.innerHTML = ''; asking = false;
      if (dying) return end(false);
      if (!over) { if (moves <= 0 && !solvedState(tiles)) ask(); else paint(); }
    });
  }
  function end(win) {
    if (over) return;
    over = true; sfx(win ? 'win' : 'lose');
    qhost.innerHTML = '';
    qhost.append(h('div', { class: 'px-card', style: { textAlign: 'center' } }, h('h2', { class: 'ui-h' }, win ? 'Semua gambar selesai!' : 'Nyawa habis'), h('p', {}, win ? 'Hebat!' : 'Jangan menyerah, coba lagi.')));
    setTimeout(() => ctx.finish({ score: score + hearts * 50, correct: match.correct, total: match.total, outcome: win ? 'win' : 'lose', log: match.log, seconds: match.seconds, solved, note: `${solved}/3 gambar` }), 1600);
  }
  newBoard(); paint();
  return { destroy() { over = true; ctl?.destroy(); } };
}

/**
 * Local 2 Player Turn-Based Puzzle Challenge:
 * Each player plays a comparable 3x3 puzzle round (depth 12 scramble), recording time, moves used, and score.
 */
async function startVs(ctx) {
  const { root, pool, p1State, p2State } = ctx;
  let alive = true, activeCtl = null;
  const matchStart = performance.now();

  async function runTurn(pState, pNum, levelCfg) {
    return new Promise(resolve => {
      root.innerHTML = '';
      let hearts = 3, moves = 5, used = 0, score = 0, solved = 0, asking = false, turnOver = false;
      const tiles = generateBoard(12); // Comparable difficulty for both players
      const turnT0 = performance.now();
      const url = `assets/bg/${levelCfg.img}.png`;

      const chips = { mv: h('b', {}, '5'), used: h('b', {}, '0'), hp: h('b', {}, '♥♥♥'), sc: h('b', {}, '0'), tm: h('b', {}, '0d') };
      const board = h('div', { class: 'pz-board', style: { gridTemplateColumns: 'repeat(3,1fr)', gridTemplateRows: 'repeat(3,1fr)' } });
      const prev = h('img', { class: 'pix', src: url, style: { width: '100%', border: '4px solid var(--navy)' }, alt: 'Gambar tujuan' });
      const prevBox = h('details', { class: 'px-card tight' }, h('summary', { class: 'ui-h' }, 'Lihat gambar tujuan'), prev);
      const qhost = h('div', { class: 'qpanel' });
      const msg = h('p', { class: 'note' }, `Giliran ${pState.playerName}: susun gambar ${levelCfg.name} dengan langkah sesedikit dan secepat mungkin!`);
      const askBtn = h('button', { class: 'px-btn orange', onclick: () => ask() }, 'Jawab Soal (+Langkah)');
      const giveUpBtn = h('button', { class: 'px-btn small ghost', onclick: () => finishTurn(false) }, 'Akhiri Giliran');

      const tickId = setInterval(() => {
        if (!alive || turnOver) return;
        chips.tm.textContent = Math.round((performance.now() - turnT0) / 1000) + 'd';
      }, 500);

      function hud() {
        chips.mv.textContent = moves;
        chips.used.textContent = used;
        chips.hp.textContent = '♥'.repeat(Math.max(0, hearts)) + '·'.repeat(Math.max(0, 3 - hearts));
        chips.sc.textContent = fmtNum(score);
        askBtn.disabled = asking || turnOver;
      }

      function paint() {
        board.innerHTML = '';
        const blank = tiles.indexOf(8);
        tiles.forEach((t, i) => {
          const adj = Math.abs((i % 3) - (blank % 3)) + Math.abs(Math.floor(i / 3) - Math.floor(blank / 3)) === 1;
          board.append(h('button', {
            class: 'pz-tile' + (t === 8 ? ' blank' : '') + (adj && moves > 0 && t !== 8 ? ' can' : ''),
            style: t === 8 ? {} : { backgroundImage: `url(${url})`, backgroundSize: '300% 300%', backgroundPosition: `${(t % 3) * 50}% ${Math.floor(t / 3) * 50}%` },
            'aria-label': t === 8 ? 'Kotak kosong' : `Kepingan ${t + 1}`,
            onclick: () => move(i),
          }, t === 8 ? null : h('span', { class: 'n' }, t + 1)));
        });
        hud();
      }

      function move(i) {
        if (turnOver || asking || !alive) return;
        const blank = tiles.indexOf(8);
        const adj = Math.abs((i % 3) - (blank % 3)) + Math.abs(Math.floor(i / 3) - Math.floor(blank / 3)) === 1;
        if (!adj || tiles[i] === 8) return;
        if (moves <= 0) { msg.textContent = 'Langkah habis! Jawab soal untuk mendapat langkah tambahan.'; sfx('wrong'); ask(); return; }
        [tiles[i], tiles[blank]] = [tiles[blank], tiles[i]];
        moves--; used++; sfx('click'); paint();
        if (tiles.every((v, idx) => v === idx)) {
          solved = 1;
          finishTurn(true);
        } else if (moves <= 0) {
          msg.textContent = 'Langkah habis — jawab soal untuk lanjut.';
          ask();
        }
      }

      function ask() {
        if (asking || turnOver || !alive) return;
        asking = true; hud();
        const q = pool.nextFor(pNum === 1 ? 'p1' : 'p2');
        let dying = false;
        activeCtl = renderQuestion(qhost, q, {
          passage: pool.passage(q),
          passageOpen: true,
          playerBadge: pState.playerName,
          playerBadgeClass: `p${pNum}-tag`,
          nextLabel: 'Lanjut Puzzle ▶',
        });
        activeCtl.result.then(r => {
          if (!alive || turnOver) return;
          recordPlayerAnswer(pState, r);
          const t = pool.tier(q);
          if (r.correct) { const g = 3 + t; moves += g; score += 60; msg.textContent = `Benar! +${g} langkah geser.`; }
          else { hearts = Math.max(0, hearts - 1); msg.textContent = 'Belum tepat. Nyawa berkurang 1.'; if (hearts <= 0) dying = true; }
          hud();
        });
        activeCtl.next.then(() => {
          activeCtl = null;
          qhost.innerHTML = '';
          asking = false;
          if (dying) return finishTurn(false);
          if (!turnOver && alive) {
            if (moves <= 0) ask();
            else paint();
          }
        });
      }

      function finishTurn(isSolved) {
        if (turnOver) return;
        turnOver = true;
        clearInterval(tickId);
        activeCtl?.destroy();
        activeCtl = null;
        const secs = Math.max(1, Math.round((performance.now() - turnT0) / 1000));
        const solveBonus = isSolved ? (400 + Math.max(0, 35 - used) * 12 + Math.max(0, 120 - secs) * 3) : 0;
        pState.lives = hearts;
        pState.score = score + solveBonus + hearts * 40;
        pState.progress = solved;
        pState.elapsedTime = secs;
        pState.finished = true;
        pState.progressLabel = isSolved ? `Selesai (${used} langkah, ${secs}d)` : `Belum utuh (${used} langkah, ${secs}d)`;
        pState.extraStat = ['Langkah & Waktu', `${used} langkah · ${secs} detik`];
        pState.stats = { solved: isSolved, movesUsed: used, seconds: secs };
        sfx(isSolved ? 'win' : 'lose');
        resolve();
      }

      root.append(
        h('div', { class: 'hud' },
          h('span', { class: `tag p${pNum}-tag` }, `GILIRAN PLAYER ${pNum}: ${pState.playerName}`),
          h('span', { class: 'chip' }, 'Langkah ', chips.mv),
          h('span', { class: 'chip' }, 'Dipakai ', chips.used),
          h('span', { class: 'chip' }, 'Waktu ', chips.tm),
          h('span', { class: 'chip' }, 'Nyawa ', chips.hp),
          h('span', { class: 'chip' }, 'Skor ', chips.sc)),
        h('div', { class: 'pz-wrap' }, h('div', {}, board, msg, prevBox, h('div', { class: 'row' }, askBtn, giveUpBtn)), qhost)
      );
      paint();
    });
  }

  const promptReady = (title, desc, btnLabel) => new Promise(res => {
    root.innerHTML = '';
    root.append(h('div', { class: 'px-card cream', style: { textAlign: 'center', padding: '28px 18px' } },
      h('span', { class: 'tag', style: { background: 'var(--orange)', color: '#fff' } }, 'PUZZLE CHALLENGE · LOCAL 2P VS'),
      h('h2', { class: 'ui-h', style: { fontSize: '26px', margin: '10px 0' } }, title),
      h('p', {}, desc),
      h('button', { class: 'px-btn green big', onclick: () => { sfx('click'); res(); } }, btnLabel)));
  });

  (async () => {
    await promptReady(
      `Giliran 1: ${p1State.playerName}`,
      `Setiap pemain menyelesaikan 1 puzzle 3×3 dengan tingkat kesulitan setara (12 acakan). Waktu, jumlah langkah, dan jawaban benar menentukan pemenang!`,
      `Mulai Giliran ${p1State.playerName} ▶`
    );
    if (!alive) return;
    await runTurn(p1State, 1, LEVELS[0]);
    if (!alive) return;

    await promptReady(
      `Giliran 2: ${p2State.playerName}`,
      `${p1State.playerName} selesai dengan skor ${fmtNum(p1State.score)} (${p1State.progressLabel}). Serahkan perangkat ke ${p2State.playerName}!`,
      `Mulai Giliran ${p2State.playerName} ▶`
    );
    if (!alive) return;
    await runTurn(p2State, 2, LEVELS[1]);
    if (!alive) return;

    let winner = 'draw';
    if (p1State.progress !== p2State.progress) winner = p1State.progress > p2State.progress ? 1 : 2;
    else if (p1State.score !== p2State.score) winner = p1State.score > p2State.score ? 1 : 2;
    else if (p1State.stats.movesUsed !== p2State.stats.movesUsed) winner = p1State.stats.movesUsed < p2State.stats.movesUsed ? 1 : 2;
    else if (p1State.elapsedTime !== p2State.elapsedTime) winner = p1State.elapsedTime < p2State.elapsedTime ? 1 : 2;

    p1State.outcome = winner === 'draw' ? 'draw' : (winner === 1 ? 'win' : 'lose');
    p2State.outcome = winner === 'draw' ? 'draw' : (winner === 2 ? 'win' : 'lose');

    ctx.finish({
      vs2p: true,
      winner,
      p1: p1State,
      p2: p2State,
      progressTitle: 'Hasil Puzzle',
      seconds: Math.max(1, Math.round((performance.now() - matchStart) / 1000)),
      note: 'Perbandingan Performa Puzzle 2 Pemain',
    });
  })();

  return { destroy() { alive = false; activeCtl?.destroy(); } };
}
