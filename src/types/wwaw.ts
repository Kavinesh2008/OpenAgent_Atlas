/**
 * Worldwide Agentic Web — MVP Profile 0.3 TypeScript Interfaces
 *
 * Verified verbatim against:
 *   cognizant-ai-labs/agentic-web/docs/worldwide_agentic_web_mvp_spec.md
 *   cognizant-ai-labs/agentic-web/examples/marrow_point_pizza_agentified/
 */

export interface ManifestNetworkEntry {
  name: string;
  front_man: string;
  hocon: string;
  description?: string;
  tags?: string[];
  sample_queries?: string[];
}

export interface ManifestLlmRouter {
  base_url: string;
  mock?: boolean;
  byok_router?: string;
}

export interface ManifestPeerPolicy {
  mode: 'closed' | 'open' | string;
  deny_origins?: string[];
  note?: string;
}

export interface ManifestAgentMcp {
  protocol: string;
  network: string;
  front_man: string;
  available: boolean;
  reason?: string;
}

export interface ManifestLinkingExport {
  network: string;
  front_man: string;
  aliases?: string[];
  url: string;
}

export interface ManifestLinking {
  protocol: string;
  exports: ManifestLinkingExport[];
  imports: unknown[];
  link_updates?: {
    mode: string;
  };
}

export interface ManifestDeployment {
  mode: 'static' | string;
  self_contained_runtime?: boolean;
  browser_mock?: boolean;
  direct_byok?: boolean;
  direct_mcp_requires_cors?: boolean;
  public_mcp_facade?: boolean;
}

export interface ManifestActions {
  version: number;
  module: string;
  bridge?: string;
  agentTools: string[];
}

export interface AgentManifest {
  brand?: string;
  networks: ManifestNetworkEntry[];
  llm_router?: ManifestLlmRouter;
  allowed_peers?: string[];
  peer_policy?: ManifestPeerPolicy;
  agent_mcp?: ManifestAgentMcp;
  theme?: {
    primary?: string;
  };
  linking?: ManifestLinking;
  deployment?: ManifestDeployment;
  actions?: ManifestActions;
}

export interface NetworkToolFunction {
  description: string;
  parameters?: Record<string, unknown>;
}

export interface NetworkToolEntry {
  name: string;
  function?: NetworkToolFunction;
  instructions?: string;
  tools?: Array<string | { url: string; tools?: string[] }>;
  toolbox?: string;
}

export interface AgentNetworkDefinition {
  metadata?: {
    description?: string;
    sample_queries?: string[];
  };
  llm_config?: {
    model_name?: string;
    [key: string]: unknown;
  };
  max_steps?: number;
  cruse?: {
    version: number;
  };
  link_labels?: Record<string, string>;
  commondefs?: {
    replacement_strings?: Record<string, string>;
  };
  tools: NetworkToolEntry[];
}

export interface LinksJson {
  version: number;
  networks: Record<string, Record<string, string>>;
}

export interface ActionEnvelope<T = Record<string, unknown>> {
  status: 'succeeded' | 'cancelled' | 'unknown' | 'failed';
  result?: T;
  reason?: string;
}

export interface RuntimeTraceStep {
  step: number;
  type: 'network_loaded' | 'tool_call' | 'tool_result' | 'llm_call' | 'response' | 'error';
  label: string;
  detail: unknown;
  timestamp: string;
}

export interface ByokConfig {
  routerBaseUrl: string;
  modelName: string;
  apiKey: string;
}

export interface RuntimeRunResult {
  ok: boolean;
  mode: 'local-tools' | 'byok-llm';
  network: string;
  frontMan: string;
  reply: string;
  trace: RuntimeTraceStep[];
  error?: string;
}

export interface DirectoryAgentEntry {
  id: string;
  name: string;
  url: string;
  description: string;
  source: 'seed' | 'user';
}

export type DiscoveryErrorCode =
  | 'INVALID_URL'
  | 'INSECURE_PROTOCOL'
  | 'TIMEOUT'
  | 'NETWORK_OR_CORS_ERROR'
  | 'HTTP_ERROR'
  | 'INVALID_JSON'
  | 'MALFORMED_MANIFEST'
  | 'NETWORK_NOT_FOUND'
  | 'MALFORMED_NETWORK';

export type DiscoveryStatus = 'seed' | 'discovered' | 'unavailable' | 'error';

export type VerificationStatus = 'unverified' | 'pending' | 'passed' | 'warning' | 'failed';

export type CapabilityKind = 'agent' | 'site_action' | 'mcp_tool' | 'peer_network';

