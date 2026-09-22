import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { Badge } from '../components/common/Badge';
import { Loader2, Printer, FileJson } from 'lucide-react';
import { GlassPanel } from '../components/common/GlassPanel';

const RULE_MITRE_MAP: Record<string, { technique: string; id: string; description: string }> = {
  'RULE-001': { technique: 'Brute Force', id: 'T1110', description: 'Credential Access: Brute Force' },
  'RULE-002': { technique: 'Brute Force', id: 'T1110', description: 'Credential Access: Brute Force' },
  'RULE-003': { technique: 'PowerShell', id: 'T1059.001', description: 'Command and Scripting Interpreter: PowerShell' },
  'RULE-004': { technique: 'PowerShell', id: 'T1059.001', description: 'Command and Scripting Interpreter: PowerShell' },
  'RULE-005': { technique: 'Scripting', id: 'T1059', description: 'Command and Scripting Interpreter' },
  'RULE-006': { technique: 'Valid Accounts', id: 'T1078', description: 'Valid Accounts' },
};

interface CaseData {
  id: string;
  title: string;
  status: string;
  priority: string;
  created_at: string;
  assigned_analyst?: string;
  alerts: any[];
  events: any[];
  [key: string]: any;
}

interface Alert {
  id: string;
  case_id: string;
  rule_id: string;
  severity: string;
  status: string;
  timestamp: string;
  source_ip?: string;
  target_ip?: string;
  username?: string;
  hostname?: string;
  evidence?: string[];
  [key: string]: any;
}

interface IOC {
  id: string;
  type: string;
  value: string;
  first_seen: string;
  last_seen: string;
  related_events?: any[];
  [key: string]: any;
}

interface TimelineEvent {
  id?: string;
  timestamp: string;
  event_type: string;
  source_ip?: string;
  target_ip?: string;
  username?: string;
  hostname?: string;
  [key: string]: any;
}

