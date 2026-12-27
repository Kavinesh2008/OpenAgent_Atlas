/**
 * Starter TypeScript interfaces for Worldwide Agentic Web (MVP Profile 0.3).
 *
 * NOTE: Exact nested schema fields from cognizant-ai-labs/agentic-web
 * (docs/worldwide_agentic_web_mvp_spec.md and examples/) must be verified
 * directly against the raw repository before implementing discovery/validation.
 */

export interface AgentManifest {
  [key: string]: unknown;
  name?: string;
  description?: string;
  front_man?: string;
}

export interface AgentNetworkDefinition {
  [key: string]: unknown;
  llm_config?: Record<string, unknown>;
  tools?: unknown[];
}

export interface PeerLinksMap {
  [slotName: string]: string;
}

export interface DirectoryAgentEntry {
  id: string;
  name: string;
  url: string;
  description: string;
  source: 'seed' | 'user';
}
