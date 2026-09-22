import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Monitor, ArrowLeft, Loader2, AlertCircle, Users, Cpu,
  Globe, ShieldAlert, Activity, Server
} from 'lucide-react';
import axios from 'axios';

interface EndpointProfile {
  hostname: string;
  event_count: number;
  alert_count: number;
  users: string[];
  processes: string[];
  source_ips: string[];
  events: any[];
  alerts: any[];
}

export default function EndpointDetail() {
  const { hostname } = useParams<{ hostname: string }>();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<EndpointProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = async () => {
    if (!hostname) return;
    try {
      setLoading(true);
      setError(null);
      const decoded = decodeURIComponent(hostname);
      const res = await axios.get(`http://localhost:8001/api/endpoints/${encodeURIComponent(decoded)}/profile`);
      setProfile(res.data);
    } catch (err: any) {
      console.error('Error fetching endpoint profile:', err);
      if (err.response?.status === 404) {
        setError('Endpoint not found. No events recorded for this host.');
      } else {
        setError('Failed to load endpoint data. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [hostname]);

  const decodedHostname = hostname ? decodeURIComponent(hostname) : '';

  if (loading) {
    return (
      <div className="space-y-8 pb-12 animate-in fade-in duration-500">
        <header className="mb-10">
          <button
            onClick={() => navigate('/endpoints')}
            className="flex items-center gap-2 text-[12px] text-muted hover:text-white transition-colors mb-4"
          >
            <ArrowLeft size={14} /> Endpoints
          </button>
          <h1 className="text-[28px] font-light tracking-tight text-white mb-2">{decodedHostname}</h1>
        </header>
        <div className="glass-panel flex flex-col items-center justify-center py-24 gap-3">
          <Loader2 className="animate-spin text-white/20" size={24} />
          <span className="text-[13px] text-muted">Loading endpoint profile...</span>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="space-y-8 pb-12 animate-in fade-in duration-500">
        <header className="mb-10">
          <button
            onClick={() => navigate('/endpoints')}
            className="flex items-center gap-2 text-[12px] text-muted hover:text-white transition-colors mb-4"
          >
            <ArrowLeft size={14} /> Endpoints
          </button>
          <h1 className="text-[28px] font-light tracking-tight text-white mb-2">{decodedHostname}</h1>
        </header>
        <div className="glass-panel flex flex-col items-center justify-center py-24 gap-3">
          <AlertCircle size={28} className="text-critical/60" />
          <span className="text-[13px] text-muted">{error || 'Endpoint not found.'}</span>
          <button
            onClick={fetchProfile}
            className="text-[12px] text-primary hover:text-primary/80 transition-colors mt-1"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const statCards = [
    { label: 'EVENTS', value: profile.event_count.toLocaleString(), icon: Activity, color: 'text-primary' },
    { label: 'ALERTS', value: profile.alert_count.toLocaleString(), icon: ShieldAlert, color: profile.alert_count > 0 ? 'text-critical' : 'text-muted' },
    { label: 'USERS', value: profile.users?.length || 0, icon: Users, color: 'text-medium' },
    { label: 'SOURCE IPS', value: profile.source_ips?.length || 0, icon: Globe, color: 'text-high' },
  ];

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-500">
      <header className="mb-10">
        <button
          onClick={() => navigate('/endpoints')}
          className="flex items-center gap-2 text-[12px] text-muted hover:text-white transition-colors mb-4"
        >
          <ArrowLeft size={14} /> Endpoints
        </button>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
            <Monitor size={22} className="text-primary" />
          </div>
          <div>
            <h1 className="text-[28px] font-light tracking-tight text-white">{decodedHostname}</h1>
            <p className="text-[13px] text-muted font-light">Endpoint profile and activity summary</p>
          </div>
        </div>
      </header>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid grid-cols-4 gap-5"
      >
        {statCards.map((card) => (
          <div key={card.label} className="glass-panel p-6 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-[10px] text-muted uppercase tracking-widest font-medium">
              <card.icon size={13} className={card.color} />
              {card.label}
            </div>
            <div className="text-[28px] font-light text-white tracking-tight">{card.value}</div>
          </div>
        ))}
      </motion.div>

      <div className="grid grid-cols-3 gap-5">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="glass-panel p-6 flex flex-col"
        >
          <h3 className="text-[13px] font-medium text-white/90 mb-4 tracking-wide flex items-center gap-2">
            <Users size={14} className="text-medium" /> Users Observed
          </h3>
          <div className="flex-1 flex flex-col gap-1.5">
            {!profile.users || profile.users.length === 0 ? (
              <span className="text-[12px] text-muted">No users recorded</span>
            ) : (
              profile.users.map((user) => (
                <div key={user} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/[0.02] border border-white/5">
                  <div className="w-1.5 h-1.5 rounded-full bg-medium" />
                  <span className="text-[13px] text-white/80 font-mono">{user}</span>
                </div>
              ))
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass-panel p-6 flex flex-col"
        >
          <h3 className="text-[13px] font-medium text-white/90 mb-4 tracking-wide flex items-center gap-2">
            <Cpu size={14} className="text-primary" /> Processes
          </h3>
          <div className="flex-1 flex flex-col gap-1.5 max-h-[300px] overflow-y-auto pr-1">
            {!profile.processes || profile.processes.length === 0 ? (
              <span className="text-[12px] text-muted">No processes recorded</span>
            ) : (
              profile.processes.map((proc) => (
                <div key={proc} className="px-3 py-2 rounded-lg bg-white/[0.02] border border-white/5">
                  <span className="text-[12px] text-white/70 font-mono break-all">{proc}</span>
                </div>
              ))
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="glass-panel p-6 flex flex-col"
        >
          <h3 className="text-[13px] font-medium text-white/90 mb-4 tracking-wide flex items-center gap-2">
            <Globe size={14} className="text-high" /> Source IPs
          </h3>
          <div className="flex-1 flex flex-col gap-1.5">
            {!profile.source_ips || profile.source_ips.length === 0 ? (
              <span className="text-[12px] text-muted">No source IPs recorded</span>
            ) : (
              profile.source_ips.map((ip) => (
                <div key={ip} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/[0.02] border border-white/5">
                  <div className="w-1.5 h-1.5 rounded-full bg-high" />
                  <span className="text-[13px] text-white/80 font-mono">{ip}</span>
                </div>
              ))
            )}
          </div>
        </motion.div>
      </div>

      {profile.alerts && profile.alerts.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass-panel p-7 flex flex-col"
        >
          <h3 className="text-[15px] font-medium text-white mb-5 tracking-wide flex items-center gap-2">
            <ShieldAlert size={16} className="text-critical" /> Related Alerts
          </h3>
          <div className="flex flex-col gap-2">
            {profile.alerts.map((alert: any, idx: number) => (
              <div
                key={alert.id || idx}
                onClick={() => navigate(`/alerts/${alert.id}`)}
                className="flex items-center justify-between p-3.5 rounded-lg hover:bg-white/[0.03] transition-colors border border-transparent hover:border-white/5 cursor-pointer group"
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`w-1.5 h-1.5 rounded-full ${
                      alert.severity === 'CRITICAL' ? 'bg-critical' :
                      alert.severity === 'HIGH' ? 'bg-high' :
                      alert.severity === 'MEDIUM' ? 'bg-medium' : 'bg-low'
                    }`}
                  />
                  <div>
                    <div className="text-[13px] text-white/90 font-medium mb-0.5 group-hover:text-primary transition-colors">
                      {alert.id}
                    </div>
                    <div className="text-[11px] text-muted">{alert.rule_id}</div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className={`text-[10px] uppercase tracking-wider font-medium ${
                    alert.severity === 'CRITICAL' ? 'text-critical' :
                    alert.severity === 'HIGH' ? 'text-high' :
                    alert.severity === 'MEDIUM' ? 'text-medium' : 'text-low'
                  }`}>
                    {alert.severity}
                  </span>
                  <span className="text-[11px] text-muted font-mono">
                    {new Date(alert.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {profile.events && profile.events.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="glass-panel overflow-hidden p-2"
        >
          <div className="px-5 py-4 border-b border-white/5">
            <h3 className="text-[15px] font-medium text-white tracking-wide flex items-center gap-2">
              <Activity size={16} className="text-primary" /> Recent Events
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-[10px] text-muted uppercase tracking-widest border-b border-white/5">
                  <th className="px-5 py-3 font-medium">Timestamp</th>
                  <th className="px-5 py-3 font-medium">Type</th>
                  <th className="px-5 py-3 font-medium">Source IP</th>
                  <th className="px-5 py-3 font-medium">User</th>
                  <th className="px-5 py-3 font-medium">Command / Process</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.03] text-[12px]">
                {profile.events.slice(0, 20).map((ev: any, i: number) => (
                  <tr key={ev.id || i} className="hover:bg-white/[0.02] group transition-colors">
                    <td className="px-5 py-3 text-muted font-mono text-[11px] whitespace-nowrap">
                      {new Date(ev.timestamp).toLocaleTimeString([], {
                        hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit'
                      })}
                    </td>
                    <td className="px-5 py-3">
                      <span className="bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded text-[10px] font-mono tracking-wide">
                        {ev.event_type}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-white/80 font-mono text-[11px]">{ev.source_ip || '-'}</td>
                    <td className="px-5 py-3 text-white/90">{ev.username || '-'}</td>
                    <td className="px-5 py-3 text-muted font-mono text-[11px] max-w-[300px] truncate" title={ev.command_line || ev.process || '-'}>
                      {ev.command_line || ev.process || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}
    </div>
  );
}
