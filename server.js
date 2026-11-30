/*
 * Bol Slip - server.js
 * Zero npm dependencies: only Node's built-in modules, so `docker compose up` needs no install step.
 * - Serves the web app from /public
 * - GET  /healthz      -> {"ok":true}
 * - GET  /api/config   -> tells the browser whether the OPTIONAL AI helper is configured
 * - POST /api/extract  -> optional AI fallback for hard-to-parse answers (needs a key; app works without it)
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, 'public');
const API_KEY = process.env.ANTHROPIC_API_KEY || '';
const LLM_MODEL = process.env.LLM_MODEL || 'claude-sonnet-5-5';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function readBody(req, limit = 10_000) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > limit) { reject(new Error('body too large')); req.destroy(); }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

// Optional fallback: asks an AI model to pull ONE field out of what the person said.
// The browser tries its built-in rules first and only calls this when the rules fail.
// Privacy: only name, branch and amount are ever sent. Account and mobile numbers never leave the device.
async function extractWithLLM(field, text, lang) {
  const rules = {
    name: 'the person\'s full name only, in Latin letters',
    branch: 'the bank branch name only, in Latin letters',
    amount: 'the rupee amount as a plain integer, no commas or symbols',
  };
  if (!rules[field]) return null;
  const prompt =
    `A person speaking ${lang} (possibly mixed with English) was asked for their ${field} while filling a bank withdrawal slip. ` +
    `Their speech-to-text transcript is: "${text}"\n` +
    `Return ONLY ${rules[field]}. If the transcript does not clearly contain it, return exactly: NONE`;
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: LLM_MODEL, max_tokens: 50, messages: [{ role: 'user', content: prompt }] }),
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) throw new Error('LLM HTTP ' + r.status);
  const data = await r.json();
  const out = (data.content && data.content[0] && data.content[0].text || '').trim();
  return !out || /^none$/i.test(out) ? null : out;
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://x');
    if (req.method === 'GET' && pathname === '/healthz') return sendJson(res, 200, { ok: true });
    if (req.method === 'GET' && pathname === '/api/config') return sendJson(res, 200, { llm: Boolean(API_KEY) });

    if (req.method === 'POST' && pathname === '/api/extract') {
      if (!API_KEY) return sendJson(res, 200, { value: null, note: 'key not set' });
      const body = JSON.parse((await readBody(req)) || '{}');
      const value = await extractWithLLM(String(body.field || ''), String(body.text || '').slice(0, 300), String(body.lang || 'en'));
      return sendJson(res, 200, { value });
    }

    if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req, res);
    res.writeHead(405); res.end('Method not allowed');
  } catch (err) {
    // Never crash the demo: the browser falls back to its built-in rules on any error.
    sendJson(res, 200, { value: null, note: 'extract failed' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Bol Slip running on http://localhost:${PORT}  (AI helper: ${API_KEY ? 'on' : 'key not set - built-in rules only'})`);
});
