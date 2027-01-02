/**
 * OpenAgent Atlas — Agent Discovery Engine (MVP Profile 0.3 §3.2)
 *
 * Discovers independently published agentic sites directly from the browser
 * over standard HTTPS + CORS using agent-manifest.json, *.network.json, and
 * optional links.json.
 *
 * Security invariants:
 * - Untrusted descriptions are parsed strictly as data, never executed.
 * - Discovery never marks an agent as verified (verificationStatus: 'unverified').
 * - All network requests use bounded AbortController timeouts.
 */

import type {
  AgentCapabilities,
  AgentManifest,
  AgentNetworkDefinition,
  DiscoveredAgentRecord,
  DiscoveryErrorCode,
  DiscoveryResult,
  NormalizedDiscoveryTarget,
} from '../types/wwaw';
import { validateNetworkDefinition } from './wwawRuntime.ts';
import { extractCapabilityDetails } from './capabilities.ts';

const DEFAULT_TIMEOUT_MS = 8000;

function isLoopbackHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

function makeError(code: DiscoveryErrorCode, message: string, detail?: string): DiscoveryResult {
  return { ok: false, error: { code, message, detail } };
}

/**
 * Normalizes a site URL, agent-manifest.json URL, peer-network URL, or
 * direct *.network.json URL according to MVP Profile 0.3 §3.2.
 */
export function normalizeDiscoveryUrl(
  rawInput: string,
  originFallback?: string,
): { ok: true; target: NormalizedDiscoveryTarget } | { ok: false; error: { code: DiscoveryErrorCode; message: string } } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: { code: 'INVALID_URL', message: 'Please enter an agent site or manifest URL.' },
    };
  }

  let parsed: URL;
  try {
    if (trimmed.startsWith('/') && originFallback) {
      parsed = new URL(trimmed, originFallback);
    } else {
      parsed = new URL(trimmed);
    }
  } catch {
    return {
      ok: false,
      error: {
        code: 'INVALID_URL',
        message: 'URL is not valid. Enter a full HTTPS URL (e.g., https://example.com/agent-manifest.json).',
      },
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      ok: false,
      error: {
        code: 'INVALID_URL',
        message: `Unsupported URL protocol "${parsed.protocol}". Only HTTPS (or local HTTP) is allowed.`,
      },
    };
  }

  if (parsed.protocol === 'http:' && !isLoopbackHost(parsed.hostname)) {
    return {
      ok: false,
      error: {
        code: 'INSECURE_PROTOCOL',
        message: 'Production agent discovery requires HTTPS. Plain HTTP is only allowed for localhost/127.0.0.1.',
      },
    };
  }

  parsed.hash = '';
  parsed.search = '';

  const pathname = parsed.pathname.replace(/\/+$/, '');
  const segments = pathname.split('/').filter(Boolean);
  const last = segments[segments.length - 1] || '';

  let siteBasePath = pathname;
  let requestedNetworkName: string | null = null;
  let directNetworkUrl: string | null = null;

  if (last === 'agent-manifest.json') {
    segments.pop();
    siteBasePath = segments.length > 0 ? `/${segments.join('/')}` : '';
  } else if (last.endsWith('.network.json')) {
    directNetworkUrl = parsed.toString();
    segments.pop();
    siteBasePath = segments.length > 0 ? `/${segments.join('/')}` : '';
  } else if (last && !last.includes('.')) {
    // Per MVP Profile 0.3 §3.2: final path component MAY be a published network name
    // (e.g., https://peer.example/agents/transit -> site base /agents, network "transit").
    requestedNetworkName = last;
    segments.pop();
    siteBasePath = segments.length > 0 ? `/${segments.join('/')}` : '';
  }

  const siteBaseUrl = `${parsed.origin}${siteBasePath}`.replace(/\/+$/, '');
  const manifestUrl = `${siteBaseUrl}/agent-manifest.json`;

  return {
    ok: true,
    target: {
      inputUrl: trimmed,
      siteBaseUrl,
      manifestUrl,
      requestedNetworkName,
      directNetworkUrl,
    },
  };
}

