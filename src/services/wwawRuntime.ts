/**
 * OpenAgent Atlas — WWAW MVP Profile 0.3 Browser Runtime
 *
 * Implements the minimum browser runtime contract from:
 *   docs/worldwide_agentic_web_mvp_spec.md §3
 *
 * Capabilities:
 * - Parse & validate agent-manifest.json, exact named network resolution,
 *   resolved *.network.json graph validation, and links.json loading.
 * - Execute validated local site actions from /site-actions.js.
 * - Run the published Event Planning Agent in:
 *     1. `byok-llm`: OpenAI-compatible router (e.g., Otari) with visitor key
 *        kept strictly in memory/caller requests and never logged or sent to peers.
 *     2. `local-tools`: Honest deterministic execution of the registered local
 *        site actions when no API key is configured.
 */

import type {
  ActionEnvelope,
  AgentManifest,
  AgentNetworkDefinition,
  ByokConfig,
  LinksJson,
  NetworkToolEntry,
  RuntimeRunResult,
  RuntimeTraceStep,
} from '../types/wwaw';

export interface LoadedAgentBundle {
  siteBaseUrl: string;
  manifestUrl: string;
  manifest: AgentManifest;
  networkName: string;
  frontMan: string;
  networkUrl: string;
  network: AgentNetworkDefinition;
  links: LinksJson | null;
  validationErrors: string[];
}

export interface SiteActionDefinition {
  name: string;
  description: string;
  effect: string;
  parameters: Record<string, unknown>;
  handler: (args: Record<string, unknown>) => ActionEnvelope;
}

type SiteActionsMap = Record<string, SiteActionDefinition>;

const DEFAULT_MAX_STEPS = 8;

function nowIso(): string {
  return new Date().toISOString();
}

function makeTrace(
  step: number,
  type: RuntimeTraceStep['type'],
  label: string,
  detail: unknown,
): RuntimeTraceStep {
  return { step, type, label, detail, timestamp: nowIso() };
}

/**
 * Validates a resolved Neuro SAN network definition before any model call (§3.1).
 */
export function validateNetworkDefinition(
  network: AgentNetworkDefinition,
  expectedFrontMan: string,
): string[] {
  const errors: string[] = [];

  if (!network || typeof network !== 'object') {
    return ['Network definition must be a JSON object.'];
  }

  if (!Array.isArray(network.tools) || network.tools.length === 0) {
    errors.push('Network definition must include a non-empty "tools" array.');
    return errors;
  }

  const seenNames = new Set<string>();
  for (const entry of network.tools) {
    if (!entry || typeof entry.name !== 'string' || !entry.name.trim()) {
      errors.push('Every entry in "tools" must have a non-empty string "name".');
      continue;
    }
    if (seenNames.has(entry.name)) {
      errors.push(`Duplicate agent/tool name detected: "${entry.name}".`);
    }
    seenNames.add(entry.name);
  }

  if (!seenNames.has(expectedFrontMan)) {
    errors.push(`Declared front_man "${expectedFrontMan}" was not found in network tools.`);
  }

  for (const entry of network.tools) {
    if (Array.isArray(entry.tools)) {
      for (const ref of entry.tools) {
        if (typeof ref === 'string') {
          const isExternalUrl = /^https?:\/\//i.test(ref);
          if (!isExternalUrl && !seenNames.has(ref)) {
            errors.push(
              `Agent "${entry.name}" references unknown internal tool/agent "${ref}".`,
            );
          }
        } else if (ref && typeof ref === 'object' && 'url' in ref) {
          if (typeof ref.url !== 'string' || !/^https?:\/\//i.test(ref.url)) {
            errors.push(`Agent "${entry.name}" has an invalid MCP URL tool reference.`);
          }
        } else {
          errors.push(`Agent "${entry.name}" has an unsupported tool entry.`);
        }
      }
    }
  }

  if (
    network.max_steps !== undefined &&
    (!Number.isInteger(network.max_steps) || network.max_steps < 1 || network.max_steps > 50)
  ) {
    errors.push('max_steps must be an integer between 1 and 50.');
  }

  return errors;
}

/**
 * Loads OpenAgent Atlas's own self-published agent bundle from same-origin /public files.
 */
