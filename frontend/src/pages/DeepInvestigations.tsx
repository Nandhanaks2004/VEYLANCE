import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Search, Clock, ChevronDown, Filter, FileJson, AlertCircle } from 'lucide-react';
import { GlassPanel } from '../components/common/GlassPanel';
import { Badge } from '../components/common/Badge';
import { motion, AnimatePresence } from 'framer-motion';

export default function DeepInvestigations() {
  const [query, setQuery] = useState('');
  const [timePreset, setTimePreset] = useState('7d');
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      const res = await axios.get('http://localhost:8001/api/events', {
        params: { query: query || undefined, time_preset: timePreset, limit: 100 }
      });
      setResults(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleSearch();
  }, [timePreset]);

  const toggleRow = (id: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedRows(newExpanded);
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-500 flex flex-col h-full">
      <header className="mb-4 shrink-0">
        <h1 className="text-[28px] font-light tracking-tight text-white mb-2">Deep Investigations</h1>
        <p className="text-[14px] text-muted font-light">Threat hunting and structured log search</p>
      </header>

      {/* SEARCH BAR */}
      <GlassPanel className="p-4 shrink-0">
        <form onSubmit={handleSearch} className="flex gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={18} />
            <input 
              type="text" 
              placeholder="Search by IP, username, process, command line, or event type... (e.g. 10.0.0.100 OR powershell)"
              className="w-full bg-black/40 border border-white/10 rounded-xl pl-12 pr-4 py-3 text-[14px] text-white focus:outline-none focus:border-primary/50 transition-colors placeholder:text-muted/50 font-mono"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>
          
          <div className="flex items-center gap-2 bg-black/40 border border-white/10 rounded-xl px-4 py-2 shrink-0">
            <Clock size={16} className="text-muted" />
            <select 
              className="bg-transparent border-none text-[13px] text-white focus:outline-none cursor-pointer appearance-none pr-4"
              value={timePreset}
              onChange={(e) => setTimePreset(e.target.value)}
            >
              <option value="15m" className="bg-[#0c1018]">Last 15 minutes</option>
              <option value="1h" className="bg-[#0c1018]">Last 1 hour</option>
              <option value="24h" className="bg-[#0c1018]">Last 24 hours</option>
              <option value="7d" className="bg-[#0c1018]">Last 7 days</option>
              <option value="all" className="bg-[#0c1018]">All time</option>
            </select>
            <ChevronDown size={14} className="text-muted -ml-2 pointer-events-none" />
          </div>

          <button 
            type="submit"
            disabled={loading}
            className="bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 px-8 rounded-xl font-medium text-[14px] transition-colors flex items-center justify-center min-w-[120px]"
          >
            {loading ? <span className="animate-pulse">Searching...</span> : 'Search'}
          </button>
        </form>
      </GlassPanel>

      {/* RESULTS DATA GRID */}
      <GlassPanel className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="flex justify-between items-center p-4 border-b border-white/5 shrink-0">
          <div className="text-[12px] font-medium text-muted uppercase tracking-wider">
            {results.length} Events Found
          </div>
          <button className="flex items-center gap-2 text-[12px] text-muted hover:text-white transition-colors">
            <Filter size={14} /> Filter Columns
          </button>
        </div>

        <div className="overflow-y-auto flex-1 custom-scrollbar p-0 m-0">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-[#0c1018]/95 backdrop-blur-xl z-10 shadow-md">
              <tr className="text-[11px] uppercase tracking-wider text-muted border-b border-white/10">
                <th className="font-medium p-4 pl-6 w-[200px]">Timestamp</th>
                <th className="font-medium p-4 w-[140px]">Event Type</th>
                <th className="font-medium p-4 w-[140px]">Source IP</th>
                <th className="font-medium p-4 w-[120px]">User</th>
                <th className="font-medium p-4 w-[160px]">Host</th>
                <th className="font-medium p-4">Process / Command</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-[13px]">
              {results.length === 0 && !loading && (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-muted">
                    <div className="flex flex-col items-center justify-center opacity-50">
                      <AlertCircle size={32} className="mb-4" />
                      <p>No events found matching your criteria.</p>
                    </div>
                  </td>
                </tr>
              )}
              {results.map((evt) => (
                <React.Fragment key={evt.id}>
                  <tr 
                    onClick={() => toggleRow(evt.id)}
                    className="hover:bg-white/[0.02] transition-colors cursor-pointer group"
                  >
                    <td className="p-4 pl-6 text-muted font-mono text-[11px]">
                      {new Date(evt.timestamp).toLocaleString()}
                    </td>
                    <td className="p-4">
                      <Badge severity="INFO" dot={false} className="bg-white/5 border-white/10 text-white/70">
                        {evt.event_type}
                      </Badge>
                    </td>
                    <td className="p-4 font-mono text-white/90">
                      {evt.source_ip !== '-' ? evt.source_ip : ''}
                    </td>
                    <td className="p-4 text-white/90">
                      {evt.username !== '-' ? evt.username : ''}
                    </td>
                    <td className="p-4 text-white/90">
                      {evt.hostname !== '-' ? evt.hostname : ''}
                    </td>
                    <td className="p-4 font-mono text-muted truncate max-w-[300px]">
                      <span className="text-white/80">{evt.process !== '-' ? evt.process : ''}</span>
                      {evt.command_line !== '-' && evt.command_line !== evt.process && (
                        <span className="opacity-70 ml-2">{evt.command_line}</span>
                      )}
                    </td>
                  </tr>
                  
                  {/* Expanded JSON payload */}
                  <AnimatePresence>
                    {expandedRows.has(evt.id) && (
                      <tr className="bg-black/40">
                        <td colSpan={6} className="p-0 border-none">
                          <motion.div 
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="p-6 border-l-4 border-primary/50 ml-[2px]">
                              <div className="flex items-center gap-2 text-[12px] font-medium text-white/70 uppercase tracking-wider mb-3">
                                <FileJson size={14} /> Event Details JSON
                              </div>
                              <pre className="text-[11px] font-mono text-muted/80 bg-[#080a0f] p-4 rounded-xl border border-white/5 overflow-x-auto">
                                {JSON.stringify(evt, null, 2)}
                              </pre>
                            </div>
                          </motion.div>
                        </td>
                      </tr>
                    )}
                  </AnimatePresence>
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </GlassPanel>
    </div>
  );
}
