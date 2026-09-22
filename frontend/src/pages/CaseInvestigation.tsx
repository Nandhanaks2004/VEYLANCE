import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, User, MapPin, Monitor, Shield, FileText, Send, Crosshair, Network, FileCheck, CheckCircle2, Activity } from 'lucide-react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { GlassPanel } from '../components/common/GlassPanel';
import { Badge } from '../components/common/Badge';
import { EvidenceDrawer } from '../components/events/EvidenceDrawer';

const API = 'http://localhost:8001';

const TABS = ['Overview & Evidence', 'Forensic Timeline', 'Attack Reconstruction', 'Report Preview'];

export default function CaseInvestigation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [caseData, setCaseData] = useState<any>(null);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [allAlerts, setAllAlerts] = useState<any[]>([]);
  const [allIOCs, setAllIOCs] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState('Overview & Evidence');
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState('');
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const handleEventClick = (ev: any) => {
    setSelectedEvent(ev);
    setIsDrawerOpen(true);
  };

  const fetchData = async () => {
    try {
      const [caseRes, timelineRes, alertsRes, iocsRes] = await Promise.all([
        axios.get(`${API}/api/cases/${id}`).catch(() => ({ data: null })),
        axios.get(`${API}/api/cases/${id}/timeline`).catch(() => ({ data: [] })),
        axios.get(`${API}/api/alerts?limit=500`).catch(() => ({ data: [] })),
        axios.get(`${API}/api/iocs?limit=500`).catch(() => ({ data: [] })),
      ]);
      setCaseData(caseRes.data);
      setTimeline(timelineRes.data);
      setAllAlerts(alertsRes.data);
      setAllIOCs(iocsRes.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [id]);

  const caseAlerts = allAlerts.filter(a => a.case_id === id);
  const caseIOCIds = new Set(caseAlerts.flatMap(a => a.related_events || []));
  const caseIOCs = allIOCs.filter(ioc => (ioc.related_events || []).some(eid => caseIOCIds.has(eid)));

  const affectedUsers = [...new Set(timeline.map(e => e.username).filter(Boolean))];
  const affectedHosts = [...new Set(timeline.map(e => e.hostname).filter(Boolean))];
  const affectedIPs = [...new Set(timeline.map(e => e.source_ip).filter(Boolean))];

  const updateCaseStatus = async (status: string) => {
    setStatusUpdating(true);
    try {
      await axios.put(`${API}/api/cases/${id}/status`, { status });
      setCaseData({ ...caseData, status });
    } catch (e) { console.error(e); }
    finally { setStatusUpdating(false); }
  };

  const addNote = async () => {
    // We don't have notes route implemented in backend for this mock yet, so just update locally if needed
    // Assuming backend endpoint exists or will just clear input
    setNoteText('');
  };

  if (loading) return (
    <div className="space-y-6 pb-12 max-w-[1400px]">
      <div className="h-8 w-32 bg-white/5 animate-pulse rounded" />
      <div className="h-12 w-64 bg-white/5 animate-pulse rounded" />
      <div className="h-96 bg-white/5 animate-pulse rounded-2xl" />
    </div>
  );

  if (!caseData) return (
    <div className="space-y-6 pb-12 max-w-[1400px]">
      <button onClick={() => navigate('/cases')} className="text-muted hover:text-white flex items-center gap-2 text-[13px]">
        <ArrowLeft size={16} /> Back to Cases
      </button>
      <GlassPanel className="p-16 text-center text-muted">Case not found.</GlassPanel>
    </div>
  );

  return (
    <div className="space-y-6 pb-12 max-w-[1400px] animate-in fade-in duration-500">
      {/* Back */}
      <button onClick={() => navigate('/cases')} className="text-muted hover:text-white transition-colors flex items-center gap-2 text-[13px]">
        <ArrowLeft size={16} /> Back to Cases
      </button>

      {/* Header Section */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-4 mb-2">
            <h1 className="text-[28px] font-light tracking-tight text-white">{caseData.id}</h1>
            <span className={`text-[10px] font-semibold uppercase tracking-widest px-3 py-1 rounded border ${
              caseData.priority === 'CRITICAL' ? 'text-critical bg-critical/10 border-critical/20'
              : caseData.priority === 'HIGH' ? 'text-high bg-high/10 border-high/20'
              : caseData.priority === 'MEDIUM' ? 'text-medium bg-medium/10 border-medium/20'
              : 'text-low bg-low/10 border-low/20'
            }`}>{caseData.priority}</span>
          </div>
          <p className="text-[14px] text-muted font-light">{caseData.title}</p>
        </div>
        
        <div className="flex gap-4 items-center">
          <div className="relative">
            {showStatusDropdown && (
              <div 
                className="fixed inset-0 z-40" 
                onClick={() => setShowStatusDropdown(false)} 
              />
            )}
            <button
              onClick={() => setShowStatusDropdown(!showStatusDropdown)}
              disabled={statusUpdating}
              className={`relative z-40 bg-black/40 border rounded-lg px-4 py-2 text-[12px] font-medium uppercase tracking-wider flex items-center gap-2 focus:outline-none transition-colors ${
                caseData.status === 'OPEN' ? 'border-primary/50 text-primary' :
                caseData.status === 'INVESTIGATING' ? 'border-medium/50 text-medium' :
                caseData.status === 'CONTAINED' ? 'border-success/50 text-success' :
                'border-white/10 text-muted'
              }`}
            >
              {caseData.status} <span className="text-[10px]">▼</span>
            </button>
            
            {showStatusDropdown && (
              <div className="absolute top-full right-0 mt-1.5 w-48 rounded-xl bg-[#0c1018] border border-white/10 shadow-[0_12px_30px_rgba(0,0,0,0.9)] backdrop-blur-xl z-50 py-1.5 overflow-hidden">
                {['OPEN', 'INVESTIGATING', 'CONTAINED', 'CLOSED'].map((statusOption) => (
                  <button
                    key={statusOption}
                    onClick={() => { updateCaseStatus(statusOption); setShowStatusDropdown(false); }}
                    className={`w-full text-left px-4 py-2 text-[12px] font-mono font-medium transition-colors flex items-center justify-between cursor-pointer ${
                      caseData.status === statusOption
                        ? 'bg-indigo-600/30 text-indigo-300 font-semibold'
                        : 'text-slate-300 hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    {statusOption}
                    {caseData.status === statusOption && <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button onClick={() => updateCaseStatus('CLOSED')} className="btn-secondary text-[12px] flex items-center gap-2">
            <CheckCircle2 size={14} /> Close Case
          </button>
        </div>
      </div>

      {/* Triage Summary Ribbon (Key Metrics Capsule) */}
      <div className="grid grid-cols-4 gap-4">
        <GlassPanel className="p-5 flex items-center gap-5 hover:border-primary/20 transition-colors">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
            <Activity size={20} />
          </div>
          <div>
            <div className="text-[11px] text-muted tracking-widest uppercase mb-1">Correlated Events</div>
            <div className="text-2xl font-light text-white">{timeline.length}</div>
          </div>
        </GlassPanel>

        <GlassPanel className="p-5 flex items-center gap-5 hover:border-high/20 transition-colors">
          <div className="w-10 h-10 rounded-full bg-high/10 flex items-center justify-center text-high">
            <User size={20} />
          </div>
          <div>
            <div className="text-[11px] text-muted tracking-widest uppercase mb-1">Targeted Identities</div>
            <div className="text-lg font-light text-white truncate max-w-[150px]" title={affectedUsers.join(', ')}>
              {affectedUsers.length > 0 ? affectedUsers.join(', ') : '0'}
            </div>
          </div>
        </GlassPanel>

        <GlassPanel className="p-5 flex items-center gap-5 hover:border-medium/20 transition-colors">
          <div className="w-10 h-10 rounded-full bg-medium/10 flex items-center justify-center text-medium">
            <Monitor size={20} />
          </div>
          <div>
            <div className="text-[11px] text-muted tracking-widest uppercase mb-1">Impacted Hosts</div>
            <div className="text-lg font-light text-white truncate max-w-[150px]" title={affectedHosts.join(', ')}>
              {affectedHosts.length > 0 ? affectedHosts.join(', ') : '0'}
            </div>
          </div>
        </GlassPanel>

        <GlassPanel className="p-5 flex items-center gap-5 hover:border-critical/20 transition-colors">
          <div className="w-10 h-10 rounded-full bg-critical/10 flex items-center justify-center text-critical">
            <Crosshair size={20} />
          </div>
          <div>
            <div className="text-[11px] text-muted tracking-widest uppercase mb-1">Active Indicators</div>
            <div className="text-2xl font-light text-white">{caseIOCs.length}</div>
          </div>
        </GlassPanel>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-white/5 pb-0">
        {TABS.map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-5 py-3 text-[12px] font-medium transition-all border-b-2 -mb-px flex items-center gap-2 ${
              activeTab === tab
                ? 'text-primary border-primary bg-primary/5'
                : 'text-muted border-transparent hover:text-white/70 hover:bg-white/[0.02]'
            }`}
          >
            {tab === 'Overview & Evidence' && <Shield size={14} />}
            {tab === 'Forensic Timeline' && <Clock size={14} />}
            {tab === 'Attack Reconstruction' && <Network size={14} />}
            {tab === 'Report Preview' && <FileCheck size={14} />}
            {tab}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <motion.div key={activeTab} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        
        {activeTab === 'Overview & Evidence' && (
          <div className="grid grid-cols-3 gap-6">
            <div className="col-span-2 space-y-6">
              
              <GlassPanel className="p-0 overflow-hidden">
                <div className="p-6 border-b border-white/5">
                  <h3 className="text-[11px] font-semibold text-muted tracking-widest uppercase">Correlated Events & Ledger</h3>
                </div>
                <div className="overflow-auto custom-scrollbar max-h-[400px]">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-[#050505]/90 backdrop-blur">
                      <tr className="border-b border-white/5 text-[10px] text-muted uppercase tracking-widest">
                        <th className="px-5 py-3 font-medium">Time</th>
                        <th className="px-5 py-3 font-medium">Event Type</th>
                        <th className="px-5 py-3 font-medium">Source IP</th>
                        <th className="px-5 py-3 font-medium">Target</th>
                        <th className="px-5 py-3 font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {timeline.length === 0 ? (
                        <tr><td colSpan={5} className="px-5 py-12 text-center text-[13px] text-muted">No events logged.</td></tr>
                      ) : timeline.map((ev, i) => (
                        <tr key={i} onClick={() => handleEventClick(ev)} className="hover:bg-white/[0.02] cursor-pointer transition-colors group">
                          <td className="px-5 py-3 text-[11px] font-mono text-muted">{new Date(ev.timestamp).toLocaleTimeString()}</td>
                          <td className="px-5 py-3 text-[12px] font-medium text-white/90">{ev.event_type}</td>
                          <td className="px-5 py-3 text-[12px] font-mono text-muted group-hover:text-white/80">{ev.source_ip || '—'}</td>
                          <td className="px-5 py-3 text-[12px] text-white/80">{ev.username || ev.hostname || '—'}</td>
                          <td className="px-5 py-3 text-[11px] text-primary group-hover:underline">Inspect JSON</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </GlassPanel>
            </div>
            
            <div className="space-y-6">
              <GlassPanel className="p-6">
                <h3 className="text-[11px] font-semibold text-muted tracking-widest uppercase mb-4">Analyst Notes & Findings</h3>
                <div className="space-y-4 mb-4">
                  {(caseData.notes || []).length === 0 ? (
                    <div className="text-[12px] text-muted italic">No investigation findings recorded yet.</div>
                  ) : (caseData.notes || []).map((note: any, i: number) => (
                    <div key={i} className="bg-white/[0.02] border border-white/5 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-medium text-primary">{note.author}</span>
                        <span className="text-[10px] text-muted font-mono">{new Date(note.created_at).toLocaleDateString()}</span>
                      </div>
                      <p className="text-[12px] text-white/80">{note.content}</p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-col gap-2">
                  <textarea 
                    value={noteText} onChange={e => setNoteText(e.target.value)} 
                    placeholder="Document your findings..."
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-[12px] text-white placeholder:text-muted/50 focus:outline-none focus:border-primary/50 min-h-[100px] resize-none"
                  />
                  <button onClick={addNote} className="btn-primary text-[12px] flex items-center justify-center gap-2 py-2">
                    <Send size={14} /> Add Note
                  </button>
                </div>
              </GlassPanel>
            </div>
          </div>
        )}

        {activeTab === 'Forensic Timeline' && (
          <GlassPanel className="p-8 min-h-[400px]">
            <h3 className="text-[12px] font-semibold text-muted tracking-widest uppercase mb-8">Chronological Execution Rail</h3>
            {timeline.length === 0 ? (
              <div className="text-center text-muted py-12">No events correlated to this case yet.</div>
            ) : (
              <div className="relative pl-6 space-y-8">
                {/* Vertical Rail Line */}
                <div className="absolute top-2 bottom-2 left-[11px] w-0.5 bg-white/10" />
                
                {timeline.map((ev, i) => {
                  const isMalicious = ev.event_type?.includes('powershell') || ev.event_type?.includes('auth_fail') || ev.event_type?.includes('anomaly');
                  return (
                    <div key={i} className="relative group cursor-pointer" onClick={() => handleEventClick(ev)}>
                      {/* Node Dot */}
                      <div className={`absolute -left-6 top-1.5 w-3 h-3 rounded-full border-2 border-[#050505] transition-transform group-hover:scale-125 ${
                        isMalicious ? 'bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.6)]' : 'bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.6)]'
                      }`} />
                      
                      {/* Event Content */}
                      <div className="glass-panel p-5 hover:border-white/20 transition-all">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <span className="text-[11px] font-mono text-muted">{new Date(ev.timestamp).toLocaleString()}</span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono border border-white/10 bg-white/5 text-white/70">
                              {ev.event_type}
                            </span>
                          </div>
                          <button className="text-[11px] text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                            View Payload &rarr;
                          </button>
                        </div>
                        
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-[12px]">
                          <div>
                            <div className="text-[10px] uppercase tracking-widest text-muted/60 mb-1">Source</div>
                            <div className="text-white/90">{ev.source || 'sysmon'}</div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-widest text-muted/60 mb-1">Target Identity</div>
                            <div className="text-white/90">{ev.username || '—'}</div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-widest text-muted/60 mb-1">Impacted Host</div>
                            <div className="text-white/90">{ev.hostname || '—'}</div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-widest text-muted/60 mb-1">Source IP</div>
                            <div className="text-white/90 font-mono">{ev.source_ip || '—'}</div>
                          </div>
                        </div>

                        {(ev.command_line || ev.process) && (
                          <div className="mt-4 p-3 rounded bg-black/40 border border-white/5 text-[11px] text-slate-300 font-mono break-all leading-relaxed">
                            {ev.command_line || ev.process}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassPanel>
        )}

        {activeTab === 'Attack Reconstruction' && (
          <GlassPanel className="p-8 min-h-[400px]">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-[12px] font-semibold text-muted tracking-widest uppercase">MITRE ATT&CK Path</h3>
              <div className="flex gap-4 text-[10px] font-mono text-muted uppercase">
                <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-rose-500" /> Malicious</span>
                <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-amber-500" /> Suspicious</span>
                <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-indigo-500" /> Informational</span>
              </div>
            </div>

            {timeline.length === 0 ? (
              <div className="text-center text-muted py-12">No data available for reconstruction.</div>
            ) : (
              <div className="relative flex items-center gap-2 overflow-x-auto pb-8 pt-4 px-4 scrollbar-hide">
                {timeline.map((ev, i) => {
                  const isMalicious = ev.event_type?.includes('powershell') || ev.event_type?.includes('auth_fail') || ev.severity === 'CRITICAL';
                  const isSuspicious = ev.event_type?.includes('anomaly') || ev.severity === 'HIGH';
                  const colorClass = isMalicious ? 'border-rose-500/50 shadow-[0_0_15px_rgba(244,63,94,0.3)]' : 
                                    isSuspicious ? 'border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.3)]' : 
                                    'border-indigo-500/50 shadow-[0_0_15px_rgba(99,102,241,0.3)]';
                  const dotClass = isMalicious ? 'bg-rose-500' : isSuspicious ? 'bg-amber-500' : 'bg-indigo-500';

                  return (
                    <motion.div 
                      key={i}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="flex items-center shrink-0"
                    >
                      {/* Node */}
                      <div 
                        className={`relative w-48 h-28 bg-[#0a0d14] rounded-xl border ${colorClass} p-4 flex flex-col justify-center cursor-pointer hover:bg-white/[0.03] transition-all`}
                        onClick={() => handleEventClick(ev)}
                      >
                        <div className={`absolute -top-1.5 -right-1.5 w-3 h-3 rounded-full ${dotClass} border-2 border-[#0a0d14]`} />
                        <div className="text-[10px] font-mono text-muted mb-2">{new Date(ev.timestamp).toLocaleTimeString()}</div>
                        <div className="text-[12px] font-medium text-white/90 truncate" title={ev.event_type}>
                          {ev.event_type.replace(/_/g, ' ').toUpperCase()}
                        </div>
                        <div className="text-[10px] text-white/60 mt-2 truncate font-mono">
                          {ev.username || ev.source_ip || ev.hostname || 'System Event'}
                        </div>
                      </div>

                      {/* Connector Line */}
                      {i < timeline.length - 1 && (
                        <div className="w-12 h-[2px] bg-white/10 relative">
                          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-1.5 border-t-2 border-r-2 border-white/30 rotate-45 transform origin-center" />
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            )}
          </GlassPanel>
        )}

        {activeTab === 'Report Preview' && (
          <GlassPanel className="p-0 overflow-hidden flex flex-col h-[800px] border-dashed border-white/20">
            <iframe 
              src={`/cases/${id}/report`}
              className="w-full h-full border-none bg-[#050505]"
              title="Report Preview"
            />
          </GlassPanel>
        )}
      </motion.div>

      <EvidenceDrawer 
        isOpen={isDrawerOpen} 
        onClose={() => setIsDrawerOpen(false)} 
        event={selectedEvent} 
      />
    </div>
  );
}
