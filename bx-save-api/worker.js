/**
 * BX-SAVE API — Cloudflare Worker + D1
 * Public reads expose approved records only. Contributions always enter pending review.
 */
const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const MAX_BODY = 16 * 1024;
const REGIONS = new Set(["USA", "EUR", "JPN", "ASIA"]);
const PROGRESS = new Set(["start", "partial", "complete", "other"]);

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...headers } });
}
function corsHeaders(origin, env) {
  const allowed = new Set([
    "https://ct7-bx.github.io",
    ...(env.ALLOWED_ORIGINS || "").split(",").map(v => v.trim()).filter(Boolean)
  ]);
  if (!origin || !allowed.has(origin)) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
    "vary": "Origin"
  };
}
function clean(value, max) {
  return String(value ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max);
}
async function rateLimitKey(request, env) {
  const ip = request.headers.get("cf-connecting-ip");
  if (!ip) return null;
  const day = new Date().toISOString().slice(0, 10);
  const input = new TextEncoder().encode(ip + "|" + day + "|" + (env.RATE_LIMIT_SALT || ""));
  const digest = await crypto.subtle.digest("SHA-256", input);
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
}
function validHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname) && value.length <= 2048;
  } catch { return false; }
}
async function handle(request, env) {
  if (!env.BX_SAVE_DB) return json({ error: "Banco de dados não configurado." }, 503);
  const url = new URL(request.url);
  if (request.method === "GET" && url.pathname === "/health") {
    return json({ ok: true, service: "BX-SAVE", version: "1.0.0" });
  }
  if (request.method === "GET" && url.pathname === "/api/saves") {
    const gameId = clean(url.searchParams.get("gameId"), 100);
    if (!gameId) return json({ error: "Informe gameId." }, 400);
    const q = clean(url.searchParams.get("q"), 80);
    const cusa = clean(url.searchParams.get("cusa"), 12).toUpperCase();
    const region = clean(url.searchParams.get("region"), 8).toUpperCase();
    const version = clean(url.searchParams.get("version"), 30);
    const progress = clean(url.searchParams.get("progress"), 20);
    const rows = await env.BX_SAVE_DB.prepare(
      `SELECT id, game_id AS gameId, game_title AS gameTitle, title, description,
        cusa, region, game_version AS version, progress, progress_label AS progressLabel,
        source_label AS sourceLabel, source_url AS url, compatibility, instructions,
        integrity, created_at AS createdAt
       FROM saves
       WHERE status = 'approved' AND game_id = ?
         AND (? = '' OR lower(title || ' ' || description) LIKE '%' || lower(?) || '%')
         AND (? = '' OR cusa = ?)
         AND (? = '' OR region = ?)
         AND (? = '' OR game_version = ?)
         AND (? = '' OR progress = ?)
       ORDER BY created_at DESC LIMIT 100`
    ).bind(gameId, q, q, cusa, cusa, region, region, version, version, progress, progress).all();
    return json({ items: rows.results || [], count: (rows.results || []).length });
  }
  if (request.method === "POST" && url.pathname === "/api/contributions") {
    const origin = request.headers.get("origin");
    if (!corsHeaders(origin, env)["access-control-allow-origin"]) return json({ error: "Origem não autorizada." }, 403);
    const length = Number(request.headers.get("content-length") || 0);
    if (length > MAX_BODY) return json({ error: "Envio muito grande." }, 413);
    const raw = await request.text();
    if (raw.length > MAX_BODY) return json({ error: "Envio muito grande." }, 413);
    let body;
    try { body = JSON.parse(raw); } catch { return json({ error: "JSON inválido." }, 400); }
    // Honeypot: bots filling this hidden field receive a generic success response.
    if (clean(body.website, 200)) return json({ ok: true, message: "Contribuição recebida para análise." }, 202);
    const item = {
      gameId: clean(body.gameId, 100),
      gameTitle: clean(body.gameTitle, 160),
      title: clean(body.title, 120),
      description: clean(body.description, 1000),
      cusa: clean(body.cusa, 12).toUpperCase(),
      region: clean(body.region, 8).toUpperCase(),
      version: clean(body.version, 30),
      progress: clean(body.progress, 20),
      progressLabel: clean(body.progressLabel, 40),
      sourceUrl: clean(body.sourceUrl, 2048),
      sourceLabel: clean(body.sourceLabel || "Fonte enviada pela comunidade", 100),
      compatibility: clean(body.compatibility, 500),
      instructions: clean(body.instructions, 1000),
      contributor: clean(body.contributor, 60)
    };
    if (!item.gameId || !item.gameTitle || !item.title || !item.description || !item.cusa ||
        !item.region || !item.version || !item.progress || !item.sourceUrl) {
      return json({ error: "Preencha todos os campos obrigatórios." }, 400);
    }
    if (!/^CUSA\d{5}$/.test(item.cusa)) return json({ error: "CUSA inválido. Use o formato CUSA seguido de 5 números." }, 400);
    if (!REGIONS.has(item.region)) return json({ error: "Região inválida." }, 400);
    if (!PROGRESS.has(item.progress)) return json({ error: "Progresso inválido." }, 400);
    if (!validHttpsUrl(item.sourceUrl)) return json({ error: "A fonte precisa ser um link HTTPS válido." }, 400);
    const limitKey = await rateLimitKey(request, env);
    if (limitKey) {
      await env.BX_SAVE_DB.prepare("DELETE FROM submission_limits WHERE updated_at < datetime('now', '-2 days')").run();
      const limited = await env.BX_SAVE_DB.prepare(
        `INSERT INTO submission_limits (key_hash, count, updated_at) VALUES (?, 1, CURRENT_TIMESTAMP)
         ON CONFLICT(key_hash) DO UPDATE SET count = count + 1, updated_at = CURRENT_TIMESTAMP
         RETURNING count`
      ).bind(limitKey).first();
      if (limited && limited.count > 5) return json({ error: "Limite diário de contribuições atingido. Tente novamente amanhã." }, 429);
    }
    const id = crypto.randomUUID();
    await env.BX_SAVE_DB.prepare(
      `INSERT INTO contributions
       (id, game_id, game_title, title, description, cusa, region, game_version, progress,
        progress_label, source_url, source_label, compatibility, instructions, contributor, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    ).bind(id, item.gameId, item.gameTitle, item.title, item.description, item.cusa,
      item.region, item.version, item.progress, item.progressLabel || item.progress,
      item.sourceUrl, item.sourceLabel, item.compatibility, item.instructions, item.contributor).run();
    return json({ ok: true, id, status: "pending", message: "Contribuição enviada. Ela ficará visível após a verificação." }, 202);
  }
  return json({ error: "Rota não encontrada." }, 404);
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("origin");
    const cors = corsHeaders(origin, env);
    if (request.method === "OPTIONS") {
      if (!cors["access-control-allow-origin"]) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: cors });
    }
    try {
      const response = await handle(request, env);
      const headers = new Headers(response.headers);
      Object.entries(cors).forEach(([key, value]) => headers.set(key, value));
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    } catch (error) {
      console.error(JSON.stringify({ event: "bx_save_api_error", message: String(error?.message || error) }));
      return json({ error: "Erro interno ao processar a solicitação." }, 500, cors);
    }
  }
};
