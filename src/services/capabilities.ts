/**
 * OpenAgent Atlas — Capability Extraction, Search & Filtering Service
 *
 * Extracts ONLY genuinely advertised capabilities from official MVP Profile 0.3
 * `agent-manifest.json` and `*.network.json` artifacts. Never invents
 * descriptions, parameters, or output schemas.
 */

import type {
  AgentManifest,
  AgentNetworkDefinition,
  CapabilityParameterSummary,
  DiscoveredAgentRecord,
  ExtractedCapability,
  ManifestNetworkEntry,
} from '../types/wwaw';

const NO_DESCRIPTION = 'No description advertised in published definition.';
const NO_OUTPUT_SCHEMA = 'No formal output schema advertised in published definition.';

function parseInputSchema(rawSchema: unknown): {
  parameters: CapabilityParameterSummary[];
  required: string[];
  schema?: Record<string, unknown>;
} {
  if (!rawSchema || typeof rawSchema !== 'object' || Array.isArray(rawSchema)) {
    return { parameters: [], required: [] };
  }

  const schema = rawSchema as Record<string, unknown>;
  const required = Array.isArray(schema.required)
    ? schema.required.filter((item): item is string => typeof item === 'string')
    : [];
  const requiredSet = new Set(required);

  const rawProps = schema.properties;
  if (!rawProps || typeof rawProps !== 'object' || Array.isArray(rawProps)) {
    return { parameters: [], required, schema };
  }

  const parameters: CapabilityParameterSummary[] = [];
  for (const [propName, propValue] of Object.entries(rawProps)) {
    if (!propValue || typeof propValue !== 'object' || Array.isArray(propValue)) {
      continue;
    }
    const prop = propValue as Record<string, unknown>;
    const type = typeof prop.type === 'string' ? prop.type : 'any';
    const description = typeof prop.description === 'string' ? prop.description : undefined;
    const enumValues = Array.isArray(prop.enum)
      ? prop.enum.map((v) => String(v))
      : undefined;
    const minimum = typeof prop.minimum === 'number' ? prop.minimum : undefined;
    const maximum = typeof prop.maximum === 'number' ? prop.maximum : undefined;

    parameters.push({
      name: propName,
      type,
      required: requiredSet.has(propName),
      description,
      enumValues,
      minimum,
      maximum,
    });
  }

  return { parameters, required, schema };
}

function extractOutputInfo(tool: Record<string, unknown>): string {
  const outputSchema = tool.output_schema ?? tool.returns;
  if (outputSchema && typeof outputSchema === 'object') {
    const keys = Object.keys(outputSchema as Record<string, unknown>);
    if (keys.length > 0) {
      return `Advertises structured output metadata (${keys.join(', ')}).`;
    }
  }
  return NO_OUTPUT_SCHEMA;
}

/**
 * Extracts structured, spec-grounded capability entries from a manifest,
 * selected network entry, and resolved network JSON.
 */
