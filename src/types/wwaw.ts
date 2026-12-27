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
