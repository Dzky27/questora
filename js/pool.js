import { loadQuestions } from './api.js';
import { store } from './store.js';
import { shuffle } from './util.js';

/**
 * Question pool: draws random questions without repeats from the verified bank (55 questions).
 * Supports independent per-player draws (`nextFor('p1')` / `nextFor('p2')`) so neither player gets
 * repeated questions within a match while questions remain, and both players receive independent questions.
 */
export async function createPool({ subject = 'all', types = null } = {}) {
  const d = await loadQuestions();
  const disabled = new Set(store.room?.disabledIds || store.profile.disabledIds || []);
  const ok = q =>
    (subject === 'all' || (subject === 'mat' ? q.subject === 'Matematika' : q.subject === 'Bahasa Indonesia')) &&
    (!types || types.includes(q.type)) &&
    !disabled.has(q.id);
  let all = d.questions.filter(ok);
  if (!all.length) {
    all = d.questions.filter(q => subject === 'all' || (subject === 'mat' ? q.subject === 'Matematika' : q.subject === 'Bahasa Indonesia'));
  }

  const bags = new Map();
  const drawFromBag = (bagKey, filter, avoidId = null) => {
    let bag = bags.get(bagKey) || [];
    const f = q => (!filter || filter(q)) && (!avoidId || q.id !== avoidId || all.length <= 1);
    if (!bag.some(f)) {
      const fresh = shuffle(all.filter(q => !filter || filter(q)));
      bag = bag.concat(fresh.length ? fresh : shuffle(all));
    }
    let i = bag.findIndex(f);
    if (i < 0) i = 0;
    const [q] = bag.splice(i, 1);
    bags.set(bagKey, bag);
    return q;
  };

  // Track active question per player so P1 and P2 get distinct simultaneous questions whenever possible
  const activeByPlayer = new Map();

  const pool = {
    size: all.length,
    data: d,
    passage(q) { return q.passageId ? d.passages[q.passageId] : null; },
    next(filter) {
      return drawFromBag('default', filter);
    },
    nextFor(playerKey, filter) {
      let otherActive = null;
      for (const [k, qid] of activeByPlayer.entries()) {
        if (k !== playerKey && qid) { otherActive = qid; break; }
      }
      const q = drawFromBag('player:' + playerKey, filter, otherActive);
      activeByPlayer.set(playerKey, q?.id || null);
      return q;
    },
    tier: q => (q.type === 'single' ? 1 : q.type === 'multi' ? 2 : 3),
  };
  return pool;
}

export const SUBJECT_LABEL = { all: 'Campuran', mat: 'Matematika', bah: 'Bahasa Indonesia' };
