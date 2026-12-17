const cache = new Map();
export function load(name, folder = 'sprites') {
  const k = folder + '/' + name; if (cache.has(k)) return cache.get(k);
  const img = new Image(); img.src = `assets/${folder}/${name}.png`; cache.set(k, img); return img;
}
export const AVATARS = ['hana', 'raka', 'nisa', 'dimas', 'sari', 'bayu', 'lila', 'tama'];
export const AVATAR_NAMES = { hana: 'Hana', raka: 'Raka', nisa: 'Nisa', dimas: 'Dimas', sari: 'Sari', bayu: 'Bayu', lila: 'Lila', tama: 'Tama' };
export const avatarSrc = a => `assets/sprites/avatar_${AVATARS.includes(a) ? a : 'hana'}.png`;
export function preload(names, folder) { return Promise.all(names.map(n => { const i = load(n, folder); return i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; }); })); }
export function drawSprite(ctx, img, x, y, w, h, flip = false) {
  if (!img.complete || !img.naturalWidth) return; ctx.imageSmoothingEnabled = false;
  if (flip) { ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, w || img.naturalWidth, h || img.naturalHeight); ctx.restore(); }
  else ctx.drawImage(img, x, y, w || img.naturalWidth, h || img.naturalHeight);
}
