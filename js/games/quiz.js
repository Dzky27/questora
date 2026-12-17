import { h, clamp, rnd, pick, sleep } from '../util.js';
import { renderQuestion } from '../qui.js';
import { sfx } from '../audio.js';
import { avatarSrc, AVATARS } from '../sprites.js';
import { Match, DIFF, playerInfo } from './common.js';
import { recordPlayerAnswer } from '../store.js';

const ROUNDS = 5, MAXHP = 100;

export async function start(ctx) {
  const { root, pool, vs2p, p1State, p2State } = ctx;
  const D = DIFF[ctx.difficulty] || DIFF.normal;
  const me = playerInfo();
  const match = new Match(ctx.subject);
  const hotseat = vs2p || ctx.opponent === 'teman';

  const A = hotseat && p1State
    ? { name: p1State.playerName, avatar: p1State.avatar, hp: MAXHP, pts: 0, state: p1State, key: 'p1' }
    : { ...me, hp: MAXHP, pts: 0, state: null, key: 'p1' };
  const foeDefaultAvatar = pick(AVATARS.filter(a => a !== A.avatar));
  const B = hotseat && p2State
    ? { name: p2State.playerName, avatar: p2State.avatar, hp: MAXHP, pts: 0, state: p2State, key: 'p2' }
    : { name: hotseat ? 'PLAYER 2' : 'Robot', avatar: foeDefaultAvatar, hp: MAXHP, pts: 0, state: null, key: 'p2' };

  let alive = true, activeCtl = null;
  const t0 = performance.now();

  const side = (P, cls, pNum) => {
    const hp = h('i', { style: { width: '100%' } });
    const pts = h('b', {}, '0');
    const img = h('img', { class: 'av', src: avatarSrc(P.avatar), alt: P.name });
    const nm = h('b', { class: 'ui-h' }, P.name);
    const hpt = h('span', { class: 'bar-t' }, MAXHP);
    const el = h('div', { class: 'side ' + cls },
      hotseat ? h('span', { class: `tag p${pNum}-tag`, style: { display: 'inline-block', marginBottom: '4px' } }, `PLAYER ${pNum}`) : null,
      img, nm,
      h('div', { class: 'bar', style: { width: '100%' } }, hp, hpt),
      h('span', { class: 'chip' }, 'Poin ', pts));
    return { el, hp, hpt, pts, img, nm };
  };

  const L = side(A, '', 1), Rr = side(B, 'r', 2);
  const info = h('div', { class: 'hud-f', style: { textAlign: 'center' } });
  const duel = h('div', { class: 'px-card cream' }, h('div', { class: 'duel' }, L.el, h('div', { style: { textAlign: 'center' } }, h('div', { class: 'vs' }, 'VS'), info), Rr.el));
  const timer = h('span', { class: 'timer' }, '--');
  const qhost = h('div', { class: 'qpanel' });
  const overlay = h('div', { class: 'px-card cream', style: { textAlign: 'center' } });

  root.append(
    duel,
    h('div', { class: 'hud' }, timer, h('span', { class: 'chip' }, hotseat ? `Local 2P VS (${A.name} vs ${B.name})` : 'Lawan: Robot ' + D.label)),
    overlay,
    qhost
  );

  function paint() {
    for (const [P, S] of [[A, L], [B, Rr]]) {
      S.hp.style.width = clamp(P.hp, 0, MAXHP) + '%';
      S.hpt.textContent = Math.max(0, P.hp);
      S.pts.textContent = P.pts;
    }
  }

  function fx(attacker, defender, dmg) {
    const [as, ds] = attacker === A ? [L, Rr] : [Rr, L];
    as.el.classList.add('act');
    setTimeout(() => ds.el.classList.add('hit'), 200);
    const f = h('div', { class: 'floaty', style: { position: 'static', display: 'block', textAlign: 'center' } }, '-' + dmg);
    ds.el.append(f);
    setTimeout(() => { as.el.classList.remove('act'); ds.el.classList.remove('hit'); f.remove(); }, 900);
  }

  const msg = (title, body, btn) => new Promise(res => {
    overlay.hidden = false;
    overlay.innerHTML = '';
    overlay.append(
      h('h2', { class: 'ui-h', style: { fontSize: '24px' } }, title),
      body ? h('p', {}, body) : null,
      btn ? h('button', { class: 'px-btn green big', onclick: () => { overlay.hidden = true; sfx('click'); res(); } }, btn) : null
    );
    if (!btn) res();
  });

  async function turn(P, Q, round) {
    info.textContent = `Ronde ${round}/${ROUNDS} · Giliran ${P.name}`;
    const isHuman = P === A || hotseat;
    if (isHuman) {
      if (hotseat) await msg(`Giliran ${P.name}`, `Serahkan perangkat ke ${P.name}. Tekan tombol saat siap menjawab!`, `Siap (${P.name}) ▶`);
      if (!alive) return 0;
      const q = hotseat ? pool.nextFor(P.key) : pool.next();
      const long = q.type !== 'single' || q.passageId;
      const lim = long ? 50 : 30;
      activeCtl = renderQuestion(qhost, q, {
        passage: pool.passage(q),
        passageOpen: true,
        timeLimit: lim,
        playerBadge: hotseat ? P.name : null,
        playerBadgeClass: P === A ? 'p1-tag' : 'p2-tag',
        onTick: l => { timer.textContent = Math.ceil(l) + 'd'; timer.classList.toggle('low', l <= 8); },
        nextLabel: 'Lanjut ▶',
      });
      const r = await activeCtl.result;
      if (!alive) return 0;
      if (P.state) recordPlayerAnswer(P.state, r);
      if (P === A) match.rec(r);
      let dmg = 0;
      if (r.correct) {
        const speed = clamp(1 - r.timeMs / 1000 / lim, 0, 1);
        const bonus = Math.round(speed * 10);
        dmg = 20 + bonus;
        P.pts += 100 + bonus * 5;
        Q.hp -= dmg;
        fx(P, Q, dmg);
        paint();
      }
      await activeCtl.next;
      activeCtl = null;
      qhost.innerHTML = '';
      timer.textContent = '--';
      return dmg;
    } else {
      info.textContent += ' (berpikir…)';
      await sleep(1100 + rnd(0, 1000));
      if (!alive) return 0;
      const q = pool.next();
      const p = clamp(D.bot - (pool.tier(q) - 1) * 0.1, 0.2, 0.95);
      const ok = Math.random() < p;
      let dmg = 0;
      if (ok) { dmg = 20 + Math.round(rnd(0, 8)); P.pts += 100; Q.hp -= dmg; fx(P, Q, dmg); sfx('hit'); paint(); }
      qhost.innerHTML = '';
      qhost.append(h('div', { class: 'px-card', style: { textAlign: 'center' } }, h('b', { class: 'ui-h' }, ok ? 'Robot menjawab benar dan menyerang!' : 'Robot salah menjawab.')));
      await sleep(1300);
      qhost.innerHTML = '';
      return dmg;
    }
  }

  (async () => {
    paint();
    if (hotseat) {
      await msg('Quiz Battle — Local 2 Player VS', `${A.name} melawan ${B.name} secara bergantian dalam ${ROUNDS} ronde! Jawaban benar & cepat memberi serangan lebih besar.`, 'Mulai Duel ▶');
    } else {
      await msg('Quiz Battle', `${A.name} melawan Robot. ${ROUNDS} ronde — jawaban benar dan cepat melukai lawan!`, 'Mulai Duel ▶');
    }

    for (let r = 1; r <= ROUNDS && alive; r++) {
      await turn(A, B, r);
      if (!alive || B.hp <= 0) break;
      await turn(B, A, r);
      if (!alive || A.hp <= 0) break;
    }
    if (!alive) return;
    overlay.hidden = true;

    const aWin = A.hp > B.hp || (A.hp === B.hp && A.pts > B.pts);
    const draw = A.hp === B.hp && A.pts === B.pts;
    const elapsed = Math.max(1, Math.round((performance.now() - t0) / 1000));

    await msg(
      draw ? 'Duel Seri!' : (aWin ? `${A.name} Menang!` : `${B.name} Menang!`),
      `HP akhir: ${A.name} ${Math.max(0, A.hp)} HP (${A.pts} poin) · ${B.name} ${Math.max(0, B.hp)} HP (${B.pts} poin)`,
      'Lihat Hasil ▶'
    );
    if (!alive) return;

    if (vs2p && p1State && p2State) {
      p1State.lives = Math.max(0, A.hp);
      p2State.lives = Math.max(0, B.hp);
      p1State.progress = Math.max(0, A.hp);
      p2State.progress = Math.max(0, B.hp);
      p1State.progressLabel = `${Math.max(0, A.hp)}/${MAXHP} HP`;
      p2State.progressLabel = `${Math.max(0, B.hp)}/${MAXHP} HP`;
      p1State.score = A.pts + Math.max(0, A.hp) * 3 + (aWin && !draw ? 300 : draw ? 150 : 0);
      p2State.score = B.pts + Math.max(0, B.hp) * 3 + (!aWin && !draw ? 300 : draw ? 150 : 0);
      p1State.finished = true;
      p2State.finished = true;
      p1State.elapsedTime = elapsed;
      p2State.elapsedTime = elapsed;
      const winner = draw ? 'draw' : (aWin ? 1 : 2);
      p1State.outcome = draw ? 'draw' : (aWin ? 'win' : 'lose');
      p2State.outcome = draw ? 'draw' : (!aWin ? 'win' : 'lose');
      ctx.finish({
        vs2p: true,
        winner,
        p1: p1State,
        p2: p2State,
        progressTitle: 'Sisa HP',
        seconds: elapsed,
        note: `Duel ${ROUNDS} Ronde`,
      });
    } else {
      const score = A.pts + Math.max(0, A.hp) * 3 + (aWin ? 300 : 0);
      ctx.finish({
        score,
        correct: match.correct,
        total: match.total,
        outcome: aWin ? 'win' : 'lose',
        log: match.log,
        seconds: match.seconds,
        note: draw ? 'Seri' : undefined,
      });
    }
  })();

  return { destroy() { alive = false; activeCtl?.destroy(); } };
}
