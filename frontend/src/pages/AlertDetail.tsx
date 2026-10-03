import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';

import {
  ArrowLeft, Clock, User, MapPin, Monitor, Shield, ChevronDown, Send, ExternalLink, LinkIcon, BookOpen, FileText
} from 'lucide-react';
import apiClient from '../config/api';
import { DecisionPlaybook } from '../components/playbook/DecisionPlaybook';

const STATUS_FLOW = ['NEW', 'ACKNOWLEDGED', 'INVESTIGATING', 'ESCALATED', 'RESOLVED', 'FALSE_POSITIVE'];
const SEVERITY_OPTIONS = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

const STATUS_COLORS: Record<string, string> = {
  NEW: 'text-critical bg-critical/10 border-critical/20',
  ACKNOWLEDGED: 'text-high bg-high/10 border-high/20',
  INVESTIGATING: 'text-medium bg-medium/10 border-medium/20',
  ESCALATED: 'text-primary bg-primary/10 border-primary/20',
  RESOLVED: 'text-success bg-success/10 border-success/20',
  FALSE_POSITIVE: 'text-low bg-low/10 border-low/20',
};

const SEVERITY_COLORS: Record<string, string> = {
  CRITICAL: 'text-critical',
  HIGH: 'text-high',
  MEDIUM: 'text-medium',
  LOW: 'text-low',
};

