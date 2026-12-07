import { withSupabase } from 'npm:@supabase/server@1';

const defaultOrigins = ['https://ange-dev-tech.vercel.app'];
const configuredOrigins = (Deno.env.get('CONTACT_ALLOWED_ORIGINS') || defaultOrigins.join(','))
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

function corsHeaders(origin: string | null) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Headers': 'apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin'
  };
}

function jsonResponse(body: Record<string, unknown>, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), 'Content-Type': 'application/json; charset=utf-8' }
  });
}

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

async function hash(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

const submit = withSupabase({ auth: 'publishable' }, async (request, ctx) => {
  const origin = request.headers.get('origin');
  let payload: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 32_000) {
      return jsonResponse({ error: 'Message trop volumineux.' }, 413, origin);
    }
    payload = JSON.parse(raw);
  } catch (error) {
    return jsonResponse({ error: 'Requête JSON invalide.' }, 400, origin);
  }

  // Le honeypot renvoie une réponse positive sans stocker le message.
  if (cleanText(payload.honeypot, 200)) {
    return jsonResponse({ ok: true }, 202, origin);
  }

  const submissionId = cleanText(payload.submission_id, 36);
  const name = cleanText(payload.name, 160);
  const email = cleanText(payload.email, 254).toLowerCase();
  const subject = cleanText(payload.subject, 180);
  const message = cleanText(payload.message, 20_000);
  const phone = cleanText(payload.phone, 80);

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(submissionId)) {
    return jsonResponse({ error: 'Identifiant de demande invalide.' }, 400, origin);
  }
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !subject || message.length < 2) {
    return jsonResponse({ error: 'Certains champs sont manquants ou invalides.' }, 400, origin);
  }

  const forwardedFor = request.headers.get('x-forwarded-for') || '';
  const clientIp = request.headers.get('cf-connecting-ip')
    || request.headers.get('x-real-ip')
    || forwardedFor.split(',')[0].trim()
    || 'unknown';
  const rateLimitSalt = Deno.env.get('CONTACT_RATE_LIMIT_SALT');
  if (!rateLimitSalt) {
    console.error('[submit-contact] CONTACT_RATE_LIMIT_SALT manquant.');
    return jsonResponse({ error: 'Enregistrement indisponible pour le moment.' }, 503, origin);
  }
  const fingerprint = await hash(`${rateLimitSalt}:${clientIp}`);

  const { data: allowed, error: limitError } = await ctx.supabaseAdmin.rpc('consume_contact_rate_limit', {
    p_fingerprint: fingerprint,
    p_limit: 5,
    p_window_seconds: 3600
  });

  if (limitError) {
    console.error('[submit-contact] Limiteur de débit indisponible:', limitError.message);
    return jsonResponse({ error: 'Enregistrement indisponible pour le moment.' }, 503, origin);
  }
  if (allowed !== true) {
    return jsonResponse({ error: 'Trop de demandes depuis cette connexion. Réessayez plus tard.' }, 429, origin);
  }

  const normalizedMessage = phone ? `Téléphone : ${phone}\n\n${message}` : message;
  const { error: saveError } = await ctx.supabaseAdmin
    .from('contact_messages')
    .upsert({
      submission_id: submissionId,
      name,
      email,
      subject,
      message: normalizedMessage
    }, { onConflict: 'submission_id', ignoreDuplicates: true });

  if (saveError) {
    console.error('[submit-contact] Insertion Supabase refusée:', saveError.message);
    return jsonResponse({ error: 'Enregistrement indisponible pour le moment.' }, 503, origin);
  }

  return jsonResponse({ ok: true }, 200, origin);
});

Deno.serve(async (request) => {
  const origin = request.headers.get('origin');
  const headers = corsHeaders(origin);

  if (origin && !configuredOrigins.includes(origin)) {
    return new Response('Origin non autorisée.', { status: 403, headers: { Vary: 'Origin' } });
  }
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Méthode non autorisée.' }, 405, origin);
  }

  const response = await submit(request);
  const responseHeaders = new Headers(response.headers);
  Object.entries(headers).forEach(([key, value]) => responseHeaders.set(key, value));
  return new Response(response.body, { status: response.status, headers: responseHeaders });
});
