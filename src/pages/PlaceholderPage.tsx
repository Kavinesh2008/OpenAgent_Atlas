import { Link } from 'react-router-dom';
import { ArrowLeft, Construction } from 'lucide-react';

interface PlaceholderPageProps {
  title: string;
  description: string;
  plannedPhase: string;
}

export function PlaceholderPage({ title, description, plannedPhase }: PlaceholderPageProps) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8">
      <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
        <Construction className="h-3.5 w-3.5" />
        Scheduled for {plannedPhase}
      </div>
      <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">{description}</p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-indigo-400 transition hover:text-indigo-300"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Home
      </Link>
    </section>
  );
}
