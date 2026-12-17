import { store } from './store.js';
import { ANSWER_KEYS } from './answers_data.js';

let data = null;
let backendStatus = null; // null = unknown, true = server running, false = static mode

export async function loadQuestions() {
  if (data) return data;
  const r = await fetch('data/questions.public.json');
  if (!r.ok) throw new Error('Gagal memuat soal');
  data = await r.json();
  data.byId = Object.fromEntries(data.questions.map(q => [q.id, q]));
  return data;
}

export function checkAnswerLocal(id, answer) {
  const k = ANSWER_KEYS[id];
  if (!k) return null;
  const given = Array.isArray(answer) ? answer : [];
  let correct = false, detail = null;
  if (k.type === 'matrix') {
    detail = k.answer.map((a, i) => given[i] === a);
    correct = given.length === k.answer.length && detail.every(Boolean);
  } else {
    const g = [...new Set(given.map(String))].sort();
    const a = [...k.answer].sort();
    correct = g.length === a.length && g.every((x, i) => x === a[i]);
  }
  return { correct, answer: k.answer, keyText: k.keyText, explanation: k.explanation, detail, type: k.type };
}

export async function serverOnline(force = false) {
  if (!force && backendStatus !== null) return backendStatus;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 1800);
    const r = await fetch('api/health', { cache: 'no-store', signal: ctrl.signal });
    clearTimeout(t);
    if (!r.ok) { backendStatus = false; return false; }
    const ct = r.headers.get('content-type') || '';
    if (!ct.includes('application/json')) { backendStatus = false; return false; }
    const j = await r.json();
    backendStatus = !!(j && j.ok && j.name === 'QUESTORA');
    return backendStatus;
  } catch {
    backendStatus = false;
    return false;
  }
}

export function isStaticMode() {
  return backendStatus === false;
}

export async function checkAnswer(id, answer) {
  const local = checkAnswerLocal(id, answer);
  // Only send to backend if student is in a live teacher room or backend is explicitly online
  if (store.room?.code || backendStatus === true) {
    try {
      const body = { id, answer };
      if (store.room?.code) { body.room = store.room.code; body.pid = store.room.pid; }
      const r = await fetch('api/check', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (r.ok && (r.headers.get('content-type') || '').includes('application/json')) {
        return await r.json();
      }
    } catch {
      // Fall back cleanly to local answer evaluation
    }
  }
  if (!local) throw new Error('Soal tidak ditemukan: ' + id);
  return local;
}

let sockPromise = null;
export function getSocket() {
  if (sockPromise) return sockPromise;
  sockPromise = new Promise((resolve, reject) => {
    const go = () => {
      try { resolve(window.io({ transports: ['websocket', 'polling'], reconnection: true })); }
      catch (e) { reject(e); }
    };
    if (window.io) return go();
    const s = document.createElement('script');
    s.src = 'socket.io/socket.io.js';
    s.onload = go;
    s.onerror = () => {
      sockPromise = null;
      reject(new Error('Fitur Room Kelas Wi-Fi membutuhkan server lokal (START_QUESTORA.bat). Untuk bermain tanpa server, gunakan Solo Adventure atau Local 2 Player VS!'));
    };
    document.head.append(s);
  });
  return sockPromise;
}

export const emitAck = (sock, ev, data) => new Promise(res => sock.emit(ev, data, res));
