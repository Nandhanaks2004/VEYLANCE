import React, { useState } from 'react';
import { useTimeRange } from '../../contexts/TimeRangeContext';
import type { TimePreset } from '../../contexts/TimeRangeContext';
import { ChevronDown, Calendar, Clock } from 'lucide-react';

export const TimeRangeSelector: React.FC = () => {
  const { timePreset, setTimePreset, startTime, endTime, setCustomRange } = useTimeRange();
  const [showCustom, setShowCustom] = useState(false);
  const [localStart, setLocalStart] = useState(startTime);
  const [localEnd, setLocalEnd] = useState(endTime);

  const presets: { label: string; value: TimePreset }[] = [
    { label: '15M', value: '15m' },
    { label: '1H', value: '1h' },
    { label: '24H', value: '24h' },
    { label: '7D', value: '7d' },
    { label: '30D', value: '30d' },
    { label: 'ALL', value: 'all' },
  ];

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomRange(localStart, localEnd);
    setShowCustom(false);
  };

  const applyShortcut = (hours: number) => {
    const end = new Date();
    const start = new Date(end.getTime() - hours * 60 * 60 * 1000);
    // Convert to ISO string suitable for datetime-local input
    const toLocalISO = (d: Date) => {
      const pad = (n: number) => (n < 10 ? '0' + n : n);
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };
    
    setLocalStart(toLocalISO(start));
    setLocalEnd(toLocalISO(end));
  };

  return (
    <div className="flex items-center gap-2 relative">
      <div className="flex items-center rounded-lg border border-white/[0.08] bg-black/40 backdrop-blur-md p-1 shadow-sm">
        {presets.map(preset => (
          <button
            key={preset.value}
            onClick={() => {
              setTimePreset(preset.value);
              setShowCustom(false);
            }}
            className={`px-3 py-1.5 rounded-md text-[11px] font-medium tracking-wide transition-all duration-200 ${
              timePreset === preset.value && !showCustom
                ? 'bg-cyan-500/20 text-cyan-300 drop-shadow-[0_0_8px_rgba(6,182,212,0.3)]'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            {preset.label}
          </button>
        ))}
        
        <div className="w-[1px] h-4 bg-white/10 mx-1" />
        
        <button 
          onClick={() => setShowCustom(!showCustom)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-medium tracking-wide transition-all duration-200 ${
            showCustom || timePreset === 'custom'
              ? 'bg-cyan-500/20 text-cyan-300 drop-shadow-[0_0_8px_rgba(6,182,212,0.3)]'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Calendar size={13} strokeWidth={1.5} />
          CUSTOM
          <ChevronDown size={13} strokeWidth={1.5} className={`transition-transform duration-300 ${showCustom ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {showCustom && (
        <div className="absolute top-full right-0 mt-3 p-5 bg-[#0a0f18]/90 backdrop-blur-2xl border border-white/[0.08] rounded-xl shadow-2xl z-50 w-[360px] animate-in fade-in slide-in-from-top-2">
          <form onSubmit={handleApplyCustom} className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[9px] text-slate-400 mb-1.5 uppercase tracking-[0.1em] font-medium">Start Date & Time (Local)</label>
                <div className="relative">
                  <input type="datetime-local" required value={localStart} onChange={e => setLocalStart(e.target.value)} className="w-full bg-black/60 border border-white/10 rounded-lg pl-3 pr-3 py-2 text-[12px] text-white focus:outline-none focus:border-cyan-500/50 transition-colors" />
                </div>
              </div>
              <div>
                <label className="block text-[9px] text-slate-400 mb-1.5 uppercase tracking-[0.1em] font-medium">End Date & Time (Local)</label>
                <div className="relative">
                  <input type="datetime-local" required value={localEnd} onChange={e => setLocalEnd(e.target.value)} className="w-full bg-black/60 border border-white/10 rounded-lg pl-3 pr-3 py-2 text-[12px] text-white focus:outline-none focus:border-cyan-500/50 transition-colors" />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[9px] text-slate-400 mb-2 uppercase tracking-[0.1em] font-medium">Quick Shortcuts</label>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => applyShortcut(4)} className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 border border-white/5 text-[11px] text-slate-300 transition-colors">
                  <Clock size={12} strokeWidth={1.5} /> Last 4 Hours
                </button>
                <button type="button" onClick={() => applyShortcut(8)} className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 border border-white/5 text-[11px] text-slate-300 transition-colors">
                  <Clock size={12} strokeWidth={1.5} /> Shift Handover (8h)
                </button>
                <button type="button" onClick={() => applyShortcut(24)} className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 border border-white/5 text-[11px] text-slate-300 transition-colors">
                  <Clock size={12} strokeWidth={1.5} /> Today so far
                </button>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => setShowCustom(false)} className="flex-1 py-2 bg-transparent text-slate-400 hover:text-white rounded-lg text-[12px] font-medium transition-colors border border-transparent hover:border-white/10">
                Cancel
              </button>
              <button type="submit" className="flex-1 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-[12px] font-medium transition-all shadow-[0_0_15px_rgba(6,182,212,0.3)]">
                Apply Range
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
