import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, AlertCircle, Play, Square, Search, Shield, Activity, HardDrive, Network, User, Plus, X, Filter, BookOpen, Wand2 } from 'lucide-react';
import { BarChart, Bar, ResponsiveContainer, Tooltip as RechartsTooltip, Cell } from 'recharts';
import { GlassPanel } from '../components/common/GlassPanel';
import { Badge } from '../components/common/Badge';
import { EvidenceDrawer } from '../components/events/EvidenceDrawer';
import { useTimeRange } from '../contexts/TimeRangeContext';
import { PageHeader } from '../components/common/PageHeader';
import { WS_BASE_URL } from '../config/api';
import apiClient from '../config/api';

export default function LiveEvents() {
  const navigate = useNavigate();
  const [parsedQuery, setParsedQuery] = useState<{field: string, val: string}[]>([]);

  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isLive, setIsLive] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  type FilterCondition = { field: string, operator: 'equals' | 'contains', value: string };
  const [conditions, setConditions] = useState<FilterCondition[]>([]);

  const { timePreset, startTime, endTime } = useTimeRange();
  
  const [wsStatus, setWsStatus] = useState<string>('DISCONNECTED');
  
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('ALL');

  const [eps, setEps] = useState(0);
  const [totalVolume, setTotalVolume] = useState(0);
  const eventTimesRef = useRef<number[]>([]);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await apiClient.get('/api/events/ingestion/stats');
        setTotalVolume(res.data.total_events || 0);
      } catch(e) {}
    };
    fetchStats();
    const intv = setInterval(fetchStats, 10000);
    return () => clearInterval(intv);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      eventTimesRef.current = eventTimesRef.current.filter((t: number) => now - t < 1000);
      setEps(eventTimesRef.current.length);
    }, 1000);
    return () => clearInterval(interval);
  }, []);
  
  useEffect(() => {
    fetchEvents();
    
    let ws: WebSocket;
    let heartbeatInterval: ReturnType<typeof setInterval>;

    if (isLive) {
      setWsStatus('CONNECTING');
      ws = new WebSocket(`${WS_BASE_URL}/ws`);
      
      ws.onopen = () => {
        setWsStatus('CONNECTED');
        clearInterval(heartbeatInterval);
        heartbeatInterval = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            try { ws.send('ping'); } catch (e) {}
          }
        }, 15000);
      };
      
      ws.onclose = () => {
        clearInterval(heartbeatInterval);
        setWsStatus('DISCONNECTED');
      };
      
      ws.onerror = () => {
        clearInterval(heartbeatInterval);
        setWsStatus('ERROR');
      };

      ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.type === 'new_event') {
          eventTimesRef.current.push(Date.now());
          setTotalVolume(prev => prev + 1);
          setEvents(prev => {
            // Deduplicate based on id or raw_event
            if (prev.some(e => e.id === message.data.id || (e.raw_event && e.raw_event === message.data.raw_event))) {
                return prev;
            }
            return [message.data, ...prev].slice(0, 500);
          });
        }
      };
    } else {
      setWsStatus('DISCONNECTED');
    }
    
    return () => {
      clearInterval(heartbeatInterval);
      if (ws) ws.close();
    };
    // Also refetch when conditions change!
  }, [isLive, timePreset, startTime, endTime, conditions, searchQuery]);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      let url = `/api/events?limit=500&time_preset=${timePreset}`;
      if (startTime && endTime) {
        url += `&start_time=${startTime}&end_time=${endTime}`;
      }
      
      conditions.forEach(c => {
        if (c.value) {
            url += `&${encodeURIComponent(c.field)}=${encodeURIComponent(c.value)}`;
        }
      });
      
      if (searchQuery && !searchQuery.includes('=')) {
          url += `&query=${encodeURIComponent(searchQuery)}`;
      }
      
      const res = await apiClient.get(url);
      setEvents(Array.isArray(res.data) ? res.data : res.data?.events || []);
    } catch (error) {
      console.error("Error fetching events", error);
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };

  
  useEffect(() => {
    // Parse simple query language like: event_type:auth_fail AND username:admin
    if (searchQuery && searchQuery.includes(':')) {
      const parts = searchQuery.split(/\s+AND\s+/i);
      const newParsed: {field: string, val: string}[] = [];
      parts.forEach(p => {
        const [field, ...rest] = p.split(':');
        if (field && rest.length > 0) {
          let val = rest.join(':').replace(/\*/g, ''); // remove wildcard for simplicity
          newParsed.push({ field: field.trim().toLowerCase(), val: val.trim().toLowerCase() });
        }
      });
      setParsedQuery(newParsed);
    } else {
      setParsedQuery([]);
    }
  }, [searchQuery]);

  const filteredEvents = useMemo(() => {
    if (!Array.isArray(events)) return [];
    
    return events.filter(ev => {
      // WS Local Filtering matching server conditions
      for (const c of conditions) {
          if (!c.value) continue;
          let val = ev[c.field] || '';
          val = String(val).toLowerCase();
          const target = c.value.toLowerCase();
          
          if (c.operator === 'equals' && val !== target) return false;
          if (c.operator === 'contains' && !val.includes(target)) return false;
      }
      
      if (parsedQuery.length > 0) {
        let match = true;
        for (const pq of parsedQuery) {
          const val = String(ev[pq.field] || '').toLowerCase();
          if (!val.includes(pq.val)) match = false;
        }
        if (match) return true;
        return false;
      }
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
  }, [events, searchQuery, conditions]);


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

  const handleRowClick = async (event: any) => {
    try {
      const res = await apiClient.get(`/api/events/${event.id}`);
      setSelectedEvent(res.data);
    } catch (e) {
      setSelectedEvent(event);
    }
    setIsDrawerOpen(true);
  };

  return (
    <div className="animate-in fade-in duration-500 h-[calc(100vh-100px)] flex flex-col max-w-[1600px] mx-auto">
      <div className="flex items-center justify-between">
        <PageHeader 
          overline="INGESTION & EXPLORATION // DATA EXPLORATION WORKBENCH"
          title="Data Exploration Workbench"
          description="Browse raw log types, query normalized events, compare raw-to-canonical schemas, and monitor real-time EPS."
        />
        <div className="flex items-center gap-6 glass-panel px-6 py-3 mr-4">
          <div className="flex flex-col">
            <span className="text-[10px] text-muted tracking-widest uppercase font-medium">Real-Time EPS</span>
            <span className="text-xl font-light text-cyan-400 font-mono">{eps} <span className="text-xs text-muted">events/sec</span></span>
          </div>
          <div className="w-px h-8 bg-white/10" />
          <div className="flex flex-col">
            <span className="text-[10px] text-muted tracking-widest uppercase font-medium">Total Volume</span>
            <span className="text-xl font-light text-white font-mono">{totalVolume.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Horizontal Category Taxonomy */}
      <div className="flex flex-col gap-4 mb-6">
        <div className="flex items-center gap-3 overflow-x-auto custom-scrollbar pb-2">
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full border transition-all duration-300 shrink-0 ${
                activeCategory === cat.id 
                  ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-200' 
                  : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              <cat.icon size={14} strokeWidth={1.5} />
              <span className="text-[11px] font-medium tracking-wide uppercase">{cat.label}</span>
              <span className="text-[11px] font-mono opacity-60">[{cat.count}]</span>
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={15} />
              <input 
                type="text" 
                placeholder="Global text search (applied after structural filters)..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-[13px] text-white focus:outline-none focus:border-cyan-500/50 transition-all shadow-inner"
              />
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => { setConditions([{ field: 'event_type', operator: 'equals', value: 'auth_fail' }]) }} className="px-3.5 py-2 rounded-lg bg-white/5 border border-white/10 text-[11px] text-slate-300 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shadow-sm font-medium">
                Failed Logins
              </button>
              <button onClick={() => { setConditions([{ field: 'process', operator: 'contains', value: 'powershell' }]) }} className="px-3.5 py-2 rounded-lg bg-white/5 border border-white/10 text-[11px] text-slate-300 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shadow-sm font-medium">
                PowerShell
              </button>
            </div>

            <div className="flex items-center gap-3 relative">
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                wsStatus === 'CONNECTED' ? 'bg-success/10 border-success/30 text-success' : 
                wsStatus === 'CONNECTING' ? 'bg-warning/10 border-warning/30 text-warning' :
                wsStatus === 'ERROR' ? 'bg-critical/10 border-critical/30 text-critical' :
                'bg-slate-500/10 border-slate-500/30 text-slate-400'
              }`}>
                {wsStatus === 'CONNECTED' && <div className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />}
                {wsStatus === 'CONNECTING' && <div className="w-1.5 h-1.5 rounded-full bg-warning animate-pulse" />}
                {wsStatus === 'ERROR' && <div className="w-1.5 h-1.5 rounded-full bg-critical" />}
                {wsStatus === 'DISCONNECTED' && <div className="w-1.5 h-1.5 rounded-full bg-slate-500" />}
                {wsStatus}
              </div>
              
              <button 
                onClick={() => setIsLive(!isLive)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-[12px] font-medium transition-colors ${!isLive ? 'bg-success/10 border-success/30 text-success' : 'bg-critical/10 border-critical/30 text-critical'}`}
              >
                {isLive ? <Square size={12} className="fill-current" /> : <Play size={12} className="fill-current" />}
                {isLive ? 'PAUSE STREAM' : 'RESUME STREAM'}
              </button>
            </div>
          </div>

          {/* Structured Query Builder */}
          <div className="glass-panel p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-cyan-300 font-mono">
                <Filter size={14} /> Structural Filters
              </div>
              {conditions.length > 0 && (
                <div className="text-[11px] text-slate-400 font-mono bg-white/5 px-3 py-1 rounded">
                  Summary: Showing events where {conditions.map(c => `'${c.field}' ${c.operator} '${c.value}'`).join(' AND ')}
                </div>
              )}
            </div>
            
            <div className="flex flex-wrap gap-2">
              {conditions.map((cond, idx) => (
                <div key={idx} className="flex items-center bg-black/60 border border-white/10 rounded-lg p-1 text-[12px]">
                  <select 
                    value={cond.field} 
                    onChange={(e) => {
                      const newConds = [...conditions];
                      newConds[idx].field = e.target.value;
                      setConditions(newConds);
                    }}
                    className="bg-transparent text-white border-r border-white/10 px-2 py-1 outline-none font-mono"
                  >
                    <option value="event_type">event_type</option>
                    <option value="user">user</option>
                    <option value="hostname">hostname</option>
                    <option value="source_ip">source_ip</option>
                    <option value="destination_ip">destination_ip</option>
                    <option value="process">process</option>
                    <option value="command_line">command_line</option>
                    <option value="severity">severity</option>
                    <option value="source">source</option>
                  </select>
                  <select
                    value={cond.operator}
                    onChange={(e) => {
                      const newConds = [...conditions];
                      newConds[idx].operator = e.target.value as any;
                      setConditions(newConds);
                    }}
                    className="bg-transparent text-cyan-300 border-r border-white/10 px-2 py-1 outline-none font-mono text-[11px] uppercase tracking-wider"
                  >
                    <option value="equals">EQUALS</option>
                    <option value="contains">CONTAINS</option>
                  </select>
                  <input 
                    type="text" 
                    value={cond.value} 
                    onChange={(e) => {
                      const newConds = [...conditions];
                      newConds[idx].value = e.target.value;
                      setConditions(newConds);
                    }}
                    placeholder="value..."
                    className="bg-transparent text-white px-2 py-1 w-[150px] outline-none font-mono"
                  />
                  <button onClick={() => setConditions(conditions.filter((_, i) => i !== idx))} className="p-1 hover:text-critical transition-colors text-slate-500 mr-1">
                    <X size={14} />
                  </button>
                </div>
              ))}
              <button 
                onClick={() => setConditions([...conditions, { field: 'event_type', operator: 'equals', value: '' }])}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-slate-300 text-[11px] uppercase tracking-wider font-medium transition-colors"
              >
                <Plus size={14} /> Add Condition
              </button>
            </div>
          </div>
        </div>

          {/* Hunting Education */}
          <div className="glass-panel p-4 flex flex-col gap-3 border-l-4 border-l-primary/50">
            <div className="flex items-center gap-2 text-sm text-primary font-mono">
              <BookOpen size={16} /> HUNTING EDUCATION
            </div>
            <p className="text-[13px] text-slate-300">
              <span className="text-white font-semibold">HUNTING QUESTION:</span> Find repeated failed authentication attempts against a privileged account.
            </p>
            <p className="text-[11px] text-slate-400">
              Hint: Try using the query syntax: <code className="text-cyan-300">event_type:auth_fail AND username:admin</code>
            </p>
          </div>
          
          {/* Query Parsing Display */}
          {(parsedQuery.length > 0 || conditions.length > 0) && (
            <div className="glass-panel p-4 flex flex-col gap-3 bg-cyan-900/10 border border-cyan-500/20">
              <div className="text-[11px] uppercase tracking-widest text-cyan-500 font-bold mb-1">Query Evaluation</div>
              
              <div className="flex flex-col gap-2">
                <div className="text-[12px] text-slate-300 font-mono">
                  <span className="text-slate-500">QUERY →</span> {searchQuery || 'Structured Filters'}
                </div>
                
                <div className="text-[12px] text-slate-300 font-mono flex gap-2 flex-wrap">
                  <span className="text-slate-500">PARSED CONDITIONS →</span> 
                  {parsedQuery.map((pq, i) => (
                    <span key={i} className="px-2 py-0.5 bg-black/40 border border-white/10 rounded">
                      <span className="text-cyan-400">{pq.field}</span> = <span className="text-emerald-400">{pq.val}</span>
                      {i < parsedQuery.length - 1 && <span className="ml-2 text-slate-500">AND</span>}
                    </span>
                  ))}
                  {conditions.map((c, i) => (
                    <span key={'c'+i} className="px-2 py-0.5 bg-black/40 border border-white/10 rounded">
                      <span className="text-cyan-400">{c.field}</span> {c.operator === 'equals' ? '=' : 'contains'} <span className="text-emerald-400">{c.value}</span>
                      {i < conditions.length - 1 && <span className="ml-2 text-slate-500">AND</span>}
                    </span>
                  ))}
                </div>
                
                <div className="text-[12px] text-slate-300 font-mono">
                  <span className="text-slate-500">RESULT COUNT →</span> <span className="text-white font-bold">{filteredEvents.length}</span> matching events
                </div>
              </div>

              {filteredEvents.length > 0 && (
                <div className="pt-3 mt-1 border-t border-cyan-500/10 flex justify-end">
                  <button onClick={() => navigate('/detection-rules')} className="btn-primary text-[11px] px-3 py-1.5 flex items-center gap-2">
                    <Wand2 size={14} /> CREATE DETECTION RULE FROM HUNT
                  </button>
                </div>
              )}
            </div>
          )}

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
                  labelFormatter={(lbl: any) => new Date(lbl).toLocaleString()}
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
                <thead>
                  <tr className="border-b border-white/10 text-[10px] text-cyan-400/80 uppercase tracking-widest bg-black/40 backdrop-blur-md sticky top-0 z-10">
                    <th className="py-4 px-4 font-semibold whitespace-nowrap">Timestamp</th>
                    <th className="py-4 px-4 font-semibold whitespace-nowrap">Type</th>
                    <th className="py-4 px-4 font-semibold whitespace-nowrap">Source IP</th>
                    <th className="py-4 px-4 font-semibold whitespace-nowrap">Host</th>
                    <th className="py-4 px-4 font-semibold whitespace-nowrap">User</th>
                    <th className="py-4 px-4 font-semibold whitespace-nowrap">Process / Command</th>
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
