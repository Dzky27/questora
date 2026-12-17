/** Connection status shared by student and teacher views (Socket.IO connected / reconnecting). */
export const net = { status: 'idle', subs: new Set() };
export function setNet(s) { if (net.status === s) return; net.status = s; net.subs.forEach(f => f(s)); }
export const onNet = f => { net.subs.add(f); return () => net.subs.delete(f); };
