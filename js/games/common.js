import { store } from '../store.js';
/** Tracks questions answered during a match; produces the log used by results + server stats. */
export const live = { match: null };
export class Match {
  constructor(subject) { this.subject = subject; this.log = []; this.t0 = performance.now(); live.match = this; }
  rec(r) { this.log.push({ id: r.id, subject: r.subject, number: r.number, type: r.type, correct: r.correct, given: r.given, answer: r.answer, keyText: r.keyText, explanation: r.explanation, timedOut: r.timedOut }); return r; }
  get correct() { return this.log.filter(l => l.correct).length; }
  get total() { return this.log.length; }
  get seconds() { return Math.round((performance.now() - this.t0) / 1000); }
}
export const DIFF = { mudah: { bot: 0.45, speed: 0.85, label: 'Mudah' }, normal: { bot: 0.65, speed: 1, label: 'Normal' }, sulit: { bot: 0.82, speed: 1.15, label: 'Sulit' } };
export const playerInfo = () => ({ name: store.profile.name || 'Kamu', avatar: store.profile.avatar || 'hana' });
