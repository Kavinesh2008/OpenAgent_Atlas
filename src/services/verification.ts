/**
 * OpenAgent Atlas — Agent Verification System (MVP Profile 0.3)
 *
 * Performs technical conformance verification of independently published
 * agentic sites directly in the browser:
 *   1. URL & SSRF safety guard
 *   2. Manifest & resolved network schema validation
 *   3. Endpoint reachability, timeout, status & CORS header checks
 *   4. Interface compatibility checks (manifest vs network vs peer policy)
 *   5. Safe, non-destructive read-only capability tests (same-origin only)
 *
 * IMPORTANT: Technical validation is strictly distinct from cryptographic
 * identity verification or publisher trust.
 */

import type {
  ActionEnvelope,
  AgentManifest,
  AgentNetworkDefinition,
  CapabilityTestResult,
  EndpointHealthResult,
  VerificationCheckResult,
  VerificationDimensionKey,
  VerificationDimensionSummary,
  VerificationLabel,
  VerificationReport,
} from '../types/wwaw';
import { normalizeDiscoveryUrl } from './discovery.ts';

const DEFAULT_TIMEOUT_MS = 8000;

export const SCORING_FORMULA =
  'Dimension score = round((passed / (passed + warnings + failed)) * 100), excluding untested items. Overall score = average of scored dimensions. Technical score never implies cryptographic identity or trust.';

export const IDENTITY_NOTICE =
  'Technical validation checks published JSON conformance, endpoint reachability, and safe read-only interfaces. It does NOT cryptographically verify publisher identity or certify that remote agent instructions are safe.';

const BLOCKED_METADATA_HOSTS = new Set([
  '169.254.169.254',
  'metadata.google.internal',
  'metadata.goog',
  '100.100.100.200',
  'fd00:ec2::254',
]);

function isLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
}

function isPrivateIpv4(hostname: string): boolean {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hostname);
  if (!match) return false;
  const [a, b] = [Number(match[1]), Number(match[2])];
  if (a === 10) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 127) return true;
  return false;
}

export interface SafeUrlOptions {
  allowLoopback?: boolean;
  originFallback?: string;
}

/**
 * Validates target URLs against unsafe protocols, cloud metadata endpoints,
 * private network ranges, and non-loopback HTTP (SSRF protection).
 */
export function validateSafeVerificationUrl(
  rawUrl: string,
  options: SafeUrlOptions = {},
): { ok: true; url: URL } | { ok: false; blockedBySsrf: boolean; message: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      ok: false,
      blockedBySsrf: false,
      message: 'Please provide an agent site or agent-manifest.json URL.',
    };
  }

  let parsed: URL;
  try {
    if (trimmed.startsWith('/') && options.originFallback) {
      parsed = new URL(trimmed, options.originFallback);
    } else {
      parsed = new URL(trimmed);
    }
  } catch {
    return {
      ok: false,
      blockedBySsrf: false,
      message: 'Invalid URL syntax. Provide a complete HTTPS URL.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      ok: false,
      blockedBySsrf: true,
      message: `Blocked unsupported protocol "${parsed.protocol}". Only HTTPS (or local dev HTTP) is allowed.`,
    };
  }

  const host = parsed.hostname.toLowerCase();

  if (BLOCKED_METADATA_HOSTS.has(host)) {
    return {
      ok: false,
      blockedBySsrf: true,
      message: `Blocked cloud metadata host "${host}" (SSRF protection).`,
    };
  }

  const loopback = isLoopbackHost(host);
  if (loopback && !options.allowLoopback) {
    return {
      ok: false,
      blockedBySsrf: true,
      message: `Blocked loopback host "${host}" (SSRF protection).`,
    };
  }

  if (!loopback && isPrivateIpv4(host)) {
    return {
      ok: false,
      blockedBySsrf: true,
      message: `Blocked private network address "${host}" (SSRF protection).`,
    };
  }

  if (parsed.protocol === 'http:' && !loopback) {
    return {
      ok: false,
      blockedBySsrf: true,
      message: 'Blocked insecure HTTP URL. Production verification requires HTTPS.',
    };
  }

  return { ok: true, url: parsed };
}

function makeCheck(
  id: string,
  category: VerificationDimensionKey,
  field: string,
  status: VerificationCheckResult['status'],
  severity: VerificationCheckResult['severity'],
  message: string,
  suggestion?: string,
): VerificationCheckResult {
  return { id, category, field, status, severity, message, suggestion };
}

/**
 * Validates `agent-manifest.json` against MVP Profile 0.3 requirements.
 */
