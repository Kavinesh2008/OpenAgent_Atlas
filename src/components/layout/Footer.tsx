import { APP_CONFIG } from '../../config/env';

export function Footer() {
  return (
    <footer className="border-t border-slate-800/80 bg-slate-950/80">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-slate-400 sm:flex-row sm:px-6">
        <p>
          {APP_CONFIG.name} v{APP_CONFIG.version} — Discover. Verify. Connect. Collaborate.
        </p>
        <p>
          Built for the Cognizant Open Agentic Web Challenge ({APP_CONFIG.specProfile})
        </p>
      </div>
    </footer>
  );
}
