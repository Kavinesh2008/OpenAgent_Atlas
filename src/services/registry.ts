/**
 * OpenAgent Atlas — Client-Side Agent Registry
 *
 * Stores user-discovered agents in browser localStorage alongside a curated
 * seed list. Keeps discovery metadata strictly separate from verification.
 */

import seedData from '../data/seedAgents.json';
import type { DiscoveredAgentRecord } from '../types/wwaw';
import { readLocalJson, writeLocalJson } from './storage';

const REGISTRY_STORAGE_KEY = 'openagent_atlas_registry_v1';

interface SeedEntry {
  id: string;
  name: string;
  networkName: string;
  frontMan: string;
  description: string;
  manifestUrl: string;
  networkUrl: string;
  source: 'seed';
  tags: string[];
}

function seedToRecord(seed: SeedEntry): DiscoveredAgentRecord {
  return {
    id: seed.id,
    name: seed.name,
    networkName: seed.networkName,
    frontMan: seed.frontMan,
    description: seed.description,
    manifestUrl: seed.manifestUrl,
    networkUrl: seed.networkUrl,
    source: 'seed',
    discoveryStatus: 'seed',
    discoveredAt: '',
    capabilities: {
      internalAgents: [],
      localActions: [],
      mcpTools: [],
      externalPeers: [],
      sampleQueries: [],
      tags: seed.tags,
    },
    interfaceInfo: null,
    networkIssues: [],
    verificationStatus: 'unverified',
  };
}

export function getSeedAgents(): DiscoveredAgentRecord[] {
  return (seedData as SeedEntry[]).map(seedToRecord);
}

export function getUserRegistryAgents(): DiscoveredAgentRecord[] {
  return readLocalJson<DiscoveredAgentRecord[]>(REGISTRY_STORAGE_KEY, []);
}

export function listRegistryAgents(): DiscoveredAgentRecord[] {
  const byId = new Map<string, DiscoveredAgentRecord>();
  for (const seed of getSeedAgents()) {
    byId.set(seed.id, seed);
  }
  for (const userEntry of getUserRegistryAgents()) {
    // User-discovered refresh updates the live metadata while preserving 'seed' origin badge if applicable
    const existing = byId.get(userEntry.id);
    byId.set(userEntry.id, {
      ...userEntry,
      source: existing?.source === 'seed' ? 'seed' : 'user',
      verificationStatus: 'unverified',
    });
  }
  return Array.from(byId.values());
}

export function addOrUpdateRegistryAgent(record: DiscoveredAgentRecord): DiscoveredAgentRecord[] {
  const current = getUserRegistryAgents();
  const safeRecord: DiscoveredAgentRecord = {
    ...record,
    verificationStatus: 'unverified',
  };
  const next = current.filter((item) => item.id !== safeRecord.id);
  next.unshift(safeRecord);
  writeLocalJson(REGISTRY_STORAGE_KEY, next);
  return listRegistryAgents();
}

export function getRegistryAgentById(id: string): DiscoveredAgentRecord | undefined {
  return listRegistryAgents().find((item) => item.id === id);
}

export function removeRegistryAgent(id: string): DiscoveredAgentRecord[] {
  const current = getUserRegistryAgents();
  const next = current.filter((item) => item.id !== id);
  writeLocalJson(REGISTRY_STORAGE_KEY, next);
  return listRegistryAgents();
}