async function fetchJsonWithTimeout(
  url: string,
  timeoutMs: number,
  fetchImpl: typeof fetch,
): Promise<
  | { ok: true; data: unknown; elapsedMs: number }
  | { ok: false; code: DiscoveryErrorCode; message: string; detail?: string }
> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = Date.now();

  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const elapsedMs = Date.now() - start;

    if (!res.ok) {
      return {
        ok: false,
        code: 'HTTP_ERROR',
        message: `Endpoint returned HTTP ${res.status} for ${url}.`,
        detail: res.statusText || undefined,
      };
    }

    const text = await res.text();
    try {
      const data = JSON.parse(text) as unknown;
      return { ok: true, data, elapsedMs };
    } catch (err) {
      return {
        ok: false,
        code: 'INVALID_JSON',
        message: `Response from ${url} is not valid JSON.`,
        detail: err instanceof Error ? err.message : undefined,
      };
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        ok: false,
        code: 'TIMEOUT',
        message: `Request to ${url} timed out after ${timeoutMs}ms.`,
      };
    }
    return {
      ok: false,
      code: 'NETWORK_OR_CORS_ERROR',
      message: `Could not reach ${url}. The site may be offline or missing Access-Control-Allow-Origin headers.`,
      detail: err instanceof Error ? err.message : undefined,
    };
  } finally {
    clearTimeout(timer);
  }
}

function extractCapabilities(
  manifest: AgentManifest,
  networkEntry: AgentManifest['networks'][number],
  network: AgentNetworkDefinition,
): AgentCapabilities {
  const internalAgents: string[] = [];
  const localActions = new Set<string>(manifest.actions?.agentTools ?? []);
  const mcpTools = new Set<string>();
  const externalPeers = new Set<string>();

  if (Array.isArray(network.tools)) {
    for (const tool of network.tools) {
      if (!tool || typeof tool !== 'object') continue;
      if (tool.toolbox) {
        localActions.add(tool.name);
      } else if (tool.name && (tool.instructions || tool.function)) {
        internalAgents.push(tool.name);
      }

      if (Array.isArray(tool.tools)) {
        for (const ref of tool.tools) {
          if (typeof ref === 'string' && /^https?:\/\//i.test(ref)) {
            externalPeers.add(ref);
          } else if (ref && typeof ref === 'object' && 'url' in ref && typeof ref.url === 'string') {
            mcpTools.add(ref.url);
          }
        }
      }
    }
  }

  return {
    internalAgents,
    localActions: Array.from(localActions),
    mcpTools: Array.from(mcpTools),
    externalPeers: Array.from(externalPeers),
    sampleQueries: Array.isArray(networkEntry.sample_queries)
      ? networkEntry.sample_queries
      : Array.isArray(network.metadata?.sample_queries)
        ? network.metadata.sample_queries
        : [],
    tags: Array.isArray(networkEntry.tags) ? networkEntry.tags : [],
    detailed: extractCapabilityDetails(manifest, networkEntry, network),
  };
}

export interface DiscoverAgentOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  originFallback?: string;
}

/**
 * Discovers and parses an independently published WWAW agent site.
 * Always returns verificationStatus: 'unverified'.
 */