export interface CapabilityParameterSummary {
  name: string;
  type: string;
  required: boolean;
  description?: string;
  enumValues?: string[];
  minimum?: number;
  maximum?: number;
}

export interface ExtractedCapability {
  id: string;
  name: string;
  kind: CapabilityKind;
  category: string;
  description: string;
  isFrontMan?: boolean;
  operations: string[];
  inputParameters: CapabilityParameterSummary[];
  requiredInputs: string[];
  inputSchema?: Record<string, unknown>;
  outputInfo: string;
  interfaceType: string;
  endpoint?: string;
  metadata: Record<string, string | number | boolean>;
}

export interface AgentCapabilities {
  internalAgents: string[];
  localActions: string[];
  mcpTools: string[];
  externalPeers: string[];
  sampleQueries: string[];
  tags: string[];
  detailed?: ExtractedCapability[];
}

export interface AgentInterfaceInfo {
  siteBaseUrl: string;
  manifestUrl: string;
  networkUrl: string;
  linksUrl: string | null;
  deploymentMode: string | null;
  routerBaseUrl: string | null;
  peerPolicyMode: string | null;
  allowedPeers: string[];
  agentMcpAvailable: boolean;
  responseTimeMs: number;
}

/**
 * Discovered agent record stored in the client-side registry.
 * Discovery data is intentionally kept separate from verification results.
 */
export interface DiscoveredAgentRecord {
  id: string;
  name: string;
  networkName: string;
  frontMan: string;
  description: string;
  manifestUrl: string;
  networkUrl: string;
  source: 'seed' | 'user';
  discoveryStatus: DiscoveryStatus;
  discoveredAt: string;
  capabilities: AgentCapabilities;
  interfaceInfo: AgentInterfaceInfo | null;
  networkIssues: string[];
  lastError?: string;
  rawManifest?: AgentManifest;
  rawNetwork?: AgentNetworkDefinition;
  /** Always starts as 'unverified'; discovery does NOT establish trust or conformance. */
  verificationStatus: VerificationStatus;
}

export interface NormalizedDiscoveryTarget {
  inputUrl: string;
  siteBaseUrl: string;
  manifestUrl: string;
  requestedNetworkName: string | null;
  directNetworkUrl: string | null;
}

export interface DiscoveryResult {
  ok: boolean;
  record?: DiscoveredAgentRecord;
  error?: {
    code: DiscoveryErrorCode;
    message: string;
    detail?: string;
  };
}

export type VerificationLabel =
  | 'Validated'
  | 'Partially validated'
  | 'Unavailable'
  | 'Invalid'
  | 'Not tested';

export type CheckStatus = 'pass' | 'warn' | 'fail' | 'not_tested';

export type CheckSeverity = 'error' | 'warning' | 'info';

export type VerificationDimensionKey = 'description' | 'endpoint' | 'interface' | 'capability';

export interface VerificationCheckResult {
  id: string;
  category: VerificationDimensionKey;
  field: string;
  status: CheckStatus;
  severity: CheckSeverity;
  message: string;
  suggestion?: string;
}

export interface EndpointHealthResult {
  url: string;
  label: string;
  reachable: boolean;
  statusCode: number | null;
  responseTimeMs: number | null;
  contentType: string | null;
  corsHeader: string | null;
  validFormat: boolean;
  error?: string;
  checkedAt: string;
}

export interface CapabilityTestResult {
  capabilityName: string;
  kind: CapabilityKind;
  status: 'passed' | 'failed' | 'untested' | 'unsupported';
  message: string;
  testedAt: string;
  inputUsed?: Record<string, unknown>;
  responseSummary?: string;
}

export interface VerificationDimensionSummary {
  key: VerificationDimensionKey;
  label: string;
  status: VerificationLabel;
  passed: number;
  warnings: number;
  failed: number;
  untested: number;
  score: number | null;
}

export interface VerificationReport {
  id: string;
  targetUrl: string;
  agentName: string;
  networkName: string | null;
  frontMan: string | null;
  description: string;
  overallStatus: VerificationLabel;
  overallScore: number | null;
  scoringFormula: string;
  identityNotice: string;
  checkedAt: string;
  lastSuccessfulCheckAt: string | null;
  descriptionChecks: VerificationCheckResult[];
  endpointChecks: EndpointHealthResult[];
  interfaceChecks: VerificationCheckResult[];
  capabilityTests: CapabilityTestResult[];
  dimensions: VerificationDimensionSummary[];
  rawManifest?: AgentManifest;
  rawNetwork?: AgentNetworkDefinition;
  ssrfBlocked?: boolean;
  errorMessage?: string;
}
