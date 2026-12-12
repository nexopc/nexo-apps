// Bandeja 🔔 única de la red NEXO (tabla `avisos` de Supabase).
// NEXO PLAN la llena (bloques, organizador, “Tu día está listo”); el Hub y Harvey la muestran.
// Uso: import { mountBell } from '../../core/bandeja.js'; mountBell(contenedor?)  (sin contenedor: botón flotante arriba a la derecha)
import { cloud } from './sync.js';
import { sheet, h, esc } from './shell.js';

const COLOR = { plan: '#00e5ff', harvey: '#b388ff', negocios: '#ff8a1f', studio: '#ff4f9a', aprende: '#ffc23d', finanzas: '#1ce783', hub: '#00e5ff' };
const DAY = 864e5;
let items = [];

async function load() {
  if (!cloud.user()) { items = []; return; }
  const sb = await cloud.client(); const now = Date.now();
  const { data } = await sb.from('avisos').select('id,at,titulo,cuerpo,app,leido').lte('at', new Date(now).toISOString()).gte('at', new Date(now - 7 * DAY).toISOString()).order('at', { ascending: false }).limit(100);
  items = data || [];
}
export const unread = () => items.filter((a) => !a.leido).length;
async function markRead(ids) {
  if (!ids.length || !cloud.user()) return;
  items.forEach((a) => { if (ids.includes(a.id)) a.leido = true; });
  const sb = await cloud.client();
  await sb.from('avisos').update({ leido: true, respondido: true }).in('id', ids.slice(0, 200));
}
const hhmm = (iso) => new Date(iso).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
function open(refresh) {
  const t0 = new Date(); t0.setHours(0, 0, 0, 0);
  const grp = (a) => (new Date(a.at) >= t0 ? 'Hoy' : new Date(a.at) >= t0.getTime() - DAY ? 'Ayer' : 'Antes');
  let g = ''; let html = '';
  if (!cloud.user()) html = '<p class="muted">Entra con Google para ver tus avisos de NEXO PLAN aquí.</p>';
  else if (!items.length) html = '<p class="muted">Sin avisos en los últimos 7 días.</p>';
  else {
    html = '<button type="button" class="btn" data-all style="width:100%;margin-bottom:10px">✓ Marcar todo como leído</button>';
    items.forEach((a) => {
      if (grp(a) !== g) { g = grp(a); html += `<div style="font:700 11px var(--font);letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:12px 4px 6px">${g}</div>`; }
      html += `<div data-id="${esc(a.id)}" style="border-left:4px solid ${COLOR[a.app] || '#00e5ff'};background:var(--panel);border-radius:14px;padding:10px 12px;margin-bottom:7px;opacity:${a.leido ? '.55' : '1'};cursor:pointer">
        <b>${esc(a.titulo)}</b>${a.cuerpo ? `<div style="font-size:13px;color:var(--muted);margin-top:3px;white-space:pre-line">${esc(a.cuerpo)}</div>` : ''}
        <div style="font-size:11px;color:var(--faint);margin-top:4px">${hhmm(a.at)}${a.app && a.app !== 'plan' ? ' · ' + esc(a.app) : ''}</div></div>`;
    });
  }
  const body = h(`<div class="sheet-body">${html}</div>`);
  const s = sheet('🔔 Avisos', body, { onClose: refresh });
  body.addEventListener('click', async (e) => {
    if (e.target.closest('[data-all]')) { await markRead(items.map((a) => a.id)); s.close?.(); refresh(); return; }
    const x = e.target.closest('[data-id]'); if (x) { x.style.opacity = '.55'; await markRead([x.dataset.id]); refresh(); }
  });
}

export function mountBell(target) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'icon-btn nexo-bell'; b.setAttribute('aria-label', 'Avisos');
  b.style.position = 'relative';
  const paint = () => { const n = unread(); b.innerHTML = '🔔' + (n ? `<b style="position:absolute;top:-3px;right:-4px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#ff5252;color:#fff;font-size:10.5px;line-height:18px;text-align:center">${n > 9 ? '9+' : n}</b>` : ''); };
  const refresh = () => load().then(paint).catch(paint);
  b.onclick = () => open(paint);
  // sin destino: entra a la barra de arriba de la app (antes flotaba y tapaba el botón ⚙ de Harvey)
  const place = (n = 0) => {
    const t = target || document.querySelector('.top-actions');
    if (t) { t.prepend(b); return; }
    if (n < 100) setTimeout(() => place(n + 1), 50);
    else { b.style.cssText = 'position:fixed;top:calc(10px + env(safe-area-inset-top));right:12px;z-index:30;'; document.body.appendChild(b); }
  };
  place();
  paint();
  cloud.onAuth(() => refresh());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(refresh, 5 * 60000);
  return b;
}
