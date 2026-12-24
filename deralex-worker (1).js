/* Worker Cloudflare « late-boat-b3f4 » pour DERALEX BOUTIK.
   Secret à créer : GEMINI_API_KEY (Settings → Variables and Secrets → type Secret). */
const DB = 'https://deralex-pro-default-rtdb.firebaseio.com';
const MODELS = ['gemini-3.8-flash', 'gemini-3.1-flash-image'];
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization'
};
const reply = (data, status = 200) => Response.json(data, { status, headers: CORS });

// Firebase vérifie lui-même le jeton : seul un administrateur peut lire admins/<son uid>
async function isAdmin(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const uid = JSON.parse(atob(part)).user_id;
    if (!/^[A-Za-z0-9]+$/.test(uid)) return false;
    const r = await fetch(`${DB}/admins/${uid}.json?auth=${encodeURIComponent(token)}`);
    const v = await r.json();
    return r.ok && v !== null && v !== false;
  } catch (e) {
    return false;
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const path = new URL(request.url).pathname;
    if (path === '/health') return reply({ status: env.GEMINI_API_KEY ? 'ready' : 'missing-key' });
    if (path !== '/generate' || request.method !== 'POST') return reply({ error: 'Not found' }, 404);

    const token = (request.headers.get('Authorization') || '').replace('Bearer ', '');
    if (!await isAdmin(token)) return reply({ error: 'Réservé à l’administrateur.' }, 403);
    if (!env.GEMINI_API_KEY) return reply({ error: 'GEMINI_API_KEY manquante dans le Worker.' }, 500);

    let input;
    try { input = await request.json(); } catch (e) { return reply({ error: 'Requête invalide.' }, 400); }
    if (!MODELS.includes(input.model) || !input.body) return reply({ error: 'Modèle non autorisé.' }, 400);

    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${input.model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify(input.body)
    });
    return new Response(r.body, { status: r.status, headers: { ...CORS, 'Content-Type': 'application/json' } });
  }
};
