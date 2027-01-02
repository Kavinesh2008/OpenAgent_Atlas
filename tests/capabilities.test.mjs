import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  extractCapabilityDetails,
  filterAndSortAgents,
  getAvailableAgentTags,
  getAvailableCapabilityCategories,
} from '../src/services/capabilities.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../public');

async function readPublicJson(filename) {
  const raw = await fs.readFile(path.join(publicDir, filename), 'utf8');
  return JSON.parse(raw);
}

test('extractCapabilityDetails extracts real capabilities from OpenAgent Atlas event_planner', async () => {
  const manifest = await readPublicJson('agent-manifest.json');
  const network = await readPublicJson('event_planner.network.json');
  const entry = manifest.networks[0];

  const caps = extractCapabilityDetails(manifest, entry, network);

  const front = caps.find((c) => c.name === 'event_planner_assistant');
  assert.ok(front, 'front_man should be extracted');
  assert.equal(front.category, 'Front Agent');
  assert.equal(front.isFrontMan, true);
  assert.ok(front.inputParameters.some((p) => p.name === 'request' && p.required));
  assert.ok(front.operations.includes('budget_estimator'));
  assert.ok(front.operations.includes('calculate_event_budget'));

  const budget = caps.find((c) => c.name === 'budget_estimator');
  assert.ok(budget, 'internal agent budget_estimator should be extracted');
  assert.equal(budget.category, 'Internal Agent');
  assert.ok(budget.inputParameters.some((p) => p.name === 'event_type' && Array.isArray(p.enumValues)));

  const action = caps.find((c) => c.name === 'calculate_event_budget');
  assert.ok(action, 'local site action should be extracted');
  assert.equal(action.category, 'Local Site Action');
  assert.equal(action.endpoint, './site-actions.js');
  // Never fabricates an output schema when none is published
  assert.match(action.outputInfo, /No formal output schema advertised/i);
});

test('extractCapabilityDetails extracts MCP tools and peer network URLs from fixture', () => {
  const fixtureManifest = {
    brand: 'Fixture Agent',
    networks: [{ name: 'guide', front_man: 'guide_agent', hocon: './guide.network.json' }],
  };
  const fixtureNetwork = {
    tools: [
      {
        name: 'guide_agent',
        function: { description: 'Routes requests to MCP and peer networks.' },
        instructions: 'Route cleanly.',
        tools: [
          'https://peer.example/agents/transit',
          { url: 'https://tools.example/mcp', tools: ['search', 'lookup'] },
        ],
      },
    ],
  };

  const caps = extractCapabilityDetails(fixtureManifest, fixtureManifest.networks[0], fixtureNetwork);
  const peer = caps.find((c) => c.kind === 'peer_network');
  assert.ok(peer, 'peer_network should be extracted');
  assert.equal(peer.category, 'Peer Network');
  assert.equal(peer.endpoint, 'https://peer.example/agents/transit');
  assert.equal(peer.metadata.consent_required, true);

  const mcp = caps.find((c) => c.kind === 'mcp_tool');
  assert.ok(mcp, 'mcp_tool should be extracted');
  assert.equal(mcp.category, 'MCP Tool');
  assert.deepEqual(mcp.operations, ['search', 'lookup']);
});

test('extractCapabilityDetails handles missing or malformed data gracefully without throwing', () => {
  const malformedCaps = extractCapabilityDetails(
    { networks: [] },
    { name: 'broken', front_man: 'missing', hocon: './broken.network.json' },
    {
      tools: [
        null,
        { name: '' },
        { name: 'bare_agent', function: {} },
      ],
    },
  );

  assert.equal(malformedCaps.length, 1);
  assert.equal(malformedCaps[0].name, 'bare_agent');
  assert.match(malformedCaps[0].description, /No description advertised/i);
  assert.equal(malformedCaps[0].inputParameters.length, 0);
});