export async function loadLocalAgentBundle(
  requestedNetwork = 'event_planner',
): Promise<LoadedAgentBundle> {
  const siteBaseUrl = window.location.origin;
  const manifestUrl = `${siteBaseUrl}/agent-manifest.json`;

  const manifestRes = await fetch(manifestUrl, { headers: { Accept: 'application/json' } });
  if (!manifestRes.ok) {
    throw new Error(`Failed to fetch ${manifestUrl} (HTTP ${manifestRes.status}).`);
  }

  const manifest = (await manifestRes.json()) as AgentManifest;
  if (!Array.isArray(manifest.networks) || manifest.networks.length === 0) {
    throw new Error('agent-manifest.json must declare at least one network.');
  }

  const entry = manifest.networks.find((n) => n.name === requestedNetwork);
  if (!entry) {
    throw new Error(
      `Requested network "${requestedNetwork}" was not found in agent-manifest.json.`,
    );
  }

  const networkUrl = new URL(entry.hocon, `${siteBaseUrl}/`).toString();
  const networkRes = await fetch(networkUrl, { headers: { Accept: 'application/json' } });
  if (!networkRes.ok) {
    throw new Error(`Failed to fetch ${networkUrl} (HTTP ${networkRes.status}).`);
  }
  const network = (await networkRes.json()) as AgentNetworkDefinition;

  let links: LinksJson | null = null;
  try {
    const linksRes = await fetch(`${siteBaseUrl}/links.json`, {
      headers: { Accept: 'application/json' },
    });
    if (linksRes.ok) {
      links = (await linksRes.json()) as LinksJson;
    }
  } catch {
    links = null;
  }

  const validationErrors = validateNetworkDefinition(network, entry.front_man);

  return {
    siteBaseUrl,
    manifestUrl,
    manifest,
    networkName: entry.name,
    frontMan: entry.front_man,
    networkUrl,
    network,
    links,
    validationErrors,
  };
}

let cachedActions: SiteActionsMap | null = null;

async function loadLocalSiteActions(): Promise<SiteActionsMap> {
  if (cachedActions) return cachedActions;
  const moduleUrl = `${window.location.origin}/site-actions.js`;
  const mod = (await import(/* @vite-ignore */ moduleUrl)) as {
    SITE_ACTIONS?: SiteActionsMap;
  };
  if (!mod.SITE_ACTIONS) {
    throw new Error('site-actions.js did not export SITE_ACTIONS.');
  }
  cachedActions = mod.SITE_ACTIONS;
  return cachedActions;
}

function detectEventType(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('hackathon')) return 'hackathon';
  if (lower.includes('workshop') || lower.includes('lab') || lower.includes('training')) {
    return 'workshop';
  }
  if (lower.includes('conference') || lower.includes('summit') || lower.includes('symposium')) {
    return 'conference';
  }
  if (lower.includes('meetup') || lower.includes('community')) return 'meetup';
  if (
    lower.includes('celebration') ||
    lower.includes('party') ||
    lower.includes('birthday') ||
    lower.includes('anniversary') ||
    lower.includes('wedding')
  ) {
    return 'celebration';
  }
  return 'workshop';
}

function formatBudgetSummary(data: Record<string, unknown>): string {
  const b = data.breakdown as Record<string, number>;
  return [
    `**Budget Estimate (${String(data.event_type)} — ${data.guest_count} guests, ${String(data.tier)} tier)**`,
    `- Venue: $${b.venue.toLocaleString()}`,
    `- Catering: $${b.catering.toLocaleString()}`,
    `- AV & Logistics: $${b.av_and_logistics.toLocaleString()}`,
    `- Decor & Materials: $${b.decor_and_materials.toLocaleString()}`,
    `- Contingency (${b.contingency_rate_pct}%): $${b.contingency_buffer.toLocaleString()}`,
    `- **Estimated Total: $${Number(data.total).toLocaleString()} USD** ($${data.cost_per_guest}/guest)`,
    `_${String(data.note)}_`,
  ].join('\n');
}

function formatScheduleSummary(data: Record<string, unknown>): string {
  const blocks = data.blocks as Array<Record<string, unknown>>;
  const rows = blocks.map(
    (blk) => `- **${String(blk.start)}–${String(blk.end)}** — ${String(blk.activity)} _(${String(blk.owner)})_`,
  );
  return [
    `**Schedule (${String(data.event_type)}, ${String(data.start_time)}–${String(data.end_time)}, ${data.duration_hours}h)**`,
    ...rows,
  ].join('\n');
}

function formatChecklistSummary(data: Record<string, unknown>): string {
  const items = data.items as Array<Record<string, unknown>>;
  const rows = items.map(
    (item) => `- **T-${item.due_days_before}d [${String(item.phase)}]:** ${String(item.task)}`,
  );
  return [
    `**Preparation Checklist (${String(data.event_type)}, ${data.days_until_event} days out)**`,
    ...rows,
  ].join('\n');
}

