import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft, User, MapPin, Monitor, Shield, AlertTriangle,
  Lock, Unlock, Activity, Clock,
} from 'lucide-react';
import axios from 'axios';

interface UserProfile {
  username: string;
  total_events: number;
  total_alerts: number;
  source_ips: string[];
  processes: string[];
  first_seen: string;
  last_seen: string;
  auth_events: { failed: number; success: number };
  events: any[];
  alerts: any[];
}

export default function UserDetail() {
  const { username } = useParams();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await axios.get(`http://localhost:8001/api/users/${username}/profile`);
        setProfile(res.data);
      } catch (err) {
        console.error('Error fetching user profile', err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [username]);

  if (loading) {
    return (
      <div className="space-y-6 pb-12 max-w-[1400px]">
        <div className="h-8 w-32 bg-white/5 animate-pulse rounded" />
        <div className="h-12 w-64 bg-white/5 animate-pulse rounded" />
        <div className="grid grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-white/5 animate-pulse rounded-2xl" />
          ))}
        </div>
        <div className="h-64 bg-white/5 animate-pulse rounded-2xl" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="space-y-6 pb-12 max-w-[1400px]">
        <button
          onClick={() => navigate('/users')}
          className="text-muted hover:text-white transition-colors flex items-center gap-2 text-[13px]"
        >
          <ArrowLeft size={16} /> Back to Users
        </button>
        <div className="glass-panel p-16 text-center text-muted">User not found.</div>
      </div>
    );
  }

  const authFailedPct =
    profile.auth_events.failed + profile.auth_events.success > 0
      ? (
          (profile.auth_events.failed /
            (profile.auth_events.failed + profile.auth_events.success)) *
          100
        ).toFixed(0)
      : '0';

  return (
    <div className="space-y-6 pb-12 max-w-[1400px] animate-in fade-in duration-500">
      {/* Back */}
      <button
        onClick={() => navigate('/users')}
        className="text-muted hover:text-white transition-colors flex items-center gap-2 text-[13px]"
      >
        <ArrowLeft size={16} /> Back to Users
      </button>

      {/* Header */}
      <div className="flex items-start gap-5">
        <div className="w-14 h-14 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[18px] font-medium text-white/70">
          {profile.username.slice(0, 2).toUpperCase()}
        </div>
        <div>
          <h1 className="text-[28px] font-light tracking-tight text-white mb-1">{profile.username}</h1>
          <p className="text-[14px] text-muted font-light">
            First seen{' '}
            <span className="text-white/70">{new Date(profile.first_seen).toLocaleDateString()}</span>
            {' '}· Last seen{' '}
            <span className="text-white/70">{new Date(profile.last_seen).toLocaleString()}</span>
          </p>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="glass-panel p-6">
          <div className="flex items-center gap-2 mb-3">
            <Activity size={14} className="text-primary" />
            <span className="text-[10px] text-muted uppercase tracking-widest font-medium">Total Events</span>
          </div>
          <div className="text-[28px] font-light text-white">{profile.total_events.toLocaleString()}</div>
        </div>
        <div className="glass-panel p-6">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle size={14} className="text-critical" />
            <span className="text-[10px] text-muted uppercase tracking-widest font-medium">Total Alerts</span>
          </div>
          <div className="text-[28px] font-light text-white">{profile.total_alerts.toLocaleString()}</div>
        </div>
        <div className="glass-panel p-6">
          <div className="flex items-center gap-2 mb-3">
            <Lock size={14} className="text-high" />
            <span className="text-[10px] text-muted uppercase tracking-widest font-medium">Auth Failed</span>
          </div>
          <div className="text-[28px] font-light text-white">{profile.auth_events.failed}</div>
          <div className="text-[11px] text-muted mt-1">{authFailedPct}% failure rate</div>
        </div>
        <div className="glass-panel p-6">
          <div className="flex items-center gap-2 mb-3">
            <Unlock size={14} className="text-success" />
            <span className="text-[10px] text-muted uppercase tracking-widest font-medium">Auth Success</span>
          </div>
          <div className="text-[28px] font-light text-white">{profile.auth_events.success}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Context */}
        <div className="space-y-5">
          {/* Source IPs */}
          <div className="glass-panel p-6 space-y-4">
            <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase">Source IPs</h3>
            {profile.source_ips.length > 0 ? (
              <div className="space-y-2">
                {profile.source_ips.map((ip) => (
                  <div key={ip} className="flex items-center gap-3 bg-white/[0.02] border border-white/5 rounded-lg p-3">
                    <MapPin size={14} className="text-muted shrink-0" />
                    <span className="text-[13px] text-white/80 font-mono">{ip}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-muted">No source IPs recorded.</p>
            )}
          </div>

          {/* Processes */}
          <div className="glass-panel p-6 space-y-4">
            <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase">Processes</h3>
            {profile.processes.length > 0 ? (
              <div className="space-y-2">
                {profile.processes.map((proc) => (
                  <div key={proc} className="flex items-center gap-3 bg-white/[0.02] border border-white/5 rounded-lg p-3">
                    <Monitor size={14} className="text-muted shrink-0" />
                    <span className="text-[13px] text-white/80 font-mono truncate" title={proc}>{proc}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-muted">No process data recorded.</p>
            )}
          </div>

          {/* Authentication Events */}
          <div className="glass-panel p-6 space-y-4">
            <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase">Authentication</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-success" />
                  <span className="text-[13px] text-muted">Successful</span>
                </div>
                <span className="text-[13px] text-white/80 font-mono">{profile.auth_events.success}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-critical" />
                  <span className="text-[13px] text-muted">Failed</span>
                </div>
                <span className="text-[13px] text-white/80 font-mono">{profile.auth_events.failed}</span>
              </div>
              {/* Bar */}
              {(profile.auth_events.failed + profile.auth_events.success) > 0 && (
                <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden flex">
                  {profile.auth_events.success > 0 && (
                    <div
                      className="h-full bg-success rounded-full"
                      style={{
                        width: `${(profile.auth_events.success / (profile.auth_events.failed + profile.auth_events.success)) * 100}%`,
                      }}
                    />
                  )}
                  {profile.auth_events.failed > 0 && (
                    <div
                      className="h-full bg-critical rounded-full"
                      style={{
                        width: `${(profile.auth_events.failed / (profile.auth_events.failed + profile.auth_events.success)) * 100}%`,
                      }}
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Events and Alerts */}
        <div className="lg:col-span-2 space-y-5">
          {/* Recent Events */}
          <div className="glass-panel p-6">
            <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase mb-4">
              Recent Events ({profile.events.length})
            </h3>
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
              {profile.events.length > 0 ? (
                profile.events.map((ev: any, i: number) => (
                  <div key={i} className="bg-white/[0.015] border border-white/5 rounded-lg p-4 hover:bg-white/[0.03] transition-colors">
                    <div className="flex items-center justify-between mb-2">
                      <span className="bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded text-[10px] font-mono tracking-wide">
                        {ev.event_type}
                      </span>
                      <span className="text-[11px] text-muted font-mono">{new Date(ev.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[12px] mt-2">
                      <div className="text-muted">Host: <span className="text-white/80">{ev.hostname || '—'}</span></div>
                      <div className="text-muted">Source IP: <span className="text-white/80 font-mono">{ev.source_ip || '—'}</span></div>
                    </div>
                    {(ev.command_line || ev.process) && (
                      <div className="mt-2 text-[11px] text-muted font-mono truncate" title={ev.command_line || ev.process}>
                        {ev.command_line || ev.process}
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-[12px] text-muted">No events found for this user.</p>
              )}
            </div>
          </div>

          {/* Related Alerts */}
          <div className="glass-panel p-6">
            <h3 className="text-[10px] font-semibold text-muted tracking-widest uppercase mb-4">
              Related Alerts ({profile.alerts.length})
            </h3>
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
              {profile.alerts.length > 0 ? (
                profile.alerts.map((alert: any, i: number) => (
                  <Link
                    key={i}
                    to={`/alerts/${alert.id}`}
                    className="block bg-white/[0.015] border border-white/5 rounded-lg p-4 hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-[10px] font-semibold uppercase tracking-widest px-2.5 py-1 rounded border ${
                        alert.severity === 'CRITICAL' ? 'text-critical bg-critical/10 border-critical/20'
                          : alert.severity === 'HIGH' ? 'text-high bg-high/10 border-high/20'
                          : alert.severity === 'MEDIUM' ? 'text-medium bg-medium/10 border-medium/20'
                          : 'text-low bg-low/10 border-low/20'
                      }`}>
                        {alert.severity}
                      </span>
                      <span className="text-[11px] text-muted font-mono">{new Date(alert.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="text-[13px] text-white/90 font-medium mb-1">{alert.rule_id}</div>
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] px-2.5 py-1 rounded-full border uppercase tracking-widest font-medium ${
                        alert.status === 'NEW' ? 'bg-critical/10 text-critical border-critical/20'
                          : alert.status === 'RESOLVED' ? 'bg-success/10 text-success border-success/20'
                          : 'bg-white/5 text-muted border-white/10'
                      }`}>
                        {alert.status}
                      </span>
                      <span className="text-[11px] text-muted font-mono">{alert.id}</span>
                    </div>
                  </Link>
                ))
              ) : (
                <p className="text-[12px] text-muted">No alerts found for this user.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