export function validateManifestSchema(
  manifest: unknown,
  requestedNetworkName?: string | null,
): {
  checks: VerificationCheckResult[];
  selectedNetwork: AgentManifest['networks'][number] | null;
} {
  const checks: VerificationCheckResult[] = [];

  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    checks.push(
      makeCheck(
        'manifest-object',
        'description',
        'agent-manifest.json',
        'fail',
        'error',
        'Manifest root must be a JSON object.',
        'Serve a valid JSON object matching the MVP Profile 0.3 agent-manifest.json structure.',
      ),
    );
    return { checks, selectedNetwork: null };
  }

  const m = manifest as Record<string, unknown>;

  // networks array (REQUIRED)
  if (!Array.isArray(m.networks) || m.networks.length === 0) {
    checks.push(
      makeCheck(
        'manifest-networks',
        'description',
        'networks',
        'fail',
        'error',
        'Manifest is missing a non-empty "networks" array.',
        'Add at least one entry in "networks" with string fields "name", "front_man", and "hocon".',
      ),
    );
    return { checks, selectedNetwork: null };
  }

  checks.push(
    makeCheck(
      'manifest-networks',
      'description',
      'networks',
      'pass',
      'info',
      `Declares ${m.networks.length} published agent network(s).`,
    ),
  );

  const seenNames = new Set<string>();
  const validEntries: AgentManifest['networks'] = [];

  m.networks.forEach((rawEntry, idx) => {
    const prefix = `networks[${idx}]`;
    if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) {
      checks.push(
        makeCheck(
          `manifest-net-${idx}`,
          'description',
          prefix,
          'fail',
          'error',
          `${prefix} must be a JSON object.`,
        ),
      );
      return;
    }

    const entry = rawEntry as Record<string, unknown>;
    const hasName = typeof entry.name === 'string' && entry.name.trim().length > 0;
    const hasFrontMan = typeof entry.front_man === 'string' && entry.front_man.trim().length > 0;
    const hasHocon = typeof entry.hocon === 'string' && entry.hocon.trim().length > 0;

    if (!hasName) {
      checks.push(
        makeCheck(
          `manifest-net-${idx}-name`,
          'description',
          `${prefix}.name`,
          'fail',
          'error',
          `${prefix}.name must be a non-empty string.`,
          'Provide a stable identifier such as "event_planner".',
        ),
      );
    } else if (seenNames.has(String(entry.name))) {
      checks.push(
        makeCheck(
          `manifest-net-${idx}-dup`,
          'description',
          `${prefix}.name`,
          'fail',
          'error',
          `Duplicate network name "${String(entry.name)}" in manifest.`,
        ),
      );
    } else {
      seenNames.add(String(entry.name));
    }

    if (!hasFrontMan) {
      checks.push(
        makeCheck(
          `manifest-net-${idx}-front`,
          'description',
          `${prefix}.front_man`,
          'fail',
          'error',
          `${prefix}.front_man must be a non-empty string.`,
          'Specify the public entry-point agent name defined in the network JSON.',
        ),
      );
    }

    if (!hasHocon) {
      checks.push(
        makeCheck(
          `manifest-net-${idx}-hocon`,
          'description',
          `${prefix}.hocon`,
          'fail',
          'error',
          `${prefix}.hocon must be a non-empty string path or URL.`,
          'Point to the resolved JSON network definition, e.g., "./my_network.network.json".',
        ),
      );
    }

    if (hasName && hasFrontMan && hasHocon) {
      validEntries.push(entry as unknown as AgentManifest['networks'][number]);
    }
  });

  // Identity / brand metadata
  if (typeof m.brand === 'string' && m.brand.trim()) {
    checks.push(
      makeCheck(
        'manifest-brand',
        'description',
        'brand',
        'pass',
        'info',
        `Site brand identity declared: "${m.brand.trim()}".`,
      ),
    );
  } else {
    checks.push(
      makeCheck(
        'manifest-brand',
        'description',
        'brand',
        'warn',
        'warning',
        'Optional "brand" field is missing or not a string.',
        'Add a human-readable "brand" string to identify your agent site.',
      ),
    );
  }

  // llm_router check
  if (m.llm_router !== undefined) {
    if (
      m.llm_router &&
      typeof m.llm_router === 'object' &&
      typeof (m.llm_router as Record<string, unknown>).base_url === 'string'
    ) {
      const baseUrl = String((m.llm_router as Record<string, unknown>).base_url);
      if (/^https:\/\//i.test(baseUrl) || /^http:\/\/(localhost|127\.0\.0\.1)/i.test(baseUrl)) {
        checks.push(
          makeCheck(
            'manifest-llm-router',
            'description',
            'llm_router.base_url',
            'pass',
            'info',
            `Router hint URL is valid: ${baseUrl}.`,
          ),
        );
      } else {
        checks.push(
          makeCheck(
            'manifest-llm-router',
            'description',
            'llm_router.base_url',
            'warn',
            'warning',
            `Router hint "${baseUrl}" does not use HTTPS.`,
            'Use an HTTPS OpenAI-compatible router URL such as https://api.otari.ai/api/v1.',
          ),
        );
      }
    } else {
      checks.push(
        makeCheck(
          'manifest-llm-router',
          'description',
          'llm_router',
          'fail',
          'error',
          '"llm_router" must be an object with a string "base_url".',
        ),
      );
    }
  } else {
    checks.push(
      makeCheck(
        'manifest-llm-router',
        'description',
        'llm_router',
        'warn',
        'warning',
        'No default "llm_router" hint declared in manifest.',
      ),
    );
  }

  // peer_policy check
  if (m.peer_policy !== undefined) {
    const pp = m.peer_policy as Record<string, unknown>;
    if (!pp || typeof pp !== 'object' || typeof pp.mode !== 'string') {
      checks.push(
        makeCheck(
          'manifest-peer-policy',
          'description',
          'peer_policy.mode',
          'fail',
          'error',
          '"peer_policy" must be an object with a string "mode".',
        ),
      );
    } else {
      checks.push(
        makeCheck(
          'manifest-peer-policy',
          'description',
          'peer_policy.mode',
          'pass',
          'info',
          `Declares peer_policy.mode = "${pp.mode}".`,
        ),
      );
    }
  } else {
    checks.push(
      makeCheck(
        'manifest-peer-policy',
        'description',
        'peer_policy',
        'warn',
        'warning',
        'No "peer_policy" metadata declared.',
        'Declare "peer_policy": { "mode": "closed" } or "open" to state allowed cross-origin behavior.',
      ),
    );
  }

  // allowed_peers type check
  if (m.allowed_peers !== undefined) {
    if (!Array.isArray(m.allowed_peers) || !m.allowed_peers.every((p) => typeof p === 'string')) {
      checks.push(
        makeCheck(
          'manifest-allowed-peers',
          'description',
          'allowed_peers',
          'fail',
          'error',
          '"allowed_peers" must be an array of origin strings.',
        ),
      );
    } else {
      checks.push(
        makeCheck(
          'manifest-allowed-peers',
          'description',
          'allowed_peers',
          'pass',
          'info',
          `Declares ${m.allowed_peers.length} allowed peer origin(s).`,
        ),
      );
    }
  }

  // Select target network
  let selectedNetwork: AgentManifest['networks'][number] | null = null;
  if (requestedNetworkName) {
    selectedNetwork = validEntries.find((e) => e.name === requestedNetworkName) ?? null;
    if (!selectedNetwork) {
      checks.push(
        makeCheck(
          'manifest-requested-network',
          'description',
          'networks',
          'fail',
          'error',
          `Requested network "${requestedNetworkName}" does not exist in agent-manifest.json.`,
          'Use an exact published network name declared in the manifest.',
        ),
      );
    }
  } else {
    selectedNetwork = validEntries[0] ?? null;
  }

  return { checks, selectedNetwork };
}

