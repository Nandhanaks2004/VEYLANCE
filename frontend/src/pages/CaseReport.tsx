import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

import { Loader2, Printer, FileText, Download, FileJson, ArrowLeft } from 'lucide-react';
import apiClient, { API_BASE_URL } from '../config/api';
import { Badge } from '../components/common/Badge';

export default function CaseReport() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const normalizeData = (data: any) => {
      if (!data) return null;
      const safe = { ...data };
      safe.document_control = safe.document_control || {};
      safe.incident_classification = safe.incident_classification || {};
      safe.scope_and_assets = safe.scope_and_assets || {};
      safe.scope_and_assets.identities = safe.scope_and_assets.identities || [];
      safe.scope_and_assets.endpoints = safe.scope_and_assets.endpoints || [];
      safe.scope_and_assets.network = safe.scope_and_assets.network || [];
      safe.scope_and_assets.other = safe.scope_and_assets.other || [];
      safe.detection_and_trigger = safe.detection_and_trigger || {};
      safe.detection_and_trigger.evidence = safe.detection_and_trigger.evidence || [];
      safe.incident_timeline = safe.incident_timeline || [];
      safe.alert_ledger = safe.alert_ledger || [];
      safe.iocs = safe.iocs || [];
      safe.mitre_attack = safe.mitre_attack || [];
      safe.evidence_and_findings = safe.evidence_and_findings || [];
      safe.impact_assessment = safe.impact_assessment || {};
      safe.containment = Array.isArray(safe.containment) ? safe.containment : [];
      safe.eradication = Array.isArray(safe.eradication) ? safe.eradication : [];
      safe.recovery = Array.isArray(safe.recovery) ? safe.recovery : [];
      safe.root_cause = safe.root_cause || { confirmed_root_cause: "Not Yet Determined" };
      safe.recommendations = Array.isArray(safe.recommendations) ? safe.recommendations : (safe.recommendations === "NOT RECORDED" ? [] : []);
      safe.lessons_learned = Array.isArray(safe.lessons_learned) ? safe.lessons_learned : (safe.lessons_learned === "NOT RECORDED" ? [] : []);
      safe.pending_actions = Array.isArray(safe.pending_actions) ? safe.pending_actions : (safe.pending_actions === "NOT RECORDED" ? [] : []);
      safe.current_status = safe.current_status || {};
      safe.appendix = safe.appendix || {};
      safe.appendix.event_ids = safe.appendix.event_ids || [];
      safe.appendix.alert_ids = safe.appendix.alert_ids || [];
      safe.appendix.ioc_references = safe.appendix.ioc_references || [];
      return safe;
    };

    const fetchReport = async () => {
      try {
        const res = await apiClient.get(`/api/cases/${id}/report`);
        setReportData(normalizeData(res.data));
      } catch (err) {
        console.error('Error fetching canonical report data:', err);
        setError('Failed to load incident report. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchReport();
  }, [id]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-white">
        <Loader2 className="animate-spin text-primary mb-4" size={40} />
        <p className="text-[13px] font-medium text-muted">Generating Canonical Incident Report...</p>
      </div>
    );
  }

  if (error || !reportData) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-white space-y-4">
        <p className="text-[14px] text-critical">{error || 'Error loading report.'}</p>
        <button onClick={() => navigate('/reports')} className="btn-secondary">Return to Reports</button>
      </div>
    );
  }

  const handleExport = (format: string) => {
    window.location.href = `${API_BASE_URL}/api/cases/${id}/report/${format}`;
  };

  const getSeverityBadge = (severity: string) => {
    if (!severity) return 'low';
    const s = severity.toUpperCase();
    if (s === 'CRITICAL') return 'critical';
    if (s === 'HIGH') return 'high';
    if (s === 'MEDIUM') return 'medium';
    return 'low';
  };

  const doc = reportData.document_control;
  const ic = reportData.incident_classification;
  const sa = reportData.scope_and_assets;
  const dt = reportData.detection_and_trigger;
  const ia = reportData.impact_assessment;

  return (
    <div className="w-full max-w-[1200px] mx-auto animate-in fade-in duration-500 pb-16">
      
      <style dangerouslySetInnerHTML={{__html: `
        .report-scroll::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        .report-scroll::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.02);
          border-radius: 4px;
        }
        .report-scroll::-webkit-scrollbar-thumb {
          background: rgba(14, 165, 233, 0.3);
          border-radius: 4px;
        }
        .report-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(14, 165, 233, 0.6);
        }
      `}} />

      {/* Top Action Bar */}
      <div className="mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <button onClick={() => navigate('/reports')} className="text-muted hover:text-white transition-colors flex items-center gap-2 text-[13px]">
          <ArrowLeft size={16} /> Back to Reports
        </button>
        <div className="flex items-center gap-3">
          <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[12px] text-white transition-colors">
            <Printer size={14} /> Print
          </button>
          <button onClick={() => handleExport('docx')} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2b579a]/20 hover:bg-[#2b579a]/40 border border-[#2b579a]/50 text-blue-200 transition-colors">
            <FileText size={14} /> Export DOCX
          </button>
          <button onClick={() => handleExport('pdf')} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#e3242b]/20 hover:bg-[#e3242b]/40 border border-[#e3242b]/50 text-red-200 transition-colors">
            <Download size={14} /> Export PDF
          </button>
          <button onClick={() => handleExport('csv')} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/40 border border-emerald-500/50 text-emerald-200 transition-colors">
            <FileJson size={14} /> Export CSV
          </button>
        </div>
      </div>

      <div className="space-y-8 report-scroll overflow-y-auto max-h-[80vh] pr-4">
        
        {/* 1. DOCUMENT CONTROL / HEADER */}
        <div className="glass-panel p-10 flex flex-col md:flex-row justify-between items-start md:items-end relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl" />
          <div className="relative z-10">
            <div className="flex items-center gap-4 mb-4">
              <h1 className="text-[32px] font-bold tracking-tight text-white">INCIDENT REPORT</h1>
              <Badge severity={getSeverityBadge(doc.severity)}>{doc.severity}</Badge>
            </div>
            <h2 className="text-[18px] text-primary font-mono tracking-widest">{doc.report_id}</h2>
          </div>
          <div className="text-right text-[12px] text-muted space-y-2 mt-6 md:mt-0 relative z-10">
            <div><strong className="text-white/60">Generated:</strong> <span className="font-mono text-white/80">{new Date(doc.generated_at).toLocaleString()}</span></div>
            <div><strong className="text-white/60">Analyst:</strong> <span className="text-white/80">{doc.analyst}</span></div>
            <div><strong className="text-white/60">Status:</strong> <span className="text-white/80">{doc.status}</span></div>
          </div>
        </div>

        {/* 2. Executive Summary */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">2. Executive Summary</h3>
          <div className="text-[14px] text-white/80 leading-relaxed">
            {reportData.executive_summary || "Not determined"}
          </div>
        </section>

        {/* 3. Incident Classification */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">3. Incident Classification</h3>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-[13px]">
            <div><span className="text-muted block mb-1">Type</span><span className="text-white">{ic.type}</span></div>
            <div><span className="text-muted block mb-1">Category</span><span className="text-white">{ic.category || "Not determined"}</span></div>
            <div><span className="text-muted block mb-1">Determination</span><span className="text-white">{ic.determination || "Not determined"}</span></div>
            <div><span className="text-muted block mb-1">Severity</span><span className="text-white">{ic.severity}</span></div>
            
            <div className="col-span-2 border-t border-white/5 pt-4">
              <span className="text-muted block mb-1">Observed Window (Telemetry)</span>
              <span className="text-white font-mono">{ic.first_observed || "Not available"} &rarr; {ic.last_observed || "Not available"}</span>
            </div>
            
            <div className="col-span-2 border-t border-white/5 pt-4">
              <span className="text-muted block mb-1">Detection Window (Alerts)</span>
              <span className="text-white font-mono">{ic.first_detected || "Not available"} &rarr; {ic.last_detected || "Not available"}</span>
            </div>
            
            <div className="col-span-4 border-t border-white/5 pt-4">
              <span className="text-muted block mb-1">Detection Rule</span><span className="text-white">{ic.detection_rule}</span>
            </div>
          </div>

        </section>

        {/* 4. Incident Overview */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">4. Incident Overview</h3>
          <div className="text-[14px] text-white/80 leading-relaxed">
            {reportData.incident_overview || "Not determined"}
          </div>
        </section>

        {/* 4b. Response Plan */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">RECOMMENDED RESPONSE / RESPONSE PLAN</h3>
          {!reportData.response_plan || reportData.response_plan.length === 0 ? (
            <p className="text-[13px] text-muted italic">No deterministic response plan generated.</p>
          ) : (
            <div className="space-y-4">
              <div className="text-[12px] text-amber-500/80 italic mb-2">RECOMMENDED — NOT EXECUTED (Unless explicitly recorded below)</div>
              {reportData.response_plan.map((phase: any, i: number) => (
                <div key={i} className="mb-4">
                  <h4 className="text-[13px] font-bold text-white mb-2">{phase.phase}</h4>
                  <ul className="space-y-1">
                    {phase.steps.map((step: string, j: number) => (
                      <li key={j} className="text-[13px] text-white/80">• {step}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 5. Scope & Affected Assets */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">5. Scope & Affected Assets</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h4 className="text-[12px] font-bold text-white/60 mb-3 uppercase tracking-wider">Identities / Users</h4>
              {sa.identities.length === 0 ? <p className="text-[13px] text-muted italic">None identified.</p> : (
                <ul className="space-y-1">
                  {sa.identities.map((u: any, i: number) => <li key={i} className="text-[13px] text-white/90 font-mono">• {u.username}</li>)}
                </ul>
              )}
            </div>
            <div>
              <h4 className="text-[12px] font-bold text-white/60 mb-3 uppercase tracking-wider">Endpoints / Hosts</h4>
              {sa.endpoints.length === 0 ? <p className="text-[13px] text-muted italic">None identified.</p> : (
                <ul className="space-y-1">
                  {sa.endpoints.map((h: any, i: number) => <li key={i} className="text-[13px] text-white/90 font-mono">• {h.hostname}</li>)}
                </ul>
              )}
            </div>
            <div>
              <h4 className="text-[12px] font-bold text-white/60 mb-3 uppercase tracking-wider">Network Observables</h4>
              {sa.network.length === 0 ? <p className="text-[13px] text-muted italic">None identified.</p> : (
                <ul className="space-y-1">
                  {sa.network.map((n: any, i: number) => <li key={i} className="text-[13px] text-white/90 font-mono">• {n.source_ip} {'->'} {n.dest_ip}</li>)}
                </ul>
              )}
            </div>
            <div>
              <h4 className="text-[12px] font-bold text-white/60 mb-3 uppercase tracking-wider">Other Indicators</h4>
              {sa.other.length === 0 ? <p className="text-[13px] text-muted italic">None identified.</p> : (
                <ul className="space-y-1">
                  {sa.other.map((o: any, i: number) => <li key={i} className="text-[13px] text-white/90 font-mono">• [{o.type}] {o.value}</li>)}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* 6. Detection & Initial Trigger */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">6. Detection & Initial Trigger</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-[13px]">
            <div><span className="text-muted block mb-1">Trigger</span><span className="text-white font-medium">{dt.trigger}</span></div>
            <div><span className="text-muted block mb-1">Detection Rule</span><span className="text-white">{dt.rule}</span></div>
            <div><span className="text-muted block mb-1">Timestamp</span><span className="text-white font-mono">{dt.timestamp}</span></div>
            <div><span className="text-muted block mb-1">Severity</span><Badge severity={getSeverityBadge(dt.severity)}>{dt.severity || "Not determined"}</Badge></div>
          </div>
          <div className="mt-4">
            <span className="text-muted block mb-1 text-[13px]">Evidence</span>
            {dt.evidence.length === 0 ? <p className="text-[13px] text-muted italic">No evidence recorded.</p> : (
              <div className="bg-black/40 border border-white/5 p-3 rounded font-mono text-[12px] text-white/80">
                {dt.evidence.map((ev: string, i: number) => <div key={i}>{ev}</div>)}
              </div>
            )}
          </div>
        </section>

        {/* 7. Incident Timeline */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-6 border-b border-white/10 pb-2">7. Incident Timeline</h3>
          {reportData.incident_timeline.length === 0 ? <p className="text-[13px] text-muted italic">No timeline events recorded.</p> : (
            <div className="space-y-6 relative before:absolute before:inset-0 before:ml-4 before:h-full before:w-0.5 before:bg-white/10">
              {reportData.incident_timeline.map((ev: any, i: number) => (
                <div key={i} className="relative flex items-start pl-12 group is-active">
                  <div className="absolute left-3.5 w-2 h-2 rounded-full bg-primary outline outline-4 outline-[#0a0a0c] mt-2" />
                  <div className="w-full p-4 rounded border border-white/10 bg-black/40 shadow-sm transition-colors hover:bg-white/[0.02]">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[10px] font-bold text-primary uppercase tracking-widest bg-primary/10 px-2 py-0.5 rounded">{ev.type}</span>
                      <div className="text-right">
                         <div className="text-[12px] font-mono text-white/90">{ev.timestamp}</div>
                      </div>
                    </div>
                    <div className="text-[12px] text-white/70 font-mono break-words leading-relaxed bg-white/[0.02] border border-white/5 p-3 rounded">
                      {ev.description}
                    </div>
                    <div className="mt-3 flex items-center gap-4 text-[11px] text-muted font-mono border-t border-white/5 pt-3">
                       <div>User: <span className="text-white/80">{ev.user}</span></div>
                       <div>Host: <span className="text-white/80">{ev.host}</span></div>
                       <div>IP: <span className="text-white/80">{ev.source_ip}</span></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 8. Alert & Detection Analysis */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">8. Alert & Detection Analysis</h3>
          {reportData.alert_ledger.length === 0 ? <p className="text-[13px] text-muted italic">No alerts correlated to this case.</p> : (
            <div className="overflow-x-auto rounded border border-white/10 bg-black/40">
              <table className="w-full text-left text-[12px] min-w-[600px]">
                <thead>
                  <tr className="bg-white/5 text-[10px] text-muted uppercase tracking-widest border-b border-white/10">
                    <th className="px-4 py-3 font-semibold">Alert ID</th>
                    <th className="px-4 py-3 font-semibold">Severity</th>
                    <th className="px-4 py-3 font-semibold">Rule</th>
                    <th className="px-4 py-3 font-semibold">Target</th>
                    <th className="px-4 py-3 font-semibold">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {reportData.alert_ledger.map((alert: any, i: number) => (
                    <tr key={i} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-mono text-white/70">{alert.id}</td>
                      <td className="px-4 py-3"><Badge severity={getSeverityBadge(alert.severity)}>{alert.severity}</Badge></td>
                      <td className="px-4 py-3 text-white/90">{alert.rule}</td>
                      <td className="px-4 py-3 text-white/80">{alert.target}</td>
                      <td className="px-4 py-3 font-mono text-muted">{alert.created_at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* 9. Indicators of Compromise */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">9. Indicators of Compromise</h3>
          {reportData.iocs.length === 0 ? <p className="text-[13px] text-muted italic">No indicators of compromise explicitly identified.</p> : (
            <div className="overflow-x-auto rounded border border-white/10 bg-black/40">
              <table className="w-full text-left text-[12px] min-w-[600px]">
                <thead>
                  <tr className="bg-white/5 text-[10px] text-muted uppercase tracking-widest border-b border-white/10">
                    <th className="px-4 py-3 font-semibold">Type</th>
                    <th className="px-4 py-3 font-semibold">Value</th>
                    <th className="px-4 py-3 font-semibold">Source</th>
                    <th className="px-4 py-3 font-semibold">First Observed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {reportData.iocs.map((ioc: any, i: number) => (
                    <tr key={i} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-mono text-primary">{ioc.type}</td>
                      <td className="px-4 py-3 font-mono text-white/90">{ioc.value}</td>
                      <td className="px-4 py-3 text-white/70">{ioc.source}</td>
                      <td className="px-4 py-3 font-mono text-muted">{ioc.first_observed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* 13. MITRE ATT&CK Mapping */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">13. MITRE ATT&CK Mapping</h3>
          {reportData.mitre_attack.length === 0 ? <p className="text-[13px] text-muted italic">No MITRE ATT&CK mappings identified.</p> : (
             <div className="overflow-x-auto rounded border border-white/10 bg-black/40">
               <table className="w-full text-left text-[12px] min-w-[600px]">
                 <thead>
                   <tr className="bg-white/5 text-[10px] text-muted uppercase tracking-widest border-b border-white/10">
                     <th className="px-4 py-3 font-semibold">Technique ID</th>
                     <th className="px-4 py-3 font-semibold">Technique</th>
                     <th className="px-4 py-3 font-semibold">Tactic</th>
                     <th className="px-4 py-3 font-semibold">Evidence</th>
                     <th className="px-4 py-3 font-semibold text-right">Occurrences</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-white/5">
                   {reportData.mitre_attack.map((m: any, i: number) => (
                     <tr key={i} className="hover:bg-white/[0.02]">
                       <td className="px-4 py-3 font-mono text-cyan-400">{m.technique_id}</td>
                       <td className="px-4 py-3 text-white/90">{m.technique_name}</td>
                       <td className="px-4 py-3 text-white/70 capitalize">{m.tactic || "Not determined"}</td>
                       <td className="px-4 py-3 text-white/70">{m.evidence}</td>
                       <td className="px-4 py-3 text-muted font-mono text-right">{m.occurrences}</td>
                     </tr>
                   ))}
                 </tbody>
               </table>
             </div>
          )}
        </section>
        
        {/* 14. Correlated Activity */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">14. Correlated Activity</h3>
          {!reportData.correlated_activity || reportData.correlated_activity.length === 0 ? <p className="text-[13px] text-muted italic">No correlated activity identified.</p> : (
             <div className="overflow-x-auto rounded border border-white/10 bg-black/40">
               <table className="w-full text-left text-[12px] min-w-[600px]">
                 <thead>
                   <tr className="bg-white/5 text-[10px] text-muted uppercase tracking-widest border-b border-white/10">
                     <th className="px-4 py-3 font-semibold">Timestamp</th>
                     <th className="px-4 py-3 font-semibold">Event</th>
                     <th className="px-4 py-3 font-semibold">Relationship</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-white/5">
                   {reportData.correlated_activity.map((ca: any, i: number) => (
                     <tr key={i} className="hover:bg-white/[0.02]">
                       <td className="px-4 py-3 font-mono text-cyan-400">{ca.timestamp}</td>
                       <td className="px-4 py-3 text-white/90">{ca.event}</td>
                       <td className="px-4 py-3 text-white/70">{ca.relationship}</td>
                     </tr>
                   ))}
                 </tbody>
               </table>
             </div>
          )}
        </section>
        {/* 15. Evidence & Findings */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">15. Evidence & Investigation Findings</h3>
          {reportData.evidence_and_findings.length === 0 ? <p className="text-[13px] text-muted italic">No specific analyst findings or evidence recorded.</p> : (
            <div className="space-y-4">
              {reportData.evidence_and_findings.map((f: any, i: number) => (
                <div key={i} className="bg-black/40 border border-white/10 rounded p-4">
                  <div className="text-[13px] text-white/90 mb-2">{f.finding}</div>
                  <div className="flex items-center gap-4 text-[10px] uppercase tracking-widest text-muted">
                    <span>Source: {f.source}</span>
                    <span>Time: {f.timestamp}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 16. Impact Assessment */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">16. Impact Assessment</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-[13px]">
            <div><span className="text-muted block mb-1">Security Impact</span><span className="text-white italic">{ia.security_impact}</span></div>
            <div><span className="text-muted block mb-1">Operational Impact</span><span className="text-white italic">{ia.operational_impact}</span></div>
            <div><span className="text-muted block mb-1">Data Impact</span><span className="text-white italic">{ia.data_impact}</span></div>
          </div>
        </section>

        {/* 17. Containment */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">17. Containment</h3>
          {reportData.containment.length === 0 ? <p className="text-[13px] text-muted italic">Containment actions: None recorded.</p> : (
            <ul className="space-y-2">
              {reportData.containment.map((c: any, i: number) => (
                <li key={i} className="text-[13px] text-white/80">
                  • {c.action}
                  {c.source && <span className="ml-2 text-[10px] uppercase tracking-widest text-amber-500/80">[{c.source}]</span>}
                  {c.actor && <span className="text-muted text-[11px]"> — {c.actor}{c.timestamp ? ` @ ${c.timestamp}` : ''}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 18. Eradication */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">18. Eradication</h3>
          {reportData.eradication.length === 0 ? <p className="text-[13px] text-muted italic">Eradication status: Not recorded / not determined.</p> : (
            <ul className="space-y-2">
              {reportData.eradication.map((e: any, i: number) => (
                <li key={i} className="text-[13px] text-white/80">
                  • {e.action}
                  {e.source && <span className="ml-2 text-[10px] uppercase tracking-widest text-amber-500/80">[{e.source}]</span>}
                  {e.actor && <span className="text-muted text-[11px]"> — {e.actor}{e.timestamp ? ` @ ${e.timestamp}` : ''}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 19. Recovery */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">19. Recovery</h3>
          {reportData.recovery.length === 0 ? <p className="text-[13px] text-muted italic">Recovery activities: Not recorded.</p> : (
            <ul className="space-y-2">
              {reportData.recovery.map((r: any, i: number) => (
                <li key={i} className="text-[13px] text-white/80">
                  • {r.action}
                  {r.source && <span className="ml-2 text-[10px] uppercase tracking-widest text-amber-500/80">[{r.source}]</span>}
                  {r.actor && <span className="text-muted text-[11px]"> — {r.actor}{r.timestamp ? ` @ ${r.timestamp}` : ''}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 20. Root Cause */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">20. Root Cause / Contributing Factors</h3>
          <div className="text-[13px] text-white/80 italic">{reportData.root_cause.confirmed_root_cause}</div>
        </section>

        {/* 21. Current Incident Status */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">21. Current Incident Status</h3>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-[13px]">
            <div><span className="text-muted block mb-1">Type</span><span className="text-white">{ic.type}</span></div>
            <div><span className="text-muted block mb-1">Category</span><span className="text-white">{ic.category || "Not determined"}</span></div>
            <div><span className="text-muted block mb-1">Determination</span><span className="text-white">{ic.determination || "Not determined"}</span></div>
            <div><span className="text-muted block mb-1">Severity</span><span className="text-white">{ic.severity}</span></div>
            
            <div className="col-span-2 border-t border-white/5 pt-4">
              <span className="text-muted block mb-1">Observed Window (Telemetry)</span>
              <span className="text-white font-mono">{ic.first_observed || "Not available"} &rarr; {ic.last_observed || "Not available"}</span>
            </div>
            
            <div className="col-span-2 border-t border-white/5 pt-4">
              <span className="text-muted block mb-1">Detection Window (Alerts)</span>
              <span className="text-white font-mono">{ic.first_detected || "Not available"} &rarr; {ic.last_detected || "Not available"}</span>
            </div>
            
            <div className="col-span-4 border-t border-white/5 pt-4">
              <span className="text-muted block mb-1">Detection Rule</span><span className="text-white">{ic.detection_rule}</span>
            </div>
            
            <div className="col-span-4 border-t border-white/5 pt-4">
              <span className="text-muted block mb-1">Closure Reason</span><span className="text-white">{reportData.current_status.closure_reason || "Not recorded"}</span>
            </div>
          </div>

        </section>

        
        {/* 22. Recommendations */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">22. Recommendations</h3>
          {!reportData.recommendations || reportData.recommendations.length === 0 ? <p className="text-[13px] text-muted italic">NOT RECORDED</p> : (
            <ul className="space-y-2">
              {reportData.recommendations.map((r: any, i: number) => (
                <li key={i} className="text-[13px] text-white/80">
                  • {r.recommendation || r}
                  {r.source && <span className="ml-2 text-[10px] uppercase tracking-widest text-amber-500/80">[{r.source}]</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 23. Lessons Learned */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">23. Lessons Learned</h3>
          {(!reportData.lessons_learned || reportData.lessons_learned === "NOT RECORDED" || reportData.lessons_learned.length === 0) ? (
            <p className="text-[13px] text-muted italic">NOT RECORDED</p>
          ) : Array.isArray(reportData.lessons_learned) ? (
             <ul className="space-y-2">
              {reportData.lessons_learned.map((r: any, i: number) => (
                <li key={i} className="text-[13px] text-white/80">
                  • {r.lesson || r}
                  {r.source && <span className="ml-2 text-[10px] uppercase tracking-widest text-amber-500/80">[{r.source}]</span>}
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-[13px] text-white/80 italic">{reportData.lessons_learned}</div>
          )}
        </section>
        
        {/* Pending Actions */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">24. Pending Actions</h3>
          {!reportData.pending_actions || reportData.pending_actions.length === 0 ? <p className="text-[13px] text-muted italic">NOT RECORDED</p> : (
            <ul className="space-y-2">
              {reportData.pending_actions.map((r: any, i: number) => (
                <li key={i} className="text-[13px] text-white/80">
                  • {r.action || r}
                  {r.source && <span className="ml-2 text-[10px] uppercase tracking-widest text-amber-500/80">[{r.source}]</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 25. Appendix */}
        <section className="glass-panel p-8">
          <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">24. Appendix</h3>
          <div className="text-[11px] font-mono text-muted space-y-2">
            <div><strong className="text-white/60">Event IDs:</strong> {reportData.appendix.event_ids.join(', ') || 'None'}</div>
            <div><strong className="text-white/60">Alert IDs:</strong> {reportData.appendix.alert_ids.join(', ') || 'None'}</div>
            <div><strong className="text-white/60">IOCs:</strong> {reportData.appendix.ioc_references.join(', ') || 'None'}</div>
          </div>
        </section>
        
        {/* FOOTER */}
        <div className="text-center text-[10px] text-muted tracking-[0.3em] uppercase font-bold mt-16 pb-8 opacity-50">
          CONFIDENTIAL — Internal Security Operations Use Only
        </div>
      </div>
    </div>
  );
}
