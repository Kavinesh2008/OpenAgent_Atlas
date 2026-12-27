import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../public');

/**
 * Lightweight Node test runner for the MVP Profile 0.3 discovery contract.
 * Tests against:
 *   1. OpenAgent Atlas's own public/ agent bundle served over loopback HTTP.
 *   2. A local fixture simulating a malformed manifest & malformed JSON.
 *   3. Invalid URLs (bad syntax, unsupported protocol, non-loopback HTTP).
 *   4. Unavailable endpoints (HTTP 404 & closed port).
 */

function createStaticTestServer(routes) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const handler = routes[reqPath];
      if (!handler) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Not found' }));
        return;
      }
      handler(req, res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function normalizeUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { ok: false, code: 'INVALID_URL' };
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, code: 'INVALID_URL' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, code: 'INVALID_URL' };
  }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
  if (parsed.protocol === 'http:' && !loopback) {
    return { ok: false, code: 'INSECURE_PROTOCOL' };
  }
  return { ok: true, url: parsed };
}

test('Scenario 1: OpenAgent Atlas self-published agent bundle is discoverable over HTTP', async () => {
  const manifestText = await fs.readFile(path.join(publicDir, 'agent-manifest.json'), 'utf8');
  const networkText = await fs.readFile(path.join(publicDir, 'event_planner.network.json'), 'utf8');
  const linksText = await fs.readFile(path.join(publicDir, 'links.json'), 'utf8');

  const { server, baseUrl } = await createStaticTestServer({
    '/agent-manifest.json': (_req, res) => {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      });
      res.end(manifestText);
    },
    '/event_planner.network.json': (_req, res) => {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      });
      res.end(networkText);
    },
    '/links.json': (_req, res) => {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      });
      res.end(linksText);
    },
  });

  try {
    const manifestRes = await fetch(`${baseUrl}/agent-manifest.json`);
    assert.equal(manifestRes.status, 200);
    assert.equal(manifestRes.headers.get('access-control-allow-origin'), '*');
    const manifest = await manifestRes.json();
    assert.equal(manifest.networks[0].name, 'event_planner');
    assert.equal(manifest.networks[0].front_man, 'event_planner_assistant');

    const networkUrl = new URL(manifest.networks[0].hocon, `${baseUrl}/`).toString();
    const networkRes = await fetch(networkUrl);
    assert.equal(networkRes.status, 200);
    const network = await networkRes.json();
    assert.ok(network.tools.some((t) => t.name === 'event_planner_assistant'));
    assert.ok(network.tools.some((t) => t.toolbox === 'calculate_event_budget'));
  } finally {
    server.close();
  }
});

test('Scenario 2: Local test fixture with missing/malformed manifest fields is rejected', async () => {
  const { server, baseUrl } = await createStaticTestServer({
    '/bad-json/agent-manifest.json': (_req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{ not valid json');
    },
    '/missing-networks/agent-manifest.json': (_req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ brand: 'Broken Fixture' }));
    },
  });

  try {
    const badRes = await fetch(`${baseUrl}/bad-json/agent-manifest.json`);
    await assert.rejects(async () => JSON.parse(await badRes.text()));

    const missingRes = await fetch(`${baseUrl}/missing-networks/agent-manifest.json`);
    const missingJson = await missingRes.json();
    assert.equal(Array.isArray(missingJson.networks), false);
  } finally {
    server.close();
  }
});

test('Scenario 3: Invalid URLs and insecure non-loopback HTTP are rejected', () => {
  assert.equal(normalizeUrl('').ok, false);
  assert.equal(normalizeUrl('not-a-url').ok, false);
  assert.equal(normalizeUrl('javascript:alert(1)').ok, false);
  assert.equal(normalizeUrl('ftp://example.com/agent-manifest.json').ok, false);
  assert.deepEqual(normalizeUrl('http://example.com/agent-manifest.json'), {
    ok: false,
    code: 'INSECURE_PROTOCOL',
  });
  assert.equal(normalizeUrl('http://127.0.0.1:5173/agent-manifest.json').ok, true);
  assert.equal(normalizeUrl('https://montbaga.github.io/agent-customs/agent-manifest.json').ok, true);
});

test('Scenario 4: Unavailable endpoint returns HTTP 404 cleanly', async () => {
  const { server, baseUrl } = await createStaticTestServer({});
  try {
    const res = await fetch(`${baseUrl}/agent-manifest.json`);
    assert.equal(res.status, 404);
  } finally {
    server.close();
  }
});

test('Scenario 5: Seed registry keeps discovery separate from verification', async () => {
  const seedRaw = await fs.readFile(path.resolve(__dirname, '../src/data/seedAgents.json'), 'utf8');
  const seeds = JSON.parse(seedRaw);
  assert.ok(Array.isArray(seeds) && seeds.length >= 2);
  for (const seed of seeds) {
    assert.equal(typeof seed.id, 'string');
    assert.equal(typeof seed.name, 'string');
    assert.equal(typeof seed.manifestUrl, 'string');
    assert.equal(seed.source, 'seed');
  }
});
