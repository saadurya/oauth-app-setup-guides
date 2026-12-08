// Live guide generation. The server finds the provider's developer docs itself, then asks a free Gemini model
// to summarise ONLY those pages. Every claim in the guide can be traced to a listed source.
// Env: GEMINI_API_KEY (free tier from Google AI Studio), optional GEMINI_MODEL.
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; oauth-guides/0.1)' };
const strip = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&amp;|&#\d+;/g, ' ').replace(/\s+/g, ' ').trim();
async function timed(url, opts = {}, ms = 7000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...opts, signal: c.signal }); } finally { clearTimeout(t); }
}
async function gemini(prompt, json, ms) {
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const r = await timed(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: json ? { responseMimeType: 'application/json' } : {} }) }, ms);
  const j = await r.json();
  if (!r.ok) { const e = new Error(r.status === 429 ? 'BUSY' : ((j.error && j.error.message) || 'model error')); e.busy = r.status === 429; throw e; }
  return (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map(p => p.text || '').join('');
}
// The model only PROPOSES candidate documentation URLs. The server fetches each one and keeps it only if the page loads
// and mentions OAuth, so a wrong or invented URL is dropped and never reaches the guide.
async function findDocs(app) {
  const txt = await gemini(`List up to 5 official developer documentation URLs (not blogs) about creating and registering an OAuth app and the review or approval process for "${app}". Return JSON: {"urls":[...]}`, true, 20000);
  let urls = []; try { urls = JSON.parse(txt).urls || []; } catch {}
  return urls.filter(u => typeof u === 'string' && /^https:\/\//.test(u)).slice(0, 5);
}
module.exports = async (req, res) => {
  const app = String((req.query && req.query.app) || '').trim().slice(0, 100);
  if (!app) return res.status(400).json({ error: 'app required' });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'GEMINI_API_KEY not configured' });
  try {
    const urls = await findDocs(app);
    const pages = [];
    for (const u of urls) {
      try { const r = await timed(u, { headers: UA }); if (r.ok) { const t = strip(await r.text()); if (/oauth/i.test(t)) pages.push({ url: u, text: t.slice(0, 6000) }); } } catch {}
    }
    if (!pages.length) return res.status(502).json({ error: 'Could not find official documentation for this app. Try its website address.' });
    const prompt = `A developer wants to set up an OAuth app for "${app}" and get it approved. Using ONLY the sources below, write a guide. If a review time, requirement or limit is not stated in the sources, write "not stated in sources". Do not guess.
Return JSON with keys: name, difficulty (short label), summary (2 sentences), time (object: label -> duration), steps (array of strings), gotchas (array), agent ({can:[...], you:[...]}: what an agent can do vs what the developer must do themselves), verified (one sentence: read from the listed sources, not tested by creating an app).
Sources:
${pages.map(p => `URL: ${p.url}\n${p.text}`).join('\n\n')}`;
    const g = JSON.parse(await gemini(prompt, true, 45000));
    g.sources = pages.map(p => p.url);
    res.setHeader('cache-control', 's-maxage=86400');
    res.status(200).json(g);
  } catch (e) { if (e.busy) return res.status(503).json({ error: 'The free AI quota is busy right now. Try again in a minute.' }); res.status(502).json({ error: 'Generation failed: ' + String(e.message || e).slice(0, 120) }); }
};
