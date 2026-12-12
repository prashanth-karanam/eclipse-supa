// Supabase Edge Function: MangaDex proxy
//
// MangaDex does not send CORS headers to other websites, so the browser cannot
// read its API. This function asks MangaDex for you and returns the JSON with
// an open CORS header.
//
// Deploy (no login check: the data is public):
//   npx supabase functions deploy mangadex --no-verify-jwt --project-ref YOUR_REF
//
// Then set VITE_MANGADEX_PROXY to
//   https://YOUR_PROJECT.supabase.co/functions/v1/mangadex

const UPSTREAM = 'https://api.mangadex.org';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'public, max-age=60',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  const incoming = new URL(req.url);
  const prefix = '/mangadex';
  const path = incoming.pathname.startsWith(prefix)
    ? incoming.pathname.slice(prefix.length) || '/'
    : incoming.pathname;
  const target = `${UPSTREAM}${path}${incoming.search}`;

  try {
    const res = await fetch(target, {
      headers: { 'User-Agent': 'EclipseStream/2.0 (supabase function)' },
    });
    const body = await res.text();
    return new Response(body, {
      status: res.status,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 502,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
