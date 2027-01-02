import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  XCircle,
} from 'lucide-react';
import type {
  CapabilityTestResult,
  CheckStatus,
  VerificationCheckResult,
  VerificationLabel,
  VerificationReport,
} from '../../types/wwaw';

interface VerificationReportViewProps {
  report: VerificationReport;
  running: boolean;
  onRerun: () => void;
}

const LABEL_STYLE: Record<VerificationLabel, string> = {
  Validated: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  'Partially validated': 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  Unavailable: 'border-slate-600 bg-slate-800 text-slate-300',
  Invalid: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  'Not tested': 'border-slate-700 bg-slate-800/70 text-slate-400',
};

const CHECK_ICON: Record<CheckStatus, typeof CheckCircle2> = {
  pass: CheckCircle2,
  warn: AlertTriangle,
  fail: XCircle,
  not_tested: Clock,
};

const CHECK_COLOR: Record<CheckStatus, string> = {
  pass: 'text-emerald-400',
  warn: 'text-amber-400',
  fail: 'text-rose-400',
  not_tested: 'text-slate-400',
};

const CAP_STATUS_STYLE: Record<CapabilityTestResult['status'], string> = {
  passed: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  failed: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  unsupported: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  untested: 'border-slate-700 bg-slate-800 text-slate-300',
};

