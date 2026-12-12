// NEXO · Edge Function `push` — avisos Web Push (iPhone, iPad, Android, Mac y PC).
// - pg_cron la llama cada minuto (cabecera x-cron con el secreto guardado en push_config):
//   manda los avisos de la tabla `avisos` que ya llegaron a su hora y repite (cada 10 min, máx. max_reps)
//   los que piden respuesta y siguen sin respuesta. Lo viejo (>20 min) no suena: queda en la bandeja.
// - { accion: 'vapid' }  → clave pública para suscribir un dispositivo (las claves se crean solas la primera vez
//   y la privada nunca sale del servidor).
// - { accion: 'probar' } → con la sesión del usuario: manda un aviso de prueba a todos sus dispositivos.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const MIN = 60000;

async function cfg(k: string): Promise<string | null> {
  const { data } = await sb.from('push_config').select('valor').eq('clave', k).maybeSingle();
  return data?.valor ?? null;
}
let VAPID: { pub: string; priv: string } | null = null;
async function vapid() {
  if (VAPID) return VAPID;
  let pub = await cfg('vapid_public'), priv = await cfg('vapid_private');
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    await sb.from('push_config').upsert([{ clave: 'vapid_public', valor: k.publicKey }, { clave: 'vapid_private', valor: k.privateKey }], { onConflict: 'clave', ignoreDuplicates: true });
    pub = await cfg('vapid_public'); priv = await cfg('vapid_private');
  }
  VAPID = { pub: pub!, priv: priv! };
  webpush.setVapidDetails('https://nexopc.github.io/Nexo-plan/', VAPID.pub, VAPID.priv);
  return VAPID;
}

type Sub = { endpoint: string; p256dh: string; auth: string; fails: number };
async function sendTo(userId: string, payload: Record<string, unknown>) {
  await vapid();
  const { data: subs } = await sb.from('push_subs').select('endpoint,p256dh,auth,fails').eq('user_id', userId);
  const out: { device: string; ok: boolean; code?: number }[] = [];
  for (const s of (subs || []) as Sub[]) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 3600, urgency: 'high', topic: String(payload.tag || 'nexo').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || undefined });
      await sb.from('push_subs').update({ last_ok: new Date().toISOString(), fails: 0 }).eq('endpoint', s.endpoint);
      out.push({ device: new URL(s.endpoint).host, ok: true });
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode || 0;
      if (code === 404 || code === 410 || s.fails >= 20) await sb.from('push_subs').delete().eq('endpoint', s.endpoint); // el dispositivo ya no existe
      else await sb.from('push_subs').update({ fails: s.fails + 1 }).eq('endpoint', s.endpoint);
      out.push({ device: new URL(s.endpoint).host, ok: false, code });
    }
  }
  return out;
}

// hora de Colombia (sin cambio de horario: UTC−5)
const horaCol = (t: number) => new Date(t - 5 * 3600000).getUTCHours();
const silencio = (t: number) => { const h = horaCol(t); return h >= 22 || h < 5; };

async function tick() {
  const now = Date.now(); const iso = (t: number) => new Date(t).toISOString();
  // 1) lo que se quedó sin mandar hace rato: no suena, queda en la bandeja
  await sb.from('avisos').update({ enviado_at: iso(now), reps: 99 }).is('enviado_at', null).lt('at', iso(now - 20 * MIN));
  // 2) avisos que llegaron a su hora
  const { data: due } = await sb.from('avisos').select('user_id,id,titulo,cuerpo,tipo,url,app').is('enviado_at', null).lte('at', iso(now)).order('at').limit(200);
  let sent = 0;
  for (const a of due || []) {
    await sb.from('avisos').update({ enviado_at: iso(now) }).eq('user_id', a.user_id).eq('id', a.id).is('enviado_at', null);
    await sendTo(a.user_id, { title: a.titulo, body: a.cuerpo, tag: a.id, id: a.id, url: a.url || '', app: a.app, tipo: a.tipo });
    sent++;
  }
  // 3) repetir (cada 10 min) los que piden respuesta y nadie respondió
  const { data: rep } = await sb.from('avisos').select('user_id,id,titulo,cuerpo,tipo,url,app,reps,max_reps,enviado_at')
    .not('enviado_at', 'is', null).eq('respondido', false).eq('leido', false).gt('max_reps', 0).gte('enviado_at', iso(now - 60 * MIN)).limit(200);
  let again = 0;
  for (const a of rep || []) {
    if (a.reps >= a.max_reps) continue;
    const due2 = new Date(a.enviado_at).getTime() + (a.reps + 1) * 10 * MIN;
    if (now < due2 || now > due2 + 15 * MIN) continue;
    await sb.from('avisos').update({ reps: a.reps + 1 }).eq('user_id', a.user_id).eq('id', a.id).eq('reps', a.reps);
    if (silencio(now)) continue;
    await sendTo(a.user_id, { title: '🔁 ' + a.titulo, body: a.cuerpo, tag: a.id, id: a.id, url: a.url || '', app: a.app, tipo: a.tipo, renotify: true });
    again++;
  }
  return { sent, again };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const cron = req.headers.get('x-cron');
    if (cron) {
      if (cron !== (await cfg('cron'))) return json({ error: 'no' }, 401);
      return json(await tick());
    }
    const body = await req.json().catch(() => ({}));
    if (body.accion === 'vapid') return json({ key: (await vapid()).pub });
    if (body.accion === 'probar') {
      const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      const { data } = await sb.auth.getUser(jwt);
      if (!data?.user) return json({ error: 'Entra con Google primero' }, 401);
      const r = await sendTo(data.user.id, { title: '🔔 NEXO PLAN', body: 'Así te van a llegar los avisos. Donna: “Si lo ves, funciona. Ahora a trabajar.”', tag: 'prueba', id: 'prueba', url: '' });
      return json({ dispositivos: r });
    }
    return json({ error: 'acción desconocida' }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
