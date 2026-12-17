import { h, clamp, fmtNum, fmtTime } from '../util.js';
import { renderQuestion } from '../qui.js';
import { sfx } from '../audio.js';
import { load, avatarSrc } from '../sprites.js';
import { recordPlayerAnswer } from '../store.js';

const TRACK = 1500;        // 1500 meters finish line (matches Solo race feel!)
const MATCH_SECONDS = 180; // 3 minutes match timer
const BASE_CRUISE = 5.2;   // 5.2 m/s steady driving speed (~936m max in 180s -> impossible to reach 1500m finish without answering!)
const W = 480, H = 182, PX = 14; // High pixel-per-meter factor so road, kerbs, trees, and hills visibly speed past!

/**
 * QUESTORA LOCAL BATTLE — Racing Battle 2-Player VS (Split-Screen / Dual-Lane)
 * - Player 1 on Left, Player 2 on Right (stacks comfortably on narrow portrait phones, or landscape toggle)
 * - Live Arcade Racing Feel: after GO!, both karts & roads genuinely cruise smoothly with animated wheels,
 *   parallax hills/trees, scrolling asphalt & kerbs (just like Solo Racing Battle!), while base speed alone
 *   cannot reach the 1500m finish within 3 minutes — answering questions correctly unleashes multi-second
 *   BOOST surges & SUPER TURBO flames that propel the kart ahead to victory!
 * - Wrong answer = engine stumble, smoke, speed drop to crawl, and 0 boost.
 * - Independent questions, independent scores, independent boost & turbo, simultaneous racing!
 */