async function runLocalToolsMode(
  bundle: LoadedAgentBundle,
  request: string,
  trace: RuntimeTraceStep[],
): Promise<RuntimeRunResult> {
  const actions = await loadLocalSiteActions();
  const lower = request.toLowerCase();
  const eventType = detectEventType(request);
  const sections: string[] = [];
  let step = trace.length + 1;

  const wantsBudget =
    lower.includes('budget') ||
    lower.includes('cost') ||
    lower.includes('estimate') ||
    lower.includes('price') ||
    lower.includes('spend');
  const wantsSchedule =
    lower.includes('schedule') ||
    lower.includes('agenda') ||
    lower.includes('timeline') ||
    lower.includes('run-of-show') ||
    lower.includes('hour');
  const wantsChecklist =
    lower.includes('checklist') ||
    lower.includes('prepare') ||
    lower.includes('tasks') ||
    lower.includes('plan') ||
    lower.includes('days');

  const runAction = (name: string, args: Record<string, unknown>, formatter: (d: Record<string, unknown>) => string) => {
    const action = actions[name];
    if (!action) {
      trace.push(makeTrace(step++, 'error', `Unknown action: ${name}`, args));
      return;
    }
    trace.push(makeTrace(step++, 'tool_call', `Calling ${name}`, args));
    const envelope = action.handler(args);
    trace.push(makeTrace(step++, 'tool_result', `Result from ${name}`, envelope));
    if (envelope.status === 'succeeded' && envelope.result && envelope.result.ok) {
      sections.push(formatter(envelope.result));
    } else {
      const reason =
        (envelope.result && typeof envelope.result.reason === 'string' && envelope.result.reason) ||
        envelope.reason ||
        'Action did not succeed.';
      sections.push(`Could not run \`${name}\`: ${reason}`);
    }
  };

  if (wantsBudget) {
    const guestMatch = /(\d{1,4})\s*(?:person|people|guests|attendees|participants)?/i.exec(request);
    const guestCount = guestMatch ? Math.min(5000, Math.max(1, Number(guestMatch[1]))) : 50;
    const tier = lower.includes('budget') && !lower.includes('standard') && !lower.includes('premium')
      ? 'standard'
      : lower.includes('premium')
        ? 'premium'
        : lower.includes('low-cost') || lower.includes('cheap')
          ? 'budget'
          : 'standard';
    runAction(
      'calculate_event_budget',
      { event_type: eventType, guest_count: guestCount, tier },
      formatBudgetSummary,
    );
  }

  if (wantsSchedule) {
    const timeMatch = /\b([01]\d|2[0-3]):([0-5]\d)\b/.exec(request);
    const hoursMatch = /(\d{1,2})\s*(?:hour|hours|hr|hrs|h)\b/i.exec(request);
    runAction(
      'generate_event_schedule',
      {
        event_type: eventType,
        start_time: timeMatch ? `${timeMatch[1]}:${timeMatch[2]}` : '09:00',
        duration_hours: hoursMatch ? Math.min(48, Math.max(1, Number(hoursMatch[1]))) : 6,
      },
      formatScheduleSummary,
    );
  }

  if (wantsChecklist || (!wantsBudget && !wantsSchedule)) {
    const daysMatch = /(\d{1,3})\s*(?:day|days)\b/i.exec(request);
    runAction(
      'generate_event_checklist',
      {
        event_type: eventType,
        days_until_event: daysMatch ? Math.min(365, Math.max(1, Number(daysMatch[1]))) : 21,
      },
      formatChecklistSummary,
    );
  }

  const reply = sections.join('\n\n');
  trace.push(makeTrace(step, 'response', 'Grounded local-tools reply ready', { mode: 'local-tools' }));

  return {
    ok: true,
    mode: 'local-tools',
    network: bundle.networkName,
    frontMan: bundle.frontMan,
    reply,
    trace,
  };
}

function buildOpenAiTools(actions: SiteActionsMap) {
  return Object.values(actions).map((action) => ({
    type: 'function',
    function: {
      name: action.name,
      description: action.description,
      parameters: action.parameters,
    },
  }));
}

