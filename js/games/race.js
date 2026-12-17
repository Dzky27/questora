import { h, clamp, rnd, pick, fmtNum, spr } from '../util.js';
import { renderQuestion } from '../qui.js';
import { sfx } from '../audio.js';
import { load, avatarSrc } from '../sprites.js';
import { Match, DIFF, playerInfo } from './common.js';

const W = 960, H = 300, TRACK = 1500, PX = 12, LANE = { rival: 188, you: 246 };
export async function start(ctx) {
  const { root, pool } = ctx; const D = DIFF[ctx.difficulty] || DIFF.normal; const me = playerInfo(); const match = new Match(ctx.subject);
  const img = n => load(n, 'bg'), sp = n => load(n);
  const sky = img('race_sky'), far = img('race_hills_far'), near = img('race_hills_near'), trees = img('race_trees'), asph = img('tile_asphalt'), kerb = img('tile_kerb');
  const kart = [sp('kart_blue_0'), sp('kart_blue_1')], rkart = [sp('kart_red_0'), sp('kart_red_1')], flame = [sp('turbo_0'), sp('turbo_1')];
  const canvas = h('canvas', { width: W, height: H, 'aria-label': 'Lintasan balap' }); const g = canvas.getContext('2d'); g.imageSmoothingEnabled = false;
  const hud = { pos: h('b', {}, '-'), combo: h('b', {}, '0'), score: h('b', {}, '0'), timer: h('span', { class: 'timer' }, '--'), dist: h('b', {}, '0') };
  const turboBar = h('i', { style: { width: '0%' } }), speedBar = h('i', { style: { width: '0%' } });
  const turboBtn = h('button', { class: 'px-btn orange', disabled: true, onclick: useTurbo }, 'TURBO (Spasi)');
  const overlay = h('div', { class: 'overlay' }); const wrap = h('div', { class: 'canvas-wrap' }, canvas, overlay);
  const qhost = h('div', { class: 'qpanel' });
  root.append(h('div', { class: 'hud' }, h('span', { class: 'chip' }, 'Posisi ', hud.pos), h('span', { class: 'chip' }, 'Combo ', hud.combo), h('span', { class: 'chip' }, 'Skor ', hud.score), h('span', { class: 'chip' }, 'Jarak ', hud.dist, ' m'), h('span', { class: 'chip' }, 'Lawan: Robot ' + D.label)),
    wrap,
    h('div', { class: 'row' }, h('div', { class: 'meter', style: { flex: 1, minWidth: '200px' } }, h('span', { class: 'hud-f' }, 'Kecepatan'), h('div', { class: 'bar blue' }, speedBar)), h('div', { class: 'meter', style: { flex: 1, minWidth: '200px' } }, h('span', { class: 'hud-f' }, 'Turbo'), h('div', { class: 'bar orange' }, turboBar)), turboBtn, hud.timer),
    qhost);
  const P = { d: 0, v: 6, boost: 0, stumble: 0, turbo: 0 }, R = { d: 0, v: 4.6 * D.speed, boost: 0, next: rnd(4, 7) };
  let combo = 0, maxCombo = 0, score = 0, charge = 0, t = 0, running = false, over = false, raf = 0, last = 0, ctl = null, qn = 0, floaters = [];
  const base = () => 6;
  function useTurbo() { if (!running || charge < 1 || P.turbo > 0) return; charge = 0; P.turbo = 3; sfx('turbo'); pop('TURBO!'); turboUI(); }
  function turboUI() { turboBar.style.width = Math.round(clamp(charge, 0, 1) * 100) + '%'; turboBtn.disabled = !(charge >= 1 && P.turbo <= 0 && running); }
  function pop(txt) { const f = h('div', { class: 'floaty', style: { left: '12%', top: '30%' } }, txt); wrap.append(f); setTimeout(() => f.remove(), 1000); }
  function ask() {
    if (over) return; qn++; const q = pool.next(); const long = q.type !== 'single' || q.passageId;
    ctl = renderQuestion(qhost, q, { passage: pool.passage(q), passageOpen: false, timeLimit: long ? 50 : 30, compact: true,
      onTick: (l) => { hud.timer.textContent = Math.ceil(l) + 'd'; hud.timer.classList.toggle('low', l <= 8); } });
    ctl.result.then(r => { match.rec(r); answered(r); }); ctl.next.then(() => { if (!over) ask(); });
  }
  function answered(r) {
    if (r.correct) { combo++; maxCombo = Math.max(maxCombo, combo); score += 100 + (combo >= 5 ? 50 : 0); P.boost += 14 + Math.min(combo, 6) * 1.5; P.stumble = 0; pop(combo >= 3 ? `COMBO x${combo}!` : 'BOOST!'); if (combo % 3 === 0 && charge < 1) { charge = 1; pop('TURBO SIAP!'); } else charge = Math.min(1, charge + 0.34);
    } else { combo = 0; charge = Math.max(0, charge - 0.34); P.stumble = 1.3; P.boost = 0; P.v = Math.max(3, P.v * 0.5); pop(r.timedOut ? 'WAKTU HABIS' : 'OOPS!'); }
    hud.combo.textContent = combo; hud.score.textContent = fmtNum(score); turboUI();
  }
  function step(dt) {
    t += dt;
    // player
    const target = base() + P.boost + (P.turbo > 0 ? 20 : 0); const accel = P.stumble > 0 ? 2 : 6;
    if (P.stumble > 0) { P.stumble -= dt; P.v += (3 - P.v) * Math.min(1, dt * 4); } else P.v += (target - P.v) * Math.min(1, dt * accel);
    P.boost = Math.max(0, P.boost - 1.6 * dt); if (P.turbo > 0) { P.turbo -= dt; if (P.turbo <= 0) turboUI(); }
    P.d += P.v * dt;
    // rival "answers" now and then
    R.next -= dt; if (R.next <= 0) { R.next = rnd(6, 10) / D.speed; if (Math.random() < D.bot) R.boost += 13; else R.boost = Math.max(0, R.boost - 3); }
    R.boost = Math.max(0, R.boost - 1.6 * dt); R.v += (4.6 * D.speed + R.boost - R.v) * Math.min(1, dt * 3); R.d += R.v * dt;
    const behind = R.d > P.d; hud.pos.textContent = behind ? '2/2' : '1/2'; hud.dist.textContent = Math.floor(Math.min(P.d, TRACK)); speedBar.style.width = clamp(P.v / 34 * 100, 4, 100) + '%';
    if (P.d >= TRACK || R.d >= TRACK) endRace(P.d >= TRACK && (R.d < TRACK || P.d >= R.d));
  }
  function tileX(im, sc, off, y, hgt) { const w = im.naturalWidth * sc; if (!w) return; let x = -((off % w) + w) % w; for (; x < W; x += w) g.drawImage(im, x, y, w, hgt ?? im.naturalHeight * sc); }
  function draw() {
    g.clearRect(0, 0, W, H); const sc = 0.75, o = P.d * PX;
    if (sky.complete) g.drawImage(sky, 0, 0, 1280, 400, 0, 0, W, 300);
    tileX(far, sc, o * 0.1, 40); tileX(near, sc, o * 0.25, 64); tileX(trees, sc, o * 0.6, 96);
    g.fillStyle = '#3DCB6C'; g.fillRect(0, 150, W, 14);
    g.fillStyle = '#4A5278'; g.fillRect(0, 164, W, H - 164);
    if (asph.complete) for (let y = 164; y < H; y += 48) { let x = -((o) % 48); for (; x < W; x += 48) g.drawImage(asph, x, y, 48, 48); }
    if (kerb.complete) { let x = -((o) % 48); for (; x < W; x += 48) { g.drawImage(kerb, 0, 0, 16, 8, x, 160, 48, 14); g.drawImage(kerb, 0, 0, 16, 8, x, H - 14, 48, 14); } }
    g.fillStyle = '#fff'; for (let x = -((o) % 80); x < W; x += 80) g.fillRect(x, 218, 44, 5);
    // finish line
    const fx = 200 + (TRACK - P.d) * PX + 70; if (fx > -40 && fx < W + 40) { for (let y = 164, i = 0; y < H - 14; y += 14, i++) for (let k = 0; k < 2; k++) { g.fillStyle = (i + k) % 2 ? '#fff' : '#16224F'; g.fillRect(fx + k * 14, y, 14, 14); } g.fillStyle = '#FFD23F'; g.font = '14px "Press Start 2P"'; g.fillText('FINISH', fx - 30, 150); }
    // racers
    const fr = Math.floor(t * 12) % 2; const rx = 200 + (R.d - P.d) * PX;
    car(rkart[fr], rx, LANE.rival, R.boost > 6, 'Robot', null); car(kart[fr], 200, LANE.you + (P.stumble > 0 ? Math.sin(t * 40) * 2 : 0), P.boost > 6 || P.turbo > 0, me.name, me.avatar, P.turbo > 0);
    if (rx > W - 10) arrow(true, Math.round(R.d - P.d)); if (rx < -130) arrow(false, Math.round(P.d - R.d));
    // minimap
    g.fillStyle = 'rgba(22,34,79,.8)'; g.fillRect(150, 8, 660, 18); g.fillStyle = '#FFD23F'; g.fillRect(152, 16, 656, 2);
    const mp = d => 156 + clamp(d / TRACK, 0, 1) * 640; g.fillStyle = '#FF5D5D'; g.fillRect(mp(R.d) - 5, 11, 10, 12); g.fillStyle = '#5CC8FF'; g.fillRect(mp(P.d) - 5, 11, 10, 12);
    g.fillStyle = '#fff'; g.font = '10px Silkscreen'; g.fillText('START', 152, 38); g.fillText('FINISH', 760, 38);
    if (P.stumble > 0) { g.fillStyle = 'rgba(160,160,160,.7)'; for (let i = 0; i < 5; i++) g.fillRect(150 - i * 14 - Math.random() * 8, LANE.you - 16 - i * 4 - Math.random() * 6, 10, 10); }
  }
  function car(im, x, y, boosting, name, av, turbo) {
    const w = 132, hh = 66; if (boosting) g.drawImage(flame[Math.floor(t * 14) % 2], x - 70, y - 24, 72, turbo ? 40 : 30);
    if (im.complete) g.drawImage(im, x, y - hh + 20, w, hh);
    g.fillStyle = 'rgba(22,34,79,.85)'; g.fillRect(x + 10, y - hh - 2, 112, 18); g.fillStyle = '#fff'; g.font = '11px Silkscreen'; g.fillText(name.slice(0, 11).toUpperCase(), x + 14, y - hh + 11);
  }
  function arrow(right, d) { g.fillStyle = '#FF5D5D'; g.font = '12px Silkscreen'; const x = right ? W - 90 : 8; g.fillRect(x, LANE.rival - 40, 82, 22); g.fillStyle = '#fff'; g.fillText((right ? 'Robot +' : 'Robot -') + d + 'm', x + 4, LANE.rival - 25); }
  function loop(ts) { if (!last) last = ts; const dt = Math.min(0.05, (ts - last) / 1000); last = ts; if (running) step(dt); draw(); if (!over) raf = requestAnimationFrame(loop); }
  function endRace(won) {
    if (over) return; over = true; running = false; ctl?.destroy(); turboBtn.disabled = true;
    const bonus = won ? 500 : 100; const fin = score + bonus + maxCombo * 20;
    overlay.hidden = false; overlay.innerHTML = ''; overlay.append(h('div', { class: 'px-card' }, h('h2', {}, won ? 'FINISH! Kamu Juara 1!' : 'Robot lebih dulu...'), h('p', {}, won ? 'Mobilmu melintasi garis finis pertama.' : 'Latihan lagi, kamu pasti bisa!')));
    setTimeout(() => ctx.finish({ score: fin, correct: match.correct, total: match.total, outcome: won ? 'win' : 'lose', log: match.log, seconds: match.seconds, finished: true, note: won ? 'Juara 1' : 'Juara 2' }), 1800);
  }
  const keys = e => { if (e.code === 'Space') { e.preventDefault(); useTurbo(); } else if (ctl && !ctl.answered) { const i = 'abcd'.indexOf(e.key.toLowerCase()); const j = '1234'.indexOf(e.key); const k = i >= 0 ? i : j; const b = ctl.el.querySelectorAll('.opt')[k]; if (b && !e.ctrlKey && !e.metaKey && !e.target.closest?.('input,textarea')) b.click(); } };
  addEventListener('keydown', keys);
  // countdown
  overlay.append(h('div', {}, h('h2', {}, 'Racing Battle'), h('p', {}, 'Jawab soal untuk memberi dorongan. Tekan Spasi untuk TURBO saat penuh.'), h('button', { class: 'px-btn green big', onclick: begin }, 'Mulai Balapan')));
  raf = requestAnimationFrame(loop);
  async function begin() { overlay.innerHTML = ''; for (const n of ['3', '2', '1', 'GO!']) { overlay.innerHTML = ''; overlay.append(h('div', { class: 'big-count' }, n)); sfx(n === 'GO!' ? 'turbo' : 'tick'); await new Promise(r => setTimeout(r, 700)); if (over) return; } overlay.hidden = true; running = true; ask(); }
  return { destroy() { over = true; cancelAnimationFrame(raf); removeEventListener('keydown', keys); ctl?.destroy(); } };
}
