import { h, modal } from './util.js';
import { checkAnswer } from './api.js';
import { sfx } from './audio.js';

const TYPE_LABEL = { single: 'Pilih 1 jawaban', multi: 'Pilih > 1', matrix: 'Benar / Salah' };
const zoom = src => modal(h('img', { class: 'src-snap', src, alt: 'Gambar soal diperbesar' }), { title: 'Gambar soal (diperbesar)', wide: true });

function imgs(list, cls = 'q-img') {
  return (list || []).map(s => h('img', { class: cls, src: s, alt: 'Gambar pada pilihan jawaban', loading: 'lazy' }));
}

/**
 * Renders one source question into `host` and returns a controller.
 * opts: { passage, onTick, timeLimit, manualNext, autoNextDelay, compact, nextLabel, playerBadge, hideSourceActions, noScroll }
 * controller.result resolves after answer is checked; controller.next resolves when the player continues.
 */
export function renderQuestion(host, q, opts = {}) {
  host.innerHTML = '';
  const started = performance.now();
  let answered = false, tickT = null, autoT = null, resolveRes, resolveNext, nextDone = false;
  const result = new Promise(r => { resolveRes = r; });
  const next = new Promise(r => { resolveNext = r; });
  const finishNext = res => {
    if (nextDone) return;
    nextDone = true;
    clearTimeout(autoT);
    resolveNext(res);
  };

  const card = h('div', { class: 'qcard' + (opts.compact ? ' compact' : '') + (opts.vsCard ? ' vs-qcard' : '') });
  const meta = h('div', { class: 'q-meta' },
    opts.playerBadge ? h('span', { class: 'tag ' + (opts.playerBadgeClass || 'p1-tag') }, opts.playerBadge) : null,
    h('span', { class: 'tag ' + (q.subject === 'Matematika' ? 'mat' : 'bah') }, q.subject === 'Matematika' ? (opts.compact ? 'MTK' : 'Matematika') : (opts.compact ? 'B.IND' : 'Bahasa Indonesia')),
    h('span', { class: 'tag soft' }, 'Soal ' + q.number),
    h('span', { class: 'tag soft' }, TYPE_LABEL[q.type]));
  card.append(meta);

  if (opts.passage) {
    const det = h('details', { class: 'passage' },
      h('summary', {}, 'Teks ' + opts.passage.id.slice(1) + ': ' + opts.passage.title),
      opts.passage.intro ? h('p', { class: 'intro' }, opts.passage.intro) : null,
      opts.passage.paras.map(p => h('p', {}, p)));
    if (opts.passageOpen !== false) det.open = true;
    card.append(det);
  }

  const stem = h('div', { class: 'q-stem' });
  for (const b of q.stem) {
    stem.append(b.t === 'p'
      ? h('p', {}, b.v)
      : h('img', {
          class: 'q-img',
          src: b.src,
          alt: 'Gambar pendukung soal. Klik untuk memperbesar.',
          title: 'Klik untuk memperbesar',
          loading: 'lazy',
          onclick: () => zoom(b.src),
        }));
  }
  card.append(stem);

  const ctr = h('div', { class: 'q-controls ' + q.type + (opts.singleCol ? ' one-col' : '') });
  const state = q.type === 'matrix' ? q.statements.map(() => -1) : new Set();
  const submitBtn = h('button', { class: 'px-btn green q-submit', type: 'button', disabled: true }, opts.submitLabel || 'Kunci Jawaban');
  const fb = h('div', { class: 'q-feedback', hidden: true, 'aria-live': 'polite' });
  const optEls = [], rowEls = [];
  let focusIdx = 0;

  function refreshSubmit() {
    if (q.type === 'multi' || (q.type === 'single' && opts.assess)) submitBtn.disabled = answered || state.size === 0;
    if (q.type === 'matrix') submitBtn.disabled = answered || state.some(v => v < 0);
  }

  function updateKbFocus() {
    if (q.type === 'matrix') {
      rowEls.forEach((r, idx) => r.classList.toggle('kb-focus', idx === focusIdx));
    } else {
      optEls.forEach((b, idx) => b.classList.toggle('kb-focus', idx === focusIdx));
    }
  }

  if (q.type === 'single' || q.type === 'multi') {
    q.options.forEach(o => {
      const b = h('button', { class: 'opt', type: 'button', 'data-k': o.k, 'aria-pressed': 'false' },
        h('span', { class: 'opt-k' }, o.k),
        h('span', { class: 'opt-body' }, o.text ? h('span', { class: 'opt-t' }, o.text) : null, ...imgs(o.imgs, 'opt-img')));
      b.addEventListener('click', () => {
        if (answered) return;
        sfx('click');
        if (q.type === 'single' && opts.assess) {
          state.clear(); state.add(o.k);
          optEls.forEach(x => { x.classList.toggle('chosen', x === b); x.setAttribute('aria-pressed', x === b); });
          refreshSubmit();
        } else if (q.type === 'single') {
          b.classList.add('chosen');
          submit([o.k]);
        } else {
          if (state.has(o.k)) state.delete(o.k); else state.add(o.k);
          b.classList.toggle('chosen', state.has(o.k));
          b.setAttribute('aria-pressed', state.has(o.k));
          refreshSubmit();
        }
      });
      optEls.push(b);
      ctr.append(b);
    });
  } else {
    const labs = q.labels;
    const head = h('div', { class: 'mx-head' }, h('span', {}, 'No'), h('span', {}, 'Pernyataan'), h('span', {}, labs[0]), h('span', {}, labs[1]));
    ctr.append(head);
    q.statements.forEach((st, i) => {
      const row = h('div', { class: 'mx-row' },
        h('span', { class: 'mx-n' }, st.n),
        h('div', { class: 'mx-t' }, st.text ? h('span', {}, st.text) : null, ...imgs(st.imgs, 'mx-img')),
        ...[0, 1].map(c => h('button', {
          class: 'mx-btn',
          type: 'button',
          'aria-label': `Pernyataan ${st.n}: ${labs[c]}`,
          'aria-pressed': 'false',
          onclick: () => {
            if (answered) return;
            sfx('click');
            state[i] = c;
            row.querySelectorAll('.mx-btn').forEach((bb, ci) => {
              bb.classList.toggle('chosen', ci === c);
              bb.setAttribute('aria-pressed', ci === c);
            });
            refreshSubmit();
          },
        }, h('span', { class: 'mx-box' }))));
      rowEls.push(row);
      ctr.append(row);
    });
  }
  card.append(ctr);

  const actions = h('div', { class: 'q-actions' });
  if (q.type !== 'single' || opts.assess) actions.append(submitBtn);
  const bigImgs = [
    ...(q.options || []).flatMap(o => (o.imgs || []).map(s => [o.k, s])),
    ...(q.statements || []).flatMap(st => (st.imgs || []).map(s => [String(st.n), s])),
  ];
  if (bigImgs.length) {
    actions.append(h('button', {
      class: 'px-btn small ghost',
      type: 'button',
      onclick: () => modal(h('div', {}, bigImgs.map(([k, s]) => h('div', { style: { margin: '8px 0' } }, h('b', { class: 'ui-h' }, (q.type === 'matrix' ? 'Pernyataan ' : 'Pilihan ') + k), h('img', { class: 'src-snap', src: s, alt: 'Gambar diperbesar' })))), { title: 'Gambar diperbesar', wide: true }),
    }, 'Perbesar gambar'));
  }
  if (!opts.hideSourceActions) {
    actions.append(h('button', {
      class: 'px-btn small ghost',
      type: 'button',
      onclick: () => modal(h('div', {}, h('p', { class: 'muted' }, 'Tampilan asli dari PDF latihan (' + q.subject + ', soal nomor ' + q.number + ').'), h('img', { class: 'src-snap', src: q.snapshot, alt: 'Soal asli dari PDF' })), { title: 'Soal asli', wide: true }),
    }, 'Lihat soal asli'));
  }
  if (actions.children.length) card.append(actions);
  card.append(fb);
  host.append(card);

  if (opts.showKbFocus) updateKbFocus();

  submitBtn.addEventListener('click', () => { submit([...state]); });

  let lastRes = null;
  async function submit(given, timedOut = false) {
    if (answered) return;
    answered = true;
    clearInterval(tickT);
    submitBtn.disabled = true;
    card.classList.add('answered');
    const timeMs = performance.now() - started;
    let r;
    if (opts.assess) {
      try {
        const rr = await fetch('api/assess/answer', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ room: opts.assess.room, pid: opts.assess.pid, id: q.id, answer: given }),
        });
        const j = await rr.json();
        if (!rr.ok && rr.status !== 409) throw new Error(j.error || 'gagal menyimpan');
        if (rr.status === 409 && !/sudah/.test(j.error || '')) throw new Error(j.error);
      } catch (e) {
        answered = false;
        card.classList.remove('answered');
        fb.hidden = false;
        fb.className = 'q-feedback bad';
        fb.textContent = 'Jawaban belum tersimpan (' + (e.message || 'koneksi terputus') + '). Periksa Wi-Fi lalu tekan tombol lagi.';
        if (q.type !== 'matrix') refreshSubmit();
        return;
      }
      fb.hidden = false;
      fb.className = 'q-feedback neutral';
      fb.append(h('strong', { class: 'ui-h' }, 'Jawaban tersimpan.'));
      optEls.forEach(b => { b.disabled = true; });
      rowEls.forEach(row => row.querySelectorAll('.mx-btn').forEach(bb => { bb.disabled = true; }));
      const res0 = { id: q.id, subject: q.subject, number: q.number, type: q.type, given, assess: true, correct: null, timeMs, timedOut };
      lastRes = res0;
      resolveRes(res0);
      if (opts.manualNext !== false) {
        const nb = h('button', { class: 'px-btn yellow q-next', type: 'button', onclick: () => { sfx('click'); finishNext(res0); } }, opts.nextLabel || 'Lanjut ▶');
        fb.append(nb);
        if (!opts.noFocus) nb.focus({ preventScroll: true });
      } else {
        finishNext(res0);
      }
      return;
    }

    try {
      r = await checkAnswer(q.id, given);
    } catch {
      r = { correct: false, answer: [], explanation: ['Gagal memeriksa jawaban.'], error: true };
    }

    if (q.type !== 'matrix') {
      optEls.forEach(b => {
        const k = b.dataset.k, isAns = r.answer.includes(k), picked = given.includes(k);
        b.disabled = true;
        b.classList.toggle('right', isAns);
        b.classList.toggle('wrong', picked && !isAns);
        b.classList.toggle('missed', isAns && !picked && !r.correct);
      });
    } else {
      rowEls.forEach((row, i) => {
        const ok = r.detail ? r.detail[i] : r.correct;
        row.classList.add(ok ? 'right' : 'wrong');
        row.querySelectorAll('.mx-btn').forEach((bb, ci) => {
          bb.disabled = true;
          bb.classList.toggle('is-answer', ci === r.answer[i]);
        });
      });
    }

    sfx(r.correct ? 'correct' : 'wrong');
    const detailTxt = q.type === 'matrix' && r.detail && !r.correct ? ` (${r.detail.filter(Boolean).length}/${r.detail.length} benar)` : '';
    fb.hidden = false;
    fb.className = 'q-feedback ' + (r.correct ? 'good' : 'bad');
    const keyLabel = q.type === 'matrix' ? r.keyText : (r.answer || []).join(', ');
    fb.append(h('div', { class: 'fb-head' },
      h('strong', { class: 'ui-h' }, timedOut ? 'Waktu habis!' : (r.correct ? 'Benar! Hebat!' : 'Belum tepat' + detailTxt)),
      h('span', { class: 'fb-key' }, 'Kunci: ' + keyLabel)));
    if (r.explanation?.length && !opts.hideExplanation) {
      fb.append(h('details', { class: 'fb-exp', open: opts.openExplanation }, h('summary', {}, 'Lihat pembahasan'), r.explanation.map(p => h('p', {}, p))));
    }

    const res = { ...r, given, timeMs, timedOut, id: q.id, subject: q.subject, number: q.number, type: q.type };
    lastRes = res;
    resolveRes(res);
    document.dispatchEvent(new CustomEvent('questora:answered', { detail: res }));

    if (opts.autoNextDelay) {
      const nb = h('button', { class: 'px-btn yellow small q-next', type: 'button', onclick: () => { sfx('click'); finishNext(res); } }, opts.nextLabel || 'Soal Berikutnya ▶');
      fb.append(nb);
      autoT = setTimeout(() => finishNext(res), opts.autoNextDelay);
    } else if (opts.manualNext !== false) {
      const nb = h('button', { class: 'px-btn yellow q-next', type: 'button', onclick: () => { sfx('click'); finishNext(res); } }, opts.nextLabel || 'Lanjut ▶');
      fb.append(nb);
      if (!opts.noFocus) nb.focus({ preventScroll: true });
    } else {
      finishNext(res);
    }
    if (!opts.noScroll) card.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }

  if (opts.timeLimit) {
    let left = opts.timeLimit;
    opts.onTick?.(left, opts.timeLimit);
    tickT = setInterval(() => {
      left -= 0.25;
      opts.onTick?.(Math.max(0, left), opts.timeLimit);
      if (left <= 0) submit([], true);
    }, 250);
  }

  return {
    result,
    next,
    question: q,
    timeout: () => submit([], true),
    triggerNext: () => { if (answered && lastRes) finishNext(lastRes); },
    moveFocus(delta) {
      if (answered) return;
      const len = q.type === 'matrix' ? rowEls.length : optEls.length;
      if (!len) return;
      focusIdx = ((focusIdx + delta) % len + len) % len;
      updateKbFocus();
    },
    activateFocus() {
      if (answered) {
        if (lastRes) finishNext(lastRes);
        return;
      }
      if (q.type === 'matrix') {
        const row = rowEls[focusIdx];
        if (!row) return;
        const nextVal = state[focusIdx] === 0 ? 1 : 0;
        const btns = row.querySelectorAll('.mx-btn');
        btns[nextVal]?.click();
      } else {
        optEls[focusIdx]?.click();
      }
    },
    selectOptionIndex(idx) {
      if (answered) return;
      if (q.type === 'matrix') {
        if (idx < rowEls.length) {
          focusIdx = idx;
          updateKbFocus();
          const nextVal = state[idx] === 0 ? 1 : 0;
          rowEls[idx].querySelectorAll('.mx-btn')[nextVal]?.click();
        }
      } else if (optEls[idx]) {
        focusIdx = idx;
        updateKbFocus();
        optEls[idx].click();
      }
    },
    submitCurrent() {
      if (answered) {
        if (lastRes) finishNext(lastRes);
        return;
      }
      if (!submitBtn.disabled) submitBtn.click();
    },
    destroy() {
      clearInterval(tickT);
      clearTimeout(autoT);
      answered = true;
      host.innerHTML = '';
    },
    get answered() { return answered; },
    el: card,
  };
}
