import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Play,
  Terminal,
  Wrench,
} from 'lucide-react';
import { APP_CONFIG } from '../config/env';
import {
  loadLocalAgentBundle,
  runPublishedAgent,
  type LoadedAgentBundle,
} from '../services/wwawRuntime';
import type { RuntimeRunResult } from '../types/wwaw';

const SAMPLE_QUERIES = [
  'Estimate a standard budget for a 120-person tech hackathon.',
  'Build a 6-hour workshop schedule starting at 09:30.',
  'Create a preparation checklist for a conference in 21 days.',
];

export function AgentDocsPage() {
  const [bundle, setBundle] = useState<LoadedAgentBundle | null>(null);
  const [loadError, setLoadError] = useState<string>('');
  const [query, setQuery] = useState<string>(SAMPLE_QUERIES[0]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RuntimeRunResult | null>(null);

  const [useByok, setUseByok] = useState(false);
  const [routerUrl, setRouterUrl] = useState('https://api.otari.ai/api/v1');
  const [modelName, setModelName] = useState('gpt-4o-mini');
  const [apiKey, setApiKey] = useState('');

  useEffect(() => {
    let active = true;
    loadLocalAgentBundle('event_planner')
      .then((loaded) => {
        if (active) setBundle(loaded);
      })
      .catch((err) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load published agent.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleRun(promptText?: string) {
    if (!bundle) return;
    const text = (promptText ?? query).trim();
    if (promptText !== undefined) setQuery(promptText);
    setRunning(true);
    try {
      const output = await runPublishedAgent(
        bundle,
        text,
        useByok
          ? { routerBaseUrl: routerUrl, modelName, apiKey }
          : null,
      );
      setResult(output);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Published — {APP_CONFIG.specProfile}
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Event Planning Agent & Spec Artifacts
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              OpenAgent Atlas publishes itself as a conforming static agentic site with
              machine-readable artifacts, validated local planning tools, and a browser-native
              runtime.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {[
              { label: 'agent-manifest.json', href: '/agent-manifest.json' },
              { label: 'event_planner.network.json', href: '/event_planner.network.json' },
              { label: 'links.json', href: '/links.json' },
              { label: 'site-actions.js', href: '/site-actions.js' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 font-mono text-slate-200 transition hover:border-indigo-500/50 hover:text-indigo-300"
              >
                {item.label}
                <ExternalLink className="h-3 w-3" />
              </a>
            ))}
          </div>
        </div>

        {loadError && (
          <div className="mt-5 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {loadError}
          </div>
        )}

        {bundle && (
          <div className="mt-6 grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Network ID</p>
              <p className="mt-1 font-mono text-sm font-semibold text-white">
                {bundle.networkName}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Front Agent</p>
              <p className="mt-1 font-mono text-sm font-semibold text-indigo-300">
                {bundle.frontMan}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Registered Tools</p>
              <p className="mt-1 text-sm font-semibold text-white">
                {bundle.manifest.actions?.agentTools.length ?? 0} local actions
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Validation</p>
              <p
                className={`mt-1 text-sm font-semibold ${
                  bundle.validationErrors.length === 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {bundle.validationErrors.length === 0
                  ? 'Valid (0 errors)'
                  : `${bundle.validationErrors.length} error(s)`}
              </p>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-indigo-400" />
            <h2 className="text-lg font-semibold text-white">Test Event Planning Agent</h2>
          </div>

          <button
            type="button"
            onClick={() => setUseByok((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              useByok
                ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300'
                : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-600'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            {useByok ? 'Mode: BYOK Live LLM' : 'Mode: Local Tools (No Key Needed)'}
          </button>
        </div>

        {useByok && (
          <div className="mb-5 grid gap-3 rounded-xl border border-indigo-500/20 bg-slate-950/60 p-4 sm:grid-cols-3">
            <label className="block text-xs text-slate-300">
              Router Base URL (OpenAI-compatible)
              <input
                type="url"
                value={routerUrl}
                onChange={(e) => setRouterUrl(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
              />
            </label>
            <label className="block text-xs text-slate-300">
              Model Name
              <input
                type="text"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
              />
            </label>
            <label className="block text-xs text-slate-300">
              API Key (stays in browser memory only)
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-..."
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
              />
            </label>
          </div>
        )}

        <div className="mb-3 flex flex-wrap gap-2">
          {SAMPLE_QUERIES.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => handleRun(sample)}
              disabled={!bundle || running}
              className="rounded-lg border border-slate-700/80 bg-slate-950/60 px-3 py-1.5 text-left text-xs text-slate-300 transition hover:border-indigo-500/40 hover:text-white disabled:opacity-50"
            >
              {sample}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleRun();
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Describe an event to budget, schedule, or checklist..."
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={!bundle || running}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            {running ? 'Running…' : 'Run Agent'}
          </button>
        </form>

        {result && (
          <div className="mt-6 space-y-4">
            <div
              className={`rounded-xl border p-4 ${
                result.ok
                  ? 'border-emerald-500/25 bg-slate-950/80'
                  : 'border-rose-500/30 bg-rose-950/20'
              }`}
            >
              <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                <span>
                  Front Agent: <code className="text-indigo-300">{result.frontMan}</code>
                </span>
                <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-200">
                  mode: {result.mode}
                </span>
              </div>
              {result.ok ? (
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-200">
                  {result.reply}
                </pre>
              ) : (
                <p className="text-sm text-rose-300">{result.error}</p>
              )}
            </div>

            <details className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <summary className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-300">
                <Terminal className="h-4 w-4 text-indigo-400" />
                Runtime Execution Trace ({result.trace.length} steps)
              </summary>
              <pre className="mt-3 max-h-80 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-300">
                {JSON.stringify(result.trace, null, 2)}
              </pre>
            </details>
          </div>
        )}
      </section>
    </div>
  );
}
