import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  checkInterfaceCompatibility,
  validateManifestSchema,
  validateNetworkSchema,
  validateSafeVerificationUrl,
  verifyAgent,
} from '../src/services/verification.ts';
import { SITE_ACTIONS } from '../public/site-actions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../public');

async function readPublicText(filename) {
  return fs.readFile(path.join(publicDir, filename), 'utf8');
}

function makeMockFetch(routes) {
  return async (url, init) => {
    const key = String(url);
    const handler = routes[key];
    if (!handler) {
      return new Response('Not found', { status: 404, statusText: 'Not Found' });
    }
    return handler(key, init);
  };
}

test('1 & 10. Successful full verification of OpenAgent Atlas bundle (controlled mock over loopback)', async () => {
  const manifestText = await readPublicText('agent-manifest.json');
  const networkText = await readPublicText('event_planner.network.json');
  const linksText = await readPublicText('links.json');
  const actionsText = await readPublicText('site-actions.js');
  const origin = 'http://127.0.0.1:5173';

  const mockFetch = makeMockFetch({
    [`${origin}/agent-manifest.json`]: () =>
      new Response(manifestText, {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      }),
    [`${origin}/event_planner.network.json`]: () =>
      new Response(networkText, {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      }),
    [`${origin}/links.json`]: () =>
      new Response(linksText, {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      }),
    [`${origin}/site-actions.js`]: () =>
      new Response(actionsText, {
        status: 200,
        headers: { 'Content-Type': 'application/javascript', 'Access-Control-Allow-Origin': '*' },
      }),
  });

  const report = await verifyAgent(`${origin}/agent-manifest.json`, {
    allowLoopback: true,
    originFallback: origin,
    fetchImpl: mockFetch,
    localActionsLoader: async () => SITE_ACTIONS,
  });

  assert.equal(report.overallStatus, 'Validated');
  assert.equal(report.overallScore, 100);
  assert.ok(report.lastSuccessfulCheckAt);
  assert.equal(report.capabilityTests.length, 3);
  assert.ok(report.capabilityTests.every((c) => c.status === 'passed'));
});

test('2. Invalid JSON response is marked Invalid with clear error', async () => {
  const mockFetch = makeMockFetch({
    'https://bad.example/agent-manifest.json': () =>
      new Response('{ invalid json', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  });

  const report = await verifyAgent('https://bad.example/agent-manifest.json', {
    fetchImpl: mockFetch,
  });

  assert.equal(report.overallStatus, 'Invalid');
  assert.equal(report.endpointChecks[0].validFormat, false);
  assert.match(report.errorMessage || '', /Invalid JSON/i);
});

test('3 & 4. Missing required fields and invalid field types fail schema validation', () => {
  const missingRes = validateManifestSchema({ brand: 'Missing Networks' });
  assert.ok(missingRes.checks.some((c) => c.field === 'networks' && c.status === 'fail'));

  const badTypeRes = validateManifestSchema({
    networks: [{ name: 123, front_man: '', hocon: null }],
    llm_router: 'not-an-object',
    allowed_peers: 'not-an-array',
    peer_policy: { mode: 99 },
  });
  assert.ok(badTypeRes.checks.some((c) => c.field === 'networks[0].name' && c.status === 'fail'));
  assert.ok(badTypeRes.checks.some((c) => c.field === 'networks[0].front_man' && c.status === 'fail'));
  assert.ok(badTypeRes.checks.some((c) => c.field === 'networks[0].hocon' && c.status === 'fail'));
  assert.ok(badTypeRes.checks.some((c) => c.field === 'llm_router' && c.status === 'fail'));
  assert.ok(badTypeRes.checks.some((c) => c.field === 'allowed_peers' && c.status === 'fail'));
  assert.ok(badTypeRes.checks.some((c) => c.field === 'peer_policy.mode' && c.status === 'fail'));

  const netChecks = validateNetworkSchema(
    { max_steps: 999, tools: [{ name: 'only_one', tools: ['missing_ref'] }] },
    '{"include":"${ENV_VAR}"}',
    'missing_front',
  );
  assert.ok(netChecks.some((c) => c.id === 'network-portable' && c.status === 'fail'));
  assert.ok(netChecks.some((c) => c.id === 'network-front-man' && c.status === 'fail'));
  assert.ok(netChecks.some((c) => c.id === 'network-max-steps' && c.status === 'fail'));
  assert.ok(netChecks.some((c) => c.status === 'fail' && c.message.includes('missing_ref')));
});

test('5. Unreachable endpoint returns Unavailable cleanly', async () => {
  const mockFetch = async () => {
    throw new TypeError('Failed to fetch');
  };

  const report = await verifyAgent('https://offline.example/agent-manifest.json', {
    fetchImpl: mockFetch,
  });

  assert.equal(report.overallStatus, 'Unavailable');
  assert.equal(report.endpointChecks[0].reachable, false);
});

test('6. Endpoint timeout returns Unavailable with timeout message', async () => {
  const mockFetch = async (_url, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        const err = new Error('The operation was aborted.');
        err.name = 'AbortError';
        reject(err);
      });
    });

  const report = await verifyAgent('https://slow.example/agent-manifest.json', {
    timeoutMs: 30,
    fetchImpl: mockFetch,
  });

  assert.equal(report.overallStatus, 'Unavailable');
  assert.match(report.errorMessage || '', /timed out/i);
});

