import { Link } from 'react-router-dom';
import { ArrowRight, Globe, Network, ShieldCheck, Sparkles } from 'lucide-react';
import { APP_CONFIG } from '../config/env';

const PILLARS = [
  {
    icon: Globe,
    title: 'Discover',
    description:
      'Browse independently published agentic websites or add any public HTTPS manifest URL.',
  },
  {
    icon: ShieldCheck,
    title: 'Verify',
    description:
      'Inspect agent-manifest.json, links.json, CORS headers, and MVP Profile 0.3 conformance.',
  },
  {
    icon: Network,
    title: 'Connect',
    description:
      'Enforce Consent Before Contact before loading cross-origin peer agent networks in the browser.',
  },
  {
    icon: Sparkles,
    title: 'Collaborate',
    description:
      'Coordinate multiple independent agents directly in your browser using your own LLM router.',
  },
] as const;

export function HomePage() {
  return (
    <div className="space-y-14">
      <section className="rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/50 p-8 sm:p-12">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Foundation Ready — {APP_CONFIG.specProfile}
        </div>
        <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-white sm:text-5xl">
          Discover. Verify. Connect. Collaborate.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
          {APP_CONFIG.name} is an open discovery, verification, and interoperability platform
          for independently published AI agents on the Worldwide Agentic Web.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            to="/inspector"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
          >
            Open Inspector
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/directory"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
          >
            Browse Directory
          </Link>
        </div>
      </section>

      <section aria-labelledby="pillars-heading">
        <h2 id="pillars-heading" className="mb-5 text-lg font-semibold text-white">
          Platform Pillars
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map(({ icon: Icon, title, description }) => (
            <article
              key={title}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 transition hover:border-slate-700"
            >
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-white">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
