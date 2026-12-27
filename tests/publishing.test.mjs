import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  calculateEventBudget,
  generateEventChecklist,
  generateEventSchedule,
  SITE_ACTIONS,
} from '../public/site-actions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../public');

async function readPublicJson(filename) {
  const raw = await fs.readFile(path.join(publicDir, filename), 'utf8');
  return JSON.parse(raw);
}

test('agent-manifest.json conforms to MVP Profile 0.3 required structure', async () => {
  const manifest = await readPublicJson('agent-manifest.json');

  assert.equal(typeof manifest.brand, 'string');
  assert.ok(Array.isArray(manifest.networks) && manifest.networks.length >= 1);

  const eventPlanner = manifest.networks.find((n) => n.name === 'event_planner');
  assert.ok(eventPlanner, 'event_planner network must be listed in manifest');
  assert.equal(eventPlanner.front_man, 'event_planner_assistant');
  assert.equal(eventPlanner.hocon, './event_planner.network.json');
  assert.ok(Array.isArray(eventPlanner.sample_queries) && eventPlanner.sample_queries.length >= 1);

  assert.ok(manifest.llm_router?.base_url?.startsWith('https://'));
  assert.ok(Array.isArray(manifest.allowed_peers));
  assert.equal(manifest.peer_policy?.mode, 'closed');
  assert.equal(manifest.deployment?.mode, 'static');
  assert.equal(manifest.actions?.module, './site-actions.js');
  for (const toolName of manifest.actions.agentTools) {
    assert.ok(SITE_ACTIONS[toolName], `Declared action "${toolName}" must exist in site-actions.js`);
  }
});

test('event_planner.network.json is valid resolved data-only Neuro SAN JSON', async () => {
  const raw = await fs.readFile(path.join(publicDir, 'event_planner.network.json'), 'utf8');
  assert.ok(!raw.includes('${'), 'Must not contain unresolved environment substitutions');
  assert.ok(!raw.includes('include '), 'Must not contain HOCON includes');

  const network = JSON.parse(raw);
  assert.ok(Array.isArray(network.tools) && network.tools.length >= 2);
  assert.ok(Number.isInteger(network.max_steps) && network.max_steps >= 1 && network.max_steps <= 50);

  const names = new Set();
  for (const tool of network.tools) {
    assert.equal(typeof tool.name, 'string');
    assert.ok(!names.has(tool.name), `Duplicate tool/agent name: ${tool.name}`);
    names.add(tool.name);
  }

  assert.ok(names.has('event_planner_assistant'), 'front_man must exist in network tools');

  for (const tool of network.tools) {
    if (Array.isArray(tool.tools)) {
      for (const ref of tool.tools) {
        assert.ok(
          names.has(ref) || /^https?:\/\//i.test(ref),
          `Agent "${tool.name}" references unknown tool "${ref}"`,
        );
      }
    }
  }
});

test('links.json conforms to version 1 schema and references event_planner', async () => {
  const links = await readPublicJson('links.json');
  assert.equal(links.version, 1);
  assert.equal(typeof links.networks, 'object');
  assert.ok('event_planner' in links.networks);
});

test('calculateEventBudget returns accurate output and rejects invalid inputs', () => {
  const ok = calculateEventBudget({ event_type: 'hackathon', guest_count: 120, tier: 'standard' });
  assert.equal(ok.status, 'succeeded');
  assert.equal(ok.result.ok, true);
  assert.equal(ok.result.currency, 'USD');
  assert.ok(ok.result.total > ok.result.breakdown.subtotal);

  const badType = calculateEventBudget({ event_type: 'spaceship', guest_count: 10 });
  assert.equal(badType.result.ok, false);

  const badGuests = calculateEventBudget({ event_type: 'meetup', guest_count: 0 });
  assert.equal(badGuests.result.ok, false);
});

test('generateEventSchedule validates time format and builds sequential blocks', () => {
  const ok = generateEventSchedule({ event_type: 'workshop', start_time: '09:30', duration_hours: 6 });
  assert.equal(ok.status, 'succeeded');
  assert.equal(ok.result.ok, true);
  assert.equal(ok.result.start_time, '09:30');
  assert.equal(ok.result.end_time, '15:30');
  assert.ok(ok.result.blocks.length >= 4);

  const badTime = generateEventSchedule({ event_type: 'workshop', start_time: '25:99' });
  assert.equal(badTime.result.ok, false);
});

test('generateEventChecklist returns categorized tasks and validates days range', () => {
  const ok = generateEventChecklist({ event_type: 'conference', days_until_event: 21 });
  assert.equal(ok.status, 'succeeded');
  assert.equal(ok.result.ok, true);
  assert.ok(ok.result.items.length >= 6);

  const badDays = generateEventChecklist({ event_type: 'conference', days_until_event: -5 });
  assert.equal(badDays.result.ok, false);
});