export async function discoverAgent(
  rawInput: string,
  options: DiscoverAgentOptions = {},
): Promise<DiscoveryResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const originFallback =
    options.originFallback ?? (typeof window !== 'undefined' ? window.location.origin : undefined);

  const normalized = normalizeDiscoveryUrl(rawInput, originFallback);
  if (!normalized.ok) {
    return makeError(normalized.error.code, normalized.error.message);
  }

  const { siteBaseUrl, manifestUrl, requestedNetworkName, directNetworkUrl } = normalized.target;

  // 1. Fetch agent-manifest.json
  const manifestRes = await fetchJsonWithTimeout(manifestUrl, timeoutMs, fetchImpl);
  if (!manifestRes.ok) {
    return makeError(manifestRes.code, manifestRes.message, manifestRes.detail);
  }

  const manifest = manifestRes.data as AgentManifest;
  if (!manifest || typeof manifest !== 'object' || !Array.isArray(manifest.networks) || manifest.networks.length === 0) {
    return makeError(
      'MALFORMED_MANIFEST',
      `agent-manifest.json at ${manifestUrl} is missing a non-empty "networks" array.`,
    );
  }

  // 2. Select exact requested network (or default to first when browsing site root)
  let networkEntry = manifest.networks[0];
  if (requestedNetworkName) {
    const exactMatch = manifest.networks.find((n) => n.name === requestedNetworkName);
    if (exactMatch) {
      networkEntry = exactMatch;
    } else {
      // Fallback check: maybe the user pasted a site subpath whose root has agent-manifest.json
      const altBase = `${siteBaseUrl}/${requestedNetworkName}`;
      const altManifestUrl = `${altBase}/agent-manifest.json`;
      const altRes = await fetchJsonWithTimeout(altManifestUrl, timeoutMs, fetchImpl);
      if (altRes.ok && altRes.data && typeof altRes.data === 'object') {
        return discoverAgent(altManifestUrl, options);
      }
      return makeError(
        'NETWORK_NOT_FOUND',
        `Network "${requestedNetworkName}" was not found in ${manifestUrl}.`,
      );
    }
  }

  if (
    !networkEntry ||
    typeof networkEntry.name !== 'string' ||
    typeof networkEntry.front_man !== 'string' ||
    typeof networkEntry.hocon !== 'string'
  ) {
    return makeError(
      'MALFORMED_MANIFEST',
      'Selected network entry must include string fields: "name", "front_man", and "hocon".',
    );
  }

  // 3. Resolve & fetch *.network.json definition
  const networkUrl = directNetworkUrl ?? new URL(networkEntry.hocon, `${siteBaseUrl}/`).toString();
  const networkRes = await fetchJsonWithTimeout(networkUrl, timeoutMs, fetchImpl);
  if (!networkRes.ok) {
    return makeError(networkRes.code, networkRes.message, networkRes.detail);
  }

  const network = networkRes.data as AgentNetworkDefinition;
  if (!network || typeof network !== 'object') {
    return makeError('MALFORMED_NETWORK', `Network definition at ${networkUrl} must be a JSON object.`);
  }

  // Validate structural issues (recorded separately without marking verified)
  const networkIssues = validateNetworkDefinition(network, networkEntry.front_man);

  // 4. Optional links.json fetch (non-fatal)
  let linksUrl: string | null = null;
  const candidateLinksUrl = `${siteBaseUrl}/links.json`;
  const linksRes = await fetchJsonWithTimeout(candidateLinksUrl, Math.min(timeoutMs, 4000), fetchImpl);
  if (linksRes.ok) {
    linksUrl = candidateLinksUrl;
  }

  const id = `${siteBaseUrl}::${networkEntry.name}`;
  const capabilities = extractCapabilities(manifest, networkEntry, network);

  const record: DiscoveredAgentRecord = {
    id,
    name: manifest.brand?.trim() || networkEntry.name,
    networkName: networkEntry.name,
    frontMan: networkEntry.front_man,
    description:
      networkEntry.description ||
      network.metadata?.description ||
      'No description published in manifest or network metadata.',
    manifestUrl,
    networkUrl,
    source: 'user',
    discoveryStatus: 'discovered',
    discoveredAt: new Date().toISOString(),
    capabilities,
    interfaceInfo: {
      siteBaseUrl,
      manifestUrl,
      networkUrl,
      linksUrl,
      deploymentMode: manifest.deployment?.mode ?? null,
      routerBaseUrl: manifest.llm_router?.base_url ?? null,
      peerPolicyMode: manifest.peer_policy?.mode ?? null,
      allowedPeers: Array.isArray(manifest.allowed_peers) ? manifest.allowed_peers : [],
      agentMcpAvailable: Boolean(manifest.agent_mcp?.available),
      responseTimeMs: manifestRes.elapsedMs + networkRes.elapsedMs,
    },
    networkIssues,
    rawManifest: manifest,
    rawNetwork: network,
    verificationStatus: 'unverified',
  };

  return { ok: true, record };
}
