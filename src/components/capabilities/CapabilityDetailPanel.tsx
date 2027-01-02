import { Link } from 'react-router-dom';
import { ExternalLink, Info, ShieldAlert, X } from 'lucide-react';
import type { DiscoveredAgentRecord, ExtractedCapability } from '../../types/wwaw';

interface CapabilityDetailPanelProps {
  agent: DiscoveredAgentRecord;
  capability: ExtractedCapability | null;
  onClearCapability: () => void;
}

export function CapabilityDetailPanel({
  agent,
  capability,
  onClearCapability,
}: CapabilityDetailPanelProps) {
  return (
    <div className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-indigo-300">
            {capability ? 'Capability Detail' : 'Agent Detail'}
          </p>
          <h3 className="mt-0.5 break-all font-mono text-base font-semibold text-white">
            {capability ? capability.name : agent.name}
          </h3>
          {capability && (
            <p className="mt-0.5 text-xs text-slate-400">
              Published by <span className="text-slate-200">{agent.name}</span>
            </p>
          )}
        </div>
        {capability && (
          <button
            type="button"
            onClick={onClearCapability}
            className="rounded-lg border border-slate-700 p-1.5 text-slate-400 transition hover:border-slate-500 hover:text-white"
            aria-label="Back to agent summary"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 text-[11px] font-medium">
        <span
          className={`rounded-full px-2.5 py-0.5 ${
            agent.discoveryStatus === 'discovered'
              ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border border-slate-700 bg-slate-800 text-slate-300'
          }`}
        >
          {agent.discoveryStatus === 'discovered' ? 'Discovered Live' : 'Seeded (Unfetched)'}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-amber-300">
          <ShieldAlert className="h-3 w-3" />
          {agent.verificationStatus}
        </span>
        {capability && (
          <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-indigo-300">
            {capability.category}
          </span>
        )}
      </div>

      {capability ? (
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-300">{capability.description}</p>

          <dl className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-400">Interface</dt>
              <dd className="text-right font-mono text-slate-200">{capability.interfaceType}</dd>
            </div>
            {capability.endpoint && (
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-slate-400">Endpoint / Ref</dt>
                <dd className="break-all text-right font-mono text-indigo-300">
                  {capability.endpoint}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <dt className="text-slate-400">Required Inputs</dt>
              <dd className="text-right font-mono text-slate-200">
                {capability.requiredInputs.length > 0
                  ? capability.requiredInputs.join(', ')
                  : 'None declared'}
              </dd>
            </div>
          </dl>

          <div>
            <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Supported Operations ({capability.operations.length})
            </h4>
            {capability.operations.length === 0 ? (
              <p className="text-xs text-slate-400">No sub-operations advertised.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {capability.operations.map((op) => (
                  <span
                    key={op}
                    className="break-all rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[11px] text-slate-200"
                  >
                    {op}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Input Requirements ({capability.inputParameters.length})
            </h4>
            {capability.inputParameters.length === 0 ? (
              <p className="text-xs text-slate-400">
                No input parameters schema advertised in the published definition.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-950/80 text-slate-400">
                    <tr>
                      <th className="px-2.5 py-2 font-medium">Field</th>
                      <th className="px-2.5 py-2 font-medium">Type</th>
                      <th className="px-2.5 py-2 font-medium">Required</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 bg-slate-950/40">
                    {capability.inputParameters.map((param) => (
                      <tr key={param.name}>
                        <td className="px-2.5 py-2 align-top">
                          <span className="font-mono font-semibold text-white">{param.name}</span>
                          {param.description && (
                            <p className="mt-0.5 text-slate-400">{param.description}</p>
                          )}
                          {param.enumValues && param.enumValues.length > 0 && (
                            <p className="mt-0.5 font-mono text-[10px] text-indigo-300">
                              enum: {param.enumValues.join(' | ')}
                            </p>
                          )}
                          {(param.minimum !== undefined || param.maximum !== undefined) && (
                            <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                              range: {param.minimum ?? '-∞'} .. {param.maximum ?? '∞'}
                            </p>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-top font-mono text-slate-300">
                          {param.type}
                        </td>
                        <td className="px-2.5 py-2 align-top">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              param.required
                                ? 'bg-rose-500/15 text-rose-300'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {param.required ? 'Yes' : 'No'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
            <h4 className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Info className="h-3.5 w-3.5" />
              Output Information
            </h4>
            <p className="text-slate-300">{capability.outputInfo}</p>
          </div>

          {Object.keys(capability.metadata).length > 0 && (
            <div>
              <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Advertised Metadata
              </h4>
              <dl className="grid grid-cols-1 gap-1.5 text-[11px]">
                {Object.entries(capability.metadata).map(([k, v]) => (
                  <div
                    key={k}
                    className="flex justify-between gap-2 rounded-lg bg-slate-950/60 px-2.5 py-1.5"
                  >
                    <dt className="font-mono text-slate-400">{k}</dt>
                    <dd className="break-all font-mono text-slate-200">{String(v)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {capability.inputSchema && (
            <details className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <summary className="cursor-pointer text-xs font-semibold text-slate-300">
                Raw Input JSON Schema
              </summary>
              <pre className="mt-2 max-h-56 overflow-auto font-mono text-[10px] text-slate-300">
                {JSON.stringify(capability.inputSchema, null, 2)}
              </pre>
            </details>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-300">{agent.description}</p>

          <dl className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Network ID</dt>
              <dd className="font-mono text-slate-200">{agent.networkName}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Front Agent</dt>
              <dd className="font-mono text-indigo-300">{agent.frontMan}</dd>
            </div>
            {agent.interfaceInfo && (
              <>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Deployment</dt>
                  <dd className="font-mono text-slate-200">
                    {agent.interfaceInfo.deploymentMode ?? 'not declared'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Peer Policy</dt>
                  <dd className="font-mono text-slate-200">
                    {agent.interfaceInfo.peerPolicyMode ?? 'not declared'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">LLM Router Hint</dt>
                  <dd className="break-all text-right font-mono text-slate-200">
                    {agent.interfaceInfo.routerBaseUrl ?? 'not declared'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Public MCP Facade</dt>
                  <dd className="font-mono text-slate-200">
                    {agent.interfaceInfo.agentMcpAvailable ? 'Available' : 'Unavailable'}
                  </dd>
                </div>
              </>
            )}
          </dl>

          {agent.capabilities.sampleQueries.length > 0 && (
            <div>
              <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Advertised Sample Queries
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-300">
                {agent.capabilities.sampleQueries.map((q) => (
                  <li
                    key={q}
                    className="rounded-lg border border-slate-800 bg-slate-950/50 px-2.5 py-1.5"
                  >
                    “{q}”
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="border-t border-slate-800/80 pt-3">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Published Description References
        </p>
        <div className="flex flex-wrap gap-2 text-xs">
          <a
            href={agent.manifestUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 font-mono text-[11px] text-indigo-300 transition hover:border-indigo-500/50"
          >
            agent-manifest.json
            <ExternalLink className="h-3 w-3" />
          </a>
          <a
            href={agent.networkUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 font-mono text-[11px] text-indigo-300 transition hover:border-indigo-500/50"
          >
            network.json
            <ExternalLink className="h-3 w-3" />
          </a>
          <Link
            to={`/inspector?url=${encodeURIComponent(agent.manifestUrl)}`}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            Run Verification
          </Link>
        </div>
      </div>
    </div>
  );
}