export default function AlertDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [alert, setAlert] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState('');
  const [submittingNote, setSubmittingNote] = useState(false);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [showSeverityDropdown, setShowSeverityDropdown] = useState(false);
  const [showAssignInput, setShowAssignInput] = useState(false);
  const [assignValue, setAssignValue] = useState('');
  const [caseCreating, setCaseCreating] = useState(false);
  const [activeTab, setActiveTab] = useState('Evidence & Notes');
  
  const [showAttachCase, setShowAttachCase] = useState(false);
  const [attachCaseId, setAttachCaseId] = useState('');

  const fetchAlert = async () => {
    try {
      const res = await apiClient.get(`/api/alerts/${id}`);
      setAlert(res.data);
    } catch (error) {
      console.error("Error fetching alert detail", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlert();
  }, [id]);

  const updateAlert = async (patch: any) => {
    try {
      await apiClient.patch(`/api/alerts/${id}`, patch);
      fetchAlert();
    } catch (error) {
      console.error("Error updating alert", error);
    }
  };

  const handleAddNote = async () => {
    if (!noteText.trim()) return;
    setSubmittingNote(true);
    try {
      await apiClient.post(`/api/alerts/${id}/notes`, {
        content: noteText.trim(),
        author: 'Analyst'
      });
      setNoteText('');
      fetchAlert();
    } catch (error) {
      console.error("Error adding note", error);
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleCreateCase = async () => {
    setCaseCreating(true);
    try {
      const res = await apiClient.post(`/api/cases`, {
        title: `Incident: ${alert?.rule_name || id}`,
        priority: alert?.severity || "HIGH",
        status: "INVESTIGATING",
        assigned_analyst: "Analyst",
        alert_id: id
      });
      fetchAlert();
      if (res.data?.id) {
        navigate(`/cases/${res.data.id}`);
      }
    } catch (error) {
      console.error("Error creating case", error);
    } finally {
      setCaseCreating(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 pb-12 max-w-[1400px]">
        <div className="h-8 w-32 bg-white/5 animate-pulse rounded" />
        <div className="h-12 w-64 bg-white/5 animate-pulse rounded" />
        <div className="grid grid-cols-3 gap-5">
          {[1,2,3].map(i => <div key={i} className="h-48 bg-white/5 animate-pulse rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (!alert) {
    return (
      <div className="space-y-6 pb-12 max-w-[1400px]">
        <button onClick={() => navigate('/alerts')} className="text-muted hover:text-white transition-colors flex items-center gap-2 text-[13px]">
          <ArrowLeft size={16} /> Back to Alerts
        </button>
        <div className="glass-panel p-16 text-center text-muted">Alert not found.</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 max-w-[1400px] animate-in fade-in duration-500">
      
      {/* Back */}
      <button onClick={() => navigate('/alerts')} className="text-muted hover:text-white transition-colors flex items-center gap-2 text-[13px]">
        <ArrowLeft size={16} /> Back to Alerts
      </button>

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-4 mb-2">
            <h1 className="text-[28px] font-light tracking-tight text-white">{alert.id}</h1>
            <span className={`text-[10px] font-semibold uppercase tracking-widest px-3 py-1 rounded border ${STATUS_COLORS[alert.status] || 'text-muted bg-white/5 border-white/10'}`}>
              {alert.status}
            </span>
          </div>
          <p className="text-[14px] text-muted font-light">
            Rule: <span className="text-white/80 font-medium">{alert.rule_id}</span>
            {alert.rule_name && <span className="text-muted ml-2">— {alert.rule_name}</span>}
          </p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        
        {/* Left: Alert Info + Triage Actions */}
        <div className="space-y-5">
          
          {/* Core Info */}
          <div className="glass-panel p-6 space-y-5">
            <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase">Alert Details</h3>
            
            <div className="grid grid-cols-2 gap-4 text-[13px]">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-muted/60 mb-1">Severity</div>
                <div className="relative">
                  <button
                    onClick={() => { setShowSeverityDropdown(!showSeverityDropdown); setShowStatusDropdown(false); setShowAssignInput(false); }}
                    className={`font-semibold flex items-center gap-1.5 hover:opacity-80 transition-opacity ${SEVERITY_COLORS[alert.severity] || 'text-muted'}`}
                  >
                    {alert.severity} <ChevronDown size={12} />
                  </button>
                  {showSeverityDropdown && (
                    <div className="absolute top-full left-0 mt-1 glass-panel p-1 z-50 min-w-[120px]">
                      {SEVERITY_OPTIONS.map(s => (
                        <button key={s} onClick={() => { updateAlert({ severity: s }); setShowSeverityDropdown(false); }}
                          className={`w-full text-left px-3 py-1.5 text-[12px] rounded hover:bg-white/5 transition-colors ${SEVERITY_COLORS[s]}`}
                        >{s}</button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-widest text-muted/60 mb-1">Confidence</div>
                <div className="text-white/90 font-medium">{alert.confidence != null ? `${(alert.confidence * 100).toFixed(0)}%` : 'Not recorded'}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-widest text-muted/60 mb-1">First Seen</div>
                <div className="text-white/80 font-mono text-[12px]">{alert.first_seen && !isNaN(new Date(alert.first_seen).getTime()) ? new Date(alert.first_seen).toLocaleString() : 'Not recorded'}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-widest text-muted/60 mb-1">Last Seen</div>
                <div className="text-white/80 font-mono text-[12px]">{alert.last_seen && !isNaN(new Date(alert.last_seen).getTime()) ? new Date(alert.last_seen).toLocaleString() : 'Not recorded'}</div>
              </div>
            </div>
          </div>

          {/* Context */}
          <div className="glass-panel p-6 space-y-4">
            <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase">Context</h3>
            <div className="space-y-3 text-[13px]">
              <div className="flex items-center gap-3">
                <User size={14} className="text-muted" />
                <span className="text-muted w-16">User</span>
                {alert.username ? (
                  <Link to={`/users/${alert.username}`} className="text-primary hover:underline font-medium">{alert.username}</Link>
                ) : (
                  <span className="text-white/90 font-medium">—</span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <Monitor size={14} className="text-muted" />
                <span className="text-muted w-16">Host</span>
                {alert.hostname ? (
                  <Link to={`/endpoints/${alert.hostname}`} className="text-primary hover:underline font-medium">{alert.hostname}</Link>
                ) : (
                  <span className="text-white/90 font-medium">—</span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <MapPin size={14} className="text-muted" />
                <span className="text-muted w-16">Source IP</span>
                <span className="text-white/90 font-medium font-mono">{alert.source_ip || '—'}</span>
              </div>
              <div className="flex items-center gap-3">
                <Clock size={14} className="text-muted" />
                <span className="text-muted w-16">Created</span>
                <span className="text-white/80 font-mono text-[12px]">{new Date(alert.created_at || alert.timestamp).toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Triage Actions */}
          <div className="glass-panel p-6 space-y-4 !overflow-visible relative z-20">
            <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase">Triage Actions</h3>
            
            <div className="space-y-2">
              {/* Status */}
              <div className="relative">
                {showStatusDropdown && (
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setShowStatusDropdown(false)} 
                  />
                )}
                <button onClick={() => { setShowStatusDropdown(!showStatusDropdown); setShowSeverityDropdown(false); setShowAssignInput(false); }}
                  className="w-full btn-secondary text-left flex items-center justify-between text-[13px] relative z-40"
                >
                  <span>Change Status</span><ChevronDown size={14} />
                </button>
                {showStatusDropdown && (
                  <div className="absolute top-full left-0 mt-1.5 w-full rounded-xl bg-[#0c1018] border border-white/10 shadow-[0_12px_30px_rgba(0,0,0,0.9)] backdrop-blur-xl z-50 py-1.5 overflow-hidden">
                    {STATUS_FLOW.map((statusOption) => (
                      <button
                        key={statusOption}
                        type="button"
                        onClick={() => { updateAlert({ status: statusOption }); setShowStatusDropdown(false); }}
                        className={`w-full text-left px-4 py-2.5 text-xs font-mono font-medium transition-colors flex items-center justify-between cursor-pointer ${
                          alert.status === statusOption
                            ? 'bg-cyan-600/30 text-cyan-300 font-semibold'
                            : 'text-slate-300 hover:bg-white/[0.08] hover:text-white'
                        }`}
                      >
                        <span>{statusOption.replace('_', ' ')}</span>
                        {alert.status === statusOption && <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Assign */}
              <div className="relative">
                {showAssignInput ? (
                  <div className="flex gap-2">
                    <input value={assignValue} onChange={e => setAssignValue(e.target.value)}
                      placeholder="Analyst name"
                      className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-[13px] text-white placeholder:text-muted/50 focus:outline-none focus:border-primary/50"
                      onKeyDown={e => { if (e.key === 'Enter' && assignValue.trim()) { updateAlert({ assigned_analyst: assignValue.trim() }); setShowAssignInput(false); setAssignValue(''); } }}
                    />
                    <button onClick={() => { if (assignValue.trim()) { updateAlert({ assigned_analyst: assignValue.trim() }); setShowAssignInput(false); setAssignValue(''); } }}
                      className="btn-primary text-[12px] px-3"
                    >Set</button>
                  </div>
                ) : (
                  <button onClick={() => { setShowAssignInput(true); setShowStatusDropdown(false); setShowSeverityDropdown(false); }}
                    className="w-full btn-secondary text-left flex items-center justify-between text-[13px]"
                  >
                    <span>{alert.assigned_analyst ? `Assigned: ${alert.assigned_analyst}` : 'Assign Analyst'}</span><ChevronDown size={14} />
                  </button>
                )}
              </div>

              {/* Create Case */}
              {alert.status !== 'RESOLVED' && alert.status !== 'FALSE_POSITIVE' && !alert.case_id && (
                <div className="space-y-2 mt-2">
                  <button onClick={handleCreateCase} disabled={caseCreating}
                    className="w-full btn-primary text-[13px] flex items-center justify-center gap-2"
                  >
                    <LinkIcon size={14} />
                    {caseCreating ? 'Creating...' : 'Escalate to New Case'}
                  </button>
                  {showAttachCase ? (
                    <div className="flex gap-2">
                      <input value={attachCaseId} onChange={e => setAttachCaseId(e.target.value)}
                        placeholder="CASE-XXXXXX"
                        className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-[13px] text-white placeholder:text-muted/50 focus:outline-none focus:border-primary/50"
                        onKeyDown={e => { if (e.key === 'Enter' && attachCaseId.trim()) { updateAlert({ case_id: attachCaseId.trim() }); setShowAttachCase(false); setAttachCaseId(''); } }}
                      />
                      <button onClick={() => { if (attachCaseId.trim()) { updateAlert({ case_id: attachCaseId.trim() }); setShowAttachCase(false); setAttachCaseId(''); } }}
                        className="btn-secondary text-[12px] px-3"
                      >Attach</button>
                    </div>
                  ) : (
                    <button onClick={() => { setShowAttachCase(true); setShowAssignInput(false); setShowStatusDropdown(false); setShowSeverityDropdown(false); }}
                      className="w-full btn-secondary text-[13px] flex items-center justify-center gap-2"
                    >
                      <LinkIcon size={14} /> Attach to Existing Case
                    </button>
                  )}
                </div>
              )}

              {alert.case_id && (
                <Link to={`/cases/${alert.case_id}`}
                  className="w-full btn-secondary text-[13px] flex items-center justify-center gap-2 mt-2 border-primary/30 text-primary hover:bg-primary/10"
                >
                  <ExternalLink size={14} /> View Case {alert.case_id}
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Right: Evidence, Events, Notes */}
        <div className="lg:col-span-2 space-y-5">
          
          {/* Why Did This Alert Fire? */}
          {(alert.rule_description || alert.rule_conditions) && (
            <div className="glass-panel p-6 border-l-4 border-primary">
              <h3 className="text-[10px] font-semibold text-primary tracking-widest uppercase mb-4">Why did this alert fire?</h3>
              {alert.rule_description && (
                <p className="text-[13px] text-white/90 mb-4 leading-relaxed">{alert.rule_description}</p>
              )}
              
              {alert.evidence && alert.evidence.length > 0 && (
                <div className="mb-4 p-4 bg-primary/10 border border-primary/20 rounded-lg">
                  <div className="text-[10px] text-primary uppercase tracking-wider mb-2">Detection Decision</div>
                  <div className="text-[13px] text-white/90 font-mono">
                    {alert.evidence[0]}
                  </div>
                </div>
              )}

              {alert.rule_conditions && (
                <details className="group">
                  <summary className="text-[10px] text-primary/70 uppercase tracking-widest font-medium cursor-pointer list-none hover:text-primary transition-colors flex items-center gap-1 mb-2">
                    Technical Evaluation <ChevronDown size={12} className="group-open:rotate-180 transition-transform" />
                  </summary>
                  <div className="bg-black/40 p-4 rounded-lg border border-white/5 mt-2">
                    <pre className="font-mono text-[11px] text-muted overflow-x-auto whitespace-pre-wrap">
                      {JSON.stringify(alert.rule_conditions, null, 2)}
                    </pre>
                  </div>
                </details>
              )}
            </div>
          )}

          {/* Tabs */}
          <div className="flex gap-2 border-b border-white/5 pb-0 mt-6">
            <button onClick={() => setActiveTab('Evidence & Notes')}
              className={`px-5 py-3 text-[12px] font-medium transition-all border-b-2 -mb-px flex items-center gap-2 ${
                activeTab === 'Evidence & Notes'
                  ? 'text-primary border-primary bg-primary/5'
                  : 'text-muted border-transparent hover:text-white/70 hover:bg-white/[0.02]'
              }`}
            >
              <FileText size={14} /> Evidence & Notes
            </button>
            <button onClick={() => setActiveTab('Guided Playbook')}
              className={`px-5 py-3 text-[12px] font-medium transition-all border-b-2 -mb-px flex items-center gap-2 ${
                activeTab === 'Guided Playbook'
                  ? 'text-primary border-primary bg-primary/5'
                  : 'text-muted border-transparent hover:text-white/70 hover:bg-white/[0.02]'
              }`}
            >
              <BookOpen size={14} /> Guided Playbook
            </button>
          </div>

          {activeTab === 'Evidence & Notes' && (
            <div className="space-y-5 mt-5 animate-in fade-in">
              {/* Evidence */}
              <div className="glass-panel p-6">
                <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase mb-4">Matched Evidence</h3>
                <div className="space-y-2">
                  {(alert.evidence || []).map((ev: string, i: number) => (
                    <div key={i} className="flex items-start gap-3 bg-white/[0.02] border border-white/5 rounded-lg p-3">
                      <Shield size={14} className="text-primary mt-0.5 shrink-0" />
                      <span className="text-[13px] text-white/80 leading-relaxed">{ev}</span>
                    </div>
                  ))}
                  {(!alert.evidence || alert.evidence.length === 0) && (
                    <p className="text-[12px] text-muted">No evidence recorded.</p>
                  )}
                </div>
              </div>

              {/* Related Events */}
              <div className="glass-panel p-6">
                <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase mb-4">
                  Related Events ({(alert.related_events_data || []).length})
                </h3>
                <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                  {(alert.related_events_data || []).map((ev: any, i: number) => (
                    <div key={i} className="bg-white/[0.015] border border-white/5 rounded-lg p-4 hover:bg-white/[0.03] transition-colors">
                      <div className="flex items-center justify-between mb-2">
                        <span className="bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded text-[10px] font-mono tracking-wide">
                          {ev.event_type}
                        </span>
                        <span className="text-[11px] text-muted font-mono">{new Date(ev.timestamp).toLocaleTimeString()}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[12px] mt-2">
                        <div className="text-muted">User: <span className="text-white/80">{ev.username || '—'}</span></div>
                        <div className="text-muted">Host: <span className="text-white/80">{ev.hostname || '—'}</span></div>
                        <div className="text-muted">Source IP: <span className="text-white/80 font-mono">{ev.source_ip || '—'}</span></div>
                        <div className="text-muted">Source: <span className="text-white/80">{ev.source}</span></div>
                      </div>
                      {(ev.command_line || ev.process) && (
                        <div className="mt-2 text-[11px] text-muted font-mono truncate" title={ev.command_line || ev.process}>
                          {ev.command_line || ev.process}
                        </div>
                      )}
                      <div className="mt-3 flex justify-end">
                        <Link to={`/timeline?q=${ev.id}`} className="text-[11px] text-primary hover:underline flex items-center gap-1">
                          <ExternalLink size={12} /> View in Timeline
                        </Link>
                      </div>
                    </div>
                  ))}
                  {(!alert.related_events_data || alert.related_events_data.length === 0) && (
                    <p className="text-[12px] text-muted">No related events found.</p>
                  )}
                </div>
              </div>

              {/* Notes */}
              <div className="glass-panel p-6">
                <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase mb-4">
                  Analyst Notes ({(alert.notes || []).length})
                </h3>
                
                <div className="space-y-3 mb-4 max-h-[300px] overflow-y-auto pr-1">
                  {(alert.notes || []).map((note: any, i: number) => (
                    <div key={i} className="bg-white/[0.02] border border-white/5 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center text-[9px] font-bold text-primary">
                            {note.author?.[0] || 'A'}
                          </div>
                          <span className="text-[12px] font-medium text-white/80">{note.author}</span>
                        </div>
                        <span className="text-[11px] text-muted font-mono">{new Date(note.created_at).toLocaleString()}</span>
                      </div>
                      <p className="text-[13px] text-white/70 leading-relaxed">{note.content}</p>
                    </div>
                  ))}
                  {(!alert.notes || alert.notes.length === 0) && (
                    <p className="text-[12px] text-muted">No notes yet.</p>
                  )}
                </div>

                <div className="flex gap-2">
                  <input value={noteText} onChange={e => setNoteText(e.target.value)}
                    placeholder="Add an analyst note..."
                    className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-[13px] text-white placeholder:text-muted/50 focus:outline-none focus:border-primary/50 transition-colors"
                    onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAddNote(); } }}
                  />
                  <button onClick={handleAddNote} disabled={submittingNote || !noteText.trim()}
                    className="btn-primary px-4 flex items-center gap-2 text-[13px]"
                  >
                    <Send size={14} /> {submittingNote ? '...' : 'Add'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Guided Playbook' && (
            <div className="space-y-5 mt-5 animate-in fade-in">
              <DecisionPlaybook 
                ruleId={alert.rule_id} 
                onComplete={(summary) => {
                  setNoteText(summary);
                  handleAddNote();
                  updateAlert({ status: 'INVESTIGATING' });
                  setActiveTab('Evidence & Notes');
                }} 
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
