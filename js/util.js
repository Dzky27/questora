// Element.append() would print the text "null"/"false" for empty slots; ignore them (conditional children are common in the views)
const _append = Element.prototype.append;
Element.prototype.append = function (...nodes) { return _append.apply(this, nodes.filter(n => n != null && n !== false)); };
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) { if (kid == null || kid === false) continue; el.append(kid.nodeType ? kid : document.createTextNode(String(kid))); }
  return el;
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rnd = (a, b) => a + Math.random() * (b - a);
export const rint = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const fmtTime = s => { s = Math.max(0, Math.ceil(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
export const fmtNum = n => Number(n || 0).toLocaleString('id-ID');
export function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export function icon(name, cls = '') { return h('img', { class: 'ico ' + cls, src: `assets/icons/icon_${name}.png`, alt: '', 'aria-hidden': 'true' }); }
export function spr(name, cls = '', alt = '') { return h('img', { class: 'spr ' + cls, src: `assets/sprites/${name}.png`, alt, draggable: 'false' }); }
export function modal(content, { title = '', wide = false, onClose } = {}) {
  const back = h('div', { class: 'modal-back', role: 'dialog', 'aria-modal': 'true' });
  const close = () => { back.remove(); document.removeEventListener('keydown', esc); onClose?.(); };
  const esc = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', esc);
  back.addEventListener('click', e => { if (e.target === back) close(); });
  const box = h('div', { class: 'modal px-card' + (wide ? ' wide' : '') },
    h('div', { class: 'modal-head' }, h('h3', { class: 'ui-h' }, title), h('button', { class: 'px-btn small ghost', onclick: close, 'aria-label': 'Tutup' }, 'Tutup')),
    h('div', { class: 'modal-body' }, content));
  back.append(box); document.body.append(back); return { close, el: back };
}
export function toast(msg, kind = '') {
  let t = $('#toasts'); if (!t) { t = h('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.append(t); }
  const n = h('div', { class: 'toast ' + kind }, msg); t.append(n); setTimeout(() => n.classList.add('out'), 2600); setTimeout(() => n.remove(), 3000);
}
