import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, MapPin, Monitor,
  Activity, ShieldAlert
} from 'lucide-react';
import { Badge } from '../components/common/Badge';

import apiClient from '../config/api';

interface UserProfile {
  username: string;
  recent_events: any[];
  alerts: any[];
  associated_hosts: string[];
  associated_ips: string[];
}

export default function UserDetail() {
  const { username } = useParams();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await apiClient.get(`/api/users/${username}/profile`);
        setProfile(res.data);
      } catch (err) {
        console.error('Error fetching user profile:', err);
        setError('Failed to load identity profile.');
      } finally {
        setLoading(false);
      }
    };
    if (username) {
      fetchProfile();
    }
  }, [username]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-white">
        <div className="w-8 h-8 border-2 border-white/10 border-t-primary rounded-full animate-spin mb-4" />
        <p className="text-[13px] font-medium text-muted">Aggregating Identity Profile...</p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-white space-y-4">
        <p className="text-[14px] text-critical">{error || 'Identity not found.'}</p>
        <button onClick={() => navigate('/users')} className="btn-secondary">Return to Identities</button>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12 max-w-[1400px] animate-in fade-in duration-500">
      {/* Navigation */}
      <button 
        onClick={() => navigate('/users')}
        className="text-muted hover:text-white transition-colors flex items-center gap-2 text-[13px]"
      >
        <ArrowLeft size={16} /> Back to Identities
      </button>

      {/* Header Profile Card */}
      <div className="glass-panel p-8 flex flex-col md:flex-row justify-between items-start md:items-center relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl" />
        <div className="flex items-center gap-6 relative z-10">
          <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-primary text-[24px] font-bold">
            {profile.username.slice(0,2).toUpperCase()}
          </div>
          <div>
            <h1 className="text-[28px] font-light tracking-tight text-white mb-2">{profile.username}</h1>
            <div className="flex items-center gap-3">
              <Badge severity={profile.alerts.length > 0 ? 'critical' : 'low'}>
                {profile.alerts.length > 0 ? 'High Risk' : 'Standard'}
              </Badge>
              <span className="text-[12px] font-mono text-muted">
                {profile.recent_events.length} Recent Events
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Context */}
        <div className="space-y-8 lg:col-span-1">
          
          <div className="glass-panel p-6">
            <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2">Associated Infrastructure</h3>
            
            <div className="mb-6">
              <h4 className="text-[10px] text-muted uppercase tracking-widest flex items-center gap-2 mb-3"><Monitor size={12}/> Hosts</h4>
              {profile.associated_hosts.length === 0 ? <p className="text-[12px] italic text-muted">No associated hosts.</p> : (
                <ul className="space-y-2">
                  {profile.associated_hosts.map(h => (
                    <li key={h} className="text-[12px] font-mono text-white/80 bg-white/5 border border-white/10 px-3 py-1.5 rounded cursor-pointer hover:bg-white/10 transition-colors" onClick={() => navigate(`/endpoints/${h}`)}>
                      {h}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h4 className="text-[10px] text-muted uppercase tracking-widest flex items-center gap-2 mb-3"><MapPin size={12}/> IP Addresses</h4>
              {profile.associated_ips.length === 0 ? <p className="text-[12px] italic text-muted">No associated IPs.</p> : (
                <ul className="space-y-2">
                  {profile.associated_ips.map(ip => (
                    <li key={ip} className="text-[12px] font-mono text-white/80 bg-white/5 border border-white/10 px-3 py-1.5 rounded">
                      {ip}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

        </div>

        {/* Right Column: Activity */}
        <div className="space-y-8 lg:col-span-2">
          
          <div className="glass-panel p-6">
            <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2 flex items-center gap-2"><ShieldAlert size={14}/> Correlated Alerts</h3>
            {profile.alerts.length === 0 ? <p className="text-[12px] text-muted italic">No alerts correlated to this identity.</p> : (
              <div className="space-y-3">
                {profile.alerts.map(alert => (
                  <div key={alert.id} className="bg-black/40 border border-white/5 p-4 rounded flex justify-between items-center hover:bg-white/[0.02] cursor-pointer transition-colors" onClick={() => navigate(`/alerts/${alert.id}`)}>
                    <div>
                      <div className="text-[13px] text-white/90 font-medium mb-1">{alert.rule_name || alert.rule_id}</div>
                      <div className="text-[11px] text-muted font-mono">{alert.id} | {new Date(alert.timestamp).toLocaleString()}</div>
                    </div>
                    <Badge severity={alert.severity.toLowerCase()}>{alert.severity}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-panel p-6">
            <h3 className="text-[11px] font-bold text-primary uppercase tracking-[0.2em] mb-4 border-b border-white/10 pb-2 flex items-center gap-2"><Activity size={14}/> Recent Telemetry</h3>
            {profile.recent_events.length === 0 ? <p className="text-[12px] text-muted italic">No recent events recorded.</p> : (
              <div className="space-y-3">
                {profile.recent_events.map(ev => (
                  <div key={ev.id} className="bg-black/40 border border-white/5 p-3 rounded">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] font-bold text-primary uppercase tracking-widest bg-primary/10 px-2 py-0.5 rounded">{ev.event_type}</span>
                      <span className="text-[11px] font-mono text-muted">{new Date(ev.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="text-[12px] text-white/80 font-mono break-all">{ev.command_line || ev.process || "System Activity"}</div>
                    <div className="mt-2 flex justify-end">
                      <button onClick={() => navigate(`/timeline?q=${ev.id}`)} className="text-[10px] text-primary hover:underline transition-colors flex items-center gap-1">
                        View in Timeline &rarr;
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}