function ChecksList({ title, checks }: { title: string; checks: VerificationCheckResult[] }) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <h3 className="mb-3 text-sm font-semibold text-white">
        {title} ({checks.length})
      </h3>
      {checks.length === 0 ? (
        <p className="text-xs text-slate-400">No checks recorded for this section.</p>
      ) : (
        <ul className="divide-y divide-slate-800/70">
          {checks.map((chk) => {
            const Icon = CHECK_ICON[chk.status];
            return (
              <li key={chk.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${CHECK_COLOR[chk.status]}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded bg-slate-950 px-1.5 py-0.5 font-mono text-[11px] text-indigo-300">
                      {chk.field}
                    </code>
                    <span className="text-[10px] uppercase tracking-wider text-slate-500">
                      {chk.severity}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-200">{chk.message}</p>
                  {chk.suggestion && (
                    <p className="mt-1 text-[11px] text-amber-200/90">
                      <strong>Fix:</strong> {chk.suggestion}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function VerificationReportView({
  report,
  running,
  onRerun,
}: VerificationReportViewProps) {
  const OverallIcon =
    report.overallStatus === 'Validated'
      ? ShieldCheck
      : report.overallStatus === 'Invalid'
        ? ShieldX
        : ShieldAlert;

  return (
    <div className="space-y-6">
      {/* Summary Header */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${LABEL_STYLE[report.overallStatus]}`}
              >
                <OverallIcon className="h-3.5 w-3.5" />
                {report.overallStatus}
              </span>
              {report.overallScore !== null && (
                <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 font-mono text-xs font-semibold text-white">
                  Technical Score: {report.overallScore}/100
                </span>
              )}
              {report.ssrfBlocked && (
                <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-xs font-semibold text-rose-300">
                  SSRF Guard Blocked
                </span>
              )}
            </div>
            <h2 className="mt-3 text-xl font-bold text-white">{report.agentName}</h2>
            <p className="mt-1 text-sm text-slate-300">{report.description}</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-400">
              <span>
                Target: <code className="text-slate-200">{report.targetUrl}</code>
              </span>
              {report.networkName && (
                <span>
                  Network: <code className="text-indigo-300">{report.networkName}</code>
                </span>
              )}
              {report.frontMan && (
                <span>
                  Front Agent: <code className="text-indigo-300">{report.frontMan}</code>
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={running}
            onClick={onRerun}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${running ? 'animate-spin' : ''}`} />
            Run Verification Again
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
          <span>Last checked: {new Date(report.checkedAt).toLocaleString()}</span>
          <span>
            Last successful check:{' '}
            {report.lastSuccessfulCheckAt
              ? new Date(report.lastSuccessfulCheckAt).toLocaleString()
              : 'None yet'}
          </span>
        </div>

        <div className="mt-4 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-200">
          <strong>Identity vs. Technical Validation:</strong> {report.identityNotice}
        </div>
      </section>

      {/* Dimension Score Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {report.dimensions.map((dim) => (
          <article
            key={dim.key}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-300">{dim.label}</p>
              <span className="font-mono text-sm font-bold text-white">
                {dim.score !== null ? `${dim.score}%` : '—'}
              </span>
            </div>
            <span
              className={`mt-2 inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${LABEL_STYLE[dim.status]}`}
            >
              {dim.status}
            </span>
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400">
              <span className="text-emerald-400">{dim.passed} pass</span>
              <span className="text-amber-400">{dim.warnings} warn</span>
              <span className="text-rose-400">{dim.failed} fail</span>
              <span>{dim.untested} untested</span>
            </div>
          </article>
        ))}
      </section>

      <p className="rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-2.5 text-[11px] text-slate-400">
        <strong className="text-slate-300">Scoring formula:</strong> {report.scoringFormula}
      </p>

      {/* Endpoint Health Table */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <h3 className="mb-3 text-sm font-semibold text-white">
          Endpoint Health Checks ({report.endpointChecks.length})
        </h3>
        {report.endpointChecks.length === 0 ? (
          <p className="text-xs text-slate-400">No endpoints were probed.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2 pr-3 font-medium">Artifact</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium">HTTP</th>
                  <th className="py-2 pr-3 font-medium">Latency</th>
                  <th className="py-2 pr-3 font-medium">CORS</th>
                  <th className="py-2 font-medium">Format / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {report.endpointChecks.map((ep) => (
                  <tr key={ep.url}>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-indigo-300">
                      {ep.label}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          ep.reachable && ep.validFormat
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                            : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        {ep.reachable ? (ep.validFormat ? 'OK' : 'Bad Format') : 'Unreachable'}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-200">
                      {ep.statusCode ?? '—'}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-300">
                      {ep.responseTimeMs !== null ? `${ep.responseTimeMs} ms` : '—'}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-300">
                      {ep.corsHeader ?? 'Not exposed'}
                    </td>
                    <td className="py-2.5 text-[11px] text-slate-300">
                      {ep.error ? (
                        <span className="text-rose-300">{ep.error}</span>
                      ) : (
                        ep.contentType ?? 'Valid'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChecksList title="Description Validation Checks" checks={report.descriptionChecks} />
        <ChecksList title="Interface Compatibility Checks" checks={report.interfaceChecks} />
      </div>

      {/* Capability Tests */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <h3 className="mb-3 text-sm font-semibold text-white">
          Safe Capability Interface Tests ({report.capabilityTests.length})
        </h3>
        {report.capabilityTests.length === 0 ? (
          <p className="text-xs text-slate-400">
            No testable local actions, MCP servers, or peer network links were declared.
          </p>
        ) : (
          <ul className="divide-y divide-slate-800/70">
            {report.capabilityTests.map((cap) => (
              <li key={`${cap.kind}::${cap.capabilityName}`} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="break-all font-mono text-xs font-semibold text-white">
                      {cap.capabilityName}
                    </code>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                      {cap.kind}
                    </span>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${CAP_STATUS_STYLE[cap.status]}`}
                  >
                    {cap.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-300">{cap.message}</p>
                {cap.responseSummary && (
                  <p className="mt-1 font-mono text-[11px] text-emerald-300">
                    Response: {cap.responseSummary}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Raw JSON Inspectors */}
      {(report.rawManifest || report.rawNetwork) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {report.rawManifest && (
            <details className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <summary className="cursor-pointer text-xs font-semibold text-slate-300">
                Raw agent-manifest.json
              </summary>
              <pre className="mt-3 max-h-72 overflow-auto font-mono text-[10px] text-slate-300">
                {JSON.stringify(report.rawManifest, null, 2)}
              </pre>
            </details>
          )}
          {report.rawNetwork && (
            <details className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <summary className="cursor-pointer text-xs font-semibold text-slate-300">
                Raw Network JSON
              </summary>
              <pre className="mt-3 max-h-72 overflow-auto font-mono text-[10px] text-slate-300">
                {JSON.stringify(report.rawNetwork, null, 2)}
              </pre>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