/**
 * Validates the resolved data-only Neuro SAN network JSON (§2).
 */
export function validateNetworkSchema(
  network: unknown,
  rawNetworkText: string,
  expectedFrontMan: string,
): VerificationCheckResult[] {
  const checks: VerificationCheckResult[] = [];

  if (!network || typeof network !== 'object' || Array.isArray(network)) {
    checks.push(
      makeCheck(
        'network-object',
        'description',
        'network.json',
        'fail',
        'error',
        'Network definition root must be a JSON object.',
      ),
    );
    return checks;
  }

  // Portable data-only rule (§2): no unresolved substitutions or HOCON includes
  const hasSubstitution = rawNetworkText.includes('${');
  const hasInclude = /(^|\n)\s*include\s+/i.test(rawNetworkText);
  if (hasSubstitution || hasInclude) {
    checks.push(
      makeCheck(
        'network-portable',
        'description',
        'network.json',
        'fail',
        'error',
        'Network definition contains unresolved HOCON substitutions or include directives.',
        'Compile/expand includes and environment substitutions into a resolved data-only JSON artifact.',
      ),
    );
  } else {
    checks.push(
      makeCheck(
        'network-portable',
        'description',
        'network.json',
        'pass',
        'info',
        'Network artifact is resolved data-only JSON with no includes or substitutions.',
      ),
    );
  }

  const net = network as AgentNetworkDefinition;
  if (!Array.isArray(net.tools) || net.tools.length === 0) {
    checks.push(
      makeCheck(
        'network-tools',
        'description',
        'tools',
        'fail',
        'error',
        'Network definition must contain a non-empty "tools" array.',
      ),
    );
    return checks;
  }

  const seenNames = new Set<string>();
  let duplicateFound = false;

  for (const tool of net.tools) {
    if (!tool || typeof tool !== 'object' || typeof tool.name !== 'string' || !tool.name.trim()) {
      checks.push(
        makeCheck(
          'network-tool-name',
          'description',
          'tools[].name',
          'fail',
          'error',
          'Every entry in "tools" must have a non-empty string "name".',
        ),
      );
      continue;
    }
    if (seenNames.has(tool.name)) {
      duplicateFound = true;
      checks.push(
        makeCheck(
          `network-dup-${tool.name}`,
          'description',
          `tools.${tool.name}`,
          'fail',
          'error',
          `Duplicate agent/tool name "${tool.name}" detected.`,
        ),
      );
    }
    seenNames.add(tool.name);
  }

  if (!duplicateFound) {
    checks.push(
      makeCheck(
        'network-tools-unique',
        'description',
        'tools',
        'pass',
        'info',
        `All ${seenNames.size} tool/agent definition(s) have unique names.`,
      ),
    );
  }

  if (seenNames.has(expectedFrontMan)) {
    checks.push(
      makeCheck(
        'network-front-man',
        'description',
        'front_man',
        'pass',
        'info',
        `Declared front_man "${expectedFrontMan}" exists in network tools.`,
      ),
    );
  } else {
    checks.push(
      makeCheck(
        'network-front-man',
        'description',
        'front_man',
        'fail',
        'error',
        `Declared front_man "${expectedFrontMan}" was not found in network tools.`,
        `Add a tool entry named "${expectedFrontMan}" or update front_man in agent-manifest.json.`,
      ),
    );
  }

  // Validate internal/external references
  let badRefs = 0;
  for (const entry of net.tools) {
    if (!entry || !Array.isArray(entry.tools)) continue;
    for (const ref of entry.tools) {
      if (typeof ref === 'string') {
        const isUrl = /^https?:\/\//i.test(ref);
        if (!isUrl && !seenNames.has(ref)) {
          badRefs += 1;
          checks.push(
            makeCheck(
              `network-ref-${entry.name}-${ref}`,
              'description',
              `tools.${entry.name}.tools`,
              'fail',
              'error',
              `Agent "${entry.name}" references unknown internal tool/agent "${ref}".`,
              'Define the referenced tool/agent in "tools" or replace it with a valid peer URL.',
            ),
          );
        }
      } else if (ref && typeof ref === 'object' && 'url' in ref) {
        if (typeof ref.url !== 'string' || !/^https?:\/\//i.test(ref.url)) {
          badRefs += 1;
          checks.push(
            makeCheck(
              `network-mcp-${entry.name}`,
              'description',
              `tools.${entry.name}.tools`,
              'fail',
              'error',
              `Agent "${entry.name}" declares an invalid MCP server URL.`,
            ),
          );
        }
      } else {
        badRefs += 1;
        checks.push(
          makeCheck(
            `network-ref-invalid-${entry.name}`,
            'description',
            `tools.${entry.name}.tools`,
            'fail',
            'error',
            `Agent "${entry.name}" has an unsupported tool reference format.`,
          ),
        );
      }
    }
  }

  if (badRefs === 0) {
    checks.push(
      makeCheck(
        'network-refs-ok',
        'description',
        'tools[].tools',
        'pass',
        'info',
        'All internal agent, MCP, and peer references are structurally valid.',
      ),
    );
  }

  // max_steps check
  if (net.max_steps !== undefined) {
    if (!Number.isInteger(net.max_steps) || net.max_steps < 1 || net.max_steps > 50) {
      checks.push(
        makeCheck(
          'network-max-steps',
          'description',
          'max_steps',
          'fail',
          'error',
          `Invalid max_steps value (${String(net.max_steps)}). Must be an integer between 1 and 50.`,
        ),
      );
    } else {
      checks.push(
        makeCheck(
          'network-max-steps',
          'description',
          'max_steps',
          'pass',
          'info',
          `Execution bound max_steps = ${net.max_steps}.`,
        ),
      );
    }
  } else {
    checks.push(
      makeCheck(
        'network-max-steps',
        'description',
        'max_steps',
        'warn',
        'warning',
        'No explicit "max_steps" execution bound declared.',
        'Set "max_steps" (e.g., 8–12) to guard against runaway agent loops.',
      ),
    );
  }

  return checks;
}

