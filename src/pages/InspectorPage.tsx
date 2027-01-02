import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, ShieldCheck } from 'lucide-react';
import { VerificationReportView } from '../components/verification/VerificationReportView';
import { listRegistryAgents } from '../services/registry';
import { verifyAgent } from '../services/verification';
import { getVerificationReport, saveVerificationReport } from '../services/verificationStore';
import type { VerificationReport } from '../types/wwaw';

export function InspectorPage() {
  const [searchParams] = useSearchParams();
  const initialUrl = searchParams.get('url') ?? '';

  const [agents] = useState(() => listRegistryAgents());
  const [urlInput, setUrlInput] = useState(initialUrl || '/agent-manifest.json');
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<VerificationReport | null>(() =>
    initialUrl ? getVerificationReport(initialUrl) : null,
  );

  async function runVerification(target: string) {
    const cleanTarget = target.trim();
    if (!cleanTarget) return;
    setUrlInput(cleanTarget);
    setRunning(true);
    try {
      const previous = getVerificationReport(cleanTarget);
      const result = await verifyAgent(cleanTarget, {
        previousLastSuccessAt: previous?.lastSuccessfulCheckAt ?? null,
      });
      saveVerificationReport(result);
      setReport(result);
    } finally {
      setRunning(false);
    }
  }

  useEffect(() => {
    if (initialUrl && !report) {
      void runVerification(initialUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUrl]);

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" />
          MVP Profile 0.3 Technical Auditor
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Agent Verification Dashboard
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-300">
          Validate any published agent description against MVP Profile 0.3, check endpoint health
          and CORS visibility, verify interface compatibility, and run safe read-only capability
          tests. Remote third-party code is never auto-executed.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runVerification(urlInput);
          }}
          className="mt-5 flex flex-col gap-3 sm:flex-row"
        >
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.com/agent-manifest.json or /agent-manifest.json"
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={running}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
          >
            {running ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            {running ? 'Verifying…' : 'Verify Agent'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <span className="self-center text-slate-400">Registered targets:</span>
          {agents.map((agent) => (
            <button
              key={agent.id}
              type="button"
              disabled={running}
              onClick={() => void runVerification(agent.manifestUrl)}
              className="rounded-lg border border-slate-700 bg-slate-950/60 px-2.5 py-1 text-slate-300 transition hover:border-indigo-500/40 hover:text-white disabled:opacity-50"
            >
              {agent.name}
            </button>
          ))}
        </div>
      </section>

      {!report && !running && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-10 text-center">
          <p className="text-sm text-slate-300">
            Select a registered agent above or enter a public HTTPS manifest URL to run full
            technical verification.
          </p>
        </section>
      )}

      {report && (
        <VerificationReportView
          report={report}
          running={running}
          onRerun={() => void runVerification(report.targetUrl)}
        />
      )}
    </div>
  );
}
