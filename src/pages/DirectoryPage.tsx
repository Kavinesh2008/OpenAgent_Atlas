import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { discoverAgent } from '../services/discovery';
import {
  addOrUpdateRegistryAgent,
  listRegistryAgents,
  removeRegistryAgent,
} from '../services/registry';
import type { DiscoveredAgentRecord } from '../types/wwaw';

export function DirectoryPage() {
  const [agents, setAgents] = useState<DiscoveredAgentRecord[]>(() => listRegistryAgents());
  const [urlInput, setUrlInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [discovering, setDiscovering] = useState(false);
  const [activeRefreshId, setActiveRefreshId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<{ code: string; message: string } | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedAgent = agents.find((a) => a.id === selectedId) ?? null;

  const filteredAgents = agents.filter((agent) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      agent.name.toLowerCase().includes(q) ||
      agent.networkName.toLowerCase().includes(q) ||
      agent.description.toLowerCase().includes(q) ||
      agent.manifestUrl.toLowerCase().includes(q) ||
      agent.capabilities.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  async function handleDiscover(targetUrl: string, refreshId?: string) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDiscovering(true);
    setActiveRefreshId(refreshId ?? null);
    try {
      const result = await discoverAgent(targetUrl);
      if (!result.ok || !result.record) {
        setErrorMsg({
          code: result.error?.code ?? 'DISCOVERY_ERROR',
          message: result.error?.message ?? 'Could not discover agent at the provided URL.',
        });
        return;
      }
      const updated = addOrUpdateRegistryAgent(result.record);
      setAgents(updated);
      setSelectedId(result.record.id);
      setUrlInput('');
      setSuccessMsg(
        `Discovered "${result.record.name}" (${result.record.networkName}) in ${result.record.interfaceInfo?.responseTimeMs ?? 0}ms. Marked as unverified until conformance validation runs.`,
      );
    } finally {
      setDiscovering(false);
      setActiveRefreshId(null);
    }
  }

  function handleRemove(id: string) {
    const updated = removeRegistryAgent(id);
    setAgents(updated);
    if (selectedId === id) setSelectedId(null);
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Agent Discovery &amp; Registry
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-300">
          Discover independently published Worldwide Agentic Web sites directly from your browser
          using <code className="text-indigo-300">agent-manifest.json</code> and{' '}
          <code className="text-indigo-300">*.network.json</code>. Discovered entries are stored
          locally in <code className="text-slate-200">localStorage</code> and remain{' '}
          <strong className="text-amber-300">unverified</strong> until validated.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleDiscover(urlInput);
          }}
          className="mt-5 flex flex-col gap-3 sm:flex-row"
        >
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.com/agent-manifest.json or /network_name"
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={discovering}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
          >
            {discovering && !activeRefreshId ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Globe className="h-4 w-4" />
            )}
            Discover Agent
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <span className="self-center text-slate-400">Quick discover:</span>
          {[
            { label: 'Atlas Event Planner', url: '/agent-manifest.json' },
            { label: 'Agent Customs', url: 'https://montbaga.github.io/agent-customs/agent-manifest.json' },
            { label: 'Shutdown Clerk', url: 'https://shutdown-clerk.pages.dev/agent-manifest.json' },
            { label: 'FinTruth Peer', url: 'https://fintruth-peer.vercel.app/fintruth_peer' },
          ].map((preset) => (
            <button
              key={preset.url}
              type="button"
              disabled={discovering}
              onClick={() => handleDiscover(preset.url)}
              className="rounded-lg border border-slate-700 bg-slate-950/60 px-2.5 py-1 text-slate-300 transition hover:border-indigo-500/40 hover:text-white disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <span className="mr-2 rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[11px] text-rose-200">
                {errorMsg.code}
              </span>
              {errorMsg.message}
            </div>
          </div>
        )}

        {successMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-white">
              Registered Agents ({filteredAgents.length})
            </h2>
            <div className="relative w-56">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter agents..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-9 pr-3 text-xs text-white outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {filteredAgents.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 text-center text-sm text-slate-400">
              No agents match your filter.
            </div>
          ) : (
            filteredAgents.map((agent) => {
              const isSelected = selectedId === agent.id;
              return (
                <article
                  key={agent.id}
                  onClick={() => setSelectedId(agent.id)}
                  className={`cursor-pointer rounded-2xl border p-5 transition ${
                    isSelected
                      ? 'border-indigo-500/60 bg-indigo-950/20'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-white">{agent.name}</h3>
                      <p className="font-mono text-xs text-indigo-300">
                        {agent.networkName} / {agent.frontMan}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-medium">
                      <span
                        className={`rounded-full px-2.5 py-0.5 ${
                          agent.discoveryStatus === 'discovered'
                            ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                            : 'border border-slate-700 bg-slate-800 text-slate-300'
                        }`}
                      >
                        {agent.discoveryStatus === 'discovered' ? 'Discovered' : 'Seeded'}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-amber-300">
                        <ShieldAlert className="h-3 w-3" />
                        {agent.verificationStatus}
                      </span>
                    </div>
                  </div>

                  <p className="mt-2 text-sm text-slate-300">{agent.description}</p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
                    <span className="truncate font-mono">{agent.manifestUrl}</span>
                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        disabled={discovering}
                        onClick={() => handleDiscover(agent.manifestUrl, agent.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-slate-200 transition hover:border-indigo-500/50 hover:text-white disabled:opacity-50"
                      >
                        {activeRefreshId === agent.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3 w-3" />
                        )}
                        Fetch Live
                      </button>
                      {agent.source === 'user' && (
                        <button
                          type="button"
                          onClick={() => handleRemove(agent.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-rose-300 transition hover:bg-rose-500/20"
                          title="Remove from local registry"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        <aside className="lg:col-span-2">
          <div className="sticky top-20 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            {!selectedAgent ? (
              <div className="py-10 text-center text-sm text-slate-400">
                Select an agent card or discover a URL to inspect extracted metadata, capabilities,
                and interfaces.
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold text-white">{selectedAgent.name}</h3>
                  <p className="mt-0.5 break-all font-mono text-[11px] text-slate-400">
                    ID: {selectedAgent.id}
                  </p>
                </div>

                <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-200">
                  <strong>Verification status: {selectedAgent.verificationStatus}.</strong>{' '}
                  Discovery parses untrusted public JSON strictly as data and does not imply trust
                  or full spec conformance.
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to={`/capabilities?agent=${encodeURIComponent(selectedAgent.id)}`}
                    className="inline-flex items-center justify-center rounded-xl bg-indigo-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-400"
                  >
                    Capabilities
                  </Link>
                  <Link
                    to={`/inspector?url=${encodeURIComponent(selectedAgent.manifestUrl)}`}
                    className="inline-flex items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                  >
                    Verify Agent
                  </Link>
                </div>

                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Manifest</dt>
                    <dd className="truncate text-right">
                      <a
                        href={selectedAgent.manifestUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-indigo-300 hover:underline"
                      >
                        open <ExternalLink className="h-3 w-3" />
                      </a>
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Network JSON</dt>
                    <dd className="truncate text-right">
                      <a
                        href={selectedAgent.networkUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-indigo-300 hover:underline"
                      >
                        open <ExternalLink className="h-3 w-3" />
                      </a>
                    </dd>
                  </div>
                  {selectedAgent.interfaceInfo && (
                    <>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-400">Peer Policy</dt>
                        <dd className="font-mono text-slate-200">
                          {selectedAgent.interfaceInfo.peerPolicyMode ?? 'not declared'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-400">Deployment Mode</dt>
                        <dd className="font-mono text-slate-200">
                          {selectedAgent.interfaceInfo.deploymentMode ?? 'unknown'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-400">Latency</dt>
                        <dd className="font-mono text-slate-200">
                          {selectedAgent.interfaceInfo.responseTimeMs} ms
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-400">Discovered At</dt>
                        <dd className="font-mono text-slate-200">
                          {selectedAgent.discoveredAt
                            ? new Date(selectedAgent.discoveredAt).toLocaleString()
                            : 'Not yet fetched'}
                        </dd>
                      </div>
                    </>
                  )}
                </dl>

                {selectedAgent.capabilities.internalAgents.length > 0 && (
                  <div>
                    <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Internal Agents ({selectedAgent.capabilities.internalAgents.length})
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedAgent.capabilities.internalAgents.map((a) => (
                        <span
                          key={a}
                          className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-200"
                        >
                          {a}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedAgent.capabilities.localActions.length > 0 && (
                  <div>
                    <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Local Site Actions ({selectedAgent.capabilities.localActions.length})
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedAgent.capabilities.localActions.map((tool) => (
                        <span
                          key={tool}
                          className="rounded bg-indigo-500/15 px-2 py-0.5 font-mono text-[11px] text-indigo-300"
                        >
                          {tool}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedAgent.capabilities.externalPeers.length > 0 && (
                  <div>
                    <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      External Peer References ({selectedAgent.capabilities.externalPeers.length})
                    </h4>
                    <ul className="space-y-1 text-[11px] font-mono text-slate-300">
                      {selectedAgent.capabilities.externalPeers.map((peer) => (
                        <li key={peer} className="break-all">
                          {peer}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedAgent.networkIssues.length > 0 && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                    <strong>Structural issues noted:</strong>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      {selectedAgent.networkIssues.map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedAgent.rawManifest && (
                  <details className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <summary className="cursor-pointer text-xs font-semibold text-slate-300">
                      Raw agent-manifest.json
                    </summary>
                    <pre className="mt-2 max-h-60 overflow-auto font-mono text-[10px] text-slate-300">
                      {JSON.stringify(selectedAgent.rawManifest, null, 2)}
                    </pre>
                  </details>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
