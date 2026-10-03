import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldAlert, ArrowRight, Filter, X } from 'lucide-react';

import { GlassPanel } from '../components/common/GlassPanel';
import { Badge } from '../components/common/Badge';
import { PageHeader } from '../components/common/PageHeader';
import { WS_BASE_URL } from '../config/api';
import apiClient from '../config/api';

const SEVERITY_OPTIONS = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const STATUS_OPTIONS = ['NEW', 'ACKNOWLEDGED', 'INVESTIGATING', 'ESCALATED', 'RESOLVED', 'FALSE_POSITIVE'];

export default function Alerts() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterSeverity, setFilterSeverity] = useState(searchParams.get('severity') || '');
  const [filterStatus, setFilterStatus] = useState(searchParams.get('status') || '');
  const [filterRuleId, setFilterRuleId] = useState(searchParams.get('rule_id') || '');

  const fetchAlerts = async () => {
    try {
      const params = new URLSearchParams();
      params.set('limit', '200');
      if (filterSeverity) params.set('severity', filterSeverity);
      if (filterStatus) params.set('status', filterStatus);
      if (filterRuleId) params.set('rule_id', filterRuleId);
      const res = await apiClient.get(`/api/alerts?${params.toString()}`);
      setAlerts(Array.isArray(res.data) ? res.data : res.data?.alerts || []);
    } catch (error) {
      console.error("Error fetching alerts", error);
      setAlerts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, [filterSeverity, filterStatus, filterRuleId]);

  const updateAlertStatus = async (alertId: string, newStatus: string) => {
    try {
      await apiClient.put(`/api/alerts/${alertId}/status`, { status: newStatus });
      setAlerts(prev => prev.map(a => a.id === alertId ? { ...a, status: newStatus } : a));
    } catch (error) {
      console.error("Failed to update status", error);
    }
  };

  const escalateAlert = async (alertId: string) => {
    try {
      const alertToEscalate = alerts.find(a => a.id === alertId);
      const res = await apiClient.post(`/api/cases`, {
        title: `Incident: ${alertToEscalate?.rule_name || alertId}`,
        priority: alertToEscalate?.severity || "HIGH",
        status: "INVESTIGATING",
        assigned_analyst: "Analyst",
        alert_id: alertId
      });
      setAlerts(prev => prev.map(a => a.id === alertId ? { ...a, status: 'ESCALATED', case_id: res.data.id } : a));
      navigate(`/cases/${res.data.id}`);
    } catch (error) {
      console.error("Failed to escalate alert", error);
    }
  };

  useEffect(() => {
    const ws = new WebSocket(`${WS_BASE_URL}/ws`);
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.type === 'new_alert') {
        setAlerts(prev => [message.data, ...prev]);
      }
      if (message.type === 'alert_updated') {
        setAlerts(prev => prev.map(a => a.id === message.data.id ? message.data : a));
      }
    };
    return () => ws.close();
  }, []);

  useEffect(() => {
    const sev = searchParams.get('severity');
    const stat = searchParams.get('status');
    const ruleId = searchParams.get('rule_id');
    if (sev) setFilterSeverity(sev);
    if (stat) setFilterStatus(stat);
    if (ruleId) setFilterRuleId(ruleId);
  }, [searchParams]);

  const clearFilters = () => {
    setFilterSeverity('');
    setFilterStatus('');
    setFilterRuleId('');
    setSearchParams({});
  };

  const hasFilters = filterSeverity || filterStatus || filterRuleId;

  return (
    <div className="space-y-8 pb-12 max-w-[1400px] animate-in fade-in duration-500">
      <PageHeader 
        overline="DETECTION & TRIAGE // INCIDENT ALERTS"
        title="Alert Triage"
        description="Review, triage, and escalate security alerts."
      />

      {/* Rule Filter Banner */}
      {filterRuleId && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel p-4 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <ShieldAlert size={16} className="text-primary" />
            <span className="text-[12px] text-muted uppercase tracking-wider font-medium">Filtered by</span>
            <span className="text-[13px] text-white font-medium font-mono">{filterRuleId}</span>
          </div>
          <button
            onClick={() => { setFilterRuleId(''); setSearchParams(prev => { prev.delete('rule_id'); return prev; }); }}
            className="text-[11px] text-muted hover:text-white flex items-center gap-1 transition-colors px-3 py-1.5 rounded-lg hover:bg-white/5"
          >
            <X size={12} /> Clear Filter
          </button>
        </motion.div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-[12px] text-muted">
          <Filter size={14} />
          <span className="uppercase tracking-wider font-medium">Filters</span>
        </div>
        
        <GlassPanel className="flex gap-2 p-1.5 rounded-xl">
          {SEVERITY_OPTIONS.map(sev => (
            <button key={sev} onClick={() => setFilterSeverity(filterSeverity === sev ? '' : sev)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-medium uppercase tracking-wider border transition-all ${
                filterSeverity === sev
                  ? sev === 'CRITICAL' ? 'bg-critical/15 text-critical border-critical/30'
                    : sev === 'HIGH' ? 'bg-high/15 text-high border-high/30'
                    : sev === 'MEDIUM' ? 'bg-medium/15 text-medium border-medium/30'
                    : 'bg-low/15 text-low border-low/30'
                  : 'bg-transparent text-muted border-transparent hover:bg-white/5 hover:text-white/70'
              }`}
            >{sev}</button>
          ))}
        </GlassPanel>

        <div className="w-px h-5 bg-white/10" />

        <GlassPanel className="flex gap-2 p-1.5 rounded-xl">
          {STATUS_OPTIONS.slice(0, 4).map(status => (
            <button key={status} onClick={() => setFilterStatus(filterStatus === status ? '' : status)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-medium uppercase tracking-wider border transition-all ${
                filterStatus === status
                  ? 'bg-primary/15 text-primary border-primary/30'
                  : 'bg-transparent text-muted border-transparent hover:bg-white/5 hover:text-white/70'
              }`}
            >{status.replace('_', ' ')}</button>
          ))}
        </GlassPanel>

        {hasFilters && (
          <button onClick={clearFilters} className="text-[11px] text-muted hover:text-white flex items-center gap-1 transition-colors ml-2">
            <X size={12} /> Clear
          </button>
        )}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <GlassPanel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[10px] text-cyan-400/80 uppercase tracking-widest bg-black/40 backdrop-blur-md sticky top-0 z-10">
                  <th className="px-6 py-4 font-semibold">Severity</th>
                  <th className="px-6 py-4 font-semibold">Alert ID</th>
                  <th className="px-6 py-4 font-semibold">Rule</th>
                  <th className="px-6 py-4 font-semibold">Target</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                  <th className="px-6 py-4 font-semibold">Time</th>
                  <th className="px-6 py-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.02]">
                {loading ? (
                  <tr><td colSpan={7} className="px-6 py-16 text-center text-[13px] text-muted">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-5 h-5 border-2 border-white/10 border-t-primary rounded-full animate-spin" />
                      Loading alerts...
                    </div>
                  </td></tr>
                ) : alerts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-16 text-center text-muted">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <ShieldAlert size={32} className="opacity-20" />
                        <span className="text-[14px] font-light">
                          {hasFilters ? 'No alerts match the current filters.' : 'No alerts found. Environment is secure.'}
                        </span>
                        {hasFilters && (
                          <button onClick={clearFilters} className="text-[12px] text-primary hover:text-primary/80 transition-colors">
                            Clear filters
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  alerts.map((alert, idx) => (
                    <tr key={alert.id || idx}
                      onClick={() => navigate(`/alerts/${alert.id}`)}
                      className="hover:bg-white/[0.03] transition-colors group cursor-pointer"
                    >
                      <td className="px-6 py-4">
                        <Badge severity={alert.severity}>{alert.severity}</Badge>
                      </td>
                      <td className="px-6 py-4 text-[13px] font-mono text-muted group-hover:text-white/70 transition-colors">{alert.id}</td>
                      <td className="px-6 py-4 text-[13px] text-white/90 font-medium group-hover:text-primary/90 transition-colors">{alert.rule_id}</td>
                      <td className="px-6 py-4">
                        <div className="text-[13px] text-white/90 group-hover:text-white transition-colors">{alert.username || '—'}</div>
                        <div className="text-[11px] text-muted mt-0.5 font-mono">{alert.source_ip || '—'}</div>
                      </td>
                      <td className="px-6 py-4">
                        <Badge severity={
                          alert.status === 'NEW' ? 'NEW' : 
                          alert.status === 'ACKNOWLEDGED' ? 'HIGH' : 
                          alert.status === 'INVESTIGATING' ? 'MEDIUM' : 
                          alert.status === 'ESCALATED' ? 'CRITICAL' : 
                          alert.status === 'RESOLVED' ? 'SUCCESS' : 'LOW'
                        } dot={false}>
                          {alert.status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-[11px] text-muted font-mono whitespace-nowrap">
                        {new Date(alert.timestamp).toLocaleString()}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {alert.status !== 'ESCALATED' && (
                            <button 
                              onClick={(e) => { e.stopPropagation(); escalateAlert(alert.id); }}
                              className="px-2 py-1 bg-white/5 hover:bg-primary/20 text-muted hover:text-primary rounded text-[11px] transition-colors border border-transparent hover:border-primary/30"
                              title="Escalate to Case"
                            >
                              Escalate
                            </button>
                          )}
                          <select
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => updateAlertStatus(alert.id, e.target.value)}
                            value={alert.status}
                            className="bg-black/40 border border-white/10 rounded px-2 py-1 text-[11px] text-muted focus:outline-none focus:border-primary/50"
                          >
                            <option value="NEW">New</option>
                            <option value="INVESTIGATING">Investigating</option>
                            <option value="FALSE_POSITIVE">False Positive</option>
                            <option value="CLOSED">Closed</option>
                          </select>
                          <ArrowRight size={14} className="text-muted group-hover:text-primary transition-all ml-2" />
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </GlassPanel>
      </motion.div>
    </div>
  );
}
