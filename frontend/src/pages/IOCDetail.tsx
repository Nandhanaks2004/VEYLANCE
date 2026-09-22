import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { motion } from 'framer-motion';
import {
  ArrowLeft, Fingerprint, Clock, Shield, AlertTriangle,
  Hash, Globe, Link2, FileText, Server
} from 'lucide-react';

const TYPE_ICONS: Record<string, any> = {
  ip: Server,
  domain: Globe,
  url: Link2,
  md5: Hash,
  sha1: Hash,
  sha256: Hash,
  filename: FileText,
  email: FileText,
};

const TYPE_COLORS: Record<string, string> = {
  ip: 'text-primary bg-primary/10 border-primary/20',
  domain: 'text-high bg-high/10 border-high/20',
  url: 'text-medium bg-medium/10 border-medium/20',
  md5: 'text-critical bg-critical/10 border-critical/20',
  sha1: 'text-critical bg-critical/10 border-critical/20',
  sha256: 'text-critical bg-critical/10 border-critical/20',
  filename: 'text-low bg-low/10 border-low/20',
  email: 'text-muted bg-white/5 border-white/10',
};

const REPUTATION_COLORS: Record<string, string> = {
  malicious: 'text-critical bg-critical/10 border-critical/20',
  suspicious: 'text-high bg-high/10 border-high/20',
  unknown: 'text-muted bg-white/5 border-white/10',
  benign: 'text-success bg-success/10 border-success/20',
};