async function runByokLlmMode(
  bundle: LoadedAgentBundle,
  request: string,
  byok: ByokConfig,
  trace: RuntimeTraceStep[],
): Promise<RuntimeRunResult> {
  const actions = await loadLocalSiteActions();
  const frontEntry: NetworkToolEntry | undefined = bundle.network.tools.find(
    (t) => t.name === bundle.frontMan,
  );
  const maxSteps = Math.min(bundle.network.max_steps ?? DEFAULT_MAX_STEPS, 12);
  const endpoint = `${byok.routerBaseUrl.replace(/\/+$/, '')}/chat/completions`;
  const tools = buildOpenAiTools(actions);

  const messages: Array<Record<string, unknown>> = [
    {
      role: 'system',
      content:
        frontEntry?.instructions ||
        'You are the Event Planning Agent. Use only provided tool outputs.',
    },
    { role: 'user', content: request },
  ];

  let step = trace.length + 1;

  for (let iter = 0; iter < maxSteps; iter += 1) {
    trace.push(
      makeTrace(step++, 'llm_call', `LLM call #${iter + 1} (${byok.modelName})`, {
        router: byok.routerBaseUrl,
        model: byok.modelName,
      }),
    );

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${byok.apiKey}`,
      },
      body: JSON.stringify({
        model: byok.modelName,
        messages,
        tools,
        tool_choice: 'auto',
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const msg = `LLM router returned HTTP ${res.status}${errText ? `: ${errText.slice(0, 200)}` : ''}`;
      trace.push(makeTrace(step, 'error', 'LLM router error', { status: res.status }));
      return {
        ok: false,
        mode: 'byok-llm',
        network: bundle.networkName,
        frontMan: bundle.frontMan,
        reply: '',
        trace,
        error: msg,
      };
    }

    const payload = (await res.json()) as {
      choices?: Array<{
        message?: {
          role?: string;
          content?: string | null;
          tool_calls?: Array<{
            id: string;
            function?: { name: string; arguments?: string };
          }>;
        };
      }>;
    };

    const assistantMsg = payload.choices?.[0]?.message;
    if (!assistantMsg) {
      return {
        ok: false,
        mode: 'byok-llm',
        network: bundle.networkName,
        frontMan: bundle.frontMan,
        reply: '',
        trace,
        error: 'LLM router returned an empty response.',
      };
    }

    messages.push(assistantMsg);

    const toolCalls = assistantMsg.tool_calls;
    if (!toolCalls || toolCalls.length === 0) {
      const reply = String(assistantMsg.content || '').trim();
      trace.push(makeTrace(step, 'response', 'BYOK LLM reply completed', { mode: 'byok-llm' }));
      return {
        ok: true,
        mode: 'byok-llm',
        network: bundle.networkName,
        frontMan: bundle.frontMan,
        reply,
        trace,
      };
    }

    for (const call of toolCalls) {
      const toolName = call.function?.name || '';
      let parsedArgs: Record<string, unknown> = {};
      try {
        parsedArgs = call.function?.arguments ? JSON.parse(call.function.arguments) : {};
      } catch {
        parsedArgs = {};
      }
      trace.push(makeTrace(step++, 'tool_call', `Calling ${toolName}`, parsedArgs));
      const action = actions[toolName];
      const envelope: ActionEnvelope = action
        ? action.handler(parsedArgs)
        : { status: 'failed', reason: `Unknown local action: ${toolName}` };
      trace.push(makeTrace(step++, 'tool_result', `Result from ${toolName}`, envelope));
      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify(envelope),
      });
    }
  }

  return {
    ok: false,
    mode: 'byok-llm',
    network: bundle.networkName,
    frontMan: bundle.frontMan,
    reply: '',
    trace,
    error: `Execution stopped after reaching max_steps (${maxSteps}).`,
  };
}

/**
 * Main entry point for running OpenAgent Atlas's published Event Planning Agent.
 */
export async function runPublishedAgent(
  bundle: LoadedAgentBundle,
  request: string,
  byok?: ByokConfig | null,
): Promise<RuntimeRunResult> {
  const trimmed = request.trim();
  const trace: RuntimeTraceStep[] = [
    makeTrace(1, 'network_loaded', `Loaded ${bundle.networkName} (${bundle.frontMan})`, {
      manifestUrl: bundle.manifestUrl,
      networkUrl: bundle.networkUrl,
      maxSteps: bundle.network.max_steps ?? DEFAULT_MAX_STEPS,
    }),
  ];

  if (!trimmed) {
    trace.push(makeTrace(2, 'error', 'Invalid request', { reason: 'Request text is empty.' }));
    return {
      ok: false,
      mode: byok?.apiKey ? 'byok-llm' : 'local-tools',
      network: bundle.networkName,
      frontMan: bundle.frontMan,
      reply: '',
      trace,
      error: 'Please enter an event-planning request before running the agent.',
    };
  }

  if (bundle.validationErrors.length > 0) {
    trace.push(
      makeTrace(2, 'error', 'Network failed validation', { errors: bundle.validationErrors }),
    );
    return {
      ok: false,
      mode: byok?.apiKey ? 'byok-llm' : 'local-tools',
      network: bundle.networkName,
      frontMan: bundle.frontMan,
      reply: '',
      trace,
      error: bundle.validationErrors.join(' '),
    };
  }

  try {
    if (byok && byok.apiKey.trim() && byok.routerBaseUrl.trim() && byok.modelName.trim()) {
      return await runByokLlmMode(bundle, trimmed, byok, trace);
    }
    return await runLocalToolsMode(bundle, trimmed, trace);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected runtime error.';
    trace.push(makeTrace(trace.length + 1, 'error', 'Runtime error', { message }));
    return {
      ok: false,
      mode: byok?.apiKey ? 'byok-llm' : 'local-tools',
      network: bundle.networkName,
      frontMan: bundle.frontMan,
      reply: '',
      trace,
      error: message,
    };
  }
}