export default function CaseReport() {
  const { id } = useParams();
  const [caseData, setCaseData] = useState<CaseData | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [iocs, setIOCs] = useState<IOC[]>([]);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchReportData = async () => {
      try {
        const [caseRes, timelineRes, alertsRes, iocsRes] = await Promise.all([
          axios.get(`http://localhost:8001/api/cases/${id}`),
          axios.get(`http://localhost:8001/api/cases/${id}/timeline`),
          axios.get(`http://localhost:8001/api/alerts?limit=500`),
          axios.get(`http://localhost:8001/api/iocs?limit=500`),
        ]);

        setCaseData(caseRes.data);
        setTimeline(Array.isArray(timelineRes.data) ? timelineRes.data : timelineRes.data?.events || []);

        const allAlerts: Alert[] = Array.isArray(alertsRes.data) ? alertsRes.data : alertsRes.data?.alerts || [];
        setAlerts(allAlerts.filter((a) => a.case_id === id));

        const allIOCs: IOC[] = Array.isArray(iocsRes.data) ? iocsRes.data : iocsRes.data?.iocs || [];
        const caseAlertIds = new Set(allAlerts.filter((a) => a.case_id === id).map((a) => a.id));
        setIOCs(
          allIOCs.filter((ioc) => {
            if (!ioc.related_events || !Array.isArray(ioc.related_events)) return false;
            return ioc.related_events.some((ev: any) => {
              const evId = ev.alert_id || ev.id || ev;
              return caseAlertIds.has(evId);
            });
          })
        );
      } catch (err) {
        console.error('Error fetching report data:', err);
        setError('Failed to generate report. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchReportData();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-white print:text-black">
        <div className="text-center flex flex-col items-center gap-4">
          <Loader2 className="animate-spin text-primary" size={40} />
          <p className="text-[13px] font-medium text-muted print:text-gray-500">Generating Incident Report...</p>
        </div>
      </div>
    );
  }

  if (error || !caseData) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-white print:text-black">
        <p className="text-[13px] text-critical">{error || 'Error loading case data.'}</p>
      </div>
    );
  }

  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(caseData, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", `Report_${caseData.id}.json`);
    dlAnchorElem.click();
  };

  const handlePrint = () => {
    window.print();
  };

  const uniqueUsers = new Set<string>();
  const uniqueHosts = new Set<string>();
  const uniqueIPs = new Set<string>();

  alerts.forEach((a) => {
    if (a.username) uniqueUsers.add(a.username);
    if (a.hostname) uniqueHosts.add(a.hostname);
    if (a.source_ip) uniqueIPs.add(a.source_ip);
    if (a.target_ip) uniqueIPs.add(a.target_ip);
  });

  const mitreMappings = alerts.reduce<Record<string, { technique: string; id: string; description: string; count: number }>>((acc, alert) => {
    const mapping = RULE_MITRE_MAP[alert.rule_id];
    if (mapping) {
      if (!acc[mapping.id]) {
        acc[mapping.id] = { ...mapping, count: 0 };
      }
      acc[mapping.id].count++;
    }
    return acc;
  }, {});

  const sortedTimeline = [...timeline].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  const severityCounts = alerts.reduce<Record<string, number>>((acc, a) => {
    acc[a.severity] = (acc[a.severity] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="bg-background text-white print:bg-white print:text-gray-900 min-h-screen p-8 font-sans mx-auto max-w-[1000px] animate-in fade-in duration-500 print:p-0">
      
      {/* HEADER */}
      <div className="p-8 border-b-2 border-white/10 print:border-gray-200 mb-8 bg-surface/50 rounded-xl print:bg-transparent print:rounded-none">
        <div className="flex justify-between items-end">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-[32px] font-bold tracking-tight text-white print:text-gray-900">INCIDENT REPORT</h1>
              <Badge severity={caseData.priority}>{caseData.priority}</Badge>
            </div>
            <h2 className="text-[16px] text-white/70 print:text-gray-700 font-mono font-medium">{caseData.id}</h2>
            {caseData.title && <p className="text-[14px] text-white/60 print:text-gray-600 mt-2 font-medium">{caseData.title}</p>}
          </div>
          <div>
            <div className="text-right text-[12px] text-muted print:text-gray-500 space-y-1 mb-6">
              <div><strong className="text-white/70 print:text-gray-700">Generated:</strong> {new Date().toLocaleString()}</div>
              <div><strong className="text-white/70 print:text-gray-700">Analyst:</strong> {caseData.assigned_analyst || 'System Auto-Generated'}</div>
            </div>
            
            <div className="flex gap-3 justify-end no-print">
              <button 
                onClick={handlePrint}
                className="flex items-center gap-2 px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-[12px] text-white transition-colors shadow-sm"
              >
                <Printer size={14} />
                <span>Print PDF</span>
              </button>
              <button 
                onClick={handleExportJSON}
                className="flex items-center gap-2 px-3 py-1.5 rounded bg-primary/10 hover:bg-primary/20 border border-primary/20 text-[12px] text-primary transition-colors shadow-sm"
              >
                <FileJson size={14} />
                <span>Export JSON</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 px-8 pb-12 print:px-0">
        
        {/* LEFT COLUMN - Summary & Assets */}
        <div className="col-span-1 space-y-8">
          <div>
            <h3 className="text-[11px] font-bold text-muted print:text-gray-500 uppercase tracking-widest mb-4">1. Incident Details</h3>
            <div className="space-y-3 text-[13px] bg-white/[0.02] print:bg-gray-50 border border-white/5 print:border-gray-200 rounded-lg p-5">
              <div className="flex justify-between border-b border-white/5 print:border-gray-200 pb-2">
                <span className="text-muted print:text-gray-500 font-medium">Status</span>
                <span className="text-white print:text-gray-900 font-semibold">{caseData.status}</span>
              </div>
              <div className="flex justify-between border-b border-white/5 print:border-gray-200 pb-2">
                <span className="text-muted print:text-gray-500 font-medium">Created</span>
                <span className="text-white print:text-gray-900 text-right">{new Date(caseData.created_at).toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-b border-white/5 print:border-gray-200 pb-2">
                <span className="text-muted print:text-gray-500 font-medium">Alerts</span>
                <span className="text-primary print:text-blue-600 font-bold">{alerts.length}</span>
              </div>
              <div className="flex justify-between pb-1">
                <span className="text-muted print:text-gray-500 font-medium">Events</span>
                <span className="text-primary print:text-blue-600 font-bold">{timeline.length}</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-[11px] font-bold text-muted print:text-gray-500 uppercase tracking-widest mb-4">2. Affected Assets</h3>
            <div className="space-y-4 bg-white/[0.02] print:bg-gray-50 border border-white/5 print:border-gray-200 rounded-lg p-5">
              <div>
                <h4 className="text-[11px] font-bold text-white/70 print:text-gray-700 mb-1.5">Identities (Users)</h4>
                {uniqueUsers.size === 0 ? <p className="text-[12px] text-muted print:text-gray-500 italic">None identified.</p> : (
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(uniqueUsers).map((u, i) => <span key={i} className="px-2 py-0.5 bg-white/5 print:bg-white border border-white/10 print:border-gray-300 rounded text-[11px] font-medium text-white print:text-gray-800 shadow-sm">{u}</span>)}
                  </div>
                )}
              </div>
              <div className="pt-2 border-t border-white/5 print:border-gray-200">
                <h4 className="text-[11px] font-bold text-white/70 print:text-gray-700 mb-1.5">Endpoints (Hosts)</h4>
                {uniqueHosts.size === 0 ? <p className="text-[12px] text-muted print:text-gray-500 italic">None identified.</p> : (
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(uniqueHosts).map((h, i) => <span key={i} className="px-2 py-0.5 bg-white/5 print:bg-white border border-white/10 print:border-gray-300 rounded text-[11px] font-mono font-medium text-white print:text-gray-800 shadow-sm">{h}</span>)}
                  </div>
                )}
              </div>
              <div className="pt-2 border-t border-white/5 print:border-gray-200">
                <h4 className="text-[11px] font-bold text-white/70 print:text-gray-700 mb-1.5">Network IPs</h4>
                {uniqueIPs.size === 0 ? <p className="text-[12px] text-muted print:text-gray-500 italic">None identified.</p> : (
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(uniqueIPs).map((ip, i) => <span key={i} className="px-2 py-0.5 bg-primary/10 print:bg-blue-50 border border-primary/20 print:border-blue-200 rounded text-[11px] font-mono text-primary print:text-blue-800 font-medium shadow-sm">{ip}</span>)}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN - Tables & Timeline */}
        <div className="col-span-2 space-y-8">
          <div>
            <h3 className="text-[11px] font-bold text-muted print:text-gray-500 uppercase tracking-widest mb-4">3. Executive Summary</h3>
            <div className="text-[13.5px] text-white/80 print:text-gray-800 leading-relaxed space-y-4 bg-surface print:bg-white border border-white/5 print:border-gray-200 rounded-lg p-6 shadow-sm">
              <p>
                This report formally documents the investigation of incident <strong className="text-white print:text-black font-mono">{caseData.id}</strong>, classified as a{' '}
                <strong className="text-white print:text-black">{caseData.priority}</strong> priority threat. The incident was detected and escalated for triage on{' '}
                <strong className="text-white print:text-black">{new Date(caseData.created_at).toLocaleDateString()}</strong>.
              </p>
              <p>
                During the forensic reconstruction process, a total of <strong className="text-primary print:text-blue-700 font-bold">{alerts.length}</strong> distinct security alert(s) were correlated, spanning across{' '}
                <strong className="text-primary print:text-blue-700 font-bold">{timeline.length}</strong> raw telemetry events. Structural analysis of the kill-chain has confirmed that <strong className="text-white print:text-black">{uniqueUsers.size}</strong>{' '}
                unique identity(ies), <strong className="text-white print:text-black">{uniqueHosts.size}</strong> endpoint asset(s), and <strong className="text-white print:text-black">{uniqueIPs.size}</strong>{' '}
                network IPv4 address(es) were involved in the suspicious activity.
              </p>
              {Object.keys(severityCounts).length > 0 && (
                <div className="flex gap-3 mt-4 pt-4 border-t border-white/5 print:border-gray-100">
                  {Object.entries(severityCounts).map(([sev, count]) => (
                    <Badge key={sev} severity={sev}>{count} {sev}</Badge>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-[11px] font-bold text-muted print:text-gray-500 uppercase tracking-widest mb-4">4. Detection & Alerts Ledger</h3>
            {alerts.length === 0 ? <p className="text-[13px] text-muted print:text-gray-500 italic">No alerts correlated to this case.</p> : (
              <div className="overflow-hidden rounded-lg border border-white/5 print:border-gray-200 shadow-sm">
                <table className="w-full text-left text-[12px] border-collapse bg-surface/50 print:bg-white">
                  <thead>
                    <tr className="bg-black/20 print:bg-gray-100 text-[10px] text-white/60 print:text-gray-600 uppercase tracking-widest border-b border-white/5 print:border-gray-200">
                      <th className="px-4 py-3 font-semibold">Alert ID</th>
                      <th className="px-4 py-3 font-semibold">Rule</th>
                      <th className="px-4 py-3 font-semibold">Severity</th>
                      <th className="px-4 py-3 font-semibold">Evidence Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 print:divide-gray-100">
                    {alerts.map((alert, i) => (
                      <tr key={i} className="hover:bg-white/[0.02] print:hover:bg-gray-50">
                        <td className="px-4 py-3 font-mono text-muted print:text-gray-500">{alert.id}</td>
                        <td className="px-4 py-3 text-white print:text-gray-900 font-medium">{alert.rule_id}</td>
                        <td className="px-4 py-3"><Badge severity={alert.severity}>{alert.severity}</Badge></td>
                        <td className="px-4 py-3 font-mono text-[11px] text-white/60 print:text-gray-600 leading-tight">
                          {alert.evidence && alert.evidence.length > 0 ? alert.evidence.join(', ') : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div>
            <h3 className="text-[11px] font-bold text-muted print:text-gray-500 uppercase tracking-widest mb-4">5. MITRE ATT&CK Mapping</h3>
            {Object.keys(mitreMappings).length === 0 ? (
              <p className="text-[13px] text-muted print:text-gray-500 italic">No MITRE techniques mapped for this case.</p>
            ) : (
              <div className="overflow-hidden rounded-lg border border-white/5 print:border-gray-200 shadow-sm">
                <table className="w-full text-left text-[12px] border-collapse bg-surface/50 print:bg-white">
                  <thead>
                    <tr className="bg-black/20 print:bg-gray-100 text-[10px] text-white/60 print:text-gray-600 uppercase tracking-widest border-b border-white/5 print:border-gray-200">
                      <th className="px-4 py-3 font-semibold">Technique ID</th>
                      <th className="px-4 py-3 font-semibold">Technique Category</th>
                      <th className="px-4 py-3 font-semibold text-right">Occurrences</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 print:divide-gray-100">
                    {Object.values(mitreMappings).map((m, i) => (
                      <tr key={i} className="hover:bg-white/[0.02] print:hover:bg-gray-50">
                        <td className="px-4 py-3 font-mono text-primary print:text-blue-700 font-medium">{m.id}</td>
                        <td className="px-4 py-3 text-white print:text-gray-900 font-medium">{m.technique}</td>
                        <td className="px-4 py-3 text-muted print:text-gray-500 text-right font-mono">{m.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div>
            <h3 className="text-[11px] font-bold text-muted print:text-gray-500 uppercase tracking-widest mb-4">6. Forensic Reconstruction Timeline</h3>
            {sortedTimeline.length === 0 ? <p className="text-[13px] text-muted print:text-gray-500 italic">No correlated events found.</p> : (
              <div className="space-y-4">
                {sortedTimeline.map((ev, i) => (
                  <div key={i} className="flex gap-5 border-l-2 border-white/10 print:border-gray-200 pl-5 py-1 relative">
                    <div className="absolute -left-[6px] top-3 w-2.5 h-2.5 rounded-full bg-primary print:bg-blue-600 outline outline-4 outline-background print:outline-white" />
                    <div className="w-[120px] shrink-0 pt-1">
                      <div className="text-[12px] font-bold text-white print:text-gray-900">{new Date(ev.timestamp).toLocaleTimeString()}</div>
                      <div className="text-[10px] text-muted print:text-gray-500 font-medium mt-0.5">{new Date(ev.timestamp).toLocaleDateString()}</div>
                    </div>
                    <div className="flex-1 bg-white/[0.02] print:bg-gray-50 border border-white/5 print:border-gray-200 rounded-lg p-4 shadow-sm">
                      <div className="flex items-center justify-between mb-3">
                        <Badge severity="NEW" dot={false}>{ev.event_type}</Badge>
                        <span className="text-[10px] font-mono text-muted print:text-gray-500 bg-white/5 print:bg-gray-200 px-2 py-0.5 rounded-sm font-medium">{ev.source_ip || ev.hostname || 'Unknown Source'}</span>
                      </div>
                      <div className="text-[12.5px] text-white/80 print:text-gray-800 font-mono break-all leading-relaxed bg-black/40 print:bg-white border border-white/5 print:border-gray-200 p-2.5 rounded">
                        {ev.username ? `User Identity: ${ev.username}` : (ev.command_line || 'System event recorded')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      
      {/* FOOTER */}
      <div className="mt-8 mx-8 pt-8 border-t-2 border-white/10 print:border-gray-200 text-center text-[10px] text-muted print:text-gray-400 tracking-[0.2em] uppercase font-bold">
        <strong className="text-white/60 print:text-gray-600">CONFIDENTIAL</strong> — Internal Security Operations Use Only
      </div>
    </div>
  );
}