export default function IOCDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [ioc, setIoc] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [relatedAlerts, setRelatedAlerts] = useState<any[]>([]);
  const [relatedEvents, setRelatedEvents] = useState<any[]>([]);
  const [ti, setTi] = useState<any>(null);

  useEffect(() => {
    const fetchIOC = async () => {
      try {
        const [iocRes, alertsRes] = await Promise.all([
          axios.get(`http://localhost:8001/api/iocs?limit=500`),
          axios.get(`http://localhost:8001/api/alerts?limit=500`),
        ]);

        const found = iocRes.data.find((i: any) => i.id === id);
        if (!found) {
          setError('IOC not found');
          setLoading(false);
          return;
        }
        setIoc(found);

        const filteredAlerts = alertsRes.data.filter((alert: any) =>
          (alert.related_events || []).some((eventId: string) =>
            found.related_events?.includes(eventId)
          ) || (found.related_alerts || []).includes(alert.id)
        );
        setRelatedAlerts(filteredAlerts);

        if (found.related_events?.length) {
          try {
            const eventsRes = await axios.get(`http://localhost:8001/api/events?limit=500`);
            const matchedEvents = eventsRes.data.filter((ev: any) =>
              found.related_events.includes(ev.id)
            );
            setRelatedEvents(matchedEvents);
          } catch {
            setRelatedEvents([]);
          }
        }

        try {
          const tiRes = await axios.get(`http://localhost:8001/api/threat-intelligence/${found.ioc_value}`);
          setTi(tiRes.data);
        } catch {
          setTi(null);
        }
      } catch (err) {
        console.error('Error fetching IOC detail', err);
        setError('Failed to load IOC details');
      } finally {
        setLoading(false);
      }
    };

    fetchIOC();
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-6 pb-12 max-w-[1400px]">
        <div className="h-8 w-32 bg-white/5 animate-pulse rounded" />
        <div className="h-12 w-64 bg-white/5 animate-pulse rounded" />
        <div className="grid grid-cols-3 gap-5">
          {[1, 2, 3].map(i => <div key={i} className="h-48 bg-white/5 animate-pulse rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (error || !ioc) {
    return (
      <div className="space-y-6 pb-12 max-w-[1400px]">
        <button onClick={() => navigate(-1)} className="text-muted hover:text-white transition-colors flex items-center gap-2 text-[13px]">
          <ArrowLeft size={16} /> Back
        </button>
        <div className="glass-panel p-16 text-center text-muted">
          <AlertTriangle size={32} className="mx-auto mb-3 opacity-30" />
          <p className="text-[14px]">{error || 'IOC not found.'}</p>
        </div>
      </div>
    );
  }

  const TypeIcon = TYPE_ICONS[ioc.ioc_type] || Hash;
  const typeColor = TYPE_COLORS[ioc.ioc_type] || 'text-muted bg-white/5 border-white/10';

  return (
    <div className="space-y-6 pb-12 max-w-[1400px] animate-in fade-in duration-500">

      {/* Back */}
      <button onClick={() => navigate(-1)} className="text-muted hover:text-white transition-colors flex items-center gap-2 text-[13px]">
        <ArrowLeft size={16} /> Back
      </button>

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-4 mb-2">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
              <Fingerprint size={20} className="text-primary" />
            </div>
            <div>
              <h1 className="text-[28px] font-light tracking-tight text-white leading-none">{ioc.id}</h1>
              <p className="text-[13px] text-muted font-mono mt-1">{ioc.ioc_value}</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-[10px] font-semibold uppercase tracking-widest px-3 py-1 rounded border ${typeColor}`}>
            {ioc.ioc_type}
          </span>
          {ti && (
            <span className={`text-[10px] font-semibold uppercase tracking-widest px-3 py-1 rounded border ${REPUTATION_COLORS[ti.reputation] || 'text-muted bg-white/5 border-white/10'}`}>
              {ti.reputation}
            </span>
          )}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Left: IOC Info + Threat Intel */}
        <div className="space-y-5">

          {/* Core Info */}
          <div className="glass-panel p-6 space-y-5">
            <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase">IOC Details</h3>

            <div className="space-y-4 text-[13px]">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-muted/60 mb-1">Type</div>
                <div className="flex items-center gap-2">
                  <TypeIcon size={14} className="text-primary" />
                  <span className="text-white/90 font-medium capitalize">{ioc.ioc_type}</span>
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-widest text-muted/60 mb-1">Value</div>
                <div className="text-white/90 font-medium font-mono text-[12px] break-all bg-white/[0.03] border border-white/5 rounded-lg p-3">{ioc.ioc_value}</div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-muted/60 mb-1">First Seen</div>
                  <div className="text-white/80 font-mono text-[12px]">{new Date(ioc.first_seen).toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-muted/60 mb-1">Last Seen</div>
                  <div className="text-white/80 font-mono text-[12px]">{new Date(ioc.last_seen).toLocaleString()}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="glass-panel p-6 space-y-4">
            <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase">Activity</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/[0.02] border border-white/5 rounded-xl p-4 text-center">
                <div className="text-[24px] font-light text-primary">{(ioc.related_events || []).length}</div>
                <div className="text-[10px] uppercase tracking-widest text-muted mt-1">Related Events</div>
              </div>
              <div className="bg-white/[0.02] border border-white/5 rounded-xl p-4 text-center">
                <div className="text-[24px] font-light text-high">{(ioc.related_alerts || []).length}</div>
                <div className="text-[10px] uppercase tracking-widest text-muted mt-1">Related Alerts</div>
              </div>
            </div>
          </div>

          {/* Threat Intelligence */}
          {ti && (
            <div className="glass-panel p-6 space-y-4">
              <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase">Threat Intelligence</h3>
              <div className="space-y-3 text-[13px]">
                <div className="flex items-center justify-between">
                  <span className="text-muted">Provider</span>
                  <span className="text-white/90 font-medium">{ti.provider}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted">Reputation</span>
                  <span className={`font-semibold uppercase text-[11px] ${REPUTATION_COLORS[ti.reputation]?.split(' ')[0] || 'text-muted'}`}>{ti.reputation}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted">Confidence</span>
                  <span className="text-white/90 font-medium capitalize">{ti.confidence}</span>
                </div>
                <div>
                  <span className="text-muted text-[12px]">Tags</span>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {ti.tags?.map((tag: string, i: number) => (
                      <span key={i} className="text-[10px] px-2 py-0.5 rounded bg-white/5 border border-white/8 text-muted">{tag}</span>
                    ))}
                    {(!ti.tags || ti.tags.length === 0) && <span className="text-[12px] text-muted">None</span>}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Alerts + Events */}
        <div className="lg:col-span-2 space-y-5">

          {/* Related Alerts */}
          <div className="glass-panel p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase">
                Related Alerts ({relatedAlerts.length})
              </h3>
            </div>
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
              {relatedAlerts.length > 0 ? relatedAlerts.map((alert: any) => (
                <motion.div
                  key={alert.id}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  onClick={() => navigate(`/alerts/${alert.id}`)}
                  className="bg-white/[0.015] border border-white/5 rounded-lg p-4 hover:bg-white/[0.03] transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <span className="text-[12px] font-mono text-muted group-hover:text-white/70 transition-colors">{alert.id}</span>
                      <span className={`text-[10px] font-semibold uppercase tracking-widest px-2 py-0.5 rounded border ${
                        alert.severity === 'CRITICAL' ? 'text-critical bg-critical/10 border-critical/20'
                        : alert.severity === 'HIGH' ? 'text-high bg-high/10 border-high/20'
                        : alert.severity === 'MEDIUM' ? 'text-medium bg-medium/10 border-medium/20'
                        : 'text-low bg-low/10 border-low/20'
                      }`}>{alert.severity}</span>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded border uppercase tracking-widest ${
                      alert.status === 'NEW' ? 'text-critical bg-critical/10 border-critical/20'
                      : alert.status === 'INVESTIGATING' ? 'text-medium bg-medium/10 border-medium/20'
                      : alert.status === 'RESOLVED' ? 'text-success bg-success/10 border-success/20'
                      : 'text-muted bg-white/5 border-white/10'
                    }`}>{alert.status}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] text-muted">
                    <div>Rule: <span className="text-white/80">{alert.rule_id}</span></div>
                    <div>User: <span className="text-white/80">{alert.username || '—'}</span></div>
                    <div className="font-mono">{new Date(alert.timestamp).toLocaleTimeString()}</div>
                  </div>
                </motion.div>
              )) : (
                <div className="text-center py-8">
                  <Shield size={28} className="mx-auto mb-2 opacity-20 text-muted" />
                  <p className="text-[13px] text-muted">No related alerts found.</p>
                </div>
              )}
            </div>
          </div>

          {/* Related Events */}
          <div className="glass-panel p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase">
                Related Events ({relatedEvents.length})
              </h3>
            </div>
            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {relatedEvents.length > 0 ? relatedEvents.map((ev: any) => (
                <motion.div
                  key={ev.id}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white/[0.015] border border-white/5 rounded-lg p-4 hover:bg-white/[0.03] transition-colors"
                >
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
                </motion.div>
              )) : (
                <div className="text-center py-8">
                  <FileText size={28} className="mx-auto mb-2 opacity-20 text-muted" />
                  <p className="text-[13px] text-muted">No related events found.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