/**
 * Checks interface compatibility between manifest declarations, network graph,
 * peer policy, and observed CORS headers.
 */
export function checkInterfaceCompatibility(
  manifest: AgentManifest,
  network: AgentNetworkDefinition,
  endpointChecks: EndpointHealthResult[],
  isSameOrigin: boolean,
): VerificationCheckResult[] {
  const checks: VerificationCheckResult[] = [];

  const networkToolNames = new Set(
    (network.tools ?? []).filter((t) => t && typeof t.name === 'string').map((t) => t.name),
  );

  // 1. manifest.actions.agentTools <-> network toolbox entries
  if (manifest.actions?.agentTools && Array.isArray(manifest.actions.agentTools)) {
    const missing = manifest.actions.agentTools.filter((name) => !networkToolNames.has(name));
    if (missing.length > 0) {
      checks.push(
        makeCheck(
          'iface-actions-sync',
          'interface',
          'actions.agentTools',
          'fail',
          'error',
          `Manifest declares action tool(s) missing from network JSON: ${missing.join(', ')}.`,
          'Add matching toolbox entries in the network JSON or remove unused entries from actions.agentTools.',
        ),
      );
    } else {
      checks.push(
        makeCheck(
          'iface-actions-sync',
          'interface',
          'actions.agentTools',
          'pass',
          'info',
          `All ${manifest.actions.agentTools.length} declared site action(s) match network toolbox definitions.`,
        ),
      );
    }
  }

  // 2. peer_policy vs external peers referenced in network.tools
  const referencedPeerOrigins = new Set<string>();
  for (const tool of network.tools ?? []) {
    if (!tool || !Array.isArray(tool.tools)) continue;
    for (const ref of tool.tools) {
      if (typeof ref === 'string' && /^https?:\/\//i.test(ref)) {
        try {
          referencedPeerOrigins.add(new URL(ref).origin);
        } catch {
          // caught by schema check
        }
      }
    }
  }

  if (manifest.peer_policy?.mode === 'closed' && referencedPeerOrigins.size > 0) {
    const allowed = new Set(manifest.allowed_peers ?? []);
    const unlisted = Array.from(referencedPeerOrigins).filter((origin) => !allowed.has(origin));
    if (unlisted.length > 0) {
      checks.push(
        makeCheck(
          'iface-peer-policy',
          'interface',
          'allowed_peers',
          'warn',
          'warning',
          `peer_policy is "closed", but network references unlisted peer origin(s): ${unlisted.join(', ')}.`,
          'Add intended peer origins to "allowed_peers" in agent-manifest.json.',
        ),
      );
    } else {
      checks.push(
        makeCheck(
          'iface-peer-policy',
          'interface',
          'allowed_peers',
          'pass',
          'info',
          'All referenced peer origins are listed in allowed_peers.',
        ),
      );
    }
  } else {
    checks.push(
      makeCheck(
        'iface-peer-policy',
        'interface',
        'peer_policy',
        'pass',
        'info',
        `Peer policy "${manifest.peer_policy?.mode ?? 'unspecified'}" has no conflicting peer origin declarations.`,
      ),
    );
  }

  // 3. linking.exports alignment
  if (manifest.linking?.exports && Array.isArray(manifest.linking.exports)) {
    const manifestNetNames = new Set(manifest.networks.map((n) => n.name));
    const mismatchedExports = manifest.linking.exports.filter(
      (exp) => !manifestNetNames.has(exp.network),
    );
    if (mismatchedExports.length > 0) {
      checks.push(
        makeCheck(
          'iface-linking',
          'interface',
          'linking.exports',
          'warn',
          'warning',
          `linking.exports references network(s) not present in manifest.networks: ${mismatchedExports.map((e) => e.network).join(', ')}.`,
        ),
      );
    } else {
      checks.push(
        makeCheck(
          'iface-linking',
          'interface',
          'linking.exports',
          'pass',
          'info',
          'linking.exports aligns with declared manifest networks.',
        ),
      );
    }
  }

  // 4. CORS visibility for cross-origin discovery (§3.4)
  const manifestEndpoint = endpointChecks.find((e) => e.label === 'agent-manifest.json');
  if (manifestEndpoint?.reachable) {
    if (isSameOrigin) {
      checks.push(
        makeCheck(
          'iface-cors',
          'interface',
          'Access-Control-Allow-Origin',
          'pass',
          'info',
          'Same-origin self-check succeeded. Ensure Access-Control-Allow-Origin: * is enabled in production (configured in vercel.json).',
        ),
      );
    } else if (manifestEndpoint.corsHeader) {
      checks.push(
        makeCheck(
          'iface-cors',
          'interface',
          'Access-Control-Allow-Origin',
          'pass',
          'info',
          `Cross-origin CORS header present: "${manifestEndpoint.corsHeader}".`,
        ),
      );
    } else {
      checks.push(
        makeCheck(
          'iface-cors',
          'interface',
          'Access-Control-Allow-Origin',
          'warn',
          'warning',
          'Browser did not expose an Access-Control-Allow-Origin header on agent-manifest.json.',
          'Configure Access-Control-Allow-Origin: * for public read-only JSON artifacts.',
        ),
      );
    }
  }

  return checks;
}