export async function start(ctx) {
  const { root, pool, p1State, p2State } = ctx;
  const img = n => load(n, 'bg');
  const sp = n => load(n);

  const sky = img('race_sky'), far = img('race_hills_far'), near = img('race_hills_near'), trees = img('race_trees'), asph = img('tile_asphalt'), kerb = img('tile_kerb');
  const flame = [sp('turbo_0'), sp('turbo_1')];
  const karts = {
    blue: [sp('kart_blue_0'), sp('kart_blue_1')],
    red: [sp('kart_red_0'), sp('kart_red_1')],
    green: [sp('kart_green_0'), sp('kart_green_1')],
    yellow: [sp('kart_yellow_0'), sp('kart_yellow_1')],
  };

  let running = false, over = false, raf = 0, last = 0, t = 0, timeLeft = MATCH_SECONDS;
  let layoutMode = 'auto'; // 'auto' | 'split' | 'stack'

  function makeLane(pState, pNum) {
    const kColor = karts[pState.kart] ? pState.kart : (pNum === 1 ? 'blue' : 'red');
    const canvas = h('canvas', { width: W, height: H, 'aria-label': `Jalur balap ${pState.playerName}` });
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;

    const scoreEl = h('b', { class: 'p-score', 'data-player': pNum }, '0');
    const distEl = h('b', { class: 'p-dist', 'data-player': pNum }, '0 m');
    const comboEl = h('b', { class: 'p-combo', 'data-player': pNum }, 'x0');
    const progFill = h('i', { style: { width: '0%' } });
    const speedFill = h('i', { style: { width: '0%' } });
    const turboFill = h('i', { style: { width: '0%' } });
    const qTimerEl = h('span', { class: 'timer small-timer' }, '--');

    const turboBtn = h('button', {
      type: 'button',
      class: 'px-btn small orange turbo-btn',
      'data-turbo-player': pNum,
      disabled: true,
      onclick: () => activateTurbo(lane),
    }, pNum === 1 ? '⚡ TURBO (W)' : '⚡ TURBO (↑)');

    const prevOptBtn = h('button', {
      type: 'button',
      class: 'px-btn small ghost ctrl-btn',
      'aria-label': `${pState.playerName} pilihan sebelumnya`,
      onclick: () => lane.ctl?.moveFocus(-1),
    }, pNum === 1 ? '◀ (A)' : '◀ (←)');
    const pickOptBtn = h('button', {
      type: 'button',
      class: 'px-btn small yellow ctrl-btn',
      'aria-label': `${pState.playerName} pilih atau lanjut`,
      onclick: () => { lane.ctl?.activateFocus(); },
    }, pNum === 1 ? 'PILIH (S)' : 'PILIH (↓)');
    const nextOptBtn = h('button', {
      type: 'button',
      class: 'px-btn small ghost ctrl-btn',
      'aria-label': `${pState.playerName} pilihan berikutnya`,
      onclick: () => lane.ctl?.moveFocus(1),
    }, pNum === 1 ? '(D) ▶' : '(→) ▶');

    const canvasWrap = h('div', { class: 'canvas-wrap vs-lane-canvas' }, canvas);
    const qhost = h('div', { class: 'qpanel vs-qpanel', 'data-qpanel': pNum });

    const col = h('section', { class: `vs-race-col p${pNum}`, 'data-player-col': pNum, 'aria-label': `Area ${pState.playerName}` },
      h('header', { class: `vs-col-head p${pNum}` },
        h('div', { class: 'vs-p-ident' },
          h('img', { class: 'spr vs-av', src: avatarSrc(pState.avatar), alt: '' }),
          h('div', {},
            h('span', { class: `tag p${pNum}-tag` }, `PLAYER ${pNum} · ${pNum === 1 ? 'KIRI' : 'KANAN'}`),
            h('b', { class: 'ui-h vs-pname' }, pState.playerName))),
        h('div', { class: 'vs-p-metrics' },
          h('span', { class: 'chip tight-chip' }, 'Skor ', scoreEl),
          h('span', { class: 'chip tight-chip' }, distEl),
          h('span', { class: 'chip tight-chip' }, comboEl))),
      canvasWrap,
      h('div', { class: 'vs-bars-row' },
        h('div', { class: 'vs-bar-item' },
          h('span', { class: 'hud-f' }, 'Progres Finis'),
          h('div', { class: `bar ${pNum === 1 ? 'blue' : 'red'}` }, progFill)),
        h('div', { class: 'vs-bar-item' },
          h('span', { class: 'hud-f' }, 'Kecepatan'),
          h('div', { class: 'bar green' }, speedFill)),
        h('div', { class: 'vs-bar-item' },
          h('span', { class: 'hud-f' }, 'Turbo'),
          h('div', { class: 'bar orange' }, turboFill)),
        turboBtn,
        qTimerEl),
      h('div', { class: 'vs-quick-ctrl' }, prevOptBtn, pickOptBtn, nextOptBtn),
      qhost
    );

    const lane = {
      pNum,
      state: pState,
      kartSprites: karts[kColor],
      canvas,
      g,
      canvasWrap,
      qhost,
      col,
      scoreEl,
      distEl,
      comboEl,
      progFill,
      speedFill,
      turboFill,
      turboBtn,
      qTimerEl,
      ctl: null,
      // Smooth arcade physics matching Solo race.js, plus answer-earned boostPool!
      d: 0,           // total race distance in meters (0..TRACK)
      bonusDist: 0,   // net distance gained purely from answers (for strict isolation testing & telemetry)
      v: 0,           // physical base+boost velocity (m/s)
      displaySpeed: 0,// combined effective speed for HUD meter & wheel rotation
      boostVel: 0,    // decaying velocity boost from correct answers
      boostPool: 0,   // guaranteed bonus meters smoothly delivered over ~2.5s on correct answer
      wheelPhase: 0,  // continuous wheel rotation accumulator driven by actual velocity
      stumble: 0,     // engine stall / smoke timer on wrong answer
      turboActive: 0, // active SUPER TURBO duration (seconds)
    };
    return lane;
  }

  const L1 = makeLane(p1State, 1);
  const L2 = makeLane(p2State, 2);

  const timerChip = h('span', { class: 'timer vs-match-timer', id: 'vsMatchTimer' }, fmtTime(timeLeft));
  const sharedP1Marker = h('div', { class: 'shared-marker p1', style: { left: '0%' } }, h('span', {}, p1State.playerName.slice(0, 8)));
  const sharedP2Marker = h('div', { class: 'shared-marker p2', style: { left: '0%' } }, h('span', {}, p2State.playerName.slice(0, 8)));
  const sharedP1Score = h('b', { id: 'sharedP1Score' }, '0');
  const sharedP2Score = h('b', { id: 'sharedP2Score' }, '0');

  const layoutBtn = h('button', {
    type: 'button',
    class: 'px-btn small ghost',
    id: 'toggleVsLayoutBtn',
    onclick: () => {
      layoutMode = layoutMode === 'split' ? 'stack' : 'split';
      arenaWrap.dataset.layout = layoutMode;
      layoutBtn.textContent = layoutMode === 'split' ? 'Tampilan: 2 Kolom' : 'Tampilan: Bertumpuk';
    },
  }, 'Mode Layar: Otomatis');

  const sharedHud = h('div', { class: 'px-card navy vs-shared-hud' },
    h('div', { class: 'vs-shared-top' },
      h('div', { class: 'vs-mini-pill p1' },
        h('span', { class: 'dot p1' }),
        h('strong', {}, p1State.playerName),
        h('span', { class: 'hud-f' }, sharedP1Score, ' pts')),
      h('div', { class: 'vs-center-clock' },
        h('span', { class: 'hud-f', style: { fontSize: '11px' } }, `TARGET ${TRACK}m · WAKTU`),
        timerChip),
      h('div', { class: 'vs-mini-pill p2' },
        h('span', { class: 'dot p2' }),
        h('strong', {}, p2State.playerName),
        h('span', { class: 'hud-f' }, sharedP2Score, ' pts')),
      layoutBtn),
    h('div', { class: 'vs-shared-track', 'aria-label': 'Peta posisi balapan kedua pemain' },
      h('span', { class: 'track-lbl start' }, 'START'),
      h('div', { class: 'shared-rail' }, sharedP1Marker, sharedP2Marker),
      h('span', { class: 'track-lbl finish' }, 'FINISH'))
  );

  const overlay = h('div', { class: 'overlay vs-start-overlay' });
  const arenaGrid = h('div', { class: 'vs-race-grid' }, L1.col, L2.col);
  const arenaWrap = h('div', { class: 'vs-race-arena', 'data-layout': 'auto' }, sharedHud, arenaGrid, overlay);
  root.append(arenaWrap);

  function pop(lane, txt, color = '#FFD23F') {
    const f = h('div', { class: 'floaty', style: { left: '34%', top: '24%', color } }, txt);
    lane.canvasWrap.append(f);
    setTimeout(() => f.remove(), 950);
  }

  function updateLaneHUD(lane) {
    const S = lane.state;
    S.progress = Math.min(TRACK, Math.round(lane.d));
    lane.scoreEl.textContent = fmtNum(S.score);
    lane.distEl.textContent = `${S.progress} m`;
    lane.comboEl.textContent = `x${S.combo}`;
    const pct = clamp((lane.d / TRACK) * 100, 0, 100);
    lane.progFill.style.width = pct.toFixed(1) + '%';
    lane.speedFill.style.width = running ? clamp((lane.displaySpeed / 56) * 100, 8, 100).toFixed(0) + '%' : '0%';
    lane.turboFill.style.width = Math.round(clamp(S.turboCharge, 0, 1) * 100) + '%';
    lane.turboBtn.disabled = !(running && !over && S.turboCharge >= 1 && lane.turboActive <= 0);

    if (lane.pNum === 1) {
      sharedP1Score.textContent = fmtNum(S.score);
      sharedP1Marker.style.left = clamp(pct, 0, 93).toFixed(1) + '%';
    } else {
      sharedP2Score.textContent = fmtNum(S.score);
      sharedP2Marker.style.left = clamp(pct, 0, 93).toFixed(1) + '%';
    }
  }

  function activateTurbo(lane) {
    const S = lane.state;
    if (!running || over || S.turboCharge < 1 || lane.turboActive > 0) return;
    S.turboCharge = 0;
    S.score += 120;
    lane.turboActive = 3.0;
    lane.boostVel += 22;
    lane.boostPool += 180;
    sfx('turbo');
    pop(lane, 'SUPER TURBO!!', '#FF8A3D');
    updateLaneHUD(lane);
  }

  function askForLane(lane) {
    if (over) return;
    const key = lane.pNum === 1 ? 'p1' : 'p2';
    const q = pool.nextFor(key);
    lane.state.currentQuestion = q.id;
    const long = q.type !== 'single' || q.passageId;
    const lim = long ? 48 : 30;

    lane.ctl = renderQuestion(lane.qhost, q, {
      passage: pool.passage(q),
      passageOpen: false,
      timeLimit: lim,
      compact: true,
      vsCard: true,
      singleCol: true,
      showKbFocus: true,
      noFocus: true,
      noScroll: true,
      hideSourceActions: true,
      autoNextDelay: 950,
      nextLabel: 'Soal Lanjut ▶',
      playerBadge: `P${lane.pNum}: ${lane.state.playerName}`,
      playerBadgeClass: `p${lane.pNum}-tag`,
      onTick: l => {
        lane.qTimerEl.textContent = Math.ceil(l) + 'd';
        lane.qTimerEl.classList.toggle('low', l <= 8);
      },
    });

    lane.ctl.result.then(res => {
      if (over) return;
      handleAnswer(lane, res, q);
    });
    lane.ctl.next.then(() => {
      if (!over && running) askForLane(lane);
    });
  }

  function handleAnswer(lane, res, q) {
    const S = lane.state;
    recordPlayerAnswer(S, res);
    const tier = pool.tier(q);

    if (res.correct) {
      const comboBonus = Math.min(S.combo, 6) * 20;
      const tierBonus = (tier - 1) * 40;
      const pts = 100 + comboBonus + tierBonus;
    const surgeMeters = 95 + (tier - 1) * 25 + Math.min(S.combo, 5) * 14;

      S.score += pts;
      S.boost = surgeMeters;
      lane.boostVel = Math.min(26, lane.boostVel + 15 + Math.min(S.combo, 5) * 2);
      lane.boostPool += surgeMeters;
      lane.stumble = 0;

      S.turboCharge = clamp(S.turboCharge + 0.34, 0, 1);
      if (S.turboCharge >= 0.99) {
        S.turboCharge = 1;
        pop(lane, `TURBO SIAP! +${surgeMeters}m`, '#7BE495');
      } else {
        pop(lane, S.combo >= 2 ? `COMBO x${S.combo}! BOOST!` : 'GAS POL! BOOST!', '#7BE495');
      }
    } else {
      // Wrong answer: engine stumble, smoke, speed drops to crawl (1.5 m/s), 0 boost!
      S.boost = 0;
      S.turboCharge = Math.max(0, S.turboCharge - 0.25);
      lane.stumble = 1.6;
      lane.boostVel = 0;
      lane.boostPool = 0;
      lane.v = Math.min(lane.v, 1.5);
      lane.displaySpeed = lane.v;
      pop(lane, res.timedOut ? 'WAKTU HABIS! MELAMBAT!' : 'TERSENDAT!', '#FF5D5D');
    }
    updateLaneHUD(lane);
  }

  function stepLane(lane, dt) {
    if (lane.turboActive > 0) lane.turboActive = Math.max(0, lane.turboActive - dt);

    // Base cruising speed ensures the kart & asphalt road visibly drive smoothly after GO!,
    // while boostVel + boostPool deliver dramatic multi-second surges on every right answer!
    let targetV = BASE_CRUISE + lane.boostVel + (lane.turboActive > 0 ? 22 : 0);
    if (lane.stumble > 0) {
      lane.stumble = Math.max(0, lane.stumble - dt);
      targetV = 1.4; // Crawl while stumbling on a wrong answer
      lane.v += (targetV - lane.v) * Math.min(1, dt * 7);
    } else {
      lane.v += (targetV - lane.v) * Math.min(1, dt * 5.5);
    }
    lane.boostVel = Math.max(0, lane.boostVel - 5.5 * dt);

    // Smoothly feed earned answer boostPool meters into forward travel over ~2.2 seconds
    let extraStep = 0;
    if (lane.boostPool > 0.1) {
      extraStep = Math.min(lane.boostPool, Math.max(24 * dt, lane.boostPool * 1.8 * dt));
      lane.boostPool -= extraStep;
      lane.bonusDist += extraStep;
    }

    const baseStep = lane.v * dt;
    if (lane.v > BASE_CRUISE + 0.5) lane.bonusDist += (lane.v - BASE_CRUISE) * dt;
    const totalStep = baseStep + extraStep;
    lane.d += totalStep;

    // Effective visual speed for speedometer & wheel animation speed (never overwrites physical lane.v!)
    const effSpeed = totalStep / Math.max(0.001, dt);
    lane.displaySpeed = effSpeed;
    lane.wheelPhase += effSpeed * dt * 1.6;

    if (lane.d >= TRACK) {
      lane.d = TRACK;
      lane.state.finished = true;
    }
    updateLaneHUD(lane);
  }

  function step(dt) {
    t += dt;
    timeLeft = Math.max(0, timeLeft - dt);
    timerChip.textContent = fmtTime(timeLeft);
    timerChip.classList.toggle('low', timeLeft <= 15);

    stepLane(L1, dt);
    stepLane(L2, dt);

    if (L1.state.finished || L2.state.finished) {
      if (L1.state.finished && L2.state.finished) {
        const w = L1.state.score > L2.state.score ? 1 : L2.state.score > L1.state.score ? 2 : 'draw';
        endMatch(w, 'Kedua pembalap mencapai garis finis bersamaan!');
      } else if (L1.state.finished) {
        endMatch(1, `${p1State.playerName} mencapai garis finis lebih dulu!`);
      } else {
        endMatch(2, `${p2State.playerName} mencapai garis finis lebih dulu!`);
      }
      return;
    }

    if (timeLeft <= 0) {
      let w = 'draw';
      if (Math.round(L1.d) !== Math.round(L2.d)) w = L1.d > L2.d ? 1 : 2;
      else if (p1State.score !== p2State.score) w = p1State.score > p2State.score ? 1 : 2;
      else if (p1State.correctAnswers !== p2State.correctAnswers) w = p1State.correctAnswers > p2State.correctAnswers ? 1 : 2;
      endMatch(w, 'Waktu habis!');
    }
  }

  function tileX(g, im, sc, off, y, hgt) {
    if (!im.complete || !im.naturalWidth) return;
    const w = im.naturalWidth * sc;
    if (!w) return;
    let x = -((off % w) + w) % w;
    for (; x < W; x += w) g.drawImage(im, x, y, w, hgt ?? im.naturalHeight * sc);
  }

  function drawLane(lane, rivalLane) {
    const g = lane.g;
    g.clearRect(0, 0, W, H);
    const o = lane.d * PX;
    const sc = 0.5;

    // Sky & multi-layer scrolling parallax hills and trees
    if (sky.complete && sky.naturalWidth) g.drawImage(sky, 0, 0, 1280, 400, 0, 0, W, H);
    else { g.fillStyle = '#5CC8FF'; g.fillRect(0, 0, W, H); }
    tileX(g, far, sc, o * 0.14, 16);
    tileX(g, near, sc, o * 0.32, 34);
    tileX(g, trees, sc, o * 0.68, 52);

    // Roadside grass + scrolling distance markers every 100m so road travel is unmistakably clear!
    g.fillStyle = '#3DCB6C';
    g.fillRect(0, 88, W, 10);
    const firstSignM = Math.max(100, Math.floor((lane.d - 15) / 100) * 100);
    for (let m = firstSignM; m < TRACK; m += 100) {
      const sx = 96 + (m - lane.d) * PX;
      if (sx < -40 || sx > W + 40) continue;
      g.fillStyle = '#16224F';
      g.fillRect(sx + 14, 78, 4, 14);
      g.fillStyle = '#FFF4D6';
      g.fillRect(sx, 64, 34, 15);
      g.strokeStyle = '#16224F';
      g.lineWidth = 2;
      g.strokeRect(sx, 64, 34, 15);
      g.fillStyle = '#16224F';
      g.font = '9px Silkscreen';
      g.fillText(`${m}m`, sx + 3, 75);
    }

    // Asphalt road with high-contrast scrolling tarmac strips, red-white kerbs, and dashed center lane lines
    g.fillStyle = '#4A5278';
    g.fillRect(0, 98, W, H - 98);
    if (asph.complete && asph.naturalWidth) {
      for (let y = 98; y < H; y += 36) {
        for (let x = -((o % 36 + 36) % 36); x < W; x += 36) g.drawImage(asph, x, y, 36, 36);
      }
    }
    // High-visibility scrolling road texture bands so motion is crisp on every screen
    g.fillStyle = 'rgba(22,34,79,0.16)';
    for (let x = -((o % 48 + 48) % 48); x < W; x += 48) {
      g.fillRect(x, 107, 18, H - 116);
    }
    if (kerb.complete && kerb.naturalWidth) {
      for (let x = -((o % 36 + 36) % 36); x < W; x += 36) {
        g.drawImage(kerb, 0, 0, 16, 8, x, 95, 36, 9);
        g.drawImage(kerb, 0, 0, 16, 8, x, H - 9, 36, 9);
      }
    } else {
      for (let x = -((o % 32 + 32) % 32), i = 0; x < W; x += 16, i++) {
        g.fillStyle = i % 2 ? '#FF5D5D' : '#FFFFFF';
        g.fillRect(x, 95, 16, 8);
        g.fillRect(x, H - 8, 16, 8);
      }
    }

    // Scrolling center lane dashes
    g.fillStyle = '#FFFFFF';
    for (let x = -((o % 56 + 56) % 56); x < W; x += 56) g.fillRect(x, 136, 28, 4);

    // Start line when near 0m
    const startX = 96 - lane.d * PX + 82;
    if (startX > -20 && startX < W + 20) {
      g.fillStyle = '#FFD23F';
      g.fillRect(startX, 104, 6, H - 113);
    }

    // Checkered Finish line at TRACK (1500m)
    const fx = 96 + (TRACK - lane.d) * PX + 76;
    if (fx > -30 && fx < W + 30) {
      for (let y = 104, i = 0; y < H - 10; y += 10, i++) {
        for (let k = 0; k < 2; k++) {
          g.fillStyle = (i + k) % 2 ? '#fff' : '#16224F';
          g.fillRect(fx + k * 10, y, 10, 10);
        }
      }
      g.fillStyle = '#FFD23F';
      g.font = '10px "Press Start 2P"';
      g.fillText('FINISH', fx - 18, 90);
    }

    // Wheel frame animation tied directly to actual wheel travel (`wheelPhase`)
    const frMoving = running && lane.displaySpeed > 0.5 ? (Math.floor(lane.wheelPhase) % 2) : 0;
    const rMoving = running && rivalLane.displaySpeed > 0.5 ? (Math.floor(rivalLane.wheelPhase) % 2) : 0;

    // Rival ghost kart in upper lane for live side-by-side spatial excitement
    const rDiff = (rivalLane.d - lane.d) * PX;
    const rx = 96 + rDiff;
    if (rx > -90 && rx < W + 20) {
      g.save();
      g.globalAlpha = 0.6;
      const rim = rivalLane.kartSprites[rMoving];
      if (rim.complete && rim.naturalWidth) g.drawImage(rim, rx, 96, 76, 38);
      g.restore();
    } else {
      const ahead = rivalLane.d > lane.d;
      const distGap = Math.abs(Math.round(rivalLane.d - lane.d));
      g.fillStyle = rivalLane.pNum === 1 ? '#2E9BE6' : '#C23B3B';
      const bx = ahead ? W - 96 : 6;
      g.fillRect(bx, 106, 90, 18);
      g.fillStyle = '#fff';
      g.font = '10px Silkscreen';
      g.fillText(`${ahead ? '+' : '-'}${distGap}m P${rivalLane.pNum}`, bx + 4, 119);
    }

    // Dynamic forward surge offset when boosting + engine vibration
    const boosting = lane.boostVel > 4 || lane.boostPool > 8 || lane.turboActive > 0;
    const surgeX = clamp((lane.displaySpeed - BASE_CRUISE) * 0.9, -10, 40);
    const kx = 92 + (running ? surgeX : 0);
    const engineBob = running && lane.stumble <= 0 ? (Math.floor(lane.wheelPhase * 2) % 2) * -1 : 0;
    const shakeY = lane.stumble > 0 ? Math.sin(t * 45) * 2.5 : engineBob;
    const ky = 126 + shakeY;

    // Speed lines & exhaust boost flame when accelerating from correct answers / Turbo!
    if (boosting) {
      g.fillStyle = 'rgba(255,255,255,0.65)';
      for (let i = 0; i < 4; i++) {
        const lx = ((W - ((o * 1.6 + i * 117) % W)) % W);
        g.fillRect(lx, 108 + i * 16, 26, 2);
      }
      const fl = flame[Math.floor(t * 18) % 2];
      if (fl.complete && fl.naturalWidth) g.drawImage(fl, kx - 50, ky + 12, 54, lane.turboActive > 0 ? 30 : 22);
    }

    const kim = lane.kartSprites[frMoving];
    if (kim.complete && kim.naturalWidth) g.drawImage(kim, kx, ky, 96, 48);

    // Nameplate above kart
    g.fillStyle = lane.pNum === 1 ? 'rgba(22,34,79,.9)' : 'rgba(140,28,28,.9)';
    g.fillRect(kx + 4, ky - 15, 92, 15);
    g.fillStyle = '#FFD23F';
    g.font = '10px Silkscreen';
    g.fillText(lane.state.playerName.slice(0, 10).toUpperCase(), kx + 8, ky - 4);

    // Stumble smoke puff on wrong answer
    if (lane.stumble > 0) {
      g.fillStyle = 'rgba(210,210,210,.8)';
      for (let i = 0; i < 5; i++) g.fillRect(kx - 12 - i * 11, ky + 20 - i * 3, 9, 9);
    }
  }

  function loop(ts) {
    if (!last) last = ts;
    const dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    if (running && !over) step(dt);
    drawLane(L1, L2);
    drawLane(L2, L1);
    if (!over) raf = requestAnimationFrame(loop);
  }

  function endMatch(winner, reason) {
    if (over) return;
    over = true;
    running = false;
    L1.ctl?.destroy();
    L2.ctl?.destroy();
    L1.turboBtn.disabled = true;
    L2.turboBtn.disabled = true;

    const elapsed = Math.max(1, Math.round(MATCH_SECONDS - timeLeft));
    p1State.elapsedTime = elapsed;
    p2State.elapsedTime = elapsed;
    p1State.progress = Math.min(TRACK, Math.round(L1.d));
    p2State.progress = Math.min(TRACK, Math.round(L2.d));

    if (winner === 1) {
      p1State.score += 300;
      p1State.outcome = 'win';
      p2State.outcome = 'lose';
    } else if (winner === 2) {
      p2State.score += 300;
      p2State.outcome = 'win';
      p1State.outcome = 'lose';
    } else {
      p1State.score += 150;
      p2State.score += 150;
      p1State.outcome = 'draw';
      p2State.outcome = 'draw';
    }
    updateLaneHUD(L1);
    updateLaneHUD(L2);

    const titleTxt = winner === 'draw'
      ? 'FINISH — BALAPAN SERI!'
      : `FINISH — ${winner === 1 ? p1State.playerName : p2State.playerName} MENANG!`;

    overlay.hidden = false;
    overlay.innerHTML = '';
    overlay.append(h('div', { class: 'px-card' },
      h('h2', {}, titleTxt),
      h('p', {}, reason),
      h('p', { class: 'hud-f' }, `${p1State.playerName}: ${p1State.progress}m (${fmtNum(p1State.score)} pts)  VS  ${p2State.playerName}: ${p2State.progress}m (${fmtNum(p2State.score)} pts)`)));

    setTimeout(() => {
      ctx.finish({
        vs2p: true,
        winner,
        p1: p1State,
        p2: p2State,
        trackLength: TRACK,
        seconds: elapsed,
        note: reason,
      });
    }, 1500);
  }

  function onKeyDown(e) {
    if (over || !running) return;
    if (e.target.closest?.('input,textarea')) return;
    const k = e.key;
    const kl = k.toLowerCase();

    // Player 1 controls (Left)
    if (kl === 'a') { e.preventDefault(); L1.ctl?.moveFocus(-1); }
    else if (kl === 'd') { e.preventDefault(); L1.ctl?.moveFocus(1); }
    else if (kl === 's' || e.code === 'Space') {
      e.preventDefault();
      if (L1.ctl && !L1.ctl.answered && L1.ctl.question?.type !== 'single' && e.code === 'Space') L1.ctl.submitCurrent();
      else L1.ctl?.activateFocus();
    }
    else if (kl === 'e') { e.preventDefault(); L1.ctl?.submitCurrent(); }
    else if (kl === 'w') { e.preventDefault(); activateTurbo(L1); }
    else if ('1234'.includes(k) && !e.code.startsWith('Numpad')) {
      e.preventDefault();
      L1.ctl?.selectOptionIndex('1234'.indexOf(k));
    }

    // Player 2 controls (Right)
    else if (k === 'ArrowLeft') { e.preventDefault(); L2.ctl?.moveFocus(-1); }
    else if (k === 'ArrowRight') { e.preventDefault(); L2.ctl?.moveFocus(1); }
    else if (k === 'ArrowDown' || k === 'Enter') {
      e.preventDefault();
      if (L2.ctl && !L2.ctl.answered && L2.ctl.question?.type !== 'single' && k === 'Enter') L2.ctl.submitCurrent();
      else L2.ctl?.activateFocus();
    }
    else if (k === 'ArrowUp') { e.preventDefault(); activateTurbo(L2); }
    else if (['Numpad1', 'Numpad2', 'Numpad3', 'Numpad4'].includes(e.code)) {
      e.preventDefault();
      L2.ctl?.selectOptionIndex(['Numpad1', 'Numpad2', 'Numpad3', 'Numpad4'].indexOf(e.code));
    } else if ('7890'.includes(k)) {
      e.preventDefault();
      L2.ctl?.selectOptionIndex('7890'.indexOf(k));
    }
  }
  addEventListener('keydown', onKeyDown);

  async function begin() {
    overlay.innerHTML = '';
    for (const n of ['3', '2', '1', 'GO!']) {
      overlay.innerHTML = '';
      overlay.append(h('div', { class: 'big-count' }, n));
      sfx(n === 'GO!' ? 'turbo' : 'tick');
      await new Promise(r => setTimeout(r, 550));
      if (over) return;
    }
    overlay.hidden = true;
    L1.v = BASE_CRUISE; L1.displaySpeed = BASE_CRUISE;
    L2.v = BASE_CRUISE; L2.displaySpeed = BASE_CRUISE;
    running = true;
    askForLane(L1);
    askForLane(L2);
  }

  overlay.append(h('div', { class: 'px-card', style: { maxWidth: '580px' } },
    h('span', { class: 'tag', style: { background: 'var(--orange)', color: '#fff' } }, 'QUESTORA LOCAL BATTLE'),
    h('h2', { style: { marginTop: '6px' } }, `${p1State.playerName} VS ${p2State.playerName}`),
    h('p', {}, 'Jawab soal di areamu sendiri! Mobil melaju menuju garis finis 1.500m — jawaban benar memberi BOOST kencang & mengisi TURBO, salah membuat mobilmu tersendat!'),
    h('div', { class: 'vs-ctrl-hint' },
      h('div', {}, h('b', {}, p1State.playerName + ' (Kiri): '), 'Sentuh layar kiri atau tombol A/D + S + W (Turbo)'),
      h('div', {}, h('b', {}, p2State.playerName + ' (Kanan): '), 'Sentuh layar kanan atau Panah ◀/▶ + ▼/Enter + ▲ (Turbo)')),
    h('button', { class: 'px-btn green big', id: 'beginVsRaceBtn', onclick: begin }, 'Mulai Balapan VS ▶')));

  updateLaneHUD(L1);
  updateLaneHUD(L2);
  raf = requestAnimationFrame(loop);

  arenaWrap.__vsRace = { L1, L2, BASE_CRUISE, forceTimeEnd: () => { timeLeft = 0.05; } };

  return {
    destroy() {
      over = true;
      running = false;
      cancelAnimationFrame(raf);
      removeEventListener('keydown', onKeyDown);
      L1.ctl?.destroy();
      L2.ctl?.destroy();
    },
  };
}