export function extractCapabilityDetails(
  manifest: AgentManifest | null | undefined,
  networkEntry: ManifestNetworkEntry | null | undefined,
  network: AgentNetworkDefinition | null | undefined,
): ExtractedCapability[] {
  const capabilities: ExtractedCapability[] = [];
  const seenIds = new Set<string>();

  const pushUnique = (cap: ExtractedCapability) => {
    if (seenIds.has(cap.id)) return;
    seenIds.add(cap.id);
    capabilities.push(cap);
  };

  const frontMan = networkEntry?.front_man ?? '';
  const networkName = networkEntry?.name ?? '';
  const declaredActionTools = new Set<string>(
    Array.isArray(manifest?.actions?.agentTools) ? manifest.actions.agentTools : [],
  );
  const actionModule =
    typeof manifest?.actions?.module === 'string' ? manifest.actions.module : undefined;

  if (network && Array.isArray(network.tools)) {
    for (const tool of network.tools) {
      if (!tool || typeof tool !== 'object' || typeof tool.name !== 'string' || !tool.name.trim()) {
        continue;
      }

      const rawTool = tool as unknown as Record<string, unknown>;
      const toolName = tool.name.trim();
      const { parameters, required, schema } = parseInputSchema(tool.function?.parameters);
      const description =
        typeof tool.function?.description === 'string' && tool.function.description.trim()
          ? tool.function.description.trim()
          : NO_DESCRIPTION;

      if (typeof tool.toolbox === 'string' && tool.toolbox.trim()) {
        const metadata: Record<string, string | number | boolean> = {
          toolbox: tool.toolbox.trim(),
        };
        if (declaredActionTools.has(toolName)) {
          metadata.declared_in_manifest = true;
        }
        if (actionModule) {
          metadata.module = actionModule;
        }

        pushUnique({
          id: `site_action::${toolName}`,
          name: toolName,
          kind: 'site_action',
          category: 'Local Site Action',
          description,
          operations: [tool.toolbox.trim()],
          inputParameters: parameters,
          requiredInputs: required,
          inputSchema: schema,
          outputInfo: extractOutputInfo(rawTool),
          interfaceType: 'Local Site Action (toolbox)',
          endpoint: actionModule,
          metadata,
        });
      } else if (tool.instructions || tool.function || toolName === frontMan) {
        const isFrontMan = toolName === frontMan;
        const operations = Array.isArray(tool.tools)
          ? tool.tools
              .map((ref) => {
                if (typeof ref === 'string') return ref;
                if (ref && typeof ref === 'object' && typeof ref.url === 'string') {
                  return Array.isArray(ref.tools) && ref.tools.length > 0
                    ? `${ref.url} (${ref.tools.join(', ')})`
                    : ref.url;
                }
                return null;
              })
              .filter((v): v is string => Boolean(v))
          : [];

        const metadata: Record<string, string | number | boolean> = {};
        if (networkName) metadata.network = networkName;
        if (isFrontMan) metadata.entry_point = true;
        if (typeof network.max_steps === 'number') metadata.max_steps = network.max_steps;
        if (typeof network.llm_config?.model_name === 'string') {
          metadata.model_hint = network.llm_config.model_name;
        }

        pushUnique({
          id: `agent::${toolName}`,
          name: toolName,
          kind: 'agent',
          category: isFrontMan ? 'Front Agent' : 'Internal Agent',
          description,
          isFrontMan,
          operations,
          inputParameters: parameters,
          requiredInputs: required,
          inputSchema: schema,
          outputInfo: extractOutputInfo(rawTool),
          interfaceType: 'Neuro SAN Agent (JSON)',
          metadata,
        });
      }

      // Extract advertised external peer URLs and MCP servers from agent.tools
      if (Array.isArray(tool.tools)) {
        for (const ref of tool.tools) {
          if (typeof ref === 'string' && /^https?:\/\//i.test(ref)) {
            pushUnique({
              id: `peer_network::${ref}`,
              name: ref.split('/').filter(Boolean).pop() || ref,
              kind: 'peer_network',
              category: 'Peer Network',
              description: `External peer agent-network URL referenced by "${toolName}". Requires visitor consent before contact.`,
              operations: ['delegate'],
              inputParameters: [],
              requiredInputs: [],
              outputInfo: NO_OUTPUT_SCHEMA,
              interfaceType: 'Cross-Origin Peer Network',
              endpoint: ref,
              metadata: {
                referenced_by: toolName,
                consent_required: true,
              },
            });
          } else if (ref && typeof ref === 'object' && 'url' in ref && typeof ref.url === 'string') {
            const mcpTools = Array.isArray(ref.tools)
              ? ref.tools.filter((t): t is string => typeof t === 'string')
              : [];
            pushUnique({
              id: `mcp_tool::${ref.url}`,
              name: ref.url,
              kind: 'mcp_tool',
              category: 'MCP Tool',
              description:
                mcpTools.length > 0
                  ? `MCP server referenced by "${toolName}" exposing allowed tool(s): ${mcpTools.join(', ')}.`
                  : `MCP server referenced by "${toolName}".`,
              operations: mcpTools.length > 0 ? mcpTools : ['discover'],
              inputParameters: [],
              requiredInputs: [],
              outputInfo: NO_OUTPUT_SCHEMA,
              interfaceType: 'MCP Server',
              endpoint: ref.url,
              metadata: {
                referenced_by: toolName,
                restricted_tool_count: mcpTools.length,
              },
            });
          }
        }
      }
    }
  }

  // Include manifest-declared actions that did not have a matching toolbox entry in network.tools
  for (const actionName of declaredActionTools) {
    if (typeof actionName !== 'string' || !actionName.trim()) continue;
    const cleanName = actionName.trim();
    pushUnique({
      id: `site_action::${cleanName}`,
      name: cleanName,
      kind: 'site_action',
      category: 'Local Site Action',
      description: NO_DESCRIPTION,
      operations: [cleanName],
      inputParameters: [],
      requiredInputs: [],
      outputInfo: NO_OUTPUT_SCHEMA,
      interfaceType: 'Local Site Action (manifest)',
      endpoint: actionModule,
      metadata: {
        declared_in_manifest: true,
        ...(actionModule ? { module: actionModule } : {}),
      },
    });
  }

  return capabilities;
}

/**
 * Returns genuinely extracted capabilities for a registry record.
 * Falls back to extracting from rawManifest + rawNetwork if older localStorage
 * entries were persisted before `capabilities.detailed` existed.
 */