test('7. Server HTTP 500 response is treated as Unavailable', async () => {
  const mockFetch = makeMockFetch({
    'https://err.example/agent-manifest.json': () =>
      new Response('Internal Error', { status: 500, statusText: 'Internal Server Error' }),
  });

  const report = await verifyAgent('https://err.example/agent-manifest.json', {
    fetchImpl: mockFetch,
  });

  assert.equal(report.overallStatus, 'Unavailable');
  assert.equal(report.endpointChecks[0].statusCode, 500);
});

test('8. Interface mismatch between manifest actions and closed peer_policy is flagged', () => {
  const manifest = {
    networks: [{ name: 'n', front_man: 'a', hocon: './n.network.json' }],
    peer_policy: { mode: 'closed' },
    allowed_peers: [],
    actions: { version: 1, module: './site-actions.js', agentTools: ['undeclared_action'] },
  };
  const network = {
    tools: [{ name: 'a', tools: ['https://unlisted-peer.example/net'] }],
  };

  const checks = checkInterfaceCompatibility(manifest, network, [], false);
  assert.ok(checks.some((c) => c.id === 'iface-actions-sync' && c.status === 'fail'));
  assert.ok(checks.some((c) => c.id === 'iface-peer-policy' && c.status === 'warn'));
});

test('9. Unsupported capability declared in manifest is marked unsupported', async () => {
  const origin = 'http://127.0.0.1:5173';
  const manifest = {
    brand: 'Unsupported Action Fixture',
    networks: [{ name: 'demo', front_man: 'agent_a', hocon: './demo.network.json' }],
    llm_router: { base_url: 'https://api.otari.ai/api/v1' },
    peer_policy: { mode: 'closed' },
    allowed_peers: [],
    actions: { version: 1, module: './site-actions.js', agentTools: ['missing_action'] },
  };
  const network = {
    max_steps: 5,
    tools: [
      { name: 'agent_a', instructions: 'Run.', tools: ['missing_action'] },
      { name: 'missing_action', toolbox: 'missing_action' },
    ],
  };

  const mockFetch = makeMockFetch({
    [`${origin}/agent-manifest.json`]: () =>
      new Response(JSON.stringify(manifest), { status: 200, headers: { 'Content-Type': 'application/json' } }),
    [`${origin}/demo.network.json`]: () =>
      new Response(JSON.stringify(network), { status: 200, headers: { 'Content-Type': 'application/json' } }),
    [`${origin}/site-actions.js`]: () =>
      new Response('export const SITE_ACTIONS = {};', { status: 200, headers: { 'Content-Type': 'application/javascript' } }),
  });

  const report = await verifyAgent(`${origin}/agent-manifest.json`, {
    allowLoopback: true,
    originFallback: origin,
    fetchImpl: mockFetch,
    localActionsLoader: async () => ({}),
  });

  assert.equal(report.overallStatus, 'Partially validated');
  assert.equal(report.capabilityTests[0].status, 'unsupported');
});

test('11. Remote cross-origin site without auto-execution yields Partially validated with untested capabilities', async () => {
  const manifest = {
    brand: 'Remote Fixture',
    networks: [{ name: 'remote_net', front_man: 'remote_front', hocon: './remote.network.json' }],
    llm_router: { base_url: 'https://api.otari.ai/api/v1' },
    peer_policy: { mode: 'closed' },
    allowed_peers: [],
    actions: { version: 1, module: './site-actions.js', agentTools: ['remote_read'] },
  };
  const network = {
    max_steps: 6,
    tools: [
      { name: 'remote_front', instructions: 'Hello.', tools: ['remote_read'] },
      { name: 'remote_read', toolbox: 'remote_read' },
    ],
  };

  const mockFetch = makeMockFetch({
    'https://remote.example/agent-manifest.json': () =>
      new Response(JSON.stringify(manifest), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      }),
    'https://remote.example/remote.network.json': () =>
      new Response(JSON.stringify(network), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      }),
    'https://remote.example/site-actions.js': () =>
      new Response('export default {};', { status: 200, headers: { 'Content-Type': 'application/javascript' } }),
  });

  const report = await verifyAgent('https://remote.example/agent-manifest.json', {
    fetchImpl: mockFetch,
  });

  assert.equal(report.overallStatus, 'Partially validated');
  assert.equal(report.capabilityTests[0].status, 'untested');
});

test('12. SSRF protection blocks metadata hosts, private IPs, localhost (in prod), and non-HTTP schemes', () => {
  assert.equal(validateSafeVerificationUrl('http://169.254.169.254/latest/meta-data/').ok, false);
  assert.equal(validateSafeVerificationUrl('http://metadata.google.internal/').ok, false);
  assert.equal(validateSafeVerificationUrl('https://10.0.0.5/agent-manifest.json').ok, false);
  assert.equal(validateSafeVerificationUrl('https://192.168.1.10/agent-manifest.json').ok, false);
  assert.equal(validateSafeVerificationUrl('https://172.16.0.1/agent-manifest.json').ok, false);
  assert.equal(validateSafeVerificationUrl('http://127.0.0.1:8080/agent-manifest.json', { allowLoopback: false }).ok, false);
  assert.equal(validateSafeVerificationUrl('javascript:alert(1)').ok, false);
  assert.equal(validateSafeVerificationUrl('http://public.example/agent-manifest.json').ok, false);
  assert.equal(validateSafeVerificationUrl('https://montbaga.github.io/agent-customs/agent-manifest.json').ok, true);
});
