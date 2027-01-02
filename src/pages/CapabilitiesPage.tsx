import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpDown,
  ExternalLink,
  Filter,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { CapabilityCard } from '../components/capabilities/CapabilityCard';
import { CapabilityDetailPanel } from '../components/capabilities/CapabilityDetailPanel';
import {
  filterAndSortAgents,
  getAgentCapabilityList,
  getAvailableAgentTags,
  getAvailableCapabilityCategories,
} from '../services/capabilities';
import { discoverAgent } from '../services/discovery';
import { addOrUpdateRegistryAgent, listRegistryAgents } from '../services/registry';
import type { DiscoveredAgentRecord, ExtractedCapability } from '../types/wwaw';

export function CapabilitiesPage() {
  const [searchParams] = useSearchParams();
  const initialAgentId = searchParams.get('agent');

  const [agents, setAgents] = useState<DiscoveredAgentRecord[]>(() => listRegistryAgents());
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedTag, setSelectedTag] = useState('all');
  const [sortOrder, setSortOrder] = useState<'name-asc' | 'name-desc'>('name-asc');
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(initialAgentId);
  const [selectedCapability, setSelectedCapability] = useState<ExtractedCapability | null>(null);
  const [fetchingId, setFetchingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const categories = useMemo(() => getAvailableCapabilityCategories(agents), [agents]);
  const tags = useMemo(() => getAvailableAgentTags(agents), [agents]);

  const filteredAgents = useMemo(
    () =>
      filterAndSortAgents(agents, {
        query,
        category: selectedCategory,
        tag: selectedTag,
        sortOrder,
      }),
    [agents, query, selectedCategory, selectedTag, sortOrder],
  );

  const activeAgent = useMemo(() => {
    if (selectedAgentId) {
      const found = filteredAgents.find((a) => a.id === selectedAgentId);
      if (found) return found;
    }
    return filteredAgents[0] ?? null;
  }, [filteredAgents, selectedAgentId]);

  const activeCapabilities = useMemo(
    () => (activeAgent ? getAgentCapabilityList(activeAgent) : []),
    [activeAgent],
  );

  async function handleFetchCapabilities(agent: DiscoveredAgentRecord) {
    setErrorMsg(null);
    setFetchingId(agent.id);
    try {
      const res = await discoverAgent(agent.manifestUrl);
      if (!res.ok || !res.record) {
        setErrorMsg(res.error?.message ?? `Could not fetch capabilities for ${agent.name}.`);
        return;
      }
      const updated = addOrUpdateRegistryAgent(res.record);
      setAgents(updated);
      setSelectedAgentId(res.record.id);
      setSelectedCapability(null);
    } finally {
      setFetchingId(null);
    }
  }

  function handleSelectAgent(agentId: string) {
    setSelectedAgentId(agentId);
    setSelectedCapability(null);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              Spec-Grounded Extraction
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Agent Capability Explorer
            </h1>
            <p className="mt-2 max-w-3xl text-sm text-slate-300">
              Explore operations, input schemas, and interfaces genuinely advertised in each
              agent’s published <code className="text-indigo-300">agent-manifest.json</code> and{' '}
              <code className="text-indigo-300">*.network.json</code>. Nothing is inferred or
              fabricated.
            </p>
          </div>
          <Link
            to="/directory"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-indigo-500/50 hover:text-white"
          >
            Add Agent in Directory
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-6 grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search agent name, description, or capability..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white outline-none focus:border-indigo-500"
            />
          </div>

          <label className="relative md:col-span-3">
            <span className="sr-only">Filter by capability category</span>
            <Filter className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full appearance-none rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white outline-none focus:border-indigo-500"
            >
              <option value="all">All Capability Types</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="md:col-span-2">
            <span className="sr-only">Filter by metadata tag</span>
            <select
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
            >
              <option value="all">All Tags</option>
              {tags.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'name-asc' ? 'name-desc' : 'name-asc'))}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm font-medium text-slate-200 transition hover:border-indigo-500/50 md:col-span-2"
          >
            <ArrowUpDown className="h-4 w-4 text-indigo-400" />
            {sortOrder === 'name-asc' ? 'A → Z' : 'Z → A'}
          </button>
        </div>

        {errorMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </div>
        )}
      </section>

      {filteredAgents.length === 0 ? (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-10 text-center">
          <p className="text-sm text-slate-300">
            No registered agents match your current search or filter criteria.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedCategory('all');
              setSelectedTag('all');
            }}
            className="mt-4 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-indigo-500/50"
          >
            Reset Filters
          </button>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Registered agents list */}
          <div className="space-y-3 lg:col-span-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Agents ({filteredAgents.length})
            </h2>
            {filteredAgents.map((agent) => {
              const capCount = getAgentCapabilityList(agent).length;
              const isActive = activeAgent?.id === agent.id;
              return (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => handleSelectAgent(agent.id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition ${
                    isActive
                      ? 'border-indigo-500/60 bg-indigo-950/25'
                      : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-white">{agent.name}</p>
                    <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                      {capCount}
                    </span>
                  </div>
                  <p className="mt-1 truncate font-mono text-[11px] text-indigo-300">
                    {agent.networkName}
                  </p>
                  <p className="mt-1.5 line-clamp-2 text-[11px] text-slate-400">
                    {agent.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Middle: Capability cards for active agent */}
          <div className="space-y-4 lg:col-span-5">
            {activeAgent && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-white">{activeAgent.name}</h2>
                    <p className="text-xs text-slate-400">
                      {activeCapabilities.length} advertised capabilit
                      {activeCapabilities.length === 1 ? 'y' : 'ies'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={fetchingId === activeAgent.id}
                    onClick={() => handleFetchCapabilities(activeAgent)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-indigo-500/50 hover:text-white disabled:opacity-50"
                  >
                    {fetchingId === activeAgent.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    {activeAgent.discoveryStatus === 'discovered'
                      ? 'Refresh Live'
                      : 'Fetch Live Capabilities'}
                  </button>
                </div>

                {activeCapabilities.length === 0 ? (
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 text-center">
                    <p className="text-sm text-slate-300">
                      No capability definitions have been loaded yet for this agent.
                    </p>
                    <p className="mt-1.5 text-xs text-slate-400">
                      OpenAgent Atlas never invents capabilities for unfetched seed entries. Fetch
                      its published manifest and network JSON to inspect real capabilities.
                    </p>
                    <button
                      type="button"
                      disabled={fetchingId === activeAgent.id}
                      onClick={() => handleFetchCapabilities(activeAgent)}
                      className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
                    >
                      {fetchingId === activeAgent.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      Fetch Published Description
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                    {activeCapabilities.map((cap) => (
                      <CapabilityCard
                        key={cap.id}
                        capability={cap}
                        isSelected={selectedCapability?.id === cap.id}
                        onSelect={setSelectedCapability}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right: Detail Panel */}
          <aside className="lg:col-span-4">
            {activeAgent && (
              <div className="lg:sticky lg:top-20">
                <CapabilityDetailPanel
                  agent={activeAgent}
                  capability={selectedCapability}
                  onClearCapability={() => setSelectedCapability(null)}
                />
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