export function getAgentCapabilityList(record: DiscoveredAgentRecord): ExtractedCapability[] {
  if (Array.isArray(record.capabilities.detailed) && record.capabilities.detailed.length > 0) {
    return record.capabilities.detailed;
  }

  if (record.rawManifest || record.rawNetwork) {
    const entry = record.rawManifest?.networks?.find((n) => n.name === record.networkName) ?? {
      name: record.networkName,
      front_man: record.frontMan,
      hocon: record.networkUrl,
    };
    return extractCapabilityDetails(record.rawManifest, entry, record.rawNetwork);
  }

  // If the agent was discovered in an earlier session without rawNetwork, synthesize
  // minimal honest entries strictly from already-stored string lists (no invented schemas).
  const minimal: ExtractedCapability[] = [];
  for (const agentName of record.capabilities.internalAgents) {
    const isFront = agentName === record.frontMan;
    minimal.push({
      id: `agent::${agentName}`,
      name: agentName,
      kind: 'agent',
      category: isFront ? 'Front Agent' : 'Internal Agent',
      description: NO_DESCRIPTION,
      isFrontMan: isFront,
      operations: [],
      inputParameters: [],
      requiredInputs: [],
      outputInfo: NO_OUTPUT_SCHEMA,
      interfaceType: 'Neuro SAN Agent (JSON)',
      metadata: { network: record.networkName },
    });
  }
  for (const toolName of record.capabilities.localActions) {
    minimal.push({
      id: `site_action::${toolName}`,
      name: toolName,
      kind: 'site_action',
      category: 'Local Site Action',
      description: NO_DESCRIPTION,
      operations: [toolName],
      inputParameters: [],
      requiredInputs: [],
      outputInfo: NO_OUTPUT_SCHEMA,
      interfaceType: 'Local Site Action (manifest)',
      metadata: {},
    });
  }
  for (const mcpUrl of record.capabilities.mcpTools) {
    minimal.push({
      id: `mcp_tool::${mcpUrl}`,
      name: mcpUrl,
      kind: 'mcp_tool',
      category: 'MCP Tool',
      description: NO_DESCRIPTION,
      operations: ['discover'],
      inputParameters: [],
      requiredInputs: [],
      outputInfo: NO_OUTPUT_SCHEMA,
      interfaceType: 'MCP Server',
      endpoint: mcpUrl,
      metadata: {},
    });
  }
  for (const peerUrl of record.capabilities.externalPeers) {
    minimal.push({
      id: `peer_network::${peerUrl}`,
      name: peerUrl.split('/').filter(Boolean).pop() || peerUrl,
      kind: 'peer_network',
      category: 'Peer Network',
      description: NO_DESCRIPTION,
      operations: ['delegate'],
      inputParameters: [],
      requiredInputs: [],
      outputInfo: NO_OUTPUT_SCHEMA,
      interfaceType: 'Cross-Origin Peer Network',
      endpoint: peerUrl,
      metadata: { consent_required: true },
    });
  }
  return minimal;
}

/**
 * Collects unique capability categories genuinely present in registry records.
 */
export function getAvailableCapabilityCategories(agents: DiscoveredAgentRecord[]): string[] {
  const categories = new Set<string>();
  for (const agent of agents) {
    const caps = getAgentCapabilityList(agent);
    for (const cap of caps) {
      categories.add(cap.category);
    }
  }
  return Array.from(categories).sort((a, b) => a.localeCompare(b));
}

export interface AgentFilterOptions {
  query?: string;
  category?: string;
  tag?: string;
  sortOrder?: 'name-asc' | 'name-desc';
}

/**
 * Searches agents by name/description/advertised capabilities, filters by
 * capability category or tag metadata, and sorts alphabetically.
 */
export function filterAndSortAgents(
  agents: DiscoveredAgentRecord[],
  options: AgentFilterOptions = {},
): DiscoveredAgentRecord[] {
  const query = (options.query ?? '').trim().toLowerCase();
  const category = (options.category ?? 'all').trim();
  const tag = (options.tag ?? 'all').trim();
  const sortOrder = options.sortOrder ?? 'name-asc';

  const filtered = agents.filter((agent) => {
    const caps = getAgentCapabilityList(agent);

    if (category && category !== 'all') {
      const hasCategory = caps.some((c) => c.category === category);
      if (!hasCategory) return false;
    }

    if (tag && tag !== 'all') {
      if (!agent.capabilities.tags.includes(tag)) return false;
    }

    if (!query) return true;

    const matchesIdentity =
      agent.name.toLowerCase().includes(query) ||
      agent.networkName.toLowerCase().includes(query) ||
      agent.frontMan.toLowerCase().includes(query) ||
      agent.description.toLowerCase().includes(query) ||
      agent.capabilities.tags.some((t) => t.toLowerCase().includes(query));

    if (matchesIdentity) return true;

    return caps.some(
      (cap) =>
        cap.name.toLowerCase().includes(query) ||
        cap.description.toLowerCase().includes(query) ||
        cap.category.toLowerCase().includes(query) ||
        cap.interfaceType.toLowerCase().includes(query) ||
        cap.operations.some((op) => op.toLowerCase().includes(query)),
    );
  });

  return filtered.sort((a, b) => {
    const cmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    return sortOrder === 'name-desc' ? -cmp : cmp;
  });
}

/**
 * Collects unique metadata tags published by agents in the registry.
 */
export function getAvailableAgentTags(agents: DiscoveredAgentRecord[]): string[] {
  const tags = new Set<string>();
  for (const agent of agents) {
    for (const tag of agent.capabilities.tags) {
      if (tag && typeof tag === 'string') tags.add(tag);
    }
  }
  return Array.from(tags).sort((a, b) => a.localeCompare(b));
}
