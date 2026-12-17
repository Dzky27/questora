const KEY = 'questora.v1';
const BATTLE_KEY = 'questora.battle.v1';

function safeGet(storage, k) {
  try { return storage.getItem(k); } catch { return null; }
}
function safeSet(storage, k, v) {
  try { storage.setItem(k, v); } catch { }
}
function safeRemove(storage, k) {
  try { storage.removeItem(k); } catch { }
}

const defaults = () => ({
  name: '',
  avatar: 'hana',
  xp: 0,
  coins: 0,
  badges: [],
  muted: false,
  counts: { mat: 0, bah: 0, played: {} },
  history: [],
  battleHistory: [],
  settings: {
    subject: 'all',
    difficulty: 'normal',
    battleMode: 'solo', // 'solo' | 'vs2p'
    mode: 'race',
    opponent: 'robot',
    p1Name: 'PLAYER 1',
    p2Name: 'PLAYER 2',
    p1Avatar: 'hana',
    p2Avatar: 'raka',
    p1Kart: 'blue',
    p2Kart: 'red',
  },
  disabledIds: [],
});

function load() {
  try {
    const raw = JSON.parse(safeGet(localStorage, KEY) || 'null') || {};
    const d = defaults();
    return {
      ...d,
      ...raw,
      counts: { ...d.counts, ...(raw.counts || {}), played: { ...(raw.counts?.played || {}) } },
      settings: { ...d.settings, ...(raw.settings || {}) },
      history: Array.isArray(raw.history) ? raw.history : [],
      battleHistory: Array.isArray(raw.battleHistory) ? raw.battleHistory : [],
      badges: Array.isArray(raw.badges) ? raw.badges : [],
      disabledIds: Array.isArray(raw.disabledIds) ? raw.disabledIds : [],
    };
  } catch {
    return defaults();
  }
}

function parseSession(k) {
  try { return JSON.parse(safeGet(sessionStorage, k) || 'null'); } catch { return null; }
}

export const store = {
  profile: load(),
  save() { safeSet(localStorage, KEY, JSON.stringify(this.profile)); },
  get level() { return Math.floor(this.profile.xp / 250) + 1; },
  get levelProgress() { return (this.profile.xp % 250) / 250; },
  reset() { this.profile = defaults(); this.save(); },
  room: parseSession('questora.room'),
  setRoom(r) {
    this.room = r;
    if (r) safeSet(sessionStorage, 'questora.room', JSON.stringify(r));
    else safeRemove(sessionStorage, 'questora.room');
  },
  hostRoom: parseSession('questora.host'),
  setHost(r) {
    this.hostRoom = r;
    if (r) safeSet(sessionStorage, 'questora.host', JSON.stringify(r));
    else safeRemove(sessionStorage, 'questora.host');
  },
  getActiveSession() {
    try { return JSON.parse(safeGet(sessionStorage, BATTLE_KEY) || 'null'); } catch { return null; }
  },
  setActiveSession(s) {
    if (s) safeSet(sessionStorage, BATTLE_KEY, JSON.stringify(s));
    else safeRemove(sessionStorage, BATTLE_KEY);
  },
};

/**
 * Isolated PlayerState factory for QUESTORA LOCAL BATTLE (2-Player on 1 device).
 * Ensures Player 1 and Player 2 never share mutable state, score, answers, or progress.
 */
export function createPlayerState({
  playerId = 1,
  playerName = playerId === 1 ? 'PLAYER 1' : 'PLAYER 2',
  avatar = playerId === 1 ? 'hana' : 'raka',
  kart = playerId === 1 ? 'blue' : 'red',
  lives = 3,
} = {}) {
  const cleanName = String(playerName || '').trim().slice(0, 16) || (playerId === 1 ? 'PLAYER 1' : 'PLAYER 2');
  return {
    playerId,
    playerName: cleanName,
    avatar,
    kart,
    score: 0,
    correctAnswers: 0,
    wrongAnswers: 0,
    totalAnswered: 0,
    combo: 0,
    maxCombo: 0,
    lives,
    maxLives: lives,
    progress: 0,        // e.g. distance in meters, puzzles solved, keys collected, waves survived
    boost: 0,
    turboCharge: 0,
    currentQuestion: null,
    finished: false,
    outcome: 'pending', // 'win' | 'lose' | 'draw' | 'pending'
    elapsedTime: 0,
    stats: {},
    log: [],
  };
}

export function recordPlayerAnswer(playerState, res) {
  playerState.totalAnswered++;
  if (res.correct) {
    playerState.correctAnswers++;
    playerState.combo++;
    if (playerState.combo > playerState.maxCombo) playerState.maxCombo = playerState.combo;
  } else {
    playerState.wrongAnswers++;
    playerState.combo = 0;
  }
  playerState.log.push({
    playerId: playerState.playerId,
    playerName: playerState.playerName,
    id: res.id,
    subject: res.subject,
    number: res.number,
    type: res.type,
    correct: !!res.correct,
    given: Array.isArray(res.given) ? [...res.given] : [],
    answer: res.answer,
    keyText: res.keyText,
    explanation: res.explanation,
    timedOut: !!res.timedOut,
    timeMs: res.timeMs || 0,
  });
}