test('filterAndSortAgents supports search, category, tag, and alphabetical sorting', () => {
  const records = [
    {
      id: 'b',
      name: 'Zeta Planner',
      networkName: 'zeta_net',
      frontMan: 'zeta_front',
      description: 'Plans schedules.',
      manifestUrl: 'https://zeta.example/agent-manifest.json',
      networkUrl: 'https://zeta.example/zeta.network.json',
      source: 'user',
      discoveryStatus: 'discovered',
      discoveredAt: '2026-12-27T00:00:00Z',
      capabilities: {
        internalAgents: ['zeta_front'],
        localActions: ['generate_schedule'],
        mcpTools: [],
        externalPeers: [],
        sampleQueries: [],
        tags: ['planning'],
        detailed: [
          {
            id: 'site_action::generate_schedule',
            name: 'generate_schedule',
            kind: 'site_action',
            category: 'Local Site Action',
            description: 'Builds timetables.',
            operations: ['generate_schedule'],
            inputParameters: [],
            requiredInputs: [],
            outputInfo: 'No formal output schema advertised in published definition.',
            interfaceType: 'Local Site Action (toolbox)',
            metadata: {},
          },
        ],
      },
      interfaceInfo: null,
      networkIssues: [],
      verificationStatus: 'unverified',
    },
    {
      id: 'a',
      name: 'Alpha Customs',
      networkName: 'alpha_net',
      frontMan: 'alpha_front',
      description: 'Inspects peers.',
      manifestUrl: 'https://alpha.example/agent-manifest.json',
      networkUrl: 'https://alpha.example/alpha.network.json',
      source: 'user',
      discoveryStatus: 'discovered',
      discoveredAt: '2026-12-27T00:00:00Z',
      capabilities: {
        internalAgents: ['alpha_front'],
        localActions: [],
        mcpTools: ['https://tools.example/mcp'],
        externalPeers: [],
        sampleQueries: [],
        tags: ['security'],
        detailed: [
          {
            id: 'mcp_tool::https://tools.example/mcp',
            name: 'https://tools.example/mcp',
            kind: 'mcp_tool',
            category: 'MCP Tool',
            description: 'MCP guard endpoint.',
            operations: ['inspect_response'],
            inputParameters: [],
            requiredInputs: [],
            outputInfo: 'No formal output schema advertised in published definition.',
            interfaceType: 'MCP Server',
            endpoint: 'https://tools.example/mcp',
            metadata: {},
          },
        ],
      },
      interfaceInfo: null,
      networkIssues: [],
      verificationStatus: 'unverified',
    },
  ];

  // Alphabetical ascending & descending
  assert.deepEqual(
    filterAndSortAgents(records, { sortOrder: 'name-asc' }).map((r) => r.name),
    ['Alpha Customs', 'Zeta Planner'],
  );
  assert.deepEqual(
    filterAndSortAgents(records, { sortOrder: 'name-desc' }).map((r) => r.name),
    ['Zeta Planner', 'Alpha Customs'],
  );

  // Search by advertised capability name / operation
  assert.deepEqual(
    filterAndSortAgents(records, { query: 'inspect_response' }).map((r) => r.name),
    ['Alpha Customs'],
  );
  assert.deepEqual(
    filterAndSortAgents(records, { query: 'timetables' }).map((r) => r.name),
    ['Zeta Planner'],
  );

  // Filter by category and tag
  assert.deepEqual(
    filterAndSortAgents(records, { category: 'MCP Tool' }).map((r) => r.name),
    ['Alpha Customs'],
  );
  assert.deepEqual(
    filterAndSortAgents(records, { tag: 'planning' }).map((r) => r.name),
    ['Zeta Planner'],
  );

  assert.deepEqual(getAvailableCapabilityCategories(records), ['Local Site Action', 'MCP Tool']);
  assert.deepEqual(getAvailableAgentTags(records), ['planning', 'security']);
});
