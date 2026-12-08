// Live guide generation with Gemini + Google Search grounding.
// Env: GEMINI_API_KEY (free tier from Google AI Studio works), optional GEMINI_MODEL.
const PROMPT = (app) => `You are researching how a developer sets up an OAuth app with "${app}" and gets it approved, for a developer building an AI agent that lets users connect ${app}.
Search the web, prefer the provider's official developer docs. Only state a review time or requirement if a source says it. If a fact is not stated, write "not stated in sources".
Return ONLY a JSON object, no markdown, with keys:
name, difficulty (short label), summary (2 sentences), time (object of label -> duration), steps (array of strings), gotchas (array), agent ({can:[...], you:[...]} what an agent can do vs what the developer must do themselves), verified (one sentence saying this was read from sources and not tested by creating an app).`;
module.exports = async (req, res) => {
  const app = String((req.query && req.query.app) || '').trim().slice(0, 100);
  if (!app) return res.status(400).json({ error: 'app required' });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'GEMINI_API_KEY not configured' });
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: PROMPT(app) }] }], tools: [{ google_search: {} }] }) });
  const j = await r.json();
  if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || 'model error' });
  const cand = (j.candidates || [])[0] || {};
  const text = ((cand.content || {}).parts || []).map(p => p.text || '').join('');
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return res.status(502).json({ error: 'model did not return JSON' });
  let g; try { g = JSON.parse(m[0]); } catch { return res.status(502).json({ error: 'invalid JSON from model' }); }
  const chunks = ((cand.groundingMetadata || {}).groundingChunks || []).map(c => c.web && c.web.uri).filter(Boolean);
  g.sources = [...new Set(chunks)];
  if (!g.sources.length) g.verified = 'No sources were returned for this guide. Treat it as unverified.';
  res.setHeader('cache-control', 's-maxage=86400');
  res.status(200).json(g);
};
