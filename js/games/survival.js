import { h, clamp, sleep, shuffle } from '../util.js';
import { renderQuestion } from '../qui.js';
import { sfx } from '../audio.js';
import { avatarSrc, AVATARS } from '../sprites.js';
import { Match, DIFF, playerInfo } from './common.js';
import { recordPlayerAnswer } from '../store.js';

const LIVES = 3, MAX_ROUNDS = 12, BOTS = ['Anu', 'Budi', 'Cici', 'Dodi', 'Eka'];

export async function start(ctx) {
  const { root, pool, vs2p, p1State, p2State } = ctx;
  const D = DIFF[ctx.difficulty] || DIFF.normal;
  const me = playerInfo();
  const match = new Match(ctx.subject);
  const t0 = performance.now();

  let F;
  if (vs2p && p1State && p2State) {
    const usedAv = new Set([p1State.avatar, p2State.avatar]);
    const avs = shuffle(AVATARS.filter(a => !usedAv.has(a)));
    F = [
      { name: p1State.playerName, avatar: p1State.avatar, hp: LIVES, human: true, pNum: 1, state: p1State, correct: 0 },
      { name: p2State.playerName, avatar: p2State.avatar, hp: LIVES, human: true, pNum: 2, state: p2State, correct: 0 },
      ...BOTS.slice(0, 4).map((n, i) => ({ name: 'Bot ' + n, avatar: avs[i % avs.length] || 'sari', hp: LIVES, bot: true, correct: 0 })),
    ];
  } else {
    const avs = shuffle(AVATARS.filter(a => a !== me.avatar));
    F = [
      { name: me.name, avatar: me.avatar, hp: LIVES, you: true, human: true, pNum: 1, correct: 0 },
      ...BOTS.map((n, i) => ({ name: 'Bot ' + n, avatar: avs[i], hp: LIVES, bot: true, correct: 0 })),
    ];
  }

  let round = 0, over = false, ctl = null, outAt = null, skip = false, rounds = 0;
  const grid = h('div', { class: 'arena-grid' });
  const info = h('div', { class: 'chip' }, 'Ronde 0');
  const aliveChip = h('span', { class: 'chip' });
  const timer = h('span', { class: 'timer' }, '--');
  const arena = h('div', { class: 'canvas-wrap', style: { backgroundImage: 'url(assets/bg/bg_arena.png)', backgroundSize: 'cover', backgroundPosition: 'center', padding: '8px', boxShadow: '0 0 0 4px var(--navy)' } }, grid);
  const qhost = h('div', { class: 'qpanel' });
  const banner = h('div', { class: 'note' }, vs2p
    ? 'Arena 2 Pemain + 4 Bot (gantian menjawab tiap ronde). Salah = kehilangan 1 nyawa!'
    : 'Soal salah atau waktu habis = kehilangan 1 nyawa. Bertahanlah sampai jadi yang terakhir!');
  const skipBtn = h('button', { class: 'px-btn small orange', hidden: true, onclick: () => { skip = true; } }, 'Lewati ke akhir ▶▶');

  root.append(h('div', { class: 'hud' }, info, aliveChip, h('span', { class: 'chip' }, 'Bot: ' + D.label), timer, skipBtn), arena, banner, qhost);

  const cards = new Map();
  function build() {
    grid.innerHTML = '';
    F.forEach(f => {
      const hp = h('div', { class: 'hp' });
      const badge = h('div', { class: 'floaty', style: { position: 'static', display: 'none' } });
      const c = h('div', { class: 'arena-p' + (f.human ? ' you' : '') + (f.pNum === 2 ? ' p2-arena' : '') },
        f.human && vs2p ? h('span', { class: `tag p${f.pNum}-tag`, style: { fontSize: '10px', padding: '1px 5px' } }, `P${f.pNum}`) : null,
        h('img', { class: 'av', src: avatarSrc(f.avatar), alt: '' }),
        h('span', { class: 'nm' }, f.name),
        hp, badge);
      cards.set(f, { c, hp, badge });
      grid.append(c);
    });
  }

  function paint() {
    let n = 0;
    F.forEach(f => {
      const { c, hp } = cards.get(f);
      c.classList.toggle('dead', f.hp <= 0);
      hp.innerHTML = '';
      for (let i = 0; i < LIVES; i++) hp.append(h('img', { src: `assets/sprites/heart_${i < f.hp ? 'full' : 'empty'}.png`, alt: '' }));
      if (f.hp > 0) n++;
    });
    aliveChip.textContent = `Bertahan: ${n}/${F.length}`;
    return n;
  }

  const show = (f, ok) => {
    const { badge } = cards.get(f);
    badge.style.display = 'block';
    badge.textContent = ok ? 'AMAN' : '-1';
    badge.style.color = ok ? '#279e52' : '#FF5D5D';
    setTimeout(() => { badge.style.display = 'none'; }, 1500);
  };

  const alives = () => F.filter(f => f.hp > 0);
  function resolveBots(tier) {
    const p = clamp(D.bot - (tier - 1) * 0.08 - round * 0.012, 0.15, 0.95);
    const res = new Map();
    alives().filter(f => f.bot).forEach(f => res.set(f, Math.random() < p));
    return res;
  }

  function applyDamage(res) {
    const before = alives();
    const dmg = before.filter(f => res.get(f) === false);
    if (before.length > 1 && dmg.every(f => f.hp <= 1) && dmg.length === before.length) {
      dmg.forEach(f => show(f, true));
      return;
    }
    before.forEach(f => {
      const ok = res.get(f) !== false;
      show(f, ok);
      if (!ok) {
        f.hp--;
        sfx('hit');
        if (f.hp <= 0) {
          f.out = round;
          if (f.you) outAt = round;
        }
      } else {
        f.correct++;
      }
    });
  }

  const askReadyTurn = f => new Promise(res => {
    qhost.innerHTML = '';
    qhost.append(h('div', { class: 'px-card cream', style: { textAlign: 'center' } },
      h('span', { class: `tag p${f.pNum}-tag` }, `RONDE ${round} · PLAYER ${f.pNum}`),
      h('h3', { class: 'ui-h', style: { margin: '6px 0' } }, `Giliran ${f.name} Bertahan!`),
      h('p', { style: { margin: '4px 0 10px' } }, `Serahkan perangkat ke ${f.name} untuk menjawab soalnya sendiri.`),
      h('button', { class: 'px-btn green', onclick: () => { sfx('click'); res(); } }, `Tampilkan Soal ${f.name} ▶`)));
  });

  async function playRound() {
    round++; rounds++;
    info.textContent = `Ronde ${round}/${MAX_ROUNDS}`;
    const res = resolveBots(1);

    if (vs2p) {
      const humansAlive = F.filter(f => f.human && f.hp > 0);
      if (humansAlive.length > 0) {
        for (const f of humansAlive) {
          if (over) return;
          if (humansAlive.length > 1) await askReadyTurn(f);
          if (over) return;
          const q = pool.nextFor(f.pNum === 1 ? 'p1' : 'p2');
          const long = q.type !== 'single' || q.passageId;
          banner.textContent = `${f.name}: Jawab benar agar tidak kehilangan nyawa!`;
          ctl = renderQuestion(qhost, q, {
            passage: pool.passage(q),
            passageOpen: true,
            playerBadge: f.name,
            playerBadgeClass: `p${f.pNum}-tag`,
            timeLimit: long ? 45 : 28,
            onTick: l => { timer.textContent = Math.ceil(l) + 'd'; timer.classList.toggle('low', l <= 8); },
            nextLabel: 'Selesai Giliran ▶',
          });
          const r = await ctl.result;
          if (over) return;
          recordPlayerAnswer(f.state, r);
          if (r.correct) f.state.score += 100;
          res.set(f, r.correct);
          await ctl.next;
          ctl = null;
          qhost.innerHTML = '';
          timer.textContent = '--';
        }
        applyDamage(res);
        paint();
      } else {
        banner.textContent = 'Kedua pemain tersingkir. Menonton sisa bot…';
        skipBtn.hidden = false;
        await sleep(skip ? 80 : 900);
        applyDamage(res);
        paint();
      }
      return;
    }

    // Solo mode
    const q = pool.next();
    const tier = pool.tier(q);
    const soloRes = resolveBots(tier);
    const you = F[0];
    if (you.hp > 0) {
      const long = q.type !== 'single' || q.passageId;
      banner.textContent = 'Jawab dengan benar untuk tetap aman!';
      ctl = renderQuestion(qhost, q, {
        passage: pool.passage(q),
        passageOpen: true,
        timeLimit: long ? 45 : 28,
        onTick: l => { timer.textContent = Math.ceil(l) + 'd'; timer.classList.toggle('low', l <= 8); },
        nextLabel: 'Lanjut ▶',
      });
      const r = await ctl.result;
      match.rec(r);
      soloRes.set(you, r.correct);
      applyDamage(soloRes);
      paint();
      await ctl.next;
      qhost.innerHTML = '';
      timer.textContent = '--';
    } else {
      banner.textContent = 'Kamu tersingkir. Menonton sisa pertarungan…';
      skipBtn.hidden = false;
      await sleep(skip ? 80 : 1200);
      applyDamage(soloRes);
      paint();
    }
  }

  (async () => {
    build(); paint();
    banner.textContent = 'Siap? Pertarungan Survival dimulai!';
    await sleep(800);
    while (!over) {
      if (alives().length <= 1 || round >= MAX_ROUNDS) break;
      // In VS mode, stop immediately if one human eliminated the other and no bots remain or both humans eliminated
      if (vs2p && F[0].hp <= 0 && F[1].hp <= 0) break;
      await playRound();
      if (over) return;
      await sleep(skip ? 20 : 500);
    }
    if (over) return;
    ctl?.destroy();
    qhost.innerHTML = '';

    if (vs2p && p1State && p2State) {
      const f1 = F[0], f2 = F[1];
      const r1 = f1.hp > 0 ? round : (f1.out || 0);
      const r2 = f2.hp > 0 ? round : (f2.out || 0);
      p1State.lives = Math.max(0, f1.hp);
      p2State.lives = Math.max(0, f2.hp);
      p1State.progress = r1;
      p2State.progress = r2;
      p1State.progressLabel = f1.hp > 0 ? `Bertahan (${f1.hp} ♥)` : `Gugur Ronde ${r1}`;
      p2State.progressLabel = f2.hp > 0 ? `Bertahan (${f2.hp} ♥)` : `Gugur Ronde ${r2}`;
      p1State.score += r1 * 30 + Math.max(0, f1.hp) * 60;
      p2State.score += r2 * 30 + Math.max(0, f2.hp) * 60;
      const elapsed = Math.max(1, Math.round((performance.now() - t0) / 1000));
      p1State.elapsedTime = elapsed;
      p2State.elapsedTime = elapsed;

      let winner = 'draw';
      if (f1.hp !== f2.hp) winner = f1.hp > f2.hp ? 1 : 2;
      else if (r1 !== r2) winner = r1 > r2 ? 1 : 2;
      else if (p1State.correctAnswers !== p2State.correctAnswers) winner = p1State.correctAnswers > p2State.correctAnswers ? 1 : 2;

      if (winner === 1) p1State.score += 250;
      else if (winner === 2) p2State.score += 250;

      p1State.outcome = winner === 'draw' ? 'draw' : (winner === 1 ? 'win' : 'lose');
      p2State.outcome = winner === 'draw' ? 'draw' : (winner === 2 ? 'win' : 'lose');

      await sleep(900);
      if (!over) {
        ctx.finish({
          vs2p: true,
          winner,
          p1: p1State,
          p2: p2State,
          progressTitle: 'Status Bertahan',
          seconds: elapsed,
          note: `Arena Survival ${round} Ronde`,
        });
      }
      return;
    }

    const liveList = alives();
    const top = Math.max(...liveList.map(f => f.hp));
    const champs = liveList.filter(f => f.hp === top);
    const youWin = F[0].hp > 0 && (champs.length === 1 || (champs.some(f => f.you) && round >= MAX_ROUNDS && F[0].correct >= Math.max(...champs.map(f => f.correct))));
    banner.textContent = youWin ? 'Kamu bertahan sampai akhir!' : (F[0].hp > 0 ? 'Waktu habis: bukan yang terkuat.' : 'Kamu tersingkir di ronde ' + outAt + '.');
    const score = match.correct * 50 + rounds * 25 + (youWin ? 500 : 0) + F[0].hp * 40;
    sfx(youWin ? 'win' : 'lose');
    await sleep(1400);
    if (!over) ctx.finish({ score, correct: match.correct, total: match.total, outcome: youWin ? 'win' : 'lose', log: match.log, seconds: match.seconds, note: youWin ? 'Juara 1 dari 6' : `Bertahan ${outAt || round} ronde` });
  })();

  return { destroy() { over = true; ctl?.destroy(); } };
}
