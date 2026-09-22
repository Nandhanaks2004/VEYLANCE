import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, FolderPlus, Copy, Check } from 'lucide-react';

interface EvidenceDrawerProps {
  event: any;
  isOpen: boolean;
  onClose: () => void;
  onAddToCase?: (event: any) => void;
}

export const EvidenceDrawer: React.FC<EvidenceDrawerProps> = ({
  event,
  isOpen,
  onClose,
  onAddToCase,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'raw'>('overview');
  const [copied, setCopied] = useState(false);

  if (!isOpen || !event) return null;

  const handleCopyRaw = () => {
    navigator.clipboard.writeText(JSON.stringify(event.raw_data || event, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const drawerContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 md:p-8">
      {/* 1. Transparent Backdrop - Allows background to be visible while capturing clicks */}
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 cursor-pointer"
        onClick={onClose}
      />

      {/* 2. MODAL CONTAINER: Premium liquid glass panel centered on screen */}
      <aside 
        className="relative z-10 w-[700px] max-w-[95vw] max-h-[90vh] rounded-2xl bg-[#07090e]/95 backdrop-blur-3xl border border-white/10 shadow-[0_30px_80px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dedicated Non-Colliding Header Bar */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/[0.08] bg-black/40">
          <div className="flex items-center gap-3">
            <span className="text-sm font-mono font-bold tracking-wider text-white uppercase">
              EVENT INSPECTOR
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-mono border border-indigo-500/40 bg-indigo-500/20 text-indigo-300">
              {event.event_type || event.type || "system_event"}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.15] text-slate-300 hover:text-white transition-all cursor-pointer"
            aria-label="Close Inspector"
          >
            <X className="w-5 h-5 text-white"/>
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex gap-6 px-6 pt-3 border-b border-white/[0.06] bg-[#090d15]">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`pb-3 text-xs font-mono font-medium tracking-wider transition-all cursor-pointer ${
              activeTab === 'overview'
                ? 'text-white border-b-2 border-indigo-400 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            NORMALIZED OVERVIEW
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('raw')}
            className={`pb-3 text-xs font-mono font-medium tracking-wider transition-all cursor-pointer ${
              activeTab === 'raw'
                ? 'text-white border-b-2 border-indigo-400 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            RAW JSON PAYLOAD
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#07090e]">
          {activeTab === 'overview' ? (
            <>
              {/* Forensic Ledger */}
              <div className="rounded-xl border border-white/[0.08] bg-[#0e121b] p-5 space-y-3">
                <span className="text-[10px] font-mono tracking-widest text-slate-400 uppercase font-semibold">
                  FORENSIC LEDGER
                </span>
                <div className="space-y-2 text-xs font-mono">
                  <div className="flex justify-between py-1 border-b border-white/[0.04]">
                    <span className="text-slate-400">Timestamp</span>
                    <span className="text-slate-200 font-medium">{event.timestamp || "-"}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/[0.04]">
                    <span className="text-slate-400">Event Source</span>
                    <span className="text-indigo-300 font-medium">{event.source || "sysmon"}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/[0.04]">
                    <span className="text-slate-400">Target User</span>
                    <span className="text-sky-300 font-medium">{event.username || "-"}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/[0.04]">
                    <span className="text-slate-400">Target Host</span>
                    <span className="text-slate-200">{event.hostname || "-"}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/[0.04]">
                    <span className="text-slate-400">Source IP</span>
                    <span className="text-amber-300">{event.source_ip || "-"}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-400">Destination IP</span>
                    <span className="text-slate-200">{event.destination_ip || "-"}</span>
                  </div>
                </div>
              </div>

              {/* Process Chain */}
              <div className="rounded-xl border border-white/[0.08] bg-[#0e121b] p-5 space-y-3">
                <span className="text-[10px] font-mono tracking-widest text-slate-400 uppercase font-semibold">
                  PROCESS CHAIN
                </span>
                <div className="space-y-2 text-xs font-mono">
                  <div className="flex justify-between py-1 border-b border-white/[0.04]">
                    <span className="text-slate-400">Parent Process</span>
                    <span className="text-slate-300">{event.parent_process || "-"}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/[0.04]">
                    <span className="text-slate-400">Process Binary</span>
                    <span className="text-emerald-300 font-medium break-all">{event.process || "-"}</span>
                  </div>
                  <div className="flex flex-col gap-1.5 pt-1">
                    <span className="text-slate-400">Command Line</span>
                    <div className="p-3 rounded-lg bg-black/60 border border-white/[0.06] text-[11px] text-slate-300 break-all select-all font-mono leading-relaxed">
                      {event.command_line || event.process || "-"}
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-white/[0.08] bg-black/80 p-4 relative">
              <button
                type="button"
                onClick={handleCopyRaw}
                className="absolute top-3 right-3 p-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.15] text-slate-300 hover:text-white transition-colors cursor-pointer flex items-center gap-1.5 text-[11px] font-mono"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400"/> : <Copy className="w-3.5 h-3.5"/>}
                {copied ? "Copied" : "Copy"}
              </button>
              <pre className="text-xs font-mono text-emerald-400 overflow-x-auto whitespace-pre-wrap break-all pt-6">
                {JSON.stringify(event.raw_data || event, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/[0.08] bg-[#0c1018]">
          <button
            type="button"
            onClick={() => onAddToCase ? onAddToCase(event) : alert(`Event ${event.id} added to case`)}
            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-mono text-xs font-semibold text-white tracking-wide transition-all shadow-[0_0_20px_rgba(99,102,241,0.4)] flex items-center justify-center gap-2 cursor-pointer"
          >
            <FolderPlus className="w-4 h-4"/> Add to Case Evidence
          </button>
        </div>
      </aside>
    </div>
  );

  return createPortal(drawerContent, document.body);
};
