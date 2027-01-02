import { Bot, ChevronRight, Globe, Plug, Wrench } from 'lucide-react';
import type { ExtractedCapability } from '../../types/wwaw';

interface CapabilityCardProps {
  capability: ExtractedCapability;
  isSelected: boolean;
  onSelect: (capability: ExtractedCapability) => void;
}

const KIND_STYLE: Record<
  ExtractedCapability['kind'],
  { icon: typeof Bot; badgeClass: string }
> = {
  agent: {
    icon: Bot,
    badgeClass: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300',
  },
  site_action: {
    icon: Wrench,
    badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  },
  mcp_tool: {
    icon: Plug,
    badgeClass: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  },
  peer_network: {
    icon: Globe,
    badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  },
};

export function CapabilityCard({ capability, isSelected, onSelect }: CapabilityCardProps) {
  const { icon: Icon, badgeClass } = KIND_STYLE[capability.kind];

  return (
    <button
      type="button"
      onClick={() => onSelect(capability)}
      className={`group flex w-full flex-col rounded-2xl border p-4 text-left transition ${
        isSelected
          ? 'border-indigo-500/70 bg-indigo-950/25 shadow-md shadow-indigo-950/40'
          : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900'
      }`}
    >
      <div className="flex w-full items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${badgeClass}`}>
            <Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h4 className="truncate font-mono text-sm font-semibold text-white">
              {capability.name}
            </h4>
            <p className="truncate text-[11px] text-slate-400">{capability.interfaceType}</p>
          </div>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${badgeClass}`}>
          {capability.category}
        </span>
      </div>

      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-300">
        {capability.description}
      </p>

      <div className="mt-3 flex w-full flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-400">
        <div className="flex flex-wrap gap-1.5">
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
            {capability.operations.length} op{capability.operations.length === 1 ? '' : 's'}
          </span>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
            {capability.inputParameters.length} input
            {capability.inputParameters.length === 1 ? '' : 's'}
          </span>
        </div>
        <span className="inline-flex items-center gap-0.5 font-medium text-indigo-300 group-hover:text-indigo-200">
          Details
          <ChevronRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </button>
  );
}