async function checkEndpointHealth(
  url: string,
  label: string,
  expectedFormat: 'json' | 'js',
  timeoutMs: number,
  fetchImpl: typeof fetch,
): Promise<{ health: EndpointHealthResult; rawText?: string; json?: unknown }> {
  const checkedAt = new Date().toISOString();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = Date.now();

  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: expectedFormat === 'json' ? 'application/json' : 'text/javascript, application/javascript, */*' },
      signal: controller.signal,
    });
    const elapsedMs = Date.now() - start;
    const contentType = res.headers.get('content-type');
    const corsHeader = res.headers.get('access-control-allow-origin');

    if (!res.ok) {
      return {
        health: {
          url,
          label,
          reachable: false,
          statusCode: res.status,
          responseTimeMs: elapsedMs,
          contentType,
          corsHeader,
          validFormat: false,
          error: `HTTP ${res.status} ${res.statusText || ''}`.trim(),
          checkedAt,
        },
      };
    }

    const rawText = await res.text();
    if (expectedFormat === 'json') {
      try {
        const json = JSON.parse(rawText) as unknown;
        return {
          health: {
            url,
            label,
            reachable: true,
            statusCode: res.status,
            responseTimeMs: elapsedMs,
            contentType,
            corsHeader,
            validFormat: true,
            checkedAt,
          },
          rawText,
          json,
        };
      } catch (err) {
        return {
          health: {
            url,
            label,
            reachable: true,
            statusCode: res.status,
            responseTimeMs: elapsedMs,
            contentType,
            corsHeader,
            validFormat: false,
            error: `Invalid JSON: ${err instanceof Error ? err.message : 'parse error'}`,
            checkedAt,
          },
          rawText,
        };
      }
    }

    return {
      health: {
        url,
        label,
        reachable: true,
        statusCode: res.status,
        responseTimeMs: elapsedMs,
        contentType,
        corsHeader,
        validFormat: rawText.trim().length > 0,
        checkedAt,
      },
      rawText,
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return {
      health: {
        url,
        label,
        reachable: false,
        statusCode: null,
        responseTimeMs: null,
        contentType: null,
        corsHeader: null,
        validFormat: false,
        error: isTimeout
          ? `Request timed out after ${timeoutMs}ms.`
          : 'Network error or blocked by browser CORS policy.',
        checkedAt,
      },
    };
  } finally {
    clearTimeout(timer);
  }
}

const SAFE_SAMPLE_INPUTS: Record<string, Record<string, unknown>> = {
  calculate_event_budget: { event_type: 'workshop', guest_count: 40, tier: 'standard' },
  generate_event_schedule: { event_type: 'workshop', start_time: '09:00', duration_hours: 4 },
  generate_event_checklist: { event_type: 'workshop', days_until_event: 14 },
};

/**
 * Runs safe, non-destructive read-only capability checks.
 * - Same-origin registered read actions are actually invoked and response-checked.
 * - Remote cross-origin code/MCP/peer capabilities are honestly marked `untested`
 *   (never auto-executed without explicit visitor consent per MVP Profile 0.3).
 */
