import { h, toast, fmtNum } from './util.js';
import { store } from './store.js';
import { loadQuestions } from './api.js';
import { renderQuestion } from './qui.js';
import { session } from './play.js';
import { KIND_LABEL } from './room.js';

const go = p => { location.hash = '#/' + p; };
const FB_ITEMS = ['Game QUESTORA membuat saya lebih semangat belajar.', 'Petunjuk dan tampilan game mudah dipahami.', 'Soal dan pembahasan di game membantu saya memahami materi.', 'Teks dan gambar pada soal mudah dibaca.', 'Saya ingin bermain QUESTORA lagi untuk belajar.'];
const LIK = ['Tidak setuju', 'Kurang setuju', 'Setuju', 'Sangat setuju'];

/** Pretest / posttest: same ordered paper for the whole class, answers stored + scored by the server, no feedback during the test. */
export async function viewAssess(v) {
  const rm = store.room; if (!rm) { go('join'); return; }
  const data = await loadQuestions();
  const qs = `room=${rm.code}&pid=${rm.pid}`; let st;
  try { const r = await fetch('api/assess/state?' + qs); st = await r.json(); if (!r.ok) throw new Error(st.error); } catch (e) { v.append(h('div', { class: 'px-card' }, h('h2', { class: 'ui-h' }, 'Asesmen belum tersedia'), h('p', {}, e.message === 'tidak ada asesmen yang berjalan' ? 'Tidak ada pretest/posttest yang sedang berjalan. Kembali ke lobi dan tunggu guru.' : (e.message || 'Tidak bisa terhubung ke server.')), h('a', { class: 'px-btn blue', href: '#/lobby' }, 'Ke lobi'))); return; }
  const kindLabel = KIND_LABEL[st.kind]; const total = st.ids.length; const done = new Set(st.answeredIds); let alive = true, ctl = null;
  const bar = h('i', { style: { width: '0%' } }), cnt = h('b', {}, ''); const host = h('div', { class: 'qpanel' });
  v.append(h('h1', { class: 'page-title' }, kindLabel), h('div', { class: 'assess-bar' }, h('span', { class: 'chip' }, 'Soal ', cnt), h('div', { class: 'bar blue' }, bar), h('span', { class: 'chip' }, 'Tanpa pembahasan sampai selesai')), host);
  const note = h('p', { class: 'note' }, 'Kerjakan sendiri. Jawaban langsung tersimpan di server. Hasil dan pembahasan tidak ditampilkan selama tes.'); v.insertBefore(note, host);
  if (st.finished) return showEnd(st.result);
  async function loop() {
    for (let i = 0; i < total && alive; i++) {
      const id = st.ids[i]; if (done.has(id)) continue; const q = data.byId[id];
      cnt.textContent = `${i + 1}/${total}`; bar.style.width = Math.round(done.size / total * 100) + '%';
      ctl = renderQuestion(host, q, { passage: q.passageId ? data.passages[q.passageId] : null, passageOpen: true, assess: { room: rm.code, pid: rm.pid }, nextLabel: i === total - 1 ? 'Selesai ✔' : 'Soal berikutnya ▶' });
      await ctl.result; done.add(id); await ctl.next; host.innerHTML = '';
    }
    if (!alive) return; bar.style.width = '100%';
    let fin; try { const r = await fetch('api/assess/finish', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ room: rm.code, pid: rm.pid }) }); fin = await r.json(); if (!r.ok) throw new Error(fin.error); } catch (e) { toast('Gagal menyelesaikan: ' + e.message, 'bad'); return; }
    showEnd(fin);
  }
  function showEnd(res) { host.innerHTML = ''; note.remove(); host.append(h('div', { class: 'px-card result-hero navy' }, h('img', { class: 'spr', style: { height: '90px' }, src: 'assets/sprites/qori.png', alt: '' }), h('h2', {}, kindLabel + ' selesai'), h('p', {}, `Kamu menjawab benar ${res.correct} dari ${res.total} soal.`), h('p', { class: 'muted' }, 'Terima kasih! Tunggu arahan guru untuk kegiatan berikutnya.'), h('a', { class: 'px-btn yellow', href: '#/lobby' }, 'Kembali ke lobi'))); }
  loop();
  return () => { alive = false; ctl?.destroy(); };
}

/** Feedback questionnaire (anonymous Likert, 5 statements). The wording is generic and should be replaced if the proposal's own instrument differs. */
export function viewFeedback(v) {
  const rm = store.room; if (!rm) { go('join'); return; }
  const ans = Array(FB_ITEMS.length).fill(0); const send = h('button', { class: 'px-btn green big', disabled: true }, 'Kirim');
  v.append(h('h1', { class: 'page-title' }, 'Angket Umpan Balik'), h('p', { class: 'page-sub' }, 'Jawab jujur ya. Tidak ada jawaban benar atau salah, dan tidak memengaruhi nilai.'),
    h('div', { class: 'px-card' }, FB_ITEMS.map((t, i) => h('div', { class: 'likert' }, h('span', { style: { fontFamily: 'var(--f-read)' } }, `${i + 1}. ${t}`), LIK.map((l, k) => h('button', { type: 'button', class: 'lk', 'aria-pressed': 'false', onclick: e => { ans[i] = k + 1; e.currentTarget.parentNode.querySelectorAll('.lk').forEach((b, j) => { b.classList.toggle('on', j === k); b.setAttribute('aria-pressed', j === k); }); send.disabled = ans.some(x => !x); } }, l)))), h('div', { class: 'row' }, send, h('a', { class: 'px-btn ghost', href: '#/lobby' }, 'Kembali ke lobi'))));
  send.onclick = async () => { send.disabled = true; try { const r = await fetch('api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ room: rm.code, pid: rm.pid, answers: ans }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); v.innerHTML = ''; v.append(h('div', { class: 'px-card result-hero navy' }, h('h2', {}, 'Terima kasih!'), h('p', {}, 'Angketmu sudah terkirim.'), h('a', { class: 'px-btn yellow', href: '#/lobby' }, 'Kembali ke lobi'))); } catch (e) { toast(e.message || 'Gagal mengirim', 'bad'); send.disabled = false; } };
}