export const BADGES = {
  racer: { name: 'Pembalap Cepat', desc: 'Selesaikan satu balapan di Racing Battle.' },
  duelist: { name: 'Juara Duel', desc: 'Menangkan satu Quiz Battle.' },
  puzzler: { name: 'Ahli Teka-teki', desc: 'Selesaikan satu gambar di Puzzle Challenge.' },
  hunter: { name: 'Pemburu Harta', desc: 'Buka peti harta di Treasure Hunt.' },
  survivor: { name: 'Penyintas', desc: 'Jadi yang terakhir bertahan di Survival Battle.' },
  defender: { name: 'Penjaga Menara', desc: 'Pertahankan markas sampai gelombang terakhir.' },
  mathstar: { name: 'Bintang Matematika', desc: 'Jawab benar 10 soal Matematika.' },
  reader: { name: 'Pustakawan Cilik', desc: 'Jawab benar 10 soal Bahasa Indonesia.' },
};

/** Apply a finished match (Solo or Local 2P Battle) to the local device profile. */
export function applyResult(res) {
  const p = store.profile;
  const isVs = !!res.vs2p && res.p1 && res.p2;
  const totalCorrect = isVs ? (res.p1.correctAnswers + res.p2.correctAnswers) : (res.correct || 0);
  const bestScore = isVs ? Math.max(res.p1.score, res.p2.score) : (res.score || 0);
  const anyWin = isVs ? (res.winner === 1 || res.winner === 2 || res.winner === 'draw') : (res.outcome === 'win');

  const xp = Math.round(20 + totalCorrect * 12 + (anyWin ? 60 : 0) + Math.min(bestScore, 3000) / 30);
  const coins = Math.round(totalCorrect * 3 + (anyWin ? 25 : 5));
  p.xp += xp;
  p.coins += coins;

  const allLogs = isVs ? [...(res.p1.log || []), ...(res.p2.log || [])] : (res.log || []);
  for (const l of allLogs) {
    if (l.correct) p.counts[l.subject === 'Matematika' ? 'mat' : 'bah']++;
  }
  p.counts.played[res.mode] = (p.counts.played[res.mode] || 0) + 1;

  const earn = [];
  const has = b => p.badges.includes(b);
  const give = b => { if (!has(b)) { p.badges.push(b); earn.push(b); } };
  const m = res.mode;
  if (m === 'race' && (res.finished || isVs)) give('racer');
  if (m === 'quiz' && anyWin) give('duelist');
  if (m === 'puzzle' && ((res.solved > 0) || (isVs && (res.p1.progress > 0 || res.p2.progress > 0)))) give('puzzler');
  if (m === 'treasure' && (res.chestOpened || (isVs && (res.p1.stats?.chestOpened || res.p2.stats?.chestOpened)))) give('hunter');
  if (m === 'survival' && anyWin) give('survivor');
  if (m === 'defense' && (res.outcome === 'win' || (isVs && (res.p1.outcome === 'win' || res.p2.outcome === 'win')))) give('defender');
  if (p.counts.mat >= 10) give('mathstar');
  if (p.counts.bah >= 10) give('reader');

  res.xp = xp;
  res.coins = coins;
  res.newBadges = earn;
  res.at = Date.now();

  if (isVs) {
    const winnerName = res.winner === 'draw' ? 'Seri' : (res.winner === 1 ? res.p1.playerName : res.p2.playerName);
    p.battleHistory.unshift({
      mode: res.mode,
      subject: res.subject,
      p1Name: res.p1.playerName,
      p2Name: res.p2.playerName,
      p1Avatar: res.p1.avatar,
      p2Avatar: res.p2.avatar,
      p1Score: res.p1.score,
      p2Score: res.p2.score,
      p1Correct: res.p1.correctAnswers,
      p1Total: res.p1.totalAnswered,
      p2Correct: res.p2.correctAnswers,
      p2Total: res.p2.totalAnswered,
      winner: res.winner,
      winnerName,
      seconds: res.seconds || 0,
      at: res.at,
    });
    p.battleHistory = p.battleHistory.slice(0, 60);

    // Also add concise combined summary to general device history table with both player names
    p.history.unshift({
      mode: res.mode,
      subject: res.subject,
      vs2p: true,
      score: bestScore,
      correct: totalCorrect,
      total: (res.p1.totalAnswered + res.p2.totalAnswered),
      outcome: res.winner === 'draw' ? 'draw' : 'win',
      winnerName,
      p1Score: res.p1.score,
      p2Score: res.p2.score,
      at: res.at,
      name: `${res.p1.playerName} vs ${res.p2.playerName}`,
    });
  } else {
    p.history.unshift({
      mode: res.mode,
      subject: res.subject,
      score: res.score,
      correct: res.correct,
      total: res.total,
      outcome: res.outcome,
      at: res.at,
      name: p.name || 'Pemain',
    });
  }
  p.history = p.history.slice(0, 60);
  store.save();
  return res;
}