export async function runSafeCapabilityTests(
  manifest: AgentManifest,
  network: AgentNetworkDefinition,
  siteBaseUrl: string,
  options: {
    isSameOrigin: boolean;
    localActionsLoader?: () => Promise<
      Record<string, { effect?: string; handler: (args: Record<string, unknown>) => ActionEnvelope }>
    >;
  },
): Promise<CapabilityTestResult[]> {
  const testedAt = new Date().toISOString();
  const results: CapabilityTestResult[] = [];
  const declaredTools = manifest.actions?.agentTools ?? [];

  let localActions: Record<
    string,
    { effect?: string; handler: (args: Record<string, unknown>) => ActionEnvelope }
  > | null = null;

  if (options.isSameOrigin && manifest.actions?.module) {
    try {
      if (options.localActionsLoader) {
        localActions = await options.localActionsLoader();
      } else {
        const modUrl = new URL(manifest.actions.module, `${siteBaseUrl}/`).toString();
        const mod = (await import(/* @vite-ignore */ modUrl)) as {
          SITE_ACTIONS?: Record<
            string,
            { effect?: string; handler: (args: Record<string, unknown>) => ActionEnvelope }
          >;
        };
        localActions = mod.SITE_ACTIONS ?? null;
      }
    } catch {
      localActions = null;
    }
  }

  for (const toolName of declaredTools) {
    if (!options.isSameOrigin) {
      results.push({
        capabilityName: toolName,
        kind: 'site_action',
        status: 'untested',
        message:
          'Remote cross-origin site actions are not auto-executed for security (MVP Profile 0.3 §5).',
        testedAt,
      });
      continue;
    }

    if (!localActions) {
      results.push({
        capabilityName: toolName,
        kind: 'site_action',
        status: 'untested',
        message: 'Local actions module could not be loaded for automated testing.',
        testedAt,
      });
      continue;
    }

    const action = localActions[toolName];
    if (!action || typeof action.handler !== 'function') {
      results.push({
        capabilityName: toolName,
        kind: 'site_action',
        status: 'unsupported',
        message: `Declared action "${toolName}" is not implemented in ${manifest.actions?.module ?? 'site-actions.js'}.`,
        testedAt,
      });
      continue;
    }

    if (action.effect && action.effect !== 'read') {
      results.push({
        capabilityName: toolName,
        kind: 'site_action',
        status: 'untested',
        message: `Skipped non-read action (effect: "${action.effect}") to avoid side effects.`,
        testedAt,
      });
      continue;
    }

    const sampleInput = SAFE_SAMPLE_INPUTS[toolName];
    if (!sampleInput) {
      results.push({
        capabilityName: toolName,
        kind: 'site_action',
        status: 'untested',
        message: 'No safe read-only test fixture defined for this action.',
        testedAt,
      });
      continue;
    }

    try {
      const envelope = action.handler(sampleInput);
      if (envelope && envelope.status === 'succeeded' && envelope.result?.ok === true) {
        results.push({
          capabilityName: toolName,
          kind: 'site_action',
          status: 'passed',
          message: 'Safe read-only invocation succeeded with a valid response envelope.',
          testedAt,
          inputUsed: sampleInput,
          responseSummary: `status: "${envelope.status}", ok: true`,
        });
      } else {
        results.push({
          capabilityName: toolName,
          kind: 'site_action',
          status: 'failed',
          message: `Action returned unexpected response: ${envelope?.reason ?? JSON.stringify(envelope?.result ?? {})}`,
          testedAt,
          inputUsed: sampleInput,
        });
      }
    } catch (err) {
      results.push({
        capabilityName: toolName,
        kind: 'site_action',
        status: 'failed',
        message: `Action threw an error: ${err instanceof Error ? err.message : 'unknown error'}`,
        testedAt,
        inputUsed: sampleInput,
      });
    }
  }

  // Record external peer networks and MCP tools as honestly untested (consent required)
  const seenPeers = new Set<string>();
  const seenMcp = new Set<string>();
  for (const tool of network.tools ?? []) {
    if (!tool || !Array.isArray(tool.tools)) continue;
    for (const ref of tool.tools) {
      if (typeof ref === 'string' && /^https?:\/\//i.test(ref) && !seenPeers.has(ref)) {
        seenPeers.add(ref);
        results.push({
          capabilityName: ref,
          kind: 'peer_network',
          status: 'untested',
          message: 'Cross-origin peer network invocation requires explicit visitor consent.',
          testedAt,
        });
      } else if (ref && typeof ref === 'object' && 'url' in ref && typeof ref.url === 'string' && !seenMcp.has(ref.url)) {
        seenMcp.add(ref.url);
        results.push({
          capabilityName: ref.url,
          kind: 'mcp_tool',
          status: 'untested',
          message: 'External MCP tool invocation requires explicit visitor consent.',
          testedAt,
        });
      }
    }
  }

  return results;
}

function scoreDimension(
  key: VerificationDimensionKey,
  label: string,
  passed: number,
  warnings: number,
  failed: number,
  untested: number,
): VerificationDimensionSummary {
  const evaluated = passed + warnings + failed;
  const score = evaluated > 0 ? Math.round((passed / evaluated) * 100) : null;

  let status: VerificationLabel = 'Not tested';
  if (evaluated === 0) {
    status = 'Not tested';
  } else if (failed > 0 && passed === 0) {
    status = 'Invalid';
  } else if (failed > 0 || warnings > 0 || untested > 0) {
    status = 'Partially validated';
  } else {
    status = 'Validated';
  }

  return { key, label, status, passed, warnings, failed, untested, score };
}

export function buildDimensionSummaries(
  descriptionChecks: VerificationCheckResult[],
  endpointChecks: EndpointHealthResult[],
  interfaceChecks: VerificationCheckResult[],
  capabilityTests: CapabilityTestResult[],
): {
  dimensions: VerificationDimensionSummary[];
  overallStatus: VerificationLabel;
  overallScore: number | null;
} {
  const descDim = scoreDimension(
    'description',
    'Description Validity',
    descriptionChecks.filter((c) => c.status === 'pass').length,
    descriptionChecks.filter((c) => c.status === 'warn').length,
    descriptionChecks.filter((c) => c.status === 'fail').length,
    descriptionChecks.filter((c) => c.status === 'not_tested').length,
  );

  const epPassed = endpointChecks.filter((e) => e.reachable && e.validFormat).length;
  const epFailed = endpointChecks.filter((e) => !e.reachable || !e.validFormat).length;
  const epDim = scoreDimension('endpoint', 'Endpoint Availability', epPassed, 0, epFailed, 0);
  if (endpointChecks.length > 0 && epPassed === 0) {
    epDim.status = 'Unavailable';
  }

  const ifaceDim = scoreDimension(
    'interface',
    'Interface Compatibility',
    interfaceChecks.filter((c) => c.status === 'pass').length,
    interfaceChecks.filter((c) => c.status === 'warn').length,
    interfaceChecks.filter((c) => c.status === 'fail').length,
    interfaceChecks.filter((c) => c.status === 'not_tested').length,
  );

  const capPassed = capabilityTests.filter((c) => c.status === 'passed').length;
  const capFailed = capabilityTests.filter(
    (c) => c.status === 'failed' || c.status === 'unsupported',
  ).length;
  const capUntested = capabilityTests.filter((c) => c.status === 'untested').length;
  const capDim = scoreDimension(
    'capability',
    'Capability Tests',
    capPassed,
    0,
    capFailed,
    capUntested,
  );

  const dimensions = [descDim, epDim, ifaceDim, capDim];
  const scored = dimensions.map((d) => d.score).filter((s): s is number => s !== null);
  const overallScore =
    scored.length > 0 ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null;

  let overallStatus: VerificationLabel;
  if (epDim.status === 'Unavailable') {
    overallStatus = 'Unavailable';
  } else if (descDim.failed > 0) {
    overallStatus = 'Invalid';
  } else if (
    descDim.status === 'Validated' &&
    epDim.status === 'Validated' &&
    ifaceDim.status === 'Validated' &&
    (capDim.status === 'Validated' || capDim.status === 'Not tested')
  ) {
    overallStatus = capDim.status === 'Validated' ? 'Validated' : 'Partially validated';
  } else {
    overallStatus = 'Partially validated';
  }

  return { dimensions, overallStatus, overallScore };
}

