import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Clock, User, Monitor, Shield, Send, Crosshair, Network, FileCheck, CheckCircle2, Activity } from 'lucide-react';

import { motion } from 'framer-motion';
import { GlassPanel } from '../components/common/GlassPanel';
import { EvidenceDrawer } from '../components/events/EvidenceDrawer';
import apiClient from '../config/api';

const TABS = ['Overview & Evidence', 'Forensic Timeline', 'Attack Reconstruction', 'Response & Conclusion', 'Report Preview'];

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
  const [caseConclusion, setCaseConclusion] = useState('');

  const [classificationType, setClassificationType] = useState('Credential Access');
  const [classificationCategory, setClassificationCategory] = useState('Malicious Activity');
  const [securityImpact, setSecurityImpact] = useState('HIGH');
  const [operationalImpact, setOperationalImpact] = useState('LOW');
  const [dataImpact, setDataImpact] = useState('NOT OBSERVED');
  const [containmentState, setContainmentState] = useState('NOT STARTED');
  const [eradicationState] = useState('NOT STARTED');
  const [recoveryState] = useState('NOT STARTED');
  const [rootCause, setRootCause] = useState('NOT YET DETERMINED');
  const [closureReason] = useState('Confirmed Incident - Response Completed');

  const [caseResolution, setCaseResolution] = useState('TRUE_POSITIVE');

  const [selectedContainment, setSelectedContainment] = useState('');
  const [containmentResult, setContainmentResult] = useState<{status: string, message: string} | null>(null);
  const [impactSaving, setImpactSaving] = useState(false);
  const [impactSaved, setImpactSaved] = useState(false);


  const handleEventClick = (ev: any) => {
    setSelectedEvent(ev);
    setIsDrawerOpen(true);
  };

  const fetchData = async () => {
    try {
      const [caseRes, timelineRes, alertsRes, iocsRes] = await Promise.all([
        apiClient.get(`/api/cases/${id}`).catch(() => ({ data: null })),
        apiClient.get(`/api/cases/${id}/timeline`).catch(() => ({ data: [] })),
        apiClient.get(`/api/alerts?limit=500`).catch(() => ({ data: [] })),
        apiClient.get(`/api/iocs?limit=500`).catch(() => ({ data: [] })),
      ]);
      setCaseData(caseRes.data);
      const impact = caseRes.data || {};
      if (impact.security_impact) setSecurityImpact(impact.security_impact);
      if (impact.operational_impact) setOperationalImpact(impact.operational_impact);
      if (impact.data_impact) setDataImpact(impact.data_impact);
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
  const caseIOCs = allIOCs.filter(ioc => (ioc.related_events || []).some((eid: any) => caseIOCIds.has(eid)));

  const affectedUsers = [...new Set(timeline.map(e => e.username).filter(Boolean))];
  const affectedHosts = [...new Set(timeline.map(e => e.hostname).filter(Boolean))];
  
  const updateCaseStatus = async (status: string) => {
    setStatusUpdating(true);
    try {
      await apiClient.put(`/api/cases/${id}/status`, { status });
      setCaseData({ ...caseData, status });
    } catch (e) { console.error(e); }
    finally { setStatusUpdating(false); }
  };

  const saveImpactAssessment = async () => {
    setImpactSaving(true);
    setImpactSaved(false);
    try {
      await apiClient.put(`/api/cases/${id}`, {
        security_impact: securityImpact,
        operational_impact: operationalImpact,
        data_impact: dataImpact,
      });
      setCaseData({
        ...caseData,
        security_impact: securityImpact,
        operational_impact: operationalImpact,
        data_impact: dataImpact,
      });
      setImpactSaved(true);
    } catch (e) { console.error(e); }
    finally { setImpactSaving(false); }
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
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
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
                        ? 'bg-primary/30 text-primary font-semibold'
                        : 'text-slate-300 hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    {statusOption}
                    {caseData.status === statusOption && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
      <div className="flex gap-2 border-b border-white/5 pb-0 overflow-x-auto custom-scrollbar whitespace-nowrap">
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
            {tab === 'Response & Conclusion' && <CheckCircle2 size={14} />}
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
                        <tr key={i} className="hover:bg-white/[0.02] transition-colors group">
                          <td className="px-5 py-3 text-[11px] font-mono text-muted cursor-pointer" onClick={() => handleEventClick(ev)}>{new Date(ev.timestamp).toLocaleTimeString()}</td>
                          <td className="px-5 py-3 text-[12px] font-medium text-white/90 cursor-pointer" onClick={() => handleEventClick(ev)}>{ev.event_type}</td>
                          <td className="px-5 py-3 text-[12px] font-mono text-muted group-hover:text-white/80">{ev.source_ip || '—'}</td>
                          <td className="px-5 py-3 text-[12px] text-white/80">
                            {ev.username ? (
                              <Link to={`/users/${ev.username}`} className="text-primary hover:underline">{ev.username}</Link>
                            ) : ev.hostname ? (
                              <Link to={`/endpoints/${ev.hostname}`} className="text-primary hover:underline">{ev.hostname}</Link>
                            ) : '—'}
                          </td>
                          <td className="px-5 py-3 text-[11px] text-primary cursor-pointer hover:underline" onClick={() => handleEventClick(ev)}>Inspect JSON</td>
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
                        isMalicious ? 'bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.6)]' : 'bg-cyan-500 shadow-[0_0_10px_rgba(34,211,238,0.6)]'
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
                            <div className="text-white/90">{ev.username ? <Link to={`/users/${ev.username}`} className="text-primary hover:underline font-medium" onClick={e => e.stopPropagation()}>{ev.username}</Link> : '—'}</div>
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
                <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-cyan-500" /> Informational</span>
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
                                    'border-cyan-500/50 shadow-[0_0_15px_rgba(34,211,238,0.3)]';
                  const dotClass = isMalicious ? 'bg-rose-500' : isSuspicious ? 'bg-amber-500' : 'bg-cyan-500';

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

        {activeTab === 'Response & Conclusion' && (
          <GlassPanel className="p-8 max-w-4xl mx-auto space-y-8">
            <div>
              <h3 className="text-[14px] font-medium text-white tracking-wide mb-2">Case Resolution & Conclusion</h3>
              <p className="text-[13px] text-muted leading-relaxed">
                Summarize the overall case findings, impact, and final resolution. Submitting this will transition the case state and append the conclusion to the final report.
              </p>
            </div>
            
            <div className="space-y-5">

            <div className="border border-white/10 rounded-xl bg-black/40 p-6 space-y-4">
              <div>
                <h3 className="text-[13px] font-semibold text-white tracking-wide mb-1">Response Decision Playbook & Containment Simulation</h3>
                <p className="text-[11px] text-muted leading-relaxed">
                  What containment action is appropriate based on your investigation? (Simulation only)
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {[
                  { id: 'isolate_host', label: 'Isolate Host', desc: 'Isolate the affected host from the network.', type: 'appropriate', msg: 'Appropriate: Isolating the host prevents further lateral movement.' },
                  { id: 'disable_account', label: 'Disable Account', desc: 'Disable the compromised user account.', type: 'appropriate', msg: 'Appropriate: Stops the attacker from using stolen credentials.' },
                  { id: 'block_ip', label: 'Block IP', desc: 'Block the malicious external IP address.', type: 'appropriate', msg: 'Appropriate: Cuts off command & control communication.' },
                  { id: 'delete_evidence', label: 'Delete Evidence', desc: 'Delete logs to free up space.', type: 'inappropriate', msg: 'Inappropriate: Deleting evidence destroys forensic data.' },
                  { id: 'ignore_alert', label: 'Ignore Alert', desc: 'Mark as false positive without evidence.', type: 'inappropriate', msg: 'Inappropriate: Ignoring alerts without investigation leads to breaches.' },
                  { id: 'reboot_server', label: 'Reboot Server', desc: 'Reboot to clear memory.', type: 'inappropriate', msg: 'Inappropriate: Rebooting clears volatile memory (RAM) needed for forensics.' }
                ].map(action => (
                  <button key={action.id} 
                    onClick={() => {
                      setSelectedContainment(action.id); setContainmentState("COMPLETED");
                      setContainmentResult({ status: action.type, message: action.msg });
                      // Add to timeline simulation
                      const newTimelineEvent = {
                        timestamp: new Date().toISOString(),
                        event_type: `Containment: ${action.label}`,
                        username: 'Analyst',
                        source: 'Response Simulation',
                        severity: 'INFO',
                        command_line: `SIMULATED ACTION: ${action.label}\nRESULT: ${action.type.toUpperCase()}\nREASON: ${action.msg}`
                      };
                      setTimeline(prev => [...prev, newTimelineEvent]);
                    }}
                    className={`p-3 rounded-lg border text-left transition-all ${
                      selectedContainment === action.id 
                        ? 'border-primary/50 bg-primary/10 ring-1 ring-primary/50' 
                        : 'border-white/10 hover:border-white/20 bg-white/[0.02] hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="text-[12px] font-semibold text-white mb-1">{action.label}</div>
                    <div className="text-[10px] text-muted">{action.desc}</div>
                  </button>
                ))}
              </div>

              {containmentResult && (
                <div className={`mt-4 p-4 rounded-lg border text-[12px] ${
                  containmentResult.status === 'appropriate' 
                    ? 'border-success/30 bg-success/10 text-success' 
                    : 'border-critical/30 bg-critical/10 text-critical'
                }`}>
                  <div className="font-semibold mb-1 uppercase tracking-wider">{containmentResult.status} ACTION</div>
                  <div>{containmentResult.message}</div>
                  <div className="mt-2 text-[10px] opacity-70">A simulated entry has been added to the Forensic Timeline.</div>
                </div>
              )}
            </div>

              <div>
                <label className="block text-[11px] text-muted uppercase tracking-wider mb-3">Final Determination</label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { id: 'TRUE_POSITIVE', label: 'True Positive', desc: 'Confirmed Incident', color: 'border-critical/30 text-critical bg-critical/10' },
                    { id: 'BENIGN_EXPECTED', label: 'Benign/Expected', desc: 'Authorized Activity', color: 'border-success/30 text-success bg-success/10' },
                    { id: 'FALSE_POSITIVE', label: 'False Positive', desc: 'Rule/Logic Error', color: 'border-low/30 text-low bg-low/10' },
                    { id: 'INCONCLUSIVE', label: 'Inconclusive', desc: 'Insufficient Data', color: 'border-medium/30 text-medium bg-medium/10' }
                  ].map(det => (
                    <button key={det.id} onClick={() => setCaseResolution(det.id)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        caseResolution === det.id 
                          ? det.color + ' ring-1 ring-current' 
                          : 'border-white/10 text-white/70 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold mb-1">{det.label}</div>
                      <div className="text-[11px] opacity-70">{det.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              
              <div className="grid grid-cols-2 gap-4 mt-6 mb-6">
                <div>
                  <label className="block text-[11px] text-muted uppercase mb-1">Classification Type</label>
                  <input className="w-full bg-black/40 border border-white/10 rounded px-3 py-2 text-[12px] text-white" value={classificationType} onChange={e => setClassificationType(e.target.value)} />
                </div>
                <div>
                  <label className="block text-[11px] text-muted uppercase mb-1">Classification Category</label>
                  <input className="w-full bg-black/40 border border-white/10 rounded px-3 py-2 text-[12px] text-white" value={classificationCategory} onChange={e => setClassificationCategory(e.target.value)} />
                </div>
                <div>
                  <label className="block text-[11px] text-muted uppercase mb-1">Security Impact</label>
                  <select className="w-full bg-black/40 border border-white/10 rounded px-3 py-2 text-[12px] text-white" value={securityImpact} onChange={e => setSecurityImpact(e.target.value)}>
                    <option value="Not Yet Determined">NOT YET DETERMINED</option>
                    <option>HIGH</option><option>MEDIUM</option><option>LOW</option><option>NOT OBSERVED</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-muted uppercase mb-1">Operational Impact</label>
                  <select className="w-full bg-black/40 border border-white/10 rounded px-3 py-2 text-[12px] text-white" value={operationalImpact} onChange={e => setOperationalImpact(e.target.value)}>
                    <option value="Not Yet Determined">NOT YET DETERMINED</option>
                    <option>HIGH</option><option>MEDIUM</option><option>LOW</option><option>NOT OBSERVED</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-muted uppercase mb-1">Data Impact</label>
                  <select className="w-full bg-black/40 border border-white/10 rounded px-3 py-2 text-[12px] text-white" value={dataImpact} onChange={e => setDataImpact(e.target.value)}>
                    <option value="Not Yet Determined">NOT YET DETERMINED</option>
                    <option>HIGH</option><option>MEDIUM</option><option>LOW</option><option>NOT OBSERVED</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-muted uppercase mb-1">Root Cause</label>
                  <input className="w-full bg-black/40 border border-white/10 rounded px-3 py-2 text-[12px] text-white" value={rootCause} onChange={e => setRootCause(e.target.value)} />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3">
                {impactSaved && (
                  <span className="text-[11px] text-success uppercase tracking-wider">Impact assessment saved</span>
                )}
                <button
                  onClick={saveImpactAssessment}
                  disabled={impactSaving}
                  className="btn-secondary px-5 py-2 text-[12px] font-medium flex items-center gap-2 disabled:opacity-50"
                >
                  <FileCheck size={14} /> {impactSaving ? 'Saving...' : 'Save Impact Assessment'}
                </button>
              </div>

<div>
                <label className="block text-[11px] text-muted uppercase tracking-wider mb-2">Executive Summary & Root Cause</label>
                <textarea 
                  value={caseConclusion} onChange={e => setCaseConclusion(e.target.value)}
                  placeholder="Detail the root cause, timeline of events, impact, and remediation steps taken..."
                  className="w-full bg-black/40 border border-white/10 rounded-xl px-5 py-4 text-[13px] text-white/90 placeholder:text-muted/50 focus:outline-none focus:border-primary/50 resize-none min-h-[150px] leading-relaxed"
                />
              </div>

              <div className="pt-6 border-t border-white/10 flex justify-end gap-3">
                <button 
                  onClick={() => {

                    const updatePayload = {
                      classification_type: classificationType,
                      classification_category: classificationCategory,
                      determination: caseResolution === 'TRUE_POSITIVE' ? 'TP' : caseResolution === 'FALSE_POSITIVE' ? 'FP' : caseResolution === 'BENIGN_EXPECTED' ? 'BENIGN' : 'INCONCLUSIVE',
                      security_impact: securityImpact,
                      operational_impact: operationalImpact,
                      data_impact: dataImpact,
                      containment_state: containmentState,
                      containment_actions: containmentState === 'COMPLETED' ? [{ action: selectedContainment.replace(/_/g, ' ').toUpperCase(), timestamp: new Date().toISOString(), actor: "Analyst (SIMULATION ONLY)", execution_mode: "SIMULATED" }] : [],
                      eradication_state: eradicationState,
                      eradication_actions: eradicationState === 'COMPLETED' ? [{ action: "Removed malicious artifacts", timestamp: new Date().toISOString(), actor: "Analyst (SIMULATION ONLY)", execution_mode: "SIMULATED" }] : [],
                      recovery_state: recoveryState,
                      recovery_actions: recoveryState === 'COMPLETED' ? [{ action: "Restored affected systems", timestamp: new Date().toISOString(), actor: "Analyst (SIMULATION ONLY)", execution_mode: "SIMULATED" }] : [],
                      root_cause: rootCause,
                      root_cause_explanation: caseConclusion,
                      closure_reason: closureReason,
                      recommendations: [{recommendation: 'Enforce MFA', status: 'PENDING'}, {recommendation: 'Update EDR rules', status: 'PENDING'}],
                      lessons_learned: [{lesson: 'Better monitoring needed for privileged accounts'}, {lesson: 'Incident response time was satisfactory'}],
                      pending_actions: [{action: 'Verify MFA rollout across all accounts', status: 'PENDING'}]
                    };
                    apiClient.put(`/api/cases/${id}`, updatePayload).then(() => {
                      updateCaseStatus('CLOSED');
                      setActiveTab('Report Preview');
                    }).catch(console.error);

}}
                  disabled={!caseConclusion.trim()}
                  className="btn-primary px-6 py-2.5 text-[13px] font-medium flex items-center gap-2"
                >
                  <CheckCircle2 size={16} /> Finalize Case & Close
                </button>
              </div>
            </div>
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
