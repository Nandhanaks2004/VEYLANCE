import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Loader2, AlertCircle, Play, Square, Search, Shield, Activity, HardDrive, Network, User } from 'lucide-react';
import { BarChart, Bar, ResponsiveContainer, Tooltip as RechartsTooltip, Cell } from 'recharts';
import { GlassPanel } from '../components/common/GlassPanel';
import { Badge } from '../components/common/Badge';
import { EvidenceDrawer } from '../components/events/EvidenceDrawer';
import { useTimeRange } from '../contexts/TimeRangeContext';
import { PageHeader } from '../components/common/PageHeader';

export default function LiveEvents() {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isLive, setIsLive] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  const { timePreset, startTime, endTime } = useTimeRange();
  
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  
  useEffect(() => {
    fetchEvents();
    
    let ws: WebSocket;
    if (isLive && timePreset === 'all') {
      ws = new WebSocket('ws://localhost:8001/ws');
      ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.type === 'new_event') {
          setEvents(prev => [message.data, ...prev].slice(0, 500));
        }
      };
    }
    
    return () => {
      if (ws) ws.close();
    };
  }, [isLive, timePreset, startTime, endTime]);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      let url = `http://localhost:8001/api/events?limit=500&time_preset=${timePreset}`;
      if (startTime && endTime) {
        url += `&start_time=${startTime}&end_time=${endTime}`;
      }
      const res = await axios.get(url);
      setEvents(Array.isArray(res.data) ? res.data : res.data?.events || []);
    } catch (error) {
      console.error("Error fetching events", error);
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredEvents = useMemo(() => {
    if (!Array.isArray(events)) return [];
    return events.filter(ev => {
      if (!searchQuery) return true;
      const query = searchQuery.trim();
      
      if (query.includes('=')) {
        const parts = query.split('=');
        if (parts.length === 2) {
          const field = parts[0].toLowerCase().trim();
          const value = parts[1].replace(/['"]/g, '').toLowerCase().trim();
          
          if (field === 'user') return (ev?.username || ev?.user || '').toLowerCase().includes(value);
          if (field === 'ip') return (ev?.source_ip || ev?.destination_ip || '').toLowerCase().includes(value);
          if (field === 'type') return (ev?.event_type || ev?.type || '').toLowerCase().includes(value);
          if (field === 'process') return (ev?.process || ev?.command_line || '').toLowerCase().includes(value);
        }
      }
      
      const q = query.toLowerCase();
      return (
        (ev?.event_type || ev?.type || '').toLowerCase().includes(q) ||
        (ev?.source_ip || ev?.destination_ip || '').toLowerCase().includes(q) ||
        (ev?.hostname || ev?.host || '').toLowerCase().includes(q) ||
        (ev?.username || ev?.user || '').toLowerCase().includes(q) ||
        (ev?.command_line || ev?.process || ev?.message || '').toLowerCase().includes(q)
      );
    });
  }, [events, searchQuery]);


  const categories = [
    { id: 'ALL', label: 'ALL', icon: Shield, count: filteredEvents.length },
    { id: 'AUTH', label: 'AUTHENTICATION', icon: User, count: filteredEvents.filter(e => e.event_type?.includes('auth') || e.event_type?.includes('login')).length },
    { id: 'PROCESS', label: 'PROCESS ACTIVITY', icon: Activity, count: filteredEvents.filter(e => e.event_type?.includes('process') || e.command_line).length },
    { id: 'NETWORK', label: 'NETWORK & SOCKETS', icon: Network, count: filteredEvents.filter(e => e.source_ip || e.destination_ip).length },
    { id: 'FILE', label: 'FILE SYSTEM', icon: HardDrive, count: filteredEvents.filter(e => e.event_type?.includes('file')).length },
  ];

  const displayEvents = useMemo(() => {
    if (activeCategory === 'ALL') return filteredEvents;
    if (activeCategory === 'AUTH') return filteredEvents.filter(e => e.event_type?.includes('auth') || e.event_type?.includes('login'));
    if (activeCategory === 'PROCESS') return filteredEvents.filter(e => e.event_type?.includes('process') || e.command_line);
    if (activeCategory === 'NETWORK') return filteredEvents.filter(e => e.source_ip || e.destination_ip);
    if (activeCategory === 'FILE') return filteredEvents.filter(e => e.event_type?.includes('file'));
    return filteredEvents;
  }, [filteredEvents, activeCategory]);

  // Histogram Data
  const histogramData = useMemo(() => {
    if (displayEvents.length === 0) return [];
    
    // Group events into 40 bins based on time
    const sorted = [...displayEvents].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    const minTime = new Date(sorted[0].timestamp).getTime();
    const maxTime = new Date(sorted[sorted.length - 1].timestamp).getTime();
    
    if (maxTime === minTime) return [{ time: sorted[0].timestamp, count: sorted.length }];
    
    const numBins = 40;
    const binSize = (maxTime - minTime) / numBins;
    
    const bins = Array(numBins).fill(0).map((_, i) => ({
      time: new Date(minTime + i * binSize).toISOString(),
      count: 0
    }));
    
    sorted.forEach(ev => {
      const t = new Date(ev.timestamp).getTime();
      let binIdx = Math.floor((t - minTime) / binSize);
      if (binIdx >= numBins) binIdx = numBins - 1;
      bins[binIdx].count += 1;
    });
    
    return bins;
  }, [displayEvents]);

  const handleRowClick = (event: any) => {
    setSelectedEvent(event);
    setIsDrawerOpen(true);
  };

  return (
    <div className="animate-in fade-in duration-500 h-[calc(100vh-100px)] flex flex-col max-w-[1600px] mx-auto">
      <PageHeader 
        overline="DETECTION & TRIAGE // REAL-TIME LOG STREAM"
        title="Live Events Stream"
        description="Monitor, filter, and drill down into real-time telemetry from all connected security data sources. Use structural queries for deep exploration."
      />

      {/* Horizontal Category Taxonomy */}
      <div className="flex flex-col gap-4 mb-6">
        <div className="flex items-center gap-3 overflow-x-auto custom-scrollbar pb-2">
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full border transition-all duration-300 shrink-0 ${
                activeCategory === cat.id 
                  ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-200' 
                  : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              <cat.icon size={14} strokeWidth={1.5} />
              <span className="text-[11px] font-medium tracking-wide uppercase">{cat.label}</span>
              <span className="text-[11px] font-mono opacity-60">[{cat.count}]</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={15} />
            <input 
              type="text" 
              placeholder="Filter by process, target user, IP, or MITRE technique..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-black/40 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-[13px] text-white focus:outline-none focus:border-indigo-500/50 transition-all shadow-inner"
            />
          </div>
          
          <div className="flex gap-2">
            <button onClick={() => setSearchQuery('type="auth_fail"')} className="px-3.5 py-2 rounded-lg bg-white/5 border border-white/10 text-[11px] text-slate-300 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shadow-sm font-medium">
              Failed Logins
            </button>
            <button onClick={() => setSearchQuery('process="powershell"')} className="px-3.5 py-2 rounded-lg bg-white/5 border border-white/10 text-[11px] text-slate-300 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shadow-sm font-medium">
              PowerShell
            </button>
          </div>

          <div className="flex items-center gap-3 relative">
            <button 
              onClick={() => setIsLive(!isLive)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-[12px] font-medium transition-colors ${isLive ? 'bg-critical/10 border-critical/30 text-critical' : 'bg-success/10 border-success/30 text-success'}`}
            >
              {isLive ? <Square size={12} className="fill-current" /> : <Play size={12} className="fill-current" />}
              {isLive ? 'LIVE' : 'PAUSED'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Interactive Time Histogram */}
        {histogramData.length > 0 && (
          <div className="h-[60px] mb-4 w-full cursor-pointer hover:opacity-80 transition-opacity">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={histogramData}>
                <RechartsTooltip 
                  cursor={{fill: 'rgba(255,255,255,0.05)'}}
                  contentStyle={{backgroundColor: '#0a0a0c', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', fontSize: '11px'}}
                  labelFormatter={(lbl) => new Date(lbl).toLocaleString()}
                />
                <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                  {histogramData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.count > 0 ? '#4ADE80' : '#2A2A2A'} fillOpacity={0.6} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Events Table */}
        <GlassPanel className="flex-1 flex flex-col overflow-hidden">
          {loading ? (
            <div className="flex-1 flex items-center justify-center">
              <Loader2 className="animate-spin text-primary" size={24} />
            </div>
          ) : displayEvents.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-muted">
              <AlertCircle size={32} className="mb-3 opacity-20" />
              <p className="text-[13px]">No events match the current filters or time range.</p>
            </div>
          ) : (
            <div className="flex-1 overflow-auto custom-scrollbar">
              <table className="w-full text-left border-collapse min-w-[1000px]">
                <thead className="sticky top-0 bg-[#0a0a0c]/90 backdrop-blur-md z-10">
                  <tr>
                    <th className="py-3 px-4 text-[11px] font-medium text-muted uppercase tracking-wider border-b border-white/5 whitespace-nowrap">Timestamp</th>
                    <th className="py-3 px-4 text-[11px] font-medium text-muted uppercase tracking-wider border-b border-white/5 whitespace-nowrap">Type</th>
                    <th className="py-3 px-4 text-[11px] font-medium text-muted uppercase tracking-wider border-b border-white/5 whitespace-nowrap">Source IP</th>
                    <th className="py-3 px-4 text-[11px] font-medium text-muted uppercase tracking-wider border-b border-white/5 whitespace-nowrap">Host</th>
                    <th className="py-3 px-4 text-[11px] font-medium text-muted uppercase tracking-wider border-b border-white/5 whitespace-nowrap">User</th>
                    <th className="py-3 px-4 text-[11px] font-medium text-muted uppercase tracking-wider border-b border-white/5 whitespace-nowrap">Process / Command</th>
                  </tr>
                </thead>
                <tbody>
                  {displayEvents.map((ev, i) => (
                    <tr 
                      key={ev.id || i} 
                      onClick={() => handleRowClick(ev)}
                      className="border-b border-white/5 hover:bg-white/[0.02] transition-colors cursor-pointer group"
                    >
                      <td className="py-3 px-4 text-[12px] text-white/70 font-mono whitespace-nowrap">{ev.timestamp ? new Date(ev.timestamp).toISOString().replace('T', ' ').substring(0, 19) : '-'}</td>
                      <td className="py-3 px-4">
                        <Badge severity={ev.event_type === 'auth_fail' ? 'CRITICAL' : ev.event_type?.includes('success') ? 'SUCCESS' : 'INFO'} dot={false}>
                          {ev.event_type || 'unknown'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-[12px] text-white/90 font-mono">{ev.source_ip || '-'}</td>
                      <td className="py-3 px-4 text-[13px] text-white/90">{ev.hostname || '-'}</td>
                      <td className="py-3 px-4 text-[13px] text-white/90">{ev.username || ev.user || '-'}</td>
                      <td className="py-3 px-4 text-[12px] text-muted font-mono truncate max-w-[300px]">
                        {ev.command_line || ev.process || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassPanel>
      </div>
      
      <EvidenceDrawer 
        isOpen={isDrawerOpen} 
        onClose={() => setIsDrawerOpen(false)} 
        event={selectedEvent} 
      />
    </div>
  );
}