export interface VerifyAgentOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  allowLoopback?: boolean;
  originFallback?: string;
  previousLastSuccessAt?: string | null;
  localActionsLoader?: () => Promise<
    Record<string, { effect?: string; handler: (args: Record<string, unknown>) => ActionEnvelope }>
  >;
}

/**
 * Runs complete end-to-end verification of a published WWAW agent URL.
 */
export async function verifyAgent(
  rawInput: string,
  options: VerifyAgentOptions = {},
): Promise<VerificationReport> {
  const checkedAt = new Date().toISOString();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const browserOrigin =
    options.originFallback ?? (typeof window !== 'undefined' ? window.location.origin : undefined);

  const isLocalDevOrigin = Boolean(
    browserOrigin && isLoopbackHost(new URL(browserOrigin).hostname),
  );
  const allowLoopback = options.allowLoopback ?? isLocalDevOrigin;

  const safeCheck = validateSafeVerificationUrl(rawInput, {
    allowLoopback,
    originFallback: browserOrigin,
  });

  if (!safeCheck.ok) {
    return {
      id: rawInput.trim() || 'invalid',
      targetUrl: rawInput.trim(),
      agentName: 'Blocked / Invalid Target',
      networkName: null,
      frontMan: null,
      description: safeCheck.message,
      overallStatus: 'Invalid',
      overallScore: 0,
      scoringFormula: SCORING_FORMULA,
      identityNotice: IDENTITY_NOTICE,
      checkedAt,
      lastSuccessfulCheckAt: options.previousLastSuccessAt ?? null,
      descriptionChecks: [
        makeCheck(
          'url-safety',
          'description',
          'targetUrl',
          'fail',
          'error',
          safeCheck.message,
          'Provide a valid public HTTPS agent site or agent-manifest.json URL.',
        ),
      ],
      endpointChecks: [],
      interfaceChecks: [],
      capabilityTests: [],
      dimensions: [
        scoreDimension('description', 'Description Validity', 0, 0, 1, 0),
        scoreDimension('endpoint', 'Endpoint Availability', 0, 0, 0, 1),
        scoreDimension('interface', 'Interface Compatibility', 0, 0, 0, 1),
        scoreDimension('capability', 'Capability Tests', 0, 0, 0, 1),
      ],
      ssrfBlocked: safeCheck.blockedBySsrf,
      errorMessage: safeCheck.message,
    };
  }

  const normalized = normalizeDiscoveryUrl(safeCheck.url.toString(), browserOrigin);
  if (!normalized.ok) {
    return {
      id: rawInput.trim(),
      targetUrl: rawInput.trim(),
      agentName: 'Invalid Target',
      networkName: null,
      frontMan: null,
      description: normalized.error.message,
      overallStatus: 'Invalid',
      overallScore: 0,
      scoringFormula: SCORING_FORMULA,
      identityNotice: IDENTITY_NOTICE,
      checkedAt,
      lastSuccessfulCheckAt: options.previousLastSuccessAt ?? null,
      descriptionChecks: [
        makeCheck('url-normalize', 'description', 'targetUrl', 'fail', 'error', normalized.error.message),
      ],
      endpointChecks: [],
      interfaceChecks: [],
      capabilityTests: [],
      dimensions: [
        scoreDimension('description', 'Description Validity', 0, 0, 1, 0),
        scoreDimension('endpoint', 'Endpoint Availability', 0, 0, 0, 1),
        scoreDimension('interface', 'Interface Compatibility', 0, 0, 0, 1),
        scoreDimension('capability', 'Capability Tests', 0, 0, 0, 1),
      ],
      errorMessage: normalized.error.message,
    };
  }

  const { siteBaseUrl, manifestUrl, requestedNetworkName, directNetworkUrl } = normalized.target;
  const isSameOrigin = Boolean(
    browserOrigin && new URL(manifestUrl).origin === new URL(browserOrigin).origin,
  );

  // Step 1: Endpoint check for agent-manifest.json
  const endpointChecks: EndpointHealthResult[] = [];
  const manifestFetch = await checkEndpointHealth(
    manifestUrl,
    'agent-manifest.json',
    'json',
    timeoutMs,
    fetchImpl,
  );
  endpointChecks.push(manifestFetch.health);

  if (!manifestFetch.health.reachable || !manifestFetch.health.validFormat) {
    const descChecks = [
      makeCheck(
        'manifest-fetch',
        'description',
        'agent-manifest.json',
        'fail',
        'error',
        manifestFetch.health.error || 'Could not load valid agent-manifest.json.',
        'Verify the URL is online, returns HTTP 200 valid JSON, and includes Access-Control-Allow-Origin: *.',
      ),
    ];
    const summary = buildDimensionSummaries(descChecks, endpointChecks, [], []);
    return {
      id: manifestUrl,
      targetUrl: rawInput.trim(),
      agentName: siteBaseUrl,
      networkName: requestedNetworkName,
      frontMan: null,
      description: manifestFetch.health.error || 'Endpoint unavailable or invalid JSON.',
      overallStatus: manifestFetch.health.reachable ? 'Invalid' : 'Unavailable',
      overallScore: summary.overallScore,
      scoringFormula: SCORING_FORMULA,
      identityNotice: IDENTITY_NOTICE,
      checkedAt,
      lastSuccessfulCheckAt: options.previousLastSuccessAt ?? null,
      descriptionChecks: descChecks,
      endpointChecks,
      interfaceChecks: [],
      capabilityTests: [],
      dimensions: summary.dimensions,
      errorMessage: manifestFetch.health.error,
    };
  }

  // Step 2: Validate agent-manifest.json schema
  const manifest = manifestFetch.json as AgentManifest;
  const { checks: manifestChecks, selectedNetwork } = validateManifestSchema(
    manifest,
    requestedNetworkName,
  );
  const descriptionChecks = [...manifestChecks];

  if (!selectedNetwork) {
    const summary = buildDimensionSummaries(descriptionChecks, endpointChecks, [], []);
    return {
      id: manifestUrl,
      targetUrl: rawInput.trim(),
      agentName: manifest.brand || siteBaseUrl,
      networkName: requestedNetworkName,
      frontMan: null,
      description: 'Manifest did not contain a valid matching network entry.',
      overallStatus: 'Invalid',
      overallScore: summary.overallScore,
      scoringFormula: SCORING_FORMULA,
      identityNotice: IDENTITY_NOTICE,
      checkedAt,
      lastSuccessfulCheckAt: options.previousLastSuccessAt ?? null,
      descriptionChecks,
      endpointChecks,
      interfaceChecks: [],
      capabilityTests: [],
      dimensions: summary.dimensions,
      rawManifest: manifest,
    };
  }

  // Step 3: Fetch & validate resolved network definition
  const networkUrl = directNetworkUrl ?? new URL(selectedNetwork.hocon, `${siteBaseUrl}/`).toString();
  const networkFetch = await checkEndpointHealth(
    networkUrl,
    'network definition',
    'json',
    timeoutMs,
    fetchImpl,
  );
  endpointChecks.push(networkFetch.health);

  // Optional links.json health check (only recorded if reachable)
  const linksFetch = await checkEndpointHealth(
    `${siteBaseUrl}/links.json`,
    'links.json',
    'json',
    Math.min(timeoutMs, 4000),
    fetchImpl,
  );
  if (linksFetch.health.reachable) {
    endpointChecks.push(linksFetch.health);
  }

  // Optional site-actions.js health check when declared
  if (manifest.actions?.module) {
    const actionsUrl = new URL(manifest.actions.module, `${siteBaseUrl}/`).toString();
    const actionsFetch = await checkEndpointHealth(
      actionsUrl,
      'site-actions.js',
      'js',
      Math.min(timeoutMs, 4000),
      fetchImpl,
    );
    endpointChecks.push(actionsFetch.health);
  }

  if (!networkFetch.health.reachable || !networkFetch.health.validFormat) {
    descriptionChecks.push(
      makeCheck(
        'network-fetch',
        'description',
        'network.json',
        'fail',
        'error',
        networkFetch.health.error || `Could not load valid network definition from ${networkUrl}.`,
      ),
    );
    const summary = buildDimensionSummaries(descriptionChecks, endpointChecks, [], []);
    return {
      id: `${siteBaseUrl}::${selectedNetwork.name}`,
      targetUrl: rawInput.trim(),
      agentName: manifest.brand || selectedNetwork.name,
      networkName: selectedNetwork.name,
      frontMan: selectedNetwork.front_man,
      description: selectedNetwork.description || 'Network definition could not be retrieved.',
      overallStatus: summary.overallStatus,
      overallScore: summary.overallScore,
      scoringFormula: SCORING_FORMULA,
      identityNotice: IDENTITY_NOTICE,
      checkedAt,
      lastSuccessfulCheckAt: options.previousLastSuccessAt ?? null,
      descriptionChecks,
      endpointChecks,
      interfaceChecks: [],
      capabilityTests: [],
      dimensions: summary.dimensions,
      rawManifest: manifest,
    };
  }

  const network = networkFetch.json as AgentNetworkDefinition;
  const networkChecks = validateNetworkSchema(
    network,
    networkFetch.rawText ?? '',
    selectedNetwork.front_man,
  );
  descriptionChecks.push(...networkChecks);

  // Step 4: Interface compatibility checks
  const interfaceChecks = checkInterfaceCompatibility(
    manifest,
    network,
    endpointChecks,
    isSameOrigin,
  );

  // Step 5: Safe read-only capability tests
  const capabilityTests = await runSafeCapabilityTests(manifest, network, siteBaseUrl, {
    isSameOrigin,
    localActionsLoader: options.localActionsLoader,
  });

  const summary = buildDimensionSummaries(
    descriptionChecks,
    endpointChecks,
    interfaceChecks,
    capabilityTests,
  );

  const lastSuccessfulCheckAt =
    summary.overallStatus === 'Validated' || summary.overallStatus === 'Partially validated'
      ? checkedAt
      : options.previousLastSuccessAt ?? null;

  return {
    id: `${siteBaseUrl}::${selectedNetwork.name}`,
    targetUrl: rawInput.trim(),
    agentName: manifest.brand?.trim() || selectedNetwork.name,
    networkName: selectedNetwork.name,
    frontMan: selectedNetwork.front_man,
    description:
      selectedNetwork.description ||
      network.metadata?.description ||
      'No description advertised.',
    overallStatus: summary.overallStatus,
    overallScore: summary.overallScore,
    scoringFormula: SCORING_FORMULA,
    identityNotice: IDENTITY_NOTICE,
    checkedAt,
    lastSuccessfulCheckAt,
    descriptionChecks,
    endpointChecks,
    interfaceChecks,
    capabilityTests,
    dimensions: summary.dimensions,
    rawManifest: manifest,
    rawNetwork: network,
  };
}
